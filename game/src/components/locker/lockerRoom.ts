// The room itself: a base slab, the floor finish, four walls (each its own group, so the scene can slide the walls between
// the camera and the room down to a kerb, The Sims' cutaway), and the style's own details: trim, lamps, LED lines, frost.
// Cells are 1 × 1; the room spans x 0..w and z 0..d; the back wall is at z = 0, the left wall at x = 0, the front wall at
// z = d, the right wall at x = w.
//
// Hook for other rooms (feat/house): `registerRoomStyle(fn)` adds a style resolver tried before the locker room's own
// styles; `roomStyleFor(kind, c1)` is what the shell uses. A style may bring its own canvases (`paint`), extra geometry
// (`decorate`, e.g. windows and doorways) and turn the hockey life off (`crew: false`, `door: false`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { floorCanvas, wallCanvas, type FloorLook, type WallLook } from './lockerArt';
import { brickCanvas, clubBandCanvas } from './lockerArt7';
import { ROOM_H, plainGeometry, type Collapse, type LightReq, type Pool } from './lockerItems';
import type { MatBank } from './lockerMats';

export type Side = 'back' | 'left' | 'front' | 'right';
export const SIDES: Side[] = ['back', 'left', 'front', 'right'];
export const WALL_T = 0.22;
export const LOW_H = 0.42;
/** How far a cut-away wall slides down: its top ends at the kerb's height. */
export const WALL_DROP = ROOM_H - LOW_H;

export type RoomStyle = {
  upper: WallLook; upperColor: string; lower: WallLook; lowerColor: string; wainscot: number;
  floor: FloorLook; floorColor: string; trim: 'steel' | 'brass' | 'led' | 'frost' | 'gold';
  cut: number; base: number; sky: number; ground: number; lamp: number;
  bg: { day: [string, string]; night: [string, string] };
  /** Own canvases instead of the built-in looks (colour still multiplies them). */
  paint?: { upper?: () => HTMLCanvasElement; lower?: () => HTMLCanvasElement; floor?: () => HTMLCanvasElement };
  /** Extra geometry after the shell is built (windows, doorways, tiles), merged with it. */
  decorate?: (api: ShellApi) => void;
  /** The team life: team mates and the coach (default on). */
  crew?: boolean;
  /** The door to the ice the team walks out through (default on). */
  door?: boolean;
};
/** What a style's `decorate` gets: the shell's groups and the means to add to them. */
export type ShellApi = {
  group: THREE.Group; walls: Record<Side, THREE.Group>; mats: MatBank; w: number; d: number; H: number; c1: string; c2: string;
  lights: LightReq[]; pools: Pool[];
  /** Keeps a geometry for disposal with the shell. */
  own(g: THREE.BufferGeometry): THREE.BufferGeometry;
};

type StyleResolver = (kind: string, c1: string) => RoomStyle | null;
const RESOLVERS: StyleResolver[] = [];
/** Adds a style resolver (tried in the order added, before the locker room's own styles). */
export function registerRoomStyle(fn: StyleResolver) { if (!RESOLVERS.includes(fn)) RESOLVERS.push(fn); }
/** The style of a room kind: a registered one, else the locker room's. */
export function roomStyleFor(kind: string, c1: string): RoomStyle {
  for (const fn of RESOLVERS) { const st = fn(kind, c1); if (st) return st; }
  return roomStyle(kind, c1);
}

export function roomStyle(kind: string, c1: string): RoomStyle {
  switch (kind) {
    case 'retro': return { upper: 'panel', upperColor: '#8a5a33', lower: 'darkboards', lowerColor: '#5a3820', wainscot: 1.0, floor: 'checker', floorColor: '#ffffff', trim: 'brass',
      cut: 0x2a1a10, base: 0x24170e, sky: 0xffd9a0, ground: 0x3a2414, lamp: 0xffc46b, bg: { day: ['#f4e3c8', '#d9bfa0'], night: ['#2a1d16', '#120c09'] } };
    case 'modern': return { upper: 'matte', upperColor: '#30343b', lower: 'matte', lowerColor: '#1d2025', wainscot: 0.9, floor: 'concrete', floorColor: '#6a707a', trim: 'led',
      cut: 0x101215, base: 0x0d0f12, sky: 0xc8ecff, ground: 0x1a2230, lamp: 0xaee9ff, bg: { day: ['#e6ebf0', '#c3ccd6'], night: ['#0f1620', '#05080c'] } };
    case 'ice': return { upper: 'frost', upperColor: '#cfe9f6', lower: 'tiles', lowerColor: '#e6f3fa', wainscot: 1.0, floor: 'frost', floorColor: '#ffffff', trim: 'frost',
      cut: 0x8fb9cf, base: 0x5f8ea3, sky: 0xd8f3ff, ground: 0x5f8ea3, lamp: 0xbfeaff, bg: { day: ['#eef8ff', '#c9e4f3'], night: ['#0e2233', '#06101a'] } };
    case 'nhl': return { upper: 'pro', upperColor: '#1f2738', lower: 'boards', lowerColor: '#7a4f2c', wainscot: 1.15, floor: 'carpet', floorColor: new THREE.Color(c1).multiplyScalar(0.55).getStyle(), trim: 'gold',
      cut: 0x10141c, base: 0x0b0e14, sky: 0xffffff, ground: 0x1d2433, lamp: 0xffffff, bg: { day: ['#e9edf3', '#c4ccd8'], night: ['#111827', '#06080d'] } };
    default: return { upper: 'matte', upperColor: '#b3bdc6', lower: 'boards', lowerColor: '#785c46', wainscot: 1.05, floor: 'rubber', floorColor: '#b8c1ca', trim: 'steel',
      cut: 0x27313c, base: 0x151d27, sky: 0xe3edfa, ground: 0x29313b, lamp: 0xffebd4, bg: { day: ['#243545', '#101925'], night: ['#192332', '#090f18'] } };
  }
}

