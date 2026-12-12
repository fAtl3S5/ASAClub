import { useDrill } from '../games/useDrill';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Eraser, Lightbulb, Pencil, RotateCcw, Trophy, Undo2 } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import '../logic-games.css';

// «Судоку»: a generated puzzle with a single solution. Three levels by the number of removed cells, pencil
// notes, highlight of the chosen digit and conflicts, three mistakes end the game, three hints per puzzle.
// Best time per level is kept on the phone. Drawn as a coach's tactic board hanging in the arena hall.

type Level = 'easy' | 'normal' | 'hard';
const LEVELS: { id: Level; label: string; holes: number }[] = [
  { id: 'easy', label: 'Лёгкий', holes: 38 }, { id: 'normal', label: 'Средний', holes: 48 }, { id: 'hard', label: 'Сложный', holes: 55 },
];
const bestKey = (l: Level) => `asa.sudoku.best.${l}`;
const box = (i: number) => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);
const peersOf = (i: number) => { const r = Math.floor(i / 9), c = i % 9, b = box(i); const s = new Set<number>();
  for (let k = 0; k < 81; k++) if (k !== i && (Math.floor(k / 9) === r || k % 9 === c || box(k) === b)) s.add(k); return s; };
const PEERS = Array.from({ length: 81 }, (_, i) => peersOf(i));
const shuffle = <T,>(a: T[]) => { const n = [...a]; for (let i = n.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [n[i], n[j]] = [n[j], n[i]]; } return n; };
const haptic = (fn: (h: any) => void) => { try { const h = (window as any).Telegram?.WebApp?.HapticFeedback; if (h) fn(h); } catch { /* no haptics */ } };

