import Matter from 'matter-js';

/**
 * Air hockey on Matter.js at a fixed 120 Hz step, whatever the display refresh rate: the page accumulates real
 * time and the renderer interpolates between the last two steps, so 60/90/120/144 Hz screens play the same.
 * Spin-less puck (infinite inertia), lively paddle hits (the paddle's own speed carries into the puck), a hard
 * speed cap, three computer levels, two players on one phone and the host side of online play.
 * Velocities are Matter units: pixels per 120 Hz step. The bottom (blue) paddle is always "you".
 */
const { Engine, Bodies, Body, Composite, Events } = Matter;
export const RINK = { width: 420, height: 660, paddle: 27, puck: 11, goalLeft: 150, goalRight: 270 };
export const WIN_SCORE = 7;
export const STEP_MS = 1000 / 120;
const MAX_SPEED = 12;            // px per step (= 1440 px/s)
const GOAL_FX_MS = 520;          // the goal plays out in slow motion inside the serve pause
const SERVE_MS = 900;

export type Side = 'bottom' | 'top';
export type Difficulty = 'easy' | 'normal' | 'hard';
/** Who drives the red paddle: the computer (a level), a second finger on this phone, or the online guest. */
export type TopControl = Difficulty | 'local' | 'remote';
export interface HockeySnapshot { player: number; bot: number; winner: 'player' | 'bot' | null; serving: boolean }
export interface Point { x: number; y: number }
export interface HockeyEvent { kind: 'paddle' | 'wall' | 'goal'; x: number; y: number; power: number; side?: Side }
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const LEVELS: Record<Difficulty, { speed: number; reaction: number; lookahead: number; error: number; aim: number }> = {
  easy: { speed: 3.6, reaction: 150, lookahead: 2, error: 30, aim: 0.25 },
  normal: { speed: 5.2, reaction: 85, lookahead: 5, error: 12, aim: 0.6 },
  hard: { speed: 7.6, reaction: 45, lookahead: 9, error: 4, aim: 1 },
};
export const LEVEL_NAMES: Record<Difficulty, string> = { easy: 'Лёгкий', normal: 'Средний', hard: 'Сложный' };

export const PLAYER_BOUNDS = { minX: 38, maxX: 382, minY: 360, maxY: 622 };
export const TOP_BOUNDS = { minX: 38, maxX: 382, minY: 38, maxY: 300 };

export class AirHockeyGame {
  readonly engine = Engine.create({ gravity: { x: 0, y: 0 }, positionIterations: 8, velocityIterations: 8 });
  readonly puck = Bodies.circle(210, 330, RINK.puck, { restitution: 1, friction: 0, frictionStatic: 0, frictionAir: 0.0012, inertia: Infinity, label: 'puck' });
  readonly player = Bodies.circle(210, 565, RINK.paddle, { restitution: 0.9, friction: 0, frictionAir: 0, inertia: Infinity, density: 2, label: 'bottom' });
  readonly bot = Bodies.circle(210, 95, RINK.paddle, { restitution: 0.9, friction: 0, frictionAir: 0, inertia: Infinity, density: 2, label: 'top' });
  target: Point = { x: 210, y: 565 };
  topTarget: Point = { x: 210, y: 95 };
  /** Collisions and goals since the renderer last drained them (sound, sparks, haptics, online fx). */
  readonly events: HockeyEvent[] = [];
  /** Previous step positions for render interpolation. */
  readonly prev = { puck: { x: 210, y: 330 }, bottom: { x: 210, y: 565 }, top: { x: 210, y: 95 } };
  winScore = WIN_SCORE;
  goalFxMs = 0;
  goalSide: Side | null = null;
  private score = { player: 0, bot: 0 };
  private winner: HockeySnapshot['winner'] = null;
  private serveMs = SERVE_MS;
  private serveDirection = 1;
  private idleMs = 0;
  private botTarget: Point = { x: 210, y: 95 };
  private botReaction = 0;