/** The floor finish from the catalog's floor_* items ('' = the style's own). */
function floorFinish(item: string, style: RoomStyle, c1: string): { look: FloorLook; color: string; rough: number; metal: number; glow: number | null; crest: boolean; bump: number } {
  switch (item) {
    case 'floor_rubber': return { look: 'rubber', color: '#ffffff', rough: 0.92, metal: 0, glow: null, crest: false, bump: 0.9 };
    case 'floor_carpet': return { look: 'carpet', color: new THREE.Color(c1).lerp(new THREE.Color(0x777777), 0.25).getStyle(), rough: 1, metal: 0, glow: null, crest: false, bump: 0.6 };
    case 'floor_parquet': return { look: 'parquet', color: '#ffffff', rough: 0.38, metal: 0.02, glow: null, crest: false, bump: 0.7 };
    case 'floor_crest': return { look: 'carpet', color: new THREE.Color(c1).multiplyScalar(0.5).getStyle(), rough: 1, metal: 0, glow: null, crest: true, bump: 0.6 };
    case 'floor_ice': return { look: 'ice', color: '#ffffff', rough: 0.12, metal: 0.1, glow: 0x3fa9ff, crest: false, bump: 0 };
    // round 7
    case 'l7_floor_concrete': return { look: 'concrete', color: '#8a9099', rough: 0.3, metal: 0.2, glow: null, crest: false, bump: 0.4 };
    case 'l7_floor_checker': return { look: 'checker', color: '#ffffff', rough: 0.35, metal: 0.05, glow: null, crest: false, bump: 0.2 };
    case 'l7_floor_dark_oak': return { look: 'parquet', color: '#7a5a44', rough: 0.34, metal: 0.03, glow: null, crest: false, bump: 0.7 };
    case 'l7_floor_club': return { look: 'rubber', color: new THREE.Color(c1).lerp(new THREE.Color(0xffffff), 0.35).getStyle(), rough: 0.9, metal: 0, glow: null, crest: false, bump: 0.9 };
    default: return { look: style.floor, color: style.floorColor, rough: style.floor === 'concrete' ? 0.4 : style.floor === 'frost' ? 0.2 : 0.8, metal: style.floor === 'concrete' ? 0.15 : 0.02, glow: null, crest: false,
      bump: style.floor === 'carpet' ? 0.6 : style.floor === 'concrete' ? 0.4 : 0.3 };
  }
}

/** Merges the meshes under `root` per material (in root space) and puts the merged meshes in their place. */
export function mergeTree(root: THREE.Object3D, collapse?: Collapse): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const lists = new Map<THREE.Material, { me: THREE.Mesh; color: THREE.Color | null }[]>();
  root.traverse(o => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || Array.isArray(me.material) || me.userData.keep) return;
    for (let a = me.parent; a && a !== root; a = a.parent) if (a.userData.noMerge) return;
    const c = collapse ? collapse(me.material) : { mat: me.material, color: null };
    const l = lists.get(c.mat) ?? []; l.push({ me, color: c.color }); lists.set(c.mat, l);
  });
  const m = new THREE.Matrix4();
  for (const [mat, list] of lists) {
    if (list.length < 2 && list[0].me.material === mat) continue;
    const geos = list.map(({ me, color }) => plainGeometry(me.geometry, m.multiplyMatrices(inv, me.matrixWorld), color));
    const merged = mergeGeometries(geos, false);
    geos.forEach(g => g.dispose());
    if (!merged) continue;
    for (const { me } of list) { me.parent?.remove(me); if (!me.geometry.userData.shared) me.geometry.dispose(); }
    const one = new THREE.Mesh(merged, mat);
    one.matrixAutoUpdate = false;
    root.add(one);
  }
}

