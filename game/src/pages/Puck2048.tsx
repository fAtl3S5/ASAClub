import { useDrill } from '../games/useDrill';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import HutGameHead from '../components/HutGameHead';
import '../puzzle-games.css';

// «2048 на шайбах»: a 4×4 mini-rink, swipe (or arrows / keyboard) to slide the pucks, two equal pucks merge into
// one twice as heavy. One undo per move; best score is kept on the phone. 2048 shows a win overlay with «Продолжить».
// Every puck is a tile with a stable id. A move gives each moving puck its start cell (fr/fc) for one slide: the tile
// animates from there to its cell (180 ms ease-out) with a trail of two fading ghosts and streak lines, the puck
// stretches along the way, the wall it travels to glows and a big arrow sweeps across the ice. At the end of the slide
// merged-away pucks are removed, the survivor bumps with a gold ring and a new puck grows from a point with a blue ring.
// A swipe that moves nothing nudges the board in that direction. Without animation every element rests in its final
// state (tiles sit in their cells, all effects are transparent).

type Dir = 'left' | 'right' | 'up' | 'down';
type Tile = { id: number; v: number; r: number; c: number; anim: '' | 'new' | 'merge'; dying?: boolean; target?: number; fr?: number; fc?: number };
type Snapshot = { tiles: Tile[]; score: number };
type Game = {
  tiles: Tile[]; score: number; gain: number; moveId: number; undo: Snapshot | null; won: boolean; kept: boolean; sliding: boolean;
  /** animation epoch: bumps on every move and undo so slide animations restart */ fx: number;
  /** last move direction (wall glow + arrow) */ dir: Dir | null;
  /** trail effects on the current slide (moves yes, undo no) */ trail: boolean;
  /** last swipe that moved nothing */ nudge: { dir: Dir; n: number } | null;
};

const N = 4, BEST_KEY = 'asa.2048.best', SLIDE_MS = 180;
const haptic = (fn: (h: any) => void) => { try { const h = (window as any).Telegram?.WebApp?.HapticFeedback; if (h) fn(h); } catch { /* no haptics */ } };

let seq = 0;
const nextId = () => ++seq;
const gridOf = (tiles: Tile[]) => { const g = Array(N * N).fill(0); tiles.forEach(t => { if (!t.dying) g[t.r * N + t.c] = t.v; }); return g as number[]; };
function spawn(tiles: Tile[]): Tile[] {
  const g = gridOf(tiles);
  const free = g.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  if (!free.length) return tiles;
  const cell = free[Math.floor(Math.random() * free.length)];
  return [...tiles, { id: nextId(), v: Math.random() < .9 ? 2 : 4, r: Math.floor(cell / N), c: cell % N, anim: 'new' }];
}
const canMove = (tiles: Tile[]) => {
  const g = gridOf(tiles);
  for (let i = 0; i < N * N; i++) {
    if (!g[i]) return true;
    if (i % N < N - 1 && g[i] === g[i + 1]) return true;
    if (i < N * (N - 1) && g[i] === g[i + N]) return true;
  }
  return false;
};
const fresh = (): Game => ({ tiles: spawn(spawn([])), score: 0, gain: 0, moveId: 0, undo: null, won: false, kept: false, sliding: false, fx: 0, dir: null, trail: false, nudge: null });
/** Slide every line toward `dir`. Every puck remembers its start cell; merged-away pucks keep their id, get `dying`
 *  and the survivor's cell as target. */
function slide(tiles: Tile[], dir: Dir): { tiles: Tile[]; gain: number; moved: boolean } {
  const out = tiles.filter(t => !t.dying).map(t => ({ ...t, anim: '' as const, fr: t.r, fc: t.c }));
  const horiz = dir === 'left' || dir === 'right', toStart = dir === 'left' || dir === 'up';
  let moved = false, gain = 0;
  for (let k = 0; k < N; k++) {
    const line = out.filter(t => horiz ? t.r === k : t.c === k)
      .sort((a, b) => { const ka = horiz ? a.c : a.r, kb = horiz ? b.c : b.r; return toStart ? ka - kb : kb - ka; });
    let pos = 0; let prev: Tile | null = null; let prevMerged = false;
    for (const t of line) {
      if (prev && prev.v === t.v && !prevMerged) {
        t.dying = true; t.r = prev.r; t.c = prev.c; prev.target = prev.v * 2; prevMerged = true;
        gain += prev.v * 2; moved = true;
        continue;
      }
      const idx = toStart ? pos : N - 1 - pos;
      const nr = horiz ? k : idx, nc = horiz ? idx : k;
      if (t.r !== nr || t.c !== nc) moved = true;
      t.r = nr; t.c = nc; pos++; prev = t; prevMerged = false;
    }
  }
  return { tiles: out, gain, moved };
}
const still = (t: Tile): Tile => ({ ...t, fr: undefined, fc: undefined });
/** After the slide: drop merged-away pucks, double the survivors (bump + ring), add a new puck (grow + ring). */
const settle = (tiles: Tile[]) => spawn(tiles.filter(t => !t.dying).map(t => still(t.target ? { ...t, v: t.target, target: undefined, anim: 'merge' as const } : t)));
const clean = (tiles: Tile[]): Tile[] => tiles.filter(t => !t.dying).map(t => still({ ...t, v: t.target ?? t.v, target: undefined, anim: '' }));

