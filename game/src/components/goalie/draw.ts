// Canvas art for «Вратарь» / «Буллиты»: the arena behind the net, the net in perspective, the goalie built from the
// very shapes the engine tests, the puck with its shadow and a short trail, the shooter's stick. Everything is drawn
// in logical units (the stage is SCENE_H tall); `px` is one CSS pixel in those units, so strokes stay 1.5–2 px on any
// phone. The arena and the net are drawn once into layers; a frame only draws the goalie, the puck and the stick.
import {
  BAR_Y, GOALIE_Z, NET, POST_X, PUCK_R, RELEASE_Z, SCENE_H, project, type Body, type Cam, type Part, type PartId, type Pt,
} from './engine';

type Ctx = CanvasRenderingContext2D;
const C = {
  navy: '#0b1428', ink: '#0c1730', blue: '#2453c7', blueDark: '#183a94', blueLine: '#1f4fbf', yellow: '#f2c14e',
  white: '#f7f9fc', pad2: '#dfe6f1', line: '#b9c5da', red: '#d6455a', post: '#d8323d', ice: '#eef4fb', ice2: '#f7fafe',
  crease: '#cfe2f8',
};

// ---- small helpers ---------------------------------------------------------------------------------------------------
function roundPoly(ctx: Ctx, pts: Pt[], r: number) {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const l1 = Math.hypot(p1.x - p0.x, p1.y - p0.y), l2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const a = { x: p1.x + (p0.x - p1.x) * rr / (l1 || 1), y: p1.y + (p0.y - p1.y) * rr / (l1 || 1) };
    if (i === 0) ctx.moveTo(a.x, a.y); else ctx.lineTo(a.x, a.y);
    ctx.arcTo(p1.x, p1.y, p2.x, p2.y, rr);
  }
  ctx.closePath();
}
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Maps the goalie's plane (cm) to the screen. */
export function plane(cam: Cam, z = GOALIE_Z) {
  const o = project(cam, 0, 0, z);
  return { s: o.s, map: (p: Pt): Pt => ({ x: cam.cx + o.s * p.x, y: o.y - o.s * p.y }) };
}