/** The wall finishes of round 7 (the room's `wallFinish`): the picture and the colour of the upper wall instead of the style's. */
function wallFinish(id: string | undefined, mats: MatBank, c1: string, c2: string): { tex: THREE.Texture; color: string; rough: number } | null {
  const of = (look: WallLook, color: string, rough = 0.85) => ({ tex: mats.tex(`wall:${look}`, () => wallCanvas(look), true), color, rough });
  switch (id) {
    case 'look_w_block': return of('block', '#e9e2d2');
    case 'look_w_panel': return of('panel', '#a8703f', 0.7);
    case 'look_w_tiles': return of('tiles', '#f4f8fa', 0.3);
    case 'look_w_matte': return of('matte', '#2c3038', 0.75);
    case 'look_w_pro': return of('pro', '#232c40', 0.7);
    case 'look_w_brick': return { tex: mats.tex('wall:brick7', brickCanvas, true), color: '#ffffff', rough: 0.9 };
    case 'look_w_club': return { tex: mats.tex(`wall:club7:${c1}:${c2}`, () => clubBandCanvas(c1, new THREE.Color(c2).getHex() === new THREE.Color(c1).getHex() ? '#f3f1ec' : c2), true), color: '#ffffff', rough: 0.8 };
    default: return null;
  }
}

export type Shell = {
  group: THREE.Group;
  /** The ceiling look of round 7 (beams, trusses, pennants): the scene hides it with the lamps when the camera comes close. */
  ceiling?: THREE.Group;
  /** Each wall in its own group (slid down by the scene when it stands between the camera and the room). */
  walls: Record<Side, THREE.Group>;
  style: RoomStyle;
  lights: LightReq[]; pools: Pool[];
  dispose(): void;
};

const scaleUv = (g: THREE.BufferGeometry, su: number, sv: number) => {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
};

