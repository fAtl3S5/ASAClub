// The shared engine of «Вратарь» and «Буллиты»: one rink, one net, one goalie body, one puck, one camera.
//
// World units are centimetres: x across the ice (0 = the middle of the net, + = to the right on screen), y up from
// the ice, z out from the goal line toward the camera. The net mouth is 183 × 122 cm, the puck 7.6 cm across.
// The goalie's body is a set of shapes in the plane z = GOALIE_Z; a shot is a save when the puck's circle overlaps
// one of those shapes at the moment the puck reaches that plane, a goal when it passes them and enters the mouth.
// The same body is drawn on screen (draw.ts) from the same shapes, so what you see is what was tested.

export type Pt = { x: number; y: number };

// ---- net, puck, camera ---------------------------------------------------------------------------------------------
export const NET = { half: 91.5, height: 122, postR: 2.5 } as const;
export const POST_X = NET.half + NET.postR;          // centre of a post
export const BAR_Y = NET.height + NET.postR;         // centre of the crossbar
export const PUCK_R = 3.8;
export const GOALIE_Z = 35;                          // the goalie stands a little out of his net
export const RELEASE_Z = 560;                        // the puck leaves the blade here
export const SCENE_H = 470;                          // logical stage height; the width follows the screen

export type Cam = { cx: number; f: number; zc: number; h: number; hy: number };
/** The one camera: 16 m out, 2.7 m up, a long lens, so the puck's way to the net is spread over the screen.
 *  The net mouth comes out 230 × 153 px on a 358 px stage, the puck leaves the blade at y ≈ 373. */
export const camera = (width: number): Cam => ({ cx: width / 2, f: 2011, zc: 1600, h: 266, hy: -134 });
export function project(c: Cam, x: number, y: number, z: number) {
  const d = c.zc - z;
  return { x: c.cx + c.f * x / d, y: c.hy + c.f * (c.h - y) / d, s: c.f / d };
}
/** Screen point → world point on the plane at depth z. */
export function unproject(c: Cam, sx: number, sy: number, z: number): Pt {
  const d = c.zc - z;
  return { x: (sx - c.cx) * d / c.f, y: c.h - (sy - c.hy) * d / c.f };
}

// ---- the goalie's body -----------------------------------------------------------------------------------------------
/** drop: 0 standing … 1 butterfly. lunge: −1 … 1, a push to the blocker side (−) or the glove side (+). */
export type GState = { x: number; drop: number; lunge: number };
export type PartId = 'padL' | 'padR' | 'pants' | 'body' | 'armL' | 'armR' | 'blocker' | 'glove' | 'mask' | 'stick' | 'paddle';
export type Part =
  | { id: PartId; kind: 'poly'; pts: Pt[] }
  | { id: PartId; kind: 'circle'; c: Pt; r: number }
  | { id: PartId; kind: 'capsule'; a: Pt; b: Pt; r: number };
export type Body = { parts: Part[]; fiveHole: Pt[] | null; shoulderY: number; crotchY: number; x: number };

