// The match's director: it turns the simulator's event list into hockey. Twelve players, two sixth skaters and a referee
// are points on the ice with a velocity and a heading. They skate like skaters: they speed up and brake within limits and
// turn on curves (a skater at speed cannot turn on the spot), lean into the turn, and a defender who gives ground skates
// backwards facing the play. Between the scripted moments both sides keep a shape that depends on where the puck is and
// how many are on the ice: the side with the puck rushes in lanes or sets up in the zone (the points, the net-front,
// the high slot; 1-3-1 on the power play; six skaters with the goalie on the bench), the other side gaps up, backchecks,
// or defends its zone (one man on the puck, the net-front covered; a box when a man short). Each event is a small script
// on top of that: an attack ends in a save (glove, blocker, pads with a rebound or a frozen puck), a miss, a block, or a
// goal; a check on the boards; a penalty and the walk to the box; the end of a penalty; the goalie pulled; the benches at
// the end of a period; overtime three on three; a shootout attempt; the final horn. Every stoppage ends with a face-off,
// and the lines change at a whistle. Fixed time step, seeded random numbers, all state in two typed arrays (state.ts) —
// so it runs without allocating and a goal can be replayed from a snapshot.
import type { Dims } from './arena';
import { PS } from './arena';
import type { MatchEvent } from './types';
import * as S from './state';

const { N, STRIDE, REF, SKATERS } = S;
const K_ATTACK = 1, K_HIT = 2, K_PENALTY = 3, K_PERIOD = 4, K_OT = 5, K_SHOOTOUT = 6, K_FINAL = 7, K_KILL = 8, K_PULL = 9;
const KIND = S.R4;
export const STEP = 1 / 60;
const REPLAY_RATE = 0.32;
// how a skater moves: forward push, braking, the sideways grip of the edges (it sets how tight he can turn at speed)
const ACC = 7.2, BRAKE = 12, GRIP = 13, G_ACC = 16, G_GRIP = 24;
// where the skaters stand at a face-off, in their own frame (along the attack, to the right): LW, C, RW, LD, RD, the sixth
const FO_SPOTS = [-0.9, -4.6, -1.05, 0, -0.9, 4.6, -6.2, -3.0, -6.2, 3.0, -3.4, -1.6];
// jersey numbers: the forwards of four lines, the defence pair, the goalie, the sixth skater
const NUM_F = [[[11, 19, 27], [9, 17, 71], [13, 22, 88], [21, 10, 67]], [[8, 14, 91], [12, 20, 44], [18, 26, 39], [23, 16, 74]]];
const NUM_D = [[4, 44], [5, 55]], NUM_G = [30, 1], NUM_X = [77, 6];
// outcomes of an attack (R0)
// the order the box of a penalty kill is filled in: the defencemen low first
const BOX_ORDER = [3, 4, 1, 0, 2, 5];
const O_SAVE = 0, O_WIDE = 1, O_GOAL = 2, O_BLOCK = 3;
// how a save ends (R1)
const SV_GLOVE = 0, SV_BLOCKER = 1, SV_REBOUND = 2, SV_COVER = 3;

export type Hooks = {
  shown(i: number): void; sfx(name: string): void; done(): void;
  number(slot: number, n: number): void; score(home: number, away: number, period: number): void;
};
type Ev = MatchEvent & { breakaway?: boolean; scored?: boolean; score?: number[]; pp?: boolean; sh?: boolean; en?: boolean; six?: boolean };

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const wrap = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
// Math.hypot allocates on every call in V8; this does not (the match runs it hundreds of times a frame)
const hyp = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);

export class Director {
  P = new Float32Array(N * STRIDE);
  G = new Float64Array(S.GSIZE);
  private snapP = new Float32Array(N * STRIDE);
  private snapG = new Float64Array(S.GSIZE);
  private hasSnap = false;
  replaying = false;
  allowReplay = true;
  events: Ev[] = [];
  tagName = '';
  tagTeam = 0;
  /** our club plays away: the events' 'me' is the away side of the arena */
  meAway = false;
  private numbers = new Int16Array(N);
  private start: [number, number, number] = [0, 0, 1];

  constructor(public d: Dims, private hooks: Hooks, seed = 20261110) { this.reset(seed); }