// ---- the arena (drawn once) ------------------------------------------------------------------------------------------
const BOARDS_Z = -350;
export function drawArena(ctx: Ctx, cam: Cam, W: number, px: number) {
  const P = (x: number, y: number, z: number) => project(cam, x, y, z);
  const boardTop = P(0, 107, BOARDS_Z).y, boardBase = P(0, 0, BOARDS_Z).y;
  // the stands: deep navy, a few rows of faint heads, a soft light from above
  const sky = ctx.createLinearGradient(0, 0, 0, boardTop);
  sky.addColorStop(0, '#0d1830'); sky.addColorStop(1, '#1d2f57');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, boardTop + 1);
  const r = rng(7);
  const rows = Math.max(2, Math.floor((boardTop - 6) / 7));
  for (let row = 0; row < rows; row++) {
    const y = 4 + row * 7;
    for (let x = 3 + (row % 2) * 4; x < W; x += 7.5) {
      const a = 0.08 + r() * 0.22;
      ctx.fillStyle = r() < 0.18 ? `rgba(242, 193, 78, ${a})` : r() < 0.4 ? `rgba(120, 160, 255, ${a})` : `rgba(220, 230, 250, ${a})`;
      ctx.beginPath(); ctx.arc(x + r() * 2, y + r() * 2, 1.3 * px + r() * 0.6 * px, 0, Math.PI * 2); ctx.fill();
    }
  }
  // the glass: a lighter veil with thin stanchions and one long reflection
  const glassTop = Math.max(0, boardTop - 46);
  ctx.fillStyle = 'rgba(190, 215, 255, 0.07)'; ctx.fillRect(0, glassTop, W, boardTop - glassTop);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'; ctx.lineWidth = px;
  for (let x = -600; x <= 600; x += 152) { const sx = P(x, 0, BOARDS_Z).x; ctx.beginPath(); ctx.moveTo(sx, glassTop); ctx.lineTo(sx, boardTop); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'; ctx.lineWidth = 6 * px;
  ctx.beginPath(); ctx.moveTo(W * 0.62, glassTop); ctx.lineTo(W * 0.52, boardTop); ctx.stroke();
  // the goal lamp above the glass
  const lamp = lampAt(cam);
  ctx.fillStyle = '#3a1218'; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = px;
  ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  // the boards: white, an ad band, a navy kick plate, a thin rail on top
  const bg = ctx.createLinearGradient(0, boardTop, 0, boardBase);
  bg.addColorStop(0, '#f4f7fb'); bg.addColorStop(1, '#d9e2ee');
  ctx.fillStyle = bg; ctx.fillRect(0, boardTop, W, boardBase - boardTop);
  const band0 = P(0, 78, BOARDS_Z).y, band1 = P(0, 52, BOARDS_Z).y;
  ctx.fillStyle = '#14213d'; ctx.fillRect(0, band0, W, band1 - band0);
  ctx.fillStyle = C.yellow; ctx.fillRect(0, band1 - 1.5 * px, W, 1.5 * px);
  ctx.font = `600 ${Math.round((band1 - band0) * 0.62)}px Oswald, 'Arial Narrow', sans-serif`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const words = ['ASA ACADEMY', 'ASA GAME'];
  for (let i = -3, n = 0; i <= 3; i++, n++) {
    const sx = cam.cx + i * 118;
    ctx.fillStyle = n % 2 ? C.yellow : '#e8eefb';
    ctx.fillText(words[(i + 3) % 2], sx, (band0 + band1) / 2 + 0.5);
  }
  const kick = P(0, 13, BOARDS_Z).y;
  ctx.fillStyle = '#1b2c52'; ctx.fillRect(0, kick, W, boardBase - kick);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, boardTop - 2.5 * px, W, 2.5 * px);
  ctx.fillStyle = 'rgba(12, 23, 48, .35)'; ctx.fillRect(0, boardTop, W, px);

  // the ice: cool white, the boards' reflection under them, a light pool in the slot
  const ig = ctx.createLinearGradient(0, boardBase, 0, SCENE_H);
  ig.addColorStop(0, '#dde7f4'); ig.addColorStop(0.25, C.ice); ig.addColorStop(1, C.ice2);
  ctx.fillStyle = ig; ctx.fillRect(0, boardBase, W, SCENE_H - boardBase);
  const refl = ctx.createLinearGradient(0, boardBase, 0, boardBase + 26);
  refl.addColorStop(0, 'rgba(27, 44, 82, .22)'); refl.addColorStop(1, 'rgba(27, 44, 82, 0)');
  ctx.fillStyle = refl; ctx.fillRect(0, boardBase, W, 26);
  const pool = ctx.createRadialGradient(cam.cx, P(0, 0, 260).y, 10, cam.cx, P(0, 0, 260).y, W * 0.75);
  pool.addColorStop(0, 'rgba(255, 255, 255, .7)'); pool.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = pool; ctx.fillRect(0, boardBase, W, SCENE_H - boardBase);

  // skate scratches: faint, mostly in the crease and the slot
  ctx.strokeStyle = 'rgba(140, 160, 195, .22)'; ctx.lineWidth = 0.8 * px;
  for (let i = 0; i < 34; i++) {
    const x = (r() - 0.5) * 420, z = 10 + r() * 560, len = 30 + r() * 90, ang = (r() - 0.5) * 1.6;
    const a = P(x, 0, z), b = P(x + Math.cos(ang) * len, 0, z + Math.sin(ang) * len * 0.5);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 2, b.x, b.y); ctx.stroke();
  }
  // the goal line across the rink, the crease in front of the net
  const gl0 = P(-900, 0, 0), gl1 = P(900, 0, 0);
  ctx.strokeStyle = C.red; ctx.lineWidth = 2 * px;
  ctx.beginPath(); ctx.moveTo(gl0.x, gl0.y); ctx.lineTo(gl1.x, gl1.y); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI * i / 40, q = P(Math.cos(a) * 183, 0, Math.sin(a) * 140);
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(160, 200, 245, .45)'; ctx.fill();
  ctx.strokeStyle = C.red; ctx.lineWidth = 1.6 * px; ctx.stroke();
  // the crease's small marks
  for (const sx of [-1, 1]) {
    const a = P(sx * 122, 0, 112), b = P(sx * 122, 0, 128), c = P(sx * 108, 0, 112);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // a soft vignette keeps the eye in the middle
  const v = ctx.createRadialGradient(cam.cx, SCENE_H * 0.55, SCENE_H * 0.35, cam.cx, SCENE_H * 0.55, SCENE_H * 0.85);
  v.addColorStop(0, 'rgba(11, 20, 40, 0)'); v.addColorStop(1, 'rgba(11, 20, 40, .16)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, SCENE_H);

  drawNetBack(ctx, cam, px);
}

// The net: a back made of the base frame (on the ice, 112 cm deep) and the top shelf (45 cm deep), meshed between.
const netBase = (u: number) => ({ x: u * POST_X * (1 + 0.1 * (1 - u * u)), z: -112 * (1 - Math.pow(Math.abs(u), 2.6)) });
const netTop = (u: number) => ({ x: u * POST_X, z: -45 * (1 - Math.pow(Math.abs(u), 4)) });
function drawNetBack(ctx: Ctx, cam: Cam, px: number) {
  const P = (x: number, y: number, z: number) => project(cam, x, y, z);
  const N = 24;
  // the shadow of the net on the ice
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N, b = netBase(u), q = P(b.x * 1.04, 0, b.z - 6); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }
  ctx.closePath(); ctx.fillStyle = 'rgba(16, 32, 70, .16)'; ctx.fill();
  // the inside: a little darker toward the floor, so the net reads as a hollow
  const top = Array.from({ length: N + 1 }, (_, i) => { const u = -1 + 2 * i / N, t = netTop(u); return P(t.x, NET.height, t.z); });
  const base = Array.from({ length: N + 1 }, (_, i) => { const u = -1 + 2 * i / N, b = netBase(u); return P(b.x, 0, b.z); });
  ctx.beginPath(); top.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); [...base].reverse().forEach(q => ctx.lineTo(q.x, q.y)); ctx.closePath();
  const ig = ctx.createLinearGradient(0, top[N / 2].y, 0, base[N / 2].y);
  ig.addColorStop(0, 'rgba(20, 40, 85, .10)'); ig.addColorStop(1, 'rgba(20, 40, 85, .24)');
  ctx.fillStyle = ig; ctx.fill();
  // the mesh
  ctx.strokeStyle = 'rgba(70, 92, 135, .38)'; ctx.lineWidth = 0.75 * px;
  ctx.beginPath();
  const M = 22;
  for (let i = 0; i <= M; i++) {
    const u = -1 + 2 * i / M, t = netTop(u), b = netBase(u);
    const a = P(t.x, NET.height, t.z), c = P(b.x, 0, b.z);
    ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y);
  }
  for (let j = 1; j < 9; j++) {
    const v = j / 9;
    for (let i = 0; i <= N; i++) {
      const u = -1 + 2 * i / N, t = netTop(u), b = netBase(u);
      const q = P(t.x + (b.x - t.x) * v, NET.height * (1 - v), t.z + (b.z - t.z) * v);
      if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
    }
  }
  // the top shelf, from the crossbar back
  for (let j = 1; j < 4; j++) {
    const v = j / 4;
    for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N, t = netTop(u), q = P(t.x, NET.height, t.z * v); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }
  }
  ctx.stroke();
  // the white padded base frame and the upper back bar
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(12, 23, 48, .35)'; ctx.lineWidth = 3.4 * px;
  ctx.beginPath(); base.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y + 0.6 * px) : ctx.moveTo(q.x, q.y + 0.6 * px))); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4 * px;
  ctx.beginPath(); base.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 25, 35, .8)'; ctx.lineWidth = 1.6 * px;
  ctx.beginPath(); top.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
}