/** Counts solutions up to `limit` by backtracking. */
function count(g: number[], limit: number): number {
  let i = g.indexOf(0); if (i < 0) return 1;
  // most-constrained cell first keeps the count fast
  let bestN = 10;
  for (let k = 0; k < 81; k++) if (!g[k]) { const used = new Set<number>(); PEERS[k].forEach(p => { if (g[p]) used.add(g[p]); }); if (9 - used.size < bestN) { bestN = 9 - used.size; i = k; if (!bestN) return 0; } }
  let total = 0;
  for (let v = 1; v <= 9; v++) {
    let ok = true; for (const p of PEERS[i]) if (g[p] === v) { ok = false; break; }
    if (!ok) continue;
    g[i] = v; total += count(g, limit - total); g[i] = 0;
    if (total >= limit) break;
  }
  return total;
}
function fill(g: number[]): boolean {
  const i = g.indexOf(0); if (i < 0) return true;
  for (const v of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
    let ok = true; for (const p of PEERS[i]) if (g[p] === v) { ok = false; break; }
    if (!ok) continue;
    g[i] = v; if (fill(g)) return true; g[i] = 0;
  }
  return false;
}
function generate(holes: number): { puzzle: number[]; solution: number[] } {
  const solution = Array(81).fill(0); fill(solution);
  const puzzle = [...solution]; let removed = 0;
  for (const i of shuffle(Array.from({ length: 81 }, (_, k) => k))) {
    if (removed >= holes) break;
    const keep = puzzle[i]; puzzle[i] = 0;
    if (count([...puzzle], 2) === 1) removed++; else puzzle[i] = keep;
  }
  return { puzzle, solution };
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const emptyNotes = () => Array.from({ length: 81 }, () => new Set<number>());

type Snap = { cells: number[]; notes: Set<number>[]; wrong: Set<number>; at: number };
type Last = { i: number; kind: 'ok' | 'bad' | 'hint' | 'note' | 'undo'; n: number };
type Sweep = { id: number; kind: 'r' | 'c' | 'b'; idx: number };
const UNIT_STYLE = (s: Sweep): CSSProperties => {
  const t = 100 / 9;
  if (s.kind === 'r') return { left: 0, width: '100%', top: `${s.idx * t}%`, height: `${t}%` };
  if (s.kind === 'c') return { top: 0, height: '100%', left: `${s.idx * t}%`, width: `${t}%` };
  return { left: `${(s.idx % 3) * 3 * t}%`, top: `${Math.floor(s.idx / 3) * 3 * t}%`, width: `${3 * t}%`, height: `${3 * t}%` };
};
let tick = 0;

export default function Sudoku() {
  const [level, setLevel] = useState<Level>(() => { try { return (localStorage.getItem('asa.sudoku.level') as Level) || 'easy'; } catch { return 'easy'; } });
  const [game, setGame] = useState(() => generate(LEVELS.find(l => l.id === level)!.holes));
  const [cells, setCells] = useState<number[]>(() => [...game.puzzle]);
  const [notes, setNotes] = useState<Set<number>[]>(emptyNotes);
  const [sel, setSel] = useState<number | null>(null);
  const [pencil, setPencil] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(3);
  const [seconds, setSeconds] = useState(0);
  const [best, setBest] = useState(() => { try { return Number(localStorage.getItem(bestKey(level))) || 0; } catch { return 0; } });
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const [history, setHistory] = useState<Snap[]>([]);
  const [hinted, setHinted] = useState<Set<number>>(new Set());
  const [last, setLast] = useState<Last | null>(null);
  const [sweeps, setSweeps] = useState<Sweep[]>([]);
  const solvedRef = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const solved = cells.every((v, i) => v === game.solution[i]);
  const lost = mistakes >= 3;
  const over = solved || lost;
  useDrill('sudoku', over);

  useEffect(() => { try { localStorage.setItem('asa.sudoku.level', level); } catch { /* ok */ } }, [level]);
  useEffect(() => { if (over) return; const t = window.setInterval(() => setSeconds(s => s + 1), 1000); return () => window.clearInterval(t); }, [over]);
  useEffect(() => {
    if (!solved || solvedRef.current) return; solvedRef.current = true;
    haptic(h => h.notificationOccurred('success'));
    if (!best || seconds < best) { setBest(seconds); try { localStorage.setItem(bestKey(level), String(seconds)); } catch { /* ok */ } }
  }, [solved]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (lost) haptic(h => h.notificationOccurred('error')); }, [lost]);
  useEffect(() => { if (over) window.setTimeout(() => resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 450); }, [over]);

  function restart(next: Level = level) {
    const g = generate(LEVELS.find(l => l.id === next)!.holes);
    setLevel(next); setGame(g); setCells([...g.puzzle]); setNotes(emptyNotes());
    setSel(null); setMistakes(0); setHints(3); setSeconds(0); setWrong(new Set()); solvedRef.current = false;
    setHistory([]); setHinted(new Set()); setLast(null); setSweeps([]);
    try { setBest(Number(localStorage.getItem(bestKey(next))) || 0); } catch { setBest(0); }
  }
  const remember = (at: number) => setHistory(h => [...h.slice(-79), { cells, notes, wrong, at }]);
  /** A row, column or box that became fully correct with this placement gets a light sweep. */
  function sweepFor(i: number, next: number[]) {
    const r = Math.floor(i / 9), c = i % 9, b = box(i), done: Sweep[] = [];
    const full = (pick: (k: number) => boolean) => { for (let k = 0; k < 81; k++) if (pick(k) && next[k] !== game.solution[k]) return false; return true; };
    if (full(k => Math.floor(k / 9) === r)) done.push({ id: ++tick, kind: 'r', idx: r });
    if (full(k => k % 9 === c)) done.push({ id: ++tick, kind: 'c', idx: c });
    if (full(k => box(k) === b)) done.push({ id: ++tick, kind: 'b', idx: b });
    if (!done.length) return;
    setSweeps(s => [...s, ...done]);
    const ids = new Set(done.map(d => d.id));
    window.setTimeout(() => setSweeps(s => s.filter(x => !ids.has(x.id))), 1100);
  }
  function enter(v: number) {
    if (sel === null || over || game.puzzle[sel] || hinted.has(sel)) return;
    if (pencil) {
      if (cells[sel]) return;
      remember(sel);
      setNotes(n => { const c = n.map(s => new Set(s)); if (c[sel].has(v)) c[sel].delete(v); else c[sel].add(v); return c; });
      setLast({ i: sel, kind: 'note', n: ++tick }); haptic(h => h.selectionChanged());
      return;
    }
    if (cells[sel] === v) return;
    remember(sel);
    const ok = game.solution[sel] === v;
    const next = [...cells]; next[sel] = v; setCells(next);
    setWrong(w => { const n = new Set(w); if (ok) n.delete(sel); else n.add(sel); return n; });
    setLast({ i: sel, kind: ok ? 'ok' : 'bad', n: ++tick });
    if (ok) { setNotes(n => { const c = n.map(s => new Set(s)); c[sel].clear(); PEERS[sel].forEach(p => c[p].delete(v)); return c; }); sweepFor(sel, next); haptic(h => h.impactOccurred('light')); }
    else { setMistakes(m => m + 1); haptic(h => h.notificationOccurred('warning')); }
  }
  function erase() {
    if (sel === null || over || game.puzzle[sel] || hinted.has(sel)) return;
    if (!cells[sel] && !notes[sel].size) return;
    remember(sel);
    setCells(c => { const n = [...c]; n[sel] = 0; return n; }); setWrong(w => { const n = new Set(w); n.delete(sel); return n; });
    setNotes(n => { const c = n.map(s => new Set(s)); c[sel].clear(); return c; });
  }
  function hint() {
    if (!hints || over) return;
    const i = sel !== null && cells[sel] !== game.solution[sel] ? sel : cells.findIndex((v, k) => v !== game.solution[k]);
    if (i < 0) return;
    const v = game.solution[i], next = [...cells]; next[i] = v;
    setHints(h => h - 1); setSel(i); setCells(next); setHinted(h => new Set(h).add(i));
    setWrong(w => { const n = new Set(w); n.delete(i); return n; });
    setNotes(n => { const c = n.map(s => new Set(s)); c[i].clear(); PEERS[i].forEach(p => c[p].delete(v)); return c; });
    setLast({ i, kind: 'hint', n: ++tick }); sweepFor(i, next); haptic(h => h.impactOccurred('medium'));
  }
  /** Steps back one entry. Mistakes and spent hints stay spent; a hinted digit stays on the board. */
  function undo() {
    if (!history.length || over) return;
    const s = history[history.length - 1];
    const c = [...s.cells], n = s.notes.map(x => new Set(x)), w = new Set(s.wrong);
    hinted.forEach(i => { c[i] = game.solution[i]; n[i].clear(); w.delete(i); });
    setHistory(h => h.slice(0, -1)); setCells(c); setNotes(n); setWrong(w); setSel(s.at);
    setLast({ i: s.at, kind: 'undo', n: ++tick }); haptic(h => h.selectionChanged());
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') enter(Number(e.key));
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if (sel !== null && e.key.startsWith('Arrow')) { e.preventDefault(); const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key] ?? 0; const n = sel + d; if (n >= 0 && n < 81) setSel(n); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  });   // eslint-disable-line react-hooks/exhaustive-deps

  const digit = sel !== null ? cells[sel] : 0;
  const counts = useMemo(() => { const c = Array(10).fill(0); cells.forEach((v, i) => { if (v && !wrong.has(i)) c[v]++; }); return c; }, [cells, wrong]);
  // cells that clash with a wrong digit: same value in the same row, column or box
  const clash = useMemo(() => { const s = new Set<number>(); wrong.forEach(i => PEERS[i].forEach(p => { if (cells[p] === cells[i]) s.add(p); })); return s; }, [cells, wrong]);
  const levelLabel = LEVELS.find(l => l.id === level)!.label;
  const tone = solved ? 'win' : 'loss';
  const locked = sel === null || over || !!game.puzzle[sel] || hinted.has(sel);

  return <section className="asa-hut hut-game lgc lgc-sd" data-state={solved ? 'win' : lost ? 'loss' : 'play'}>
    <div className="lgc-hall" aria-hidden="true"><i className="lgc-hall-light l" /><i className="lgc-hall-light r" /></div>
    <HutGameHead kicker={`${levelLabel} · тренерская доска`} title="Судоку">
      <span className="lgc-sd-clock" role="timer" aria-label={`Время ${fmt(seconds)}${best ? `, рекорд ${fmt(best)}` : ''}`}>
        <b>{fmt(seconds)}</b><small>{best ? `рекорд ${fmt(best)}` : 'без рекорда'}</small>
      </span>
      <button className="hg-icon" onClick={() => restart()} aria-label="Новая партия" title="Новая партия"><RotateCcw size={20} /></button>
    </HutGameHead>

    <div className="lgc-sd-bar">
      <div className="lgc-seg" role="group" aria-label="Уровень">
        {LEVELS.map(l => <button key={l.id} type="button" className="lgc-chip" aria-pressed={level === l.id} onClick={() => restart(l.id)}>{l.label}</button>)}
      </div>
      <div className="lgc-sd-mist" role="img" aria-label={`Ошибки: ${mistakes} из 3`}>
        <span className="lgc-sd-mist-label">Ошибки</span>
        {[0, 1, 2].map(k => <i key={k} className="lgc-sd-mpuck" data-on={k < mistakes} />)}
      </div>
    </div>

    <div className="lgc-sd-board">
      <span className="lgc-sd-magnet red" aria-hidden="true" /><span className="lgc-sd-magnet blue" aria-hidden="true" />
      <div className="lgc-sd-grid" role="grid" aria-label="Поле 9 на 9">
        {cells.map((v, i) => {
          const given = !!game.puzzle[i], isSel = sel === i, peer = sel !== null && PEERS[i].has(sel), same = !!v && v === digit && !isSel;
          const anim = last && last.i === i ? last : null;
          const r = Math.floor(i / 9), c = i % 9;
          return <button key={i} type="button" role="gridcell" className="lgc-sd-cell" aria-selected={isSel}
            data-given={given} data-hint={hinted.has(i)} data-sel={isSel} data-peer={peer && !isSel} data-same={same} data-wrong={wrong.has(i)} data-clash={clash.has(i) && !wrong.has(i)}
            data-r={r} data-c={c} style={{ '--d': r + c } as CSSProperties}
            aria-label={`строка ${r + 1} столбец ${c + 1}${v ? `, ${v}${wrong.has(i) ? ', ошибка' : ''}` : notes[i].size ? `, заметки ${[...notes[i]].sort().join(' ')}` : ', пусто'}`}
            onClick={() => setSel(i)}>
            {v ? <span key={anim ? anim.n : 'd'} className="lgc-sd-d" data-anim={anim && anim.kind !== 'note' ? anim.kind : undefined}>{v}</span>
              : notes[i].size ? <span className="lgc-sd-notes" aria-hidden="true">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => <i key={d} data-hot={!!digit && d === digit}>{notes[i].has(d) ? d : ''}</i>)}</span> : null}
            {anim && (anim.kind === 'bad' || anim.kind === 'hint') && <i key={`f${anim.n}`} className="lgc-sd-flash" data-kind={anim.kind} aria-hidden="true" />}
          </button>;
        })}
        <span className="lgc-sd-rink" aria-hidden="true" />
        {sel !== null && <span className="lgc-sd-ring" aria-hidden="true" style={{ transform: `translate(${(sel % 9) * 100}%, ${Math.floor(sel / 9) * 100}%)` }} />}
        {sweeps.map(s => <span key={s.id} className="lgc-sd-sweep" data-kind={s.kind} style={UNIT_STYLE(s)} aria-hidden="true" />)}
      </div>
    </div>

    {over ? <div className="lgc-sd-result" ref={resultRef}>
      <HutResult tone={tone} title={solved ? 'Судоку решено' : 'Три ошибки'} detail={<><Trophy size={14} aria-hidden="true" /> {solved ? <>Время <b className="ah-num">{fmt(seconds)}</b>{best ? ` · рекорд ${fmt(best)}` : ''}</> : 'Поле закрыто. Попробуй ещё раз.'}</>}>
        <button className={`ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} onClick={() => restart()}><RotateCcw size={20} />Новая партия</button>
      </HutResult>
    </div> : <>
      <div className="lgc-sd-tools">
        <button type="button" className="lgc-tool" onClick={undo} disabled={!history.length} aria-label="Отменить ход"><Undo2 size={18} aria-hidden="true" />Отменить</button>
        <button type="button" className="lgc-tool" onClick={erase} disabled={locked || (!cells[sel!] && !notes[sel!].size)} aria-label="Стереть клетку"><Eraser size={18} aria-hidden="true" />Стереть</button>
        <button type="button" className="lgc-tool" aria-pressed={pencil} onClick={() => setPencil(p => !p)} aria-label={pencil ? 'Заметки включены' : 'Заметки выключены'}><Pencil size={18} aria-hidden="true" />Заметки</button>
        <button type="button" className="lgc-tool gold" onClick={hint} disabled={!hints} aria-label={`Подсказка, осталось ${hints}`}><Lightbulb size={18} aria-hidden="true" />Подсказка {hints}</button>
      </div>
      <div className="lgc-sd-pad" role="group" aria-label="Цифры">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => <button key={d} type="button" className="lgc-sd-key" data-hot={!!digit && d === digit} data-pencil={pencil}
          disabled={counts[d] >= 9} onClick={() => enter(d)} aria-label={`${pencil ? 'Заметка' : 'Цифра'} ${d}, осталось ${9 - counts[d]}`}>
          {d}<small aria-hidden="true">{9 - counts[d]}</small>
        </button>)}
      </div>
    </>}
    <p className="hg-note lgc-note">В каждой строке, столбце и квадрате 3×3 — цифры от 1 до 9 без повторов. Три ошибки — конец партии. Тренировка без XP и монет.</p>
  </section>;
}
