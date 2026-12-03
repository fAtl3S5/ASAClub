// Every thing that can stand, hang or shine in the locker room, modelled one by one. A builder gets the item's
// footprint (w × d cells, before turning), its level 1..3 and its colour, and draws it in its own frame:
//   floor:   centred on the origin, the front facing +z, standing on y = 0;
//   wall:    the wall is the z = 0 plane, the item sticks out towards +z, centred on x = 0, at its own height;
//   ceiling: the ceiling is y = 0, the fixture hangs below it, centred on the origin.
// Level 2 adds detail and trim, level 3 is the premium look: lit edges and gold or club trim.
// The result is baked: the meshes are merged per material, so the room merges them again across items cheaply.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glove, hangingJersey, helmet, skate, stallKit, stick } from './kitFigure';
import type { KitContext } from './kitTemplates';
import { bannerCanvas, mottoCanvas, numberCanvas, photoWallCanvas, plateCanvas, rugCanvas, scoreboardCanvas, whiteboardCanvas, type RugPattern } from './lockerArt';
import type { KitMaterials } from './kitFigure';
import type { MatBank, Tick } from './lockerMats';

export const ROOM_H = 3;
export type Place = 'floor' | 'wall' | 'ceiling';
export type Size = { w: number; d: number; place: Place };

/** The sizes the scene assumes when the catalog does not say (the catalog prop wins). */
export const DEFAULT_SIZES: Record<string, Size> = {
  lockers_steel: { w: 2, d: 1, place: 'floor' }, lockers_oak: { w: 2, d: 1, place: 'floor' }, lockers_pro: { w: 2, d: 1, place: 'floor' },
  lockers_carbon: { w: 2, d: 1, place: 'floor' }, lockers_glass: { w: 2, d: 1, place: 'floor' },
  plate_tape: { w: 1, d: 1, place: 'wall' }, plate_wood: { w: 1, d: 1, place: 'wall' }, plate_brass: { w: 1, d: 1, place: 'wall' },
  plate_led: { w: 1, d: 1, place: 'wall' }, plate_gold: { w: 1, d: 1, place: 'wall' },
  light_spots: { w: 1, d: 1, place: 'ceiling' }, light_neon: { w: 1, d: 1, place: 'ceiling' }, light_chandelier: { w: 1, d: 1, place: 'ceiling' },
  light_ring: { w: 1, d: 1, place: 'ceiling' }, light_club: { w: 1, d: 1, place: 'ceiling' },
  wall_logo: { w: 2, d: 1, place: 'wall' }, wall_banners: { w: 3, d: 1, place: 'wall' }, wall_photos: { w: 3, d: 1, place: 'wall' },
  wall_trophy: { w: 3, d: 1, place: 'wall' }, wall_motto: { w: 3, d: 1, place: 'wall' },
  tech_tv: { w: 2, d: 1, place: 'wall' }, tech_tv_wall: { w: 4, d: 1, place: 'wall' }, tech_sound: { w: 1, d: 1, place: 'floor' },
  tech_scoreboard: { w: 3, d: 1, place: 'wall' }, tech_tablet: { w: 1, d: 1, place: 'floor' },
  comfort_sofa: { w: 3, d: 1, place: 'floor' }, comfort_sofa_leather: { w: 3, d: 1, place: 'floor' }, comfort_massage: { w: 2, d: 1, place: 'floor' },
  comfort_sauna: { w: 2, d: 1, place: 'wall' }, comfort_fridge: { w: 1, d: 1, place: 'floor' }, comfort_jacuzzi: { w: 2, d: 1, place: 'wall' },
  extra_whiteboard: { w: 2, d: 1, place: 'wall' }, extra_hydration: { w: 1, d: 1, place: 'floor' }, extra_sharpener: { w: 2, d: 1, place: 'floor' },
  extra_stick_rack: { w: 1, d: 1, place: 'floor' }, extra_mascot: { w: 1, d: 1, place: 'floor' },
  // the new things (ids as the scene expects them; any id with the same key word gets the same model, see MODEL_BY_WORD)
  comfort_bench: { w: 3, d: 1, place: 'floor' }, comfort_ice_bath: { w: 2, d: 1, place: 'floor' }, tech_bike: { w: 1, d: 2, place: 'floor' },
  tech_treadmill: { w: 1, d: 2, place: 'floor' }, extra_dumbbells: { w: 2, d: 1, place: 'floor' }, comfort_coffee: { w: 1, d: 1, place: 'floor' },
  extra_rug: { w: 3, d: 1, place: 'floor' }, extra_hanger: { w: 1, d: 1, place: 'floor' }, wall_neon_number: { w: 1, d: 1, place: 'wall' },
  wall_puck_shelf: { w: 2, d: 1, place: 'wall' }, extra_plant: { w: 1, d: 1, place: 'floor' }, comfort_coach_chair: { w: 1, d: 1, place: 'floor' },
  extra_trophy_pedestal: { w: 1, d: 1, place: 'floor' },
};

export type ItemEnv = {
  mats: MatBank; c1: string; c2: string; ctx: KitContext; kit: KitMaterials;
  playerName: string; playerNumber: number; crest: THREE.Texture; tv: THREE.Material;
  /** This locker carries the player's own name plate (the first locker of the room). */
  hero: boolean; plateStyle: string;
  /** A team mate dresses at this locker's last stall (the scene's crew sits there): his kit is on him, not in the stall. */
  people: 'sit' | 'change' | null;
  steam: THREE.Material; tier: number;
};
export type LightReq = { pos: THREE.Vector3; color: number; intensity: number; dist: number };
export type Pool = { x: number; z: number; r: number; color: number; k: number };

// ---------------------------------------------------------------- shared unit geometries
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const cylCache = new Map<string, THREE.CylinderGeometry>();
const sphCache = new Map<string, THREE.SphereGeometry>();
function unitCyl(top: number, bottom: number, seg: number) {
  const k = `${top.toFixed(3)}:${bottom.toFixed(3)}:${seg}`;
  let g = cylCache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(top, bottom, 1, seg); g.userData.shared = true; cylCache.set(k, g); }
  return g;
}
function unitSph(ws: number, hs: number) {
  const k = `${ws}:${hs}`;
  let g = sphCache.get(k);
  if (!g) { g = new THREE.SphereGeometry(1, ws, hs); g.userData.shared = true; sphCache.set(k, g); }
  return g;
}
const SHARED = new Set<THREE.BufferGeometry>([UNIT_BOX]);
const isShared = (g: THREE.BufferGeometry) => SHARED.has(g) || g.userData.shared === true;
for (const g of [UNIT_BOX]) g.userData.shared = true;

type V3 = [number, number, number];

/** The drawing kit handed to every builder. */
export function maker(root: THREE.Group, env: ItemEnv, lv: number, col: string | null, w: number, d: number, id = '') {
  const m = env.mats;
  const ticks: Tick[] = [], lights: LightReq[] = [], pools: Pool[] = [];
  const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, p: THREE.Object3D): T => { o.position.set(x, y, z); p.add(o); return o; };
  const K = {
    root, m, lv, col, w, d, env, ticks, lights, pools, id,
    /** A box standing on y. */
    box(bw: number, bh: number, bd: number, mat: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = root) {
      const o = at(new THREE.Mesh(UNIT_BOX, mat), x, y + bh / 2, z, p); o.scale.set(bw, bh, bd); return o;
    },
    /** A box with soft edges, standing on y. */
    rbox(bw: number, bh: number, bd: number, r: number, mat: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = root) {
      return at(new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bd, 2, Math.min(r, bw / 2 - 0.001, bh / 2 - 0.001, bd / 2 - 0.001)), mat), x, y + bh / 2, z, p);
    },
    /** An upright cylinder (or cone) standing on y. */
    cyl(rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 14, p: THREE.Object3D = root) {
      const R = Math.max(rt, rb, 1e-4);
      const o = at(new THREE.Mesh(unitCyl(rt / R, rb / R, seg), mat), x, y + h / 2, z, p); o.scale.set(R, h, R); return o;
    },
    /** A cylinder lying along x (axis = 'x') or z, centred on (x, y, z). */
    rod(r: number, len: number, mat: THREE.Material, x: number, y: number, z: number, axis: 'x' | 'z' = 'x', seg = 10, p: THREE.Object3D = root) {
      const o = at(new THREE.Mesh(unitCyl(1, 1, seg), mat), x, y, z, p);
      o.scale.set(r, len, r);
      if (axis === 'x') o.rotation.z = Math.PI / 2; else o.rotation.x = Math.PI / 2;
      return o;
    },
    sph(r: number, mat: THREE.Material, x: number, y: number, z: number, ws = 14, hs = 10, p: THREE.Object3D = root) {
      const o = at(new THREE.Mesh(unitSph(ws, hs), mat), x, y, z, p); o.scale.setScalar(r); return o;
    },
    tor(R: number, r: number, mat: THREE.Material, x: number, y: number, z: number, flat = true, rs = 8, ts = 28, p: THREE.Object3D = root) {
      const o = at(new THREE.Mesh(new THREE.TorusGeometry(R, r, rs, ts), mat), x, y, z, p);
      if (flat) o.rotation.x = Math.PI / 2;
      return o;
    },
    /** A flat picture facing +z, centred on (x, y, z). */
    plane(pw: number, ph: number, mat: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = root) {
      return at(new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat), x, y, z, p);
    },
    lathe(pts: [number, number][], mat: THREE.Material, x: number, y: number, z: number, seg = 14, s = 1, p: THREE.Object3D = root) {
      const o = at(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), mat), x, y, z, p);
      o.scale.setScalar(s); return o;
    },
    /** A cylinder from a to b. */
    limb(a: V3, b: V3, r: number, mat: THREE.Material, p: THREE.Object3D = root, r2 = r) {
      const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
      const len = va.distanceTo(vb);
      const o = at(new THREE.Mesh(unitCyl(r2 / Math.max(r, r2), r / Math.max(r, r2), 10), mat), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, p);
      o.scale.set(Math.max(r, r2), len, Math.max(r, r2));
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
      return o;
    },
    group(x = 0, y = 0, z = 0, p: THREE.Object3D = root) { return at(new THREE.Group(), x, y, z, p); },
    /** Not merged: it moves (its children are animated by a tick). */
    keep<T extends THREE.Object3D>(o: T): T { o.userData.keep = true; return o; },
    light(x: number, y: number, z: number, color: THREE.ColorRepresentation, intensity: number, dist = 6) {
      lights.push({ pos: new THREE.Vector3(x, y, z), color: new THREE.Color(color).getHex(), intensity, dist });
    },
    pool(x: number, z: number, r: number, color: THREE.ColorRepresentation, k = 1) { pools.push({ x, z, r, color: new THREE.Color(color).getHex(), k }); },
    /** The body material: the player's colour when one is chosen, else the item's own. */
    body(def: THREE.MeshStandardMaterial) { return col ? m.std(col, def.roughness, Math.min(def.metalness, 0.5)) : def; },
    /** Trim by level: plain metal, chrome, gold. */
    trim() { return lv >= 3 ? m.gold() : lv === 2 ? m.chrome() : m.steel(); },
    /** The lit edge of level 3: the club's first colour (white when that is too dark to glow). */
    edge() { return m.glow(glowColour(col ?? env.c1), 1.8); },
  };
  return K;
}
export type K = ReturnType<typeof maker>;
/** The drawing kit an item model gets (for models registered from other files, see registerItemModel). */
export type ItemKit = K;

/** A colour that still reads as light when it glows. */
function glowColour(hex: string) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
  if (hsl.l < 0.35) c.setHSL(hsl.h, hsl.s, 0.55);
  return c.getHex();
}
const darker = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();
const isPale = (hex: string) => { const c = new THREE.Color(hex); return c.r + c.g + c.b > 2.5; };

// ---------------------------------------------------------------- lockers
type LockerLook = { body: THREE.MeshStandardMaterial; side: THREE.MeshStandardMaterial; bench: THREE.MeshStandardMaterial; glow: number | null; glass: boolean };
function lockerLook(id: string, m: MatBank): LockerLook {
  switch (id) {
    case 'lockers_oak': return { body: m.oak(), side: m.walnut(), bench: m.std(0xcf9f62, 0.55, 0), glow: null, glass: false };
    case 'lockers_pro': return { body: m.std(0x6a4528, 0.5, 0.05), side: m.std(0x4a2f1c, 0.5, 0.05), bench: m.leather(0x1b1d21), glow: null, glass: false };
    case 'lockers_carbon': return { body: m.std(0x1e2126, 0.32, 0.45), side: m.std(0x2a2e35, 0.35, 0.5), bench: m.leather(0x15171a), glow: 0x7fe6ff, glass: false };
    case 'lockers_glass': return { body: m.glass(0xcfeeff, 0.38), side: m.chrome(), bench: m.std(0xeef8fc, 0.3, 0.1), glow: 0x4fc3f7, glass: true };
    default: return { body: m.std(0x8e98a4, 0.4, 0.6), side: m.std(0x6c7681, 0.42, 0.6), bench: m.oak(), glow: null, glass: false };
  }
}

