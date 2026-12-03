import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from './HockeySound';
import { useReducedMotion } from './HockeyUi';
import '../hm7-shell.css';
import '../hm8-cards.css';

// The opening reel, as in a case-opening game: a strip of prizes runs under a marker, slows down for a long time and
// stops with the prize under the marker. The prize is decided by the server BEFORE the reel runs: the caller puts it
// at `winIndex`, the reel only shows it. A tap during the spin jumps to the result; reduced motion shows it at once.
export type ReelRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type ReelItem = { key: string; title: string; rarity: ReelRarity; image?: string; node?: ReactNode };

export const REEL_RARITY_LABEL: Record<ReelRarity, string> = { common: 'Обычный', rare: 'Редкий', epic: 'Эпический', legendary: 'Легендарный' };

const CELL = 120, GAP = 8, STEP = CELL + GAP;
const SPIN_MS = 5200;      // the board's number: a long ease-out, about five seconds
const HOLD_MS = 900;       // the prize stays under the marker before the reel hands over
const SKIP_HOLD_MS = 350;  // the same pause after a tap that skipped the spin
// sparks thrown out of the winning cell when the reel stops (fixed, so every landing looks the same)
const LAND_SPARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + 0.2;
  return { x: Math.round(Math.cos(a) * (70 + (i % 3) * 18)), y: Math.round(Math.sin(a) * (54 + (i % 2) * 16)), d: (i % 4) * 0.03 };
});

/** Builds a strip for the reel from what can really drop. `pool` is every possible prize with its weight (chance);
 *  the filler cells are drawn from it by weight, so a rare prize passes by as rarely as it drops. `win` is the prize
 *  the server gave; it is put near the end of the strip. Returns what LootReel takes. */
export function buildReel<T extends ReelItem>(pool: { item: T; weight: number }[], win: ReelItem, length = 36, winAt = 30): { items: ReelItem[]; winIndex: number } {
  const usable = pool.filter(p => p.weight > 0);
  const total = usable.reduce((s, p) => s + p.weight, 0);
  const draw = (): ReelItem => {
    if (!usable.length || total <= 0) return win;
    let x = Math.random() * total;
    for (const p of usable) { x -= p.weight; if (x < 0) return p.item; }
    return usable[usable.length - 1].item;
  };
  const items: ReelItem[] = [];
  for (let i = 0; i < length; i += 1) {
    if (i === winAt) { items.push({ ...win, key: `${win.key}#win` }); continue; }
    let it = draw();
    // no two equal neighbours when the pool allows it: the strip reads as moving
    for (let tries = 0; tries < 4 && usable.length > 1 && items[i - 1] && items[i - 1].key.split('#')[0] === it.key; tries += 1) it = draw();
    items.push({ ...it, key: `${it.key}#${i}` });
  }
  return { items, winIndex: winAt };
}