type Poly = [number, number][];
const mirror = (p: Poly): Poly => p.map(([x, y]) => [-x, y]);
// Each pad is a loop toe-outer → toe-inner → knee-inner → knee-top-inner → knee-top-outer → outer. Standing, the pads
// stand upright with the five-hole open between them; in the butterfly the same pad turns flat onto the ice, its
// inner edge lies on the ice and both knees meet past the middle, so the two pads overlap and nothing passes between.
const PAD_STAND: Poly = [[-45, 0], [-15, 0], [-8, 50], [-12, 58], [-37, 58], [-44, 48]];
const PAD_FLY: Poly = [[-93, 19], [-89, 0], [3, 0], [4, 25], [-5, 35], [-22, 30]];
const PANTS_STAND: Poly = [[-27, 48], [27, 48], [30, 75], [-30, 75]];
const PANTS_FLY: Poly = [[-27, 22], [27, 22], [30, 52], [-30, 52]];
const BODY_STAND: Poly = [[-30, 72], [30, 72], [37, 99], [27, 108], [-27, 108], [-37, 99]];
const BODY_FLY: Poly = [[-30, 48], [30, 48], [37, 77], [27, 87], [-27, 87], [-37, 77]];
const BLOCKER: Poly = [[-9, -16], [9, -16], [9, 16], [-9, 16]];            // around the hand
const GLOVE: Poly = [[-12, -15], [8, -17], [15, -3], [14, 13], [3, 19], [-11, 12]];
const HAND_STAND = { bl: { x: -43, y: 66 }, gl: { x: 43, y: 74 } };
const HAND_FLY = { bl: { x: -47, y: 52 }, gl: { x: 47, y: 60 } };
const MASK_STAND = { x: 0, y: 113 }, MASK_FLY = { x: 0, y: 96 }, MASK_R = 11;
const BLADE_STAND: Poly = [[-14, 0], [24, 0], [25, 8], [-14, 8]];
const BLADE_FLY: Poly = [[-17, 0], [22, 0], [23, 6], [-17, 6]];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPoly = (a: Poly, b: Poly, t: number): Pt[] => a.map(([x, y], i) => ({ x: mix(x, b[i][0], t), y: mix(y, b[i][1], t) }));
const shift = (pts: Pt[], dx: number, dy = 0) => pts.map(p => ({ x: p.x + dx, y: p.y + dy }));
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Every shape of the goalie for a state, in world x (cm) and height (cm) on the goalie's plane. */
export function body(s: GState): Body {
  const d = smooth(clamp(s.drop, 0, 1));
  const L = clamp(s.lunge, -1, 1), side = Math.sign(L), a = Math.abs(L);
  const stand = 1 - d;
  const dx = s.x + 26 * L;                                   // the push carries the whole body
  const lean = 8 * L;                                        // and leans the top of him into it

  let padL = mixPoly(PAD_STAND, PAD_FLY, d), padR = mixPoly(mirror(PAD_STAND), mirror(PAD_FLY), d);
  // in the butterfly the pad on the push side slides further out along the ice
  if (side !== 0 && d > 0) {
    const ext = 24 * a * d;
    if (side < 0) padL = padL.map((p, i) => (i <= 1 ? { x: p.x - ext, y: p.y } : p));
    else padR = padR.map((p, i) => (i <= 1 ? { x: p.x + ext, y: p.y } : p));
  }
  const pants = shift(mixPoly(PANTS_STAND, PANTS_FLY, d), dx + lean * 0.3);
  const chest = shift(mixPoly(BODY_STAND, BODY_FLY, d), dx + lean);
  const mask = { x: mix(MASK_STAND.x, MASK_FLY.x, d) + dx + lean * 1.2, y: mix(MASK_STAND.y, MASK_FLY.y, d) };

  // hands: standing, a push reaches the glove (or blocker) up and out; in the butterfly they go out a little
  const bl = { x: mix(HAND_STAND.bl.x, HAND_FLY.bl.x, d) + dx + lean, y: mix(HAND_STAND.bl.y, HAND_FLY.bl.y, d) };
  const gl = { x: mix(HAND_STAND.gl.x, HAND_FLY.gl.x, d) + dx + lean, y: mix(HAND_STAND.gl.y, HAND_FLY.gl.y, d) };
  if (L < 0) { bl.x -= a * (22 * stand + 10 * d); bl.y += a * (22 * stand + 6 * d); }
  if (L > 0) { gl.x += a * (24 * stand + 10 * d); gl.y += a * (26 * stand + 8 * d); }
  const shL = { x: chest[5].x + 4, y: chest[5].y + 2 }, shR = { x: chest[2].x - 4, y: chest[2].y + 2 };

  const blade = shift(mixPoly(BLADE_STAND, BLADE_FLY, d), dx);
  const heel = { x: blade[0].x + 2, y: blade[3].y - 2 };
  const paddleTop = { x: mix(-36, -44, d) + dx + lean * 0.4, y: mix(44, 34, d) };

  const parts: Part[] = [
    { id: 'armL', kind: 'capsule', a: shL, b: bl, r: 5.5 },
    { id: 'armR', kind: 'capsule', a: shR, b: gl, r: 5.5 },
    { id: 'body', kind: 'poly', pts: chest },
    { id: 'pants', kind: 'poly', pts: pants },
    { id: 'padL', kind: 'poly', pts: shift(padL, dx) },
    { id: 'padR', kind: 'poly', pts: shift(padR, dx) },
    { id: 'stick', kind: 'poly', pts: blade },
    { id: 'paddle', kind: 'capsule', a: heel, b: paddleTop, r: 3.6 },
    { id: 'blocker', kind: 'poly', pts: shift(BLOCKER.map(([x, y]) => ({ x, y })), bl.x, bl.y) },
    { id: 'glove', kind: 'poly', pts: shift(GLOVE.map(([x, y]) => ({ x, y })), gl.x, gl.y) },
    { id: 'mask', kind: 'circle', c: mask, r: MASK_R },
  ];
  // the five-hole: between the inner edges of the pads, up to the pants; it closes as he drops
  const pl = (parts[4] as { pts: Pt[] }).pts, pr = (parts[5] as { pts: Pt[] }).pts;
  const fiveHole = d < 0.6 && pl[1].x < pr[1].x - 1 ? [pl[1], pr[1], pr[2], { x: dx, y: pants[0].y }, pl[2]] : null;
  return { parts, fiveHole, shoulderY: chest[2].y, crotchY: pants[0].y, x: dx };
}

