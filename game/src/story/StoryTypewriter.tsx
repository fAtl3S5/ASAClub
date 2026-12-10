import { useEffect, useRef, useState, type ReactNode } from 'react';

type Props = {
  text: string;
  heading?: ReactNode;
  className?: string;
  containerClassName?: string;
  paused?: boolean;
  /** Characters per second. */
  cps?: number;
  onDone?: (done: boolean, instant?: boolean) => void;
};

/** Comic dialogue that types out; tap/click finishes instantly. */
export function StoryTypewriter({ text, heading, className, containerClassName, paused, cps = 18, onDone }: Props) {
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
    if (paused) return;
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
  }, [text, cps, onDone, paused]);

  function finish() {
    if (done || paused) return;
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    setShown(text.length);
    setDone(true);
    onDone?.(true, true);
  }

  return (
    <div className={containerClassName} data-typing={!done && !paused ? '' : undefined} onClick={finish}>
      {heading}
      <p className={className}>
        <span className="hm-story__sr-only">{text}</span>
        <span aria-hidden="true">{text.slice(0, shown)}</span>
        {!done ? <span className="hm-story__caret" aria-hidden="true" /> : null}
      </p>
      {!done && !paused && (
        <button className="hm-story__reveal" type="button">
          <span className="hm-story__tap-hint">Показать весь текст</span>
        </button>
      )}
    </div>
  );
}
