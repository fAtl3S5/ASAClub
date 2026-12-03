import React, { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from './HockeyUi';
import { sfx } from './HockeySound';

// A number that runs to its new value instead of jumping (the wallet, the score). Returns the shown value and
// which way it last moved, so the place can flash green or red.
export function useCountUp(value: number | null, ms = 700): { shown: number | null; dir: 'up' | 'down' | null } {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<number | null>(value);
  const [dir, setDir] = useState<'up' | 'down' | null>(null);
  const from = useRef<number | null>(value);
  useEffect(() => {
    if (value === null) { setShown(null); return undefined; }
    const start = from.current;
    from.current = value;
    if (start === null || start === value || reduced) { setShown(value); return undefined; }
    setDir(value > start ? 'up' : 'down');
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const ease = 1 - Math.pow(1 - k, 3);
      setShown(start + (value - start) * ease);
      if (k < 1) raf = requestAnimationFrame(step);
      else window.setTimeout(() => setDir(null), 500);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, reduced]);
  return { shown, dir };
}

// A card you can turn in your hand: it leans after the finger or the mouse, a glare slides over it, holographic
// cards shift colour; left alone it sways a little. Values go straight to CSS variables, no re-render per move.
export function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const move = (e: { clientX: number; clientY: number }) => {
    const el = ref.current;
    if (!el || reduced) return;
    const r = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    el.classList.add('held');
    el.style.setProperty('--ry', `${(x - 0.5) * 24}deg`);
    el.style.setProperty('--rx', `${(0.5 - y) * 20}deg`);
    el.style.setProperty('--gx', `${x * 100}%`);
    el.style.setProperty('--gy', `${y * 100}%`);
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove('held');
    for (const k of ['--ry', '--rx', '--gx', '--gy']) el.style.removeProperty(k);
  };
  return (
    <div ref={ref} className={`hut-tilt ${className}`} onPointerMove={move} onPointerDown={move} onPointerLeave={leave} onPointerUp={leave}
      onPointerCancel={leave}>
      <div className="hut-tilt-inner">
        {children}
        <span className="hut-glare" aria-hidden="true" />
      </div>
    </div>
  );
}

// Coins fly from a point (the button that paid out) to the wallet in the top bar, one after another, and the
// wallet gives a little bounce as they land. Uses the Web Animations API on throwaway nodes; nothing re-renders.
export function flyCoins(from: Element | null, count = 10) {
  if (typeof window === 'undefined' || !from) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const target = document.querySelector('.hut-coins');
  if (!target) return;
  const a = from.getBoundingClientRect(), b = target.getBoundingClientRect();
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
  const n = Math.max(4, Math.min(16, count));
  sfx.coin();
  for (let i = 0; i < n; i += 1) {
    const coin = document.createElement('span');
    coin.className = 'hut-fly-coin';
    coin.textContent = '₳';
    coin.style.left = `${x0}px`;
    coin.style.top = `${y0}px`;
    document.body.appendChild(coin);
    const spread = (i - n / 2) * 9, lift = 60 + (i % 4) * 22;
    const run = coin.animate([
      { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0 },
      { transform: `translate(calc(-50% + ${spread}px), calc(-50% - ${lift}px)) scale(1.15)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${x1 - x0}px), calc(-50% + ${y1 - y0}px)) scale(0.6)`, opacity: 0.9 },
    ], { duration: 900 + i * 40, delay: i * 55, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'both' });
    run.onfinish = () => {
      coin.remove();
      if (i === n - 1) target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
    };
  }
}

// The moment something levels up: rays turn behind a big number that drops in, the name above, what it gives
// below. Closes by itself or on a tap.
// The big word is one line at any phone width: it shrinks until it fits the screen, never breaks inside a word.
function fitOneLine(word: HTMLElement | null, box: HTMLElement | null) {
  if (!word || !box) return;
  const max = box.clientWidth - 40;                       // the overlay's own side padding
  let size = 0;
  word.style.whiteSpace = 'nowrap';
  word.style.fontSize = '';                               // back to the CSS size first, so a later pass can grow it again
  size = parseFloat(getComputedStyle(word).fontSize);
  word.style.fontSize = `${size}px`;
  for (let i = 0; i < 60 && size > 22 && word.scrollWidth > max; i++) {
    size -= 2;
    word.style.fontSize = `${size}px`;
  }
  if (word.scrollWidth > max) word.style.whiteSpace = 'normal';   // too long even at the smallest size: break between words only
}

export function LevelUp({ title, level, line, metal = 'blue', onDone }: {
  title: string; level: number | string; line?: string; metal?: 'blue' | 'bronze' | 'silver' | 'gold' | 'elite'; onDone: () => void;
}) {
  const done = useRef(onDone);
  done.current = onDone;
  const box = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    fitOneLine(word.current, box.current);
    const fonts = document.fonts;
    if (fonts?.ready) void fonts.ready.then(() => fitOneLine(word.current, box.current));
  }, [level, title]);
  useEffect(() => {
    sfx.levelUp();
    const t = window.setTimeout(() => done.current(), 2800);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div ref={box} className={`hut-levelup metal-${metal}`} role="status" onClick={onDone}>
      <span className="hut-levelup-rays" aria-hidden="true" />
      <span className="hut-levelup-ring" aria-hidden="true" />
      <p className="hut-levelup-title">{title}</p>
      <p ref={word} className="hut-levelup-level hk-num">{level}</p>
      {line && <p className="hut-levelup-line">{line}</p>}
      <span className="hut-levelup-sparks" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--a': `${i * 22.5}deg`, '--d': `${90 + (i % 4) * 26}px` } as React.CSSProperties} />)}
      </span>
    </div>
  );
}

// The arena behind the whole game: slow aurora of the club light, a glossy ice horizon, two soft searchlights,
// frost drifting down and a fine film grain over it all, like a broadcast menu.
export function StageFx() {
  return (
    <div className="hut-stage-fx" aria-hidden="true">
      <span className="hut-aurora a" />
      <span className="hut-aurora b" />
      <span className="hut-aurora c" />
      <span className="hut-horizon" />
      <span className="hut-beam l" />
      <span className="hut-beam r" />
      <span className="hut-grain" />
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 1.7)}s`, animationDuration: `${12 + (i % 5) * 3}s` }} />
      ))}
    </div>
  );
}

// A touch you can feel: Telegram's haptics on a phone, plain vibration elsewhere, nothing with reduced motion.
type Haptic = 'tick' | 'light' | 'medium' | 'heavy' | 'success';
export function haptic(kind: Haptic) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const hf = (window.Telegram?.WebApp as unknown as { HapticFeedback?: {
    impactOccurred(s: string): void; notificationOccurred(s: string): void; selectionChanged(): void } } | undefined)?.HapticFeedback;
  try {
    if (hf) {
      if (kind === 'tick') hf.selectionChanged();
      else if (kind === 'success') hf.notificationOccurred('success');
      else hf.impactOccurred(kind);
      return;
    }
    navigator.vibrate?.({ tick: 5, light: 10, medium: 18, heavy: 32, success: [12, 40, 24] }[kind]);
  } catch { /* haptics are a nicety */ }
}