// ---- geometry -------------------------------------------------------------------------------------------------------
function inPoly(p: Pt, pts: Pt[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
function segDist(p: Pt, a: Pt, b: Pt) {
  const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0, 1);
  return Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t);
}
/** How deep the puck circle sits in the part (≤ 0: no contact). */
export function overlap(part: Part, p: Pt, r = PUCK_R): number {
  if (part.kind === 'circle') return part.r + r - Math.hypot(p.x - part.c.x, p.y - part.c.y);
  if (part.kind === 'capsule') return part.r + r - segDist(p, part.a, part.b);
  let edge = Infinity;
  for (let i = 0, j = part.pts.length - 1; i < part.pts.length; j = i++) edge = Math.min(edge, segDist(p, part.pts[j], part.pts[i]));
  return inPoly(p, part.pts) ? r + edge : r - edge;
}
/** The part the puck hits, the one it sits deepest in; null when it passes him. */
export function contact(b: Body, p: Pt): { part: PartId; depth: number } | null {
  let best: { part: PartId; depth: number; rank: number } | null = null;
  for (const part of b.parts) {
    const o = overlap(part, p);
    // the gear in front wins a tie with what is behind it: glove, blocker, pads and stick over arms and body
    const rank = o + (part.id === 'glove' || part.id === 'blocker' || part.id === 'padL' || part.id === 'padR' || part.id === 'stick' ? 4 : 0);
    if (o > 0 && (!best || rank > best.rank)) best = { part: part.id, depth: o, rank };
  }
  return best ? { part: best.part, depth: best.depth } : null;
}

// ---- what happened, in words ---------------------------------------------------------------------------------------
export type Outcome = 'save' | 'goal' | 'post' | 'miss';
export type Verdict = { outcome: Outcome; word: string; part?: PartId; caught?: boolean };
const SAVE_WORD: Record<PartId, string> = {
  padL: 'Сейв щитком', padR: 'Сейв щитком', blocker: 'Сейв блином', glove: 'Ловушка', mask: 'Сейв маской',
  stick: 'Сейв клюшкой', paddle: 'Сейв клюшкой', body: 'Сейв корпусом', pants: 'Сейв корпусом', armL: 'Сейв плечом', armR: 'Сейв плечом',
};
/** Where the puck crosses the goal line (z = 0) decides post, crossbar, wide; the goalie is tested at his own plane. */
export function judge(atGoalie: Pt, atLine: Pt, b: Body): Verdict {
  const hit = contact(b, atGoalie);
  if (hit) return { outcome: 'save', word: SAVE_WORD[hit.part], part: hit.part, caught: hit.part === 'glove' };
  const ax = Math.abs(atLine.x);
  if (Math.abs(ax - POST_X) < NET.postR + PUCK_R && atLine.y < BAR_Y + NET.postR) return { outcome: 'post', word: 'Штанга' };
  if (Math.abs(atLine.y - BAR_Y) < NET.postR + PUCK_R && ax < POST_X + NET.postR) return { outcome: 'post', word: 'Перекладина' };
  if (ax >= POST_X || atLine.y >= BAR_Y) return { outcome: 'miss', word: 'Мимо ворот' };
  if (b.fiveHole && inPoly(atGoalie, b.fiveHole)) return { outcome: 'goal', word: 'Между ног' };
  if (atGoalie.y > b.shoulderY - 6 && Math.abs(atGoalie.x - b.x) < 48) return { outcome: 'goal', word: 'Над плечом' };
  if (atLine.y > 80) return { outcome: 'goal', word: ax > 50 ? 'В девятку' : 'Под перекладину' };
  if (atLine.y < 32) return { outcome: 'goal', word: 'Низом в угол' };
  return { outcome: 'goal', word: atGoalie.x < b.x ? 'Мимо блина' : 'Мимо ловушки' };
}

