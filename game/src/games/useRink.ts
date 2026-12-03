import { useEffect, useRef } from 'react';
import { drawRink, HockeyFx, RINK, type HockeyEvent, type RenderState } from './airhockey';
import { hockeyFeel } from './airhockeySound';

/** Inside the Telegram WebApp, keep a swipe on the rink from closing the app (Bot API 7.7+). */
type SwipeApi = { disableVerticalSwipes?: () => void; enableVerticalSwipes?: () => void; isVerticalSwipesEnabled?: boolean };

/**
 * While a rink is on screen: no swipe-to-close, no page bounce, no pinch/double-tap zoom.
 * Everything is restored on unmount.
 */
export function usePlaySurface() {
  useEffect(() => {
    const tg = window.Telegram?.WebApp as unknown as SwipeApi | undefined;
    const wasEnabled = tg?.isVerticalSwipesEnabled !== false;
    try { tg?.disableVerticalSwipes?.(); } catch { /* older clients */ }
    const root = document.documentElement;
    const before = root.style.overscrollBehavior;
    root.style.overscrollBehavior = 'none';
    const stop = (event: Event) => event.preventDefault();
    document.addEventListener('gesturestart', stop);
    document.addEventListener('dblclick', stop);
    return () => {
      try { if (wasEnabled) tg?.enableVerticalSwipes?.(); } catch { /* older clients */ }
      root.style.overscrollBehavior = before;
      document.removeEventListener('gesturestart', stop);
      document.removeEventListener('dblclick', stop);
    };
  }, []);
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Turn physics events into sparks, sound and haptics. `mine` says which paddle is the viewer's. */
export function playEvents(events: HockeyEvent[], fx: HockeyFx, mine: 'bottom' | 'top' = 'bottom') {
  for (const e of events) {
    if (e.kind === 'paddle') { fx.burst(e.x, e.y, e.power, e.side === 'top' ? 352 : 196); hockeyFeel.paddle(e.power, e.side === mine); }
    else if (e.kind === 'wall') { if (e.power > 0.25) fx.burst(e.x, e.y, e.power * 0.6, 210); hockeyFeel.wall(e.power); }
    else if (e.kind === 'goal' && e.side) { fx.goal(e.side); hockeyFeel.goal(e.side === mine); }
  }
  events.length = 0;
}

/**
 * The render loop: sizes the canvas for the device pixel ratio once, then every animation frame asks `frame`
 * (given the real elapsed ms) for positions and paints them. Physics stepping lives in `frame`.
 */
export function useRinkLoop(canvas: React.RefObject<HTMLCanvasElement>, frame: (elapsedMs: number) => RenderState | null,
  fx: HockeyFx, onError: (message: string) => void) {
  const frameRef = useRef(frame);
  frameRef.current = frame;
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) { onError('Не удалось открыть игровое поле. Перезапустите приложение.'); return undefined; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = RINK.width * dpr; el.height = RINK.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const reduced = reducedMotion();
    let raf = 0, last = 0;
    const loop = (now: number) => {
      const elapsed = last ? Math.min(now - last, 100) : 0;
      last = now;
      const state = frameRef.current(elapsed);
      if (state) {
        fx.update(elapsed, state.puck, state.speed ?? 0, reduced);
        if (reduced) fx.shake = 0;
        drawRink(ctx, state, fx);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Pointer position in rink units; touch lifts the paddle `lift` CSS px above the finger so it stays visible. */
export function rinkPoint(event: { clientX: number; clientY: number; pointerType: string }, el: HTMLElement, lift: number) {
  const box = el.getBoundingClientRect();
  const scale = RINK.width / box.width;
  return {
    x: (event.clientX - box.left) * scale,
    y: (event.clientY - box.top) * scale,
    lift: event.pointerType === 'touch' ? lift * scale : 0,
  };
}
