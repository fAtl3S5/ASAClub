import { useEffect, useRef, useState } from 'react';

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** `intro` counts the number up from zero on first show (skipped under reduced motion); later changes always tween. */
export default function PlayerAmount({ value, suffix, intro = false }: { value: number; suffix?: string; intro?: boolean }) {
  const amount = Math.round(value || 0);
  const countUp = intro && amount > 0 && !reducedMotion();
  const [shown, setShown] = useState(countUp ? 0 : amount);
  const [changing, setChanging] = useState(false);
  // the value currently on screen: a new tween starts from here (also survives StrictMode's double effect run)
  const previous = useRef(countUp ? 0 : amount);
  useEffect(() => {
    const from = previous.current;
    if (from === amount || reducedMotion()) {
      previous.current = amount; setShown(amount); setChanging(false); return;
    }
    setChanging(true);
    const start = performance.now();
    const duration = from === 0 && intro ? 900 : 450;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      previous.current = Math.round(from + (amount - from) * (1 - (1 - progress) ** 3));
      setShown(previous.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setChanging(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount]); // eslint-disable-line react-hooks/exhaustive-deps -- `intro` only shapes the first tween
  const compact = Math.abs(amount) >= 100000;
  const full = amount.toLocaleString('ru-RU');
  return <strong className={'ins-amount' + (compact ? ' player-amount-compact' : '') + (changing ? ' is-changing' : '')} title={full} aria-label={full + (suffix || '')}>
    {compact ? shown.toLocaleString('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).replace(/\s/g, '').replace('тыс.', 'K').replace('млн', 'M') : shown.toLocaleString('ru-RU')}{suffix && <small>{suffix}</small>}
  </strong>;
}