/** Puck colours per value: face, rim, digits. */
const TIERS: Record<number, [string, string, string]> = {
  2: ['#2a2f3d', '#121418', '#f3f6ff'], 4: ['#1d3a8a', '#0f2257', '#ffffff'], 8: ['#2f64d8', '#1d47a8', '#ffffff'],
  16: ['#8fb4ff', '#5b86ff', '#0c1222'], 32: ['#2bb3a0', '#1b8576', '#062a25'], 64: ['#e8792b', '#b2561a', '#ffffff'],
  128: ['#f2c14e', '#c8962b', '#0c1222'], 256: ['#ffd97a', '#d9a83a', '#0c1222'], 512: ['#ff6b5b', '#c4382b', '#ffffff'],
  1024: ['#a77bf0', '#7a4fd1', '#ffffff'], 2048: ['#f2c14e', '#c8962b', '#0c1222'],
};
const tier = (v: number): [string, string, string] => TIERS[v] ?? ['#f2c14e', '#c8962b', '#0c1222'];
const KEYS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const ARROWS: Record<Dir, string> = { up: 'M12 19V5M5 12l7-7 7 7', left: 'M19 12H5M12 19l-7-7 7-7', down: 'M12 5v14M19 12l-7 7-7-7', right: 'M5 12h14M12 5l7 7-7 7' };
const DIR_LABEL: Record<Dir, string> = { up: 'Вверх', left: 'Влево', down: 'Вниз', right: 'Вправо' };
const VEC: Record<Dir, [number, number]> = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
const ANGLE: Record<Dir, string> = { right: '0deg', down: '90deg', left: '180deg', up: '-90deg' };
/** Tile offset (in its own widths) for a cell: 13 px margin + 80 px pitch on a 64 px puck. */
const at = (n: number) => `${20.3125 + n * 125}%`;
const dirOf = (t: Tile): Dir | null => {
  if (t.fr === undefined || t.fc === undefined || (t.fr === t.r && t.fc === t.c)) return null;
  return t.c > t.fc ? 'right' : t.c < t.fc ? 'left' : t.r > t.fr ? 'down' : 'up';
};

