import { useDrill } from '../../games/useDrill';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import Celebration from '../Celebration';
import { sfx } from '../HockeySound';
import {
  BAR_Y, GOALIE_RANGE, GOALIE_SHOTS, GOALIE_Z, LEVELS, POST_X, PUCK_R, RELEASE_Z, SCENE_H, SHOOTOUT_SHOTS, body,
  camera, clamp, goalChance, goalieFlight, goalieShot, judge, planGoalie, pointAt, project, puckAt, shotFlight,
  stateAt, timeAtGoalie, unproject, type Cam, type GState, type Level, type Move, type Outcome, type PartId, type Pt,
  type Shot, type Verdict,
} from './engine';
import {
  AWAY_LOOK, HOME_LOOK, drawAim, drawArena, drawFrame, drawGoalie, drawLamp, drawMarker, drawPower, drawPuck,
  drawPuckShadow, drawStick, drawTrail, plane,
} from './draw';
import '../../hm8-goalie.css';

// «Вратарь» and «Буллиты» are one game with two sides: the same rink, net, goalie, puck and stick, one engine.
// «Вратарь»: you are the goalie. Drag to slide him, drag down to drop into the butterfly, flick to a side to lunge;
//   twenty shots, each 30 ms faster (1.00 s → 0.42 s), the shooter's stick tells low from high before the release.
// «Буллиты»: you shoot. A swipe from the puck picks the spot and the power; the goalie (Юниор / Профи / НХЛ) reads
//   the shot with the old odds, moves the same body, and the shapes decide: in the pad, through the five-hole, post.
// Training: no XP, no coins, no server calls (as before).

export type Side = 'goalie' | 'shootout';
type Phase = 'idle' | 'wind' | 'fly' | 'stop' | 'after' | 'done';
type V3 = { x: number; y: number; z: number };
type Tone = 'good' | 'bad' | 'post';
type Label = { word: string; tone: Tone; x: number; y: number; key: number };

const BASE_W = 358;                       // the board's stage width at which the scene is 1:1
const STOP_MS = 140;                      // a short freeze on contact so the eye catches where it went
const GOALIE_AFTER = 950;                 // from contact to the next wind-up (as before)
const SHOOTOUT_AFTER = 1350;              // ГОЛ / СЭЙВ stays this long (as before)
const GAIN = 2.3;                         // the swipe is extended this much from the puck
const MEDIUM = 0.5;                       // tap / button / keyboard power
const VERDICTS = ['Вратарь сегодня в ударе', 'Есть над чем работать', 'Есть над чем работать', 'Неплохая серия', 'Хладнокровно', 'Снайпер'];
const goalieWord = (s: number) => (s >= 18 ? 'стена' : s >= 14 ? 'уверенно' : s >= 10 ? 'неплохо' : 'нужна тренировка');
const TONE_COLOR: Record<Tone, string> = { good: '#2fbf71', bad: '#ff5a6e', post: '#f2b630' };
const GOALIE_BEST = 'asa.goalie.best';
const goalieBest = (l: Level) => l === 'normal' ? GOALIE_BEST : `${GOALIE_BEST}.${l}`;
const savedLevel = (side: Side): Level => { try { const value = localStorage.getItem(`asa.${side === 'goalie' ? 'goalie' : 'penalty'}.level`); return LEVELS.find(l => l.id === value)?.id ?? 'normal'; } catch { return 'normal'; } };
const penBest = (l: Level) => `asa.penalty.best.${l}`;
const readNum = (k: string) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const haptic = (kind: 'light' | 'medium' | 'success' | 'error') => {
  try {
    const h = (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: { impactOccurred(s: string): void; notificationOccurred(s: string): void } } } }).Telegram?.WebApp?.HapticFeedback;
    if (!h) return;
    if (kind === 'success' || kind === 'error') h.notificationOccurred(kind); else h.impactOccurred(kind);
  } catch { /* no haptics */ }
};
const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const lungeShape = (t: number) => (t < 0 ? 0 : t < 90 ? ease(t / 90) : t < 300 ? 1 : t < 620 ? 1 - (t - 300) / 320 : 0);
const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'гол' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'гола' : 'голов');

type Sim = {
  phase: Phase; t0: number; n: number;
  shot: Shot | null; judged: boolean; verdict: Verdict | null;
  g: GState; tgtX: number; dropTgt: number; lungeT0: number; lungeDir: number;
  ai: Move | null; aiT0: number;
  puck: V3; pv: V3; trail: { x: number; y: number; w: number; t: number }[]; hidden: boolean;
  carryFrom: number; windMs: number; lift: number; liftTarget: number; follow: number; face: number;
  mark: Pt | null; markTone: Tone; markT0: number;
  flash: { part: PartId; t0: number; color: string } | null; lampT0: number;
  drag: null | { id: number; x0: number; gx0: number; anchorY: number; lowY: number; samples: { x: number; t: number }[] };
  aim: null | { id: number; start: Pt; tap: boolean; samples: { x: number; y: number; t: number }[]; to: Pt | null; screen: Pt | null; valid: boolean; power: number; len: number };
  kbAim: Pt | null;
};
const freshSim = (): Sim => ({
  phase: 'idle', t0: 0, n: 0, shot: null, judged: false, verdict: null,
  g: { x: 0, drop: 0, lunge: 0 }, tgtX: 0, dropTgt: 0, lungeT0: -1e9, lungeDir: 0, ai: null, aiT0: 0,
  puck: { x: 0, y: PUCK_R, z: RELEASE_Z }, pv: { x: 0, y: 0, z: 0 }, trail: [], hidden: false,
  carryFrom: 0, windMs: 0, lift: 0, liftTarget: 0, follow: 0, face: 0,
  mark: null, markTone: 'good', markT0: 0, flash: null, lampT0: -1e9, drag: null, aim: null, kbAim: null,
});

