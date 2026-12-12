// The arena of the match stage: a rink with real markings, boards with glass, goals, benches and penalty boxes, and
// round it the building the club has reached: a practice rink with one small stand (levels 1–3), a hall with stands on
// both sides and then at the ends (4–7), a full bowl with the centre cube (8–11), a second tier with a LED ring (12–14)
// and a third tier, banners and the biggest cube (15) — the same steps the club town's arena interior takes, built
// lighter: everything static is merged into a few vertex-coloured meshes and the crowd is one instanced mesh that hops
// in its vertex shader.
import * as THREE from 'three';
import { Builder, PartBuilder, V3, canvas2d, canvasTexture, lin, luma, mixRgb, tintPatch } from './geo';
import type { TeamLook } from './types';

export const PS = 1.25;   // players are drawn a quarter larger than life so they read on a phone

export type Dims = {
  L: number; RL: number; RW: number; a: number; b: number; r: number;
  goalX: number; blueX: number; dotX: number; dotZ: number; neutralX: number; circleR: number; creaseR: number;
  goalW: number; goalH: number; goalD: number; boardH: number; glassH: number;
  benchX0: number; benchX1: number; benchDoor: number; benchZ: number;
  boxX0: number; boxX1: number; boxDoor: number; boxZ: number;
  camY: number; camZ: number; hallH: number; cube: number; cubeY: number;
};

export function rinkDims(level: number): Dims {
  const L = Math.max(1, Math.min(15, Math.round(level) || 1));
  const RL = 46 + (L - 1), RW = RL * 0.46, a = RL / 2, b = RW / 2, r = RW * 0.29, k = RL / 60;
  const benchX0 = 2.6, boxX0 = 1.0;
  return {
    L, RL, RW, a, b, r,
    goalX: a - 4.0 * k - 0.4, blueX: 7.4 * k, dotX: a - 4.0 * k - 0.4 - 6.2 * k, dotZ: RW * 0.26, neutralX: 7.4 * k - 1.6, circleR: 4.5 * k, creaseR: 2.1,
    goalW: 1.83 * PS, goalH: 1.22 * PS, goalD: 1.25, boardH: 1.15, glassH: 1.7,
    benchX0, benchX1: benchX0 + 8.6, benchDoor: benchX0 + 0.9, benchZ: -b - 1.35,
    boxX0, boxX1: boxX0 + 4.4, boxDoor: boxX0 + 0.9, boxZ: b + 1.2,
    camY: RW * 0.42, camZ: b + RW * 0.5, hallH: 0, cube: L >= 8 ? 4.5 + (L - 8) * 0.5 : 0, cubeY: 0,
  };
}

// ---- the stands: rings round the rink ----
const ARC = 8, RING_N = 4 * (ARC + 1);
type Ring = { x: Float32Array; z: Float32Array; nx: Float32Array; nz: Float32Array };
function ring(d: Dims, o: number): Ring {
  const A = d.a - d.r, B = d.b - d.r, R = d.r + o;
  const cx = [-A, A, A, -A], cz = [-B, -B, B, B];
  const x = new Float32Array(RING_N), z = new Float32Array(RING_N), nx = new Float32Array(RING_N), nz = new Float32Array(RING_N);
  for (let k = 0; k < 4; k++) for (let j = 0; j <= ARC; j++) {
    const th = Math.PI + k * Math.PI / 2 + (j / ARC) * Math.PI / 2, i = k * (ARC + 1) + j;
    nx[i] = Math.cos(th); nz[i] = Math.sin(th); x[i] = cx[k] + R * nx[i]; z[i] = cz[k] + R * nz[i];
  }
  return { x, z, nx, nz };
}
// edge i → i+1: a straight side (0 far, 1 right end, 2 near, 3 left end) or a corner (4 far-left, 5 far-right, 6 near-right, 7 near-left)
const edgeSide = (e: number) => (e % (ARC + 1) === ARC ? Math.floor(e / (ARC + 1)) : 4 + Math.floor(e / (ARC + 1)));

type Tier = { rows: number[]; rise: number; o: number; y: number };
const LOWER: [number, number, number, number][] = [[3, 0, 0, 0], [4, 0, 0, 0], [5, 0, 0, 0], [6, 0, 5, 0], [7, 0, 6, 0], [8, 3, 7, 3], [9, 5, 8, 5],
  [10, 10, 10, 10], [11, 11, 11, 11], [12, 12, 12, 12]];
const ROW_D = 1.25, STAND_O = 3.1, FAN_PITCH = 1.45;

function standPlan(L: number): Tier[] {
  const eight = (s: [number, number, number, number], corners: boolean) => {
    // sides 0..3 then corners far-left (far & left end), far-right, near-right, near-left
    const c = (p: number, q: number) => (corners ? Math.min(s[p], s[q]) : 0);
    return [s[0], s[1], s[2], s[3], c(0, 3), c(0, 1), c(2, 1), c(2, 3)];
  };
  const tiers: Tier[] = [{ rows: eight(LOWER[Math.min(L, 10) - 1], L >= 8), rise: 0.62, o: STAND_O, y: 1.05 }];
  const next = (rows: number[], rise: number) => {
    const p = tiers[tiers.length - 1], n = Math.max(...p.rows);
    tiers.push({ rows, rise, o: p.o + n * ROW_D + 1.4, y: p.y + n * p.rise + 1.5 });
  };
  if (L === 11) next(eight([4, 0, 4, 0], false), 0.72);
  if (L >= 12) next(eight([Math.min(8, L - 6), Math.min(8, L - 6), Math.min(8, L - 6), Math.min(8, L - 6)], true), 0.72);
  if (L >= 15) next(eight([7, 7, 7, 7], true), 0.82);
  return tiers;
}