export function buildShell(room: { kind: string; w: number; d: number; wallColor: string; floorItem: string; wallFinish?: string; ceiling?: string }, mats: MatBank, c1: string, c2: string,
  wallHex: string | null, crest: THREE.Texture): Shell {
  const { w, d } = room;
  const H = ROOM_H, T = WALL_T;
  const style = roomStyleFor(room.kind, c1);
  const collapse: Collapse = mt => mats.collapse(mt);
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const lights: LightReq[] = [], pools: Pool[] = [];
  const box = (p: THREE.Object3D, bw: number, bh: number, bd: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(bw, bh, bd); geos.push(g);
    const me = new THREE.Mesh(g, mat); me.position.set(x, y + bh / 2, z); p.add(me); return me;
  };
  const face = (p: THREE.Object3D, fw: number, fh: number, mat: THREE.Material, su: number, sv: number) => {
    const g = scaleUv(new THREE.PlaneGeometry(fw, fh), su, sv); geos.push(g);
    const me = new THREE.Mesh(g, mat); p.add(me); return me;
  };

  // --- the base slab the room stands on
  const baseMat = mats.std(style.base, 0.85, 0.05);
  box(group, w + 2 * T + 0.5, 0.36, d + 2 * T + 0.5, baseMat, w / 2, -0.38, d / 2);
  box(group, w + 2 * T + 0.56, 0.04, d + 2 * T + 0.56, mats.std(style.trim === 'gold' ? 0xc9a44a : style.trim === 'brass' ? 0xb8923d : 0x6c737c, 0.4, 0.6), w / 2, -0.09, d / 2);

  // --- the floor (its picture doubles as its relief: wood grain, tile seams, the pile)
  const fin = floorFinish(room.floorItem, style, c1);
  const floorKey = style.paint?.floor && !room.floorItem ? `floor:custom:${room.kind}` : `floor:${fin.look}`;
  const floorTex = mats.tex(floorKey, style.paint?.floor && !room.floorItem ? style.paint.floor : () => floorCanvas(fin.look), true);
  const floorMat = mats.std(fin.color, fin.rough, fin.metal, { map: floorTex, ...(fin.bump ? { bump: floorTex, bumpScale: fin.bump * 0.035 } : {}), ...(fin.glow != null ? { emissive: fin.glow, ei: 0.22 } : {}) });
  const floor = face(group, w, d, floorMat, w / 2, d / 2);
  floor.rotation.x = -Math.PI / 2; floor.position.set(w / 2, 0, d / 2);
  floor.userData.keep = true;
  if (fin.crest || (room.kind === 'nhl' && !room.floorItem)) {
    const s = Math.min(w, d) * 0.62;
    const cm = mats.pic('crest-floor', crest, 0.95, 0, true);
    const ringMat = mats.std(style.trim === 'gold' ? 0xd9b23c : 0xeeeeee, 0.5, 0.3);
    for (const [r0, r1] of [[0.56, 0.6], [0.63, 0.645]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(s * r0, s * r1, 72), ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.set(w / 2, 0.004, d / 2); group.add(ring); geos.push(ring.geometry);
    }
    const cr = face(group, s * 0.86, s, cm, 1, 1);
    cr.rotation.x = -Math.PI / 2; cr.position.set(w / 2, 0.006, d / 2); cr.userData.keep = true;
  }
  if (fin.crest) {   // the crest carpet: a border band in the second colour with a gold line inside it, all round the room
    const band = mats.std(new THREE.Color(c2).getHex() === 0xffffff ? 0xeeeeee : c2, 1, 0), line = mats.std(0xd9b23c, 0.45, 0.6);
    const strip = (x: number, z: number, sw: number, sd: number, mat: THREE.Material) => box(group, sw, 0.006, sd, mat, x, 0.001, z);
    strip(w / 2, 0.2, w, 0.4, band); strip(w / 2, d - 0.2, w, 0.4, band); strip(0.2, d / 2, 0.4, d - 0.8, band); strip(w - 0.2, d / 2, 0.4, d - 0.8, band);
    strip(w / 2, 0.47, w - 0.9, 0.05, line); strip(w / 2, d - 0.47, w - 0.9, 0.05, line); strip(0.47, d / 2, 0.05, d - 0.9, line); strip(w - 0.47, d / 2, 0.05, d - 0.9, line);
  }
  if (fin.look === 'ice') pools.push({ x: w / 2, z: d / 2, r: Math.max(w, d) * 0.45, color: 0x8fd4ff, k: 0.35 });
  // round 8: the locker room's own floors get the club painted on them, as a rink has: a centre circle with the crest in
  // it and a line all round the room a step in from the walls (the crest carpet and the pro room already have theirs)
  const own = RESOLVERS.every(fn => !fn(room.kind, c1));
  if (own && !fin.crest && room.kind !== 'nhl') {
    const lineCol = new THREE.Color(c1), dark = (lineCol.r + lineCol.g + lineCol.b) / 3 < 0.25;
    const lineMat = mats.std(dark ? 0x2b3140 : c1, 0.9, 0), line2 = mats.std(new THREE.Color(c2).getHex() === new THREE.Color(c1).getHex() ? 0xf3f1ec : c2, 0.9, 0);
    const s = Math.min(w, d) * 0.5;
    for (const [r0, r1, mt] of [[0.885, 0.915, lineMat], [0.94, 0.955, line2]] as const) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(s * r0, s * r1, 64), mt);
      ring.rotation.x = -Math.PI / 2; ring.position.set(w / 2, 0.004, d / 2); group.add(ring); geos.push(ring.geometry);
    }
    const cr = face(group, s * 0.62, s * 0.72, mats.pic('crest-floor-paint', crest, 0.9, 0, true), 1, 1);
    cr.rotation.x = -Math.PI / 2; cr.position.set(w / 2, 0.006, d / 2); cr.userData.keep = true;
    // the line round the room (0.55 in from the walls) and a short centre line across the circle's ends, like the ice
    const strip = (x: number, z: number, sw: number, sd: number, mt: THREE.Material) => box(group, sw, 0.004, sd, mt, x, 0.002, z);
    const m = 0.55, t = 0.06;
    strip(w / 2, m, w - 2 * m, t, lineMat); strip(w / 2, d - m, w - 2 * m, t, lineMat);
    strip(m, d / 2, t, d - 2 * m - t, lineMat); strip(w - m, d / 2, t, d - 2 * m - t, lineMat);
    strip(w / 2, m + 0.1, w - 2 * m - 0.2, 0.02, line2); strip(w / 2, d - m - 0.1, w - 2 * m - 0.2, 0.02, line2);
  }

  // --- the walls
  const wf = wallFinish(room.wallFinish, mats, c1, c2);
  // a paint over a finish tints it (painted brick, tinted tiles); the club's band keeps its own colours
  const upperColor = wallHex && room.wallFinish !== 'look_w_club' ? (!wf && (room.kind === 'modern' || room.kind === 'nhl') ? new THREE.Color(wallHex).multiplyScalar(0.7).getStyle() : wallHex) : wf ? wf.color : style.upperColor;
  const upperTex = wf ? wf.tex : style.paint?.upper ? mats.tex(`wall:custom:${room.kind}:upper`, style.paint.upper, true) : mats.tex(`wall:${style.upper}`, () => wallCanvas(style.upper), true);
  const lowerTex = style.paint?.lower ? mats.tex(`wall:custom:${room.kind}:lower`, style.paint.lower, true) : mats.tex(`wall:${style.lower}`, () => wallCanvas(style.lower), true);
  const upperMat = wf ? mats.std(upperColor, wf.rough, 0.02, { map: upperTex, bump: upperTex, bumpScale: room.wallFinish === 'look_w_brick' ? 0.025 : 0.008 })
    : mats.std(upperColor, style.upper === 'frost' ? 0.25 : style.upper === 'matte' ? 0.75 : 0.85, style.upper === 'frost' ? 0.1 : 0.02,
      { map: upperTex, ...(style.upper === 'frost' ? { emissive: 0x9fd8f5, ei: 0.12 } : {}) });
  const ledLine = room.ceiling === 'look_c_led' ? mats.glow(0xcfeaff, 2.2) : null;
  const lowerMat = mats.std(style.lowerColor, 0.7, 0.03, { map: lowerTex, bump: lowerTex, bumpScale: 0.018, vc: true });
  const cutMat = mats.std(style.cut, 0.9, 0);
  const trimMat = style.trim === 'led' ? mats.glow(0x6fe3ff, 1.6) : style.trim === 'frost' ? mats.glow(0x9fe0ff, 1.3)
    : style.trim === 'gold' ? mats.gold() : style.trim === 'brass' ? mats.brass() : mats.steel();
  const skirtMat = mats.std(style.cut, 0.6, 0.2);
  // wall frames: x along the wall, the inner face towards +z; the wall's frame is turned and moved into place
  const frames: Record<Side, { len: number; pos: [number, number]; rot: number }> = {
    back: { len: w, pos: [w / 2, 0], rot: 0 },
    left: { len: d, pos: [0, d / 2], rot: Math.PI / 2 },
    front: { len: w, pos: [w / 2, d], rot: Math.PI },
    right: { len: d, pos: [w, d / 2], rot: -Math.PI / 2 },
  };
  const walls = {} as Shell['walls'];
  const nhlGlow = mats.glow(new THREE.Color(c1).getHSL({ h: 0, s: 0, l: 0 }).l < 0.3 ? 0xffffff : c1, 1.8);
  const nhlBand = mats.paint(c1), nhlLine = mats.paint(new THREE.Color(c2).getHex() === 0xeceff1 ? 0xf3f1ec : c2);
  for (const side of SIDES) {
    const f = frames[side];
    const ext = side === 'back' || side === 'front' ? T : 0;   // the back and front run over the corners
    // one version of the wall: the scene slides it down by WALL_DROP so its cap becomes the kerb (the slab hides what
    // goes below the floor and a clipping plane under the slab cuts the rest)
    const g = new THREE.Group();
    g.position.set(f.pos[0], 0, f.pos[1]); g.rotation.y = f.rot;
    box(g, f.len + 2 * ext, H, T, cutMat, 0, 0, -T / 2);                     // the body (its cut top shows)
    const lowH = Math.min(H, style.wainscot);
    // the wainscot, darker at its foot (the soft shade where wall meets floor, in its vertex colours: no extra draw)
    const loGeo = scaleUv(new THREE.PlaneGeometry(f.len, lowH, 1, 6), f.len / 2, lowH / 2); geos.push(loGeo);
    const lp = loGeo.attributes.position as THREE.BufferAttribute, lc = new Float32Array(lp.count * 3);
    for (let i = 0; i < lp.count; i++) { const y = lp.getY(i) + lowH / 2, k = 1 - 0.5 * Math.pow(Math.max(0, 1 - y / 0.6), 1.6); lc[i * 3] = lc[i * 3 + 1] = lc[i * 3 + 2] = k; }
    loGeo.setAttribute('color', new THREE.BufferAttribute(lc, 3));
    const lo = new THREE.Mesh(loGeo, lowerMat); g.add(lo); lo.position.set(0, lowH / 2, 0.008);
    // the club's band is one picture over the wall's height (it repeats only along the wall)
    const up = face(g, f.len, H - lowH, upperMat, f.len / 2, room.wallFinish === 'look_w_club' ? 1 : (H - lowH) / 2); up.position.set(0, lowH + (H - lowH) / 2, 0.008);
    if (ledLine) { box(g, f.len - 0.04, 0.035, 0.035, ledLine, 0, H - 0.16, 0.03); box(g, f.len - 0.04, 0.05, 0.05, cutMat, 0, H - 0.12, 0.03); }
    box(g, f.len, 0.05, 0.05, trimMat, 0, lowH - 0.02, 0.025);                // the rail on the wainscot
    box(g, f.len + 2 * ext, 0.08, T + 0.04, style.trim === 'gold' ? mats.gold() : cutMat, 0, H, -T / 2 + 0.02);   // the cap
    box(g, f.len + 2 * ext, 0.012, T + 0.06, style.trim === 'gold' ? mats.gold() : style.trim === 'brass' ? mats.brass() : mats.std(0x8a929c, 0.4, 0.6), 0, H + 0.08, -T / 2 + 0.02);   // the cap's lip
    if (style.trim === 'led') box(g, f.len, 0.025, 0.025, mats.glow(0x6fe3ff, 1.6), 0, H - 0.08, 0.02);
    if (style.trim === 'frost') for (let i = 0; i < Math.floor(f.len * 2.5); i++) {   // icicles under the cap
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12 + ((i * 7) % 5) * 0.04, 5), mats.std(0xeaf8ff, 0.1, 0.2, { transparent: true, opacity: 0.85 }));
      ic.rotation.x = Math.PI; ic.position.set(-f.len / 2 + 0.2 + i * 0.4, H - 0.08 - (0.06 + ((i * 7) % 5) * 0.02), 0.04); g.add(ic); geos.push(ic.geometry);
    }
    if (room.kind === 'nhl') { box(g, f.len, 0.16, 0.012, nhlBand, 0, 2.62, 0.006); box(g, f.len, 0.035, 0.014, nhlLine, 0, 2.58, 0.007); box(g, f.len, 0.03, 0.03, nhlGlow, 0, H - 0.1, 0.02);
      // wood pilasters with gold caps along the wainscot, like the stall fronts of a pro room
      for (let x = 0; x <= f.len + 1e-6; x += 1) { box(g, 0.08, lowH, 0.05, mats.walnut(), -f.len / 2 + x, 0, 0.025); box(g, 0.1, 0.04, 0.06, mats.gold(), -f.len / 2 + x, lowH, 0.03); }
    }
    if (room.kind === 'retro') {   // brass sconces with yellow lamps
      for (let x = 1.5; x < f.len - 0.5; x += 3) {
        box(g, 0.14, 0.2, 0.06, mats.brass(), -f.len / 2 + x, 2.3, 0.03);
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.2, 14, 1, true), mats.std(0xffe2a0, 0.8, 0, { emissive: 0xffc46b, ei: 1.3, side: THREE.DoubleSide }));
        sh.position.set(-f.len / 2 + x, 2.55, 0.16); g.add(sh); geos.push(sh.geometry);
        if (side === 'back' || side === 'left') {
          const p = new THREE.Vector3(-f.len / 2 + x, 2.4, 0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), f.rot).add(new THREE.Vector3(f.pos[0], 0, f.pos[1]));
          lights.push({ pos: p, color: 0xffc46b, intensity: 1.6, dist: 4 });
        }
      }
    }
    box(g, f.len, 0.09, 0.025, skirtMat, 0, 0, 0.012);                         // the skirting
    if (own) {
      // round 8: the wall made rich: slim pilasters on the upper wall every ~2 m, a corner post at each end, a two-step
      // cornice under the cap, and the club's band in its two colours a hand under the cornice (all plain colours: they
      // merge into the wall's few draws)
      const up = new THREE.Color(upperColor), mould = mats.std(up.clone().lerp(new THREE.Color(0xffffff), 0.45).multiplyScalar(0.98), 0.9, 0);
      const pil = mats.std(up.clone().multiplyScalar(0.82), 0.9, 0);
      const n = Math.max(2, Math.round(f.len / 2));
      for (let i = 1; i < n; i++) {
        const x = -f.len / 2 + (i * f.len) / n;
        box(g, 0.14, H - lowH - 0.2, 0.035, pil, x, lowH + 0.03, 0.018);
        box(g, 0.2, 0.05, 0.06, mould, x, H - 0.24, 0.03);
        box(g, 0.2, 0.04, 0.05, mould, x, lowH + 0.02, 0.025);
      }
      for (const s2 of [-1, 1]) box(g, 0.1, H - 0.02, 0.06, mould, s2 * (f.len / 2 - 0.05), 0, 0.03);
      box(g, f.len, 0.06, 0.07, mould, 0, H - 0.12, 0.035);
      box(g, f.len, 0.035, 0.11, mould, 0, H - 0.17, 0.055);
      if (room.kind !== 'nhl' && room.wallFinish !== 'look_w_club') {
        const c2same = new THREE.Color(c2).getHex() === new THREE.Color(c1).getHex();
        box(g, f.len - 0.2, 0.11, 0.014, mats.std(c1, 0.9, 0), 0, 2.36, 0.007);
        box(g, f.len - 0.2, 0.028, 0.016, mats.std(c2same ? 0xf3f1ec : c2, 0.9, 0), 0, 2.32, 0.008);
      }
      // Flush architectural details sit above usable wall space. They are baked into the wall,
      // so vents, fixings and a recessed light rail add detail without per-object draw calls.
      const housing = mats.std(style.cut, 0.75, 0.15), brushed = mats.std(0x7f8c98, 0.5, 0.65);
      const ventShade = mats.std(0x151c24, 0.95, 0);
      box(g, f.len - 0.22, 0.085, 0.075, housing, 0, H - 0.38, 0.038);
      box(g, f.len - 0.32, 0.018, 0.022, mats.glow(style.lamp, 1.2), 0, H - 0.4, 0.076);
      for (const x of [-f.len * 0.28, f.len * 0.28]) {
        box(g, 0.9, 0.26, 0.04, brushed, x, H - 0.72, 0.024);
        box(g, 0.8, 0.19, 0.046, ventShade, x, H - 0.685, 0.027);
        for (let l = 0; l < 5; l++) box(g, 0.79, 0.014, 0.03, brushed, x, H - 0.665 + l * 0.035, 0.05);
        for (const dx of [-0.42, 0.42]) for (const dy of [0.025, 0.235])
          box(g, 0.018, 0.018, 0.008, housing, x + dx, H - 0.72 + dy, 0.05);
      }
      // A metal kick plate protects the timber from skates; narrow joints make its scale legible.
      box(g, f.len - 0.12, 0.15, 0.02, brushed, 0, 0.09, 0.032);
      for (let x = -f.len / 2 + 1; x < f.len / 2; x += 1)
        box(g, 0.008, 0.15, 0.024, housing, x, 0.09, 0.034);
      // Paired sockets and cable trunking by the skirting. All are opaque and merge into
      // existing wall batches, so close-up detail does not add separate calls per socket.
      for (let x = -f.len / 2 + 1.3; x < f.len / 2 - 0.4; x += 3.2) {
        box(g, 0.19, 0.12, 0.032, brushed, x, 0.32, 0.036);
        for (const dx of [-0.045, 0.045]) {
          box(g, 0.065, 0.076, 0.012, housing, x + dx, 0.342, 0.058);
          for (const pin of [-0.015, 0.015]) box(g, 0.006, 0.014, 0.008, brushed, x + dx + pin, 0.373, 0.067);
        }
        box(g, 0.022, 0.18, 0.02, brushed, x, 0.14, 0.035);
      }
    }
    g.userData.noMerge = true;
    group.add(g);
    walls[side] = g;
  }
  style.decorate?.({ group, walls, mats, w, d, H, c1, c2, lights, pools, own: g => { geos.push(g); return g; } });
  for (const side of SIDES) { walls[side].userData.noMerge = false; mergeTree(walls[side], collapse); walls[side].userData.noMerge = true; }

  // --- the ceiling look (round 7): open beams, trusses with spots, a string of pennants; in a group of its own
  const ceiling = buildCeiling(room.ceiling, w, d, H, mats, c1, c2, lights, pools, geos)
    // Modern rooms are lit by the coves built into each wall above. Floating dark rails
    // across the open cutaway looked like black bands crossing the furniture on rotation.
    ?? (own && !room.ceiling && style.trim === 'brass' ? defaultCeiling(w, d, H, mats, style, lights, pools, geos) : null);
  if (ceiling) { ceiling.userData.noMerge = false; mergeTree(ceiling, collapse); ceiling.userData.noMerge = true; group.add(ceiling); }
  if (ledLine) for (const [x, z] of [[w / 2, 0.6], [w / 2, d - 0.6], [0.6, d / 2], [w - 0.6, d / 2]]) pools.push({ x, z, r: Math.min(w, d) * 0.4, color: 0xcfeaff, k: 0.3 });
  // --- the style's ceiling: an implied grid of beams over the walls, the base lamps, the NHL halo
  // the room's own light: two lamps over the room so an empty room is lit
  lights.push({ pos: new THREE.Vector3(w * 0.3, H - 0.3, d * 0.35), color: style.lamp, intensity: 7, dist: Math.max(w, d) * 1.1 });
  lights.push({ pos: new THREE.Vector3(w * 0.72, H - 0.3, d * 0.65), color: style.lamp, intensity: 6, dist: Math.max(w, d) * 1.1 });
  mergeTree(group, collapse);
  return {
    group, walls, style, lights, pools, ceiling: ceiling ?? undefined,
    dispose() {
      group.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh && !me.geometry.userData.shared) me.geometry.dispose(); });
      for (const g of geos) g.dispose();
    },
  };
}