export default function GoalieGame({ side }: { side: Side }) {
  const navigate = useNavigate();
  const isGoalie = side === 'goalie';
  const [level, setLevel] = useState<Level>(() => savedLevel(side));
  const cfg = LEVELS.find(l => l.id === level) ?? LEVELS[1];
  const cfgRef = useRef(cfg); cfgRef.current = cfg;
  const [phase, setPhaseUi] = useState<Phase>('idle');
  const shots=useRef<(Shot & {outcome: Outcome})[]>([]);
  const retry=useRef<Shot[]>([]);
  const [results, setResultsState] = useState<Outcome[]>([]);
  const resultsRef = useRef<Outcome[]>([]);
  const setResults = (next: Outcome[] | ((r: Outcome[]) => Outcome[])) => {
    resultsRef.current = typeof next === 'function' ? next(resultsRef.current) : next;
    setResultsState(resultsRef.current);
  };
  const [label, setLabel] = useState<Label | null>(null);
  const [dropped, setDropped] = useState(false);
  const [best, setBest] = useState(() => readNum(isGoalie ? goalieBest(level) : penBest(level)));
  const [hintAim, setHintAim] = useState(false);

  const sim = useRef<Sim>(freshSim());
  const wrapRef = useRef<HTMLDivElement>(null);
  const belowRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: BASE_W, h: SCENE_H });
  const k = box.h / SCENE_H, Wl = box.w / k;
  const geo = useRef({ k, Wl, cam: camera(Wl) as Cam, dpr: 1 });
  geo.current.k = k; geo.current.Wl = Wl; geo.current.cam = camera(Wl);
  const layers = useRef<{ arena: HTMLCanvasElement; frame: HTMLCanvasElement } | null>(null);
  const raf = useRef(0); const running = useRef(false); const last = useRef(0);
  const forced = useRef<{ shots: (Shot & { gx?: number; drop?: number })[]; read?: boolean }>({ shots: [] });
  // dev only, for the screenshot harness: hold the contact frame, freeze a shot in the air
  const devHold = useRef(false);
  const devFly = useRef<number | null>(null);
  const devSince = useRef(0);

  const total = isGoalie ? GOALIE_SHOTS : SHOOTOUT_SHOTS;
  const good = (o: Outcome) => (isGoalie ? o !== 'goal' : o === 'goal');
  const score = results.filter(good).length;

  // ---- sizing: the stage takes the width and as much height as is left above the controls --------------------------
  useLayoutEffect(() => {
    const measure = () => {
      const el = wrapRef.current;
      if (!el) return;
      const w = el.clientWidth;
      if (w <= 0) return;
      const nav = document.querySelector('nav.bottom-nav')?.getBoundingClientRect().height ?? 0;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const avail = window.innerHeight - top - (belowRef.current?.offsetHeight ?? 0) - nav - 16;
      const h = Math.round(Math.min(SCENE_H * w / BASE_W, Math.max(330, avail)));
      setBox(b => (b.w === w && b.h === h ? b : { w, h }));
    };
    measure();
    window.addEventListener('resize', measure);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (wrapRef.current) ro?.observe(wrapRef.current);
    return () => { window.removeEventListener('resize', measure); ro?.disconnect(); };
  }, []);

  // ---- static layers: the arena and the net's frame, redrawn on resize and once the fonts are in ---------------------
  useLayoutEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    geo.current.dpr = dpr;
    cv.width = Math.round(box.w * dpr); cv.height = Math.round(box.h * dpr);
    const build = () => {
      const mk = () => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; return c; };
      const arena = mk(), frame = mk();
      const { cam } = geo.current, s = k * dpr, px = 1 / k;
      const a = arena.getContext('2d'), f = frame.getContext('2d');
      if (!a || !f) return;
      a.setTransform(s, 0, 0, s, 0, 0); drawArena(a, cam, Wl, px);
      f.setTransform(s, 0, 0, s, 0, 0); drawFrame(f, cam, px);
      layers.current = { arena, frame };
      kick();
    };
    build();
    let alive = true;
    try { void document.fonts?.load('600 12px Oswald').then(() => { if (alive) build(); }).catch(() => undefined); } catch { /* fine */ }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.w, box.h]);

  useEffect(() => () => { cancelAnimationFrame(raf.current); running.current = false; }, []);
  useEffect(() => { try { localStorage.setItem(`asa.${isGoalie ? 'goalie' : 'penalty'}.level`, level); } catch { /* ok */ } setBest(readNum(isGoalie ? goalieBest(level) : penBest(level))); }, [level, isGoalie]);

  // ---- the loop: runs only while something moves --------------------------------------------------------------------
  function kick() {
    if (running.current) return;
    running.current = true; last.current = performance.now();
    raf.current = requestAnimationFrame(frame);
  }
  function busy(now: number) {
    const s = sim.current;
    // dev harness: a held contact frame or a frozen shot stops the loop once it has settled, so screenshots are quick
    if ((devHold.current && s.phase === 'stop') || (devFly.current !== null && s.phase === 'fly')) {
      if (now - devSince.current > 400) return false;
    } else devSince.current = now;
    if (s.phase === 'wind' || s.phase === 'fly' || s.phase === 'stop' || s.phase === 'after') return true;
    if (s.drag || s.aim) return true;
    if (Math.abs(s.g.x - s.tgtX) > 0.15 || Math.abs(s.g.drop - s.dropTgt) > 0.005 || Math.abs(s.g.lunge) > 0.005) return true;
    if (now - s.lungeT0 < 650 || now - s.lampT0 < 1600) return true;
    if (s.mark && now - s.markT0 < 700) return true;
    return false;
  }
  function frame(now: number) {
    const dt = Math.min(48, Math.max(0, now - last.current)); last.current = now;
    step(now, dt);
    render(now);
    if (busy(now)) raf.current = requestAnimationFrame(frame); else running.current = false;
  }
  const setPhase = (p: Phase) => { sim.current.phase = p; sim.current.t0 = performance.now(); setPhaseUi(p); };

  // ---- simulation ----------------------------------------------------------------------------------------------------
  function step(now: number, dt: number) {
    const s = sim.current;
    // the goalie: following the finger (ours) or his plan (the AI's)
    const aiActive = !isGoalie && s.ai && (s.phase === 'fly' || s.phase === 'stop' || s.phase === 'after');
    if (s.phase === 'stop') { /* frozen on contact */ }
    else if (aiActive) {
      s.g = stateAt(s.ai!, now - s.aiT0);
    } else {
      const kx = 1 - Math.exp(-dt / 40);
      const dx = clamp((s.tgtX - s.g.x) * kx, -0.65 * dt, 0.65 * dt);
      const rate = s.dropTgt > s.g.drop ? dt / 110 : dt / 200;
      const drop = s.g.drop + clamp(s.dropTgt - s.g.drop, -rate, rate);
      const lunge = isGoalie ? s.lungeDir * lungeShape(now - s.lungeT0) : s.g.lunge * Math.exp(-dt / 120);
      s.g = { x: s.g.x + dx, drop, lunge: Math.abs(lunge) < 0.004 ? 0 : lunge };
    }
    if (!isGoalie && s.phase === 'idle') {
      // the AI goalie squares up to where you aim
      const a = s.aim?.valid && s.aim.to ? s.aim.to.x : s.kbAim ? s.kbAim.x : 0;
      s.tgtX = clamp(a * 0.18, -20, 20); s.dropTgt = 0;
    }
    const shot = s.shot;
    if (s.phase === 'wind' && shot) {
      const e = now - s.t0, W = s.windMs;
      s.puck = { x: s.carryFrom + (shot.x0 - s.carryFrom) * ease(e / (W * 0.45)), y: PUCK_R, z: RELEASE_Z };
      s.lift = s.liftTarget * ease((e - W * 0.45) / (W * 0.5));
      if (e >= W) { setPhase('fly'); s.trail = []; }
    } else if (s.phase === 'fly' && shot) {
      if (devFly.current !== null && now - s.t0 > devFly.current) { s.t0 = now - devFly.current; if (s.ai) s.aiT0 = s.t0; }
      const t = now - s.t0, tg = timeAtGoalie(shot);
      s.lift = Math.max(0, s.lift - dt / 40);
      s.follow = Math.min(1, s.follow + dt / 70);
      const p = puckAt(shot, Math.min(t, tg));
      s.puck = p;
      pushTrail(now);
      if (t >= tg && !s.judged) decide(now);
    } else if (s.phase === 'stop') {
      if (now - s.t0 >= STOP_MS && !devHold.current) startAfter(now);
    } else if (s.phase === 'after') {
      s.follow = Math.max(0, s.follow - dt / 260);
      afterPhysics(now, dt);
      const lim = (isGoalie ? GOALIE_AFTER : SHOOTOUT_AFTER) - (reducedMotion() ? 0 : STOP_MS);
      if (now - s.t0 >= lim) next();
    } else {
      s.follow = Math.max(0, s.follow - dt / 260);
    }
    if (s.phase !== 'fly') s.trail = s.trail.filter(q => now - q.t < 90);
    // shootout: the meter falls when the finger rests, only a flick at the end makes a strong shot
    if (s.aim && !s.aim.tap && s.aim.samples.length > 1) {
      const last = s.aim.samples[s.aim.samples.length - 1];
      s.aim.power = powerOf(speedOf([...s.aim.samples, { ...last, t: now }]));
    }
  }
  function pushTrail(now: number) {
    const s = sim.current, { cam } = geo.current;
    const q = project(cam, s.puck.x, s.puck.y + 1.3, s.puck.z);
    s.trail.push({ x: q.x, y: q.y, w: PUCK_R * 2 * q.s * 0.8, t: now });
    s.trail = s.trail.filter(p => now - p.t < 90);
  }

  function decide(now: number) {
    const s = sim.current, shot = s.shot!, { cam } = geo.current;
    s.judged = true;
    const tg = timeAtGoalie(shot);
    if (!isGoalie && s.ai) s.g = stateAt(s.ai, tg);
    const b = body(s.g);
    const atG = pointAt(shot, GOALIE_Z), atLine = pointAt(shot, 0);
    const v = judge(atG, atLine, b);
    s.verdict = v;
    const tone: Tone = v.outcome === 'post' ? 'post' : good(v.outcome) ? 'good' : 'bad';
    const markAt = v.outcome === 'post' || v.outcome === 'miss' ? project(cam, atLine.x, atLine.y, 0) : project(cam, atG.x, atG.y, GOALIE_Z);
    s.puck = { x: atG.x, y: atG.y, z: GOALIE_Z };
    s.mark = { x: markAt.x, y: markAt.y }; s.markTone = tone; s.markT0 = now;
    if (v.part) s.flash = { part: v.part, t0: now, color: TONE_COLOR[tone] };
    setLabel({ word: v.word, tone, x: markAt.x, y: markAt.y, key: now });
    shots.current.push({...shot,outcome:v.outcome});
    setResults(r => [...r, v.outcome]);
    s.n += 1;
    // sound and touch
    if (v.outcome === 'save') { sfx.arena('save'); haptic(isGoalie ? 'medium' : 'error'); }
    else if (v.outcome === 'post') { sfx.arena('puck'); haptic('light'); }
    else if (v.outcome === 'goal') {
      s.lampT0 = now; haptic(isGoalie ? 'error' : 'success');
      sfx.goal(!isGoalie);
      if (!isGoalie) sfx.arena('horn');
    } else haptic('light');
    if (reducedMotion()) { s.t0 = now; startAfter(now); } else setPhase('stop');
  }

  function startAfter(now: number) {
    const s = sim.current, shot = s.shot!, v = s.verdict!;
    const vx = (shot.tx - shot.x0) / shot.ms, vz = -RELEASE_Z / shot.ms;
    const away = Math.sign(s.puck.x - s.g.x) || 1;
    const rnd = Math.random();
    if (v.outcome === 'goal' || v.outcome === 'miss') s.pv = { x: vx, y: 0, z: vz };
    else if (v.outcome === 'post') s.pv = v.word === 'Штанга' ? { x: -Math.sign(s.puck.x) * 0.22, y: 0.03, z: 0.32 } : { x: (rnd - 0.5) * 0.1, y: 0.22, z: 0.3 };
    else if (v.caught) s.pv = { x: 0, y: 0, z: 0 };
    else {
      const low = v.part === 'padL' || v.part === 'padR' || v.part === 'stick' || v.part === 'paddle';
      s.pv = { x: away * (0.12 + rnd * 0.22), y: low ? 0.02 : 0.1, z: 0.32 + rnd * 0.22 };
    }
    if (v.outcome === 'post') s.puck = { ...s.puck, ...pointAt(shot, 0), z: 0 };
    s.aiT0 += now - s.t0;                  // the AI goalie carries on from where the freeze caught him
    s.phase = 'after'; s.t0 = now;
  }
  function afterPhysics(now: number, dt: number) {
    const s = sim.current, v = s.verdict;
    if (!v) return;
    if (v.caught) {
      // into the glove: the puck rides with it and disappears in the pocket
      const gl = body(s.g).parts.find(p => p.id === 'glove');
      if (gl && gl.kind === 'poly') {
        const c = gl.pts.reduce((a, p) => ({ x: a.x + p.x / gl.pts.length, y: a.y + p.y / gl.pts.length }), { x: 0, y: 0 });
        s.puck = { x: s.puck.x + (c.x - s.puck.x) * 0.35, y: s.puck.y + (c.y - s.puck.y) * 0.35, z: GOALIE_Z };
      }
      if (now - s.t0 > 90) s.hidden = true;
      return;
    }
    const p = { ...s.puck }, w = { ...s.pv };
    w.y -= 0.0011 * dt;
    p.x += w.x * dt; p.y += w.y * dt; p.z += w.z * dt;
    if (v.outcome === 'goal' && p.z < -92) { p.z = -92; w.z = 0; w.x *= 0.3; }
    if (v.outcome === 'miss' && p.z < -330) { p.z = -330; w.z = 0.12; w.x *= 0.4; }
    if (p.y < PUCK_R) { p.y = PUCK_R; w.y = Math.abs(w.y) > 0.05 ? -w.y * 0.3 : 0; }
    const fr = 1 - 0.0016 * dt;
    if (p.y <= PUCK_R + 0.1) { w.x *= fr; w.z *= fr; }
    s.puck = p; s.pv = w;
    if (v.outcome !== 'goal') pushTrail(now);
  }

  function next() {
    const s = sim.current;
    if (s.n >= total) { finish(); return; }
    if (isGoalie) startShot();
    else {
      s.shot = null; s.ai = null; s.hidden = false; s.verdict = null; s.judged = false; s.trail = [];
      s.puck = { x: 0, y: PUCK_R, z: RELEASE_Z }; s.flash = null; s.mark = null;
      s.tgtX = 0; s.dropTgt = 0;
      setPhase('idle'); setLabel(null);
    }
  }
  function finish() {
    setPhase('done');
    const sc = resultsRef.current.filter(good).length;
    const key = isGoalie ? goalieBest(cfgRef.current.id) : penBest(cfgRef.current.id);
    if (sc > readNum(key)) { try { localStorage.setItem(key, String(sc)); } catch { /* ok */ } }
    setBest(Math.max(sc, readNum(key)));
  }

  // ---- «Вратарь»: a series of shots -----------------------------------------------------------------------------------
  function startShot() {
    const s = sim.current;
    const f = forced.current.shots.shift() ?? retry.current.shift() as (Shot & {gx?:number;drop?:number})|undefined;
    const shot = f ? { x0: f.x0, tx: f.tx, ty: f.ty, ms: 0 } : goalieShot(s.n);
    shot.ms = goalieFlight(s.n, cfgRef.current.id);
    if (f && f.gx !== undefined) { s.tgtX = f.gx; s.dropTgt = f.drop ?? 0; setDropped((f.drop ?? 0) > 0.5); }
    s.shot = shot; s.judged = false; s.verdict = null; s.hidden = false; s.flash = null; s.mark = null;
    s.carryFrom = s.puck.z === RELEASE_Z ? s.puck.x : 0;
    s.puck = { x: s.carryFrom, y: PUCK_R, z: RELEASE_Z }; s.trail = [];
    s.windMs = 500 + Math.random() * 700;
    s.liftTarget = shot.ty < 30 ? 0.18 : shot.ty < 78 ? 0.55 : 1;
    s.face = clamp((shot.tx - shot.x0) / 80, -1, 1);
    if (!s.drag && !(f && f.gx !== undefined)) { s.dropTgt = 0; setDropped(false); }
    setLabel(null);
    setPhase('wind');
    kick();
  }
  function begin(repeat=false) {
    retry.current=repeat?shots.current.filter(s=>s.outcome==='goal'):[];
    shots.current=[];
    const s = sim.current;
    s.n = 0; setResults([]); setLabel(null);
    if (isGoalie) startShot(); else next();
    keepArenaVisible();
    kick();
  }
  function keepArenaVisible() {
    // On short phones, tapping controls below the rink can scroll the goal out of view.
    requestAnimationFrame(() => {
      const stage = wrapRef.current, controls = belowRef.current;
      if (!stage || !controls) return;
      const bottom = document.querySelector('nav.bottom-nav')?.getBoundingClientRect().top ?? window.innerHeight;
      if (stage.getBoundingClientRect().top < 0 || controls.getBoundingClientRect().bottom > bottom) {
        stage.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
  }
  function lunge(dir: number) {
    const s = sim.current, now = performance.now();
    if (now - s.lungeT0 < 380) return;
    s.lungeT0 = now; s.lungeDir = dir;
    kick();
  }
  function setDrop(on: boolean) {
    const s = sim.current;
    s.dropTgt = on ? 1 : 0; setDropped(on); kick();
  }
  function nudge(cm: number) { const s = sim.current; s.tgtX = clamp(s.tgtX + cm, -GOALIE_RANGE, GOALIE_RANGE); kick(); }

  // ---- «Буллиты»: a shot from a swipe -----------------------------------------------------------------------------------
  function shoot(to: Pt, power: number) {
    const s = sim.current;
    if (s.phase !== 'idle' || s.n >= total) return;
    const shot: Shot = { x0: 0, tx: to.x, ty: to.y, ms: shotFlight(power) };
    const read = forced.current.read ?? Math.random() >= goalChance(to, shot.ms, cfgRef.current);
    forced.current.read = undefined;
    s.shot = shot; s.judged = false; s.verdict = null; s.hidden = false; s.flash = null; s.mark = null; s.trail = [];
    s.ai = planGoalie(shot, { ...s.g, lunge: 0 }, read, cfgRef.current);
    s.aiT0 = performance.now(); s.aim = null; s.lift = 0; s.follow = 0;
    setHintAim(false); setLabel(null);
    setPhase('fly'); haptic('light');
    keepArenaVisible();
    kick();
  }
  const speedOf = (smp: { x: number; y: number; t: number }[]) => {
    if (smp.length < 2) return 0;
    const lastS = smp[smp.length - 1];
    let i = smp.length - 1;
    while (i > 0 && lastS.t - smp[i - 1].t <= 100) i--;
    if (i === smp.length - 1) i = smp.length - 2;
    const a = smp[i], dt = Math.max(16, lastS.t - a.t);
    return Math.hypot(lastS.x - a.x, lastS.y - a.y) / dt;
  };
  const powerOf = (v: number) => clamp((v - 0.25) / 1.55, 0, 1);
  const puckScreen = () => { const q = project(geo.current.cam, 0, PUCK_R, RELEASE_Z); return { x: q.x, y: q.y }; };
  function aimFrom(start: Pt, p: Pt) {
    const v = { x: p.x - start.x, y: p.y - start.y }, len = Math.hypot(v.x, v.y);
    if (v.y > -4) return { to: null, screen: null, valid: false, len };
    const ps = puckScreen();
    const sp = { x: ps.x + v.x * GAIN, y: ps.y + v.y * GAIN };
    const w = unproject(geo.current.cam, sp.x, sp.y, 0);
    const to = { x: clamp(w.x, -(POST_X + 14), POST_X + 14), y: clamp(w.y, PUCK_R, BAR_Y + 12) };
    const scr = project(geo.current.cam, to.x, to.y, 0);
    return { to, screen: { x: scr.x, y: scr.y }, valid: len >= 22, len };
  }
  const mouth = () => {
    const { cam } = geo.current;
    const a = project(cam, -POST_X, BAR_Y, 0), b = project(cam, POST_X, 0, 0);
    return { l: a.x - 6, r: b.x + 6, t: a.y - 6, b: b.y + 4 };
  };

  // ---- input ----------------------------------------------------------------------------------------------------------
  const toLogical = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / geo.current.k, y: (e.clientY - r.top) / geo.current.k };
  };
  function onDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0) return;
    const s = sim.current, p = toLogical(e), now = e.timeStamp || performance.now();
    if (isGoalie) {
      if (s.phase === 'done') return;
      e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ok */ }
      s.drag = { id: e.pointerId, x0: p.x, gx0: s.tgtX, anchorY: p.y, lowY: p.y, samples: [{ x: p.x, t: now }] };
      kick();
      return;
    }
    if (s.phase !== 'idle' || s.n >= total) return;
    const m = mouth();
    const tap = p.x >= m.l && p.x <= m.r && p.y >= m.t && p.y <= m.b;
    if (!tap && p.y < m.b + 16) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ok */ }
    s.kbAim = null;
    s.aim = { id: e.pointerId, start: p, tap, samples: [{ ...p, t: now }], to: null, screen: null, valid: false, power: 0, len: 0 };
    if (!tap) setHintAim(true);
    kick();
  }
  function onMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const s = sim.current, p = toLogical(e), now = e.timeStamp || performance.now();
    if (isGoalie) {
      const d = s.drag;
      if (!d || d.id !== e.pointerId) return;
      const sg = plane(geo.current.cam).s;
      s.tgtX = clamp(d.gx0 + (p.x - d.x0) / sg, -GOALIE_RANGE, GOALIE_RANGE);
      if (s.tgtX === GOALIE_RANGE || s.tgtX === -GOALIE_RANGE) { d.gx0 = s.tgtX; d.x0 = p.x; }
      // down to drop, back up to stand
      if (s.dropTgt < 0.5) { d.anchorY = Math.min(d.anchorY, p.y); if (p.y - d.anchorY > 26) { setDrop(true); d.lowY = p.y; } }
      else { d.lowY = Math.max(d.lowY, p.y); if (d.lowY - p.y > 26) { setDrop(false); d.anchorY = p.y; } }
      // a quick flick to a side is a lunge
      d.samples.push({ x: p.x, t: now });
      while (d.samples.length > 2 && now - d.samples[0].t > 70) d.samples.shift();
      const a = d.samples[0], dx = p.x - a.x, dtm = Math.max(16, now - a.t);
      if (Math.abs(dx) > 20 && Math.abs(dx) / dtm > 1.0) { lunge(Math.sign(dx)); d.samples = [{ x: p.x, t: now }]; }
      kick();
      return;
    }
    const a = s.aim;
    if (!a || a.id !== e.pointerId) return;
    a.samples.push({ ...p, t: now });
    if (a.samples.length > 40) a.samples.splice(0, a.samples.length - 40);
    if (a.tap) return;
    Object.assign(a, aimFrom(a.start, p));
    a.power = powerOf(speedOf(a.samples));
    kick();
  }
  function onUp(e: ReactPointerEvent<HTMLCanvasElement>) {
    const s = sim.current, p = toLogical(e), now = e.timeStamp || performance.now();
    if (isGoalie) { if (s.drag?.id === e.pointerId) s.drag = null; kick(); return; }
    const a = s.aim;
    if (!a || a.id !== e.pointerId) return;
    s.aim = null; setHintAim(false);
    a.samples.push({ ...p, t: now });
    if (a.tap) {
      if (Math.hypot(p.x - a.start.x, p.y - a.start.y) < 14) {
        const w = unproject(geo.current.cam, p.x, p.y, 0);
        shoot({ x: clamp(w.x, -POST_X, POST_X), y: clamp(w.y, PUCK_R, BAR_Y) }, MEDIUM);
      }
      kick();
      return;
    }
    const r = aimFrom(a.start, p);
    if (!r.to || !r.valid) { kick(); return; }
    shoot(r.to, powerOf(speedOf(a.samples)));
  }
  function onCancel() { const s = sim.current; s.drag = null; s.aim = null; setHintAim(false); kick(); }
  function onKey(e: ReactKeyboardEvent<HTMLCanvasElement>) {
    const s = sim.current;
    if (isGoalie) {
      const map: Record<string, () => void> = {
        ArrowLeft: () => (e.shiftKey ? lunge(-1) : nudge(-30)), ArrowRight: () => (e.shiftKey ? lunge(1) : nudge(30)),
        ArrowDown: () => setDrop(true), ArrowUp: () => setDrop(false),
        Enter: () => { if (s.phase === 'idle' || s.phase === 'done') begin(); }, ' ': () => { if (s.phase === 'idle' || s.phase === 'done') begin(); },
      };
      if (map[e.key]) { e.preventDefault(); map[e.key](); }
      return;
    }
    const kb = s.kbAim ?? { x: 0, y: 50 };
    const d: Record<string, Pt> = { ArrowLeft: { x: -15, y: 0 }, ArrowRight: { x: 15, y: 0 }, ArrowUp: { x: 0, y: 12 }, ArrowDown: { x: 0, y: -12 } };
    if (d[e.key] && s.phase === 'idle') { e.preventDefault(); s.kbAim = { x: clamp(kb.x + d[e.key].x, -POST_X + 4, POST_X - 4), y: clamp(kb.y + d[e.key].y, PUCK_R, BAR_Y - 6) }; kick(); }
    if ((e.key === 'Enter' || e.key === ' ') && s.phase === 'idle') { e.preventDefault(); shoot(kb, MEDIUM); s.kbAim = null; }
  }
  function quick(kind: 'low' | 'top') {
    const side = Math.random() < 0.5 ? -1 : 1;
    shoot(kind === 'low' ? { x: side * (66 + Math.random() * 16), y: PUCK_R + Math.random() * 6 } : { x: side * (64 + Math.random() * 18), y: 100 + Math.random() * 12 }, MEDIUM);
  }

  // ---- drawing --------------------------------------------------------------------------------------------------------
  function render(now: number) {
    const cv = canvasRef.current, L = layers.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx || !L) return;
    const { k: kk, cam, dpr } = geo.current, s = sim.current, px = 1 / kk;
    const motion = !reducedMotion();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(L.arena, 0, 0);
    ctx.setTransform(kk * dpr, 0, 0, kk * dpr, 0, 0);
    const lamp = now - s.lampT0;
    if (lamp < 1600) drawLamp(ctx, cam, motion ? (lamp < 1200 ? 0.7 + 0.3 * Math.sin(lamp / 70) : 1 - (lamp - 1200) / 400) : 1);
    const p = s.puck, showPuck = !s.hidden;
    const puckNow = () => { drawPuckShadow(ctx, cam, p.x, p.y, p.z); drawPuck(ctx, cam, p.x, p.y, p.z, px); };
    if (showPuck && p.z < 0) puckNow();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(L.frame, 0, 0);
    ctx.setTransform(kk * dpr, 0, 0, kk * dpr, 0, 0);
    if (showPuck && p.z >= 0 && p.z < GOALIE_Z) puckNow();
    const fl = s.flash && now - s.flash.t0 < 900 ? { part: s.flash.part, color: s.flash.color, alpha: 1 - Math.max(0, (now - s.flash.t0 - 500) / 400) } : undefined;
    drawGoalie(ctx, cam, body(s.g), px, isGoalie ? HOME_LOOK : AWAY_LOOK, fl);
    // the shooter's stick stays at the bottom; in the shootout it is ours, in «Вратарь» the opponent's
    const stickX = isGoalie ? (s.phase === 'wind' ? s.puck.x : s.shot?.x0 ?? s.puck.x) : 0;
    const aimLen = s.aim && !s.aim.tap ? s.aim.len : 0;
    const lift = isGoalie ? s.lift : Math.min(0.6, aimLen * 0.004);
    drawStick(ctx, cam, stickX, lift, s.follow, isGoalie ? s.face : (s.aim?.to ? clamp(s.aim.to.x / 80, -1, 1) : 0), px, isGoalie ? AWAY_LOOK : HOME_LOOK);
    if (s.phase === 'fly' || s.phase === 'after') drawTrail(ctx, s.trail.filter(q => now - q.t < 90));
    if (showPuck && p.z >= GOALIE_Z) puckNow();
    if (s.mark) drawMarker(ctx, s.mark, TONE_COLOR[s.markTone], now - s.markT0, px, motion);
    if (!isGoalie && s.phase === 'idle') {
      const ps = puckScreen();
      if (s.aim && !s.aim.tap) {
        drawAim(ctx, ps, s.aim.screen ?? { x: ps.x, y: ps.y - 40 }, s.aim.valid, s.aim.power, px);
        if (s.aim.valid) drawPower(ctx, ps, s.aim.power, px);
      } else if (s.kbAim) {
        const q = project(cam, s.kbAim.x, s.kbAim.y, 0);
        drawAim(ctx, ps, { x: q.x, y: q.y }, true, MEDIUM, px);
      }
    }
  }
  // repaint when the side's static state changes (a new series, a resize)
  useEffect(() => { kick(); });

  // ---- dev hook for the screenshot harness (stripped from production builds) -----------------------------------------
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__g8 = {
      sim: () => sim.current,
      queue: (list: { tx: number; ty: number; x0?: number; gx?: number; drop?: number }[]) => { forced.current.shots = list.map(q => ({ x0: q.x0 ?? 0, tx: q.tx, ty: q.ty, ms: 1000, gx: q.gx, drop: q.drop })); },
      read: (r: boolean) => { forced.current.read = r; },
      shoot: (x: number, y: number, power = 0.5) => shoot({ x, y }, power),
      goalie: (x: number, drop: number) => { const s = sim.current; s.tgtX = x; s.g = { ...s.g, x }; s.dropTgt = drop; s.g.drop = drop; setDropped(drop > 0.5); kick(); },
      lunge: (d: number) => lunge(d),
      hold: (h: boolean) => { devHold.current = h; kick(); },
      freezeFly: (ms: number | null) => { devFly.current = ms; kick(); },
      begin: () => begin(),
    };
  });

  // ---- view -----------------------------------------------------------------------------------------------------------
  const done = phase === 'done';
  useDrill(isGoalie?'goalie':'penalty',done);
  const playing = phase !== 'idle' && phase !== 'done';
  const shotNo = Math.min(results.length + (phase === 'idle' || done ? 0 : phase === 'wind' || phase === 'fly' ? 1 : 0), total);
  const flightNow = goalieFlight(Math.min(results.length, GOALIE_SHOTS - 1), level);
  const title = isGoalie ? `Отрази ${GOALIE_SHOTS} бросков` : `Забей вратарю: ${SHOOTOUT_SHOTS} попыток`;
  const scoreText = isGoalie ? `Отражено ${score} из ${results.length}` : `Забито ${score} из ${results.length}`;
  const hint = isGoalie
    ? 'Веди пальцем влево-вправо: вратарь едет за пальцем. Свайп вниз — баттерфляй, резкий взмах в сторону — рывок.'
    : results.length ? `Бросок ${results.length + 1} из ${SHOOTOUT_SHOTS}. Свайп от шайбы к воротам.`
        : 'Проведи пальцем от шайбы к воротам: куда и как резко — туда и так сильно. Вратарь читает бросок.';
  const showHint = phase === 'idle' && !hintAim;
  const win = isGoalie ? score >= 15 : score >= 4;
  const switchTo = (to: Side) => { if (to !== side) navigate(to === 'goalie' ? '/play/goalie' : '/play/penalty', { replace: true }); };
  const labelStyle = label ? {
    transform: `translate(${Math.round(clamp(label.x * k, 64, box.w - 64))}px, ${Math.round(Math.max(18, label.y * k - 30))}px) translate(-50%, -50%)`,
  } : undefined;

  return <section className="g8-page" data-side={side}>
    <div className="g8-top">
      <Link className="g8-back" to="/play" aria-label="Назад к играм" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></Link>
      <div className="g8-switch" role="tablist" aria-label="Сторона игры">
        <button type="button" role="tab" aria-selected={isGoalie} className={isGoalie ? 'is-on' : ''} onClick={() => switchTo('goalie')}>Вратарь</button>
        <button type="button" role="tab" aria-selected={!isGoalie} className={!isGoalie ? 'is-on' : ''} onClick={() => switchTo('shootout')}>Буллиты</button>
      </div>
    </div>

    <div className="g8-head">
      <h1>{title}</h1>
      <span className="g8-score" aria-live="polite">{scoreText}</span>
    </div>

    <div className="g8-difficulty-caption"><span>{isGoalie ? 'Сложность бросков' : 'Уровень соперника'}</span><span>Рекорд: <b>{best} / {total}</b></span></div>
    <div className="g8-row2 g8-levels" role="group" aria-label="Сложность">
      {LEVELS.map(l => <button key={l.id} type="button" aria-pressed={level === l.id} disabled={playing || (!isGoalie && results.length > 0 && !done)}
        onClick={() => { setLevel(l.id); shots.current=[]; retry.current=[]; sim.current = freshSim(); setResults([]); setLabel(null); setDropped(false); setPhase('idle'); kick(); }}>{l.label}<small>{isGoalie ? l.id === 'easy' ? 'Больше времени' : l.id === 'normal' ? 'Быстрая реакция' : 'Предельный темп' : l.id === 'easy' ? 'Учись попадать' : l.id === 'normal' ? 'Точные броски' : 'Ищи свободный угол'}</small></button>)}
    </div>
    {isGoalie
      ? <div className="g8-row2">
        <div className="g8-ticks" role="img" aria-label={`Бросок ${shotNo} из ${GOALIE_SHOTS}`}>
          {Array.from({ length: GOALIE_SHOTS }, (_, i) => <i key={i} data-r={results[i] ? (good(results[i]) ? 'good' : 'bad') : i === results.length && playing ? 'next' : undefined} />)}
        </div>
        <span className="g8-speed"><small>Скорость</small> {(flightNow / 1000).toFixed(2).replace('.', ',')} с</span>
      </div>
      : <div className="g8-attempts" aria-label={`Попытки: ${results.length} из ${SHOOTOUT_SHOTS}`}>
        {Array.from({ length: SHOOTOUT_SHOTS }, (_, i) => <span key={i} data-result={results[i] ? good(results[i]) ? 'goal' : 'saved' : 'waiting'} aria-label={`Бросок ${i + 1}: ${results[i] ? good(results[i]) ? 'гол' : 'не забит' : 'впереди'}`}><i>{results[i] ? good(results[i]) ? '✓' : '×' : i + 1}</i>{results[i] ? good(results[i]) ? 'Гол' : 'Мимо' : 'Бросок'}</span>)}
      </div>}

    <div className="g8-stage" ref={wrapRef} style={{ height: box.h }}>
      <canvas ref={canvasRef} className="g8-canvas" style={{ width: box.w, height: box.h }} tabIndex={0}
        role="application"
        aria-label={isGoalie
          ? 'Ворота, ты вратарь. Стрелки влево-вправо двигают вратаря, Shift со стрелкой — рывок, вниз — баттерфляй, вверх — встать, Enter — начать серию.'
          : 'Ворота, ты бросаешь. Стрелки двигают прицел, Enter — бросок средней силы.'}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onLostPointerCapture={onCancel}
        onKeyDown={onKey} onBlur={() => { sim.current.kbAim = null; kick(); }} onContextMenu={e => e.preventDefault()} />
      {label && <span key={label.key} className="g8-label" data-tone={label.tone} style={labelStyle} aria-live="assertive">{label.word}</span>}
      {showHint && <span className="g8-hint">{hint}</span>}
      {done && <div className="g8-final" role="group" aria-label="Серия окончена">
        {win && <Celebration />}
        <span className="g8-final-kicker">Серия окончена</span>
        <b className="g8-final-big">{score}<small> из {total}</small></b>
        <span className="g8-final-title">{isGoalie ? `${score === 1 ? 'сейв' : 'сейвов'} · ${goalieWord(score)}` : VERDICTS[score]}</span>
        <span className="g8-final-sub">{isGoalie
          ? `Уровень ${cfg.label}. Пропущено: ${total - score}. Рекорд ${best}.`
          : `${score} ${plural(score)} · уровень ${cfg.label}. Рекорд ${best} из ${total}.`}</span>
        <ShotMap shots={shots.current} goalie={isGoalie}/>
        <div className="g8-final-actions">
          <button type="button" className="g8-btn is-main" onClick={()=>begin()}>Ещё серия</button>
          <button type="button" className="g8-btn" onClick={() => switchTo(isGoalie ? 'shootout' : 'goalie')}>{isGoalie ? 'Теперь бросай сам' : 'Теперь в ворота'}</button>
        </div>
      </div>}
    </div>

    <div className="g8-below" ref={belowRef}>
      {done&&isGoalie&&score<total?<button type="button" className="g8-btn is-main" onClick={()=>begin(true)}>Начать с пропущенных · {total-score}</button>:isGoalie
        ? (playing
          ? <div className="g8-actions is-3">
            <button type="button" className="g8-btn" onClick={() => lunge(-1)} aria-label="Рывок влево"><ChevronLeft size={18} aria-hidden="true" />Рывок</button>
            <button type="button" className="g8-btn is-main" aria-pressed={dropped} onClick={() => setDrop(!dropped)}>{dropped ? 'Встать' : 'Баттерфляй'}</button>
            <button type="button" className="g8-btn" onClick={() => lunge(1)} aria-label="Рывок вправо">Рывок<ChevronRight size={18} aria-hidden="true" /></button>
          </div>
          : <div className="g8-actions" style={done ? { visibility: 'hidden' } : undefined}><button type="button" className="g8-btn is-main is-wide" onClick={()=>begin()} disabled={done}>Начать серию</button></div>)
        : <div className="g8-actions">
          <button type="button" className="g8-btn" disabled={phase !== 'idle'} onClick={() => quick('low')}>Бросок под щиток</button>
          <button type="button" className="g8-btn is-main" disabled={phase !== 'idle'} onClick={() => quick('top')}>Бросок в «паутину»</button>
        </div>}
      <p className="g8-note">{isGoalie
        ? 'Каждый бросок быстрее. Тренировка без XP и монет.'
        : 'Можно просто коснуться точки в воротах. Без XP и монет.'}</p>
    </div>
  </section>;
}