export type Arena = {
  group: THREE.Group; dims: Dims;
  crowd: { uTime: { value: number }; uExcite: { value: number }; uExciteAway: { value: number } };
  fans: number;
  setScore(home: number, away: number, period: number): void;
  setLamp(end: number, on: boolean): void;          // end: -1 the goal at -x, +1 the goal at +x
  setNet(end: number, bulge: number): void;
  dispose(): void;
};

const short = (name: string) => (name || '').replace(/[«»"']/g, '').trim().toUpperCase().slice(0, 3) || '—';

export function buildArena(level: number, home: TeamLook, away: TeamLook, tier: number, attendance?:number): Arena {
  const d = rinkDims(level), L = d.L;
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [], texs: THREE.Texture[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const M = <T extends THREE.Material>(m: T) => { mats.push(m); return m; };
  const T = <T2 extends THREE.Texture>(t: T2) => { texs.push(t); return t; };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, order = 0) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; group.add(o); return o; };
  const hall: 'practice' | 'hall' | 'bowl' = L <= 3 ? 'practice' : L <= 7 ? 'hall' : 'bowl';
  const c1 = lin(home.color1), c2 = lin(home.color2);
  const tiers = standPlan(L);
  const topOf = (s: number) => Math.max(0, ...tiers.map(t => (t.rows[s] ? t.y + t.rows[s] * t.rise : 0)));
  const outOf = (s: number) => Math.max(0, ...tiers.map(t => (t.rows[s] ? t.o + t.rows[s] * ROW_D : 0)));
  const topMax = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map(topOf));
  d.hallH = Math.max(15, topMax + 7, d.camY * 1.55 + 3);
  d.cubeY = Math.min(d.hallH - d.cube * 0.5 - 1.2, d.camY * 1.45 - 2.4);   // just under the wide camera's eye line, over the far stand

  const st = new Builder();      // static, lit, double-sided
  const glow = new Builder();    // static, unlit
  const shell = new Builder();   // walls and roof: seen from inside only

  // ---- the ice ----
  {
    const W = tier >= 2 ? 2048 : 1024, s = W / d.RL, H = Math.round(d.RW * s);
    const { c, g } = canvas2d(W, H);
    const X = (x: number) => (x + d.a) * s, Z = (z: number) => (z + d.b) * s;
    const path = () => { g.beginPath(); const rr = d.r * s; g.moveTo(rr, 0); g.arcTo(W, 0, W, H, rr); g.arcTo(W, H, 0, H, rr); g.arcTo(0, H, 0, 0, rr); g.arcTo(0, 0, W, 0, rr); g.closePath(); };
    g.fillStyle = '#e9f0f7'; g.fillRect(0, 0, W, H);
    path(); g.save(); g.clip();
    const grad = g.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, W * 0.62);
    grad.addColorStop(0, '#fbfdff'); grad.addColorStop(1, '#dfe8f2');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // skate marks
    let seed = 7 + L; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.lineWidth = Math.max(1, s * 0.03);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(150,175,205,${0.05 + rnd() * 0.09})`;
      const x = rnd() * W, y = rnd() * H, len = (2 + rnd() * 7) * s, an = rnd() * Math.PI * 2, bend = (rnd() - 0.5) * 3 * s;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(an) * len / 2 - Math.sin(an) * bend, y + Math.sin(an) * len / 2 + Math.cos(an) * bend, x + Math.cos(an) * len, y + Math.sin(an) * len); g.stroke();
    }
    // the home crest at centre ice, under the lines
    g.globalAlpha = 0.5;
    g.fillStyle = home.color1; g.beginPath(); g.arc(W / 2, H / 2, d.circleR * 0.78 * s, 0, 7); g.fill();
    g.fillStyle = home.color2; g.beginPath(); g.arc(W / 2, H / 2, d.circleR * 0.62 * s, 0, 7); g.fill();
    g.fillStyle = home.color1; g.font = `700 ${Math.round(d.circleR * 0.8 * s)}px Oswald, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(short(home.name).slice(0, 1), W / 2, H / 2 + d.circleR * 0.04 * s);
    g.globalAlpha = 1;
    const RED = '#d6283b', BLUE = '#1f55c4';
    const vline = (x: number, w: number, col: string) => { g.fillStyle = col; g.fillRect(X(x) - (w * s) / 2, 0, Math.max(2, w * s), H); };
    // creases first, so the goal line runs over them
    for (const e of [-1, 1]) {
      g.beginPath(); g.arc(X(e * d.goalX), H / 2, d.creaseR * s, e > 0 ? Math.PI / 2 : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : Math.PI / 2); g.closePath();
      g.fillStyle = '#a9d2f3'; g.fill(); g.strokeStyle = RED; g.lineWidth = Math.max(2, 0.07 * s); g.stroke();
    }
    vline(-d.goalX, 0.09, RED); vline(d.goalX, 0.09, RED);
    vline(-d.blueX, 0.36, BLUE); vline(d.blueX, 0.36, BLUE);
    vline(0, 0.36, RED);
    g.lineWidth = Math.max(2, 0.08 * s);
    const dot = (x: number, z: number, rr: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(X(x), Z(z), rr * s, 0, 7); g.fill(); };
    g.strokeStyle = BLUE; g.beginPath(); g.arc(W / 2, H / 2, d.circleR * s, 0, 7); g.stroke(); dot(0, 0, 0.22, BLUE);
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
      const x = ex * d.dotX, z = ez * d.dotZ;
      g.strokeStyle = RED; g.beginPath(); g.arc(X(x), Z(z), d.circleR * s, 0, 7); g.stroke(); dot(x, z, 0.36, RED);
      // hash marks outside the circle and the L marks by the dot
      for (const hx of [-1, 1]) for (const hz of [-1, 1]) {
        g.beginPath(); g.moveTo(X(x + hx * 0.9), Z(z + hz * d.circleR)); g.lineTo(X(x + hx * 0.9), Z(z + hz * (d.circleR + 0.7))); g.stroke();
        g.beginPath(); g.moveTo(X(x + hx * 0.7), Z(z + hz * 0.5)); g.lineTo(X(x + hx * 1.9), Z(z + hz * 0.5)); g.moveTo(X(x + hx * 0.7), Z(z + hz * 0.5)); g.lineTo(X(x + hx * 0.7), Z(z + hz * 1.3)); g.stroke();
      }
      dot(ex * d.neutralX, z, 0.36, RED);
    }
    // the referees' crease at the scorekeeper's (near) side
    g.strokeStyle = RED; g.beginPath(); g.arc(W / 2, H, 3 * s, Math.PI, Math.PI * 2); g.stroke();
    g.restore();
    const tex = T(canvasTexture(c, tier >= 1 ? 8 : 2));
    const shape = new THREE.Shape(); const a = d.a, b = d.b, r = d.r;
    shape.moveTo(-a + r, -b); shape.lineTo(a - r, -b); shape.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false); shape.lineTo(a, b - r); shape.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-a + r, b); shape.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false); shape.lineTo(-a, -b + r); shape.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
    const ig = G(new THREE.ShapeGeometry(shape, 10));
    const pos = ig.attributes.position as THREE.BufferAttribute, uv = ig.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + a) / d.RL, (pos.getY(i) + b) / d.RW);
    ig.rotateX(-Math.PI / 2);
    add(ig, M(new THREE.MeshBasicMaterial({ map: tex })));
  }

  // ---- the boards and the glass: a loop with door gaps at the benches (far side) and the penalty boxes (near side) ----
  const boardCol = lin('#f3f5f8'), capCol = mixRgb(c1, [1, 1, 1], 0.1), outCol = lin('#2a3140'), steel = lin('#b9c0cb');
  {
    const A = d.a - d.r, B = d.b - d.r;
    const pts: { x: number; z: number; nx: number; nz: number }[] = [];
    const farBreaks = [-d.benchX1, -d.benchX0 - 1.8, -d.benchX0, d.benchX0, d.benchX0 + 1.8, d.benchX1];
    const nearBreaks = [d.boxX1, d.boxX0 + 1.8, d.boxX0, -d.boxX0, -d.boxX0 - 1.8, -d.boxX1];
    const arc = (cx: number, cz: number, t0: number) => { const n = 12; for (let j = 0; j <= n; j++) { const th = t0 + (j / n) * Math.PI / 2; pts.push({ x: cx + d.r * Math.cos(th), z: cz + d.r * Math.sin(th), nx: Math.cos(th), nz: Math.sin(th) }); } };
    arc(-A, -B, Math.PI);
    for (const x of farBreaks) pts.push({ x, z: -d.b, nx: 0, nz: -1 });
    arc(A, -B, Math.PI * 1.5);
    arc(A, B, 0);
    for (const x of nearBreaks) pts.push({ x, z: d.b, nx: 0, nz: 1 });
    arc(-A, B, Math.PI / 2);
    const door = (mx: number, mz: number) => (mz < -d.b + 0.01 && Math.abs(mx) > d.benchX0 && Math.abs(mx) < d.benchX0 + 1.8) || (mz > d.b - 0.01 && Math.abs(mx) > d.boxX0 && Math.abs(mx) < d.boxX0 + 1.8);
    const noGlass = (mx: number, mz: number) => mz < -d.b + 0.01 && Math.abs(mx) > d.benchX0 && Math.abs(mx) < d.benchX1;
    const bd = new Builder(), gl = new Builder();
    const TH = 0.14, H = d.boardH, GH = d.glassH;
    let s = 0, post = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], len = Math.hypot(q.x - p.x, q.z - p.z);
      if (len < 1e-4) continue;
      const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, u0 = s / 9.2, u1 = (s + len) / 9.2; s += len;
      if (door(mx, mz)) continue;
      const po: V3 = [p.x + p.nx * TH, 0, p.z + p.nz * TH], qo: V3 = [q.x + q.nx * TH, 0, q.z + q.nz * TH];
      bd.quad([q.x, 0, q.z], [p.x, 0, p.z], [p.x, H, p.z], [q.x, H, q.z], [1, 1, 1], [u1, 0, u0, 1]);
      st.quad([p.x, H, p.z], [po[0], H, po[2]], [qo[0], H, qo[2]], [q.x, H, q.z], capCol);
      st.quad(po, qo, [qo[0], H, qo[2]], [po[0], H, po[2]], outCol);
      if (noGlass(mx, mz)) continue;
      const pm: V3 = [p.x + p.nx * TH * 0.5, H, p.z + p.nz * TH * 0.5], qm: V3 = [q.x + q.nx * TH * 0.5, H, q.z + q.nz * TH * 0.5];
      gl.quad(pm, qm, [qm[0], H + GH, qm[2]], [pm[0], H + GH, pm[2]], [1, 1, 1]);
      // the glass's top rail, and a stanchion every couple of metres
      // (not on the near side: the broadcast camera looks through that glass)
      if (mz > d.b - d.r * 0.5) continue;
      st.quad([pm[0], H + GH, pm[2]], [qm[0], H + GH, qm[2]], [qm[0], H + GH + 0.05, qm[2]], [pm[0], H + GH + 0.05, pm[2]], steel);
      post += len;
      if (post > 2.3) { post = 0; st.box(pm[0], H + GH / 2, pm[2], 0.07, GH, 0.07, steel, 'y-'); }
    }
    // door posts
    for (const sx of [-1, 1]) {
      for (const x of [d.benchX0, d.benchX0 + 1.8]) st.box(sx * x, H / 2, -d.b - TH / 2, 0.1, H, TH + 0.04, outCol, 'y-');
      for (const x of [d.boxX0, d.boxX0 + 1.8]) st.box(sx * x, H / 2, d.b + TH / 2, 0.1, H, TH + 0.04, outCol, 'y-');
    }
    // the boards' face: white with a yellow kick plate, the club's rail and painted adverts (invented, no real brands)
    const { c, g } = canvas2d(1024, 128);
    g.fillStyle = '#f4f6f9'; g.fillRect(0, 0, 1024, 128);
    const words = [short(home.name), 'ASA', 'ХОККЕЙ', 'АКАДЕМИЯ', 'ЛЁД', 'ASA GAME'];
    const cols = [home.color1, '#12233f', home.color2, '#0e7a52', '#c9322f', '#1d1f26'];
    for (let i = 0; i < 6; i++) {
      const x = i * 170 + 8, col = cols[i];
      const dark = luma(lin(col)) < 0.5;
      g.fillStyle = col; g.fillRect(x, 26, 154, 76);
      g.fillStyle = dark ? '#ffffff' : '#111827'; g.font = '700 40px Oswald, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(words[i], x + 77, 66, 140);
    }
    g.fillStyle = home.color1; g.fillRect(0, 0, 1024, 12);
    g.fillStyle = '#f1c40f'; g.fillRect(0, 110, 1024, 18);
    const tex = T(canvasTexture(c, 4)); tex.wrapS = THREE.RepeatWrapping;
    add(G(bd.build()), M(new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })));
    const glass = add(G(gl.build()), M(new THREE.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })), 5);
    glass.userData.glass = true;
  }

  // ---- goals: red frames in the static mesh, the nets as two small meshes that can bulge ----
  const nets: THREE.Mesh[] = [];
  {
    const { c, g } = canvas2d(64, 64);
    g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(245,247,250,0.95)'; g.lineWidth = 5;
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 64); g.moveTo(0, i * 32); g.lineTo(64, i * 32); g.stroke(); }
    const tex = T(canvasTexture(c, 4)); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    // one pass: three.js draws a transparent double-sided material twice and recompiles its program for every pass, every frame
    const netMat = M(new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, forceSinglePass: true }));
    const w = d.goalW / 2, h = d.goalH, D = d.goalD, top = D * 0.45, red = lin('#d3202f'), white = lin('#e9edf2');
    const nb = new Builder(), k = 9;   // net squares per metre
    nb.quad([0, h, -w], [0, h, w], [top, h, w], [top, h, -w], [1, 1, 1], [0, 0, 2 * w * k, top * k]);                       // top
    nb.quad([top, h, -w], [top, h, w], [D, 0, w], [D, 0, -w], [1, 1, 1], [0, 0, 2 * w * k, Math.hypot(h, D - top) * k]);    // back
    for (const s of [-1, 1]) { nb.quad([0, 0, s * w], [D, 0, s * w], [top, h, s * w], [0, h, s * w], [1, 1, 1], [0, 0, D * k, h * k]); }
    const ng = G(nb.build());
    for (const e of [-1, 1]) {
      const m = new THREE.Mesh(ng, netMat); m.position.set(e * d.goalX, 0, 0); m.scale.set(e, 1, 1); m.renderOrder = 2; group.add(m); nets.push(m);
      const x = e * d.goalX, P = 0.075;
      st.box(x, h / 2, -w, P, h, P, red); st.box(x, h / 2, w, P, h, P, red); st.box(x, h, 0, P, P, 2 * w + P, red);
      st.box(x + e * top / 2, h, -w, top, 0.04, 0.04, white); st.box(x + e * top / 2, h, w, top, 0.04, 0.04, white);
      st.box(x + e * D / 2, 0.03, -w, D, 0.06, 0.06, white); st.box(x + e * D / 2, 0.03, w, D, 0.06, 0.06, white); st.box(x + e * D, 0.03, 0, 0.06, 0.06, 2 * w, white);
    }
  }

  // ---- benches (far side) and penalty boxes (near side) ----
  const benchSeats: { x: number; y: number; z: number; yaw: number; team: number }[] = [];
  {
    const floor = lin('#3a414f'), wall = lin('#e8ebf0'), seat = lin('#1e2530');
    const zf = -d.b - 0.14, zb = -d.b - 2.7;
    for (const sx of [-1, 1]) {
      const team = sx < 0 ? home : away, tc = lin(team.color1);
      const x0 = sx * d.benchX0, x1 = sx * d.benchX1, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0);
      st.quad([cx - w / 2, 0.02, zb], [cx + w / 2, 0.02, zb], [cx + w / 2, 0.02, zf], [cx - w / 2, 0.02, zf], floor);
      st.box(cx + sx * 0.9, 0.25, zb + 0.6, w - 2.4, 0.5, 0.5, seat, 'y-');
      st.box(cx, 1.2, zb - 0.05, w, 2.4, 0.1, wall, 'y-'); st.box(cx, 2.2, zb + 0.01, w, 0.35, 0.03, tc, 'y-');
      for (const x of [x0, x1]) st.box(x, 1.0, (zf + zb) / 2, 0.1, 2.0, zf - zb, wall, 'y-');
      for (let i = 0; i < 6; i++) benchSeats.push({ x: sx * (d.benchX0 + 2.7 + i * 1.0), y: 0.5, z: zb + 0.6, yaw: 0, team: sx < 0 ? 0 : 1 });
      // the penalty box of that team
      const p0 = sx * d.boxX0, p1 = sx * d.boxX1, pc = (p0 + p1) / 2, pw = Math.abs(p1 - p0), nf = d.b + 0.14, nb2 = d.b + 2.3;
      st.quad([pc - pw / 2, 0.02, nf], [pc + pw / 2, 0.02, nf], [pc + pw / 2, 0.02, nb2], [pc - pw / 2, 0.02, nb2], floor);
      st.box(pc + sx * 0.7, 0.25, nb2 - 0.45, pw - 1.9, 0.5, 0.45, seat, 'y-');
      st.box(pc, 0.7, nb2 + 0.05, pw, 1.4, 0.1, outCol, 'y-');
      st.box(p1, 0.7, (nf + nb2) / 2, 0.1, 1.4, nb2 - nf, outCol, 'y-');
    }
    // the scorekeeper's table between the boxes
    st.box(0, 0.7, d.b + 1.25, 2 * d.boxX0 - 0.1, 1.4, 2.2, outCol, 'y-');
    st.box(0, 1.45, d.b + 0.9, 1.6, 0.1, 0.9, lin('#d7dbe2'), 'y-');
  }

  // ---- the stands and where the fans sit ----
  const seatCol = mixRgb(c1, lin('#20263a'), hall === 'bowl' ? 0.45 : 0.3), riser = lin(hall === 'practice' ? '#8b929d' : '#333a48'), concrete = lin(hall === 'practice' ? '#9aa1ab' : '#2a303c');
  const fanSpots: { x: number; y: number; z: number; yaw: number }[] = [];
  const rings = new Map<number, Ring>();
  const ringAt = (o: number) => { const k = Math.round(o * 100); let rg = rings.get(k); if (!rg) { rg = ring(d, o); rings.set(k, rg); } return rg; };
  for (const [ti, t] of tiers.entries()) {
    for (let e = 0; e < RING_N; e++) {
      const s = edgeSide(e), n = t.rows[s];
      if (!n) continue;
      const q = (e + 1) % RING_N;
      const nPrev = t.rows[edgeSide((e + RING_N - 1) % RING_N)], nNext = t.rows[edgeSide(q)];
      for (let i = 0; i < n; i++) {
        const r0 = ringAt(t.o + i * ROW_D), r1 = ringAt(t.o + (i + 1) * ROW_D), y0 = t.y + i * t.rise, y1 = y0 + t.rise;
        const yb = i === 0 ? (ti === 0 ? 0 : t.y - 1.3) : y0;
        st.quad([r0.x[e], yb, r0.z[e]], [r0.x[q], yb, r0.z[q]], [r0.x[q], y1, r0.z[q]], [r0.x[e], y1, r0.z[e]], i === 0 && ti > 0 && L >= 11 ? riser : riser);
        st.quad([r0.x[e], y1, r0.z[e]], [r0.x[q], y1, r0.z[q]], [r1.x[q], y1, r1.z[q]], [r1.x[e], y1, r1.z[e]], (i + ti) % 2 ? seatCol : mixRgb(seatCol, [0, 0, 0], 0.12));
        // the open ends of a stand
        if (i >= nPrev) st.quad([r0.x[e], 0, r0.z[e]], [r1.x[e], 0, r1.z[e]], [r1.x[e], y1, r1.z[e]], [r0.x[e], y1, r0.z[e]], concrete);
        if (i >= nNext) st.quad([r0.x[q], 0, r0.z[q]], [r1.x[q], 0, r1.z[q]], [r1.x[q], y1, r1.z[q]], [r0.x[q], y1, r0.z[q]], concrete);
        // seats along this row
        const rm = ringAt(t.o + i * ROW_D + ROW_D * 0.55);
        const ex = rm.x[q] - rm.x[e], ez = rm.z[q] - rm.z[e], len = Math.hypot(ex, ez), cnt = Math.floor(len / FAN_PITCH);
        for (let k = 0; k < cnt; k++) {
          const f = (k + 0.5) / cnt, nx = rm.nx[e] + (rm.nx[q] - rm.nx[e]) * f, nz = rm.nz[e] + (rm.nz[q] - rm.nz[e]) * f;
          fanSpots.push({ x: rm.x[e] + ex * f, y: y1, z: rm.z[e] + ez * f, yaw: Math.atan2(-nx, -nz) });
        }
      }
      // the back of the stand, and a rail on its top row
      const rb = ringAt(t.o + n * ROW_D), yt = t.y + n * t.rise;
      st.quad([rb.x[e], 0, rb.z[e]], [rb.x[q], 0, rb.z[q]], [rb.x[q], yt + 0.9, rb.z[q]], [rb.x[e], yt + 0.9, rb.z[e]], concrete);
      // the LED ring on the face of an upper tier
      if (ti > 0 && L >= 11) {
        const rf = ringAt(t.o - 0.02);
        glow.quad([rf.x[e], t.y - 0.75, rf.z[e]], [rf.x[q], t.y - 0.75, rf.z[q]], [rf.x[q], t.y - 0.15, rf.z[q]], [rf.x[e], t.y - 0.15, rf.z[e]], (e >> 1) % 2 ? mixRgb(c1, [1, 1, 1], 0.15) : mixRgb(c2, c1, 0.35));
      }
    }
  }

  // ---- the hall round it ----
  const ext = [0, 1, 2, 3].map(s => Math.max(outOf(s), outOf(4 + s), outOf(4 + ((s + 3) % 4)), 3.6) + (hall === 'bowl' ? 3 : 2.4));
  const x0 = -d.a - ext[3], x1 = d.a + ext[1], z0 = -d.b - ext[0], z1 = d.b + ext[2], HH = d.hallH;
  {
    const floor = lin(hall === 'bowl' ? '#1d222c' : hall === 'hall' ? '#4a515d' : '#7d848f');
    const wall = lin(hall === 'bowl' ? '#141a26' : hall === 'hall' ? '#27303f' : '#d5d9e0');
    const roof = lin(hall === 'bowl' ? '#0c1019' : hall === 'hall' ? '#1b2230' : '#aeb5c0');
    st.quad([x0, -0.02, z0], [x1, -0.02, z0], [x1, -0.02, z1], [x0, -0.02, z1], floor);
    shell.quad([x0, 0, z0], [x1, 0, z0], [x1, HH, z0], [x0, HH, z0], wall);
    shell.quad([x1, 0, z1], [x0, 0, z1], [x0, HH, z1], [x1, HH, z1], wall);
    shell.quad([x0, 0, z1], [x0, 0, z0], [x0, HH, z0], [x0, HH, z1], wall);
    shell.quad([x1, 0, z0], [x1, 0, z1], [x1, HH, z1], [x1, HH, z0], wall);
    shell.quad([x0, HH, z0], [x1, HH, z0], [x1, HH, z1], [x0, HH, z1], roof);
    // a band of the club's colour round the walls
    const by = hall === 'practice' ? 2.6 : Math.min(HH - 2.5, topMax + 2.2);
    shell.quad([x0, by, z0 + 0.03], [x1, by, z0 + 0.03], [x1, by + 0.5, z0 + 0.03], [x0, by + 0.5, z0 + 0.03], c1);
    shell.quad([x0 + 0.03, by, z1], [x0 + 0.03, by, z0], [x0 + 0.03, by + 0.5, z0], [x0 + 0.03, by + 0.5, z1], c1);
    shell.quad([x1 - 0.03, by, z0], [x1 - 0.03, by, z1], [x1 - 0.03, by + 0.5, z1], [x1 - 0.03, by + 0.5, z0], c1);
    if (hall === 'practice') {
      // high windows along the far wall and a padded dado
      const win = lin('#a9cdea');
      for (let x = x0 + 2; x < x1 - 5; x += 6.5) glow.quad([x, 4.2, z0 + 0.05], [x + 4.6, 4.2, z0 + 0.05], [x + 4.6, 7.4, z0 + 0.05], [x, 7.4, z0 + 0.05], win);
      shell.quad([x0, 0, z0 + 0.04], [x1, 0, z0 + 0.04], [x1, 1.6, z0 + 0.04], [x0, 1.6, z0 + 0.04], lin('#3b4352'));
    }
    // roof trusses with rows of lamps (above the broadcast camera's view; the wide and replay shots see them)
    const truss = lin(hall === 'practice' ? '#c3c9d2' : '#2c3442'), lamp = lin('#fff6dd');
    const nT = hall === 'practice' ? 4 : 6;
    for (let i = 0; i < nT; i++) {
      const x = -d.a + (d.RL * (i + 0.5)) / nT;
      st.box(x, HH - 0.6, (z0 + z1) / 2, 0.35, 0.5, z1 - z0, truss);
      for (const z of [-d.b * 0.5, d.b * 0.5]) glow.quad([x - 1.6, HH - 0.9, z - 0.35], [x + 1.6, HH - 0.9, z - 0.35], [x + 1.6, HH - 0.9, z + 0.35], [x - 1.6, HH - 0.9, z + 0.35], lamp);
    }
    // banners in the rafters over the far stand
    const nB = L < 5 ? 0 : Math.min(10, L - 4);
    for (let i = 0; i < nB; i++) {
      const x = (i - (nB - 1) / 2) * 3.4, z = -d.b - 1.5, top = HH - 1.0, col = i % 2 ? c2 : c1, trim = i % 2 ? c1 : c2;
      st.quad([x - 1.1, top - 4.2, z], [x + 1.1, top - 4.2, z], [x + 1.1, top, z], [x - 1.1, top, z], col);
      glow.quad([x - 1.1, top - 1.1, z + 0.02], [x + 1.1, top - 1.1, z + 0.02], [x + 1.1, top - 0.8, z + 0.02], [x - 1.1, top - 0.8, z + 0.02], mixRgb(trim, [1, 1, 1], 0.3));
      glow.quad([x - 0.5, top - 3.2, z + 0.02], [x + 0.5, top - 3.2, z + 0.02], [x + 0.5, top - 2.0, z + 0.02], [x - 0.5, top - 2.0, z + 0.02], mixRgb(trim, [1, 1, 1], 0.55));
    }
  }

  // ---- the scoreboard: a wall board up to level 7, the centre cube from level 8 ----
  const sb = canvas2d(512, 256);
  const sbTex = T(canvasTexture(sb.c, 4));
  let sbKey = '';
  const setScore = (h: number, a: number, period: number) => {
    const key = `${h}:${a}:${period}`; if (key === sbKey) return; sbKey = key;
    const g = sb.g;
    g.fillStyle = '#05080f'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = home.color1; g.fillRect(0, 0, 200, 14); g.fillStyle = away.color1; g.fillRect(312, 0, 200, 14);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e8eefc'; g.font = '600 46px Oswald, Arial, sans-serif';
    g.fillText(short(home.name), 100, 58, 180); g.fillText(short(away.name), 412, 58, 180);
    g.fillStyle = '#ffd34d'; g.font = '700 150px Oswald, Arial, sans-serif';
    g.fillText(String(h), 100, 168, 180); g.fillText(String(a), 412, 168, 180);
    g.fillStyle = '#ff5a4d'; g.font = '700 54px Oswald, Arial, sans-serif';
    g.fillText(period > 4 ? 'Б' : period === 4 ? 'ОТ' : String(Math.max(1, period)), 256, 150);
    g.fillStyle = '#8fa0c0'; g.font = '600 26px Oswald, Arial, sans-serif'; g.fillText('ПЕРИОД', 256, 96);
    sbTex.needsUpdate = true;
  };
  setScore(0, 0, 1);
  {
    const sbb = new Builder(), body = lin('#0b0f18');
    if (d.cube) {
      const s = d.cube / 2, hh = d.cube * 0.28, y = d.cubeY, e = 0.02;
      st.box(0, y, 0, d.cube, hh * 2 + 0.5, d.cube, body);
      sbb.quad([-s, y - hh, s + e], [s, y - hh, s + e], [s, y + hh, s + e], [-s, y + hh, s + e], [1, 1, 1]);
      sbb.quad([s, y - hh, -s - e], [-s, y - hh, -s - e], [-s, y + hh, -s - e], [s, y + hh, -s - e], [1, 1, 1]);
      sbb.quad([s + e, y - hh, s], [s + e, y - hh, -s], [s + e, y + hh, -s], [s + e, y + hh, s], [1, 1, 1]);
      sbb.quad([-s - e, y - hh, -s], [-s - e, y - hh, s], [-s - e, y + hh, s], [-s - e, y + hh, -s], [1, 1, 1]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) st.box(sx * s * 0.7, (y + hh + HH) / 2, sz * s * 0.7, 0.06, HH - y - hh, 0.06, steel);
      glow.quad([-s, y - hh - 0.25, s + e], [s, y - hh - 0.25, s + e], [s, y - hh - 0.05, s + e], [-s, y - hh - 0.05, s + e], mixRgb(c1, [1, 1, 1], 0.2));
    } else {
      // on the far wall, low enough for the broadcast camera to catch its lower edge
      const w = 7, h = 3.5, y = Math.max(topOf(0) + 3.2, 6.4), z = z0 + 0.12;
      st.box(0, y, z - 0.05, w + 0.5, h + 0.5, 0.2, body);
      sbb.quad([-w / 2, y - h / 2, z + 0.06], [w / 2, y - h / 2, z + 0.06], [w / 2, y + h / 2, z + 0.06], [-w / 2, y + h / 2, z + 0.06], [1, 1, 1]);
    }
    add(G(sbb.build()), M(new THREE.MeshBasicMaterial({ map: sbTex })));
  }

  // ---- goal lamps behind the glass at each end ----
  const lampMats: THREE.MeshBasicMaterial[] = [], halos: THREE.Sprite[] = [];
  {
    const { c, g } = canvas2d(64, 64);
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,80,60,1)'); gr.addColorStop(0.4, 'rgba(255,30,30,0.45)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const haloTex = T(canvasTexture(c));
    const haloMat = M(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    const lg = G(new THREE.CylinderGeometry(0.22, 0.26, 0.4, 10));
    for (const e of [-1, 1]) {
      const m = M(new THREE.MeshBasicMaterial({ color: 0x4a0d10 })); lampMats.push(m);
      const y = d.boardH + d.glassH + 0.25, x = e * (d.a + 0.25);
      const o = new THREE.Mesh(lg, m); o.position.set(x, y, 0); group.add(o);
      st.box(x, y - 0.26, 0, 0.6, 0.1, 0.6, outCol);
      const h = new THREE.Sprite(haloMat); h.position.set(x, y, 0); h.scale.set(3.6, 3.6, 1); h.visible = false; h.renderOrder = 6; group.add(h); halos.push(h);
    }
  }

  // ---- the club's name on the far wall ----
  if (hall !== 'practice') {
    const { c, g } = canvas2d(1024, 160);
    g.clearRect(0, 0, 1024, 160); g.font = '700 110px Oswald, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = luma(c2) > 0.25 ? home.color2 : '#f2f5fb';
    g.fillText(`${(home.name || 'ASA').toUpperCase()} АРЕНА`, 512, 84, 990);
    const tex = T(canvasTexture(c, 4));
    const w = Math.min(d.RL * 0.4, 22), h = w * 0.156, y = Math.min(HH - h, topMax + 3.4 + h / 2);
    const pg = G(new THREE.PlaneGeometry(w, h)); pg.translate(-d.RL * 0.33, y, z0 + 0.1);
    add(pg, M(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })), 1);
  }

  add(G(st.build()), M(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  add(G(shell.build()), M(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide })));
  if (glow.triangles) add(G(glow.build()), M(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

  // ---- the crowd: one instanced mesh; the subs on the benches are part of it ----
  const crowd = { uTime: { value: 0 }, uExcite: { value: 0 }, uExciteAway: { value: 0 } };
  let fans = 0;
  {
    const fb = new PartBuilder(), skin: V3 = lin('#d9a989'), hair: V3 = lin('#3a2c24');
    // Tapered shoulders and two sleeves. Use a single instanced draw even in the largest arena.
    const segments = tier > 0 && L < 8 ? 7 : 5;
    fb.loft([
      { y: 0, rx: .26, rz: .22, tint: 1, color: [.58,.62,.71] },
      { y: .46, rx: .32, rz: .21, tint: 1 },
      { y: .59, rx: .28, rz: .18, tint: 1, color: [.81,.87,.98] },
      { y: .68, rx: .13, rz: .12, tint: 1 },
    ], segments, false, false);
    fb.loft([
      { y: .64, rx: .1, rz: .11, tint: 0, color: skin },
      { y: .76, rx: .17, rz: .16, tint: 0, color: skin },
      { y: .87, rx: .165, rz: .16, tint: 0, color: hair },
      { y: .97, rx: .13, rz: .13, tint: 0, color: hair },
    ], segments, true, false);
    if (tier > 0 || L <= 4) for (const side of [-1, 1]) {
      fb.loft([
        { y: .12, x: .34*side, z: .12, rx: .077, rz: .09, tint: 1, color: [.68,.74,.86] },
        { y: .53, x: .268*side, rx: .102, rz: .112, tint: 1 },
      ], 4, true, false);
    }
    const fg = G(fb.build());
    const fill = attendance!=null ? Math.min(1,Math.max(0,attendance)) : L <= 3 ? 0.5 + L * 0.1 : L <= 7 ? 0.6 + (L - 4) * 0.06 : Math.min(0.97, 0.86 + (L - 8) * 0.02);
    const cap = tier >= 2 ? 4500 : tier === 1 ? 3200 : 1600;
    let seed = 99 + L * 13; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const keep = Math.min(fill * (tier === 0 ? 0.8 : 1), cap / Math.max(1, fanSpots.length));
    const picked = fanSpots.filter(() => rnd() < keep);
    const n = picked.length + benchSeats.length; fans = picked.length;
    const mat = M(tintPatch(new THREE.MeshBasicMaterial(), 'crowd', crowd));
    const im = new THREE.InstancedMesh(fg, mat, n);
    const iC1 = new Float32Array(n * 3), ph = new Float32Array(n), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const dim = hall === 'practice' ? 0.92 : hall === 'hall' ? 0.74 : 0.6;
    const palette: V3[] = [c1, c1, c1, mixRgb(c1, [1, 1, 1], 0.55), luma(c2) > 0.04 ? c2 : lin('#e7ebf2'), lin('#e7ebf2'), lin('#2b3142'), lin('#7a8496'), lin('#a33b3b'), lin('#d8b25a')];
    const awayPal: V3[] = [lin(away.color1), mixRgb(lin(away.color1), [1, 1, 1], 0.4), lin('#e7ebf2')];
    for (let i = 0; i < n; i++) {
      const bench = i >= picked.length, f = bench ? benchSeats[i - picked.length] : picked[i];
      const s = bench ? PS * 0.95 : 1.28 + rnd() * 0.22;
      q.setFromAxisAngle(up, f.yaw + (bench ? 0 : (rnd() - 0.5) * 0.3)); p.set(f.x, f.y, f.z); sc.set(s, s, s);
      mm.compose(p, q, sc); im.setMatrixAt(i, mm);
      let col: V3, phase: number;
      if (bench) { const bs = benchSeats[i - picked.length]; col = lin(bs.team ? away.color1 : home.color1); phase = bs.team ? 0.905 + rnd() * 0.09 : rnd() * 0.89; }
      else { const awayFan = rnd() < 0.07; phase = awayFan ? 0.905 + rnd() * 0.09 : rnd() * 0.89; const pal = awayFan ? awayPal : palette; col = pal[Math.floor(rnd() * pal.length)]; col = [col[0] * dim, col[1] * dim, col[2] * dim]; }
      iC1.set(col, i * 3); ph[i] = phase;
    }
    fg.setAttribute('iC1', new THREE.InstancedBufferAttribute(iC1, 3));
    fg.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.matrixAutoUpdate = false;
    group.add(im);
    // dim the heads with the hall too
    const colAttr = fg.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < colAttr.count; i++) colAttr.setXYZ(i, colAttr.getX(i) * dim, colAttr.getY(i) * dim, colAttr.getZ(i) * dim);
  }

  group.updateMatrixWorld(true);
  for (const o of group.children) if (!(o as THREE.Mesh).matrixAutoUpdate) o.updateMatrix();

  return {
    group, dims: d, crowd, fans, setScore,
    setLamp(end, on) { const i = end < 0 ? 0 : 1; lampMats[i].color.setHex(on ? 0xff3524 : 0x4a0d10); halos[i].visible = on; },
    setNet(end, bulge) { const i = end < 0 ? 0 : 1, e = end < 0 ? -1 : 1; nets[i].scale.set(e * (1 + bulge * 0.3), 1 + bulge * 0.04, 1 + bulge * 0.05); },
    dispose() { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose(); group.clear(); },
  };
}