// ---- a shot ----------------------------------------------------------------------------------------------------------
/** A straight shot from the blade (x0 on the ice at RELEASE_Z) to the target on the goal line, in `ms`. */
export type Shot = { x0: number; tx: number; ty: number; ms: number };
export function puckAt(s: Shot, t: number) {
  const k = t / s.ms;                                         // 0 at the blade, 1 on the goal line
  const z = RELEASE_Z * (1 - k);
  const y = PUCK_R + (s.ty - PUCK_R) * k + (s.ty > 30 ? Math.sin(Math.PI * k) * 6 : 0);
  return { x: s.x0 + (s.tx - s.x0) * k, y: Math.max(PUCK_R, y), z };
}
export const timeAtGoalie = (s: Shot) => s.ms * (RELEASE_Z - GOALIE_Z) / RELEASE_Z;
export const pointAt = (s: Shot, z: number): Pt => { const p = puckAt(s, s.ms * (1 - z / RELEASE_Z)); return { x: p.x, y: p.y }; };

// ---- «Вратарь»: the difficulty curve is the old one: twenty shots, each 30 ms faster, never under 420 ms ----------------
export const GOALIE_SHOTS = 20;
export const goalieFlight = (n: number, level: Level = 'normal') => Math.round(Math.max(420, 1000 - n * 30) * (level === 'easy' ? 1.3 : level === 'hard' ? 0.8 : 1));
export const GOALIE_RANGE = 75;                            // how far he can stand from the middle
/** The shooter picks a spot: low corners, the five-hole, both sides at hand height, the top corners. */
export function goalieShot(n: number, rnd = Math.random): Shot {
  const r = rnd(), sideSign = rnd() < 0.5 ? -1 : 1;
  let tx: number, ty: number;
  if (r < 0.26) { tx = sideSign * (46 + rnd() * 43); ty = PUCK_R + rnd() * 18; }          // low corner
  else if (r < 0.40) { tx = (rnd() - 0.5) * 12; ty = 12 + rnd() * 22; }                   // five-hole
  else if (r < 0.66) { tx = sideSign * (52 + rnd() * 32); ty = 42 + rnd() * 40; }          // beside a hand
  else if (r < 0.92) { tx = sideSign * (40 + rnd() * 50); ty = 86 + rnd() * 28; }          // top corner
  else { tx = (rnd() - 0.5) * 70; ty = 96 + rnd() * 18; }                                  // over the shoulder
  return { x0: (rnd() - 0.5) * 120, tx, ty, ms: goalieFlight(n) };
}

// ---- «Буллиты»: the old levels and the old odds decide whether the goalie reads the shot ------------------------------
export type Level = 'easy' | 'normal' | 'hard';
// react: how unpredictable the goalie is; reach: how much of the net he covers by himself; read: ms before he moves.
export const LEVELS: { id: Level; label: string; react: number; reach: number; read: number }[] = [
  { id: 'easy', label: 'Юниор', react: 0.42, reach: 0.22, read: 380 },
  { id: 'normal', label: 'Профи', react: 0.3, reach: 0.26, read: 280 },
  { id: 'hard', label: 'НХЛ', react: 0.2, reach: 0.3, read: 190 },
];
export const SHOOTOUT_SHOTS = 5;
export const shotFlight = (power: number) => Math.round(620 - 320 * power);
/** Chance that the shot beats the goalie (unchanged from the old game): corners need the most cover, he gets more of it the longer the puck flies. */
export function goalChance(t: Pt, flight: number, cfg: typeof LEVELS[number]) {
  const tx = clamp((t.x + NET.half) / (2 * NET.half), 0, 1), ty = clamp(1 - t.y / NET.height, 0, 1);
  const dx = Math.abs(tx - 0.5) * 2, top = 1 - ty;
  const need = 0.62 * Math.pow(dx, 1.3) + 0.24 * top * dx;
  const cover = cfg.reach * 2.2 + Math.max(0, flight - cfg.read) * 0.0015;
  return clamp(0.5 + (need - cover) / (2 * (0.38 + cfg.react * 0.6)), 0.03, 0.97);
}