/** The posts and the crossbar: in front of the net and of a puck inside it, behind the goalie. */
export function drawFrame(ctx: Ctx, cam: Cam, px: number) {
  const P = (x: number, y: number, z: number) => project(cam, x, y, z);
  const r = NET.postR;
  for (const sx of [-1, 1]) {
    const a = P(sx * POST_X - r, BAR_Y, 0), b = P(sx * POST_X + r, 0, 0);
    const g = ctx.createLinearGradient(a.x, 0, b.x, 0);
    g.addColorStop(0, '#8a1018'); g.addColorStop(0.35, C.post); g.addColorStop(0.55, '#ff8f94'); g.addColorStop(0.75, '#c4202a'); g.addColorStop(1, '#73101a');
    ctx.fillStyle = g; ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.fillStyle = 'rgba(12, 23, 48, .45)'; ctx.fillRect(a.x - 0.5 * px, b.y - 1.5 * px, b.x - a.x + px, 1.5 * px);
  }
  const a = P(-POST_X - r, BAR_Y + r, 0), b = P(POST_X + r, BAR_Y - r, 0);
  const g = ctx.createLinearGradient(0, a.y, 0, b.y);
  g.addColorStop(0, '#8a1018'); g.addColorStop(0.4, '#ff8f94'); g.addColorStop(0.6, C.post); g.addColorStop(1, '#73101a');
  ctx.fillStyle = g; ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  // the post's shadow on the ice
  ctx.fillStyle = 'rgba(16, 32, 70, .25)';
  for (const sx of [-1, 1]) { const q = P(sx * POST_X, 0, 0); ctx.beginPath(); ctx.ellipse(q.x, q.y, 4.5, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
}

/** The goal lamp, lit. */
const lampAt = (cam: Cam) => ({ x: cam.cx, y: Math.max(9, project(cam, 0, 107, BOARDS_Z).y - 48) });
export function drawLamp(ctx: Ctx, cam: Cam, k: number) {
  const { x, y } = lampAt(cam);
  const g = ctx.createRadialGradient(x, y, 1, x, y, 46);
  g.addColorStop(0, `rgba(255, 70, 80, ${0.75 * k})`); g.addColorStop(1, 'rgba(255, 70, 80, 0)');
  ctx.fillStyle = g; ctx.fillRect(x - 46, 0, 92, y + 46);
  ctx.fillStyle = `rgba(255, 90, 100, ${k})`;
  ctx.beginPath(); ctx.arc(x, y, 6, Math.PI, 0); ctx.closePath(); ctx.fill();
}

// ---- the goalie ------------------------------------------------------------------------------------------------------
const partOf = (b: Body, id: PartId) => b.parts.find(p => p.id === id)!;
const polyPts = (p: Part) => (p.kind === 'poly' ? p.pts : []);

export type Look = { jersey: string; jerseyDark: string; trim: string };
export const HOME_LOOK: Look = { jersey: C.blue, jerseyDark: C.blueDark, trim: C.yellow };
export const AWAY_LOOK: Look = { jersey: '#c8364f', jerseyDark: '#8f2036', trim: '#f7f9fc' };

/** The goalie, front view. `flash` outlines the part that made the save; `alpha` its strength. */
export function drawGoalie(ctx: Ctx, cam: Cam, b: Body, px: number, look: Look, flash?: { part: PartId; color: string; alpha: number }) {
  const { s, map } = plane(cam);
  const M = (pts: Pt[]) => pts.map(map);
  const lw = 1.5 * px, ink = 'rgba(12, 23, 48, .92)';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // contact shadow on the ice
  const padL = polyPts(partOf(b, 'padL')), padR = polyPts(partOf(b, 'padR'));
  const minX = Math.min(...padL.map(p => p.x)), maxX = Math.max(...padR.map(p => p.x));
  const sh = map({ x: (minX + maxX) / 2, y: 0 });
  const sg = ctx.createRadialGradient(sh.x, sh.y, 2, sh.x, sh.y, (maxX - minX) * s * 0.62);
  sg.addColorStop(0, 'rgba(12, 28, 64, .30)'); sg.addColorStop(1, 'rgba(12, 28, 64, 0)');
  ctx.save(); ctx.translate(sh.x, sh.y); ctx.scale(1, 0.16); ctx.translate(-sh.x, -sh.y);
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sh.x, sh.y, (maxX - minX) * s * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  const capsule = (p: Part, fill: string) => {
    if (p.kind !== 'capsule') return;
    const a = map(p.a), c = map(p.b);
    ctx.strokeStyle = ink; ctx.lineWidth = 2 * p.r * s + 2 * lw;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    ctx.strokeStyle = fill; ctx.lineWidth = 2 * p.r * s;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  };
  const shape = (pts: Pt[], fill: string | CanvasGradient, r = 3) => {
    roundPoly(ctx, M(pts), r * s);
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
  };

  // arms behind the chest
  capsule(partOf(b, 'armL'), look.jersey);
  capsule(partOf(b, 'armR'), look.jersey);

  // chest and jersey
  const chest = polyPts(partOf(b, 'body'));
  const cTop = map(chest[3]).y, cBot = map(chest[0]).y;
  const jg = ctx.createLinearGradient(0, cTop, 0, cBot);
  jg.addColorStop(0, look.jersey); jg.addColorStop(1, look.jerseyDark);
  shape(chest, jg, 5);
  {
    const [bl, br, , tr, tl] = chest;
    const mid = { x: (tl.x + tr.x) / 2, y: tl.y };
    ctx.strokeStyle = look.trim; ctx.lineWidth = 1.8 * px;
    const n0 = map({ x: tl.x + 6, y: tl.y - 0.5 }), n1 = map({ x: mid.x, y: mid.y - 11 }), n2 = map({ x: tr.x - 6, y: tr.y - 0.5 });
    ctx.beginPath(); ctx.moveTo(n0.x, n0.y); ctx.lineTo(n1.x, n1.y); ctx.lineTo(n2.x, n2.y); ctx.stroke();
    for (const [h, col, w] of [[0.16, look.trim, 2.4], [0.25, '#ffffff', 1.4]] as const) {
      const a = map(lerp(bl, chest[5], h)), c = map(lerp(br, chest[2], h));
      ctx.strokeStyle = col; ctx.lineWidth = w * px; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    }
    // crest
    const cr = map({ x: mid.x, y: (bl.y + tl.y) / 2 + 3 });
    ctx.fillStyle = look.trim; ctx.beginPath(); ctx.arc(cr.x, cr.y, 6.5 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = px; ctx.stroke();
    ctx.fillStyle = look.jerseyDark; ctx.font = `700 ${Math.max(5, 7 * s).toFixed(1)}px Oswald, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A', cr.x, cr.y + 0.3);
  }

  // pants
  const pants = polyPts(partOf(b, 'pants'));
  shape(pants, '#13234a', 4);
  {
    const a = map(lerp(pants[3], pants[2], 0.5)), c = map(lerp(pants[0], pants[1], 0.5));
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = px; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    const t0 = map(pants[3]), t1 = map(pants[2]);
    ctx.strokeStyle = look.trim; ctx.lineWidth = 1.4 * px; ctx.beginPath(); ctx.moveTo(t0.x, t0.y + 2.5 * px); ctx.lineTo(t1.x, t1.y + 2.5 * px); ctx.stroke();
  }

  // pads: white, a knee roll, two channels, a blue band and a gold line, the boot at the toe
  for (const pad of [padL, padR]) {
    const [A, B, Cc, D, E, F] = pad;
    const gA = map(lerp(A, F, 0.5)), gB = map(lerp(B, Cc, 0.5));
    const pg = ctx.createLinearGradient(gA.x, gA.y, gB.x, gB.y);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.65, C.white); pg.addColorStop(1, C.pad2);
    shape(pad, pg, 4);
    const outerAt = (t: number) => lerp(A, F, t), innerAt = (t: number) => lerp(B, Cc, t);
    const seg = (p: Pt, q: Pt, col: string, w: number) => { const a = map(p), c = map(q); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); };
    // knee roll
    seg(outerAt(0.9), innerAt(0.86), C.line, px);
    // the band and the line across the pad
    const band = [outerAt(0.52), innerAt(0.5), innerAt(0.6), outerAt(0.62)];
    ctx.fillStyle = C.blueLine; ctx.beginPath(); M(band).forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.fill();
    seg(outerAt(0.69), innerAt(0.67), look === HOME_LOOK ? C.yellow : C.red, 1.6 * px);
    // channels along the pad
    for (const t of [0.36, 0.66]) seg(lerp(A, B, t), lerp(outerAt(0.9), innerAt(0.86), t), 'rgba(160, 175, 205, .55)', 0.8 * px);
    // the boot at the toe
    seg(lerp(A, F, 0.05), lerp(B, Cc, 0.05), 'rgba(120, 135, 165, .5)', px);
    void D; void E;
  }
  // skate blades under standing pads
  if (b.fiveHole) {
    ctx.strokeStyle = 'rgba(40, 52, 78, .85)'; ctx.lineWidth = 1.3 * px;
    for (const pad of [padL, padR]) { const a = map({ x: pad[0].x + 4, y: -0.6 }), c = map({ x: pad[1].x - 2, y: -0.6 }); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
  }

  // the stick: paddle and blade in front of the pads, the shaft up to the blocker hand
  const paddle = partOf(b, 'paddle'), blade = polyPts(partOf(b, 'stick')), blocker = polyPts(partOf(b, 'blocker'));
  if (paddle.kind === 'capsule') {
    const hand = lerp(blocker[0], blocker[1], 0.5);
    const a = map(paddle.b), h = map(hand);
    ctx.strokeStyle = ink; ctx.lineWidth = 3 * s + 2 * lw; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(h.x, h.y); ctx.stroke();
    ctx.strokeStyle = '#2a3247'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(h.x, h.y); ctx.stroke();
    capsule(paddle, '#1f2638');
    const p0 = map(lerp(paddle.a, paddle.b, 0.25)), p1 = map(lerp(paddle.a, paddle.b, 0.8));
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2 * px; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  shape(blade, '#1b2130', 1.5);
  {
    const t0 = map(lerp(blade[0], blade[1], 0.35)), t1 = map(lerp(blade[0], blade[1], 0.8));
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.2 * px;
    ctx.beginPath(); ctx.moveTo(t0.x, t0.y - 2 * px); ctx.lineTo(t1.x, t1.y - 2 * px); ctx.stroke();
  }

  // blocker: a white board with a blue face and the hand behind it
  shape(blocker, C.white, 3);
  {
    const inner = blocker.map(p => lerp(p, lerp(blocker[0], blocker[2], 0.5), 0.28));
    roundPoly(ctx, M(inner), 2 * s); ctx.strokeStyle = C.blueLine; ctx.lineWidth = 1.4 * px; ctx.stroke();
    const t0 = map(lerp(blocker[3], blocker[0], 0.18)), t1 = map(lerp(blocker[2], blocker[1], 0.18));
    ctx.strokeStyle = look.trim === C.yellow ? C.yellow : C.red; ctx.lineWidth = 1.6 * px; ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.stroke();
  }
  // catching glove: white, blue cuff, the pocket and the web
  const glove = polyPts(partOf(b, 'glove'));
  {
    const gc = glove.reduce((a, p) => ({ x: a.x + p.x / glove.length, y: a.y + p.y / glove.length }), { x: 0, y: 0 });
    const g0 = map({ x: gc.x - 10, y: gc.y + 12 }), g1 = map({ x: gc.x + 10, y: gc.y - 12 });
    const gg = ctx.createLinearGradient(g0.x, g0.y, g1.x, g1.y);
    gg.addColorStop(0, '#ffffff'); gg.addColorStop(1, '#d7deea');
    shape(glove, gg, 5);
    const cuff = [glove[0], glove[1], lerp(glove[1], glove[2], 0.35), lerp(glove[0], glove[5], 0.35)];
    roundPoly(ctx, M(cuff), 2 * s); ctx.fillStyle = C.blueLine; ctx.fill();
    const pc = map({ x: gc.x + 1, y: gc.y + 2 });
    ctx.fillStyle = 'rgba(160, 175, 205, .55)'; ctx.beginPath(); ctx.ellipse(pc.x, pc.y, 6 * s, 7.5 * s, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(80, 95, 130, .7)'; ctx.lineWidth = 0.8 * px;
    const w0 = map({ x: gc.x + 6, y: gc.y + 12 }), w1 = map({ x: gc.x + 13, y: gc.y + 4 });
    ctx.beginPath(); ctx.moveTo(w0.x, w0.y); ctx.lineTo(w1.x, w1.y); ctx.moveTo(w0.x + 2 * s, w0.y + 4 * s); ctx.lineTo(w1.x - 2 * s, w1.y + 5 * s); ctx.stroke();
  }

  // the mask: white shell, team stripe, a dark cage with thin bars, the throat guard
  const mask = partOf(b, 'mask');
  if (mask.kind === 'circle') {
    const c = map(mask.c), r = mask.r * s;
    const tg = [map({ x: mask.c.x - 5, y: mask.c.y - 10 }), map({ x: mask.c.x + 5, y: mask.c.y - 10 }), map({ x: mask.c.x + 4, y: mask.c.y - 16 }), map({ x: mask.c.x - 4, y: mask.c.y - 16 })];
    ctx.beginPath(); tg.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
    ctx.fillStyle = '#e6ebf3'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
    const mg = ctx.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.1, c.x, c.y, r * 1.1);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(1, '#c9d2e2');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 0.92, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
    ctx.strokeStyle = look.jersey; ctx.lineWidth = 2.2 * px;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 0.66, r * 0.72, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    // cage
    const cw = r * 1.05, ch = r * 0.95, cx0 = c.x - cw / 2, cy0 = c.y - ch * 0.08;
    roundPoly(ctx, [{ x: cx0, y: cy0 }, { x: cx0 + cw, y: cy0 }, { x: cx0 + cw * 0.9, y: cy0 + ch }, { x: cx0 + cw * 0.1, y: cy0 + ch }], 2.5 * s);
    ctx.fillStyle = 'rgba(18, 26, 44, .9)'; ctx.fill();
    ctx.strokeStyle = 'rgba(205, 214, 230, .95)'; ctx.lineWidth = 0.9 * px; ctx.stroke();
    ctx.beginPath();
    for (const t of [0.3, 0.5, 0.7]) { ctx.moveTo(cx0 + cw * t, cy0); ctx.lineTo(cx0 + cw * (0.1 + 0.8 * t), cy0 + ch); }
    ctx.moveTo(cx0 + cw * 0.04, cy0 + ch * 0.42); ctx.lineTo(cx0 + cw * 0.96, cy0 + ch * 0.42);
    ctx.stroke();
  }

  if (flash && flash.alpha > 0.01) {
    const p = partOf(b, flash.part);
    ctx.globalAlpha = flash.alpha; ctx.strokeStyle = flash.color; ctx.lineWidth = 2.4 * px;
    if (p.kind === 'poly') { roundPoly(ctx, M(p.pts), 3 * s); ctx.stroke(); }
    else if (p.kind === 'circle') { const c = map(p.c); ctx.beginPath(); ctx.arc(c.x, c.y, p.r * s + 1.5 * px, 0, Math.PI * 2); ctx.stroke(); }
    else { const a = map(p.a), c = map(p.b); ctx.lineWidth = 2 * p.r * s + 4 * px; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}

// ---- the puck --------------------------------------------------------------------------------------------------------
export function drawPuckShadow(ctx: Ctx, cam: Cam, x: number, y: number, z: number) {
  const q = project(cam, x, 0, z);
  const r = PUCK_R * q.s * (1 + Math.min(y, 120) / 160);
  const a = 0.28 * (1 - Math.min(y / 150, 0.75));
  ctx.fillStyle = `rgba(12, 28, 64, ${a.toFixed(3)})`;
  ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
}
export function drawPuck(ctx: Ctx, cam: Cam, x: number, y: number, z: number, px: number) {
  const q = project(cam, x, y + 1.27, z);
  const rx = PUCK_R * q.s, d = cam.zc - z;
  const tilt = Math.max(0.16, Math.min(0.5, Math.abs(cam.h - y) / d * 1.6));
  const ry = rx * tilt, th = 2.54 * q.s * 0.95;
  const above = cam.h >= y;
  const topY = above ? q.y - th / 2 : q.y + th / 2, botY = above ? q.y + th / 2 : q.y - th / 2;
  ctx.fillStyle = '#07080b';
  ctx.beginPath(); ctx.ellipse(q.x, botY, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(q.x - rx, Math.min(topY, botY), rx * 2, th);
  ctx.fillStyle = '#2b3039';
  ctx.beginPath(); ctx.ellipse(q.x, topY, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  if (rx > 4) { ctx.strokeStyle = 'rgba(120, 130, 150, .55)'; ctx.lineWidth = 0.8 * px; ctx.beginPath(); ctx.ellipse(q.x, topY, rx * 0.7, ry * 0.7, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.8 * px;
  ctx.beginPath(); ctx.ellipse(q.x, topY, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
}
/** A short tapered trail behind the puck: screen points, oldest first. */
export function drawTrail(ctx: Ctx, pts: { x: number; y: number; w: number }[]) {
  if (pts.length < 2) return;
  ctx.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const t = i / (pts.length - 1);
    ctx.strokeStyle = `rgba(28, 44, 82, ${(0.32 * t).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.6, pts[i].w * (0.25 + 0.75 * t));
    ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
  }
}

// ---- the shooter's stick ----------------------------------------------------------------------------------------------
/**
 * The stick of whoever shoots, seen from behind the shooter: the blade at the puck, the shaft out of the frame to the
 * lower right. `lift` 0…1 is the backswing (0 on the ice, 1 a full slap-shot lift), `follow` 0…1 the follow-through,
 * `face` −1…1 turns the blade toward a side. One shooter for both sides of the game.
 */
export function drawStick(ctx: Ctx, cam: Cam, x: number, lift: number, follow: number, face: number, px: number, look: Look) {
  const q = project(cam, x, 0, RELEASE_Z);
  // seen from the shooter's eyes: the shaft runs down to his hands; a wind-up pulls the blade back along it and
  // opens it (the bigger the pull, the higher the shot), the release snaps it through the puck toward the target
  const pivot = { x: q.x + 158, y: q.y + 150 };
  const ang = (lift * 9 - follow * 10 + face * follow * 6) * Math.PI / 180;
  const off = { x: lift * 44 - follow * (8 + face * 10), y: lift * 30 - follow * 12 };
  const rot = (p: Pt): Pt => {
    const dx = p.x - pivot.x, dy = p.y - pivot.y;
    return { x: pivot.x + off.x + dx * Math.cos(ang) - dy * Math.sin(ang), y: pivot.y + off.y + dx * Math.sin(ang) + dy * Math.cos(ang) };
  };
  const bx = q.x + 4, by = q.y + 7;
  const tilt = face * 4;
  const blade = [
    { x: bx - 30, y: by - 3 + tilt }, { x: bx + 14, y: by - 5 - tilt * 0.3 }, { x: bx + 22, y: by - 2 },
    { x: bx + 20, y: by + 6 }, { x: bx - 26, y: by + 5 + tilt }, { x: bx - 32, y: by + 2 + tilt },
  ].map(rot);
  const raise = lift * 14;                                 // the blade leaves the ice
  for (const p of blade) p.y -= raise;
  const heel = rot({ x: bx + 17, y: by + 1 }); heel.y -= raise;
  const top = rot({ x: pivot.x + 40, y: pivot.y + 30 });
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // shaft
  ctx.strokeStyle = 'rgba(12, 23, 48, .95)'; ctx.lineWidth = 8.5;
  ctx.beginPath(); ctx.moveTo(heel.x, heel.y); ctx.lineTo(top.x, top.y); ctx.stroke();
  ctx.strokeStyle = '#2b3349'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(heel.x, heel.y); ctx.lineTo(top.x, top.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2 * px;
  ctx.beginPath(); ctx.moveTo(heel.x + 1, heel.y - 2); ctx.lineTo(top.x + 1, top.y - 2); ctx.stroke();
  // a band of colour on the shaft, the hands' tape
  const m0 = lerp(heel, top, 0.42), m1 = lerp(heel, top, 0.5);
  ctx.strokeStyle = look.jersey; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.lineTo(m1.x, m1.y); ctx.stroke();
  // blade, and its shadow on the ice once it is lifted
  if (lift > 0.05) {
    const sh = blade.map(p => ({ x: p.x, y: p.y + raise + 3 }));
    roundPoly(ctx, sh, 3); ctx.fillStyle = `rgba(12, 28, 64, ${(0.16 * Math.min(1, lift * 2)).toFixed(3)})`; ctx.fill();
  }
  roundPoly(ctx, blade, 3);
  ctx.fillStyle = '#161b27'; ctx.fill();
  ctx.strokeStyle = 'rgba(12, 23, 48, .95)'; ctx.lineWidth = 1.2 * px; ctx.stroke();
  const t0 = lerp(blade[0], blade[1], 0.3), t1 = lerp(blade[0], blade[1], 0.75), t2 = lerp(blade[5], blade[4], 0.3), t3 = lerp(blade[5], blade[4], 0.75);
  ctx.fillStyle = 'rgba(245, 247, 252, .92)';
  ctx.beginPath(); ctx.moveTo(t0.x, t0.y + 1.5); ctx.lineTo(t1.x, t1.y + 1.5); ctx.lineTo(t3.x, t3.y - 1.5); ctx.lineTo(t2.x, t2.y - 1.5); ctx.closePath(); ctx.fill();
}

/** The mark of where the puck went: a thin ring, a dot, an expanding pulse. */
export function drawMarker(ctx: Ctx, p: Pt, color: string, age: number, px: number, motion: boolean) {
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineWidth = 2 * px;
  ctx.beginPath(); ctx.arc(p.x, p.y, 9 * px, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x, p.y, 2.2 * px, 0, Math.PI * 2); ctx.fill();
  if (motion && age < 520) {
    const k = age / 520;
    ctx.globalAlpha = 1 - k; ctx.lineWidth = 1.5 * px;
    ctx.beginPath(); ctx.arc(p.x, p.y, (9 + 18 * k) * px, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** The aim of a shootout swipe: a dotted path from the puck to a reticle. */
export function drawAim(ctx: Ctx, from: Pt, to: Pt, valid: boolean, power: number, px: number) {
  ctx.lineCap = 'round';
  const c = { x: from.x + (to.x - from.x) * 0.25, y: from.y + (to.y - from.y) * 0.55 };
  ctx.setLineDash([1.5 * px, 8 * px]);
  ctx.strokeStyle = valid ? 'rgba(255, 255, 255, .95)' : 'rgba(255, 255, 255, .45)'; ctx.lineWidth = 2.5 * px;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.quadraticCurveTo(c.x, c.y, to.x, to.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(12, 23, 48, .35)'; ctx.lineWidth = 1 * px;
  ctx.setLineDash([]);
  if (!valid) return;
  const col = power > 0.66 ? '#ff7a45' : power > 0.33 ? '#ffd65a' : '#8fb4ff';
  ctx.strokeStyle = col; ctx.lineWidth = 2 * px;
  ctx.beginPath(); ctx.arc(to.x, to.y, 11 * px, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x, to.y - 16 * px); ctx.lineTo(to.x, to.y - 7 * px); ctx.moveTo(to.x, to.y + 7 * px); ctx.lineTo(to.x, to.y + 16 * px);
  ctx.moveTo(to.x - 16 * px, to.y); ctx.lineTo(to.x - 7 * px, to.y); ctx.moveTo(to.x + 7 * px, to.y); ctx.lineTo(to.x + 16 * px, to.y);
  ctx.stroke();
}

/** The power of a shootout swipe: five thin segments in an arc beside the puck. */
export function drawPower(ctx: Ctx, at: Pt, power: number, px: number) {
  const lit = Math.max(1, Math.ceil(power * 5 - 0.001));
  const cols = ['#8fb4ff', '#a9c2ff', '#ffd65a', '#ff9a3d', '#ff6a3d'];
  ctx.lineCap = 'round'; ctx.lineWidth = 4 * px;
  for (let i = 0; i < 5; i++) {
    const a0 = Math.PI * (1.08 + i * 0.16), a1 = a0 + Math.PI * 0.12;
    ctx.strokeStyle = i < lit ? cols[i] : 'rgba(11, 20, 40, .22)';
    ctx.beginPath(); ctx.arc(at.x, at.y, 34 * px, a0, a1); ctx.stroke();
  }
}
