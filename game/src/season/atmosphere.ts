import { cue } from './direction';

// Render in CSS pixels. A layer of live particles sits over the still with no
// resampling of faces. Time integration pauses when the WebView is hidden.
export function atmosphere(canvas: HTMLCanvasElement, id: number) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const c = ctx;
  const mode = cue(id);
  let w = 0,
    h = 0,
    t = 0,
    last = 0,
    raf = 0,
    visible = true;
  const resize = () => {
    const r = canvas.getBoundingClientRect(),
      d = Math.min(window.devicePixelRatio || 1, 1.8);
    w = r.width;
    h = r.height;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    c.setTransform(d, 0, 0, d, 0, 0);
  };
  resize();
  const rnd = Math.random;
  const bits = Array.from(
    {
      length:
        mode === 'sparks'
          ? 112
          : mode === 'rain'
            ? 123
            : mode === 'confetti'
              ? 125
              : mode === 'dust'
                ? 28
                : 78,
    },
    () => ({
      x: rnd(),
      y: rnd(),
      z: 0.15 + rnd() ** 2,
      spin: rnd() * 6.28,
      life: rnd(),
      vx: rnd(),
      vy: rnd(),
    }),
  );
  function glow(x: number, y: number, d: number, rgb: string, opacity: number) {
    const g = c.createRadialGradient(x, y, 0, x, y, d);
    g.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g;
    c.fillRect(x - d, y - d, d * 2, d * 2);
  }
  function beam(origin: number, angle: number, alpha: number) {
    c.save();
    c.translate(origin * w, -0.08 * h);
    c.rotate(angle);
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(144,213,255,' + alpha + ')');
    grad.addColorStop(1, 'rgba(110,200,255,0)');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(-2, 0);
    c.lineTo(w * 0.115, h);
    c.lineTo(-w * 0.115, h);
    c.lineTo(2, 0);
    c.fill();
    c.restore();
  }
  function paint() {
    c.clearRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    if (id === 32 || id === 31 || id === 37) {
      // Condensation hits the wet floor at staggered intervals.
      for (let k = 0; k < 3; k++) {
        const f = (t * 0.46 + k * 0.41) % 1,
          x = w * [0.26, 0.66, 0.92][k],
          y = h * [0.76, 0.81, 0.65][k];
        if (f < 0.21) {
          const yy = y * (f / 0.21) ** 2;
          c.fillStyle = 'rgba(193,230,252,.34)';
          c.fillRect(x, yy, 1.3, 4 + 12 * f);
        } else if (f < 0.53) {
          const u = (f - 0.21) / 0.32;
          c.strokeStyle = 'rgba(180,220,245,' + 0.43 * (1 - u) + ')';
          c.lineWidth = 1.1;
          c.beginPath();
          c.ellipse(x, y, w * 0.074 * u, h * 0.012 * u, 0, 0, 2 * Math.PI);
          c.stroke();
          glow(x, y, w * 0.04, '120,183,233', 0.13 * (1 - u));
        }
      }
    }
    if (mode === 'arena' || mode === 'confetti') {
      for (let i = 0; i < 4; i++)
        beam(i % 2 ? 0.91 : 0.09, (i % 2 ? 1 : -1) * (0.36 + 0.24 * Math.cos(t * 0.8 + i) + i * 0.09), 0.12);
      glow(w * (0.48 + 0.38 * Math.cos(t * 0.97)), h * 0.11, w * 0.36, '83,169,255', 0.24);
      if (id === 53 || id === 26 || id === 3) {
        const pulse = Math.max(0, Math.sin(t * 4.6)) ** 35;
        glow(
          w * (0.06 + 0.88 * (0.5 + 0.5 * Math.sin(5.3 * t))),
          h * 0.38,
          w * 0.156,
          '180,216,255',
          0.48 * pulse,
        );
      }
    }
    if (mode === 'lights' || mode === 'rain') {
      const u = (t * 0.35) % 1;
      glow((1.28 - u * 1.6) * w, h * (0.42 + 0.2 * u), w * 0.48, '255,168,77', 0.23 * Math.sin(u * Math.PI));
      if (id === 1)
        glow(w * 0.95, h * 0.26, w * 0.32, '255,51,8', 0.43 * Math.max(0, Math.sin(t * 5.2)) ** 3);
    }
    if (mode === 'sparks') {
      const x = w * 0.462,
        y = h * 0.66;
      const heat = Math.max(0.06, Math.sin(t * 3.1 + 0.65) * 0.75 + 0.42);
      glow(x, y, w * 0.2, '255,106,13', heat * 0.53);
      glow(x, y, w * 0.037, '255,196,63', heat);
      for (const b of bits) {
        const u = (t * (1.3 + b.z) + b.life) % 1;
        if (b.x > heat + 0.15 || u > 0.78) continue;
        const xx = x + w * (b.vx - 0.78) * 0.55 * u,
          yy = y + h * ((b.vy - 0.18) * 0.39 * u + u * u * 0.88);
        c.strokeStyle = 'rgba(255,' + Math.round(142 + b.z * 81) + ',52,' + (1 - u) + ')';
        c.lineWidth = 0.42 + b.z;
        c.beginPath();
        c.moveTo(xx, yy);
        c.lineTo(xx - (b.vx - 0.78) * w * 0.022, yy - h * 0.023 * (b.vy * 0.35 + u * 1.4));
        c.stroke();
      }
      return;
    }
    if (mode === 'steam') {
      for (let i = 0; i < 10; i++) {
        const u = (t * 0.42 + i / 10) % 1;
        glow(
          w * ((id === 37 ? 0.64 : 0.84) + 0.045 * Math.sin(i + 3 * u)),
          h * (0.69 - 0.39 * u),
          w * (0.025 + u * 0.098),
          '206,224,225',
          0.085 * (1 - u),
        );
      }
    }
    if (mode === 'confetti') c.globalCompositeOperation = 'source-over';
    for (const [i, b] of bits.entries()) {
      if (mode === 'rain') {
        const x = ((b.x + t * 0.055) % 1) * w,
          y = ((b.y + t * (0.4 + b.z * 1.02)) % 1) * h;
        c.strokeStyle = 'rgba(194,223,248,' + (0.085 + 0.21 * b.z) + ')';
        c.lineWidth = 0.47 + 0.61 * b.z;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - w * 0.002, y - h * (0.012 + 0.036 * b.z));
        c.stroke();
      } else if (mode === 'confetti') {
        const x = w * (b.x + 0.054 * Math.sin(t * 2 + b.spin)),
          y = h * ((b.y + t * (0.14 + 0.24 * b.z)) % 1);
        c.save();
        c.translate(x, y);
        c.rotate(t * (0.4 + b.z * 5) + b.spin);
        c.fillStyle = ['#5bdeff', '#faf9ee', '#ffc470', '#e19646'][i % 4];
        c.fillRect(-4 * b.z, -3, 8 * b.z, 7 * Math.sin(t * 4 + b.spin));
        c.restore();
      } else {
        const snow = mode === 'snow',
          speed = snow ? 0.14 : 0.022;
        const x =
          w * ((b.x + t * (snow ? 0.024 : 0.008) * b.z + 0.025 * Math.sin(t * 0.86 + b.spin) + 1) % 1);
        const y = h * ((b.y + t * speed * (0.3 + b.z)) % 1);
        c.fillStyle =
          'rgba(196,227,255,' +
          (snow ? 0.54 : mode === 'arena' ? 0.29 : 0.14) * (0.65 + 0.35 * Math.sin(b.spin + t * 2)) +
          ')';
        c.beginPath();
        c.arc(x, y, (snow ? 2.45 : 1.55) * b.z + 0.32, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  function frame(now: number) {
    if (!visible || document.hidden) return;
    if (now - last > 30) {
      t += Math.min(0.075, (now - last) / 1000);
      last = now;
      if (w && h) paint();
    }
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    cancelAnimationFrame(raf);
    last = performance.now();
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  });
  io.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  sync();
  return () => {
    io.disconnect();
    ro.disconnect();
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', sync);
  };
}