function lockers(k: K, id: string) {
  const { m, lv, env } = k;
  const look = lockerLook(id, m);
  const body = look.glass ? (k.col ? m.std(k.col, 0.15, 0.1, { transparent: true, opacity: 0.45 }) : look.body) : k.body(look.body);
  const side = look.side, trim = k.trim();
  const n = Math.max(1, Math.round(k.w)), sw = k.w / n - 0.03;
  const H = 2.0, depth = 0.6, shelfY = 1.66, benchY = 0.46;
  const back = -k.d / 2 + 0.03;
  const plateStyle = env.plateStyle || 'default';
  const heroMat = env.hero ? m.pic(`plate:${plateStyle}:${env.playerName}:${env.playerNumber}`,
    m.tex(`plate:${plateStyle}:${env.playerName}:${env.playerNumber}`, () => plateCanvas(env.playerName, env.playerNumber, plateStyle)),
    plateStyle === 'plate_brass' || plateStyle === 'plate_gold' ? 0.3 : 0.7, plateStyle === 'plate_brass' || plateStyle === 'plate_gold' ? 0.7 : 0) : null;
  for (let i = 0; i < n; i++) {
    const g = k.group(-k.w / 2 + (i + 0.5) * (k.w / n), 0, back);
    k.box(sw, H, 0.04, look.glass ? side : body, 0, 0, 0.02, g);                                    // the back
    for (const s of [-1, 1]) k.box(0.05, H, depth, look.glass ? body : side, s * (sw / 2 - 0.025), 0, depth / 2, g);   // the sides
    k.rbox(sw + 0.02, 0.06, depth + 0.02, 0.02, side, 0, H - 0.05, depth / 2, g);                  // the top, its edges eased
    k.box(sw, 0.12, 0.035, body, 0, H - 0.12, depth - 0.02, g);                                    // the lintel
    k.box(sw - 0.1, 0.035, depth - 0.12, look.glass ? side : body, 0, shelfY, depth / 2 - 0.03, g);  // the shelf
    k.box(sw - 0.1, 0.02, 0.025, trim, 0, shelfY - 0.01, depth - 0.15, g);                         // the shelf's front lip
    // round 8: the bench is a thick seat with a rounded nose and a padded top in the stall's colour band, on two
    // legs with feet; under it a slatted grille for the skates; the sides get a framed inset and a foot kick
    k.rbox(sw - 0.02, 0.07, 0.5, 0.03, look.bench, 0, benchY - 0.07, 0.3, g);                        // the bench
    k.box(sw - 0.06, 0.012, 0.44, m.std(0x000000, 0.9, 0), 0, benchY - 0.075, 0.3, g);                // its shadow line
    for (const s of [-1, 1]) {
      k.box(0.04, benchY - 0.07, 0.04, trim, s * (sw / 2 - 0.08), 0, 0.5, g);
      k.box(0.07, 0.015, 0.07, m.rubber(), s * (sw / 2 - 0.08), 0, 0.5, g);                          // the feet
      if (!look.glass) {
        k.box(0.006, H - 0.5, depth - 0.16, m.std(new THREE.Color(side.color).multiplyScalar(0.78), side.roughness, side.metalness), s * (sw / 2 + 0.002), 0.3, depth / 2, g);
        k.box(0.054, 0.1, depth, m.darkMetal(), s * (sw / 2 - 0.025), 0, depth / 2, g);              // the kick plate
      }
    }
    for (let i = 0; i < 5; i++) k.box(sw - 0.16, 0.012, 0.035, m.darkMetal(), 0, 0.1, 0.12 + i * 0.075, g);   // the grille's slats
    for (const s of [-1, 1]) k.box(0.02, 0.1, 0.36, m.darkMetal(), s * (sw / 2 - 0.09), 0, 0.27, g);
    k.box(sw - 0.12, 0.022, 0.022, trim, 0, 1.52, 0.14, g);                                         // the rail
    for (const s of [-1, 1]) k.box(0.02, 0.1, 0.03, trim, s * sw * 0.36, 1.4, 0.03, g);              // hooks
    g.add(stallKit(env.kit, sw * 0.94, shelfY, benchY, 1.52, env.people != null && i === n - 1, look.glass ? m.chrome() : m.walnut()));
    // the plate on the lintel: the player's own on the first stall of the first locker, the club colour elsewhere
    if (heroMat && i === 0) k.plane(sw * 0.72, 0.1, heroMat, 0, H - 0.06, depth + 0.002, g);
    else k.box(sw * 0.6, 0.08, 0.01, m.paint(lv >= 3 ? env.c2 : env.c1), 0, H - 0.1, depth + 0.002, g);
    if (lv >= 2) {   // the cabinet on top, a drawer under the bench
      k.box(sw, 0.42, depth, body, 0, H, depth / 2, g);
      k.box(0.008, 0.36, 0.006, m.black(), 0, H + 0.03, depth + 0.003, g);
      for (const s of [-1, 1]) k.box(0.02, 0.07, 0.02, trim, s * 0.05, H + 0.17, depth + 0.012, g);
      if (look.glass) k.box(sw - 0.06, 0.34, 0.006, m.glass(0xffffff, 0.25), 0, H + 0.04, depth + 0.006, g);
      if (id === 'lockers_steel') for (let v = 0; v < 4; v++) for (const s of [-1, 1]) k.box(sw * 0.3, 0.012, 0.006, m.darkMetal(), s * sw * 0.24, H + 0.24 + v * 0.035, depth + 0.004, g);   // vents
      k.box(sw - 0.1, 0.24, 0.03, side, 0, 0.1, 0.53, g);
      k.box(0.16, 0.02, 0.02, trim, 0, 0.21, 0.55, g);
      if (id === 'lockers_oak') k.box(sw + 0.02, 0.05, depth + 0.04, m.walnut(), 0, H + 0.42, depth / 2, g);   // a moulded crown
    }
    if (lv >= 3) {   // premium: lit edges, gold or club trim, the crest on the cabinet, a foot light
      const lit = m.glow(look.glow ?? glowColour(k.col ?? env.c1), 1.9);
      for (const s of [-1, 1]) k.box(0.014, H + 0.32, 0.014, lit, s * (sw / 2 - 0.02), 0.06, depth + 0.006, g);
      k.box(sw + 0.02, 0.045, depth + 0.05, m.gold(), 0, H + 0.42, depth / 2 + 0.01, g);
      k.plane(0.22, 0.26, m.pic('crest', env.crest, 0.6, 0, true), 0.14, H + 0.22, depth + 0.008, g);
      k.box(sw - 0.12, 0.014, 0.014, lit, 0, 0.025, 0.56, g);
      if (i === 0) k.light(0, 1.2, depth + 0.4, look.glow ?? glowColour(env.c1), 1.4, 3);
    } else if (look.glow) k.box(sw - 0.1, 0.016, 0.016, m.glow(look.glow, 1.4), 0, shelfY + 0.07, depth - 0.1, g);
  }
}

// ---------------------------------------------------------------- plates (wall, 1 × 1, above the lockers)
function plate(k: K, id: string) {
  const { m, lv, env } = k;
  const y = 2.62;
  const metal = id === 'plate_brass' || id === 'plate_gold';
  const tex = m.tex(`plate:${id}:${env.playerName}:${env.playerNumber}`, () => plateCanvas(env.playerName, env.playerNumber, id));
  const face = id === 'plate_led' ? m.basic(`plate:${id}:${env.playerName}:${env.playerNumber}`, tex) : m.pic(`plate:${id}:${env.playerName}:${env.playerNumber}`, tex, metal ? 0.3 : 0.7, metal ? 0.7 : 0);
  const pw = [0.72, 0.8, 0.86][lv - 1], ph = [0.18, 0.2, 0.22][lv - 1];
  if (lv >= 2) {
    const frame = k.col ? m.paint(k.col) : lv >= 3 ? m.gold() : id === 'plate_wood' ? m.walnut() : m.chrome();
    k.box(pw + 0.08, ph + 0.08, 0.03, frame, 0, y - ph / 2 - 0.04, 0.015);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) k.sph(0.012, m.chrome(), sx * (pw / 2 + 0.02), y + sy * (ph / 2 + 0.02), 0.035, 6, 4);
  } else k.box(pw, ph, 0.02, k.col ? m.paint(k.col) : m.black(), 0, y - ph / 2, 0.01);
  k.plane(pw, ph, face, 0, y, lv >= 2 ? 0.032 : 0.022);
  if (lv >= 3) {
    k.box(pw + 0.16, ph + 0.16, 0.012, k.edge(), 0, y - ph / 2 - 0.08, 0.004);   // the backlight halo
    k.cyl(0.03, 0.04, 0.08, m.gold(), 0, y + ph / 2 + 0.12, 0.08, 10).rotation.x = 0.8;   // a little picture light
    k.light(0, y, 0.4, id === 'plate_led' ? 0x7fe6ff : 0xffe2a8, 1.2, 2);
  }
}

