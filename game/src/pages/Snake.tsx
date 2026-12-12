import { useDrill } from '../games/useDrill';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import '../arcade-games.css';

// «Змейка»: a chain of pucks on a rink grid chases the next puck. Swipe or arrows to steer, the pace grows with
// every puck. A daily best and an all-time best are kept on the phone; the game pauses when the tab is hidden.
// The rules run on a grid tick; a canvas redraws every animation frame and slides each segment between its previous
// and next cell, so the body glides and turns along rounded corners.

// A wider rink gives the snake more room without squeezing the controls off a phone.
const COLS = 18;
type P = { x: number; y: number };
type Dir = 'up' | 'down' | 'left' | 'right';
const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const DELTA: Record<Dir, P> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const DAY_KEY = () => `asa.snake.best.${today()}`, ALL_KEY = 'asa.snake.best';
const read = (k: string) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const place = (snake: P[], rows: number): P => {
  const taken = new Set(snake.map(p => `${p.x},${p.y}`));
  const free: P[] = []; for (let y = 0; y < rows; y++) for (let x = 0; x < COLS; x++) if (!taken.has(`${x},${y}`)) free.push({ x, y });
  return free[Math.floor(Math.random() * free.length)];
};
const speed = (n: number) => Math.max(70, 220 - n * 6);
const pace = (n: number) => (220 / speed(n)).toFixed(1).replace('.', ',');
const haptic = (fn: 'impactOccurred' | 'notificationOccurred', arg: string) => { try { (window as any).Telegram?.WebApp?.HapticFeedback?.[fn](arg); } catch { /* ok */ } };
const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;
// highest point of the bottom nav (its centre button rises above the bar), so the controls stay clear of it
const navTop = () => {
  const n = document.querySelector('nav.bottom-nav'); if (!n) return window.innerHeight - 68;
  let t = n.getBoundingClientRect().top;
  n.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.height > 0 && r.width > 0 && r.top < t) t = r.top; });
  return Math.min(t, window.innerHeight);
};
const smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

type Fx = { kind: 'burst' | 'plus' | 'record'; x: number; y: number; t: number };
type Game = {
  cur: P[]; prev: P[]; dir: Dir; queue: Dir[]; food: P; foodT: number; eaten: { p: P; until: number } | null;
  score: number; tick: number; last: number; frozen: number; fresh: boolean; pausedAt: number;
  running: boolean; dead: boolean; deadAt: number;
  fx: Fx[]; swallows: number[]; gulpT: number; bestAtStart: number; record: boolean;
  head: { x: number; y: number }; frames: number;    // last drawn head centre (px) and frame count, read by dev checks
};
const fresh = (best: number, rows: number): Game => {
  const start = Array.from({ length: 3 }, (_, i) => ({ x: COLS / 2, y: Math.floor(rows / 2) + i }));
  return {
  cur: start, prev: start, dir: 'up', queue: [], food: place(start, rows), foodT: -1e9, eaten: null,
  score: 0, tick: speed(0), last: 0, frozen: 1, fresh: true, pausedAt: 0, running: false, dead: false, deadAt: 0,
  fx: [], swallows: [], gulpT: -1e9, bestAtStart: best, record: false, head: { x: 0, y: 0 }, frames: 0,
}; };