export default function Puck2048() {
  const [game, setGame] = useState<Game>(fresh);
  const [best, setBest] = useState(() => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } });
  const gameRef = useRef(game); gameRef.current = game;
  const timer = useRef(0);
  const ptr = useRef<{ x: number; y: number; id: number } | null>(null);

  const lost = !game.sliding && !canMove(game.tiles);
  const showWin = game.won && !game.kept && !lost;
  const over = lost || showWin;
  useDrill('2048', over);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { if (game.score > best) { setBest(game.score); try { localStorage.setItem(BEST_KEY, String(game.score)); } catch { /* ok */ } } }, [game.score, best]);
  useEffect(() => { if (lost) haptic(h => h.notificationOccurred('error')); }, [lost]);

  /** Finish a running slide right now (used when the next move comes in early). */
  const finish = useCallback((g: Game): Game => {
    if (!g.sliding) return g;
    window.clearTimeout(timer.current);
    const tiles = settle(g.tiles);
    const won = g.won || tiles.some(t => t.v >= 2048);
    if (won && !g.won) haptic(h => h.notificationOccurred('success'));
    return { ...g, tiles, sliding: false, won };
  }, []);

  const commit = (g: Game) => { gameRef.current = g; setGame(g); };
  const step = useCallback((dir: Dir) => {
    window.clearTimeout(timer.current);
    const before = gameRef.current;
    const g = finish(before);
    const r = (g.won && !g.kept) || !canMove(g.tiles) ? null : slide(g.tiles, dir);
    if (!r) { if (g !== before) commit(g); return; }
    if (!r.moved) { commit({ ...g, nudge: { dir, n: (g.nudge?.n ?? 0) + 1 } }); return; }
    const snapshot: Snapshot = { tiles: clean(g.tiles), score: g.score };
    commit({ ...g, tiles: r.tiles, score: g.score + r.gain, gain: r.gain, moveId: g.moveId + 1, undo: snapshot, sliding: true,
      fx: g.fx + 1, dir, trail: true });
    if (r.gain) haptic(h => h.impactOccurred('light'));
    timer.current = window.setTimeout(() => commit(finish(gameRef.current)), SLIDE_MS);
  }, [finish]);   // eslint-disable-line react-hooks/exhaustive-deps

  function restart() { window.clearTimeout(timer.current); commit(fresh()); }
  /** Undo slides the pucks back (no trail); the puck that appeared after the move just disappears. */
  function undo() {
    const g = gameRef.current;
    if (!g.undo || lost || showWin) return;
    window.clearTimeout(timer.current);
    const now = new Map(g.tiles.map(t => [t.id, t]));
    const tiles = g.undo.tiles.map(t => { const c = now.get(t.id); return c ? { ...t, fr: c.r, fc: c.c } : t; });
    commit({ ...g, tiles, score: g.undo.score, undo: null, gain: 0, sliding: false, fx: g.fx + 1, trail: false });
    timer.current = window.setTimeout(() => { const cur = gameRef.current; commit({ ...cur, tiles: cur.tiles.map(still) }); }, SLIDE_MS);
  }
  function keep() { commit({ ...gameRef.current, kept: true }); }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = KEYS[e.key]; if (!d) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault(); step(d);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    ptr.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ok */ }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = ptr.current; ptr.current = null;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };

  const par = game.moveId % 2 ? 'a' : 'b', fxPar = game.fx % 2 ? 'a' : 'b';
  /** Start (x0/y0) and final (x1/y1) offsets of a tile; the final one is its resting transform. */
  const pos = (t: Tile) => ({ '--x1': at(t.c), '--y1': at(t.r), '--x0': at(t.fc ?? t.c), '--y0': at(t.fr ?? t.r) });
  const nudgeVars = game.nudge ? { '--nx': VEC[game.nudge.dir][0], '--ny': VEC[game.nudge.dir][1] } as CSSProperties : undefined;
  const grid = gridOf(game.tiles.map(t => t.target ? { ...t, v: t.target } : t));
  const boardLabel = 'Поле 4 на 4, проведи пальцем, чтобы сдвинуть шайбы. ' +
    [0, 1, 2, 3].map(r => `Ряд ${r + 1}: ${grid.slice(r * N, r * N + N).map(v => v || 'пусто').join(', ')}`).join('. ');
  const undoOff = !game.undo || over;

  return <section className="asa-hut hut-game pzg pzg-2048">
    <HutGameHead kicker="Сложи шайбы до кубка" title="2048 на шайбах">
      <button className="hg-icon" onClick={undo} disabled={undoOff} aria-label="Отменить ход" title="Отменить ход">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="pzg-ico"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
      </button>
      <button className="hg-icon" onClick={restart} aria-label="Новая игра" title="Новая игра">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="pzg-ico"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
      </button>
    </HutGameHead>

    <div className="pzg-body">
      <div className="pzg-stats" style={{ '--n': 2 } as CSSProperties} aria-live="polite">
        <div className="pzg-stat big"><span>Счёт</span><b>{game.score}</b>
          {game.gain > 0 && <span key={game.moveId} className="pzg-p2-gain" aria-hidden="true">+{game.gain}</span>}
        </div>
        <div className="pzg-stat big"><span>Рекорд</span><b className="gold">{Math.max(best, game.score)}</b></div>
      </div>

      <div className={`pzg-p2-frame${game.nudge ? ` nudge-${game.nudge.n % 2 ? 'a' : 'b'}` : ''}`} style={nudgeVars}
        onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { ptr.current = null; }} role="img" aria-label={boardLabel}>
        <div className="pzg-p2-ice">
          <span className="pzg-p2-line v" aria-hidden="true" /><span className="pzg-p2-line h" aria-hidden="true" />
          {Array.from({ length: N * N }, (_, i) => <span key={i} className="pzg-p2-cell" aria-hidden="true"
            style={{ left: `${(10 + (i % N) * 80) / 3.3}%`, top: `${(10 + Math.floor(i / N) * 80) / 3.3}%` }} />)}
          {game.dir && game.moveId > 0 && <>
            <span key={`w${game.moveId}`} className={`pzg-p2-wall ${game.dir}`} aria-hidden="true" />
            <span key={`a${game.moveId}`} className="pzg-p2-sweep" style={{ '--ang': ANGLE[game.dir] } as CSSProperties} aria-hidden="true">
              <svg viewBox="0 0 140 80"><path d="M8 28 L92 28 L92 8 L134 40 L92 72 L92 52 L8 52 Z" /></svg>
            </span>
          </>}
          {game.trail && game.tiles.map(t => {
            const d = dirOf(t); if (!d) return null;
            const [bg, rim] = tier(t.v);
            const cells = Math.abs(t.r - (t.fr ?? t.r)) + Math.abs(t.c - (t.fc ?? t.c));
            const v = { ...pos(t), '--ang': ANGLE[d], '--cells': cells, '--ink': rim } as CSSProperties;
            return [
              <span key={`g2-${t.id}-${game.fx}`} className="pzg-p2-ghost g2" style={{ ...v, background: bg }} aria-hidden="true" />,
              <span key={`g1-${t.id}-${game.fx}`} className="pzg-p2-ghost g1" style={{ ...v, background: bg }} aria-hidden="true" />,
              <span key={`s-${t.id}-${game.fx}`} className="pzg-p2-streaks" style={v} aria-hidden="true"><span><i /><i /></span></span>,
            ];
          })}
          {game.tiles.map(t => {
            const [bg, rim, fg] = tier(t.v), big = t.v >= 2048, d = dirOf(t);
            const style = { ...pos(t), zIndex: t.dying ? 1 : d ? 3 : 2 } as CSSProperties;
            const puck = {
              background: big ? 'radial-gradient(circle at 40% 30%, #fff1c4, #f2c14e 55%, #d29a2a 100%)' : bg,
              color: fg,
              boxShadow: big ? `0 0 20px 6px rgba(242, 193, 78, .6), inset 0 -5px 0 ${rim}` : `inset 0 -5px 0 ${rim}, inset 0 0 0 3px ${rim}, 0 6px 10px rgba(10, 20, 45, .28)`,
              ...(d ? { '--lx': `${VEC[d][0] * 5}%`, '--ly': `${VEC[d][1] * 5}%`, '--sx': VEC[d][0] ? 1.07 : .95, '--sy': VEC[d][1] ? 1.07 : .95 } : null),
            } as CSSProperties;
            const cls = d ? `stretch-${fxPar}` : t.anim === 'new' ? `pop-${par}` : t.anim === 'merge' ? `bump-${par}` : '';
            return <span key={t.id} className={`pzg-p2-tile${d ? ` slide-${fxPar}` : ''}`} style={style} aria-hidden="true">
              <span className={`pzg-p2-puck ${cls}`} data-size={t.v >= 1024 ? 's' : t.v >= 128 ? 'm' : 'l'} style={puck}>{t.v}</span>
              {t.anim === 'merge' && <span key={`m${game.moveId}`} className="pzg-p2-ring gold" />}
              {t.anim === 'new' && <span key={`n${game.moveId}`} className="pzg-p2-ring blue" />}
            </span>;
          })}
        </div>
      </div>

      <div className="pzg-foot center">
        <span className="pzg-hint">Проводи по полю или жми стрелки</span>
        <div className="pzg-pad" role="group" aria-label="Управление">
          {(['up', 'left', 'down', 'right'] as Dir[]).map(d => <button key={d} type="button" className={`pzg-pad-btn ${d}`} aria-label={DIR_LABEL[d]} onClick={() => step(d)}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="pzg-ico"><path d={ARROWS[d]} /></svg>
          </button>)}
        </div>
      </div>
      <p className="hg-note pzg-note">Две одинаковые шайбы при касании сливаются в одну. Один ход можно отменить. Тренировка без XP и монет.</p>

      {showWin && <div className="pzg-overlay" role="dialog" aria-modal="true" aria-label="Кубок собран">
        <div className="pzg-overlay-in">
          <span className="pzg-p2-trophy pzg-rise">2048</span>
          <span className="pzg-rise pzg-ov-title">Кубок собран</span>
          <span className="pzg-rise pzg-ov-note">Счёт {game.score}. Можно играть дальше — до 4096.</span>
          <button type="button" className="pzg-cta gold big" onClick={keep} autoFocus>Продолжить</button>
          <button type="button" className="pzg-cta" onClick={restart}>Новая игра</button>
        </div>
      </div>}
      {lost && <div className="pzg-overlay" role="dialog" aria-modal="true" aria-label="Ходов нет">
        <div className="pzg-overlay-in">
          <span className="pzg-rise pzg-ov-kicker">Ходов нет</span>
          <span className="pzg-rise pzg-ov-big score">{game.score}</span>
          <span className="pzg-rise pzg-ov-note">Рекорд {Math.max(best, game.score)}.{game.won ? ' Кубок 2048 в этой партии собран.' : ''}</span>
          <button type="button" className="pzg-cta gold big" onClick={restart} autoFocus>Новая игра</button>
        </div>
      </div>}
    </div>
  </section>;
}