// ---------------------------------------------------------------- lights (ceiling)
function rose(k: K, x: number, z: number, len: number) {
  k.cyl(0.07, 0.07, 0.03, k.m.white(), x, -0.03, z, 12);
  k.cyl(0.006, 0.006, len, k.m.black(), x, -len, z, 4);
}
function lights(k: K, id: string) {
  const { m, lv, env } = k;
  const span = Math.min(k.w, k.d);
  switch (id) {
    case 'light_spots': {
      const n = lv + 1, len = Math.max(0.7, k.w * 0.8);
      rose(k, -len / 2 + 0.05, 0, 0.24); rose(k, len / 2 - 0.05, 0, 0.24);
      k.box(len, 0.04, 0.06, k.body(m.darkMetal()), 0, -0.28, 0);
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + 0.1 + (i + 0.5) * ((len - 0.2) / n);
        const can = k.group(x, -0.3, 0);
        can.rotation.x = (i % 2 ? 0.35 : -0.35);
        k.cyl(0.06, 0.08, 0.16, k.body(lv >= 3 ? m.black() : m.white()), 0, -0.16, 0, 12, can);
        k.cyl(0.062, 0.062, 0.012, m.glow(0xfff2d6, 2.4), 0, -0.168, 0, 12, can);
        if (lv >= 3) k.tor(0.082, 0.01, m.gold(), 0, -0.03, 0, true, 6, 18, can);
      }
      k.light(0, -0.8, 0, 0xfff1d8, 4 + lv * 2, 6); k.pool(0, 0, 1.0 + 0.25 * lv, 0xfff1d8, 0.7 + 0.15 * lv);
      break;
    }
    case 'light_neon': {
      const len = Math.max(0.8, k.w * 0.9), colA = k.col ? glowColour(k.col) : 0x4fe3ff;
      rose(k, -len / 2 + 0.1, 0, 0.34); rose(k, len / 2 - 0.1, 0, 0.34);
      k.box(len, 0.05, 0.12, m.black(), 0, -0.4, 0);
      const pulse = m.custom(`neonpulse:${colA}`, () => { const mt = new THREE.MeshStandardMaterial({ color: 0, emissive: colA, emissiveIntensity: 2.2, roughness: 1 }); mt.userData.ei = 2.2; mt.userData.live = true; m.glows.add(mt); return mt; });
      k.rod(0.022, len - 0.06, lv >= 3 ? pulse : m.glow(colA, 2.2), 0, -0.43, lv >= 2 ? 0.03 : 0);
      if (lv >= 2) k.rod(0.022, len - 0.06, m.glow(glowColour(env.c1), 2.2), 0, -0.43, -0.03);
      if (lv >= 3) { k.box(len + 0.04, 0.02, 0.16, m.gold(), 0, -0.36, 0); k.ticks.push(t => { pulse.emissiveIntensity = (pulse.userData.ei as number) * (0.85 + 0.15 * Math.sin(t * 2.2)) * (m.night ? 1.25 : 0.8); }); }
      k.light(0, -0.8, 0, colA, 4 + lv * 1.5, 6); k.pool(0, 0, 1.1 + 0.2 * lv, colA, 0.8);
      break;
    }
    case 'light_chandelier': {
      const metal = k.col ? m.paint(k.col) : lv >= 2 ? m.gold() : m.brass();
      const warm = m.glow(0xffd27a, 2.6);
      rose(k, 0, 0, 0.5);
      k.cyl(0.03, 0.05, 0.12, metal, 0, -0.62, 0, 10);
      const tiers = lv >= 2 ? 2 : 1;
      for (let t = 0; t < tiers; t++) {
        const R = 0.42 - t * 0.17, y = -0.62 - t * 0.2, nb = 8 - t * 3;
        k.tor(R, 0.018, metal, 0, y, 0, true, 6, 32);
        for (let i = 0; i < nb; i++) {
          const a = (i / nb) * Math.PI * 2;
          k.cyl(0.018, 0.022, 0.06, metal, Math.cos(a) * R, y, Math.sin(a) * R, 8);
          k.sph(0.045, warm, Math.cos(a) * R, y + 0.1, Math.sin(a) * R, 8, 6);
        }
      }
      if (lv >= 3) {
        const crystal = m.std(0xffffff, 0.05, 0.3, { emissive: 0xfff0d0, ei: 0.35 });
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.sph(0.025, crystal, Math.cos(a) * 0.36, -0.74 - (i % 2) * 0.05, Math.sin(a) * 0.36, 4, 3).scale.set(0.022, 0.05, 0.022); }
        k.sph(0.07, crystal, 0, -0.98, 0, 6, 4).scale.set(0.06, 0.12, 0.06);
      }
      k.light(0, -0.9, 0, 0xffd27a, 6 + lv * 2.5, 7); k.pool(0, 0, 1.3 + 0.3 * lv, 0xffc970, 0.9);
      break;
    }
    case 'light_ring': {
      const R = Math.min(0.85, span * 0.5) * [0.7, 0.85, 1][lv - 1];
      for (let i = 0; i < (lv >= 3 ? 3 : 2); i++) { const a = (i / (lv >= 3 ? 3 : 2)) * Math.PI * 2; rose(k, Math.cos(a) * R, Math.sin(a) * R, 0.45); }
      k.tor(R, 0.04, m.glow(k.col ? glowColour(k.col) : 0xffffff, 2.4), 0, -0.47, 0, true, 8, 48);
      k.tor(R, 0.055, k.body(m.white()), 0, -0.44, 0, true, 6, 48);
      if (lv >= 2) k.tor(R * 0.62, 0.03, m.glow(lv >= 3 ? glowColour(env.c1) : 0xdff4ff, 2.2), 0, -0.5, 0, true, 8, 40);
      if (lv >= 3) k.tor(R + 0.06, 0.012, m.gold(), 0, -0.44, 0, true, 6, 48);
      k.light(0, -0.9, 0, 0xffffff, 5 + lv * 2, 7); k.pool(0, 0, R + 0.8, 0xeaf6ff, 0.9);
      break;
    }
    case 'light_club': {
      // a low dark housing whose edges glow in the two club colours, so it reads as a lamp from above too
      const s = Math.min(0.7, span * 0.7);
      const g1 = m.glow(glowColour(env.c1), 2.4), g2 = m.glow(isPale(env.c2) ? 0xffffff : glowColour(env.c2), 2.4);
      rose(k, 0, 0, 0.22);
      k.box(s, 0.07, s, k.body(m.std(0x1b1d21, 0.4, 0.4)), 0, -0.29, 0);
      for (const sd of [-1, 1]) { k.box(s + 0.03, 0.035, 0.03, sd < 0 ? g1 : g2, 0, -0.275, sd * (s / 2 + 0.01)); k.box(0.03, 0.035, s + 0.03, sd < 0 ? g1 : g2, sd * (s / 2 + 0.01), -0.275, 0); }
      k.box(s / 2 - 0.04, 0.012, s - 0.08, g1, -s / 4, -0.302, 0); k.box(s / 2 - 0.04, 0.012, s - 0.08, g2, s / 4, -0.302, 0);
      if (lv >= 2) k.plane(s * 0.42, s * 0.48, m.pic('crest', env.crest, 0.6, 0, true), 0, -0.208, 0).rotation.x = -Math.PI / 2;
      if (lv >= 3) { k.box(s + 0.1, 0.02, s + 0.1, m.gold(), 0, -0.235, 0).scale.set(s + 0.1, 0.02, s + 0.1); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(0.006, 0.006, 0.2, m.gold(), sx * s * 0.45, -0.22, sz * s * 0.45, 4); }
      k.light(0, -0.7, 0, glowColour(env.c1), 4 + lv * 2, 6); k.pool(0, 0, 1.0 + 0.2 * lv, glowColour(env.c1), 0.9);
      break;
    }
  }
}

