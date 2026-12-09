import { useEffect, useRef, useState } from 'react';

type Props = {
  text: string;
  className?: string;
  /** Characters revealed per tick; higher = faster. */
  cps?: number;
  onDone?: (done: boolean) => void;
};

/** Comic dialogue that types out; tap/click finishes instantly. */
export function StoryTypewriter({ text, className, cps = 18, onDone }: Props) {
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const reduce = useRef(false);

  useEffect(() => {
    reduce.current = typeof window !== 'undefined'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    setShown(0);
    setDone(false);
    onDone?.(false);
    if (!text) {
      setDone(true);
      onDone?.(true);
      return;
    }
    if (reduce.current) {
      setShown(text.length);
      setDone(true);
      onDone?.(true);
      return;
    }
    let i = 0;
    const step = 1;
    const tickMs = Math.max(22, Math.round(1000 / Math.max(12, cps)));
    const id = window.setInterval(() => {
      i = Math.min(text.length, i + step);
      setShown(i);
      if (i >= text.length) {
        window.clearInterval(id);
        setDone(true);
        onDone?.(true);
      }
    }, tickMs);
    return () => window.clearInterval(id);
  }, [text, cps, onDone]);

  function finish() {
    if (done) return;
    setShown(text.length);
    setDone(true);
    onDone?.(true);
  }

  return (
    <p
      className={className}
      onClick={finish}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') finish(); }}
      role="text"
    >
      {text.slice(0, shown)}
      {!done ? <span className="hm-story__caret" aria-hidden="true" /> : null}
    </p>
  );
}
