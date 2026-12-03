import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import Icon from '../Icon';

// Small motion helpers for the shop: a number that rolls to its new value, and coins that fly from a bought card to the
// wallet chip. Everything animates transform/opacity only and is skipped when the viewer prefers reduced motion.
const EVENT = 'asa:coin-burst';

export function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/** Rolls from the previous value to the new one; the first value is shown as is. */
export function useAnimatedNumber(value: number | null | undefined, ms = 650) {
  const [shown, setShown] = useState(value ?? null);
  const from = useRef(value ?? null);
  useEffect(() => {
    if (value == null) { setShown(null); return; }
    const start = from.current;
    from.current = value;
    if (start == null || start === value || prefersReducedMotion()) { setShown(value); return; }
    let frame = 0; const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

/** Sends a handful of coins from this element toward the wallet chip (if the shop page is listening). */
export function emitCoinBurst(from: Element | null | undefined | (() => Element | null | undefined)) {
  // measure after the next paint, so messages that appear with the purchase have already moved the card
  if (typeof from === 'function') { requestAnimationFrame(() => requestAnimationFrame(() => emitCoinBurst(from()))); return; }
  if (!from) return;
  const r = from.getBoundingClientRect();
  if (!r.width && !r.height) return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2 } }));
}

type Burst = { id: number; x: number; y: number; dx: number; dy: number };
const COINS = [[-26, -30], [-8, -44], [12, -36], [28, -22], [-18, -12], [6, -20], [20, -48]];

/** Listens for bursts and flies coins to `target`; calls onLand when they arrive (also when motion is reduced). */
export function CoinBurst({ target, onLand }: { target: RefObject<HTMLElement>; onLand?: () => void }) {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const land = useRef(onLand); land.current = onLand;
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ x: number; y: number }>).detail;
      const box = target.current?.getBoundingClientRect();
      if (!detail || !box || prefersReducedMotion()) { land.current?.(); return; }
      const id = performance.now() + Math.random();
      setBursts(list => [...list, { id, x: detail.x, y: detail.y, dx: box.left + box.width / 2 - detail.x, dy: box.top + box.height / 2 - detail.y }]);
      timers.push(setTimeout(() => land.current?.(), 760));
      timers.push(setTimeout(() => setBursts(list => list.filter(b => b.id !== id)), 1200));
    };
    window.addEventListener(EVENT, listener);
    return () => { window.removeEventListener(EVENT, listener); timers.forEach(clearTimeout); };
  }, [target]);
  if (!bursts.length) return null;
  return <div className="hr-coin-layer" aria-hidden="true">{bursts.map(b => <span key={b.id} className="hr-coin-burst" style={{ left: b.x, top: b.y }}>
    {COINS.map(([sx, sy], i) => <i key={i} style={{ '--sx': `${sx}px`, '--sy': `${sy}px`, '--dx': `${b.dx}px`, '--dy': `${b.dy}px`, '--k': i } as CSSProperties}><Icon name="coin" size={18} tone="gold" /></i>)}
    <b className="hr-coin-ring" />
  </span>)}</div>;
}