/** A move of the AI goalie: from `from` to `to`, starting at `delay`, taking `ms`. */
export type Move = { from: GState; to: GState; delay: number; ms: number };
const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export function stateAt(m: Move, t: number): GState {
  const k = ease((t - m.delay) / Math.max(1, m.ms));
  // the drop is quicker than the slide: a butterfly is a fall, a slide is a push
  const kd = ease((t - m.delay) / Math.max(1, m.ms * 0.7));
  return { x: mix(m.from.x, m.to.x, k), drop: mix(m.from.drop, m.to.drop, kd), lunge: mix(m.from.lunge, m.to.lunge, k) };
}

/** The best state that puts a part of him on the point, nearest to where he is. */
export function bestSave(p: Pt, from: GState): GState | null {
  let best: { s: GState; cost: number } | null = null;
  // x only slides the whole body, so each stance is built once and the point slides the other way
  for (const drop of [0, 1]) for (const lunge of [0, 1, -1]) {
    const b0 = body({ x: 0, drop, lunge });
    for (let x = -GOALIE_RANGE; x <= GOALIE_RANGE; x += 2) {
    const s = { x, drop, lunge };
    const hit = contact(b0, { x: p.x - x, y: p.y });
    if (!hit) continue;
    let cost = Math.abs(x - from.x) + Math.abs(lunge) * 22 - Math.min(hit.depth, 6) * 2;
    if ((hit.part === 'glove' || hit.part === 'blocker') && p.y > 45) cost -= 14;   // a goalie takes high pucks with his hands
    if (drop === 0 && p.y < 30) cost += 18;                 // low shots: drop
    if (drop === 1 && p.y > 55) cost += 18;                 // high shots: stay up
    if (!best || cost < best.cost) best = { s, cost };
    }
  }
  return best?.s ?? null;
}

/** Plans the AI goalie for a shootout shot. `read` comes from the old odds; the save itself is decided by the shapes. */
export function planGoalie(shot: Shot, from: GState, read: boolean, cfg: typeof LEVELS[number]): Move {
  const tg = timeAtGoalie(shot);
  const p = pointAt(shot, GOALIE_Z);
  const save = bestSave(p, from) ?? { x: clamp(p.x, -GOALIE_RANGE, GOALIE_RANGE), drop: p.y < 40 ? 1 : 0, lunge: 0 };
  if (read) {
    const delay = Math.min(cfg.read * 0.35, 90);
    return { from, to: save, delay, ms: Math.max(150, tg - delay - 20) };
  }
  // beaten: he moves late or guesses wrong; take the first plausible move that really leaves the puck a way through
  const delay = Math.min(cfg.read, Math.max(0, tg - 60));
  const dir = Math.sign(p.x - from.x || 1);
  const guess = (x: number) => clamp(x, -55, 55);
  const tries: Move[] = [
    { from, to: save, delay, ms: 260 },
    { from, to: { ...save, lunge: 0, x: mix(from.x, save.x, 0.45) }, delay, ms: 220 },
  ];
  // a low shot at him: he stays up, square to it, and it goes between the pads
  if (p.y < 45) tries.push({ from, to: { x: clamp(p.x, -GOALIE_RANGE, GOALIE_RANGE), drop: 0, lunge: 0 }, delay: 0, ms: Math.max(120, tg * 0.6) });
  tries.push(
    { from, to: { ...save, drop: save.drop ? 0 : 1, lunge: 0, x: mix(from.x, save.x, 0.6) }, delay: delay * 0.6, ms: 240 },
    { from, to: { ...save, x: guess(from.x - dir * 24), lunge: -save.lunge }, delay: delay * 0.5, ms: 260 },
    // a full guess the wrong way: he commits early to the other side (up when it is low, down when it is high)
    { from, to: { x: guess(p.x - dir * 50), drop: p.y < 45 ? 0 : 1, lunge: -dir }, delay: 0, ms: Math.max(120, tg - 40) },
    { from, to: { x: guess(p.x + dir * 55), drop: p.y < 45 ? 0 : 1, lunge: 0 }, delay: 0, ms: Math.max(120, tg - 40) },
  );
  for (const m of tries) if (!contact(body(stateAt(m, tg)), p)) return m;
  return tries[0];                                         // the puck is into him anyway: that is a save
}