// ---------------------------------------------------------------- walls
function cup(k: K, mat: THREE.Material, x: number, y: number, z: number, s = 1) {
  k.lathe([[0.06, 0], [0.06, 0.02], [0.025, 0.04], [0.02, 0.1], [0.08, 0.15], [0.1, 0.26], [0.095, 0.3]], mat, x, y, z, 14, s);
  for (const sx of [-1, 1]) k.tor(0.045, 0.008, mat, x + sx * 0.1 * s, y + 0.21 * s, z, false, 5, 12).scale.setScalar(s);
}
function wallArt(k: K, id: string) {
  const { m, lv, env } = k;
  switch (id) {
    case 'wall_logo': {
      const y = 1.95, cw = Math.min(1.1, k.w * 0.55);
      k.cyl(cw * 0.62, cw * 0.62, 0.03, k.body(m.walnut()), 0, y, 0.015, 32).rotation.x = Math.PI / 2;
      k.plane(cw, cw * 1.16, m.pic('crest', env.crest, 0.6, 0, true), 0, y, 0.035);
      if (lv >= 2) for (const s of [-1, 1]) { k.box(0.14, 1.3, 0.02, m.paint(env.c1), s * (cw * 0.62 + 0.18), y - 0.65, 0.01); k.box(0.06, 1.3, 0.022, m.paint(isPale(env.c2) ? 0xeceff1 : env.c2), s * (cw * 0.62 + 0.18), y - 0.65, 0.012); }
      if (lv >= 3) { k.tor(cw * 0.64, 0.025, m.gold(), 0, y, 0.035, false, 8, 40); k.box(cw * 1.2, 0.03, 0.06, k.edge(), 0, y - cw * 0.7, 0.04); k.light(0, y, 0.6, 0xffe2a8, 2, 3); }
      break;
    }
    case 'wall_banners': {
      const n = 3, bw = Math.min(0.6, (k.w - 0.4) / n - 0.25);
      const rod = lv >= 3 ? m.gold() : lv === 2 ? m.brass() : m.darkMetal();
      for (let i = 0; i < n; i++) {
        const x = -k.w / 2 + (i + 0.5) * (k.w / n);
        const yr = new Date().getFullYear() - i * 2 - 1;
        const tex = m.tex(`banner:${i}:${env.c1}:${env.c2}:${yr}`, () => bannerCanvas(String(yr), k.col ?? env.c1, isPale(env.c2) && k.col == null ? '#f2f2f2' : env.c2, i));
        k.rod(0.015, bw + 0.16, rod, x, 2.82, 0.06);
        k.plane(bw, bw * 2, m.pic(`banner:${i}:${env.c1}:${env.c2}:${yr}:${k.col}`, tex, 0.9), x, 2.8 - bw, 0.06);
        if (lv >= 2) for (const s of [-1, 1]) { k.sph(0.025, rod, x + s * (bw / 2 + 0.08), 2.82, 0.06, 8, 6); k.cyl(0.004, 0.004, 0.25, m.paint(0xd4af37), x + s * (bw / 2 + 0.08), 2.55, 0.06, 4); k.cyl(0.02, 0.008, 0.07, m.gold(), x + s * (bw / 2 + 0.08), 2.49, 0.06, 6); }
        if (lv >= 3) { k.cyl(0.03, 0.045, 0.08, m.black(), x, 2.95, 0.2, 10).rotation.x = 0.6; k.light(x, 2.4, 0.4, 0xffe2a8, 0.8, 2); }
      }
      break;
    }
    case 'wall_photos': {
      const pw = k.w - 0.3, ph = pw / 3;
      const y = 1.8;
      if (lv >= 2) k.box(pw + 0.12, ph + 0.12, 0.035, k.body(lv >= 3 ? m.gold() : m.walnut()), 0, y - ph / 2 - 0.06, 0.017);
      else k.box(pw + 0.04, ph + 0.04, 0.012, k.body(m.std(0x2a2d33, 0.8, 0)), 0, y - ph / 2 - 0.02, 0.006);
      const tex = m.tex(`photos:${env.c1}:${env.c2}`, () => photoWallCanvas(env.c1, env.c2));
      k.plane(pw, ph, m.pic(`photos:${env.c1}:${env.c2}`, tex, 0.7, 0, true), 0, y, lv >= 2 ? 0.037 : 0.014);
      if (lv >= 3) { k.box(pw * 0.6, 0.04, 0.12, m.gold(), 0, y + ph / 2 + 0.12, 0.08); k.box(pw * 0.58, 0.012, 0.03, m.glow(0xfff0c8, 2.2), 0, y + ph / 2 + 0.11, 0.13); k.light(0, y, 0.6, 0xffe2a8, 1.6, 3); }
      break;
    }
    case 'wall_trophy': {
      const sw = k.w - 0.2;
      const shelf = k.body(lv >= 2 ? m.walnut() : m.oak());
      const silver = m.chrome(), gold = m.gold();
      if (lv >= 3) {   // a lit glass cabinet
        k.box(sw, 1.35, 0.04, m.walnut(), 0, 1.25, 0.02);
        for (const s of [-1, 1]) k.box(0.05, 1.35, 0.42, m.walnut(), s * (sw / 2 - 0.025), 1.25, 0.21);
        k.box(sw, 0.06, 0.42, m.walnut(), 0, 1.22, 0.21); k.box(sw, 0.06, 0.42, m.walnut(), 0, 2.56, 0.21);
        k.box(sw - 0.1, 1.28, 0.01, m.glass(0xeaf6ff, 0.18), 0, 1.28, 0.42);
        k.box(sw - 0.1, 0.02, 0.02, m.glow(0xfff0c8, 2.4), 0, 2.53, 0.36);
        k.box(sw - 0.1, 0.03, 0.36, m.glass(0xffffff, 0.3), 0, 1.86, 0.2);
        for (let i = 0; i < 5; i++) cup(k, i % 2 ? silver : gold, -sw / 2 + 0.35 + i * ((sw - 0.7) / 4), 1.28, 0.2, i === 2 ? 1.3 : 0.9);
        for (let i = 0; i < 6; i++) cup(k, i % 3 ? gold : silver, -sw / 2 + 0.3 + i * ((sw - 0.6) / 5), 1.89, 0.2, 0.75);
        k.light(0, 1.9, 0.7, 0xfff0c8, 2, 3);
      } else {
        for (let r = 0; r < lv; r++) {
          const y = 1.45 + r * 0.55;
          k.box(sw, 0.045, 0.3, shelf, 0, y, 0.15);
          for (const s of [-1, 1]) k.box(0.03, 0.18, 0.2, k.trim(), s * (sw / 2 - 0.2), y - 0.18, 0.1);
          const nc = lv === 1 ? 3 : 5 - r;
          for (let i = 0; i < nc; i++) cup(k, (i + r) % 2 ? silver : gold, -sw / 2 + 0.4 + i * ((sw - 0.8) / Math.max(1, nc - 1)), y + 0.045, 0.15, 0.85);
        }
      }
      break;
    }
    case 'wall_motto': {
      const y = 2.55, mw = k.w - 0.2;
      const colr = k.col ?? (isPale(env.c2) ? '#7fe6ff' : env.c2);
      const neon = lv >= 2;
      const tex = m.tex(`motto:${colr}:${neon}`, () => mottoCanvas('ОДНА КОМАНДА — ОДНА ЦЕЛЬ', neon ? colr : '#1b1d21', neon));
      if (lv >= 3) k.box(mw + 0.1, 0.5, 0.03, m.black(), 0, y - 0.25, 0.015);
      const mat = neon ? m.basic(`motto:${colr}:${neon}`, tex, true) : m.pic(`motto:${colr}:${neon}`, tex, 0.9, 0, true);
      k.plane(mw, mw / 8, mat, 0, y, lv >= 3 ? 0.035 : 0.012);
      if (neon) k.light(0, y, 0.5, new THREE.Color(colr).getHex(), 1.5 + lv * 0.5, 3);
      if (lv >= 3) {
        const bm = mat as THREE.MeshBasicMaterial;
        k.ticks.push(t => { const f = Math.sin(t * 13) > 0.97 ? 0.55 : 1; bm.color.setScalar(f * (0.92 + 0.08 * Math.sin(t * 3))); });
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- tech
function tech(k: K, id: string) {
  const { m, lv, env } = k;
  switch (id) {
    case 'tech_tv': {
      const tw = Math.min(1.6, k.w * 0.8), th = tw * 0.5625, y = 1.65;
      k.box(0.3, 0.2, 0.05, m.darkMetal(), 0, y - 0.1, 0.025);
      const bez = lv >= 2 ? 0.03 : 0.07;
      k.box(tw + bez * 2, th + bez * 2, lv >= 2 ? 0.04 : 0.08, k.body(m.std(0x111317, 0.35, 0.2)), 0, y - th / 2 - bez, 0.07);
      k.plane(tw, th, env.tv, 0, y, lv >= 2 ? 0.092 : 0.112);
      if (lv >= 2) { k.box(tw * 0.7, 0.07, 0.08, m.std(0x16181c, 0.5, 0.2), 0, y - th / 2 - 0.2, 0.06); k.box(tw * 0.66, 0.04, 0.005, m.std(0x2a2d33, 0.9, 0), 0, y - th / 2 - 0.185, 0.101); }
      if (lv >= 3) { k.box(tw + 0.3, th + 0.3, 0.01, m.glow(0x5f9dff, 1.6), 0, y - th / 2 - 0.15, 0.006); k.box(tw + bez * 2 + 0.02, 0.02, 0.02, m.gold(), 0, y + th / 2 + bez, 0.08); }
      k.light(0, y, 0.7, 0x8fb8ff, 1.5 + lv * 0.5, 3);
      break;
    }
    case 'tech_tv_wall': {
      const sw = Math.min(1.75, (k.w - 0.4) / 2), sh = sw * 0.5625, y0 = 1.75 - sh;
      k.box(sw * 2 + 0.1, sh * 2 + 0.1, 0.06, k.body(m.std(0x111317, 0.35, 0.2)), 0, y0 - 0.05, 0.04);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) k.plane(sw - 0.02, sh - 0.02, env.tv, (i - 0.5) * sw, y0 + (j + 0.5) * sh, 0.072);
      if (lv >= 2) for (const s of [-1, 1]) { k.box(0.25, 0.7, 0.18, m.std(0x16181c, 0.5, 0.2), s * (sw + 0.3), y0 + sh - 0.35, 0.09); k.cyl(0.07, 0.07, 0.01, m.std(0x303338, 0.6, 0.2), s * (sw + 0.3), y0 + sh, 0.18, 14).rotation.x = Math.PI / 2; }
      if (lv >= 3) { k.box(sw * 2 + 0.22, 0.025, 0.02, k.edge(), 0, y0 + sh * 2 + 0.06, 0.08); k.box(sw * 2 + 0.22, 0.025, 0.02, k.edge(), 0, y0 - 0.08, 0.08); }
      k.light(0, 1.75, 0.9, 0x8fb8ff, 2.5 + lv * 0.5, 4);
      break;
    }
    case 'tech_sound': {
      const cab = k.body(m.std(0x16181c, 0.6, 0.1));
      const cone = m.std(0x303338, 0.7, 0.1);
      const ring = m.custom('soundpulse', () => { const mt = new THREE.MeshStandardMaterial({ color: 0, emissive: 0x4fe3ff, emissiveIntensity: 1.6, roughness: 1 }); mt.userData.ei = 1.6; mt.userData.live = true; m.glows.add(mt); return mt; });
      const tower = (x: number, h: number) => {
        k.rbox(0.36, h, 0.34, 0.02, cab, x, 0.02, -0.05);
        for (const [yy, r] of [[h * 0.3, 0.13], [h * 0.62, 0.1], [h * 0.86, 0.05]] as const) {
          k.cyl(r, r, 0.02, cone, x, yy, 0.12, 18).rotation.x = Math.PI / 2;
          if (lv >= 3 && r > 0.06) k.tor(r + 0.012, 0.008, ring, x, yy, 0.125, false, 6, 24);
        }
      };
      tower(lv >= 2 ? -0.18 : 0, 1.1);
      if (lv >= 2) { k.rbox(0.38, 0.42, 0.4, 0.02, cab, 0.22, 0.02, 0.0); k.cyl(0.13, 0.13, 0.02, cone, 0.22, 0.24, 0.21, 18).rotation.x = Math.PI / 2; }
      for (const s of [-1, 1]) k.cyl(0.02, 0.02, 0.02, m.rubber(), s * 0.15, 0, -0.05, 6);
      if (lv >= 3) { k.ticks.push(t => { ring.emissiveIntensity = (0.6 + 0.4 * Math.abs(Math.sin(t * 4.2))) * 1.8 * (m.night ? 1.25 : 0.8); }); k.light(0, 0.6, 0.5, 0x4fe3ff, 1, 2); }
      break;
    }
    case 'tech_scoreboard': {
      const bw = k.w - 0.3, bh = bw / 3, y = 2.2;
      k.box(bw + 0.1, bh + 0.1, 0.12, m.std(0x14161a, 0.5, 0.2), 0, y - bh / 2 - 0.05, 0.06);
      const tex = m.tex(`score:${env.ctx.club.name}`, () => scoreboardCanvas(env.ctx.club.name));
      k.plane(bw, bh, m.basic(`score:${env.ctx.club.name}`, tex), 0, y, 0.122);
      if (lv >= 2) { k.box(bw + 0.18, 0.05, 0.14, k.body(m.paint(env.c1)), 0, y + bh / 2 + 0.05, 0.07); k.box(bw + 0.18, 0.05, 0.14, k.body(m.paint(env.c1)), 0, y - bh / 2 - 0.1, 0.07); }
      if (lv >= 3) { for (const s of [-1, 1]) { k.box(0.025, bh + 0.2, 0.02, k.edge(), s * (bw / 2 + 0.1), y - bh / 2 - 0.1, 0.13); k.cyl(0.05, 0.08, 0.2, m.gold(), s * (bw / 2 + 0.22), y - 0.1, 0.12, 10).rotation.z = s * 1.2; } }
      k.light(0, y, 0.6, 0xff8a5c, 1 + lv * 0.5, 3);
      break;
    }
    case 'tech_tablet': {
      const pole = lv >= 3 ? m.gold() : m.steel();
      k.cyl(0.2, 0.22, 0.03, pole, 0, 0, 0, 16);
      k.cyl(0.018, 0.018, 1.05, pole, 0, 0.03, 0, 8);
      const tw = lv >= 3 ? 0.55 : 0.42, th = tw * 0.68;
      const head = k.group(0, 1.15, 0.03); head.rotation.x = -0.35;
      k.box(tw, th, 0.025, k.body(m.std(0x111317, 0.4, 0.2)), 0, -th / 2, 0, head);
      const scr = m.tex('tablet', () => whiteboardCanvas());
      k.plane(tw - 0.04, th - 0.04, lv >= 2 ? m.basic('tablet', scr) : m.pic('tablet', scr, 0.5), 0, 0, 0.0135, head);
      if (lv >= 2) k.box(0.3, 0.05, 0.2, m.std(0x2a2d33, 0.5, 0.2), 0, 0.8, 0.05);
      if (lv >= 3) { k.box(tw + 0.04, 0.012, 0.012, k.edge(), 0, -th / 2 - 0.02, 0.02, head); k.light(0, 1.2, 0.5, 0x9fd8ff, 0.8, 2); }
      break;
    }
  }
}

// ---------------------------------------------------------------- comfort
function sofa(k: K, leather: boolean) {
  const { m, lv, env } = k;
  const sw = k.w - 0.12, sd = k.d - 0.15;
  const def = leather ? m.leather(0x3b2a1e) : m.fabric(isPale(env.c1) ? 0x4b5563 : env.c1);
  const mat = k.col ? (leather ? m.leather(k.col) : m.fabric(k.col)) : def;
  const z0 = -sd / 2;
  k.rbox(sw, 0.2, sd, 0.04, mat, 0, 0.1, 0);
  k.rbox(sw, 0.5, 0.2, 0.06, mat, 0, 0.3, z0 + 0.1);
  for (const s of [-1, 1]) k.rbox(0.18, 0.36, sd, 0.06, mat, s * (sw / 2 - 0.09), 0.18, 0);
  const nc = lv >= 2 ? 3 : 2, cw = (sw - 0.38) / nc;
  for (let i = 0; i < nc; i++) k.rbox(cw - 0.02, 0.12, sd - 0.24, 0.05, mat, -sw / 2 + 0.19 + (i + 0.5) * cw, 0.3, 0.06);
  if (leather) for (let i = 0; i < 9; i++) for (const yy of [0.52, 0.66]) k.sph(0.014, m.leather(darker(k.col ?? '#3b2a1e', 0.6)), -sw / 2 + 0.3 + i * ((sw - 0.6) / 8), yy, z0 + 0.205, 6, 4);
  const legs = lv >= 3 ? m.chrome() : m.walnut();
  for (const s of [-1, 1]) for (const zz of [-1, 1]) k.cyl(0.03, 0.025, 0.1, legs, s * (sw / 2 - 0.1), 0, zz * (sd / 2 - 0.08), 8);
  if (lv >= 2) for (const s of [-1, 1]) { const p = k.rbox(0.3, 0.28, 0.1, 0.04, m.fabric(isPale(env.c2) ? 0xeeeeee : env.c2), s * (sw / 2 - 0.36), 0.38, z0 + 0.26); p.rotation.z = s * 0.15; p.rotation.x = -0.2; }
  if (lv >= 3) {
    k.box(sw - 0.1, 0.015, 0.015, k.edge(), 0, 0.06, sd / 2 - 0.02);
    if (leather) for (let i = 0; i < 14; i++) k.sph(0.01, m.gold(), -sw / 2 + 0.2 + i * ((sw - 0.4) / 13), 0.3, sd / 2 + 0.002, 4, 3);
    else k.box(sw, 0.02, 0.02, m.gold(), 0, 0.29, sd / 2 + 0.005);
  }
}

function comfort(k: K, id: string) {
  const { m, lv, env } = k;
  switch (id) {
    case 'comfort_sofa': sofa(k, false); break;
    case 'comfort_sofa_leather': sofa(k, true); break;
    case 'comfort_massage': {
      const tw = k.w - 0.3, td = Math.min(0.7, k.d - 0.25);
      k.rbox(tw, 0.12, td, 0.05, k.body(m.leather(0x1f2a3a)), 0, 0.68, 0);
      const legs = lv >= 3 ? m.gold() : m.chrome();
      for (const s of [-1, 1]) for (const zz of [-1, 1]) k.cyl(0.025, 0.025, 0.68, legs, s * (tw / 2 - 0.12), 0, zz * (td / 2 - 0.08), 8);
      for (const s of [-1, 1]) k.box(0.025, 0.025, td - 0.12, legs, s * (tw / 2 - 0.12), 0.2, 0);
      k.rbox(0.42, 0.06, td - 0.1, 0.02, m.white(), tw / 2 - 0.3, 0.8, 0);
      if (lv >= 2) { k.tor(0.1, 0.04, k.body(m.leather(0x1f2a3a)), -tw / 2 - 0.08, 0.76, 0, true, 8, 20); k.rod(0.06, td - 0.2, m.fabric(env.c1), -tw / 2 + 0.25, 0.86, 0, 'z', 12); }
      if (lv >= 3) {
        const cx = tw / 2 + 0.02;
        k.box(0.3, 0.6, 0.3, m.walnut(), cx, 0, -td / 2 + 0.1).scale.set(0.24, 0.6, 0.26);
        for (let i = 0; i < 3; i++) k.cyl(0.025, 0.03, 0.12, m.std([0xf2c53d, 0x4f9e5a, 0xffffff][i], 0.2, 0.1, { transparent: true, opacity: 0.8 }), cx - 0.06 + i * 0.06, 0.6, -td / 2 + 0.1, 8);
        k.cyl(0.08, 0.04, 0.1, m.glow(0xffd8a0, 1.6), cx, 0.72, -td / 2 + 0.1, 10);
        k.light(cx, 0.9, 0, 0xffd8a0, 0.8, 2);
      }
      break;
    }
    case 'comfort_sauna': case 'comfort_jacuzzi': {
      const sauna = id === 'comfort_sauna';
      const dw = 0.86, dx = -k.w / 2 + 0.75;
      if (lv >= 2) {   // the cladding of the room behind: wood boards or tiles
        k.box(k.w - 0.1, 2.3, 0.03, sauna ? m.std(0xc48a4a, 0.75, 0) : m.std(0xdfeef5, 0.3, 0.05), 0, 0, 0.015);
        for (let i = 0; i < 9; i++) k.box(k.w - 0.1, 0.01, 0.005, sauna ? m.std(0x8a5a2b, 0.8, 0) : m.std(0xa9c6d4, 0.5, 0), 0, 0.25 * (i + 1), 0.033);
      }
      k.box(dw, 2.02, 0.06, k.body(sauna ? m.std(0xb27a3b, 0.7, 0) : m.std(0xe6f0f5, 0.35, 0.05)), dx, 0, 0.06);
      for (let i = 0; i < 6; i++) if (sauna) k.box(0.005, 2.0, 0.004, m.std(0x7a4a22, 0.8, 0), dx - dw / 2 + 0.07 + i * 0.145, 0.01, 0.093);
      const frame = lv >= 3 ? m.gold() : m.std(0x3a3f46, 0.5, 0.3);
      k.box(0.07, 2.1, 0.1, frame, dx - dw / 2 - 0.035, 0, 0.05); k.box(0.07, 2.1, 0.1, frame, dx + dw / 2 + 0.035, 0, 0.05); k.box(dw + 0.14, 0.07, 0.1, frame, dx, 2.06, 0.05);
      const win = m.glow(sauna ? 0xffa64d : 0x5fd3ff, 1.8);
      k.cyl(0.17, 0.17, 0.02, win, dx, 1.42, 0.09, 24).rotation.x = Math.PI / 2;
      k.tor(0.18, 0.02, m.chrome(), dx, 1.42, 0.1, false, 6, 24);
      k.box(0.03, 0.22, 0.04, m.chrome(), dx + dw / 2 - 0.1, 0.95, 0.11);
      // the sign next to the door
      const sx = dx + dw / 2 + 0.45;
      k.rbox(0.5, 0.16, 0.03, 0.02, sauna ? m.walnut() : m.std(0x2b6cb0, 0.4, 0.1), sx, 1.75, 0.03);
      k.box(0.4, 0.04, 0.005, m.glow(sauna ? 0xffd8a0 : 0xdff4ff, 1.2), sx, 1.81, 0.047);
      if (lv >= 2) {
        if (sauna) { k.rbox(0.1, 0.32, 0.02, 0.01, m.walnut(), sx, 1.15, 0.03); k.cyl(0.012, 0.012, 0.22, m.std(0xd63b3b, 0.4, 0), sx, 1.2, 0.045, 6); }
        else { k.box(0.6, 0.03, 0.06, m.chrome(), sx, 1.2, 0.08); k.rbox(0.42, 0.5, 0.04, 0.03, m.fabric(0xffffff), sx, 0.72, 0.1); }
      }
      if (lv >= 3) {   // steam puffs from under the door, the floor lit by it
        k.box(dw, 0.02, 0.02, m.glow(sauna ? 0xffa64d : 0x5fd3ff, 2.2), dx, 0.0, 0.12);
        steam(k, dx, 0.15, 0.2, 0.5, 0.25, 8);
        k.light(dx, 0.8, 0.6, sauna ? 0xffa64d : 0x5fd3ff, 1.5, 3);
        if (!sauna) { const bub = m.custom('bubbles', () => { const mt = new THREE.MeshStandardMaterial({ color: 0, emissive: 0x9fe8ff, emissiveIntensity: 1.5, roughness: 1 }); mt.userData.ei = 1.5; mt.userData.live = true; m.glows.add(mt); return mt; }); k.cyl(0.13, 0.13, 0.025, bub, dx, 1.42, 0.1, 24).rotation.x = Math.PI / 2; k.ticks.push(t => { bub.emissiveIntensity = (1 + 0.5 * Math.sin(t * 5)) * (m.night ? 1.25 : 0.8); }); }
      } else k.light(dx, 1.4, 0.5, sauna ? 0xffa64d : 0x5fd3ff, 1, 2.5);
      break;
    }
    case 'comfort_fridge': {
      const fw = 0.72, fd = 0.62, fh = lv >= 2 ? 1.8 : 1.65;
      const z0 = -k.d / 2 + 0.06 + fd / 2;
      k.rbox(fw, fh, fd, 0.03, k.body(m.std(0x2b2f36, 0.35, 0.35)), 0, 0, z0);
      k.box(fw - 0.1, fh - 0.3, 0.01, m.std(0xbfe8ff, 0.1, 0.1, { emissive: 0x7fd4ff, ei: 0.7, transparent: true, opacity: 0.6 }), 0, 0.2, z0 + fd / 2 + 0.004);
      const cols = [env.c1, isPale(env.c2) ? '#ffffff' : env.c2, '#f2c53d', '#4f9e5a'];
      for (let r = 0; r < 3; r++) {
        k.box(fw - 0.12, 0.012, fd - 0.12, m.glass(0xffffff, 0.4), 0, 0.3 + r * 0.42, z0);
        for (let i = 0; i < 5; i++) k.cyl(0.035, 0.035, 0.2, m.std(cols[(i + r) % 4], 0.25, 0.2), -0.24 + i * 0.12, 0.31 + r * 0.42, z0 + 0.1, 8);
      }
      k.box(0.03, 0.6, 0.04, lv >= 3 ? m.gold() : m.chrome(), fw / 2 - 0.08, 0.6, z0 + fd / 2 + 0.03);
      if (lv >= 2) k.box(fw - 0.1, 0.12, 0.01, m.glow(glowColour(env.c1), 1.8), 0, fh - 0.18, z0 + fd / 2 + 0.006);
      if (lv >= 3) { k.plane(0.12, 0.14, m.pic('crest', env.crest, 0.6, 0, true), 0, fh - 0.12, z0 + fd / 2 + 0.012); k.box(fw + 0.02, 0.02, fd + 0.02, k.edge(), 0, 0.01, z0); }
      k.light(0, 0.9, z0 + fd / 2 + 0.5, 0x7fd4ff, 1 + lv * 0.4, 2.5);
      break;
    }
  }
}

/** Steam: a few soft puffs rising and fading, drawn as one point cloud. */
export function steam(k: K, x: number, y: number, z: number, spread: number, rise: number, n: number) {
  if (k.env.tier === 0) n = Math.ceil(n / 2);
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, rise * 2, 0), 2);
  const pts = new THREE.Points(geo, k.env.steam);
  const holder = k.keep(k.group(x, y, z));
  holder.add(pts);
  const seeds = Array.from({ length: n }, (_, i) => [Math.random(), (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread * 0.5, i / n]);
  const attr = geo.attributes.position as THREE.BufferAttribute;
  k.ticks.push(t => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const f = (t * 0.22 + s[3]) % 1;
      pos[i * 3] = s[1] * (0.6 + f) + Math.sin(t + i) * 0.04;
      pos[i * 3 + 1] = f * rise * 3;
      pos[i * 3 + 2] = s[2] * (0.6 + f);
    }
    attr.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- extras
function extras(k: K, id: string) {
  const { m, lv, env } = k;
  switch (id) {
    case 'extra_whiteboard': {
      const bw = Math.min(1.7, k.w * 0.85), bh = bw * 0.55, y = 1.55;
      k.box(bw + 0.06, bh + 0.06, 0.035, k.body(lv >= 2 ? m.chrome() : m.steel()), 0, y - bh / 2 - 0.03, 0.018);
      const tex = m.tex('whiteboard', () => whiteboardCanvas());
      k.plane(bw, bh, m.pic('whiteboard', tex, lv >= 3 ? 0.2 : 0.6, 0), 0, y, 0.037);
      k.box(bw * 0.6, 0.03, 0.07, m.steel(), 0, y - bh / 2 - 0.06, 0.05);
      for (let i = 0; i < 3; i++) k.rod(0.008, 0.12, m.std([0xd63b3b, 0x2b6cb0, 0x111111][i], 0.4, 0), -0.2 + i * 0.15, y - bh / 2 - 0.02, 0.06);
      if (lv >= 2) { k.cyl(0.05, 0.05, 0.02, m.std(0x111111, 0.5, 0.1), bw / 2 - 0.15, y + bh / 2 - 0.2, 0.05, 12).rotation.x = Math.PI / 2; k.cyl(0.05, 0.05, 0.02, m.std(0xd63b3b, 0.5, 0.1), bw / 2 - 0.3, y + bh / 2 - 0.2, 0.05, 12).rotation.x = Math.PI / 2; }
      if (lv >= 3) { k.box(bw + 0.1, 0.014, 0.014, k.edge(), 0, y + bh / 2 + 0.04, 0.03); k.box(bw + 0.1, 0.014, 0.014, k.edge(), 0, y - bh / 2 - 0.05, 0.03); k.light(0, y, 0.5, 0xffffff, 0.8, 2); }
      break;
    }
    case 'extra_hydration': {
      const body = k.body(m.std(0xf3f4f6, 0.45, 0.05));
      k.rbox(0.36, 0.95, 0.36, 0.03, body, 0, 0, -0.1);
      k.cyl(0.15, 0.13, 0.42, m.std(0x9fd8ff, 0.08, 0.1, { transparent: true, opacity: 0.7 }), 0, 0.95, -0.1, 16);
      k.box(0.1, 0.06, 0.08, m.std(0x3b82f6, 0.4, 0.1), -0.06, 0.62, 0.1); k.box(0.1, 0.06, 0.08, m.std(0xd63b3b, 0.4, 0.1), 0.06, 0.62, 0.1);
      for (let i = 0; i < 4; i++) k.cyl(0.03, 0.022, 0.08, m.white(), 0.24, 0.95 + i * 0.012, -0.2 + i * 0.0, 8);
      if (lv >= 2) { k.cyl(0.14, 0.14, 0.4, m.paint(env.c1), -0.28, 0, 0.18, 16); k.cyl(0.15, 0.15, 0.06, m.white(), -0.28, 0.4, 0.18, 16); k.cyl(0.02, 0.02, 0.08, m.white(), -0.28, 0.2, 0.33, 6).rotation.x = Math.PI / 2; }
      if (lv >= 3) { k.box(0.38, 0.02, 0.38, m.chrome(), 0, 0.95, -0.1); k.box(0.12, 0.02, 0.01, m.glow(0x7fd4ff, 2), 0, 0.72, 0.085); k.light(0, 0.8, 0.4, 0x7fd4ff, 0.6, 1.5); }
      break;
    }
    case 'extra_sharpener': {
      const bw = k.w - 0.2;
      const top = k.body(m.std(0x3b4048, 0.5, 0.4));
      k.box(bw, 0.06, 0.6, top, 0, 0.84, 0);
      for (const s of [-1, 1]) for (const zz of [-1, 1]) k.box(0.05, 0.84, 0.05, m.darkMetal(), s * (bw / 2 - 0.06), 0, zz * 0.24);
      k.box(bw - 0.1, 0.03, 0.5, m.darkMetal(), 0, 0.2, 0);
      const mx = -bw / 4;
      k.rbox(0.5, 0.32, 0.36, 0.03, lv >= 3 ? m.paint(env.c1) : m.std(0x6b7280, 0.5, 0.3), mx, 0.9, -0.05);
      k.cyl(0.14, 0.14, 0.05, m.chrome(), mx + 0.3, 1.08, 0, 18).rotation.z = Math.PI / 2;
      k.box(0.2, 0.12, 0.2, m.glass(0xffffff, 0.3), mx + 0.3, 1.16, 0);
      const spark = m.custom('sparks', () => { const mt = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff7a2a, emissiveIntensity: 2, roughness: 1 }); mt.userData.ei = 2; mt.userData.live = true; m.glows.add(mt); return mt; });
      for (let i = 0; i < 4; i++) k.box(0.006, 0.006, 0.08, spark, mx + 0.32 + i * 0.02, 0.98 - i * 0.02, 0.12 + i * 0.03).rotation.y = (i - 1.5) * 0.4;
      k.ticks.push(t => { spark.emissiveIntensity = Math.sin(t * 23) > 0.2 ? 2.4 : 0.3; });
      if (lv >= 2) { const sk = k.group(bw / 4, 0.9, 0); sk.add(skate(env.kit)); sk.rotation.y = 1.2; k.box(bw * 0.4, 0.5, 0.03, m.walnut(), bw / 4, 0.96, -0.28); for (let i = 0; i < 4; i++) k.box(0.02, 0.18, 0.02, m.chrome(), bw / 4 - 0.15 + i * 0.1, 1.15, -0.25); }
      if (lv >= 3) { k.cyl(0.07, 0.04, 0.1, m.glow(0xfff0c8, 2), mx, 1.5, 0, 10); k.cyl(0.01, 0.01, 0.3, m.chrome(), mx, 1.22, -0.1, 6); k.box(bw, 0.014, 0.014, k.edge(), 0, 0.84, 0.3); k.light(mx, 1.4, 0.3, 0xffb070, 1.2, 2.5); }
      break;
    }
    case 'extra_stick_rack': {
      const wood = k.body(lv >= 3 ? m.walnut() : m.oak());
      const n = [5, 7, 9][lv - 1];
      k.box(0.8, 0.08, 0.32, wood, 0, 0, -0.1);
      k.box(0.8, 0.05, 0.12, wood, 0, 1.1, -0.28);
      for (const s of [-1, 1]) k.box(0.05, 1.15, 0.05, wood, s * 0.38, 0, -0.3);
      const cols = [0x23262b, 0xeeeeee, 0x23262b, new THREE.Color(env.c1).getHex(), 0x23262b];
      for (let i = 0; i < n; i++) {
        const x = -0.33 + i * (0.66 / (n - 1));
        const st = k.group(x, 0.08, -0.15); st.rotation.x = -0.12;
        k.box(0.026, 1.35, 0.03, m.std(cols[i % cols.length], 0.4, 0.1), 0, 0, 0, st);
        k.box(0.03, 0.04, 0.24, m.std(0x111111, 0.6, 0), 0, -0.02, 0.1, st);
        k.box(0.03, 0.16, 0.034, m.std(0xe8e8e8, 0.9, 0), 0, 1.15, 0, st);
      }
      if (lv >= 2) k.box(0.84, 0.03, 0.34, m.chrome(), 0, 0.08, -0.1);
      if (lv >= 3) { k.box(0.84, 0.03, 0.14, m.gold(), 0, 1.15, -0.28); k.plane(0.18, 0.21, m.pic('crest', env.crest, 0.6, 0, true), 0, 0.95, -0.25); }
      break;
    }
    case 'extra_mascot': {
      const fur = k.col ? m.fabric(k.col) : m.fabric(env.c1), fur2 = m.fabric(isPale(env.c2) ? 0xf3f1ec : env.c2);
      const base = lv >= 3 ? 0.18 : 0;
      if (lv >= 3) { k.cyl(0.36, 0.4, 0.18, m.std(0xf3f1ec, 0.3, 0.05), 0, 0, 0, 24); k.tor(0.37, 0.015, m.gold(), 0, 0.18, 0, true, 6, 32); }
      k.sph(0.3, fur, 0, base + 0.45, 0, 16, 12).scale.set(0.3, 0.36, 0.27);
      k.sph(0.22, fur2, 0, base + 0.95, 0, 16, 12);
      for (const s of [-1, 1]) {
        k.sph(0.08, fur, s * 0.17, base + 1.15, -0.02, 10, 8);
        k.sph(0.04, m.std(0x111111, 0.3, 0), s * 0.08, base + 1.0, 0.19, 8, 6);
        k.limb([s * 0.25, base + 0.6, 0], [s * 0.42, base + 0.35, 0.1], 0.07, fur);
        k.sph(0.12, fur2, s * 0.14, base + 0.08, 0.06, 10, 8).scale.set(0.12, 0.08, 0.17);
      }
      k.sph(0.06, m.std(0x111111, 0.3, 0), 0, base + 0.92, 0.21, 8, 6);
      if (lv >= 2) { k.cyl(0.29, 0.3, 0.28, m.fabric(isPale(env.c2) ? 0xffffff : env.c2), 0, base + 0.45, 0, 18).scale.set(0.3, 0.28, 0.27); k.plane(0.16, 0.18, m.pic('crest', env.crest, 0.6, 0, true), 0, base + 0.62, 0.29); }
      if (lv >= 3) { k.cyl(0.13, 0.15, 0.1, m.gold(), 0, base + 1.12, 0, 10); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.cyl(0, 0.03, 0.08, m.gold(), Math.cos(a) * 0.12, base + 1.22, Math.sin(a) * 0.12, 6); } }
      break;
    }
  }
}