  reset(seed = 20261110) {
    const { P, G, d } = this;
    P.fill(0); G.fill(0);
    G[S.RNG] = seed >>> 0; G[S.DIR0] = 1; G[S.PERIOD] = this.start[2]; G[S.CARRIER] = -1; G[S.PMODE] = S.P_HELD; G[S.TAG] = -1;
    G[S.BOXP0] = -1; G[S.BOXP1] = -1; G[S.FACEOFF] = 1; G[S.ATBENCH] = 1; G[S.CAM] = S.C_WIDE; G[S.PUY] = 1.1 * PS; G[S.PUZ] = -1.3;
    G[S.PRESS0] = -1; G[S.PRESS1] = -1; G[S.BLOCKER] = -1; G[S.PASSTO] = -1;
    G[S.SCORE0] = this.start[0]; G[S.SCORE1] = this.start[1];
    // the periods change ends: the home side attacks +x in the 1st and 3rd
    if (this.start[2] === 2) G[S.DIR0] = -1;
    this.numbers.fill(-1);
    for (let i = 0; i < N; i++) {
      const o = i * STRIDE, t = S.team(i), r = S.role(i);
      if (i === REF) { P[o + S.X] = 0; P[o + S.Z] = -1.3; P[o + S.YAW] = 0; P[o + S.MAXV] = 6; continue; }
      if (r === 5) { P[o + S.X] = -this.dir(t) * (d.goalX - 1.1); P[o + S.Z] = 0; P[o + S.YAW] = this.dir(t) > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { this.benchSpot(i); P[o + S.X] = P[o + S.TX]; P[o + S.Z] = P[o + S.TZ]; P[o + S.OFF] = 1; P[o + S.YAW] = 0; }
      if (r === 7) { P[o + S.SITS] = 1; P[o + S.WANTOFF] = 1; }
      P[o + S.MAXV] = 8;
      this.setNum(i, r < 3 ? NUM_F[t][0][r] : r < 5 ? NUM_D[t][r - 3] : r === 5 ? NUM_G[t] : NUM_X[t]);
    }
    this.hasSnap = false; this.replaying = false; this.tagName = '';
    this.hooks.score(G[S.SCORE0], G[S.SCORE1], G[S.PERIOD]);
  }

  /** The score and the period the stage starts from (after «К перерыву» the arena starts anew from the next event). */
  setStart(home: number, away: number, period: number) {
    this.start = [home | 0, away | 0, Math.max(1, Math.min(5, period | 0))];
    if (this.G[S.EV] === 0 && !this.G[S.BUSY]) this.reset();
  }

  setEvents(ev: MatchEvent[]) {
    if (ev.length < this.G[S.EV]) this.reset();   // a new match in the same stage
    this.events = ev as Ev[];
  }

  get timeScale() { return this.replaying ? REPLAY_RATE : 1; }

  // ---- small helpers ----
  private rnd() { const G = this.G; let t = (G[S.RNG] = (G[S.RNG] + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  dir(t: number) { return t === 0 ? this.G[S.DIR0] : -this.G[S.DIR0]; }
  /** the arena's side (0 home, 1 away) of an event's 'me' / 'opp' */
  private sideOf(side: string | null | undefined) { return ((side === 'opp') !== this.meAway) ? 1 : 0; }
  private boxed(i: number) { return this.G[S.BOXP0] === i || this.G[S.BOXP1] === i; }
  private active(i: number) { const o = i * STRIDE; return !this.P[o + S.WANTOFF] && !this.P[o + S.OFF] && !this.P[o + S.SITS] && !this.boxed(i); }
  private count(t: number) { let n = 0; for (let k = 0; k < 6; k++) if (this.active(SKATERS[t][k])) n++; return n; }
  private act(i: number, a: number, dur: number) { const o = i * STRIDE; this.P[o + S.ACT] = a; this.P[o + S.ACTT] = 0; this.P[o + S.ACTD] = dur; }
  private target(i: number, x: number, z: number, v: number) { const o = i * STRIDE; this.P[o + S.TX] = x; this.P[o + S.TZ] = z; this.P[o + S.MAXV] = v; }
  private lock(i: number, x: number, z: number, v: number) { this.target(i, x, z, v); this.P[i * STRIDE + S.LOCK] = 1; }
  private dist(i: number, x: number, z: number) { const o = i * STRIDE; return hyp(this.P[o + S.X] - x, this.P[o + S.Z] - z); }
  private setNum(i: number, n: number) { if (this.numbers[i] !== n) { this.numbers[i] = n; if (i !== REF) this.hooks.number(i, n); } }
  private benchSpot(i: number) {
    const o = i * STRIDE, sx = S.team(i) === 0 ? -1 : 1, r = S.role(i);
    this.P[o + S.TX] = sx * (this.d.benchX0 + 2.3 + (r === 7 ? 5.6 : r) * 1.1); this.P[o + S.TZ] = this.d.benchZ; this.P[o + S.GATE] = 0;
  }
  private toBench(i: number, v = 7.5) { const o = i * STRIDE; this.benchSpot(i); this.P[o + S.WANTOFF] = 1; this.P[o + S.MAXV] = v; this.P[o + S.FACE] = 0; }
  private nearest(t: number, x: number, z: number, not = -1, not2 = -1) {
    let best = -1, bd = 1e9;
    for (let k = 0; k < 6; k++) { const i = SKATERS[t][k]; if (i === not || i === not2 || !this.active(i)) continue; const dd = this.dist(i, x, z); if (dd < bd) { bd = dd; best = i; } }
    if (best < 0) for (let k = 0; k < 5; k++) { const i = SKATERS[t][k]; if (!this.boxed(i) && i !== not) { best = i; break; } }
    return best;
  }
  private give(i: number) { const G = this.G; G[S.CARRIER] = i; G[S.PMODE] = S.P_CARRIED; G[S.PASSTO] = -1; }
  /** A pass on the ice, led to where the receiver will be when it gets there. */
  private pass(i: number, v: number) {
    const { G, P } = this, c = G[S.CARRIER];
    if (i < 0) return;
    if (c >= 0 && c !== i) this.act(c, S.A_PASS, 0.4);
    const o = i * STRIDE, bx = this.bladeX(i), bz = this.bladeZ(i), t = Math.min(1.2, hyp(bx - G[S.PUX], bz - G[S.PUZ]) / v);
    G[S.PASSX] = bx + P[o + S.VX] * t * 0.85; G[S.PASSZ] = bz + P[o + S.VZ] * t * 0.85;
    const dx = G[S.PASSX] - G[S.PUX], dz = G[S.PASSZ] - G[S.PUZ], l = hyp(dx, dz) || 1;
    G[S.CARRIER] = -1; G[S.PMODE] = S.P_PASS; G[S.PASSTO] = i; G[S.PASSV] = v; G[S.PVX] = (dx / l) * v; G[S.PVZ] = (dz / l) * v; G[S.PVY] = 0; G[S.PUY] = 0.035;
    this.sfx('puck');
  }
  private bladeX(i: number) { const o = i * STRIDE, y = this.P[o + S.YAW]; return this.P[o + S.X] + (Math.sin(y) * 0.8 + Math.cos(y) * 0.42 * S.stickSide(i)) * PS; }
  private bladeZ(i: number) { const o = i * STRIDE, y = this.P[o + S.YAW]; return this.P[o + S.Z] + (Math.cos(y) * 0.8 - Math.sin(y) * 0.42 * S.stickSide(i)) * PS; }
  private sfx(n: string) { if (!this.replaying) this.hooks.sfx(n); }
  private shown() { if (!this.replaying && this.G[S.SHOWN] === 0) { this.G[S.SHOWN] = 1; this.hooks.shown(this.G[S.EV]); } }
  private slotFor(name: string | undefined, t: number, table: number[]) {
    const h = hash(name || 'x');
    let r = table[h % table.length];
    for (let k = 0; k < 5 && !this.active(t * 6 + r); k++) r = (r + 1) % 5;
    let i = t * 6 + r;
    if (!this.active(i) && this.active(SKATERS[t][5])) i = SKATERS[t][5];
    this.wear(i, name);
    return i;
  }
  /** The named player takes that skater's place: his number goes on the jersey. */
  private wear(i: number, name: string | undefined) {
    if (!name || this.replaying) return;
    let n = 2 + (hash(name) % 96);
    const t = S.team(i);
    for (let k = 0; k < 6; k++) { const j = SKATERS[t][k]; if (j !== i && this.numbers[j] === n) n = n === 98 ? 2 : n + 1; }
    this.setNum(i, n);
  }
  /** Who sits on the bench whatever the play: the sixth skater unless his goalie is pulled, the goalie when he is, two of
   *  each side in overtime. Called whenever one of those changes. */
  private seat() {
    const { P, G } = this;
    for (let t = 0; t < 2; t++) {
      const pulled = G[S.PULL0 + t] > 0;
      for (let k = 0; k < 6; k++) {
        const i = SKATERS[t][k], r = S.role(i), o = i * STRIDE;
        const sits = r === 7 ? !pulled : G[S.OT] > 0 && (r === 0 || r === 4);
        if (sits && !P[o + S.SITS]) { P[o + S.SITS] = 1; if (!this.boxed(i)) { this.toBench(i, 8.5); P[o + S.CHG] = 0; } if (G[S.CARRIER] === i) this.loose(); }
        else if (!sits && P[o + S.SITS]) { P[o + S.SITS] = 0; if (!this.boxed(i) && !G[S.ATBENCH]) { P[o + S.WANTOFF] = 0; P[o + S.GATE] = 0; } }
      }
      const g = t * 6 + 5, go = g * STRIDE;
      if (pulled && !P[go + S.SITS]) { P[go + S.SITS] = 1; this.toBench(g, 8.5); }
      else if (!pulled && P[go + S.SITS]) { P[go + S.SITS] = 0; if (!G[S.ATBENCH]) { P[go + S.WANTOFF] = 0; P[go + S.GATE] = 0; } }
    }
  }
  private loose() { const G = this.G; if (G[S.CARRIER] >= 0 || G[S.PMODE] === S.P_PASS) { G[S.CARRIER] = -1; G[S.PMODE] = S.P_FREE; G[S.PVX] *= 0.3; G[S.PVZ] *= 0.3; G[S.PVY] = 0; } }

  // ---- the shape both sides keep ----
  /** The skater of side t who goes at the puck, kept unless another is clearly closer. */
  private presser(t: number) {
    const { G } = this, k = S.PRESS0 + t, cur = G[k];
    const best = this.nearest(t, G[S.PUX], G[S.PUZ], G[S.CARRIER]);
    if (cur >= 0 && this.active(cur) && cur !== G[S.CARRIER] && best >= 0 && this.dist(cur, G[S.PUX], G[S.PUZ]) < this.dist(best, G[S.PUX], G[S.PUZ]) + 1.8) return cur;
    G[k] = best; return best;
  }
  private shape(poss: number) {
    const { P, G, d } = this, T = G[S.TIME];
    for (let t = 0; t < 2; t++) {
      const dr = this.dir(t), pu = G[S.PUX] * dr, pv = G[S.PUZ] * dr, n = this.count(t), no = this.count(1 - t);
      const att = t === poss, ozone = pu > d.blueX - 1, dzone = pu < -d.blueX + 1, b = d.b;
      const press = !att && (dzone && n >= no || pu > d.blueX) ? this.presser(t) : -1;
      for (let k = 0; k < 6; k++) {
        const i = SKATERS[t][k], o = i * STRIDE;
        if (!this.active(i)) continue;
        const r = S.role(i);
        let u = 0, v = 0, mv = att ? 8.6 : 8.2;
        const wing = r === 0 ? -1 : r === 2 ? 1 : 0, side = r === 3 ? -1 : r === 4 ? 1 : 0;
        if (att) {
          if (ozone && n > no && no <= 4 && n <= 5) {
            // the power play, 1-3-1: the top, two flanks, the bumper, the net-front
            if (r === 3) { u = d.blueX + 1.8; v = pv * 0.12; }
            else if (r === 4) { u = d.goalX - 8.2; v = 0.6 * b; }
            else if (r === 0) { u = d.goalX - 8.2; v = -0.6 * b; }
            else if (r === 1) { u = d.goalX - 7; v = pv * 0.2; }
            else { u = d.goalX - 2.1; v = 0.5 - pv * 0.1; }
          } else if (ozone) {
            const k2 = clamp(pv / 3, -1, 1);
            if (side) { u = d.blueX + 1.6; v = side * 0.5 * b + pv * 0.12; }
            else if (wing) {
              // the wing on the puck's side supports it, the other goes to the back door
              const s = (clamp(wing * k2, -1, 1) + 1) / 2, su = Math.min(pu, d.goalX - 1) - 2.6, sv = pv - Math.sign(pv || wing) * 2.4;
              u = su * s + (d.goalX - 2.3) * (1 - s); v = sv * s + (-Math.sign(pv || -wing) * 1.5) * (1 - s);
            } else if (r === 1) { u = d.goalX - 8.3; v = k2 * 0.12 * b; }
            else { u = d.goalX - 6; v = -Math.sign(pv || 1) * 0.6 * b; }
          } else {
            // the rush: wings wide ahead, the centre in the middle lane, the defence trailing
            if (wing) { u = Math.min(pu + 3.6, d.goalX - 5); v = wing * 0.6 * b; }
            else if (r === 1 || r === 7) { u = Math.min(pu + 1.8, d.goalX - 6); v = -clamp(pv, -3, 3) * 0.5; }
            else { u = clamp(pu - 7.5, -d.goalX + 3, d.blueX + 0.6); v = side * 0.33 * b; }
          }
        } else if (i === press) {
          // on the puck: between it and the net, close enough to take the stick
          const gx = -d.goalX, dx = gx - pu, dz = -pv, l = hyp(dx, dz) || 1;
          u = pu + (dx / l) * 1.5; v = pv + (dz / l) * 1.5; mv = 8.8;
        } else if (dzone && n < no) {
          // the box, filled defencemen first
          let s = 0;
          for (let q = 0; q < 6; q++) { const j = SKATERS[t][BOX_ORDER[q]]; if (j === i) break; if (this.active(j) && j !== press) s++; }
          const low = s < 2, lr = s % 2 === 0 ? -1 : 1;
          u = -d.goalX + (low ? 3.6 : 9.8) + (pu + d.goalX) * 0.12; v = lr * (low ? 2.4 : 4.2) + pv * 0.3;
        } else if (dzone) {
          const strong = Math.sign(pv || 1);
          if (side) { const onStrong = side === strong && press !== t * 6 + (strong < 0 ? 3 : 4); u = -d.goalX + (onStrong ? 3.6 : 2.6); v = onStrong ? pv * 0.45 : -strong * 0.9; }
          else if (r === 1) { u = -d.goalX + 5.6; v = pv * 0.3; }
          else if (wing) { u = -d.goalX + 12; v = wing * 0.42 * b + pv * 0.1; }
          else { u = -d.goalX + 6; v = 0; }
        } else {
          // the other side brings it up: the defence gives ground facing it, the forwards track back
          if (side) { u = clamp(pu - 6.8, -d.goalX + 4, d.blueX - 1); v = side * 0.3 * b + pv * 0.15; }
          else if (wing) { u = clamp(pu - 1.2, -d.goalX + 7, d.goalX - 4); v = wing * 0.5 * b; }
          else { u = clamp(pu - 2.6, -d.goalX + 5, d.goalX - 5); v = pv * 0.55; }
        }
        // the receiver of a pass skates onto it
        if (G[S.PMODE] === S.P_PASS && G[S.PASSTO] === i) { u = G[S.PASSX] * dr; v = G[S.PASSZ] * dr; mv = 8.6; }
        else if (P[o + S.LOCK] || G[S.CARRIER] === i || P[o + S.HOLD] > 0) continue;
        else { u += Math.sin(T * 0.6 + i * 1.7) * 0.7; v += Math.cos(T * 0.47 + i * 2.3) * 0.6; }
        u = clamp(u, -d.goalX + 1.3, d.goalX - 1.3); v = clamp(v, -b + 1.1, b - 1.1);
        P[o + S.TX] = u * dr; P[o + S.TZ] = v * dr; P[o + S.MAXV] = mv; P[o + S.FACE] = 0;
      }
    }
  }

  private goalies() {
    const { P, G, d } = this;
    for (let t = 0; t < 2; t++) {
      const i = t * 6 + 5, o = i * STRIDE;
      if (P[o + S.WANTOFF] || P[o + S.SITS] || P[o + S.LOCK]) continue;
      const dr = this.dir(t), gx = -dr * d.goalX, fx = (G[S.PUX] - gx) * dr, dz = G[S.PUZ];
      const far = this.dist(i, gx, 0) > 5 || P[o + S.OFF];
      let x: number, z: number;
      if (fx < 0.4) { x = gx + dr * 0.4; z = Math.sign(dz || 1) * (d.goalW / 2 - 0.12); }     // behind the line: on the post
      else {
        const l = hyp(fx, dz) || 1, depth = clamp(0.45 + (l - 3) * 0.055, 0.45, 1.3);
        x = gx + dr * (0.25 + (fx / l) * depth); z = clamp((dz / l) * depth * 1.15, -1.15, 1.15);
      }
      P[o + S.TX] = x; P[o + S.TZ] = z;
      P[o + S.MAXV] = far ? 8.5 : 4.8;
      if (!far) { P[o + S.FACE] = 1; P[o + S.FYAW] = Math.atan2(G[S.PUX] - P[o + S.X], G[S.PUZ] - P[o + S.Z]); } else P[o + S.FACE] = 0;
    }
  }

  private referee() {
    const { P, G, d } = this, o = REF * STRIDE;
    if (G[S.FACEOFF] && G[S.PH] <= -2 || G[S.PMODE] === S.P_HELD || P[o + S.LOCK]) return;
    P[o + S.TX] = clamp(G[S.PUX] - 5 * Math.sign(G[S.PUX] - P[o + S.X] || 1), -d.a + d.r, d.a - d.r); P[o + S.TZ] = -d.b + 1.9; P[o + S.MAXV] = 6.5; P[o + S.FACE] = 0;
  }

  // ---- one step of the world ----
  step(dt: number) {
    const { G, P } = this;
    G[S.TIME] += dt;
    for (let i = 0; i < N; i++) P[i * STRIDE + S.LOCK] = 0;
    this.script(dt);
    this.goalies();
    this.referee();
    this.move(dt);
    this.puck(dt);
    if (G[S.EXC0] > 0) G[S.EXC0] = Math.max(0, G[S.EXC0] - dt * 0.22);
    if (G[S.EXC1] > 0) G[S.EXC1] = Math.max(0, G[S.EXC1] - dt * 0.22);
    if (G[S.LAMP0] > 0) G[S.LAMP0] = Math.max(0, G[S.LAMP0] - dt);
    if (G[S.LAMP1] > 0) G[S.LAMP1] = Math.max(0, G[S.LAMP1] - dt);
    // the nets: a damped spring
    for (let e = 0; e < 2; e++) { const p = S.NET0 + e, v = S.NETV0 + e; G[v] += (-G[p] * 190 - G[v] * 9) * dt; G[p] += G[v] * dt; }
  }

  private move(dt: number) {
    const { P, G, d } = this;
    const poss = G[S.CARRIER] >= 0 ? S.team(G[S.CARRIER]) : G[S.PMODE] === S.P_PASS && G[S.PASSTO] >= 0 ? S.team(G[S.PASSTO]) : -1;
    for (let i = 0; i < N; i++) {
      const o = i * STRIDE, goalie = S.role(i) === 5;
      let tx = P[o + S.TX], tz = P[o + S.TZ], maxv = P[o + S.MAXV];
      if (i !== REF) {
        const sgn = S.team(i) === 0 ? -1 : 1, bench = P[o + S.GATE] === 0;
        const gx = sgn * (bench ? d.benchDoor : d.boxDoor), gs = bench ? -1 : 1, inZ = gs * (d.b - 1.0), outZ = gs * (d.b + 1.05);
        if (P[o + S.WANTOFF]) {
          if (!P[o + S.OFF]) { tx = gx; tz = inZ; if (hyp(P[o + S.X] - gx, P[o + S.Z] - inZ) < 1.25) P[o + S.OFF] = 1; }
          else if (Math.abs(P[o + S.Z]) < d.b + 0.7) { tx = gx; tz = outZ; }
          // a line change: over the boards, and the next line comes out
          else if (P[o + S.CHG] && bench) {
            const t = S.team(i), r = S.role(i);
            P[o + S.CHG] = 0; P[o + S.WANTOFF] = 0;
            if (r < 3) this.setNum(i, NUM_F[t][G[S.LINE0 + t] % 4][r]);
          }
        } else if (P[o + S.OFF]) {
          if (Math.abs(P[o + S.Z]) > d.b + 0.6 && Math.abs(P[o + S.X] - gx) > 0.3) { tx = gx; tz = outZ; }
          else { tx = gx; tz = inZ; if (Math.abs(P[o + S.Z]) < d.b - 0.7) P[o + S.OFF] = 0; }
        }
        if (P[o + S.OFF]) maxv = Math.min(maxv, 6);
      }
      if (P[o + S.HOLD] > 0) { P[o + S.HOLD] -= dt; maxv = 0; }
      if (P[o + S.SLOW] > 0) maxv = Math.min(maxv, P[o + S.SLOW]);
      // the velocity he wants: towards the target, slowing down to arrive there
      const dx = tx - P[o + S.X], dz = tz - P[o + S.Z], dist = hyp(dx, dz);
      const want = dist < 0.1 ? 0 : Math.min(maxv, Math.sqrt(2 * BRAKE * 0.55 * dist) + 0.2);
      const wx = dist > 1e-4 ? (dx / dist) * want : 0, wz = dist > 1e-4 ? (dz / dist) * want : 0;
      const vx = P[o + S.VX], vz = P[o + S.VZ], sp = hyp(vx, vz);
      let ax = (wx - vx) / 0.22, az = (wz - vz) / 0.22, an = 0;
      // the skate decides: a push forward, a brake, and a turn no tighter than the edges grip
      const acc = goalie || i === REF ? G_ACC : ACC, grip = goalie ? G_GRIP : GRIP;
      if (sp > 0.6) {
        const hx = vx / sp, hz = vz / sp;
        let along = ax * hx + az * hz; an = ax * hz - az * hx;                 // an > 0: turning to his right (yaw down)
        along = clamp(along, -BRAKE, acc); an = clamp(an, -grip, grip);
        ax = hx * along + hz * an; az = hz * along - hx * an;
      } else { const l = hyp(ax, az); if (l > acc * 1.4) { ax *= (acc * 1.4) / l; az *= (acc * 1.4) / l; } }
      let nvx = vx + ax * dt, nvz = vz + az * dt;
      if (want === 0 && hyp(nvx, nvz) < 0.08) { nvx = 0; nvz = 0; }
      P[o + S.VX] = nvx; P[o + S.VZ] = nvz;
      P[o + S.X] += nvx * dt; P[o + S.Z] += nvz * dt;
      if (!P[o + S.OFF]) this.keepIn(o, 0.75);
      const nsp = hyp(nvx, nvz);
      // where the body faces: along the skating, or at the play when he gives ground backwards
      let wantYaw = P[o + S.YAW], back = 0;
      const toPx = G[S.PUX] - P[o + S.X], toPz = G[S.PUZ] - P[o + S.Z], toP = hyp(toPx, toPz);
      if (P[o + S.FACE] === 1) wantYaw = P[o + S.FYAW];
      else if (nsp > 1.0) {
        wantYaw = Math.atan2(nvx, nvz);
        // skating away from the puck while his side defends: backwards, facing it
        const t = S.team(i);
        if (!goalie && i !== REF && t !== poss && poss >= 0 && !P[o + S.OFF] && !P[o + S.WANTOFF] && toP > 2.5 && toP < 26 && nsp < 7.6
          && (nvx * toPx + nvz * toPz) / (nsp * toP) < -0.45 && (P[o + S.BACK] || nsp < 6.5)) { back = 1; wantYaw = Math.atan2(toPx, toPz); }
      } else if (P[o + S.OFF]) wantYaw = P[o + S.GATE] === 0 ? 0 : Math.PI;
      else if (P[o + S.ACT] !== S.A_CELEB && toP > 1.6) wantYaw = Math.atan2(toPx, toPz);
      P[o + S.BACK] = back;
      const dy = wrap(wantYaw - P[o + S.YAW]), turn = clamp(dy, -8 * dt, 8 * dt);
      P[o + S.YAW] = wrap(P[o + S.YAW] + turn);
      const k = Math.min(1, dt * 7);
      // the lean comes from the sideways push of the edges
      P[o + S.ROLL] += (clamp(an * 0.03 * Math.min(1, nsp / 4) * (back ? -0.5 : 1), -0.42, 0.42) - P[o + S.ROLL]) * k;
      P[o + S.PITCH] += ((i === REF ? 0.1 : goalie ? 0.3 : back ? 0.16 : 0.2) + (goalie || back ? 0 : Math.min(nsp, 9) * 0.04) - P[o + S.PITCH]) * k;
      P[o + S.AMP] += (clamp(nsp / 5.5, 0, 1) * (goalie ? 0.35 : 1) - P[o + S.AMP]) * k;
      P[o + S.PHASE] += dt * (2.6 + nsp * (back ? 0.75 : 0.62));
      if (P[o + S.PHASE] > 6283.18) P[o + S.PHASE] -= 6283.18;
      P[o + S.ACTT] += dt;
      const a = P[o + S.ACT];
      if (a !== S.A_NONE && P[o + S.ACTD] > 0 && P[o + S.ACTT] >= P[o + S.ACTD] && a !== S.A_CELEB && a !== S.A_SIT && a !== S.A_SAD && a !== S.A_FACEOFF) P[o + S.ACT] = S.A_NONE;
    }
    // nobody skates through anybody (the checker and his man, the blocker and the shot are let through)
    const hit = G[KIND] === K_HIT && G[S.PH] >= 1;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = i * STRIDE, b = j * STRIDE;
      if (P[a + S.OFF] !== P[b + S.OFF]) continue;
      if (hit && ((i === G[S.HITTER] && j === G[S.VICTIM]) || (j === G[S.HITTER] && i === G[S.VICTIM]))) continue;
      const dx = P[b + S.X] - P[a + S.X], dz = P[b + S.Z] - P[a + S.Z], dd = hyp(dx, dz), min = P[a + S.OFF] ? 0.7 : P[a + S.WANTOFF] && P[b + S.WANTOFF] ? 0.8 : 1.3;
      if (dd < min && dd > 1e-4) {
        const push = Math.min(0.06, (min - dd) * 0.3), wa = S.role(i) === 5 ? 0.15 : 1, wb = S.role(j) === 5 ? 0.15 : 1;
        P[a + S.X] -= (dx / dd) * push * wa; P[a + S.Z] -= (dz / dd) * push * wa; P[b + S.X] += (dx / dd) * push * wb; P[b + S.Z] += (dz / dd) * push * wb;
        if (!P[a + S.OFF]) { this.keepIn(a, 0.75); this.keepIn(b, 0.75); }
      }
    }
  }

  /** Keeps a point inside the boards (a rounded rectangle), and out of the goals. */
  private keepIn(o: number, m: number) {
    const { P, d } = this, A = d.a - d.r, B = d.b - d.r, R = d.r - m;
    let x = P[o + S.X], z = P[o + S.Z];
    const cx = clamp(x, -A, A), cz = clamp(z, -B, B), dx = x - cx, dz = z - cz, l = hyp(dx, dz);
    if (l > R) { x = cx + (dx / l) * R; z = cz + (dz / l) * R; }
    // the goal frame: nobody stands inside the net
    const ax = Math.abs(x);
    if (ax > d.goalX - 0.2 && ax < d.goalX + d.goalD + 0.5 && Math.abs(z) < d.goalW / 2 + 0.55) {
      if (ax - (d.goalX - 0.2) < (d.goalW / 2 + 0.55) - Math.abs(z)) x = Math.sign(x) * (d.goalX - 0.2); else z = Math.sign(z || 1) * (d.goalW / 2 + 0.55);
    }
    P[o + S.X] = x; P[o + S.Z] = z;
  }

  private puck(dt: number) {
    const { P, G, d } = this, m = G[S.PMODE];
    if (m === S.P_CARRIED) {
      const c = G[S.CARRIER];
      if (c >= 0) {
        // stick-handling: the puck goes from the forehand to the backhand in front of him
        const o = c * STRIDE, sp = hyp(P[o + S.VX], P[o + S.VZ]), y = P[o + S.YAW], dl = Math.sin(G[S.TIME] * 7.5 + c) * 0.22 * PS * clamp(1 - sp / 9, 0.25, 1);
        const k = Math.min(1, dt * 26);
        G[S.PUX] += (this.bladeX(c) + Math.cos(y) * dl - G[S.PUX]) * k; G[S.PUZ] += (this.bladeZ(c) - Math.sin(y) * dl - G[S.PUZ]) * k; G[S.PUY] = 0.035;
        G[S.PVX] = P[o + S.VX]; G[S.PVZ] = P[o + S.VZ];
      }
    } else if (m === S.P_PASS) {
      const to = G[S.PASSTO], tx = this.bladeX(to), tz = this.bladeZ(to), dx = tx - G[S.PUX], dz = tz - G[S.PUZ], l = hyp(dx, dz), v = G[S.PASSV];
      G[S.PUY] = 0.035;
      if (l < Math.max(0.7, v * dt * 1.3)) this.give(to);
      else {
        // a straight pass; if the receiver drifts, it bends a little towards his stick (a real pass would just miss)
        const cvx = G[S.PVX], cvz = G[S.PVZ], want = Math.atan2(dx, dz), cur = Math.atan2(cvx, cvz), turn = clamp(wrap(want - cur), -2.2 * dt, 2.2 * dt), na = cur + turn;
        G[S.PVX] = Math.sin(na) * v; G[S.PVZ] = Math.cos(na) * v;
        G[S.PUX] += G[S.PVX] * dt; G[S.PUZ] += G[S.PVZ] * dt;
      }
    } else if (m === S.P_FREE) {
      G[S.PUX] += G[S.PVX] * dt; G[S.PUY] += G[S.PVY] * dt; G[S.PUZ] += G[S.PVZ] * dt;
      if (G[S.PUY] <= 0.035) {
        G[S.PUY] = 0.035; if (G[S.PVY] < -2) G[S.PVY] = -G[S.PVY] * 0.25; else G[S.PVY] = 0;
        // ice friction: a puck slides a long way
        const sp = hyp(G[S.PVX], G[S.PVZ]), f = sp > 1e-3 ? Math.max(0, sp - dt * (0.9 + sp * 0.06)) / sp : 0; G[S.PVX] *= f; G[S.PVZ] *= f;
      } else G[S.PVY] -= 9.8 * dt;
      // the boards send it back
      const A = d.a - d.r, B = d.b - d.r, R = d.r - 0.12, cx = clamp(G[S.PUX], -A, A), cz = clamp(G[S.PUZ], -B, B), dx = G[S.PUX] - cx, dz = G[S.PUZ] - cz, l = hyp(dx, dz);
      if (l > R) {
        const nx = dx / l, nz = dz / l, vn = G[S.PVX] * nx + G[S.PVZ] * nz;
        G[S.PUX] = cx + nx * R; G[S.PUZ] = cz + nz * R;
        if (vn > 0) { G[S.PVX] -= 1.6 * vn * nx; G[S.PVZ] -= 1.6 * vn * nz; G[S.PVX] *= 0.82; G[S.PVZ] *= 0.82; if (vn > 6) this.sfx('puck'); }
      }
      // round the back of the goals, not through them
      const ax = Math.abs(G[S.PUX]);
      if (ax > d.goalX - 0.1 && ax < d.goalX + d.goalD + 0.15 && Math.abs(G[S.PUZ]) < d.goalW / 2 + 0.1 && G[S.PUY] < d.goalH) {
        const sx = Math.sign(G[S.PUX]);
        if (ax < d.goalX + 0.2) { G[S.PUX] = sx * (d.goalX - 0.1); G[S.PVX] = -Math.abs(G[S.PVX]) * 0.5 * sx; }
        else { G[S.PUZ] = Math.sign(G[S.PUZ] || 1) * (d.goalW / 2 + 0.1); G[S.PVZ] = -G[S.PVZ] * 0.5; }
      }
    }
  }

  // ---- events ----
  private script(dt: number) {
    const { G } = this;
    if (G[S.DONE]) { this.afterFinal(); return; }
    if (!G[S.BUSY]) {
      if (G[S.EV] < this.events.length) this.begin(this.events[G[S.EV]]);
      else { this.idle(dt); return; }
    }
    G[S.PT] += dt; G[S.ET] += dt;
    // a safety net: no event holds the stage for ever
    if (G[S.ET] > 26 && !this.replaying) { this.shown(); if (G[KIND] === K_FINAL) { G[S.BUSY] = 0; G[S.EV] += 1; G[S.DONE] = 1; this.hooks.done(); } else { G[S.FACEOFF] = 0; this.end(); } return; }
    const k = G[KIND];
    if (G[S.PH] < 0) { this.faceoff(); return; }
    if (k === K_ATTACK) this.attack();
    else if (k === K_HIT) this.hit();
    else if (k === K_PENALTY) this.penalty();
    else if (k === K_KILL) this.kill();
    else if (k === K_PULL) this.pull();
    else if (k === K_PERIOD) this.periodEnd();
    else if (k === K_OT) this.overtime();
    else if (k === K_SHOOTOUT) this.shootout();
    else if (k === K_FINAL) this.final();
    else { this.shown(); this.flow(); if (G[S.ET] > 0.4) this.end(); }
  }
  private phase(p: number) { this.G[S.PH] = p; this.G[S.PT] = 0; }

  private begin(e: Ev) {
    const { G, P } = this, t = this.sideOf(e.side);
    G[S.BUSY] = 1; G[S.ET] = 0; G[S.SHOWN] = 0; G[S.TAG] = -1; G[S.R0] = 0; G[S.R1] = 0; G[S.R5] = 0; G[S.R6] = 0; G[S.R7] = 0; G[S.R8] = 0;
    G[S.CAM] = G[S.ATBENCH] ? S.C_WIDE : S.C_FOLLOW; G[S.BLOCKER] = -1;
    this.tagName = ''; this.hasSnap = false;
    let play = true;
    switch (e.kind) {
      case 'goal': case 'save': case 'shot':
        G[KIND] = K_ATTACK; G[S.ATT] = t; G[S.R0] = e.kind === 'goal' ? O_GOAL : e.kind === 'save' ? O_SAVE : O_WIDE; G[S.R5] = e.breakaway ? 1 : 0;
        break;
      case 'block': G[KIND] = K_ATTACK; G[S.ATT] = 1 - t; G[S.R0] = O_BLOCK; break;
      case 'hit': G[KIND] = K_HIT; G[S.ATT] = 1 - t; break;
      case 'penalty': G[KIND] = K_PENALTY; G[S.ATT] = 1 - t; break;
      case 'kill': G[KIND] = K_KILL; G[S.ATT] = t; break;
      case 'pulled': G[KIND] = K_PULL; G[S.ATT] = t; break;
      case 'period': G[KIND] = K_PERIOD; play = false; break;
      case 'ot': G[KIND] = K_OT; play = false; break;
      case 'shootout': G[KIND] = K_SHOOTOUT; G[S.ATT] = t; G[S.R0] = e.scored ? O_GOAL : O_SAVE; play = false; break;
      case 'final': G[KIND] = K_FINAL; play = false; break;
      default: G[KIND] = 0; play = false;
    }
    // the safety count of a penalty that never saw its 'kill' (the screen may leave a routine event out)
    for (let s = 0; s < 2; s++) if (G[S.BOXN0 + s] > 0 && ++G[S.BOXN0 + s] > 14) this.release(s);
    if (play) {
      // everybody who is not serving a penalty, not changing and not kept on the bench comes out
      for (let i = 0; i < N; i++) {
        if (i === REF) continue;
        const o = i * STRIDE;
        if (!this.boxed(i) && !P[o + S.SITS] && !P[o + S.CHG]) P[o + S.WANTOFF] = 0;
        if (P[o + S.ACT] === S.A_SAD || P[o + S.ACT] === S.A_CELEB) P[o + S.ACT] = S.A_NONE;
      }
      if (G[KIND] === K_ATTACK) {
        const who = e.kind === 'goal' ? e.scorer : e.shooter;
        const sh = this.slotFor(who, G[S.ATT], [0, 1, 2, 0, 1, 2, 1, 3, 4, 2]);
        G[S.SHOOTER] = sh; this.tagName = who || ''; this.tagTeam = G[S.ATT];
        if (G[S.R0] === O_BLOCK) { const bl = this.slotFor(e.player, 1 - G[S.ATT], [3, 4, 3, 4, 1, 0, 2]); G[S.BLOCKER] = bl; }
        // an empty net: nobody in it (the engine's flag, and our own record of the pulled goalie)
        if (e.en && !G[S.PULL0 + (1 - G[S.ATT])]) { G[S.PULL0 + (1 - G[S.ATT])] = 1; this.seat(); }
        if (e.six && !G[S.PULL0 + G[S.ATT]]) { G[S.PULL0 + G[S.ATT]] = 1; this.seat(); }
      }
    }
    this.phase(play && G[S.FACEOFF] ? -3 : 0);
  }

  private end() {
    const { G, P } = this;
    G[S.BUSY] = 0; G[S.EV] += 1; G[S.TAG] = -1; this.phase(0);
    if (G[S.CAM] === S.C_CLOSE || G[S.CAM] === S.C_GOAL) G[S.CAM] = S.C_FOLLOW;
    for (let i = 0; i < N; i++) { P[i * STRIDE + S.SLOW] = 0; if (P[i * STRIDE + S.ACT] === S.A_BLOCK) P[i * STRIDE + S.ACT] = S.A_NONE; }
  }
  private release(t: number) {
    const { G, P } = this, i = G[S.BOXP0 + t];
    if (i >= 0) { const o = i * STRIDE; P[o + S.WANTOFF] = G[S.ATBENCH] ? 1 : 0; P[o + S.ACT] = S.A_NONE; P[o + S.FACE] = 0; if (G[S.ATBENCH]) this.benchSpot(i); }
    G[S.BOXP0 + t] = -1; G[S.BOXN0 + t] = 0;
  }
  /** Calls the next face-off; at a goal or a penalty the forwards change. */
  private callFaceoff(x: number, z: number, stop: number) {
    const { G, P } = this;
    G[S.FACEOFF] = 1; G[S.FOX] = x; G[S.FOZ] = z; G[S.STOP] = stop;
    if ((stop === 1 || stop === 3) && !G[S.OT] && !G[S.ATBENCH]) {
      for (let t = 0; t < 2; t++) {
        G[S.LINE0 + t] += 1;
        for (let r = 0; r < 3; r++) { const i = t * 6 + r; if (this.active(i)) { P[i * STRIDE + S.CHG] = 1; this.toBench(i, 7.2); } }
      }
    }
  }

  /** Waiting for more events: the side with the puck keeps it, moving it about. */
  private idle(dt: number) {
    const { G, d } = this;
    G[S.PT] += dt;
    if (G[S.ATBENCH]) { G[S.FOCUSX] = 0; G[S.FOCUSZ] = -d.b * 0.3; return; }
    if (G[S.FACEOFF]) { this.lineup(); G[S.FOCUSX] = G[S.FOX]; G[S.FOCUSZ] = G[S.FOZ]; return; }
    this.flow();
  }
  /** Play that goes on under an event that is not about the puck (the end of a penalty, a goalie off): the carrier
   *  moves it round his half and passes now and then; a loose puck is picked up. */
  private flow() {
    const { G, P, d } = this;
    const c = G[S.CARRIER];
    const t = c >= 0 ? S.team(c) : G[S.PMODE] === S.P_PASS && G[S.PASSTO] >= 0 ? S.team(G[S.PASSTO]) : G[S.ATT];
    if (c < 0 && G[S.PMODE] !== S.P_PASS) { this.possess(t, -1); return; }
    this.shape(t);
    if (c >= 0) {
      const dr = this.dir(t), T = G[S.TIME];
      this.lock(c, dr * (-6 + Math.sin(T * 0.45) * 7), Math.sin(T * 0.36 + 1) * d.b * 0.55, 5.5);
      if (G[S.R8] > 2.4) { const to = this.nearest(t, P[c * STRIDE + S.X] - dr * 4, -P[c * STRIDE + S.Z], c); if (to >= 0) this.pass(to, 14); G[S.R8] = 0; }
      G[S.R8] += STEP;
    }
    G[S.FOCUSX] = G[S.PUX]; G[S.FOCUSZ] = G[S.PUZ];
  }

  // ---- the face-off ----
  private lineup() {
    const { P, G, d } = this, fx = G[S.FOX], fz = G[S.FOZ];
    for (let t = 0; t < 2; t++) {
      const dr = this.dir(t);
      for (let k = 0; k < 6; k++) {
        const i = SKATERS[t][k], o = i * STRIDE, r = S.role(i);
        if (this.boxed(i) || P[o + S.SITS] || P[o + S.CHG]) continue;
        P[o + S.WANTOFF] = 0;
        const q = r === 7 ? 5 : r;
        let x = fx + FO_SPOTS[q * 2] * dr, z = fz + FO_SPOTS[q * 2 + 1] * dr;
        z = clamp(z, -d.b + 1.4, d.b - 1.4); x = clamp(x, -d.a + 2.2, d.a - 2.2);
        // with a man short a forward takes the place of the missing defenceman
        if (r < 3 && r !== 1) { const dm = t * 6 + (r === 0 ? 3 : 4); if (!this.active(dm) && (this.boxed(dm) || P[dm * STRIDE + S.SITS])) { x = fx + FO_SPOTS[(r === 0 ? 3 : 4) * 2] * dr; z = clamp(fz + FO_SPOTS[(r === 0 ? 3 : 4) * 2 + 1] * dr, -d.b + 1.4, d.b - 1.4); } }
        this.lock(i, x, z, 8.2);
        const near = this.dist(i, x, z) < 0.9;
        P[o + S.FACE] = near ? 1 : 0; P[o + S.FYAW] = Math.atan2(fx - P[o + S.X] + dr * 0.01, r === 1 ? fz - P[o + S.Z] : 0);
        if (r === 1 && near && P[o + S.ACT] !== S.A_FACEOFF) this.act(i, S.A_FACEOFF, 0);
        if (r === 1 && !near && P[o + S.ACT] === S.A_FACEOFF) P[o + S.ACT] = S.A_NONE;
      }
    }
    const o = REF * STRIDE;
    this.lock(REF, fx, fz - 1.25, 7);
    const there = this.dist(REF, fx, fz - 1.25) < 0.6;
    P[o + S.FACE] = there ? 1 : 0; P[o + S.FYAW] = 0;
    G[S.CARRIER] = -1; G[S.PMODE] = S.P_HELD;
    // the puck in the referee's hand
    G[S.PUX] = P[o + S.X] + Math.sin(P[o + S.YAW]) * 0.6 + Math.cos(P[o + S.YAW]) * 0.15; G[S.PUZ] = P[o + S.Z] + Math.cos(P[o + S.YAW]) * 0.6 - Math.sin(P[o + S.YAW]) * 0.15; G[S.PUY] = 1.02 * PS;
    if (there && P[o + S.ACT] !== S.A_REFDROP) this.act(REF, S.A_REFDROP, 0);
  }
  private faceoff() {
    const { P, G } = this, ph = G[S.PH], fx = G[S.FOX], fz = G[S.FOZ];
    G[S.FOCUSX] = fx; G[S.FOCUSZ] = fz;
    if (ph === -3) {
      this.lineup();
      let changing = false;
      for (let i = 0; i < 15; i++) if (P[i * STRIDE + S.CHG]) changing = true;
      const c0 = this.centre(0), c1 = this.centre(1);
      const goalsIn = (P[5 * STRIDE + S.SITS] || this.dist(5, -this.dir(0) * this.d.goalX, 0) < 7) && (P[11 * STRIDE + S.SITS] || this.dist(11, -this.dir(1) * this.d.goalX, 0) < 7);
      const ready = !changing && P[c0 * STRIDE + S.ACT] === S.A_FACEOFF && P[c1 * STRIDE + S.ACT] === S.A_FACEOFF && P[REF * STRIDE + S.ACT] === S.A_REFDROP && goalsIn;
      if (G[S.CAM] === S.C_WIDE && G[S.PT] > 2.4) G[S.CAM] = S.C_FOLLOW;
      if ((ready && G[S.PT] > 0.5) || G[S.PT] > 9) { this.phase(-2); G[S.CAM] = S.C_CLOSE; }
    } else if (ph === -2) {
      this.lineup();
      if (G[S.PT] > 0.45) { G[S.PMODE] = S.P_DEAD; this.phase(-1); }
    } else {
      // the drop
      G[S.PUX] += (fx - G[S.PUX]) * 0.3; G[S.PUZ] += (fz - G[S.PUZ]) * 0.3; G[S.PUY] = Math.max(0.035, G[S.PUY] - 4.2 * STEP);
      if (G[S.PT] > 0.34) {
        const t = G[S.ATT], c = this.centre(t), other = this.centre(1 - t);
        this.sfx('puck');
        this.act(c, S.A_PASS, 0.35); this.act(other, S.A_PASS, 0.35); P[REF * STRIDE + S.ACT] = S.A_NONE;
        G[S.CARRIER] = c; G[S.PMODE] = S.P_CARRIED; G[S.PUX] = fx; G[S.PUZ] = fz;
        // the centre draws it back to his defence
        const back = this.active(t * 6 + 3) ? t * 6 + 3 : this.active(t * 6 + 4) ? t * 6 + 4 : this.nearest(t, fx - this.dir(t) * 6, fz, c);
        if (G[KIND] !== K_ATTACK || back !== G[S.SHOOTER]) this.pass(back, 12);
        G[S.FACEOFF] = 0; G[S.ATBENCH] = 0; G[S.STOP] = 0; this.phase(0); G[S.CAM] = S.C_FOLLOW;
        for (let i = 0; i < N; i++) P[i * STRIDE + S.FACE] = 0;
      }
    }
  }
  /** The skater who takes the face-off: the centre, or whoever is there when he is not. */
  private centre(t: number) { const c = t * 6 + 1; return this.active(c) || this.P[c * STRIDE + S.CHG] ? c : this.nearest(t, this.G[S.FOX], this.G[S.FOZ]); }

  // ---- getting the puck ----
  /** The side that has to have the puck gets it: it races for a loose one, pokes it off a carrier, or cuts out his
   *  pass. True once it has it. */
  private possess(t: number, not: number) {
    const { G, P } = this, c = G[S.CARRIER];
    G[S.FOCUSX] = G[S.PUX] + G[S.PVX] * 0.25; G[S.FOCUSZ] = G[S.PUZ] + G[S.PVZ] * 0.25;
    if (c >= 0 && S.team(c) === t) { this.shape(t); return true; }
    if (G[S.PMODE] === S.P_PASS && G[S.PASSTO] >= 0) {
      if (S.team(G[S.PASSTO]) === t) { this.shape(t); return false; }
      // a pass of the other side: the nearest of ours steps into it
      const h = this.nearest(t, G[S.PUX] + G[S.PVX] * 0.4, G[S.PUZ] + G[S.PVZ] * 0.4, not);
      if (h >= 0) {
        this.lock(h, G[S.PUX] + G[S.PVX] * 0.35, G[S.PUZ] + G[S.PVZ] * 0.35, 9);
        if (hyp(this.bladeX(h) - G[S.PUX], this.bladeZ(h) - G[S.PUZ]) < 1.1) { this.give(h); this.act(h, S.A_POKE, 0.3); this.sfx('puck'); }
      }
      this.shape(1 - t);
      return false;
    }
    if (c >= 0) {
      // the other side has it: ours goes at the carrier
      const h = this.nearest(t, P[c * STRIDE + S.X], P[c * STRIDE + S.Z], not);
      this.shape(1 - t);
      if (h >= 0) {
        this.lock(h, P[c * STRIDE + S.X] + P[c * STRIDE + S.VX] * 0.3, P[c * STRIDE + S.Z] + P[c * STRIDE + S.VZ] * 0.3, 9.2);
        if (this.dist(h, G[S.PUX], G[S.PUZ]) < 1.3 && G[S.PT] > 0.25) { this.act(h, S.A_POKE, 0.35); this.give(h); this.sfx('puck'); }
        else if (G[S.PT] > 1.5) {
          // his pass is cut out
          const to = this.nearest(t, P[c * STRIDE + S.X] + this.dir(S.team(c)) * 5, P[c * STRIDE + S.Z] * 0.5, not);
          this.pass(to >= 0 ? to : h, 14);
        }
      }
      return false;
    }
    // a loose puck: the nearest of each side races for it, ours gets there
    const a = this.nearest(t, G[S.PUX], G[S.PUZ], not), b = this.nearest(1 - t, G[S.PUX], G[S.PUZ]);
    this.shape(t);
    if (G[S.PMODE] === S.P_HELD || G[S.PMODE] === S.P_DEAD && G[S.PUY] > 0.1) { G[S.PMODE] = S.P_FREE; G[S.PUY] = Math.max(0.035, G[S.PUY]); }
    if (b >= 0) this.lock(b, G[S.PUX] + G[S.PVX] * 0.3, G[S.PUZ] + G[S.PVZ] * 0.3, 7.4);
    if (a >= 0) {
      this.lock(a, G[S.PUX] + G[S.PVX] * 0.35, G[S.PUZ] + G[S.PVZ] * 0.35, 9.2);
      if (hyp(this.bladeX(a) - G[S.PUX], this.bladeZ(a) - G[S.PUZ]) < 0.9 || this.dist(a, G[S.PUX], G[S.PUZ]) < 1.1) this.give(a);
      else if (G[S.PT] > 2.8) { G[S.CARRIER] = -1; this.pass(a, 12); }
    }
    return false;
  }

  // ---- an attack: the puck won, the way up the ice, the play in the zone, the shot and what comes of it ----
  private attack() {
    const { P, G, d } = this, ph = G[S.PH], t = G[S.ATT], dr = this.dir(t), sh = G[S.SHOOTER];
    if (ph === 0) {
      if (this.possess(t, sh)) {
        G[S.R1] = this.rnd() < 0.55 ? 1 : 0;
        const pp = this.count(t) > this.count(1 - t);
        G[S.R6] = G[S.R5] ? 0 : pp ? 1 + (this.rnd() < 0.5 ? 1 : 0) : this.rnd() < 0.35 ? 1 : 0;   // passes round the zone before the shot
        this.phase(1);
      }
    } else if (ph === 1) {
      const c = G[S.CARRIER];
      this.shape(t);
      G[S.FOCUSX] = G[S.PUX] + G[S.PVX] * 0.3; G[S.FOCUSZ] = G[S.PUZ] * 0.8;
      if (c >= 0) {
        const o = c * STRIDE, cu = P[o + S.X] * dr, cv = P[o + S.Z] * dr, r = S.role(c);
        // up the ice in his lane, curving out wide when he is a wing
        const lane = r === 0 ? -0.55 : r === 2 ? 0.55 : clamp(cv / d.b, -0.4, 0.4);
        this.lock(c, dr * Math.min(cu + 9, d.blueX + 6), dr * (cv + (lane * d.b - cv) * 0.6), 8.6);
        if (G[S.R5] && c !== sh && cu > -d.blueX - 3 && G[S.PT] > 0.4) this.pass(sh, 20);                // the stretch pass that springs a breakaway
        else if (r >= 3 && c !== sh && cu < d.blueX - 2 && G[S.PT] > 0.45) { const f = this.fwdMate(t, c, sh); if (f >= 0) this.pass(f, 17); }
        else if (G[S.R1] > 0 && cu > -2 && G[S.PT] > 0.6 && c !== sh) { const f = this.fwdMate(t, c, sh); if (f >= 0) { this.pass(f, 16); G[S.R1] = 0; } }
        if (G[S.PMODE] === S.P_CARRIED && (cu >= d.blueX + 1 || G[S.PT] > 4.2)) this.setUp();
      } else if (G[S.PMODE] !== S.P_PASS) { if (!this.possess(t, sh) && G[S.PT] > 5.5) { this.give(sh); this.setUp(); } }
      else if (G[S.PT] > 5.5) { this.give(sh); this.setUp(); }
    } else if (ph === 2) {
      this.zonePlay();
    } else this.shotPhases(2.9, true);
  }
  /** The forward furthest up the ice who is not the carrier (and not the man the shot is kept for). */
  private fwdMate(t: number, c: number, sh: number) {
    const dr = this.dir(t); let best = -1, bu = -1e9;
    for (let k = 0; k < 6; k++) { const i = SKATERS[t][k], r = S.role(i); if (r === 3 || r === 4 || i === c || i === sh || !this.active(i)) continue; const u = this.P[i * STRIDE + S.X] * dr; if (u > bu) { bu = u; best = i; } }
    return best;
  }
  /** Where the shot will come from: the point for a defenceman (a slap shot), the slot or the top of the circles for a
   *  forward (a wrist shot), a flank on the power play (a one-timer), in close on a breakaway. */
  private setUp() {
    const { G, d } = this, t = G[S.ATT], dr = this.dir(t), sh = G[S.SHOOTER], r = S.role(sh);
    const pp = this.count(t) > this.count(1 - t), empty = G[S.PULL0 + (1 - t)] > 0;
    let su: number, sv: number, slap = 0;
    if (r === 3 || r === 4) { su = d.blueX + 1.7; sv = (r === 3 ? -1 : 1) * d.b * (0.12 + this.rnd() * 0.3); slap = 1; }
    else if (pp && (r === 0 || r === 4 || r === 2)) { su = d.goalX - 8.2; sv = (r === 0 ? -1 : 1) * d.b * 0.5; }
    else { su = d.goalX - (5.5 + this.rnd() * 3.5); sv = (r === 0 ? -1 : r === 2 ? 1 : this.rnd() < 0.5 ? -1 : 1) * d.b * (0.04 + this.rnd() * 0.28); }
    if (G[S.R5]) { su = d.goalX - 5; sv = (this.rnd() - 0.5) * 2.4; slap = 0; G[S.R6] = 0; }
    if (empty && G[S.R0] !== O_BLOCK) { su = d.blueX * (this.rnd() * 1.4 - 0.6); sv = (this.rnd() - 0.5) * d.b; slap = 0; G[S.R6] = 0; }
    G[S.R2] = su * dr; G[S.R3] = sv * dr; G[S.R7] = slap; G[S.R8] = 0;
    // a one-timer when the shot comes straight off a pass (not for the man who has it already)
    G[S.SY] = G[S.CARRIER] !== sh && !G[S.R5] && this.rnd() < 0.45 ? 1 : 0;
    this.phase(2);
  }
  private zonePlay() {
    const { P, G, d } = this, t = G[S.ATT], dr = this.dir(t), sh = G[S.SHOOTER], c = G[S.CARRIER], sx = G[S.R2], sz = G[S.R3];
    this.shape(t);
    G[S.FOCUSX] = G[S.PUX] * 0.7 + dr * d.goalX * 0.3; G[S.FOCUSZ] = G[S.PUZ] * 0.6;
    // closer when the play is near the net; the wider broadcast shot while it is out at the points
    if (G[S.PT] > 0.6) G[S.CAM] = Math.abs(G[S.PUX] - dr * d.goalX) < 12 && Math.abs(P[sh * STRIDE + S.X] - dr * d.goalX) < 13 ? S.C_CLOSE : S.C_FOLLOW;
    if (c !== sh || G[S.PMODE] === S.P_PASS) this.lock(sh, sx, sz, 8.8);
    if (G[S.R5]) for (let k = 0; k < 6; k++) P[SKATERS[1 - t][k] * STRIDE + S.SLOW] = 6.2;   // the defenders cannot catch him
    // the blocker steps into the lane once the shooter has it
    const bl = G[S.BLOCKER];
    if (bl >= 0) this.laneBlock(bl, sh);
    if (G[S.PMODE] === S.P_PASS) {
      // a one-timer: the wind-up starts while the pass is on its way
      if (G[S.PASSTO] === sh && G[S.SY] && P[sh * STRIDE + S.ACT] !== S.A_SHOOT && P[sh * STRIDE + S.ACT] !== S.A_SLAP) {
        const eta = hyp(this.bladeX(sh) - G[S.PUX], this.bladeZ(sh) - G[S.PUZ]) / G[S.PASSV];
        if (eta < 0.3) { this.aimAt(sh); this.act(sh, G[S.R7] ? S.A_SLAP : S.A_SHOOT, G[S.R7] ? 0.62 : 0.5); P[sh * STRIDE + S.ACTT] = (G[S.R7] ? 0.62 : 0.5) * 0.56 - eta; }
      }
      if (G[S.PT] > 3.5) { this.give(G[S.PASSTO]); }
      return;
    }
    if (c < 0) { if (this.possess(t, -1)) G[S.PT] = 0; else if (G[S.PT] > 3) { this.give(sh); } return; }
    if (S.team(c) !== t) { this.possess(t, -1); return; }
    if (c !== sh) {
      const o = c * STRIDE;
      // the carrier works along the wall, low in the zone
      this.lock(c, dr * clamp(P[o + S.X] * dr + 1.5, d.blueX + 1, d.goalX - 3.5), dr * clamp(P[o + S.Z] * dr * 1.08, -d.b * 0.75, d.b * 0.75), 6.5);
      G[S.R8] += STEP;
      if (G[S.R8] > 0.65 && G[S.R6] > 0) {
        // a pass round the zone first
        let to = -1, bu = -1e9;
        for (let k = 0; k < 6; k++) { const i = SKATERS[t][k]; if (i === c || i === sh || !this.active(i)) continue; const s = -Math.abs(P[i * STRIDE + S.Z] - P[o + S.Z]) * 0.3 + this.rnd() * 6; if (s > bu) { bu = s; to = i; } }
        if (to >= 0) this.pass(to, 15);
        G[S.R6] -= 1; G[S.R8] = 0;
      } else if (G[S.R8] > 0.7 && G[S.R6] <= 0 && (this.dist(sh, sx, sz) < 4 || G[S.PT] > 2.6)) this.pass(sh, 19);
      if (G[S.PT] > 6) { this.give(sh); }
      return;
    }
    // the shooter has it: a one-timer goes at once, a wrist shot after a stride or two
    if (P[sh * STRIDE + S.ACT] === S.A_SHOOT || P[sh * STRIDE + S.ACT] === S.A_SLAP) { this.shoot(true); return; }
    this.lock(sh, sx, sz, 8.2);
    G[S.R8] += STEP;
    if (this.dist(sh, sx, sz) < 1.6 || G[S.R8] > 1.6) this.shoot(false);
  }
  /** A defender into the shooting lane: a few metres in front of the shooter on his line to the net. */
  private laneBlock(bl: number, sh: number) {
    const { P, G, d } = this, t = G[S.ATT], gx = this.dir(t) * d.goalX, o = sh * STRIDE;
    const dx = gx - P[o + S.X], dz = -P[o + S.Z], l = hyp(dx, dz) || 1, k = Math.min(3.2, l * 0.4);
    this.lock(bl, P[o + S.X] + (dx / l) * k, P[o + S.Z] + (dz / l) * k, 9);
    P[bl * STRIDE + S.FACE] = 1; P[bl * STRIDE + S.FYAW] = Math.atan2(-dx, -dz);
  }
  private aimAt(sh: number) { const { P, G, d } = this, o = sh * STRIDE, gx = this.dir(G[S.ATT]) * d.goalX; P[o + S.FACE] = 1; P[o + S.FYAW] = Math.atan2(gx - P[o + S.X], -P[o + S.Z]) + S.stickSide(sh) * 0.5; }
  /** The wind-up; a snapshot is kept for the replay of a goal. */
  private shoot(oneTimer: boolean) {
    const { P, G } = this, sh = G[S.SHOOTER], o = sh * STRIDE;
    G[S.TAG] = sh; G[S.CAM] = Math.abs(P[o + S.X] - this.dir(G[S.ATT]) * this.d.goalX) < 13 ? S.C_CLOSE : S.C_FOLLOW;
    if (G[S.R0] === O_GOAL && G[KIND] === K_ATTACK && this.allowReplay && !this.replaying) { this.snapP.set(P); this.snapG.set(G); this.hasSnap = true; }
    this.aimAt(sh);
    P[o + S.SLOW] = 3;
    this.target(sh, P[o + S.X] + P[o + S.VX] * 0.4, P[o + S.Z] + P[o + S.VZ] * 0.4, 3);
    if (!oneTimer) { const slap = G[S.R7] > 0; this.act(sh, slap ? S.A_SLAP : S.A_SHOOT, slap ? 0.82 : 0.5); }
    this.phase(3);
  }
  /** Phases 3–6, shared by an attack and a shootout attempt. */
  private shotPhases(celebrate: number, faceoffAfter: boolean) {
    const { P, G, d } = this, ph = G[S.PH], t = G[S.ATT], dr = this.dir(t), sh = G[S.SHOOTER], gi = (1 - t) * 6 + 5, go = gi * STRIDE, end = dr > 0 ? 1 : 0, out = G[S.R0];
    const gx = dr * d.goalX, empty = P[go + S.SITS] > 0 || P[go + S.OFF] > 0;
    const so = sh * STRIDE;
    if (ph === 3) {
      if (G[KIND] === K_ATTACK) this.shape(t);
      this.lock(sh, P[so + S.TX], P[so + S.TZ], 3);
      if (G[S.BLOCKER] >= 0) this.laneBlock(G[S.BLOCKER], sh);
      G[S.FOCUSX] = G[S.PUX] * 0.5 + gx * 0.5; G[S.FOCUSZ] = G[S.PUZ] * 0.5;
      const a = P[so + S.ACT], dur = P[so + S.ACTD] || 0.5;
      if (a !== S.A_SHOOT && a !== S.A_SLAP) this.act(sh, S.A_SHOOT, 0.5);
      if (P[so + S.ACTT] >= dur * 0.56) this.letGo();
    } else if (ph === 4) {
      // the puck in flight: a line with a little drop, at the speed of the shot
      G[S.PUX] += G[S.PVX] * STEP; G[S.PUY] += G[S.PVY] * STEP; G[S.PUZ] += G[S.PVZ] * STEP; G[S.PVY] -= 9.8 * STEP;
      G[S.FOCUSX] = out === O_BLOCK ? G[S.PUX] : gx * 0.8 + G[S.PUX] * 0.2; G[S.FOCUSZ] = G[S.PUZ] * 0.5;
      if (G[S.BLOCKER] >= 0) this.lock(G[S.BLOCKER], P[G[S.BLOCKER] * STRIDE + S.X], P[G[S.BLOCKER] * STRIDE + S.Z], 0);
      if (G[S.PT] >= G[S.R2]) this.arrive();
    } else if (ph === 5) {
      if (G[KIND] === K_ATTACK) this.shape(out === O_WIDE || out === O_BLOCK || G[S.R1] === SV_REBOUND || G[S.R1] === SV_BLOCKER ? t : 1 - t);
      G[S.FOCUSX] = G[S.PUX]; G[S.FOCUSZ] = G[S.PUZ];
      const frozen = out === O_SAVE && (G[S.R1] === SV_GLOVE || G[S.R1] === SV_COVER);
      if (out === O_SAVE && G[S.R1] === SV_GLOVE) { const y = P[go + S.YAW], s = S.stickSide(gi); G[S.PUX] = P[go + S.X] + Math.cos(y) * 0.55 * s * PS; G[S.PUZ] = P[go + S.Z] - Math.sin(y) * 0.55 * s * PS; G[S.PUY] = Math.max(0.6, G[S.PUY] - STEP * 1.2); }
      if (frozen && G[S.PT] > 0.75 && !G[S.R8]) {
        // the whistle: a face-off in his zone, on the side of the shot
        G[S.R8] = 1; this.sfx('whistle');
        if (G[KIND] === K_ATTACK) this.callFaceoff(gx - dr * (d.goalX - d.dotX), Math.sign(G[S.SZ] || 1) * d.dotZ, 2);
      }
      if (G[S.PT] > (frozen ? 1.25 : 0.9)) {
        if (frozen && G[KIND] === K_ATTACK) { G[S.PMODE] = S.P_HELD; G[S.PUY] = 0.035; G[S.PUX] = P[go + S.X] - dr * 0.7; G[S.PUZ] = P[go + S.Z]; }
        this.end();
      }
    } else {
      // the celebration, then the replay of the goal from the shot, then back for the face-off
      this.lock(sh, G[S.R2], G[S.R3], 6.8);
      G[S.FOCUSX] = P[so + S.X] * 0.7 + gx * 0.3; G[S.FOCUSZ] = P[so + S.Z];
      if (G[KIND] === K_ATTACK) for (let k = 0; k < 6; k++) {
        const a = SKATERS[t][k], b = SKATERS[1 - t][k], r = k;
        if (a !== sh && this.active(a)) this.lock(a, P[so + S.X] - dr * 0.8 + (r - 2) * 0.45, P[so + S.Z] + (r % 2 ? 1.0 : -1.0), 8.6);
        if (this.active(b)) this.lock(b, -dr * 2 + (r - 2) * 1.6, -d.b * 0.2 + r, 3);
      }
      if (this.replaying) {
        if (G[S.PT] > 0.75) { this.replaying = false; G[S.CAM] = S.C_FOLLOW; this.goalOver(faceoffAfter); }
      } else if (G[S.PT] > celebrate) {
        if (this.hasSnap && this.allowReplay) {
          this.P.set(this.snapP); this.G.set(this.snapG); this.hasSnap = false; this.replaying = true; this.G[S.CAM] = S.C_REPLAY; this.G[S.SHOWN] = 1;
        } else this.goalOver(faceoffAfter);
      }
    }
  }
  /** The release: where the puck goes and what the goalie (or the blocker) does about it. */
  private letGo() {
    const { P, G, d } = this, t = G[S.ATT], dr = this.dir(t), gi = (1 - t) * 6 + 5, go = gi * STRIDE, out = G[S.R0], sh = G[S.SHOOTER];
    const gx = dr * d.goalX, gz = P[go + S.Z], empty = P[go + S.SITS] > 0 || P[go + S.OFF] > 0, slap = P[sh * STRIDE + S.ACT] === S.A_SLAP;
    let tx: number, ty: number, tz: number, speed = slap ? 33 : 26;
    G[S.R1] = -1;
    if (out === O_BLOCK && G[S.BLOCKER] >= 0) {
      const b = G[S.BLOCKER], bo = b * STRIDE;
      tx = P[bo + S.X]; tz = P[bo + S.Z]; ty = 0.25; this.act(b, S.A_BLOCK, 1.6);
    } else if (empty) {
      // an empty net: in it, or just wide of it
      tx = gx + dr * 0.6; tz = out === O_GOAL ? (this.rnd() - 0.5) * d.goalW * 0.6 : Math.sign(this.rnd() - 0.5) * (d.goalW / 2 + 0.5 + this.rnd()); ty = 0.04; speed = 20;
      if (out !== O_GOAL) { tx = gx + dr * 0.2; }
    } else if (out === O_SAVE) {
      const r = this.rnd(), s = S.stickSide(gi), y = P[go + S.YAW];
      if (r < 0.3) {         // the glove
        G[S.R1] = SV_GLOVE; tx = P[go + S.X] + Math.cos(y) * 0.62 * s * PS; tz = gz - Math.sin(y) * 0.62 * s * PS; ty = (0.95 + this.rnd() * 0.3) * PS;
        this.act(gi, S.A_GLOVE, 1.6); P[go + S.AIMX] = tx; P[go + S.AIMY] = ty; P[go + S.AIMZ] = tz;
      } else if (r < 0.55) { // the blocker
        G[S.R1] = SV_BLOCKER; tx = P[go + S.X] - Math.cos(y) * 0.6 * s * PS; tz = gz + Math.sin(y) * 0.6 * s * PS; ty = (0.75 + this.rnd() * 0.3) * PS;
        this.act(gi, S.A_BLOCKER, 1.0); P[go + S.AIMX] = tx; P[go + S.AIMY] = ty; P[go + S.AIMZ] = tz;
      } else {               // the pads: a rebound, or he smothers it
        G[S.R1] = this.rnd() < 0.65 ? SV_REBOUND : SV_COVER;
        tx = P[go + S.X] - dr * 0.25; tz = gz + (this.rnd() - 0.5) * 0.9; ty = 0.12 + this.rnd() * 0.2; this.act(gi, S.A_BUTTERFLY, G[S.R1] === SV_COVER ? 1.9 : 1.2);
      }
    } else if (out === O_WIDE) {
      const side = this.rnd() < 0.5 ? -1 : 1, over = this.rnd() < 0.25;
      tx = gx + dr * 0.2; tz = over ? (this.rnd() - 0.5) * d.goalW : side * (d.goalW / 2 + 0.45 + this.rnd() * 1.2); ty = over ? d.goalH + 0.25 + this.rnd() * 0.4 : 0.15 + this.rnd() * 0.9;
      this.act(gi, this.rnd() < 0.5 ? S.A_BUTTERFLY : S.A_BLOCKER, 0.9); P[go + S.AIMX] = tx; P[go + S.AIMY] = Math.min(ty, 1.2); P[go + S.AIMZ] = tz;
    } else {
      // a goal: the far side of the goalie, high or along the ice; he goes down, a beat late
      const side = gz > 0.05 ? -1 : gz < -0.05 ? 1 : this.rnd() < 0.5 ? -1 : 1, high = this.rnd() < 0.5;
      tx = gx + dr * 0.8; tz = side * (d.goalW / 2 - 0.3); ty = high ? d.goalH * (0.62 + this.rnd() * 0.25) : 0.08 + this.rnd() * 0.15;
      if (high) { this.act(gi, S.A_GLOVE, 1.6); P[go + S.AIMX] = tx - dr * 0.9; P[go + S.AIMY] = ty * 0.8; P[go + S.AIMZ] = tz * 0.4; } else this.act(gi, S.A_BUTTERFLY, 1.6);
      P[go + S.HOLD] = 0.5;
    }
    const dx = tx - G[S.PUX], dz = tz - G[S.PUZ], dist = hyp(dx, dz), T = Math.max(0.1, dist / speed);
    G[S.SX] = tx; G[S.SY] = ty; G[S.SZ] = tz; G[S.R2] = T;
    G[S.CARRIER] = -1; G[S.PMODE] = S.P_DEAD; G[S.PVX] = dx / T; G[S.PVZ] = dz / T; G[S.PVY] = (ty - G[S.PUY]) / T + 0.5 * 9.8 * T;
    this.sfx('puck');
    this.phase(4);
  }
  /** The puck gets there. */
  private arrive() {
    const { P, G, d } = this, t = G[S.ATT], dr = this.dir(t), gi = (1 - t) * 6 + 5, go = gi * STRIDE, out = G[S.R0], sh = G[S.SHOOTER], end = dr > 0 ? 1 : 0;
    const gx = dr * d.goalX;
    G[S.PUX] = G[S.SX]; G[S.PUY] = G[S.SY]; G[S.PUZ] = G[S.SZ];
    const pvx = G[S.PVX], pvz = G[S.PVZ];
    if (out === O_BLOCK) {
      // off the body, out to the side
      const side = this.rnd() < 0.5 ? -1 : 1, l = hyp(pvx, pvz) || 1;
      G[S.PMODE] = S.P_FREE; G[S.PVX] = (-pvx / l) * 3 + (pvz / l) * side * 4.5; G[S.PVZ] = (-pvz / l) * 3 - (pvx / l) * side * 4.5; G[S.PVY] = 1.2; G[S.PUY] = 0.3;
      this.sfx('hit'); G[S.TAG] = G[S.BLOCKER]; this.tagName = this.events[G[S.EV]]?.player || ''; this.tagTeam = 1 - t;
      G[S.EXC0 + (1 - t)] = Math.max(G[S.EXC0 + (1 - t)], 0.25);
      this.shown(); this.phase(5);
    } else if (out === O_SAVE && G[S.R1] >= 0) {
      this.sfx('save'); G[S.EXC0 + (1 - t)] = Math.max(G[S.EXC0 + (1 - t)], 0.3);
      if (G[S.R1] === SV_GLOVE || G[S.R1] === SV_COVER) { G[S.PMODE] = S.P_DEAD; G[S.PVX] = G[S.PVY] = G[S.PVZ] = 0; if (G[S.R1] === SV_COVER) { G[S.PUY] = 0.035; G[S.PUX] = P[go + S.X] + dr * 0.35; } }
      else if (G[S.R1] === SV_BLOCKER) {
        // kicked away to the corner
        const s = Math.sign(G[S.PUZ] - P[go + S.Z] || 1);
        G[S.PMODE] = S.P_FREE; G[S.PVX] = -dr * 3.5; G[S.PVZ] = s * 9; G[S.PVY] = 2;
      } else {
        // a rebound off the pads, into the slot or to the side
        G[S.PMODE] = S.P_FREE; G[S.PUY] = 0.05; G[S.PVX] = -dr * (4 + this.rnd() * 3); G[S.PVZ] = (this.rnd() - 0.5) * 7; G[S.PVY] = 0;
      }
      this.shown(); this.phase(5);
    } else if (out !== O_GOAL) {
      // wide (or a save of an empty-net miss): on to the end boards and round the corner
      G[S.PMODE] = S.P_FREE; G[S.PVX] *= 0.75; G[S.PVZ] *= 0.75; G[S.PVY] = Math.min(G[S.PVY], 0);
      if (G[S.R1] === -1 && out === O_SAVE) this.sfx('save');
      this.shown(); this.phase(5);
    } else {
      G[S.PMODE] = S.P_DEAD; G[S.PVX] = G[S.PVY] = G[S.PVZ] = 0;
      G[S.NETV0 + end] = 9; G[S.LAMP0 + end] = 5;
      if (G[KIND] === K_ATTACK) {
        G[S.SCORE0 + t] += 1;
        const e = this.events[G[S.EV]], sc = e && e.score;
        if (sc && sc.length === 2) { const h = this.meAway ? sc[1] : sc[0], a = this.meAway ? sc[0] : sc[1]; G[S.SCORE0] = h; G[S.SCORE1] = a; }
        if (!this.replaying) this.hooks.score(G[S.SCORE0], G[S.SCORE1], G[S.PERIOD]);
      }
      if (!this.replaying) { this.hooks.sfx('horn'); this.hooks.sfx('crowd'); G[S.CAM] = S.C_GOAL; }
      G[S.EXC0 + t] = 1;
      this.shown();
      // the scorer wheels away to the near boards, his line after him; the others hang their heads
      for (let k = 0; k < 6; k++) {
        const a = SKATERS[t][k], b = SKATERS[1 - t][k];
        if (this.active(a)) this.act(a, S.A_CELEB, 0);
        if (this.active(b)) this.act(b, S.A_SAD, 0);
      }
      if (!P[go + S.SITS]) this.act(gi, S.A_SAD, 0);
      if (G[KIND] === K_SHOOTOUT) for (let r = 0; r < 5; r++) this.act(t * 6 + r, S.A_CELEB, 0);
      P[sh * STRIDE + S.SLOW] = 0; P[sh * STRIDE + S.FACE] = 0;
      G[S.R2] = gx - dr * (6.5 + this.rnd() * 3); G[S.R3] = d.b * (0.45 + this.rnd() * 0.2);
      this.phase(6);
    }
  }
  private goalOver(faceoffAfter: boolean) {
    const { G, P } = this, t = G[S.ATT], e = this.events[G[S.EV]];
    for (let i = 0; i < N; i++) if (P[i * STRIDE + S.ACT] === S.A_CELEB || P[i * STRIDE + S.ACT] === S.A_SAD) P[i * STRIDE + S.ACT] = S.A_NONE;
    if (faceoffAfter) {
      // a goal on the power play ends the penalty; a goal brings any pulled goalie back
      if (G[S.BOXP0 + (1 - t)] >= 0 && (e?.pp || G[S.BOXN0 + (1 - t)] > 0 && this.count(t) > this.count(1 - t))) this.release(1 - t);
      G[S.PULL0] = 0; G[S.PULL1] = 0; this.seat();
      this.callFaceoff(0, 0, 1);
    }
    G[S.CAM] = S.C_FOLLOW;
    this.end();
  }

  // ---- a body check on the boards ----
  private hit() {
    const { P, G, d } = this, ph = G[S.PH], vt = G[S.ATT], ht = 1 - vt, e = this.events[G[S.EV]];
    if (ph === 0) {
      if (this.possess(vt, -1) && G[S.PT] > 0.4) {
        const v = G[S.CARRIER], h = this.nearest(ht, P[v * STRIDE + S.X], P[v * STRIDE + S.Z]);
        G[S.VICTIM] = v; G[S.HITTER] = h; this.wear(h, e.player); this.tagName = e.player || ''; this.tagTeam = ht;
        // where on the boards: not at a bench or a penalty-box door
        let tx = clamp(P[v * STRIDE + S.X] + this.dir(vt) * 7, -d.a + d.r, d.a - d.r), side = Math.abs(P[v * STRIDE + S.Z]) < 2 ? -1 : Math.sign(P[v * STRIDE + S.Z]);
        if (Math.abs(tx) < d.benchX1 + 1.5) { side = 1; if (Math.abs(tx) < d.boxX1 + 0.6) tx = (tx < 0 ? -1 : 1) * (d.boxX1 + 0.6); }
        G[S.R1] = side; G[S.R2] = tx;
        this.phase(1);
      }
    } else if (ph === 1) {
      this.shape(vt);
      const v = G[S.VICTIM], h = G[S.HITTER], vo = v * STRIDE, side = G[S.R1], dr = this.dir(vt);
      this.lock(v, G[S.R2] + dr * Math.min(3, G[S.PT] * 1.5), side * (d.b - 0.8), 6.6);
      this.lock(h, P[vo + S.X] + P[vo + S.VX] * 0.2, P[vo + S.Z] + P[vo + S.VZ] * 0.2 - side * 0.5, 9 + G[S.PT] * 1.6);
      G[S.FOCUSX] = P[vo + S.X]; G[S.FOCUSZ] = P[vo + S.Z];
      if (G[S.PT] > 0.6) G[S.CAM] = S.C_CLOSE;
      const close = this.dist(h, P[vo + S.X], P[vo + S.Z]) < 1.15;
      if ((close && Math.abs(P[vo + S.Z]) > d.b - 1.9) || (close && G[S.PT] > 2.6) || G[S.PT] > 4.2) {
        G[S.TAG] = h;
        const to = this.nearest(ht, P[vo + S.X], P[vo + S.Z], h);
        G[S.CARRIER] = v; this.pass(to, 11);
        this.act(h, S.A_HITGIVE, 0.6); this.act(v, S.A_HITTAKE, 0.95);
        P[vo + S.HOLD] = 0.75; P[vo + S.VX] *= 0.25; P[vo + S.VZ] = side * 3.2;
        P[h * STRIDE + S.VX] *= 0.35; P[h * STRIDE + S.VZ] *= 0.35; P[h * STRIDE + S.HOLD] = 0.3;
        this.sfx('hit'); this.shown(); G[S.EXC0 + ht] = Math.max(G[S.EXC0 + ht], 0.28);
        this.phase(2);
      }
    } else {
      this.shape(ht);
      const v = G[S.VICTIM];
      G[S.FOCUSX] = P[v * STRIDE + S.X]; G[S.FOCUSZ] = P[v * STRIDE + S.Z];
      if (G[S.PT] > 1.15) this.end();
    }
  }

  // ---- a penalty: the arm up, the whistle, the walk to the box ----
  private penalty() {
    const { P, G, d } = this, ph = G[S.PH], pt = 1 - G[S.ATT], e = this.events[G[S.EV]];
    if (ph === 0) {
      if (G[S.PT] <= STEP * 1.5) {
        const c = this.slotFor(e.player, pt, [3, 4, 3, 4, 0, 2, 0]);
        G[S.R1] = c; G[S.TAG] = c; this.tagName = e.player || ''; this.tagTeam = pt;
        this.sfx('whistle'); this.shown(); this.act(REF, S.A_REFARM, 2.6); G[S.CAM] = S.C_CLOSE;
        this.loose();
        for (let i = 0; i < N; i++) if (i !== REF && S.role(i) !== 5) { const o = i * STRIDE; this.target(i, P[o + S.X] + P[o + S.VX] * 0.6, P[o + S.Z] + P[o + S.VZ] * 0.6, 2.5); }
        // a goalie who was pulled goes back in
        if (G[S.PULL0 + pt]) { G[S.PULL0 + pt] = 0; this.seat(); }
      }
      const c = G[S.R1]; G[S.FOCUSX] = P[c * STRIDE + S.X]; G[S.FOCUSZ] = P[c * STRIDE + S.Z];
      for (let i = 0; i < N; i++) if (i !== REF && S.role(i) !== 5) P[i * STRIDE + S.LOCK] = 1;
      if (G[S.PT] > 1.0) {
        const o = c * STRIDE, sx = pt === 0 ? -1 : 1;
        if (G[S.CARRIER] === c) this.loose();
        P[o + S.WANTOFF] = 1; P[o + S.GATE] = 1; P[o + S.CHG] = 0; this.target(c, sx * (d.boxX0 + 2.9), d.boxZ, 7.5);
        if (G[S.BOXP0 + pt] >= 0 && G[S.BOXP0 + pt] !== c) this.release(pt);
        G[S.BOXP0 + pt] = c; G[S.BOXN0 + pt] = 1;
        // the face-off goes to the offender's end, on the near side
        this.callFaceoff(-this.dir(pt) * d.dotX, d.dotZ, 3);
        this.phase(1); G[S.CAM] = S.C_FOLLOW;
      }
    } else {
      const c = G[S.R1], o = c * STRIDE, sx = pt === 0 ? -1 : 1, bx = sx * (d.boxX0 + 2.9);
      G[S.FOCUSX] = P[o + S.X]; G[S.FOCUSZ] = P[o + S.Z];
      this.lineupLoose();
      const sat = P[o + S.OFF] === 1 && this.dist(c, bx, d.boxZ) < 0.45;
      if (G[S.PT] > 6.5 && !sat) { P[o + S.X] = bx; P[o + S.Z] = d.boxZ; P[o + S.OFF] = 1; P[o + S.VX] = P[o + S.VZ] = 0; }
      if (sat) { if (P[o + S.ACT] !== S.A_SIT) { this.act(c, S.A_SIT, 0); P[o + S.FACE] = 1; P[o + S.FYAW] = Math.PI; G[S.R2] = G[S.PT]; } if (G[S.PT] - G[S.R2] > 0.8) this.end(); }
    }
  }
  /** The others drift to where the next face-off will be while a penalty is sorted out. */
  private lineupLoose() {
    const { G, P } = this;
    for (let i = 0; i < N; i++) { const o = i * STRIDE; if (i !== REF && S.role(i) !== 5 && this.active(i)) this.lock(i, G[S.FOX] + (P[o + S.X] - G[S.FOX]) * 0.55, G[S.FOZ] + (P[o + S.Z] - G[S.FOZ]) * 0.55 - 2, 3.2); }
  }

  // ---- the end of a penalty: out of the box and back into the play ----
  private kill() {
    const { P, G } = this, t = G[S.ATT], i = G[S.BOXP0 + t];
    if (G[S.PH] === 0) {
      this.shown();
      if (i >= 0) { this.release(t); G[S.R1] = i; P[i * STRIDE + S.GATE] = 1; G[S.TAG] = -1; } else G[S.R1] = -1;
      this.phase(1);
    }
    if (G[S.FACEOFF]) { this.lineup(); G[S.FOCUSX] = G[S.FOX]; G[S.FOCUSZ] = G[S.FOZ]; if (G[S.PT] > 1.2 && (G[S.R1] < 0 || !P[G[S.R1] * STRIDE + S.OFF])) this.end(); return; }
    this.flow();
    const j = G[S.R1];
    if (j >= 0 && P[j * STRIDE + S.OFF] && G[S.PT] < 1.5) { G[S.FOCUSX] = P[j * STRIDE + S.X] * 0.6 + G[S.PUX] * 0.4; G[S.FOCUSZ] = 0; }
    if ((j < 0 && G[S.PT] > 0.5) || (j >= 0 && !P[j * STRIDE + S.OFF] && G[S.PT] > 0.6) || G[S.PT] > 3.5) this.end();
  }

  // ---- the goalie pulled for a sixth skater ----
  private pull() {
    const { P, G, d } = this, t = G[S.ATT], g = t * 6 + 5, x = SKATERS[t][5];
    if (G[S.PH] === 0) {
      this.shown(); G[S.PULL0 + t] = 1; this.seat(); G[S.TAG] = -1;
      this.phase(1);
    }
    if (G[S.FACEOFF]) { this.lineup(); G[S.FOCUSX] = G[S.FOX]; G[S.FOCUSZ] = G[S.FOZ]; }
    else this.flow();
    // the camera looks across at the bench while the goalie goes off
    if (G[S.PT] < 1.6 && !G[S.FACEOFF]) { G[S.FOCUSX] = P[g * STRIDE + S.X] * 0.75 + G[S.PUX] * 0.25; G[S.FOCUSZ] = -d.b * 0.3; }
    if ((P[g * STRIDE + S.OFF] && !P[x * STRIDE + S.OFF] && G[S.PT] > 1) || G[S.PT] > 4.5) this.end();
  }

  // ---- the end of a period: both teams to the benches ----
  private periodEnd() {
    const { P, G, d } = this;
    if (G[S.PH] === 0) {
      this.sfx('horn'); this.sfx('organ'); this.shown();
      G[S.CARRIER] = -1; if (G[S.PMODE] !== S.P_FREE) G[S.PMODE] = S.P_DEAD; G[S.CAM] = S.C_WIDE;
      G[S.PULL0] = 0; G[S.PULL1] = 0; this.seat();
      for (let i = 0; i < N; i++) if (i !== REF && !this.boxed(i)) { this.toBench(i, S.role(i) === 5 ? 9 : 7.5); P[i * STRIDE + S.ACT] = S.A_NONE; P[i * STRIDE + S.CHG] = 0; }
      this.target(REF, 0, d.b - 2.2, 6);
      this.phase(1);
    }
    G[S.FOCUSX] = 0; G[S.FOCUSZ] = -d.b * 0.35;
    let all = true;
    for (let i = 0; i < N; i++) if (i !== REF && !this.boxed(i) && !(P[i * STRIDE + S.OFF] && this.dist(i, P[i * STRIDE + S.TX], P[i * STRIDE + S.TZ]) < 1.2)) all = false;
    if ((all && G[S.PT] > 1.5) || G[S.PT] > 8) {
      // a man in the box sits out the rest of his penalty in the next period
      G[S.PERIOD] += 1; G[S.DIR0] = -G[S.DIR0]; G[S.ATBENCH] = 1; this.callFaceoff(0, 0, 4);
      G[S.PUX] = 0; G[S.PUZ] = -1.3; G[S.PUY] = 1.02 * PS; G[S.PMODE] = S.P_HELD;
      const e = this.events[G[S.EV]], sc = e && e.score;
      if (sc && sc.length === 2) { G[S.SCORE0] = this.meAway ? sc[1] : sc[0]; G[S.SCORE1] = this.meAway ? sc[0] : sc[1]; }
      if (!this.replaying) this.hooks.score(G[S.SCORE0], G[S.SCORE1], G[S.PERIOD]);
      this.end();
    }
  }

  // ---- overtime: three on three ----
  private overtime() {
    const { G, d } = this;
    if (G[S.PH] === 0) { this.shown(); this.sfx('whistle'); G[S.OT] = 1; G[S.PERIOD] = 4; this.seat(); this.hooks.score(G[S.SCORE0], G[S.SCORE1], 4); G[S.CAM] = S.C_WIDE; this.phase(1); }
    G[S.FOCUSX] = 0; G[S.FOCUSZ] = -d.b * 0.3;
    if (G[S.PT] > 1.4) this.end();
  }

  // ---- a shootout attempt: one skater in on the goalie ----
  private shootout() {
    const { P, G, d } = this, ph = G[S.PH], t = G[S.ATT], dr = this.dir(t), e = this.events[G[S.EV]];
    if (ph === 0) {
      if (G[S.PT] <= STEP * 1.5) {
        if (!G[S.SHOOTOUT]) { G[S.SHOOTOUT] = 1; G[S.PERIOD] = 5; G[S.OT] = 0; this.hooks.score(G[S.SCORE0], G[S.SCORE1], 5); this.sfx('whistle'); }
        G[S.FACEOFF] = 0; G[S.ATBENCH] = 0; G[S.PULL0] = 0; G[S.PULL1] = 0;
        for (let i = 0; i < N; i++) { if (i === REF) continue; const o = i * STRIDE; if (S.role(i) === 5) { P[o + S.WANTOFF] = 0; P[o + S.SITS] = 0; } else { this.toBench(i); P[o + S.CHG] = 0; if (P[o + S.ACT] !== S.A_NONE) P[o + S.ACT] = S.A_NONE; } P[o + S.SLOW] = 0; }
        const h = hash(e.shooter || 'x'), sh = t * 6 + [1, 0, 2][h % 3];
        this.wear(sh, e.shooter); G[S.SHOOTER] = sh; this.tagName = e.shooter || ''; this.tagTeam = t;
        P[sh * STRIDE + S.WANTOFF] = 0; P[sh * STRIDE + S.SITS] = 0;
        G[S.CARRIER] = -1; G[S.PMODE] = S.P_DEAD; G[S.PUX] = 0; G[S.PUY] = 0.035; G[S.PUZ] = 0; G[S.PVX] = G[S.PVZ] = 0;
        this.target(REF, 0, d.b - 2.2, 6);
      }
      const sh = G[S.SHOOTER];
      this.lock(sh, -dr * 1.6, 0.3, 7.5);
      G[S.FOCUSX] = P[sh * STRIDE + S.X] * 0.5; G[S.FOCUSZ] = P[sh * STRIDE + S.Z] * 0.5;
      if ((!P[sh * STRIDE + S.OFF] && this.dist(sh, -dr * 1.6, 0.3) < 1.0) || G[S.PT] > 8) { this.give(sh); G[S.TAG] = sh; G[S.R1] = this.rnd() < 0.5 ? -1 : 1; G[S.R7] = 0; this.phase(1); }
    } else if (ph === 1) {
      const sh = G[S.SHOOTER], o = sh * STRIDE, u = P[o + S.X] * dr;
      // in on the goalie with a deke: a curve across the slot
      this.lock(sh, dr * (d.goalX - 4.5), Math.sin(G[S.PT] * 2.1) * 2.6 * G[S.R1], 6.4);
      G[S.FOCUSX] = P[o + S.X] + dr * 3; G[S.FOCUSZ] = P[o + S.Z];
      if (G[S.PT] > 1.2) G[S.CAM] = S.C_CLOSE;
      if (u >= d.goalX - 7.5 || G[S.PT] > 6) this.shoot(false);
    } else if (ph === 5 && G[S.PT] > 1.0) { this.toBench(G[S.SHOOTER]); this.end(); }
    else {
      if (ph === 5) { G[S.FOCUSX] = G[S.PUX]; G[S.FOCUSZ] = G[S.PUZ]; return; }
      this.shotPhases(1.5, false);
    }
  }

  // ---- the final horn ----
  private final() {
    const { P, G, d } = this, e = this.events[G[S.EV]];
    if (G[S.PH] === 0) {
      const raw = e.score || null, sc = raw && raw.length === 2 ? (this.meAway ? [raw[1], raw[0]] : raw) : [G[S.SCORE0], G[S.SCORE1]], w = sc[0] >= sc[1] ? 0 : 1;
      G[S.SCORE0] = sc[0]; G[S.SCORE1] = sc[1];
      this.hooks.score(sc[0], sc[1], G[S.PERIOD]); this.hooks.sfx('horn'); this.hooks.sfx('crowd'); this.shown();
      G[S.R1] = w; G[S.EXC0 + w] = 1; G[S.CAM] = S.C_WIDE; G[S.CARRIER] = -1; G[S.PMODE] = S.P_DEAD; G[S.FACEOFF] = 0; G[S.ATBENCH] = 0;
      G[S.PULL0] = 0; G[S.PULL1] = 0; G[S.OT] = 0; this.seat();
      for (let t = 0; t < 2; t++) if (G[S.BOXP0 + t] >= 0) this.release(t);
      for (let i = 0; i < N; i++) {
        if (i === REF) continue;
        const o = i * STRIDE, r = S.role(i); P[o + S.SLOW] = 0; P[o + S.FACE] = 0; P[o + S.CHG] = 0;
        if (r === 7) continue;
        // the winners gather round their goalie, the others go off
        if (S.team(i) === w) { P[o + S.WANTOFF] = 0; this.act(i, S.A_CELEB, 0); const gx = -this.dir(w) * (d.goalX - 3); this.target(i, gx + Math.cos(r * 1.05) * 2.2, Math.sin(r * 1.05) * 2.2, 8); }
        else { this.toBench(i, 5); this.act(i, S.A_SAD, 0); }
      }
      this.target(REF, 0, d.b - 2.2, 6);
      this.phase(1);
    }
    G[S.FOCUSX] = -this.dir(G[S.R1]) * (d.goalX - 6) * 0.5; G[S.FOCUSZ] = 0;
    G[S.EXC0 + G[S.R1]] = Math.max(G[S.EXC0 + G[S.R1]], 0.7);
    if (G[S.PT] > 4.5) { G[S.BUSY] = 0; G[S.EV] += 1; G[S.DONE] = 1; this.hooks.done(); }
  }
  private afterFinal() {
    const { G } = this;
    if (G[S.TIME] % 2 < STEP) G[S.EXC0 + G[S.R1]] = Math.max(G[S.EXC0 + G[S.R1]], 0.5);
  }
}