  constructor(private readonly onChange: (snapshot: HockeySnapshot) => void = () => {}, public control: TopControl = 'normal',
    private readonly onGoal: (scorer: Side) => void = () => {}) {
    const wall = { isStatic: true, restitution: 0.96, friction: 0, frictionStatic: 0, label: 'wall' };
    const walls = [Bodies.rectangle(-10, 330, 40, 780, wall), Bodies.rectangle(430, 330, 40, 780, wall)];
    for (const y of [-10, 670]) {
      walls.push(Bodies.rectangle(70, y, 160, 40, wall), Bodies.rectangle(350, y, 160, 40, wall));
    }
    Composite.add(this.engine.world, [...walls, this.puck, this.player, this.bot]);
    Events.on(this.engine, 'collisionStart', this.onCollision);
  }

  snapshot(): HockeySnapshot { return { ...this.score, winner: this.winner, serving: this.serveMs > 0 }; }
  setTarget(x: number, y: number) { this.target = { x: clamp(x, PLAYER_BOUNDS.minX, PLAYER_BOUNDS.maxX), y: clamp(y, PLAYER_BOUNDS.minY, PLAYER_BOUNDS.maxY) }; }
  /** The red paddle's target when a person drives it (two on one phone, or the online guest). */
  setTopTarget(x: number, y: number) { this.topTarget = { x: clamp(x, TOP_BOUNDS.minX, TOP_BOUNDS.maxX), y: clamp(y, TOP_BOUNDS.minY, TOP_BOUNDS.maxY) }; }
  /** Online: the server counts goals, the host adopts its score. */
  setScore(player: number, bot: number) { this.score = { player, bot }; this.onChange(this.snapshot()); }

  reset() {
    this.score = { player: 0, bot: 0 }; this.winner = null; this.serveDirection = 1; this.goalFxMs = 0; this.goalSide = null;
    this.prepareServe(); this.onChange(this.snapshot());
  }

  private prepareServe() {
    Body.setPosition(this.puck, { x: 210, y: 330 }); Body.setVelocity(this.puck, { x: 0, y: 0 });
    Body.setPosition(this.player, { x: 210, y: 565 }); Body.setVelocity(this.player, { x: 0, y: 0 });
    Body.setPosition(this.bot, { x: 210, y: 95 }); Body.setVelocity(this.bot, { x: 0, y: 0 });
    this.target = { x: 210, y: 565 }; this.botTarget = { x: 210, y: 95 };
    if (this.control !== 'remote') this.topTarget = { x: 210, y: 95 };
    this.serveMs = SERVE_MS; this.idleMs = 0; this.botReaction = 0;
  }

  private onCollision = (event: Matter.IEventCollision<Matter.Engine>) => {
    for (const { bodyA, bodyB } of event.pairs) {
      const other = bodyA === this.puck ? bodyB : bodyB === this.puck ? bodyA : null;
      if (!other) continue;
      const rvx = this.puck.velocity.x - other.velocity.x, rvy = this.puck.velocity.y - other.velocity.y;
      const power = Math.min(1, Math.hypot(rvx, rvy) / 14);
      if (other === this.player || other === this.bot) {
        const side: Side = other === this.player ? 'bottom' : 'top';
        const dx = this.puck.position.x - other.position.x, dy = this.puck.position.y - other.position.y, d = Math.hypot(dx, dy) || 1;
        this.events.push({ kind: 'paddle', side, power, x: other.position.x + dx / d * RINK.paddle, y: other.position.y + dy / d * RINK.paddle });
        // A swung paddle carries its own speed into the puck: hits feel solid, a still paddle just blocks.
        Body.setVelocity(this.puck, { x: this.puck.velocity.x + other.velocity.x * 0.35, y: this.puck.velocity.y + other.velocity.y * 0.35 });
      } else if (power > 0.05) {
        this.events.push({ kind: 'wall', power, x: this.puck.position.x, y: this.puck.position.y });
      }
    }
  };

  private drive(body: Matter.Body, target: Point, speed: number) {
    const dx = target.x - body.position.x, dy = target.y - body.position.y;
    const distance = Math.hypot(dx, dy);
    const scale = distance ? Math.min(speed, distance * 2) / distance : 0;
    Body.setVelocity(body, { x: dx * scale, y: dy * scale });
  }

  private constrain(body: Matter.Body, top: number, bottom: number) {
    const x = clamp(body.position.x, 38, 382), y = clamp(body.position.y, top, bottom);
    if (x !== body.position.x || y !== body.position.y) Body.setPosition(body, { x, y });
  }