// ---------------------------------------------------------------- the new things
function fresh(k: K, model: string) {
  const { m, lv, env } = k;
  switch (model) {
    case 'bench': {
      const bw = k.w - 0.1;
      const plank = k.body(lv >= 2 ? m.walnut() : m.oak());
      // round 8: three planks with gaps and eased edges on a steel frame with feet; a slatted shoe shelf below
      for (const z of [-0.135, 0, 0.135]) k.rbox(bw, 0.055, 0.125, 0.02, plank, 0, 0.425, z);
      for (const s of [-1, 1]) k.box(bw - 0.1, 0.04, 0.03, k.trim(), 0, 0.385, s * 0.16);
      for (const s of [-1, 0, 1]) {
        for (const z of [-0.14, 0.14]) { k.box(0.045, 0.39, 0.045, k.trim(), s * (bw / 2 - 0.15), 0, z); k.box(0.065, 0.015, 0.065, m.rubber(), s * (bw / 2 - 0.15), 0, z); }
        k.box(0.045, 0.04, 0.33, k.trim(), s * (bw / 2 - 0.15), 0.34, 0);
      }
      for (const z of [-0.12, -0.04, 0.04, 0.12]) k.box(bw - 0.24, 0.02, 0.055, plank, 0, 0.12, z);
      k.box(bw - 0.2, 0.025, 0.025, k.trim(), 0, 0.1, -0.15); k.box(bw - 0.2, 0.025, 0.025, k.trim(), 0, 0.1, 0.15);
      if (lv >= 2) {
        k.rbox(bw - 0.06, 0.07, 0.36, 0.03, m.fabric(k.col ?? env.c1), 0, 0.48, 0);
        for (let i = 0; i < 5; i++) { const sx = -bw / 2 + 0.35 + i * ((bw - 0.7) / 4); k.rbox(0.14, 0.1, 0.26, 0.03, m.std(i % 2 ? 0x111111 : 0xeeeeee, 0.6, 0), sx, 0.15, 0); }
      }
      if (lv >= 3) { k.box(bw - 0.1, 0.014, 0.014, k.edge(), 0, 0.38, 0.19); for (const s of [-1, 1]) k.box(0.06, 0.06, 0.42, m.gold(), s * (bw / 2 - 0.02), 0.42, 0); }
      break;
    }
    case 'ice_bath': {
      const tw = k.w - 0.2, td = k.d - 0.2, th = 0.7, t = 0.08;
      const shell = k.body(m.std(0xc4ccd4, 0.25, 0.8));
      // a hollow tub: four walls and a floor, the icy water inside
      for (const s of [-1, 1]) { k.rbox(tw, th, t, 0.03, shell, 0, 0, s * (td / 2 - t / 2)); k.rbox(t, th, td - 2 * t + 0.02, 0.03, shell, s * (tw / 2 - t / 2), 0, 0); }
      k.box(tw - 0.1, 0.06, td - 0.1, shell, 0, 0, 0);
      k.box(tw - 2 * t, 0.012, td - 2 * t, m.std(0x8fe3ff, 0.05, 0.1, { emissive: 0x3fa9ff, ei: 0.45, transparent: true, opacity: 0.78 }), 0, 0.54, 0);
      k.box(tw - 2 * t, 0.5, td - 2 * t, m.std(0x6fc8ee, 0.2, 0.05), 0, 0.04, 0);   // the water's body
      const ice = m.std(0xf2fbff, 0.08, 0.1, { transparent: true, opacity: 0.9 });
      for (let i = 0; i < 9; i++) { const c = k.box(0.09, 0.07, 0.09, ice, -tw / 2 + 0.2 + (i * 0.37) % (tw - 0.4), 0.52, -td / 2 + 0.18 + ((i * 0.23) % (td - 0.36))); c.rotation.y = i * 0.7; }
      const rim = lv >= 3 ? m.gold() : m.chrome();
      for (const s of [-1, 1]) { k.box(tw + 0.02, 0.04, t + 0.02, rim, 0, th, s * (td / 2 - t / 2)); k.box(t + 0.02, 0.04, td, rim, s * (tw / 2 - t / 2), th, 0); }
      if (lv >= 2) { k.box(0.5, 0.18, 0.28, m.std(0x3a3f46, 0.6, 0.3), tw / 2 - 0.35, 0, td / 2 + 0.0); k.rbox(0.08, 0.3, 0.02, 0.01, m.white(), -tw / 2 + 0.15, th, -td / 2 + 0.05); k.cyl(0.01, 0.01, 0.22, m.std(0x2b6cb0, 0.4, 0), -tw / 2 + 0.15, th + 0.04, -td / 2 + 0.07, 6); }
      if (lv >= 3) { k.box(tw - 0.2, 0.015, 0.015, k.edge(), 0, 0.02, td / 2 + 0.005); k.rbox(0.5, 0.08, 0.3, 0.03, m.fabric(env.c1), -tw / 2 + 0.35, th + 0.02, td / 2 - 0.15); k.light(0, 1.0, 0, 0x7fd8ff, 1, 2.5); }
      steam(k, 0, 0.6, 0, tw * 0.6, 0.35, 10);
      break;
    }
    case 'bike': {
      const frame = k.body(lv >= 3 ? m.std(0x1b1d21, 0.3, 0.6) : m.std(0x2b2f36, 0.4, 0.4));
      const L = k.d - 0.3;
      k.box(0.5, 0.06, 0.12, m.rubber(), 0, 0, -L / 2 + 0.1); k.box(0.5, 0.06, 0.12, m.rubber(), 0, 0, L / 2 - 0.1);
      k.box(0.08, 0.06, L - 0.2, frame, 0, 0.04, 0);
      k.cyl(0.24, 0.24, 0.08, lv >= 2 ? m.chrome() : m.steel(), 0, 0.42, L / 2 - 0.3, 24).rotation.z = Math.PI / 2;
      k.tor(0.24, 0.025, m.rubber(), 0, 0.42, L / 2 - 0.3, false, 6, 24).rotation.y = Math.PI / 2;
      k.limb([0, 0.08, -0.2], [0, 0.85, -0.3], 0.035, frame);
      k.limb([0, 0.1, 0.3], [0, 1.05, L / 2 - 0.25], 0.035, frame);
      k.limb([0, 0.35, -0.22], [0, 0.4, L / 2 - 0.3], 0.03, frame);
      k.rbox(0.2, 0.06, 0.28, 0.03, m.leather(0x1b1d21), 0, 0.86, -0.32);
      k.rod(0.018, 0.48, m.rubber(), 0, 1.08, L / 2 - 0.22);
      k.box(0.18, 0.12, 0.03, m.std(0x111317, 0.4, 0.2), 0, 1.1, L / 2 - 0.3).rotation.x = -0.5;
      if (lv >= 2) k.plane(0.15, 0.08, m.glow(0x7fe6ff, 1.5), 0, 1.16, L / 2 - 0.282).rotation.x = -0.5;
      if (lv >= 3) { k.tor(0.25, 0.008, k.edge(), 0, 0.42, L / 2 - 0.3, false, 6, 32).rotation.y = Math.PI / 2; k.box(0.06, 0.012, L - 0.3, k.edge(), 0, 0.075, 0); }
      break;
    }
    case 'treadmill': {
      const L = k.d - 0.15, tw = 0.78;
      const frame = k.body(m.std(0x2b2f36, 0.45, 0.4));
      k.rbox(tw, 0.16, L, 0.04, frame, 0, 0, 0.05);
      k.box(tw - 0.16, 0.012, L - 0.3, m.rubber(), 0, 0.16, 0.08);
      for (const s of [-1, 1]) {
        k.box(0.06, 1.15, 0.08, frame, s * (tw / 2 - 0.04), 0.1, -L / 2 + 0.3).rotation.x = 0.12;
        k.box(0.05, 0.05, 0.5, lv >= 2 ? m.chrome() : m.steel(), s * (tw / 2 - 0.04), 1.0, -L / 2 + 0.55);
      }
      k.box(tw - 0.04, 0.32, 0.12, m.std(0x16181c, 0.4, 0.2), 0, 1.15, -L / 2 + 0.24).rotation.x = -0.4;
      k.plane(tw * (lv >= 3 ? 0.7 : 0.4), 0.18, lv >= 2 ? m.glow(0x7fe6ff, 1.3) : m.std(0x22262c, 0.3, 0.2), 0, 1.33, -L / 2 + 0.3).rotation.x = -0.4;
      if (lv >= 3) { for (const s of [-1, 1]) k.box(0.012, 0.012, L - 0.2, k.edge(), s * (tw / 2 + 0.002), 0.1, 0.05); k.light(0, 1.3, -L / 2 + 0.6, 0x7fe6ff, 0.7, 2); }
      break;
    }
    case 'dumbbells': {
      const rw = k.w - 0.2;
      const frame = k.body(m.std(0x6c7681, 0.45, 0.5));
      for (const s of [-1, 1]) k.box(0.06, 0.8, 0.45, frame, s * (rw / 2 - 0.03), 0, 0);
      const tiers = lv >= 2 ? 3 : 2;
      for (let t = 0; t < tiers; t++) k.box(rw, 0.035, 0.4, frame, 0, 0.18 + t * 0.26, 0).rotation.x = -0.2;
      const iron = lv >= 3 ? m.chrome() : m.std(0x3a3f46, 0.45, 0.4);
      const n = [4, 5, 6][lv - 1];
      for (let t = 0; t < tiers; t++) for (let i = 0; i < n; i++) {
        const x = -rw / 2 + 0.15 + i * ((rw - 0.3) / (n - 1)), y = 0.26 + t * 0.26, r = 0.045 + (n - i) * 0.006 + t * 0.008;
        k.rod(0.015, 0.2, m.chrome(), x, y, 0, 'z', 6);
        for (const s of [-1, 1]) k.rod(r, 0.06, iron, x, y, s * 0.09, 'z', 12);
      }
      if (lv >= 3) { k.box(rw, 0.03, 0.05, m.gold(), 0, 0.8, -0.18); k.box(rw, 0.012, 0.012, k.edge(), 0, 0.02, 0.22); }
      break;
    }
    case 'coffee': {
      const cab = k.body(m.std(0x3a2a20, 0.55, 0.05));
      const z0 = -k.d / 2 + 0.36;
      k.box(0.86, 0.88, 0.6, cab, 0, 0, z0);
      k.box(0.9, 0.04, 0.64, lv >= 2 ? m.std(0xeeeeee, 0.25, 0.05) : m.oak(), 0, 0.88, z0);
      for (const s of [-1, 1]) k.box(0.02, 0.2, 0.02, k.trim(), s * 0.1, 0.55, z0 + 0.31);
      k.rbox(0.38, 0.42, 0.36, 0.03, lv >= 3 ? m.chrome() : m.std(0x1b1d21, 0.4, 0.3), -0.15, 0.92, z0 - 0.05);
      k.box(0.2, 0.05, 0.12, m.chrome(), -0.15, 1.14, z0 + 0.15);
      k.cyl(0.035, 0.03, 0.07, m.white(), -0.15, 0.94, z0 + 0.17, 10);
      for (let i = 0; i < 3; i++) k.cyl(0.035, 0.03, 0.08, m.std([0xf3f1ec, new THREE.Color(env.c1).getHex(), 0xf3f1ec][i], 0.5, 0), 0.15 + i * 0.09, 0.92, z0 + 0.12, 10);
      if (lv >= 2) { k.cyl(0.07, 0.09, 0.3, m.std(0x1b1d21, 0.4, 0.3), 0.3, 0.92, z0 - 0.1, 12); k.cyl(0.08, 0.05, 0.12, m.glass(0xfff2d6, 0.5), 0.3, 1.22, z0 - 0.1, 12); }
      if (lv >= 3) { k.box(0.3, 0.06, 0.01, m.glow(0xffd8a0, 1.8), -0.15, 1.2, z0 + 0.135); k.box(0.88, 0.014, 0.014, k.edge(), 0, 0.02, z0 + 0.3); steam(k, -0.15, 1.02, z0 + 0.17, 0.05, 0.12, 4); }
      break;
    }
    case 'rug': {   // a flat floor thing: the pattern woven over its whole top, a soft pile, a fringe at the short ends
      const pat = rugPattern(k.id, lv);
      const round = pat === 'round';
      const rw = k.w - 0.12, rd = k.d - 0.14;
      const base = k.col ?? (pat === 'rink' ? new THREE.Color(env.c1).getStyle() : env.c1);
      const accent = isPale(env.c2) || env.c2.toLowerCase() === base.toLowerCase() ? (isPale(base) ? '#3b4250' : '#f3efe4') : env.c2;
      const aspect = Math.round((rw / rd) * 4) / 4;
      const key = `rug:${pat}:${base}:${accent}:${aspect}:${env.crest.uuid}`;
      const tex = m.tex(key, () => rugCanvas(pat, base, accent, aspect, env.crest.image as HTMLCanvasElement));
      const mat = m.std(0xffffff, 1, 0, { map: tex, bump: tex, bumpScale: pat === 'shag' ? 1.4 : 0.6 });
      const th = pat === 'shag' ? 0.03 : 0.014;
      if (round) { const o = k.cyl(1, 1, th, mat, 0, 0, 0, 40); o.scale.set(rw / 2, th, rd / 2); }
      else k.rbox(rw, th, rd, 0.006, mat, 0, 0, 0);
      if (!round && pat !== 'shag' && (lv >= 2 || pat === 'border' || pat === 'stripes')) {   // the fringe on the short ends
        const fr = m.fabric(lv >= 3 ? 0xd9b23c : 0xf0e8d6);
        const along = rw >= rd, edge = along ? rd : rw, n = Math.max(6, Math.floor(edge / 0.045));
        for (const sgn of [-1, 1]) for (let i = 0; i < n; i++) {
          const t = -edge / 2 + 0.03 + (i / (n - 1)) * (edge - 0.06);
          if (along) k.box(0.06, 0.005, 0.012, fr, sgn * (rw / 2 + 0.028), 0, t);
          else k.box(0.012, 0.005, 0.06, fr, t, 0, sgn * (rd / 2 + 0.028));
        }
      }
      break;
    }
    case 'hanger': {
      const pole = k.body(lv >= 3 ? m.brass() : lv === 2 ? m.walnut() : m.std(0x2b2f36, 0.45, 0.4));
      k.cyl(0.22, 0.26, 0.04, pole, 0, 0, 0, 18);
      k.cyl(0.022, 0.025, 1.75, pole, 0, 0.04, 0, 10);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; k.limb([0, 1.6, 0], [Math.cos(a) * 0.17, 1.72, Math.sin(a) * 0.17], 0.012, pole); }
      const j = k.group(0, 1.66, 0.14); j.add(hangingJersey(env.kit, { back: true, swing: true, hanger: m.walnut() }));
      const h = k.group(0, 1.82, 0); h.add(helmet(env.kit, true));
      if (lv >= 2) { const j2 = k.group(0, 1.66, -0.14); j2.add(hangingJersey(env.kit, { swing: true, hanger: m.walnut() })); j2.rotation.y = Math.PI; }
      if (lv >= 3) { k.tor(0.22, 0.012, m.gold(), 0, 0.04, 0, true, 6, 24); const gl = k.group(0.17, 1.6, 0.05); gl.add(glove(env.kit, 1)); }
      break;
    }
    case 'neon_number': {
      const y = 2.0, s = 0.72;
      const colr = k.col ?? (isPale(env.c1) ? '#7fe6ff' : env.c1);
      const neon = lv >= 2;
      const tex = m.tex(`num:${env.playerNumber}:${colr}:${neon}`, () => numberCanvas(env.playerNumber, neon ? glowHex(colr) : colr, neon));
      if (lv >= 3) { k.rbox(s + 0.12, s + 0.12, 0.04, 0.03, m.black(), 0, y - s / 2 - 0.06, 0.02); k.tor(s * 0.52, 0.012, m.gold(), 0, y, 0.045, false, 6, 32); }
      k.plane(s, s, neon ? m.basic(`num:${env.playerNumber}:${colr}:${neon}`, tex, true) : m.pic(`num:${env.playerNumber}:${colr}:${neon}`, tex, 0.8, 0, true), 0, y, lv >= 3 ? 0.045 : 0.012);
      if (neon) k.light(0, y, 0.5, glowColour(colr), 1 + lv * 0.4, 2.5);
      break;
    }
    case 'puck_shelf': {
      const sw = k.w - 0.2;
      const wood = k.body(lv >= 2 ? m.walnut() : m.oak());
      const rows = lv >= 2 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        const y = 1.45 + r * 0.32;
        k.box(sw, 0.035, 0.16, wood, 0, y, 0.08);
        for (let i = 0; i < 8; i++) {
          const gold = lv >= 2 && r === rows - 1 && i === 3;
          const p = k.cyl(0.038, 0.038, 0.025, gold ? m.gold() : m.std(0x111214, 0.6, 0.05), -sw / 2 + 0.12 + i * ((sw - 0.24) / 7), y + 0.035, 0.08, 16);
          p.rotation.x = Math.PI / 2 - 0.25; p.position.y += 0.03;
        }
      }
      if (lv >= 3) {
        k.box(sw + 0.04, 0.8, 0.02, m.walnut(), 0, 1.25, 0.01);
        k.box(sw + 0.04, 0.72, 0.01, m.glass(0xeaf6ff, 0.18), 0, 1.3, 0.2);
        for (const s of [-1, 1]) k.box(0.03, 0.8, 0.2, m.gold(), s * (sw / 2 + 0.02), 1.25, 0.1);
        k.box(sw, 0.02, 0.18, m.gold(), 0, 2.03, 0.1);
        k.box(sw - 0.1, 0.012, 0.012, m.glow(0xfff0c8, 2.2), 0, 2.01, 0.16);
      }
      break;
    }
    case 'floor_lamp': {   // a standing lamp: a weighted base, a slim pole, a cone shade with a warm glow; L2 brass, L3 gold with a second arm
      const pole = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.std(0xb08d57, 0.35, 0.7) : m.black());
      k.cyl(0.17, 0.19, 0.04, pole, 0, 0, 0, 20);
      k.cyl(0.018, 0.018, 1.45, pole, 0, 0.04, 0, 8);
      k.lathe([[0.07, 0], [0.2, -0.26], [0.21, -0.27], [0.08, 0.01]], m.std(0xf4ead8, 0.9, 0, { side: THREE.DoubleSide }), 0, 1.72, 0, 18);
      k.cyl(0.16, 0.16, 0.01, m.glow(0xffe0a8, 2.0), 0, 1.45, 0, 16);
      if (lv >= 3) {
        k.box(0.32, 0.016, 0.016, pole, 0.16, 1.2, 0);
        k.sph(0.06, m.glow(0xffe8bc, 2.2), 0.32, 1.17, 0, 10, 8);
      }
      k.light(0, 1.4, 0, 0xffd9a0, 1.6 + lv * 0.6, 3.5); k.pool(0, 0, 0.7 + 0.15 * lv, 0xffd9a0, 0.8);
      break;
    }
    case 'sconce': {   // a wall lamp: a back plate, an arm and a glass shade that lights the wall; L2 a pair of shades, L3 gold with a lit halo
      const metal = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.std(0xb08d57, 0.35, 0.7) : m.black());
      k.box(0.12, 0.22, 0.03, metal, 0, 1.75, 0.015);
      const shades = lv >= 2 ? [-0.14, 0.14] : [0];
      for (const x of shades) {
        k.box(Math.abs(x) + 0.03, 0.02, 0.02, metal, x / 2, 1.8, 0.1);
        k.cyl(0.07, 0.05, 0.14, m.glow(0xffe3b0, 1.8), x, 1.82, 0.16, 14);
      }
      if (lv >= 3) k.tor(0.2, 0.008, m.glow(0xfff0c8, 1.4), 0, 1.78, 0.032, false, 6, 28);
      k.light(0, 1.85, 0.3, 0xffdca8, 1.2 + lv * 0.5, 2.5);
      break;
    }
    case 'plant': {
      const s = [0.85, 1.05, 1.25][lv - 1];
      const pot = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.std(0xf3f1ec, 0.3, 0.05) : m.std(0xb5643c, 0.8, 0));
      k.lathe([[0, 0], [0.16, 0], [0.2, 0.36], [0.22, 0.38], [0.21, 0.4], [0, 0.4]], pot, 0, 0, 0, 18, s);
      k.cyl(0.2 * s, 0.2 * s, 0.02, m.std(0x3a2a1e, 1, 0), 0, 0.37 * s, 0, 14);
      const leaf = m.std(0x3f8f4a, 0.7, 0, { side: THREE.DoubleSide }), leaf2 = m.std(0x2f7a3a, 0.7, 0, { side: THREE.DoubleSide });
      k.cyl(0.02, 0.03, 0.5 * s, m.std(0x5a4030, 0.9, 0), 0, 0.38 * s, 0, 6);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, h = 0.55 + (i % 3) * 0.18;
        const lf = k.sph(1, i % 2 ? leaf : leaf2, Math.cos(a) * 0.14 * s, (0.38 + h * 0.75) * s, Math.sin(a) * 0.14 * s, 8, 6);
        lf.scale.set(0.07 * s, 0.03 * s, 0.24 * s); lf.rotation.set(-0.6, -a + Math.PI / 2, 0, 'YXZ');
      }
      if (lv >= 3) k.tor(0.2 * s, 0.01, m.glow(0xfff0c8, 1.6), 0, 0.01, 0, true, 6, 24);
      break;
    }
    case 'coach_chair': {
      if (lv >= 3) {   // a leather armchair on a chrome swivel
        const lea = m.leather(k.col ?? '#2a1d14');
        k.cyl(0.3, 0.32, 0.03, m.chrome(), 0, 0, 0, 20); k.cyl(0.04, 0.04, 0.3, m.chrome(), 0, 0.03, 0, 10);
        k.rbox(0.62, 0.16, 0.58, 0.06, lea, 0, 0.33, 0.02);
        k.rbox(0.62, 0.62, 0.14, 0.06, lea, 0, 0.42, -0.24);
        for (const sx of [-1, 1]) { k.rbox(0.12, 0.22, 0.52, 0.05, lea, sx * 0.31, 0.45, 0.0); k.box(0.12, 0.02, 0.5, m.gold(), sx * 0.31, 0.67, 0); }
        k.plane(0.16, 0.19, m.pic('crest', env.crest, 0.6, 0, true), 0, 0.85, -0.165);
      } else {   // a director's chair
        const wood = lv === 2 ? m.walnut() : m.oak(), cloth = m.fabric(k.col ?? env.c1);
        for (const sx of [-1, 1]) { k.limb([sx * 0.26, 0, -0.22], [sx * 0.24, 0.48, 0.2], 0.022, wood); k.limb([sx * 0.26, 0, 0.22], [sx * 0.24, 0.48, -0.2], 0.022, wood); k.box(0.04, 0.04, 0.5, wood, sx * 0.25, 0.62, 0); k.box(0.04, 0.95, 0.04, wood, sx * 0.25, 0, -0.22); }
        k.box(0.5, 0.02, 0.42, cloth, 0, 0.47, 0);
        k.box(0.5, 0.26, 0.02, cloth, 0, 0.66, -0.22);
        if (lv === 2) k.box(0.3, 0.06, 0.005, m.paint(isPale(env.c2) ? 0xffffff : env.c2), 0, 0.76, -0.208);
      }
      break;
    }
    case 'pedestal': {
      const stone = k.body(m.std(0xf3f1ec, 0.3, 0.05));
      const ph = [0.75, 0.85, 0.95][lv - 1];
      k.box(0.56, 0.06, 0.56, lv >= 2 ? m.gold() : m.std(0x3a3f46, 0.4, 0.3), 0, 0, 0);
      k.box(0.46, ph - 0.1, 0.46, stone, 0, 0.06, 0);
      k.box(0.54, 0.05, 0.54, lv >= 2 ? m.gold() : m.std(0x3a3f46, 0.4, 0.3), 0, ph - 0.05, 0);
      cup(k, m.gold(), 0, ph, 0, [1.3, 1.6, 2.0][lv - 1]);
      if (lv >= 2) k.box(0.24, 0.1, 0.01, m.gold(), 0, ph * 0.55, 0.232);
      if (lv >= 3) {
        k.box(0.5, 0.75, 0.5, m.glass(0xeaf6ff, 0.16), 0, ph, 0);
        k.box(0.52, 0.015, 0.52, m.glow(0xfff0c8, 2.2), 0, ph + 0.75, 0);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.cyl(0.02, 0.02, 0.6, m.chrome(), sx * 0.42, 0, sz * 0.42, 8); k.sph(0.035, m.chrome(), sx * 0.42, 0.62, sz * 0.42, 8, 6); }
        k.light(0, ph + 0.6, 0.3, 0xfff0c8, 1.2, 2);
      }
      break;
    }
  }
}
const glowHex = (hex: string) => '#' + new THREE.Color(glowColour(hex)).getHexString();