/** Round 8: the locker room's own ceiling when no ceiling look is bought: a few beams across the room and long warm lamps
 *  hung between them, each throwing a pool of light on the floor. Thin, so the room shows through it from above. */
function defaultCeiling(w: number, d: number, H: number, mats: MatBank, style: RoomStyle, lights: LightReq[], pools: Pool[],
  geos: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    geos.push(geo); const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); g.add(me); return me;
  };
  // two slim beams along the room's length, a lighter cross tie at each end: a frame to hang the lamps from
  const warm = style.lamp, beam = mats.std(new THREE.Color(style.cut).lerp(new THREE.Color(0xb08a5e), 0.7), 0.9, 0);
  const brass = mats.std(0x8a6a3a, 0.4, 0.6), lamp = mats.glow(warm, 2.4), cord = mats.std(0x2a2d33, 0.6, 0);
  const cols = Math.max(2, Math.round(w / 3.6)), rows = Math.max(2, Math.round(d / 3.4));
  const xs = Array.from({ length: cols }, (_, j) => (w * (j + 0.5)) / cols), zs = Array.from({ length: rows }, (_, i) => (d * (i + 0.5)) / rows);
  for (const z of zs) add(new THREE.BoxGeometry(w, 0.08, 0.08), beam, w / 2, H + 0.04, z);
  // a pendant lamp over the room at every crossing: a cord, a brass dome, a warm disc under it and a lit rim that shows
  // from above, each throwing a soft pool of light on the floor
  for (const z of zs) for (const x of xs) {
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), cord, x, H - 0.21, z);
    add(new THREE.CylinderGeometry(0.06, 0.2, 0.16, 16, 1, true), brass, x, H - 0.54, z);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), brass, x, H - 0.455, z);
    add(new THREE.TorusGeometry(0.2, 0.012, 4, 24), lamp, x, H - 0.62, z).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.19, 16), lamp, x, H - 0.615, z).rotation.x = Math.PI / 2;
    pools.push({ x, z, r: 1.8, color: warm, k: 0.6 });
  }
  lights.push({ pos: new THREE.Vector3(xs[0], H - 0.8, zs[0]), color: warm, intensity: 4.5, dist: 6.5 });
  lights.push({ pos: new THREE.Vector3(xs[xs.length - 1], H - 0.8, zs[zs.length - 1]), color: warm, intensity: 4.5, dist: 6.5 });
  g.userData.noMerge = true;
  return g;
}

