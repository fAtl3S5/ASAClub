import { useEffect, useRef } from 'react';
import './ice-backdrop.css';
import { isLowEndDevice, isLowPower, onLowPowerChange } from '../lib/devicePerf';

export default function IceBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const scroller = document.querySelector('.main-content');
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !scroller || !ctx) return;
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    // a weak phone draws the waves 15 times a second at a pixel ratio of 1; on a low battery they stand still
    const lite = isLowEndDevice();
    const reduced = { get matches() { return reducedQuery.matches || isLowPower(); } };
    const frameGap = 1000 / (lite ? 15 : 30);
    let frame = 0, width = 1, height = 1, last = 0, elapsed = 0;
    let targetX = 0, targetY = 0, x = 0, y = 0;

    const draw = (time: number) => {
      ctx.fillStyle = '#0b0b0c';
      ctx.fillRect(0, 0, width, height);
      const drift = reduced.matches ? 0 : Math.min(scroller.scrollTop * 0.04, 70);
      const amplitude = Math.min(height * 0.16, 150);
      const colors = ['111,149,236', '244,244,242', '42,92,198'];
      for (let band = 0; band < 3; band++) {
        const point = (u: number, line: number) => [
          u * (width + 120) - 60,
          height * (0.13 + band * 0.34) + line * 8
          + Math.sin(u * Math.PI * 1.8 + band * 1.6 + time * 0.12) * amplitude
          + Math.sin(u * Math.PI * 4 - time * 0.08) * 12
          + x * Math.sin(u * Math.PI) * (band + 1) + y - drift * (0.4 + band * 0.2),
        ];
        const ink = ctx.createLinearGradient(0, 0, width, height * 0.2);
        ink.addColorStop(0, `rgba(${colors[band]},0.06)`);
        ink.addColorStop(0.35, `rgba(${colors[band]},0.24)`);
        ink.addColorStop(0.7, `rgba(${colors[band]},0.42)`);
        ink.addColorStop(1, `rgba(${colors[band]},0.10)`);
        ctx.strokeStyle = ink;
        for (let line = 0; line < 12; line++) {
          ctx.beginPath();
          for (let step = 0; step <= 48; step++) {
            const [px, py] = point(step / 48, line);
            if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.lineWidth = line % 4 === 0 ? 1.2 : 0.6;
          ctx.stroke();
        }
        // Short travelling highlights follow the same curves, without particles or flashes.
        const start = (time * 0.018 + band * 0.29) % 1;
        ctx.beginPath();
        for (let step = 0; step <= 12; step++) {
          const [px, py] = point(Math.min(1, start + step * 0.004), 4);
          if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = `rgba(${colors[band]},0.65)`;
        ctx.stroke();
      }
    };
    const tick = (stamp: number) => {
      if (reduced.matches || document.hidden) { sync(); return; }
      if (stamp - last >= frameGap) {
        elapsed += last ? Math.min((stamp - last) / 1000, 0.1) : 0;
        last = stamp;
        x += (targetX - x) * 0.12;
        y += (targetY - y) * 0.12;
        draw(elapsed);
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (reduced.matches) { x = y = targetX = targetY = 0; draw(0); }
      else if (!document.hidden) { draw(elapsed); frame = requestAnimationFrame(tick); }
      canvas.dataset.motion = reduced.matches ? 'still' : document.hidden ? 'paused' : 'animated';
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sync();
    };
    const move = (event: PointerEvent) => {
      if (reduced.matches) return;
      targetX = (event.clientX / width - 0.5) * 24;
      targetY = (event.clientY / height - 0.5) * 20;
    };
    const reset = () => { targetX = targetY = 0; };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', move, { passive: true });
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', sync);
    reducedQuery.addEventListener('change', sync);
    const offPower = onLowPowerChange(sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', sync);
      reducedQuery.removeEventListener('change', sync);
      offPower();
    };
  }, []);
  return <div className="ice-backdrop" aria-hidden="true"><canvas ref={ref} className="ice-backdrop-canvas" /></div>;
}