export default function Snake() {
  // Keep the grid stable throughout a game, including screen rotation. Taller
  // phones get extra rows instead of unused space underneath a small rink.
  const [ROWS] = useState(() => window.innerHeight >= 700 ? 26 : 20);
  const [running, setRunning] = useState(false);
  const [dead, setDead] = useState(false);
  useDrill('snake', dead);
  const [showResult, setShowResult] = useState(false);
  const [score, setScore] = useState(0);
  const [dir, setDirUI] = useState<Dir>('up');
  const [record, setRecord] = useState(false);
  const [bestDay, setBestDay] = useState(() => read(DAY_KEY()));
  const [bestAll, setBestAll] = useState(() => read(ALL_KEY));
  const [cell, setCell] = useState(20);
  const best = useRef({ day: bestDay, all: bestAll });
  const g = useRef<Game>(fresh(bestAll, ROWS));
  const cellRef = useRef(20);
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const timers = useRef<number[]>([]);
  const swipe = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);

  // ---- rules (grid tick) ----
  function step(st: Game) {
    const d = st.queue.shift() ?? st.dir;
    if (d !== st.dir) { st.dir = d; setDirUI(d); }
    const head = { x: st.cur[0].x + DELTA[d].x, y: st.cur[0].y + DELTA[d].y };
    const eats = head.x === st.food.x && head.y === st.food.y;
    const body = eats ? st.cur : st.cur.slice(0, -1);
    if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS || body.some(p => p.x === head.x && p.y === head.y)) {
      st.dead = true; st.running = false; st.deadAt = performance.now(); st.frozen = 1;
      setDead(true); setRunning(false);
      haptic('notificationOccurred', 'error');
      timers.current.push(window.setTimeout(() => setShowResult(true), reducedMotion() ? 0 : 850));
      return;
    }
    st.prev = st.cur; st.cur = [head, ...body];
    if (eats) {
      const s = st.score + 1; st.score = s; st.tick = speed(s);
      const arrive = st.last + st.tick;     // the head reaches the puck at the end of this glide
      const cx = st.food.x, cy = st.food.y;
      st.eaten = { p: st.food, until: arrive };
      st.food = place(st.cur, ROWS); st.foodT = arrive;
      st.swallows.push(arrive); st.gulpT = arrive;
      st.fx.push({ kind: 'burst', x: cx, y: cy, t: arrive }, { kind: 'plus', x: cx, y: cy, t: arrive });
      setScore(s);
      haptic('impactOccurred', 'light');
      if (s > best.current.day) { best.current.day = s; setBestDay(s); try { localStorage.setItem(DAY_KEY(), String(s)); } catch { /* ok */ } }
      if (s > best.current.all) { best.current.all = s; setBestAll(s); try { localStorage.setItem(ALL_KEY, String(s)); } catch { /* ok */ } }
      if (!st.record && st.bestAtStart > 0 && s > st.bestAtStart) { st.record = true; setRecord(true); st.fx.push({ kind: 'record', x: cx, y: cy, t: arrive + 120 }); }
    }
  }
  function start() {
    const st = g.current; if (st.dead || st.running) return;
    const now = performance.now();
    st.running = true; setRunning(true);
    if (st.fresh) { st.fresh = false; st.last = now; step(st); }
    else {
      st.last = now - st.frozen * st.tick;
      const shift = now - st.pausedAt;     // effects were frozen with the game
      st.fx.forEach(e => { e.t += shift; }); st.swallows = st.swallows.map(a => a + shift);
      st.foodT += shift; st.gulpT += shift; if (st.eaten) st.eaten.until += shift;
    }
  }
  function pause() {
    const st = g.current; if (!st.running) return;
    const now = performance.now();
    st.frozen = clamp01((now - st.last) / st.tick); st.pausedAt = now; st.running = false; setRunning(false);
  }
  const toggle = () => { if (g.current.dead) return; if (g.current.running) pause(); else start(); };
  function turn(d: Dir) {
    const st = g.current; if (st.dead) return;
    const last = st.queue[st.queue.length - 1] ?? st.dir;
    if (d === last || d === OPP[last]) return;
    if (st.queue.length < 2) st.queue.push(d);
    if (!st.running) start();
  }
  function restart() {
    timers.current.forEach(t => window.clearTimeout(t)); timers.current = [];
    g.current = fresh(best.current.all, ROWS);
    if (board.current) board.current.style.transform = '';
    setScore(0); setDead(false); setShowResult(false); setRunning(false); setRecord(false); setDirUI('up');
  }

  // keys + hidden tab (latest closures every render)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      if (map[e.key]) { e.preventDefault(); turn(map[e.key]); } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); toggle(); }
    };
    const onVis = () => { if (document.hidden) pause(); };
    window.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onVis);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); };
  });   // eslint-disable-line react-hooks/exhaustive-deps

  // ---- fit the rink to the column and to the screen height (controls stay above the bottom nav) ----
  useEffect(() => {
    let disposed = false;
    const fit = () => {
      const h = host.current; if (!h || disposed) return;
      const scroller = h.closest('.main-content');
      const top = h.getBoundingClientRect().top + (scroller?.scrollTop ?? window.scrollY);
      const availW = h.clientWidth - 20;
      const availH = navTop() - top - (controls.current?.offsetHeight ?? 48) - 8 - 20 - 8;
      const c = Math.max(8, Math.min(30, availW / COLS, Math.max(160, availH) / ROWS));
      const next = Math.floor(c * 4) / 4;
      cellRef.current = next; setCell(next);
      const cv = canvas.current; if (cv) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const width = Math.round(COLS * next * dpr), height = Math.round(ROWS * next * dpr);
        if (cv.width !== width) cv.width = width;
        if (cv.height !== height) cv.height = height;
      }
    };
    fit();
    const late = window.setTimeout(fit, 400);     // header fonts settle after mount
    document.fonts?.ready.then(fit).catch(() => { /* ok */ });
    const ro = new ResizeObserver(fit); if (host.current) ro.observe(host.current);
    if (controls.current) ro.observe(controls.current);
    window.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('resize', fit);
    return () => { disposed = true; ro.disconnect(); window.removeEventListener('resize', fit); window.visualViewport?.removeEventListener('resize', fit); window.clearTimeout(late); };
  }, []);

  // ---- render loop: logic ticks inside, drawing every frame ----
  useEffect(() => {
    let raf = 0;
    const reduce = reducedMotion();
    if (import.meta.env.DEV) (window as any).__snake = () => g.current;
    const frame = (now: number) => {
      const st = g.current;
      if (st.running && !st.dead) {
        let guard = 0;
        while (now - st.last >= st.tick && guard++ < 3) { st.last += st.tick; step(st); if (st.dead) break; }
        if (st.running && now - st.last > st.tick) st.last = now;
      }
      draw(st, now, reduce);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      timers.current.forEach(t => window.clearTimeout(t)); timers.current = [];
      if (import.meta.env.DEV) delete (window as any).__snake;
    };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  function draw(st: Game, wall: number, reduce: boolean) {
    const cv = canvas.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const c = cellRef.current, s = c / 19, dpr = cv.width / (COLS * c);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, COLS * c, ROWS * c);
    st.frames++;
    const now = st.running || st.dead || st.fresh ? wall : st.pausedAt;   // effects and glide stand still on pause

    // shake the whole rink on a crash
    const since = now - st.deadAt;
    if (board.current) {
      if (st.dead && !reduce && since < 420) { const a = 6 * (1 - since / 420); board.current.style.transform = `translate(${(Math.sin(since * .09) * a).toFixed(2)}px, ${(Math.cos(since * .13) * a * .6).toFixed(2)}px)`; }
      else if (board.current.style.transform) board.current.style.transform = '';
    }

    const f = st.dead ? 1 : st.running ? clamp01((now - st.last) / st.tick) : st.frozen;
    const cur = st.cur, m = cur.length;
    const grown = st.prev === cur || st.prev.length < m;
    const track = grown ? cur : [...cur, st.prev[st.prev.length - 1]];
    const L = track.length;
    const ctr = (p: P) => ({ x: (p.x + .5) * c, y: (p.y + .5) * c });
    const unit = (a: P, b: P) => ({ x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) });
    const region = (k: number, sp: number) => {
      const C = track[k];
      let a = k + 1 < L ? unit(C, track[k + 1]) : null, b = k > 0 ? unit(C, track[k - 1]) : null;
      if (!a && b) a = { x: -b.x, y: -b.y }; if (!b && a) b = { x: -a.x, y: -a.y };
      if (!a || !b) return ctr(C);
      const cc = ctr(C);
      if (a.x === -b.x && a.y === -b.y) return { x: cc.x + (a.x * .5 + (b.x - a.x) * .5 * sp) * c, y: cc.y + (a.y * .5 + (b.y - a.y) * .5 * sp) * c };
      const th = sp * Math.PI / 2, kx = cc.x + (a.x + b.x) * .5 * c, ky = cc.y + (a.y + b.y) * .5 * c;
      return { x: kx + .5 * c * (-b.x * Math.cos(th) - a.x * Math.sin(th)), y: ky + .5 * c * (-b.y * Math.cos(th) - a.y * Math.sin(th)) };
    };
    const pos = (u: number) => {
      if (u < 0) { const h = ctr(track[0]), d = unit(track[1], track[0]); return { x: h.x - d.x * u * c, y: h.y - d.y * u * c }; }
      const k = Math.floor(u), t = u - k;
      if (k >= L - 1) return region(L - 1, .5 - Math.min(.5, t));
      return t < .5 ? region(k, .5 - t) : region(k + 1, 1.5 - t);
    };

    // puck target: black puck with a pulsing gold ring; it pops in once the previous one is eaten
    const pop = now < st.foodT ? 0 : reduce ? 1 : (() => { const p = clamp01((now - st.foodT) / 300); const k = 1.7; return 1 + (k + 1) * Math.pow(p - 1, 3) + k * Math.pow(p - 1, 2); })();
    const puck = (p: P, scale: number, ring: boolean) => {
      const { x, y } = ctr(p);
      if (ring) {
        const rr = (reduce ? 19 : 18 + 2.6 * Math.sin(wall / 1400 * Math.PI * 2)) * s * scale;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(242, 193, 78, .18)'; ctx.fill();
        ctx.lineWidth = 2 * s; ctx.strokeStyle = `rgba(242, 193, 78, ${reduce ? .8 : .62 + .3 * Math.sin(wall / 1400 * Math.PI * 2)})`; ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(x, y + 3 * s * scale, 10 * s * scale, 5 * s * scale, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10, 20, 45, .18)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 9 * s * scale, 0, Math.PI * 2); ctx.fillStyle = '#2a2f3d'; ctx.fill();
      ctx.lineWidth = 2 * s * scale; ctx.strokeStyle = '#121418'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - 3 * s * scale, y - 3 * s * scale, 3 * s * scale, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 255, 255, .3)'; ctx.fill();
    };
    if (pop > 0 && !st.dead) puck(st.food, Math.max(0, pop), true);
    else if (st.dead) puck(st.food, 1, false);
    if (st.eaten && now < st.eaten.until) puck(st.eaten.p, 1, false); else if (st.eaten) st.eaten = null;

    // body: sampled along the rounded track, a filled outline (shadow, dark rim, blue fill) that thins at the tail
    const bump = st.dead ? (reduce ? .08 : .14 * smooth(since / 110)) : 0;
    const uh = st.dead ? -bump : 1 - f, ut = grown ? m - 1 : m - f;
    const n = Math.max(2, Math.ceil((ut - uh) / .1));
    const pts: { x: number; y: number; w: number }[] = [];
    const hw = .34 * c;
    st.swallows = st.swallows.filter(a => (now - a) / st.tick < ut + 1);
    const taper = Math.min(2.4, Math.max(.8, (ut - uh) * .55));
    for (let j = 0; j <= n; j++) {
      const u = uh + (ut - uh) * j / n, p = pos(u);
      let w = hw * (.42 + .58 * smooth((ut - u) / taper));
      for (const a of st.swallows) { const ub = (now - a) / st.tick; if (ub > 0) w += hw * .32 * Math.exp(-(((u - ub) / .55) ** 2)) * Math.min(1, ub * 3); }
      pts.push({ x: p.x, y: p.y, w });
    }
    const nrm = pts.map((p, j) => {
      const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      return { x: -dy / l, y: dx / l };
    });
    const tube = (extra: number, ox = 0, oy = 0) => {
      ctx.beginPath();
      pts.forEach((p, j) => { const q = nrm[j]; const x = p.x + q.x * (p.w + extra) + ox, y = p.y + q.y * (p.w + extra) + oy; if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      const e = pts[pts.length - 1], en = nrm[nrm.length - 1], ea = Math.atan2(en.y, en.x);
      ctx.arc(e.x + ox, e.y + oy, e.w + extra, ea, ea - Math.PI, true);
      for (let j = pts.length - 1; j >= 0; j--) { const p = pts[j], q = nrm[j]; ctx.lineTo(p.x - q.x * (p.w + extra) + ox, p.y - q.y * (p.w + extra) + oy); }
      const h0 = pts[0], hn = nrm[0], ha = Math.atan2(hn.y, hn.x);
      ctx.arc(h0.x + ox, h0.y + oy, h0.w + extra, ha + Math.PI, ha, true);
      ctx.closePath();
    };
    const fade = st.dead ? (reduce ? .5 : 1 - .62 * clamp01((since - 450) / 450)) : 1;
    const flash = st.dead && !reduce && since < 480 && Math.floor(since / 80) % 2 === 0;
    ctx.save(); ctx.globalAlpha = fade;
    tube(.13 * c, 0, .2 * c); ctx.fillStyle = 'rgba(10, 20, 45, .22)'; ctx.fill();
    if (st.record && !st.dead) { ctx.shadowColor = 'rgba(242, 193, 78, .9)'; ctx.shadowBlur = 14 * s; }
    tube(.13 * c); ctx.fillStyle = flash ? '#7a1020' : '#0f2257'; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const grad = ctx.createLinearGradient(x0 - hw, y1 + hw, x1 + hw, y0 - hw);
    grad.addColorStop(0, '#1d3a8a'); grad.addColorStop(.55, '#2f64d8'); grad.addColorStop(1, '#8fb4ff');
    tube(0); ctx.fillStyle = flash ? '#ff5a6e' : grad; ctx.fill();
    // soft highlight along the top of the tube
    ctx.beginPath(); let started = false;
    pts.forEach((p, j) => { const u = uh + (ut - uh) * j / n; if (u < uh + .55 || u > ut - .9) return; const x = p.x - .09 * c, y = p.y - .1 * c; if (started) ctx.lineTo(x, y); else { ctx.moveTo(x, y); started = true; } });
    ctx.lineWidth = .14 * c; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255, 255, 255, .2)'; ctx.stroke();
    // segment marks: one per puck in the chain, gliding with the body
    ctx.fillStyle = 'rgba(255, 255, 255, .28)';
    for (let i = 1; i < m; i++) {
      const u = i + (st.dead ? 0 : 1 - f); if (u > ut - .35) break;
      const p = pos(u), r = (3.8 - 1.6 * (i - 1) / Math.max(1, m - 2)) * s * (.5 + .5 * smooth((ut - u) / taper));
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }

    // head: gold helmet facing the movement, a short gulp on every puck
    const hp = pts[0], back = pos(uh + .3);
    const ang = Math.atan2(hp.y - back.y, hp.x - back.x);
    const gp = (now - st.gulpT) / 260;
    const scale = (gp >= 0 && gp < 1 ? 1 + (reduce ? .1 : .22) * Math.sin(Math.PI * gp) : 1) * s;
    const R = 13 * scale;
    st.head = { x: hp.x, y: hp.y };
    ctx.beginPath(); ctx.ellipse(hp.x, hp.y + .2 * c, R, R * .9, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10, 20, 45, .22)'; ctx.fill();
    const hg = ctx.createRadialGradient(hp.x - .25 * R, hp.y - .3 * R, 0, hp.x - .1 * R, hp.y - .1 * R, R * 1.3);
    hg.addColorStop(0, '#fff1c4'); hg.addColorStop(.6, '#f2c14e'); hg.addColorStop(1, '#c8962b');
    if (st.record && !st.dead) { ctx.shadowColor = 'rgba(242, 193, 78, .95)'; ctx.shadowBlur = 16 * s; }
    ctx.beginPath(); ctx.arc(hp.x, hp.y, R, 0, Math.PI * 2); ctx.fillStyle = flash ? '#ffd0d6' : hg; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1.5 * s; ctx.strokeStyle = '#a87418'; ctx.stroke();
    ctx.save(); ctx.translate(hp.x, hp.y); ctx.rotate(ang); ctx.scale(scale, scale);
    ctx.beginPath(); ctx.moveTo(-8.5, -10.5); ctx.quadraticCurveTo(-14.5, 0, -8.5, 10.5); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.strokeStyle = '#1f4fbf'; ctx.stroke();
    for (const ey of [-5.5, 5.5]) {
      ctx.beginPath(); ctx.arc(4.5, ey, 3.4, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
      if (st.dead) { ctx.beginPath(); ctx.moveTo(3.2, ey - 1.3); ctx.lineTo(5.8, ey + 1.3); ctx.moveTo(5.8, ey - 1.3); ctx.lineTo(3.2, ey + 1.3); ctx.lineWidth = 1.2; ctx.strokeStyle = '#0c1222'; ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(5.9, ey, 1.8, 0, Math.PI * 2); ctx.fillStyle = '#0c1222'; ctx.fill(); }
    }
    ctx.beginPath(); ctx.moveTo(11.5, 0); ctx.lineTo(17.5, 0); ctx.lineWidth = 2; ctx.strokeStyle = '#d33a3f'; ctx.stroke();
    ctx.restore();
    ctx.restore();

    // effects: ring burst at the eaten puck, «+1» float, record banner
    st.fx = st.fx.filter(e => now - e.t < (e.kind === 'burst' ? 460 : 1000));
    for (const e of st.fx) {
      const p = (now - e.t) / (e.kind === 'burst' ? 460 : 1000); if (p < 0) continue;
      const { x, y } = ctr(e);
      if (e.kind === 'burst') {
        if (reduce) continue;
        const r = (9 + 26 * p) * s;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = 3 * s * (1 - p); ctx.strokeStyle = `rgba(242, 193, 78, ${1 - p})`; ctx.stroke();
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + .4, r1 = (12 + 18 * p) * s, r2 = r1 + 6 * s * (1 - p); ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); }
        ctx.lineWidth = 2 * s; ctx.lineCap = 'round'; ctx.stroke();
      } else {
        const big = e.kind === 'record';
        const yy = y - (14 + (reduce ? 0 : (big ? 30 : 24) * smooth(p))) * s;
        ctx.globalAlpha = 1 - clamp01((p - .55) / .45);
        ctx.font = `700 ${(big ? 18 : 16) * s}px Oswald, 'Arial Narrow', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const label = big ? 'Рекорд!' : '+1';
        const tx = Math.min(COLS * c - 30 * s, Math.max(30 * s, x));
        ctx.lineWidth = 3.5 * s; ctx.strokeStyle = 'rgba(255, 255, 255, .9)'; ctx.lineJoin = 'round'; ctx.strokeText(label, tx, Math.max(12 * s, yy));
        ctx.fillStyle = big ? '#b8861f' : '#c8962b'; ctx.fillText(label, tx, Math.max(12 * s, yy));
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---- swipe on the rink (tap = pause) ----
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ok */ }
  };
  const onMove = (e: React.PointerEvent) => {
    const t = swipe.current; if (!t || t.id !== e.pointerId) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    t.x = e.clientX; t.y = e.clientY; t.moved = true;
  };
  const onUp = (e: React.PointerEvent) => {
    const t = swipe.current; if (!t || t.id !== e.pointerId) return;
    swipe.current = null;
    if (!t.moved && e.type === 'pointerup') toggle();
  };
  // d-pad: react on press, keep keyboard activation via click
  const pad = (d: Dir) => ({
    onPointerDown: (e: React.PointerEvent) => { if (e.button !== 0) return; e.preventDefault(); turn(d); },
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) turn(d); },
  });

  const isRecord = score >= bestAll && score > 0;
  const W = COLS * cell, H = ROWS * cell;
  const PadIcon = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight };
  const padBtn = (d: Dir, label: string) => { const I = PadIcon[d]; return <button type="button" className="arc-sn-key" data-on={running && dir === d} aria-label={label} {...pad(d)}><I size={22} strokeWidth={2.4} aria-hidden="true" /></button>; };

  return <section className="asa-hut hut-game arc-page arc-snake">
    <HutGameHead kicker="Собирай шайбы" title="Змейка">
      <button type="button" className="hg-icon" onClick={toggle} disabled={dead} aria-label={running ? 'Пауза' : 'Играть'} title={running ? 'Пауза' : 'Играть'}>{running ? <Pause size={20} /> : <Play size={20} />}</button>
      <button type="button" className="hg-icon" onClick={restart} aria-label="Заново" title="Заново"><RotateCcw size={20} /></button>
    </HutGameHead>

    <div className="arc-sn-hud" role="group" aria-label={`Длина ${score}, скорость ×${pace(score)}, лучший сегодня ${bestDay}, рекорд ${bestAll}`}>
      <div className="arc-tile"><span>Длина</span><b className="is-gold" key={score}>{score}</b></div>
      <div className="arc-tile"><span>Скорость</span><b>×{pace(score)}</b></div>
      <div className="arc-tile"><span>Сегодня</span><b>{bestDay}</b></div>
      <div className={`arc-tile${record ? ' is-record' : ''}`}><span>Рекорд</span><b>{bestAll}</b></div>
    </div>

    <div className="arc-sn-host" ref={host}>
      <div className={`arc-rink arc-sn-board${record ? ' is-record' : ''}${dead ? ' is-dead' : ''}`} ref={board} style={{ width: W + 20 }}>
        <div className="arc-ice arc-sn-ice" style={{ width: W, height: H, '--cell': `${cell}px` } as React.CSSProperties}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          role="application" aria-label="Поле: свайп меняет направление, касание — пауза">
          <i className="arc-sn-line is-blue" style={{ top: '24%' }} aria-hidden="true" />
          <i className="arc-sn-line is-red" aria-hidden="true" />
          <i className="arc-sn-line is-blue" style={{ top: '75%' }} aria-hidden="true" />
          <i className="arc-sn-circle" aria-hidden="true" />
          <canvas ref={canvas} className="arc-canvas" style={{ width: W, height: H }} aria-hidden="true" />
        </div>
        {!running && !dead && <div className="arc-sn-start">
          {score > 0 && <span className="arc-sn-paused">Пауза</span>}
          <button type="button" className="arc-btn-gold" onClick={start}>{score ? 'Продолжить' : 'Начать'}</button>
          <span className="arc-sn-tip">свайп или стрелки</span>
        </div>}
        {showResult && <div className="hg-overlay arc-overlay">
          <HutResult tone={isRecord ? 'win' : 'loss'} title={isRecord ? 'Новый рекорд!' : 'Врезался'} detail={<><Trophy size={14} aria-hidden="true" /> Шайб <b className="ah-num">{score}</b> · сегодня {bestDay} · рекорд {bestAll}</>}>
            <button type="button" className={`ah-btn ${isRecord ? 'gold' : 'primary'}`} onClick={restart}><RotateCcw size={20} />Ещё раз</button>
          </HutResult>
        </div>}
      </div>
    </div>

    <div className="arc-sn-controls" ref={controls}>
      <div className="arc-sn-pad" role="group" aria-label="Управление">
        {padBtn('left', 'Влево')}{padBtn('up', 'Вверх')}{padBtn('down', 'Вниз')}{padBtn('right', 'Вправо')}
      </div>
    </div>
    <p className="hg-note arc-note">Каждая шайба делает змейку длиннее и быстрее. Тап по полю — пауза. Тренировка без XP и монет.</p>
  </section>;
}
