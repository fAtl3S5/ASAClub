import { useEffect, useRef, useState } from 'react';

type Props = {
  text: string;
  className?: string;
  /** Characters per second. */
  cps?: number;
  onDone?: (done: boolean) => void;
};

/** Comic dialogue that types out; tap/click finishes instantly. */
export function StoryTypewriter({ text, className, cps = 18, onDone }: Props) {
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const reduce = useRef(false);
  const timer = useRef<number | null>(null);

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
    const id = timer.current = window.setInterval(() => {
      i = Math.min(text.length, i + step);
      setShown(i);
      if (i >= text.length) {
        window.clearInterval(id);
        timer.current = null;
        setDone(true);
        onDone?.(true);
      }
    }, tickMs);
    return () => window.clearInterval(id);
  }, [text, cps, onDone]);

  function finish() {
    if (done) return;
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    setShown(text.length);
    setDone(true);
    onDone?.(true);
  }

  return (
    <div>
      <p className={className} onClick={finish}>
        <span className="hm-story__sr-only">{text}</span>
        <span aria-hidden="true">{text.slice(0, shown)}</span>
        {!done ? <span className="hm-story__caret" aria-hidden="true" /> : null}
      </p>
      {!done && <button className="hm-story__tap-hint" type="button" onClick={finish}>Показать весь текст</button>}
    </div>
  );
}