  private capSpeed() { if (this.puck.speed > MAX_SPEED) Body.setSpeed(this.puck, MAX_SPEED); }

  private remember() {
    this.prev.puck = { ...this.puck.position }; this.prev.bottom = { ...this.player.position }; this.prev.top = { ...this.bot.position };
  }

  /** The computer re-plans every `reaction` ms: strikes through the puck in its half, guards the goal otherwise. */
  private think() {
    const level = LEVELS[this.control as Difficulty] ?? LEVELS.normal;
    this.botReaction -= STEP_MS;
    if (this.botReaction > 0) return level;
    this.botReaction = level.reaction;
    const p = this.puck.position, v = this.puck.velocity, me = this.bot.position;
    const fx = p.x + v.x * level.lookahead, fy = p.y + v.y * level.lookahead;
    const noise = (Math.random() - 0.5) * level.error;
    if (p.y < 320) {
      if (p.y < me.y - 8) {
        // The puck slipped behind: go round it instead of knocking it into our own goal.
        this.botTarget = { x: clamp(p.x + (me.x < p.x ? -46 : 46), 38, 382), y: clamp(p.y - 30, 38, 300) };
      } else {
        // Aim through the puck at the blue goal; better levels aim, easier ones just push.
        const gx = 210 + noise * 3, ax = gx - fx, ay = 660 - fy, al = Math.hypot(ax, ay) || 1;
        const back = 18 + 10 * level.aim;
        this.botTarget = { x: clamp(fx - ax / al * back * level.aim + noise, 38, 382), y: clamp(fy - ay / al * back, 38, 300) };
      }
    } else {
      this.botTarget = { x: clamp(210 + (fx - 210) * (0.3 + 0.4 * level.aim) + noise, 38, 382), y: clamp(80 + 30 * level.aim, 38, 300) };
    }
    return level;
  }

  step() {
    this.remember();
    if (this.winner) return;
    if (this.serveMs > 0) {
      this.serveMs -= STEP_MS;
      if (this.goalFxMs > 0) {
        // Slow motion: the puck drifts on into the net while the goal light burns, then the face-off resets.
        this.goalFxMs -= STEP_MS;
        Body.setPosition(this.puck, { x: this.puck.position.x + this.puck.velocity.x * 0.2, y: this.puck.position.y + this.puck.velocity.y * 0.2 });
        if (this.goalFxMs <= 0) { this.goalSide = null; this.prepareServe(); this.serveMs = SERVE_MS - GOAL_FX_MS; this.remember(); }
      }
      if (this.serveMs <= 0) {
        Body.setVelocity(this.puck, { x: (this.score.player + this.score.bot) % 2 ? -1.8 : 1.8, y: 5 * this.serveDirection });
        this.onChange(this.snapshot());
      }
      return;
    }
    const human = this.control === 'local' || this.control === 'remote';
    const level = human ? null : this.think();
    this.drive(this.player, this.target, 11);
    this.drive(this.bot, human ? this.topTarget : this.botTarget, human ? 11 : level!.speed);
    this.capSpeed();
    Engine.update(this.engine, STEP_MS);
    this.constrain(this.player, 360, 622); this.constrain(this.bot, 38, 300);
    this.capSpeed();

    const { x, y } = this.puck.position;
    if ((y < -RINK.puck || y > RINK.height + RINK.puck) && x > RINK.goalLeft && x < RINK.goalRight) {
      const scorer = y < 0 ? 'player' : 'bot';
      const side: Side = scorer === 'player' ? 'bottom' : 'top';
      this.score[scorer] += 1;
      if (this.score[scorer] >= this.winScore) this.winner = scorer;
      this.serveDirection = scorer === 'player' ? -1 : 1;
      this.events.push({ kind: 'goal', side, power: 1, x, y: y < 0 ? 0 : RINK.height });
      this.onGoal(side);
      const velocity = { ...this.puck.velocity };
      this.prepareServe();
      if (!this.winner) {
        // Keep the puck where it crossed the line for the slow-motion replay inside the serve pause.
        Body.setPosition(this.puck, { x, y }); Body.setVelocity(this.puck, velocity);
        this.goalFxMs = GOAL_FX_MS; this.goalSide = side;
      }
      this.remember();
      this.onChange(this.snapshot());
      return;
    }
    this.idleMs = this.puck.speed < 0.35 ? this.idleMs + STEP_MS : 0;
    if (this.idleMs > 2200 || x < -30 || x > 450 || y < -50 || y > 710) {
      this.prepareServe(); this.remember(); this.onChange(this.snapshot());
    }
  }