function ShotMap({shots,goalie}:{shots:(Shot&{outcome:Outcome})[];goalie:boolean}){
 const counts=[0,0,0,0,0,0]
 let wide=0
 const nodes=shots.map(({tx,ty,outcome},i)=>{
 const ok=goalie?outcome!=='goal':outcome==='goal'
 if(!ok){
 if(outcome==='miss'||outcome==='post')wide++
 else counts[(ty<BAR_Y*.5?3:0)+(tx<-POST_X/3?0:tx>POST_X/3?2:1)]++
 }
 return <circle key={i} cx={clamp(tx,-103,103)} cy={clamp(BAR_Y-ty,-9,132)} r="6" fill={ok?'#34efdf':'#ff926f'} stroke="#051a32" strokeWidth="2" style={{animationDelay:i*36+'ms'}}/>
 })
 const n=Math.max(...counts)
 const zone=['слева вверху','вверху по центру','справа вверху','слева внизу','внизу по центру','справа внизу'][counts.indexOf(n)]
 const tip=wide&&wide>=n?'Мимо и в каркас — '+wide+'. Целься чуть ближе к центру.':n?(goalie?'Прикрой зону ':'Попробуй сменить угол. Сейвы ')+zone+' ('+n+').':'Чистая серия. Попробуй уровень выше.'
 return <div className="g8-map"><svg viewBox="-110 -16 220 157" aria-label="Карта бросков" role="img">
 <path d="M-94 125V0H94V125" fill="#183654" stroke="#ff6b67" strokeWidth="5"/>
 <path d="M-94 62H94M-31 0V125M31 0V125" stroke="#7397af" strokeWidth="2" strokeDasharray="5 4"/>{nodes}
 </svg><span><b>Карта бросков</b>{tip}</span></div>
}
