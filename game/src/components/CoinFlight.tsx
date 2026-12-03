import { useEffect, useState } from 'react';

const EVENT = 'asa:coins-gain';
type Flight = { id: number; x: number; y: number; dx: number; dy: number; n: number; amount: number };

/** Coins earned: a handful of coins leaves `from` (an element or the middle of the screen) and flies into the coin counter. */
export function flyCoins(amount: number, from?: Element | null) {
  if (!(amount > 0)) return;
  let x = window.innerWidth / 2, y = window.innerHeight * 0.55;
  if (from) { const r = from.getBoundingClientRect(); if (r.width || r.height) { x = r.left + r.width / 2; y = r.top + r.height / 2; } }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { x, y, amount } }));
}

const targetBox = () => {
  // the card room has its own wallet in the top bar; elsewhere the coin chip of the header
  const el = document.querySelector('.hut-coins') ?? document.querySelector('.ins-header-balance:not(.ins-gems)');
  return el?.getBoundingClientRect() ?? null;
};

export default function CoinFlight() {
  const [flights, setFlights] = useState<Flight[]>([]);
  useEffect(() => {
    const timers: number[] = [];
    const on = (event: Event) => {
      const d = (event as CustomEvent<{ x: number; y: number; amount: number }>).detail;
      const box = targetBox();
      if (!d || !box || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const id = performance.now() + Math.random();
      const n = Math.max(4, Math.min(12, Math.round(Math.log10(d.amount + 1) * 3)));
      setFlights(list => [...list, { id, x: d.x, y: d.y, dx: box.left + box.width / 2 - d.x, dy: box.top + box.height / 2 - d.y, n, amount: d.amount }]);
      timers.push(window.setTimeout(() => setFlights(list => list.filter(f => f.id !== id)), 1700));
      // the counter pops when the first coins arrive
      timers.push(window.setTimeout(() => {
        const el = document.querySelector('.hut-coins') ?? document.querySelector('.ins-header-balance:not(.ins-gems)');
        el?.classList.add('coin-pop'); window.setTimeout(() => el?.classList.remove('coin-pop'), 600);
      }, 900));
    };
    window.addEventListener(EVENT, on);
    return () => { window.removeEventListener(EVENT, on); timers.forEach(clearTimeout); };
  }, []);
  if (!flights.length) return null;
  return (
    <div className="coin-flight" aria-hidden="true">
      {flights.map(f => (
        <div key={f.id} className="coin-flight-group" style={{ left: f.x, top: f.y }}>
          <b className="coin-flight-amount">+{f.amount.toLocaleString('ru-RU')} ₳</b>
          {Array.from({ length: f.n }, (_, i) => (
            <i key={i} className="coin-flight-coin"
              style={{ '--dx': `${f.dx}px`, '--dy': `${f.dy}px`, '--sx': `${Math.round(Math.cos(i * 2.4) * 36)}px`, '--sy': `${Math.round(-18 - ((i * 13) % 34))}px`, '--d': `${i * 70}ms` } as React.CSSProperties} />
          ))}
        </div>
      ))}
    </div>
  );
}