export function LootReel({ items, winIndex, onDone, className }: {
  items: ReelItem[]; winIndex: number; onDone: () => void; className?: string;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'spin' | 'landed'>('ready');
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const told = useRef(false);
  // where inside the winning cell the marker stops: a little off the middle, as a real reel does, never on the edge
  const [offset] = useState(() => Math.round((Math.random() - 0.5) * (CELL - 44)));

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const xStart = -40;
  const xStop = -(winIndex * STEP + CELL / 2 + offset - width / 2);
  const land = () => setPhase(p => (p === 'landed' ? p : 'landed'));

  // start one frame after the strip has been laid out, so the browser animates from the start position
  useEffect(() => {
    if (!width || phase !== 'ready') return undefined;
    if (reduced) { setPhase('landed'); return undefined; }
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setPhase('spin')));
    return () => cancelAnimationFrame(raf);
  }, [width, phase, reduced]);

  // the spin: a tick every time a cell passes the marker, read from where the strip really is
  useEffect(() => {
    if (phase !== 'spin') return undefined;
    let raf = 0, lastCell = -1;
    const watch = () => {
      const el = strip.current;
      if (el) {
        const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
        const cell = Math.floor((width / 2 - m.m41) / STEP);
        if (cell !== lastCell) { if (lastCell !== -1) sfx.ui('tap'); lastCell = cell; }
      }
      raf = requestAnimationFrame(watch);
    };
    raf = requestAnimationFrame(watch);
    const t = window.setTimeout(land, SPIN_MS + 80);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t); };
  }, [phase, width]);

  const skipped = useRef(false);
  useEffect(() => {
    if (phase !== 'landed') return undefined;
    if (!reduced) sfx.ui('reward');
    const t = window.setTimeout(() => { if (!told.current) { told.current = true; doneRef.current(); } }, reduced ? 0 : skipped.current ? SKIP_HOLD_MS : HOLD_MS);
    return () => window.clearTimeout(t);
  }, [phase, reduced]);

  const skip = () => { if (phase === 'spin' || phase === 'ready') { skipped.current = true; land(); } };
  const win = items[winIndex];
  const x = phase === 'ready' ? xStart : xStop;
  const style: CSSProperties = {
    transform: `translate3d(${x}px, 0, 0)`,
    transition: phase === 'spin' ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.8, 0.14, 1)` : 'none',
  };

  return (
    <div className={`hm7-reel is-${phase} land-${win?.rarity ?? 'common'}${className ? ` ${className}` : ''}`}
      onClick={e => { e.stopPropagation(); skip(); }}>
      <div className="hm7-reel-status" role="status" aria-live="polite">
        <span>{phase === 'landed' ? 'Тебе выпало' : 'Крутим…'}</span>
        <b className={`rar-${win?.rarity ?? 'common'}`}>{phase === 'landed' && win ? win.title : ' '}</b>
      </div>
      <div className="hm7-reel-window" ref={box}>
        <div className="hm7-reel-strip" ref={strip} style={style} onTransitionEnd={e => { if (e.target === strip.current) land(); }}>
          {items.map((it, i) => (
            <div key={it.key} className={`hm7-reel-cell rar-${it.rarity}${phase === 'landed' && i === winIndex ? ' win' : ''}`} aria-hidden={i !== winIndex}>
              <span className="hm7-reel-art">
                {it.node ?? (it.image ? <img src={it.image} alt="" width={84} height={84} decoding="async" draggable={false} /> : null)}
              </span>
              <b className="hm7-reel-name">{it.title}</b>
              <small className="hm7-reel-rar">{REEL_RARITY_LABEL[it.rarity]}</small>
            </div>
          ))}
        </div>
        <i className="hm7-reel-line" aria-hidden="true" />
        {phase === 'landed' && (
          // round 8: the landing lights up in the colour of the prize's rarity: a flash from the marker, a ring, sparks
          <span className={`hm8-land rar-${win?.rarity ?? 'common'}${reduced ? ' still' : ''}`} aria-hidden="true">
            <i className="hm8-land-flash" /><i className="hm8-land-ring" />
            {LAND_SPARKS.map((sp, i) => <i key={i} className="hm8-land-spark" style={{ '--x': `${sp.x}px`, '--y': `${sp.y}px`, animationDelay: `${sp.d}s` } as CSSProperties} />)}
          </span>
        )}
        <svg className="hm7-reel-arrow top" width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><path d="M0 0h24L12 14z" /></svg>
        <svg className="hm7-reel-arrow bottom" width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><path d="M0 14h24L12 0z" /></svg>
        <i className="hm7-reel-fade left" aria-hidden="true" /><i className="hm7-reel-fade right" aria-hidden="true" />
      </div>
      <p className="hm7-reel-note">
        {phase === 'landed' ? 'Приз уже твой.' : 'Приз выбран сервером ещё до прокрутки. Нажми, чтобы показать сразу.'}
      </p>
    </div>
  );
}

export default LootReel;
