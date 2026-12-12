import { useDrill } from '../games/useDrill';
import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import '../arcade-games.css';

// «Пинг-понг»: a vertical table, your striker at the bottom. Against the computer (three levels) or two players on
// one phone — each drags in their own half. First to 7 points. Haptics on every hit.
// Physics runs on a fixed 120 Hz step inside requestAnimationFrame; the canvas interpolates between steps.

type Mode = 'duo' | 'easy' | 'normal' | 'hard';
const MODES: { id: Mode; label: string; speed: number; miss: number }[] = [
  { id: 'duo', label: 'Вдвоём', speed: 0, miss: 0 }, { id: 'easy', label: 'ИИ юниор', speed: .055, miss: .18 },
  { id: 'normal', label: 'ИИ профи', speed: .085, miss: .08 }, { id: 'hard', label: 'ИИ НХЛ', speed: .13, miss: .02 },
];
// logical units: the table is 100 wide; strikers are round (radius RM) and move along a fixed line MY from each end.
// Reach RM + RP ≈ the old flat paddle's half-width + ball radius, and the bounce angle uses the same 12-unit scale.
const W = 100, H = 172, RM = 10.5, RP = 3.3, MY = 15, AIM = 24, HALF = 12, TARGET = 7;
const STEP = 1000 / 120, K = STEP / 16;   // old speeds were per 16 ms
type S = { bx: number; by: number; vx: number; vy: number; top: number; bottom: number; aiAim: number; px: number; py: number; ptop: number };
const serve = (toward: 1 | -1): S => ({ bx: W / 2, by: H / 2, vx: (Math.random() - .5) * .9, vy: toward * .75, top: W / 2, bottom: W / 2, aiAim: 0, px: W / 2, py: H / 2, ptop: W / 2 });
type Spark = { x: number; y: number; a: number; t: number; c: string };
const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
// highest point of the bottom nav (its centre button rises above the bar), so the controls stay clear of it
const navTop = () => {
  const n = document.querySelector('nav.bottom-nav'); if (!n) return window.innerHeight - 68;
  let t = n.getBoundingClientRect().top;
  n.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.height > 0 && r.width > 0 && r.top < t) t = r.top; });
  return Math.min(t, window.innerHeight);
};
const haptic = (fn: 'impactOccurred' | 'notificationOccurred', arg: string) => { try { (window as any).Telegram?.WebApp?.HapticFeedback?.[fn](arg); } catch { /* ok */ } };