// ---------------------------------------------------------------- what is not known yet
function generic(k: K, place: Place) {
  const { m, lv, env } = k;
  if (place === 'wall') {
    k.box(k.w - 0.3, 0.8, 0.05, k.body(m.walnut()), 0, 1.4, 0.025);
    k.plane(Math.min(0.5, k.w * 0.3), 0.58, m.pic('crest', env.crest, 0.6, 0, true), 0, 1.8, 0.052);
  } else if (place === 'ceiling') {
    rose(k, 0, 0, 0.5);
    k.cyl(0.08, 0.25, 0.2, k.body(m.black()), 0, -0.7, 0, 16);
    k.cyl(0.2, 0.2, 0.01, m.glow(0xfff0d6, 2.2), 0, -0.71, 0, 16);
    k.pool(0, 0, 1.2, 0xfff0d6, 0.8);
  } else {
    k.rbox(k.w - 0.2, 0.8, k.d - 0.2, 0.04, k.body(m.oak()), 0, 0, 0);
    k.plane(0.3, 0.35, m.pic('crest', env.crest, 0.6, 0, true), 0, 0.45, (k.d - 0.2) / 2 + 0.002);
  }
  if (lv >= 3) k.box(k.w - 0.2, 0.014, 0.014, k.edge(), 0, place === 'wall' ? 1.38 : 0.02, place === 'wall' ? 0.06 : (k.d - 0.2) / 2 + 0.01);
}