  /** Online host: compact snapshot for the guest, in the host's frame. */
  packet(seq: number, fx: number[]): number[] {
    const r = (v: number) => Math.round(v * 10) / 10;
    const p = this.puck, a = this.player.position, b = this.bot.position;
    return [seq, r(p.position.x), r(p.position.y), r(p.velocity.x), r(p.velocity.y), r(a.x), r(a.y), r(b.x), r(b.y),
      this.goalFxMs > 0 ? 2 : this.serveMs > 0 ? 1 : 0, ...fx];
  }

  destroy() { Events.off(this.engine, 'collisionStart', this.onCollision); Composite.clear(this.engine.world, false); Engine.clear(this.engine); }
}

// ═══════════════════════════════ Effects ═════════════════════════════════════

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: number }

/** Puck trail and impact sparks, shared by the local game and the online guest view. */
export class HockeyFx {
  private sparks: Spark[] = [];
  private trail: Point[] = [];
  private trailTick = 0;
  flash: { side: Side; ms: number } | null = null;
  shake = 0;

  burst(x: number, y: number, power: number, hue: number) {
    const n = Math.round(4 + power * 10);
    for (let i = 0; i < n && this.sparks.length < 48; i += 1) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 360 * (0.4 + power);
      const max = 0.18 + Math.random() * 0.22;
      this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, hue });
    }
  }

  goal(side: Side) { this.flash = { side, ms: 1300 }; this.shake = 1; }

  update(dtMs: number, puck: Point, speed: number, reduced: boolean) {
    const dt = dtMs / 1000;
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.9; s.vy *= 0.9; s.life -= dt; }
    this.sparks = this.sparks.filter(s => s.life > 0);
    this.trailTick += dtMs;
    if (this.trailTick >= 16) {
      this.trailTick = 0;
      if (speed > 260 && !reduced) { this.trail.push({ x: puck.x, y: puck.y }); if (this.trail.length > 9) this.trail.shift(); }
      else if (this.trail.length) this.trail.shift();
    }
    if (this.flash) { this.flash.ms -= dtMs; if (this.flash.ms <= 0) this.flash = null; }
    this.shake = Math.max(0, this.shake - dt * 3);
  }

  draw(ctx: CanvasRenderingContext2D) {
    const t = this.trail;
    for (let i = 0; i < t.length; i += 1) {
      const k = (i + 1) / (t.length + 1);
      ctx.globalAlpha = k * 0.35;
      ctx.beginPath(); ctx.arc(t[i].x, t[i].y, RINK.puck * (0.45 + k * 0.5), 0, Math.PI * 2);
      ctx.fillStyle = '#5a88eb'; ctx.fill();
    }
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = `hsl(${s.hue} 100% ${70 + 20 * (s.life / s.max)}%)`;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
}

// ═══════════════════════════════ Rendering ═══════════════════════════════════

export interface RenderState { puck: Point; bottom: Point; top: Point; goalSide: Side | null; speed?: number }

const CACHE_SCALE = 2;
let rinkCache: HTMLCanvasElement | null = null;
const sprites = new Map<string, HTMLCanvasElement>();