export default function Pong() {
  const [mode, setMode] = useState<Mode>(() => { try { return (localStorage.getItem('asa.pong.mode') as Mode) || 'normal'; } catch { return 'normal'; } });
  const duo = mode === 'duo';
  const rally=useRef({hits:0,peak:0});
  const [score, setScore] = useState({ top: 0, bottom: 0 });
  const [phase, setPhase] = useState<'idle' | 'count' | 'play'>('idle');
  const [count, setCount] = useState(0);
  const [goal, setGoal] = useState<{ side: 'top' | 'bottom'; n: number } | null>(null);
  const [size, setSize] = useState({ w: 300, h: 300 * H / W });
  const s = useRef<S>(serve(1));
  const phaseRef = useRef<'idle' | 'count' | 'play'>('idle');
  const scoreRef = useRef({ top: 0, bottom: 0 });
  const modeRef = useRef(mode); modeRef.current = mode;
  const sizeRef = useRef(size);
  const trail = useRef<{ x: number; y: number }[]>([]);
  const steps = useRef(0);
  const sparks = useRef<Spark[]>([]);
  const hitT = useRef({ top: -1e9, bottom: -1e9 });
  const timers = useRef<number[]>([]);
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const over = score.top >= TARGET || score.bottom >= TARGET;
  useDrill('pong', over);
  useEffect(() => { try { localStorage.setItem('asa.pong.mode', mode); } catch { /* ok */ } }, [mode]);

  const clearTimers = () => { timers.current.forEach(t => window.clearTimeout(t)); timers.current = []; };
  const go = (p: 'idle' | 'count' | 'play') => { phaseRef.current = p; setPhase(p); };
  function countdown() {
    clearTimers(); go('count'); setCount(3);
    const D = 450;
    timers.current.push(window.setTimeout(() => setCount(2), D), window.setTimeout(() => setCount(1), 2 * D),
      window.setTimeout(() => { setCount(0); go('play'); }, 3 * D));
  }
  function point(who: 'top' | 'bottom') {
    const sc = scoreRef.current, n = { ...sc, [who]: sc[who] + 1 };
    rally.current.hits=0;
    scoreRef.current = n; setScore(n);
    const st = s.current; s.current = { ...serve(who === 'top' ? 1 : -1), top: st.top, bottom: st.bottom, ptop: st.top };
    trail.current = []; steps.current = 0;
    haptic('notificationOccurred', who === 'bottom' ? 'success' : 'warning');
    setGoal(g => ({ side: who === 'bottom' ? 'top' : 'bottom', n: (g?.n ?? 0) + 1 }));
    if (n.top >= TARGET || n.bottom >= TARGET) { clearTimers(); go('idle'); } else countdown();
  }
  function reset() {
    rally.current={hits:0,peak:0};
    clearTimers(); scoreRef.current = { top: 0, bottom: 0 }; setScore({ top: 0, bottom: 0 });
    s.current = serve(1); trail.current = []; steps.current = 0; sparks.current = []; setGoal(null); setCount(0); go('idle');
  }

  // one physics step; true when a point was scored
  function physics(now: number): boolean {
    const st = s.current, m = MODES.find(x => x.id === modeRef.current)!;
    st.px = st.bx; st.py = st.by; st.ptop = st.top;
    // computer striker chases the puck with a little noise (aim error chosen per rally)
    if (m.id !== 'duo') {
      const want = st.vy < 0 ? st.bx + st.aiAim : W / 2;
      st.top += Math.sign(want - st.top) * Math.min(Math.abs(want - st.top), m.speed * 16 * K);
      st.top = Math.max(RM, Math.min(W - RM, st.top));
    }
    st.bx += st.vx * 1.6 * K; st.by += st.vy * 1.6 * K;
    if (st.bx < RP) { st.bx = RP; st.vx = Math.abs(st.vx); sparks.current.push({ x: 0, y: st.by, a: 0, t: now, c: '#f2c14e' }); }
    else if (st.bx > W - RP) { st.bx = W - RP; st.vx = -Math.abs(st.vx); sparks.current.push({ x: W, y: st.by, a: Math.PI, t: now, c: '#f2c14e' }); }
    const hit = (side: 'top' | 'bottom', px: number, py: number, dir: 1 | -1) => {
      if (Math.sign(st.vy) !== -dir) return;
      const dx = st.bx - px, dy = st.by - py;
      if (dy * dir < -RM * .4 || dx * dx + dy * dy > (RM + RP) ** 2) return;   // circle vs circle, not from behind
      const off = Math.max(-1.18, Math.min(1.18, dx / HALF));
      const sp = Math.min(2.2, Math.hypot(st.vx, st.vy) * 1.06 + .02);
      const ang = off * .9; st.vx = Math.sin(ang) * sp; st.vy = dir * Math.cos(ang) * sp;
      const reach = RM + RP + .1; st.by = py + dir * Math.max(Math.sqrt(Math.max(0, reach * reach - dx * dx)), .5);
      st.aiAim = (Math.random() - .5) * AIM * (Math.random() < m.miss ? 1.6 : .4);
      const d = Math.hypot(st.bx - px, st.by - py) || 1;
      sparks.current.push({ x: px + (st.bx - px) / d * RM, y: py + (st.by - py) / d * RM, a: Math.atan2(st.by - py, st.bx - px), t: now, c: side === 'bottom' ? '#5d8bf0' : '#ff9a52' });
      rally.current.peak=Math.max(rally.current.peak,++rally.current.hits);
      hitT.current[side] = now;
      haptic('impactOccurred', 'light');
    };
    hit('bottom', st.bottom, H - MY, -1); hit('top', st.top, MY, 1);
    if (st.by < -RP) { point('bottom'); return true; }
    if (st.by > H + RP) { point('top'); return true; }
    if (++steps.current % 3 === 0) { trail.current.push({ x: st.bx, y: st.by }); if (trail.current.length > 7) trail.current.shift(); }
    return false;
  }

  // fit the table to the column and the screen height (controls stay above the bottom nav)
  useEffect(() => {
    const fit = () => {
      const h = host.current; if (!h) return;
      const top = h.getBoundingClientRect().top + window.scrollY;
      const availW = h.clientWidth - 20, availH = navTop() - top - (controls.current?.offsetHeight ?? 80) - 14 - 20 - 10;
      let w = availW; if (w * H / W > availH) w = availH * W / H;
      w = Math.floor(Math.max(200, Math.min(availW, w)));
      const next = { w, h: Math.round(w * H / W) };
      sizeRef.current = next; setSize(next);
      const cv = canvas.current; if (cv) { const dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(next.w * dpr); cv.height = Math.round(next.h * dpr); }
    };
    fit();
    const late = window.setTimeout(fit, 400);     // header fonts settle after mount
    document.fonts?.ready.then(fit).catch(() => { /* ok */ });
    const ro = new ResizeObserver(fit); if (host.current) ro.observe(host.current);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); window.clearTimeout(late); };
  }, []);

  // frame loop: fixed-step physics, interpolated drawing
  useEffect(() => {
    let raf = 0, lastT = 0, acc = 0;
    const reduce = reducedMotion();
    if (import.meta.env.DEV) (window as any).__pong = () => ({ s: s.current, phase: phaseRef.current, score: scoreRef.current, trail: trail.current.length, sparks: sparks.current.map(e => performance.now() - e.t) });
    const frame = (now: number) => {
      const dt = lastT ? Math.min(100, now - lastT) : 0; lastT = now;
      if (phaseRef.current === 'play') {
        acc += dt;
        while (acc >= STEP) { acc -= STEP; if (physics(now)) { acc = 0; break; } }
      } else acc = 0;
      draw(now, acc / STEP, reduce);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clearTimers(); if (import.meta.env.DEV) delete (window as any).__pong; };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  function draw(now: number, alpha: number, reduce: boolean) {
    const cv = canvas.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const { w, h } = sizeRef.current, k = w / W, dpr = cv.width / w;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const st = s.current, playing = phaseRef.current === 'play';
    const bx = playing ? st.px + (st.bx - st.px) * alpha : st.bx, by = playing ? st.py + (st.by - st.py) * alpha : st.by;
    const top = playing ? st.ptop + (st.top - st.ptop) * alpha : st.top;
    const X = (v: number) => v * k, Y = (v: number) => v * k;

    // shadows first, so nothing floats above another object's shadow
    const shadow = (x: number, y: number, rx: number, ry: number, off: number, a: number) => { ctx.beginPath(); ctx.ellipse(X(x), Y(y) + off, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(10, 20, 45, ${a})`; ctx.fill(); };
    const RMp = RM * k, RPp = RP * k;
    shadow(top, MY, RMp * 1.06, RMp * .3, RMp * .26, .2);
    shadow(st.bottom, H - MY, RMp * 1.06, RMp * .3, RMp * .26, .22);
    shadow(bx, by, RPp * 1.15, RPp * .42, RPp * .5, .2);

    // puck trail: last positions, thinning and fading
    if (!reduce && playing && trail.current.length > 1) {
      const tr = trail.current.concat([{ x: bx, y: by }]);
      ctx.lineCap = 'round';
      for (let i = 1; i < tr.length; i++) {
        const q = i / tr.length;
        ctx.beginPath(); ctx.moveTo(X(tr[i - 1].x), Y(tr[i - 1].y)); ctx.lineTo(X(tr[i].x), Y(tr[i].y));
        ctx.lineWidth = RPp * 2 * (.3 + .7 * q); ctx.strokeStyle = `rgba(20, 28, 48, ${(.34 * q * q).toFixed(3)})`; ctx.stroke();
      }
    }

    // puck
    ctx.beginPath(); ctx.arc(X(bx), Y(by), RPp, 0, Math.PI * 2); ctx.fillStyle = '#2a2f3d'; ctx.fill();
    ctx.lineWidth = Math.max(2, RPp * .25); ctx.strokeStyle = '#121418'; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(bx) - RPp * .33, Y(by) - RPp * .33, RPp * .33, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 255, 255, .25)'; ctx.fill();

    // strikers: round mallet with a knob; a short squash on every hit
    const mallet = (x: number, y: number, side: 'top' | 'bottom') => {
      const p = (now - hitT.current[side]) / 180;
      const r = RMp * (p >= 0 && p < 1 && !reduce ? 1 + .08 * Math.sin(Math.PI * p) : 1);
      const cx = X(x), cy = Y(y), blue = side === 'bottom';
      const g = ctx.createRadialGradient(cx - r * .25, cy - r * .3, 0, cx - r * .1, cy - r * .1, r * 1.15);
      g.addColorStop(0, blue ? '#8fb4ff' : '#ffc59a'); g.addColorStop(.7, blue ? '#2f64d8' : '#e8792b'); g.addColorStop(1, blue ? '#163a8f' : '#a8521a');
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = blue ? '#0f2257' : '#8a4214'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * .47, 0, Math.PI * 2); ctx.fillStyle = blue ? '#1f4fbf' : '#c9631f'; ctx.fill();
      ctx.strokeStyle = blue ? '#dbe6ff' : '#ffd7b8'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx - r * .19, cy - r * .19, r * .16, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 255, 255, .35)'; ctx.fill();
    };
    mallet(top, MY, 'top');
    mallet(st.bottom, H - MY, 'bottom');

    // sparks: ring + three short rays on wall bounces and striker hits
    sparks.current = sparks.current.filter(e => now - e.t < 420);
    if (!reduce) for (const e of sparks.current) {
      const p = Math.max(0, (now - e.t) / 420), r = RPp * (1.1 + 2.2 * p);
      ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(X(e.x), Y(e.y), r, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = e.c; ctx.stroke();
      ctx.beginPath();
      for (const da of [-.7, 0, .7]) { const a = e.a + da, r1 = r + 2, r2 = r1 + 7 * (1 - p) + 2; ctx.moveTo(X(e.x) + Math.cos(a) * r1, Y(e.y) + Math.sin(a) * r1); ctx.lineTo(X(e.x) + Math.cos(a) * r2, Y(e.y) + Math.sin(a) * r2); }
      ctx.lineCap = 'round'; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function aim(e: React.PointerEvent) {
    const el = field.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = Math.max(RM, Math.min(W - RM, (e.clientX - r.left) / r.width * W));
    const yFrac = (e.clientY - r.top) / r.height;
    if (modeRef.current === 'duo' && yFrac < .5) s.current.top = x; else s.current.bottom = x;
  }
  const onDown = (e: React.PointerEvent) => {
    aim(e);
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ok */ }
    if (phaseRef.current === 'idle' && !over) countdown();
  };
  const onMove = (e: React.PointerEvent) => {
    aim(e);
    if (phaseRef.current === 'idle' && !over && e.pointerType !== 'mouse') countdown();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const st = s.current; st.bottom = Math.max(RM, Math.min(W - RM, st.bottom + (e.key === 'ArrowLeft' ? -6 : 6))); }
    else if ((e.key === ' ' || e.key === 'Enter') && phaseRef.current === 'idle' && !over) { e.preventDefault(); countdown(); }
  };

  const you = duo ? 'Низ' : 'Ты', them = duo ? 'Верх' : 'Компьютер';
  const modeLabel = MODES.find(m => m.id === mode)?.label ?? '';
  const win = score.bottom >= TARGET, tone = !over ? 'draw' : duo || win ? 'win' : 'loss';
  const flash = (side: 'top' | 'bottom') => goal?.side === side ? ' is-flash' : '';
  const fkey = (side: 'top' | 'bottom') => goal?.side === side ? `${side}-${goal.n}` : side;

  return <section className="asa-hut hut-game arc-page arc-pong">
    <HutGameHead kicker={duo ? 'Вдвоём на одном телефоне' : `Против компьютера · ${modeLabel.replace('ИИ ', '')}`} title="Пинг-понг">
      <div className="arc-pg-led" role="img" aria-label={`Счёт: ${you} ${score.bottom}, ${them} ${score.top}. Игра до ${TARGET}`}>
        <b className={`is-top${score.top ? ' is-pop' : ''}`} key={`t${score.top}`}>{score.top}</b>
        <small>до {TARGET}</small>
        <b className={`is-bottom${score.bottom ? ' is-pop' : ''}`} key={`b${score.bottom}`}>{score.bottom}</b>
      </div>
      <button type="button" className="hg-icon" onClick={reset} aria-label="Заново" title="Заново"><RotateCcw size={20} /></button>
    </HutGameHead>

    <div className="arc-pg-host" ref={host}>
      <div className="arc-rink arc-pg-rink" style={{ width: size.w + 20 }}>
        <div className="arc-ice arc-pg-ice" ref={field} style={{ width: size.w, height: size.h }}
          onPointerDown={onDown} onPointerMove={onMove} onKeyDown={onKey} tabIndex={0}
          role="application" aria-label={duo ? 'Стол: каждый ведёт свою биту в своей половине' : 'Стол: веди синюю биту пальцем или стрелками влево и вправо'}>
          <i className="arc-mark arc-pg-half is-top" aria-hidden="true" />
          <i className="arc-mark arc-pg-half is-bottom" aria-hidden="true" />
          <i className="arc-mark arc-pg-line is-blue" style={{ top: '25%' }} aria-hidden="true" />
          <i className="arc-mark arc-pg-line is-blue" style={{ top: '75%' }} aria-hidden="true" />
          <i className="arc-mark arc-pg-circle" aria-hidden="true" />
          <i className="arc-mark arc-pg-line is-red" aria-hidden="true" />
          <i className="arc-mark arc-pg-dot" aria-hidden="true" />
          <i className="arc-mark arc-pg-crease is-top" aria-hidden="true" />
          <i className="arc-mark arc-pg-crease is-bottom" aria-hidden="true" />
          <i key={`z${fkey('top')}`} className={`arc-mark arc-pg-zone is-top${flash('top')}`} aria-hidden="true" />
          <i key={`z${fkey('bottom')}`} className={`arc-mark arc-pg-zone is-bottom${flash('bottom')}`} aria-hidden="true" />
          <i key={`s${fkey('top')}`} className={`arc-mark arc-pg-slot is-top${flash('top')}`} aria-hidden="true" />
          <i key={`s${fkey('bottom')}`} className={`arc-mark arc-pg-slot is-bottom${flash('bottom')}`} aria-hidden="true" />
          <span className="arc-mark arc-pg-label is-top" aria-hidden="true">{duo ? 'Верх' : modeLabel}</span>
          <span className="arc-mark arc-pg-label is-bottom" aria-hidden="true">{duo ? 'Низ' : 'Ты'}</span>
          <canvas ref={canvas} className="arc-canvas" style={{ width: size.w, height: size.h }} aria-hidden="true" />
          {phase === 'count' && count > 0 && <span className="arc-mark arc-pg-count" key={count} aria-hidden="true">{count}</span>}
          {phase === 'idle' && !over && <p className="arc-mark arc-pg-callout">{duo ? 'Коснитесь стола — подача' : 'Коснись стола — подача'}</p>}
        </div>
        <span className="arc-sr" aria-live="polite">{phase === 'count' && count === 3 ? `Счёт ${score.bottom} : ${score.top}. Подача` : ''}</span>
        {over && <div className="hg-overlay arc-overlay">
          <HutResult tone={tone} title={duo ? (win ? 'Победил нижний' : 'Победил верхний') : win ? 'Ты выиграл!' : 'Компьютер выиграл'} detail={<><Trophy size={14} aria-hidden="true" /> Счёт <b className="ah-num">{score.bottom} : {score.top}</b> · рекорд розыгрыша {rally.current.peak} уд.</>}>
            <button type="button" className={`ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} onClick={reset}><RotateCcw size={20} />Ещё партию</button>
          </HutResult>
        </div>}
      </div>
    </div>

    <div className="arc-pg-controls" ref={controls}>
      <div className="arc-seg" role="group" aria-label="Режим">
        {MODES.map(m => <button key={m.id} type="button" className="arc-chip" aria-pressed={mode === m.id} onClick={() => { setMode(m.id); reset(); }}>{m.label}</button>)}
      </div>
      <span className="arc-hint">{duo ? 'Каждый ведёт свою биту в своей половине' : 'Веди биту пальцем в своей синей половине'}</span>
    </div>
    <p className="hg-note arc-note">Угол отскока зависит от точки удара по бите. Партия до {TARGET} очков. Тренировка без XP и монет.</p>
  </section>;
}