/** A rug's pattern from words in its id (so new rug items get the right one), else by level: the striped runner, the
 *  rink, the club's crest rug. */
export function rugPattern(id: string, lv: number): RugPattern {
  if (/round|oval|circle|krug/.test(id)) return 'round';
  if (/persian|orient|kilim|classic|ornament|border/.test(id)) return 'border';
  if (/shag|fur|plush|fluff/.test(id)) return 'shag';
  if (/geo|check|diamond|romb/.test(id)) return 'geo';
  if (/rink|ice|hockey|katok/.test(id)) return 'rink';
  if (/crest|logo|club|gerb/.test(id)) return 'crest';
  if (/stripe|runner|dorozh/.test(id)) return 'stripes';
  return (['stripes', 'rink', 'crest'] as const)[Math.max(0, Math.min(2, lv - 1))];
}

// ---------------------------------------------------------------- models from other files (feat/house: houseItems.ts)
export type ItemModel = { test: (id: string) => boolean; draw: (k: ItemKit, id: string, place: Place) => void };
const REGISTRY: ItemModel[] = [];
/** Adds item models drawn before the locker room's own (and instead of the generic box when nothing else knows an id). */
export function registerItemModel(model: ItemModel) { if (!REGISTRY.includes(model)) REGISTRY.push(model); }
export { glowColour, isPale, darker };