/** The ceiling looks of round 7. Everything hangs at the top of the walls, thin enough to see the room through it. */
function buildCeiling(id: string | undefined, w: number, d: number, H: number, mats: MatBank, c1: string, c2: string,
  lights: LightReq[], pools: Pool[], geos: THREE.BufferGeometry[]): THREE.Group | null {
  if (id !== 'look_c_beams' && id !== 'look_c_truss' && id !== 'look_c_pennants') return null;
  const g = new THREE.Group();
  const box = (bw: number, bh: number, bd: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const geo = new THREE.BoxGeometry(bw, bh, bd); geos.push(geo);
    const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); g.add(me); return me;
  };
  if (id === 'look_c_beams') {
    const wood = mats.walnut(), n = Math.max(2, Math.round(d / 2.6));
    for (let i = 0; i < n; i++) box(w, 0.2, 0.16, wood, w / 2, H - 0.02, d * (i + 0.5) / n);
    for (const x of [w * 0.25, w * 0.75]) box(0.12, 0.14, d, mats.oak(), x, H + 0.13, d / 2);
    for (let i = 0; i < n; i++) for (const x of [w * 0.25, w * 0.75]) box(0.2, 0.04, 0.22, mats.brass(), x, H + 0.08, d * (i + 0.5) / n);
  } else if (id === 'look_c_truss') {
    const steel = mats.darkMetal(), lamp = mats.glow(0xfff4dc, 2.4), n = d >= 10 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const z = d * (i + 0.5) / n;
      box(w, 0.05, 0.05, steel, w / 2, H + 0.02, z - 0.14); box(w, 0.05, 0.05, steel, w / 2, H + 0.02, z + 0.14); box(w, 0.05, 0.05, steel, w / 2, H + 0.34, z);
      const steps = Math.round(w / 0.8);
      for (let s = 0; s <= steps; s++) {   // the webbing: a zigzag of thin bars up to the top chord
        const x = (s / steps) * w;
        const a = box(0.03, 0.36, 0.03, steel, x, H + 0.18, z + (s % 2 ? 0.07 : -0.07)); a.rotation.x = s % 2 ? 0.42 : -0.42;
      }
      const spots = Math.max(2, Math.round(w / 4.5));
      for (let s = 0; s < spots; s++) {
        const x = w * (s + 0.5) / spots;
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.22, 12), mats.black()); geos.push(can.geometry);
        can.position.set(x, H - 0.14, z); g.add(can);
        box(0.2, 0.012, 0.2, lamp, x, H - 0.256, z);
        pools.push({ x, z, r: 1.7, color: 0xfff4dc, k: 0.75 });
        if ((s + i) % 2 === 0) lights.push({ pos: new THREE.Vector3(x, H - 0.4, z), color: 0xfff4dc, intensity: 5, dist: 7 });
      }
    }
  } else {
    // two strings of pennants from wall to wall, sagging a little, in the club's two colours
    const a = mats.std(c1, 0.85, 0, { side: THREE.DoubleSide });
    const b = mats.std(new THREE.Color(c2).getHex() === new THREE.Color(c1).getHex() ? 0xf3f1ec : c2, 0.85, 0, { side: THREE.DoubleSide });
    const cord = mats.std(0xe9e3d6, 0.8, 0);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.14, 0, 0, 0.14, 0, 0, 0, -0.36, 0], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    tri.userData.shared = true; geos.push(tri);
    for (const z of d >= 10 ? [d * 0.25, d * 0.5, d * 0.75] : [d * 0.33, d * 0.67]) {
      const n = Math.round(w / 0.42);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = t * w, y = H - 0.05 - 0.38 * Math.sin(Math.PI * t);
        const me = new THREE.Mesh(tri, i % 2 ? a : b); me.position.set(x, y, z); g.add(me);
        const seg = box(w / n + 0.02, 0.012, 0.012, cord, x, y + 0.004, z);
        seg.rotation.z = -Math.atan(0.38 * Math.PI * Math.cos(Math.PI * t) / w);
      }
    }
  }
  g.userData.noMerge = true;
  return g;
}