function seeded(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

function paintRink(ctx: CanvasRenderingContext2D) {
  const { width, height, goalLeft, goalRight } = RINK;
  const mid = height / 2, goalW = goalRight - goalLeft;
  const rail = ctx.createLinearGradient(0, 0, width, 0);
  rail.addColorStop(0, '#17181a'); rail.addColorStop(.5, '#26272b'); rail.addColorStop(1, '#17181a');
  ctx.fillStyle = rail; ctx.fillRect(0, 0, width, height);
  const ice = ctx.createLinearGradient(0, 0, 0, height);
  ice.addColorStop(0, '#dadfeb'); ice.addColorStop(.5, '#f7f8fa'); ice.addColorStop(1, '#dadfeb');
  ctx.fillStyle = ice; ctx.fillRect(10, 10, width - 20, height - 20);
  const spot = ctx.createRadialGradient(width / 2, mid, 20, width / 2, mid, height * .62);
  spot.addColorStop(0, 'rgba(255,255,255,.6)'); spot.addColorStop(1, 'rgba(174,185,211,0)');
  ctx.fillStyle = spot; ctx.fillRect(10, 10, width - 20, height - 20);
  // skate-worn ice: faint scratches and frost, painted once with a fixed seed
  const rnd = seeded(7);
  ctx.save(); ctx.beginPath(); ctx.rect(10, 10, width - 20, height - 20); ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i += 1) {
    const x = 10 + rnd() * (width - 20), y = 10 + rnd() * (height - 20), a = rnd() * Math.PI, l = 20 + rnd() * 90;
    ctx.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '120,150,200'},${0.08 + rnd() * 0.12})`; ctx.lineWidth = 0.6 + rnd() * 0.8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 12, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  for (let i = 0; i < 260; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.25})`;
    ctx.fillRect(10 + rnd() * (width - 20), 10 + rnd() * (height - 20), 1, 1);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(44,86,176,.13)';
  for (let x = 30; x < width - 14; x += 26) for (let y = 30; y < height - 14; y += 26) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); }
  const glow = (y: number, color: string) => {
    const g = ctx.createRadialGradient(width / 2, y, 4, width / 2, y, 120);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(10, y === 0 ? 10 : height - 130, width - 20, 120);
  };
  glow(0, 'rgba(255,90,110,.42)'); glow(height, 'rgba(90,136,235,.45)');
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(47,105,229,.75)'; ctx.lineWidth = 4;
  for (const y of [height * .3, height * .7]) { ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(width - 10, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(226,56,79,.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(10, mid); ctx.lineTo(width - 10, mid); ctx.stroke();
  ctx.strokeStyle = 'rgba(47,105,229,.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(width / 2, mid, 58, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(47,105,229,.9)'; ctx.beginPath(); ctx.arc(width / 2, mid, 5, 0, Math.PI * 2); ctx.fill();
  for (const y of [10, height - 10]) {
    const top = y === 10;
    ctx.beginPath(); ctx.arc(width / 2, y, 83, top ? 0 : Math.PI, top ? Math.PI : Math.PI * 2);
    ctx.fillStyle = top ? 'rgba(255,90,110,.12)' : 'rgba(90,136,235,.16)'; ctx.fill();
    ctx.strokeStyle = top ? 'rgba(226,56,79,.75)' : 'rgba(47,105,229,.8)'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.font = '700 40px Oswald, "Arial Narrow", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(47,105,229,.16)'; ctx.fillText('ASA', width / 2, mid + 1);
  const edge = (x: number, y: number, w: number, h: number, x1: number, y1: number, x2: number, y2: number) => {
    const g = ctx.createLinearGradient(x1, y1, x2, y2); g.addColorStop(0, 'rgba(24,25,27,.28)'); g.addColorStop(1, 'rgba(24,25,27,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  };
  edge(10, 10, 14, height - 20, 10, 0, 24, 0); edge(width - 24, 10, 14, height - 20, width - 10, 0, width - 24, 0);
  edge(10, 10, width - 20, 14, 0, 10, 0, 24); edge(10, height - 24, width - 20, 14, 0, height - 10, 0, height - 24);
  ctx.strokeStyle = 'rgba(90,136,235,.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(10.75, 10.75, width - 21.5, height - 21.5);
  ctx.fillStyle = '#09090a'; ctx.fillRect(goalLeft, 0, goalW, 10); ctx.fillRect(goalLeft, height - 10, goalW, 10);
  ctx.save();
  ctx.shadowBlur = 18; ctx.fillStyle = ctx.shadowColor = '#ff5a6e'; ctx.fillRect(goalLeft, 6, goalW, 4);
  ctx.fillStyle = ctx.shadowColor = '#5a88eb'; ctx.fillRect(goalLeft, height - 10, goalW, 4);
  ctx.restore();
  ctx.fillStyle = '#f7f8fa';
  for (const x of [goalLeft - 3, goalRight - 1]) { ctx.fillRect(x, 0, 4, 12); ctx.fillRect(x, height - 12, 4, 12); }
}

function rink(): HTMLCanvasElement | null {
  if (rinkCache) return rinkCache;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = RINK.width * CACHE_SCALE; canvas.height = RINK.height * CACHE_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(CACHE_SCALE, CACHE_SCALE); paintRink(ctx);
  rinkCache = canvas;
  document.fonts?.ready.then(() => { const c = canvas.getContext('2d'); if (c) { c.setTransform(CACHE_SCALE, 0, 0, CACHE_SCALE, 0, 0); c.clearRect(0, 0, RINK.width, RINK.height); paintRink(c); } });
  return canvas;
}

/** A disk (paddle or puck) painted once with its shadow, bevel and highlights. */
function sprite(kind: 'bottom' | 'top' | 'puck'): HTMLCanvasElement | null {
  const cached = sprites.get(kind);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const radius = kind === 'puck' ? RINK.puck : RINK.paddle, pad = 8, size = (radius + pad) * 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * CACHE_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(CACHE_SCALE, CACHE_SCALE); ctx.translate(size / 2, size / 2);
  const [cap, rim, dark] = kind === 'bottom' ? ['#2f69e5', '#6d96ed', '#123278'] : kind === 'top' ? ['#ff5a6e', '#ff8a98', '#9b1f33'] : ['#121214', '#52555e', '#080809'];
  ctx.beginPath(); ctx.ellipse(2, radius * .32, radius * 1.02, radius * .82, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(24,25,27,.28)'; ctx.fill();
  const bevel = ctx.createLinearGradient(0, -radius, 0, radius);
  bevel.addColorStop(0, rim); bevel.addColorStop(1, dark);
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fillStyle = bevel; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(0, 0, radius - 1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  if (kind !== 'puck') {
    ctx.beginPath(); ctx.arc(0, 0, radius * .6, 0, Math.PI * 2); ctx.fillStyle = cap; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(-3, -4, radius * .26, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, radius * .62, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.stroke();
  }
  sprites.set(kind, canvas);
  return canvas;
}

function stamp(ctx: CanvasRenderingContext2D, kind: 'bottom' | 'top' | 'puck', p: Point) {
  const img = sprite(kind);
  const radius = kind === 'puck' ? RINK.puck : RINK.paddle, size = (radius + 8) * 2;
  if (img) ctx.drawImage(img, p.x - size / 2, p.y - size / 2, size, size);
}

/** Interpolated positions of the local game between its last two physics steps (alpha 0..1). */
export function renderState(game: AirHockeyGame, alpha: number): RenderState {
  const lerp = (a: Point, b: Point): Point => ({ x: a.x + (b.x - a.x) * alpha, y: a.y + (b.y - a.y) * alpha });
  return { puck: lerp(game.prev.puck, game.puck.position), bottom: lerp(game.prev.bottom, game.player.position),
    top: lerp(game.prev.top, game.bot.position), goalSide: game.goalSide, speed: game.puck.speed * 120 };
}

export function drawRink(ctx: CanvasRenderingContext2D, state: RenderState, fx: HockeyFx | null) {
  const { width, height, goalLeft, goalRight } = RINK;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (fx && fx.shake > 0) ctx.translate((Math.random() - 0.5) * 6 * fx.shake, (Math.random() - 0.5) * 6 * fx.shake);
  const cached = rink();
  if (cached) ctx.drawImage(cached, 0, 0, width, height); else paintRink(ctx);
  // goal light: the net behind the scored-on goal blazes in the scorer's colour
  if (fx?.flash) {
    const k = Math.min(1, fx.flash.ms / 700), y = fx.flash.side === 'bottom' ? 0 : height;
    const g = ctx.createRadialGradient(width / 2, y, 6, width / 2, y, 230);
    const c = fx.flash.side === 'bottom' ? '70,200,255' : '255,90,110';
    g.addColorStop(0, `rgba(${c},${0.85 * k})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, y === 0 ? 0 : height - 240, width, 240);
    ctx.fillStyle = `rgba(255,255,255,${0.9 * k})`; ctx.fillRect(goalLeft, y === 0 ? 0 : height - 6, goalRight - goalLeft, 6);
  }
  fx?.draw(ctx);
  stamp(ctx, 'top', state.top);
  stamp(ctx, 'bottom', state.bottom);
  stamp(ctx, 'puck', state.puck);
  ctx.restore();
}