// ---------------------------------------------------------------- choosing the model
const MODEL_BY_WORD: [RegExp, string][] = [
  [/ice_?bath|icebath|cold_?tub|cryo/, 'ice_bath'], [/bench|lavka/, 'bench'], [/bike|cycle|velo/, 'bike'], [/tread|run_?track/, 'treadmill'],
  [/dumbbell|weights|gantel/, 'dumbbells'], [/coffee|espresso/, 'coffee'], [/rug|runner|kovr|carpet_?path|path_?carpet/, 'rug'],
  [/hanger|coat|veshal|uniform_?stand/, 'hanger'], [/neon_?num|number/, 'neon_number'], [/puck/, 'puck_shelf'], [/plant|ficus|palm|flower/, 'plant'],
  [/chair|armchair|kreslo/, 'coach_chair'], [/pedestal|podium|plinth|cup_?stand/, 'pedestal'],
  [/floor_?lamp|torsher/, 'floor_lamp'], [/sconce|bra$/, 'sconce'],
];
/** The model an item id is drawn with ('' when no model knows it). */
export function modelOf(id: string): string {
  if (/^(lockers_|plate_|light_|wall_(logo|banners|photos|trophy|motto)$|tech_(tv|tv_wall|sound|scoreboard|tablet)$|comfort_(sofa|sofa_leather|massage|sauna|fridge|jacuzzi)$|extra_(whiteboard|hydration|sharpener|stick_rack|mascot)$)/.test(id)) return id;
  for (const [re, model] of MODEL_BY_WORD) if (re.test(id)) return model;
  return '';
}

/** Draws one item in its own frame. */
export function drawItem(id: string, level: number, colorHex: string | null, w: number, d: number, place: Place, env: ItemEnv) {
  const root = new THREE.Group();
  const lv = Math.max(1, Math.min(3, Math.round(level) || 1));
  const k = maker(root, env, lv, colorHex, w, d, id);
  const model = modelOf(id);
  const registered = REGISTRY.find(r => r.test(id));
  if (registered) registered.draw(k, id, place);
  else if (model.startsWith('lockers_')) {
    if (place === 'floor') lockers(k, model); else generic(k, place);
  } else if (model.startsWith('plate_')) plate(k, model);
  else if (model.startsWith('light_')) lights(k, model);
  else if (model.startsWith('wall_')) wallArt(k, model);
  else if (model.startsWith('tech_')) tech(k, model);
  else if (model.startsWith('comfort_')) comfort(k, model);
  else if (model.startsWith('extra_')) extras(k, model);
  else if (model) fresh(k, model);
  else generic(k, place);
  return { root, ticks: k.ticks, lights: k.lights, pools: k.pools };
}

// ---------------------------------------------------------------- baking
export type Baked = {
  /** Item-space geometry per material. */
  parts: Map<THREE.Material, THREE.BufferGeometry>;
  /** Moving pieces, with where they sit in item space. */
  keeps: { obj: THREE.Object3D; local: THREE.Matrix4 }[];
  box: THREE.Box3;
  ticks: Tick[]; lights: LightReq[]; pools: Pool[];
  tris: number;
  dispose(): void;
};

/** Only position, normal and uv, never indexed: every piece merges with every other. */
export function plainGeometry(src: THREE.BufferGeometry, matrix: THREE.Matrix4, color: THREE.Color | null = null): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', (g.attributes.position as THREE.BufferAttribute).clone());
  if (g.attributes.normal) out.setAttribute('normal', (g.attributes.normal as THREE.BufferAttribute).clone());
  else { out.computeVertexNormals(); }
  const n = out.attributes.position.count;
  out.setAttribute('uv', g.attributes.uv ? (g.attributes.uv as THREE.BufferAttribute).clone() : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (color) { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; } out.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  else if (g.attributes.color) out.setAttribute('color', (g.attributes.color as THREE.BufferAttribute).clone());   // its own colours (a shaded wall)
  if (g !== src) g.dispose();
  out.applyMatrix4(matrix);
  return out;
}

/** A lighter copy of a dense piece (the kit's rounded blocks and helmets), as the room sees them from afar; null to keep it. */
function cheaper(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  if (g instanceof RoundedBoxGeometry) {
    const p = g.parameters as unknown as { width: number; height: number; depth: number; segments: number; radius: number };
    if (p.segments <= 1) return null;
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    if (Math.abs(bb.max.x - bb.min.x - p.width) > 1e-3 || Math.abs(bb.max.z - bb.min.z - p.depth) > 1e-3) return null;   // reshaped (the torso)
    return new RoundedBoxGeometry(p.width, p.height, p.depth, 1, p.radius);
  }
  if (g instanceof THREE.SphereGeometry && !isShared(g)) {
    const p = g.parameters;
    if (p.widthSegments > 14) return new THREE.SphereGeometry(p.radius, Math.max(10, Math.round(p.widthSegments / 2)), Math.max(5, Math.round(p.heightSegments / 2)), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  }
  return null;
}

export type Collapse = (m: THREE.Material) => { mat: THREE.Material; color: THREE.Color | null };
export function bake(item: ReturnType<typeof drawItem>, collapse?: Collapse): Baked {
  const { root } = item;
  root.updateMatrixWorld(true);
  const keeps: Baked['keeps'] = [];
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  // the moving pieces first: noted with their place, then taken out of the item
  const keepObjs: THREE.Object3D[] = [];
  root.traverse(o => { if (o !== root && o.userData.keep && !keepObjs.some(k => { let a: THREE.Object3D | null = o.parent; while (a) { if (a === k) return true; a = a.parent; } return false; })) keepObjs.push(o); });
  for (const o of keepObjs) {
    keeps.push({ obj: o, local: o.matrixWorld.clone() });
    if (!(o as THREE.Points).isPoints && !o.children.some(c => (c as THREE.Points).isPoints)) box.union(tmp.setFromObject(o));
  }
  for (const o of keepObjs) {
    o.parent?.remove(o);
    o.matrixAutoUpdate = false;
  }
  const lists = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const owned: THREE.BufferGeometry[] = [];
  root.traverse(o => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || Array.isArray(me.material)) return;
    const c = collapse ? collapse(me.material) : { mat: me.material, color: null };
    const lite = cheaper(me.geometry);
    const g = plainGeometry(lite ?? me.geometry, me.matrixWorld, c.color);
    lite?.dispose();
    const l = lists.get(c.mat) ?? [];
    l.push(g); lists.set(c.mat, l);
    if (!isShared(me.geometry)) owned.push(me.geometry);
  });
  const parts = new Map<THREE.Material, THREE.BufferGeometry>();
  let tris = 0;
  for (const [mat, list] of lists) {
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (list.length > 1) list.forEach(g => g.dispose());
    if (!merged) continue;
    merged.computeBoundingBox();
    box.union(merged.boundingBox!);
    tris += merged.attributes.position.count / 3;
    parts.set(mat, merged);
  }
  for (const g of new Set(owned)) g.dispose();
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
  return {
    parts, keeps, box, ticks: item.ticks, lights: item.lights, pools: item.pools, tris,
    dispose() {
      for (const g of parts.values()) g.dispose();
      for (const k of keeps) k.obj.traverse(o => { const me = o as THREE.Mesh; if ((me.isMesh || (o as THREE.Points).isPoints) && !isShared(me.geometry)) me.geometry.dispose(); });
      keeps.forEach(k => k.obj.parent?.remove(k.obj));
    },
  };
}
