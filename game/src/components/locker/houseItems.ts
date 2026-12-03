// Every thing of the house (/house), modelled one by one with the locker room's drawing kit (lockerItems.maker) and
// baked the same way. Frames as in lockerItems: floor things centred on the origin, the front towards +z, w cells along x
// and d along z; wall things on the z = 0 plane, sticking out towards +z; ceiling things hang below y = 0.
// Levels: 1 a plain good look, 2 better materials and more detail, 3 the premium one (gold or brass, lit edges, extras).
// Small life where it belongs: fireplace flames, the TV picture, shower and bath steam, the arcade screen, aquarium fish,
// the clock's hands, twinkling tree lights, the air-hockey puck, a spinning globe and bike wheel, gaming RGB.
// `drawAny` is the scene's one entry point: a house thing gets its model here, anything else the locker room's drawItem.
import * as THREE from 'three';
import { drawItem, maker, steam, type ItemEnv, type K, type Place } from './lockerItems';
import { arcadeCanvas, paintingCanvas, rugCanvas, townViewCanvas } from './houseRoom';

type Model = (k: K) => void;
const isPale = (hex: string) => { const c = new THREE.Color(hex); return c.r + c.g + c.b > 2.4; };
const BOOK_COLS = [0x8c2f2f, 0x1f3557, 0x2f6b4a, 0xc9a25a, 0x5b3a22, 0xe8e2d4, 0x4a4f58, 0x9c5a2f];

// ---------------------------------------------------------------- shared pieces
const wood = (k: K) => (k.lv >= 2 ? k.m.walnut() : k.m.oak());
/** Handles, legs and frames by level: black, brass, gold. */
const metal = (k: K) => (k.lv >= 3 ? k.m.gold() : k.lv === 2 ? k.m.brass() : k.m.std(0x24262b, 0.45, 0.4));
const fab = (k: K, def: THREE.ColorRepresentation) => k.m.fabric(k.col ?? def);
const lea = (k: K, def: THREE.ColorRepresentation) => k.m.leather(k.col ?? def);
const paint = (k: K, def: THREE.ColorRepresentation, rough = 0.5, metalness = 0.05) => k.m.std(k.col ?? def, rough, metalness);

/** A row of books standing on a shelf at y, between x0 and x1, their spines at z. */
function books(k: K, x0: number, x1: number, y: number, z: number, depth = 0.2, seed = 1) {
  let x = x0 + 0.02, i = seed;
  while (x < x1 - 0.06) {
    const bw = 0.03 + ((i * 37) % 5) * 0.008, bh = 0.2 + ((i * 53) % 7) * 0.02;
    if ((i * 13) % 11 === 0) { x += 0.08; i++; continue; }   // a gap now and then
    k.box(bw, bh, depth, k.m.std(BOOK_COLS[i % BOOK_COLS.length], 0.75, 0), x + bw / 2, y, z);
    x += bw + 0.004; i++;
  }
}
/** Legs at the four corners of a w × d top, standing on the floor. */
function legs(k: K, w: number, d: number, h: number, r: number, mat: THREE.Material, inset = 0.06) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(r, r * 0.8, h, mat, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), 8);
}
/** A flame that flickers: a few glowing cones in a moving group. */
function flames(k: K, x: number, y: number, z: number, width: number, n: number) {
  const m = k.m;
  const outer = m.custom('h-flame-o', () => { const mt = new THREE.MeshBasicMaterial({ color: 0xff7a1f, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }); mt.userData.live = true; return mt; });
  const inner = m.custom('h-flame-i', () => { const mt = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }); mt.userData.live = true; return mt; });
  const g = k.keep(k.group(x, y, z));
  const parts: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const fx = (n === 1 ? 0 : (i / (n - 1) - 0.5)) * width;
    const o = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 7), outer); o.position.set(fx, 0.17, 0); g.add(o); parts.push(o);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 6), inner); c.position.set(fx, 0.1, 0.01); g.add(c); parts.push(c);
  }
  k.ticks.push(t => {
    for (let i = 0; i < parts.length; i++) {
      const s = 0.75 + 0.3 * Math.sin(t * 9 + i * 1.7) + 0.12 * Math.sin(t * 23 + i);
      parts[i].scale.set(1 + 0.15 * Math.sin(t * 7 + i), s, 1);
      parts[i].position.y = (i % 2 ? 0.1 : 0.17) * s;
    }
  });
}
/** A material whose glow is driven by a tick (not merged into the shared glow). */
function liveGlow(k: K, key: string, color: number, ei = 1.6) {
  return k.m.custom(key, () => { const mt = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: ei, roughness: 1 }); mt.userData.live = true; mt.userData.ei = ei; return mt; });
}
/** A framed picture on the wall plane. */
function framed(k: K, pw: number, ph: number, y: number, pic: THREE.Material, frame: THREE.Material, border = 0.05) {
  k.box(pw + border * 2, ph + border * 2, 0.04, frame, 0, y - ph / 2 - border, 0.02);
  k.plane(pw, ph, pic, 0, y, 0.042);
}
/** A soft pillow, tipped back a little. */
function pillow(k: K, mat: THREE.Material, x: number, y: number, z: number, s = 1, turn = 0) {
  const p = k.rbox(0.32 * s, 0.3 * s, 0.1 * s, 0.045 * s, mat, x, y, z); p.rotation.set(-0.25, 0, turn); return p;
}

// ---------------------------------------------------------------- seating
function sofaBody(k: K, sw: number, sd: number, mat: THREE.Material, arms = true, z0 = 0) {
  const back = -sd / 2 + z0;
  k.rbox(sw, 0.24, sd, 0.05, mat, 0, 0.12, z0);
  k.rbox(sw, 0.5, 0.2, 0.07, mat, 0, 0.32, back + 0.1);
  if (arms) for (const s of [-1, 1]) k.rbox(0.2, 0.36, sd, 0.07, mat, s * (sw / 2 - 0.1), 0.2, z0);
}
const sofa: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.14, sd = 0.92;
  const mat = fab(k, lv >= 3 ? 0x2f4b6e : lv === 2 ? 0x6b7a8f : 0x8a8f99);
  sofaBody(k, sw, sd, mat);
  const nc = lv >= 2 ? 3 : 2, cw = (sw - 0.42) / nc;
  for (let i = 0; i < nc; i++) {
    const x = -sw / 2 + 0.21 + (i + 0.5) * cw;
    k.rbox(cw - 0.03, 0.14, sd - 0.28, 0.06, mat, x, 0.36, 0.08);
    k.rbox(cw - 0.05, 0.38, 0.14, 0.07, mat, x, 0.46, -sd / 2 + 0.26).rotation.x = -0.12;
  }
  const leg = lv >= 3 ? m.gold() : lv === 2 ? m.walnut() : m.black();
  legs(k, sw, sd, 0.12, 0.025, leg, 0.1);
  if (lv >= 2) { pillow(k, m.fabric(0xe9dcc4), -sw / 2 + 0.42, 0.5, -sd / 2 + 0.38, 1, 0.15); pillow(k, m.fabric(0xc9a25a), sw / 2 - 0.42, 0.5, -sd / 2 + 0.38, 1, -0.15); }
  if (lv >= 3) { k.box(0.9, 0.025, sd - 0.2, m.fabric(0xd9c7a8), sw / 2 - 0.65, 0.5, 0.06); k.box(0.9, 0.3, 0.025, m.fabric(0xd9c7a8), sw / 2 - 0.65, 0.22, sd / 2 - 0.02); }
};
const sofaCorner: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.14, sd = k.d - 0.14;
  const mat = fab(k, lv >= 3 ? 0x3d4a3a : 0xc9c2b6);
  // the long part against the back, a chaise down the right side
  sofaBody(k, sw, 0.92, mat, false, -sd / 2 + 0.46);
  k.rbox(0.2, 0.36, 0.92, 0.07, mat, -sw / 2 + 0.1, 0.2, -sd / 2 + 0.46);
  k.rbox(0.95, 0.24, sd - 0.92, 0.05, mat, sw / 2 - 0.475, 0.12, 0.46);
  k.rbox(0.2, 0.5, sd, 0.07, mat, sw / 2 - 0.1, 0.32, 0);
  for (let i = 0; i < 3; i++) k.rbox((sw - 1.2) / 3 - 0.03, 0.14, 0.64, 0.06, mat, -sw / 2 + 0.2 + ((sw - 1.2) / 3) * (i + 0.5), 0.36, -sd / 2 + 0.52);
  k.rbox(0.72, 0.14, sd - 1.0, 0.06, mat, sw / 2 - 0.5, 0.36, 0.5);
  legs(k, sw, sd, 0.1, 0.022, lv >= 3 ? m.gold() : m.black(), 0.1);
  if (lv >= 2) for (const [x, z, c] of [[-sw / 2 + 0.5, -sd / 2 + 0.36, 0x9c2f3f], [sw / 2 - 0.5, -sd / 2 + 0.36, 0xe8dcc6], [0, -sd / 2 + 0.36, 0x2f4b6e]] as const) pillow(k, m.fabric(c), x, 0.5, z);
  if (lv >= 3) k.box(sw - 0.3, 0.015, 0.015, k.edge(), 0, 0.03, -sd / 2 + 0.93);
};
const chesterfield: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.14, sd = 0.9;
  const mat = lea(k, lv >= 2 ? 0x5a2a1c : 0x3b2a1e);
  k.rbox(sw - 0.3, 0.26, sd, 0.05, mat, 0, 0.12, 0);
  k.rbox(sw, 0.46, 0.22, 0.06, mat, 0, 0.3, -sd / 2 + 0.11);
  for (const s of [-1, 1]) { k.rbox(0.22, 0.5, sd, 0.05, mat, s * (sw / 2 - 0.11), 0.12, 0); k.rod(0.13, sd + 0.02, mat, s * (sw / 2 - 0.11), 0.62, 0, 'z', 14); }
  k.rod(0.12, sw - 0.1, mat, 0, 0.74, -sd / 2 + 0.12, 'x', 14);
  for (let i = 0; i < 3; i++) k.rbox((sw - 0.5) / 3 - 0.02, 0.13, sd - 0.26, 0.05, mat, -sw / 2 + 0.25 + (sw - 0.5) / 3 * (i + 0.5), 0.38, 0.08);
  const btn = m.leather(new THREE.Color(k.col ?? '#3b2a1e').multiplyScalar(0.55).getHex());
  for (let i = 0; i < 10; i++) for (const yy of [0.46, 0.6]) k.sph(0.016, btn, -sw / 2 + 0.32 + i * ((sw - 0.64) / 9) + (yy > 0.5 ? 0.05 : 0), yy, -sd / 2 + 0.225, 6, 4);
  const stud = lv >= 3 ? m.gold() : m.brass();
  if (lv >= 2) for (const s of [-1, 1]) for (let i = 0; i < 12; i++) k.sph(0.011, stud, s * (sw / 2 + 0.001), 0.2 + 0.004, -sd / 2 + 0.06 + i * ((sd - 0.12) / 11), 4, 3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.sph(0.05, lv >= 3 ? m.gold() : m.walnut(), sx * (sw / 2 - 0.12), 0.05, sz * (sd / 2 - 0.08), 8, 6);
  if (lv >= 3) { pillow(k, m.fabric(0xc9a25a), -sw / 2 + 0.45, 0.52, -sd / 2 + 0.36); pillow(k, m.fabric(0x1f3557), sw / 2 - 0.45, 0.52, -sd / 2 + 0.36); }
};
const armchair: Model = k => {
  const { m, lv } = k;
  const mat = lv >= 3 ? lea(k, 0x6b2a1e) : fab(k, lv === 2 ? 0x2f6b4a : 0xb9a58a);
  k.rbox(0.72, 0.22, 0.7, 0.05, mat, 0, 0.14, 0.02);
  k.rbox(0.72, 0.72, 0.16, 0.06, mat, 0, 0.3, -0.27);
  for (const s of [-1, 1]) { k.rbox(0.13, 0.28, 0.62, 0.05, mat, s * 0.3, 0.32, 0.03); if (lv >= 2) k.rbox(0.13, 0.36, 0.2, 0.05, mat, s * 0.3, 0.62, -0.22); }   // wings
  k.rbox(0.48, 0.12, 0.5, 0.05, mat, 0, 0.34, 0.05);
  const leg = lv >= 3 ? m.gold() : m.walnut();
  legs(k, 0.66, 0.62, 0.14, 0.022, leg, 0.05);
  if (lv >= 2) pillow(k, m.fabric(lv >= 3 ? 0xc9a25a : 0xe9dcc4), 0, 0.56, -0.12, 0.9);
  if (lv >= 3) { const btn = m.gold(); for (let i = 0; i < 4; i++) k.sph(0.012, btn, -0.21 + i * 0.14, 0.78, -0.188, 5, 4); }
};
const beanBags: Model = k => {
  const { m, lv } = k;
  const mats = [fab(k, 0xe0574a), lv >= 3 ? m.leather(0x3b2a1e) : fab(k, 0x4f80ec)];
  for (const [i, x] of [-0.48, 0.48].entries()) {
    const b = k.sph(1, mats[i], x, 0.26, 0.02, 18, 12); b.scale.set(0.42, 0.28, 0.42);
    const top = k.sph(1, mats[i], x, 0.42, -0.14, 14, 10); top.scale.set(0.3, 0.24, 0.16);
  }
  if (lv >= 2) { k.cyl(0.14, 0.14, 0.32, m.white(), 0, 0, 0.25, 16); k.cyl(0.04, 0.035, 0.1, m.std(0xe0574a, 0.4, 0), 0.04, 0.32, 0.25, 10); }
  if (lv >= 3) k.tor(0.15, 0.01, m.gold(), 0, 0.32, 0.25, true, 6, 20);
};

// ---------------------------------------------------------------- tables and storage
const coffeeTable: Model = k => {
  const { m, lv } = k;
  const tw = k.w - 0.5, td = 0.6;
  if (lv >= 3) {   // glass on a gold frame
    k.box(tw, 0.02, td, m.glass(0xe8f4ff, 0.4), 0, 0.42, 0);
    for (const s of [-1, 1]) { k.box(0.025, 0.42, td - 0.04, m.gold(), s * (tw / 2 - 0.04), 0, 0); k.box(tw - 0.08, 0.025, 0.025, m.gold(), 0, 0.02, s * (td / 2 - 0.04)); }
    k.cyl(0.07, 0.05, 0.22, m.std(0xf3f1ec, 0.2, 0.05), 0.25, 0.44, 0, 14);
    for (let i = 0; i < 5; i++) k.sph(0.04, m.std([0xe0574a, 0xf2c53d, 0xffffff][i % 3], 0.8, 0), 0.25 + Math.cos(i) * 0.05, 0.7, Math.sin(i) * 0.05, 8, 6);
  } else {
    const top = lv === 2 ? m.std(0xf1efea, 0.2, 0.05) : paint(k, 0xb88a52, 0.6, 0.02);
    k.rbox(tw, 0.05, td, 0.02, top, 0, 0.38, 0);
    if (lv === 2) k.box(tw - 0.1, 0.03, td - 0.1, m.walnut(), 0, 0.12, 0);
    legs(k, tw, td, 0.38, 0.025, lv === 2 ? m.brass() : m.walnut(), 0.08);
  }
  k.box(0.26, 0.015, 0.2, m.std(0x2f4b6e, 0.7, 0), -tw / 4, 0.43 + (lv >= 3 ? 0.02 : 0.01), 0.04).rotation.y = 0.2;
  if (lv >= 2) { k.cyl(0.04, 0.035, 0.08, m.white(), -0.05, 0.43, -0.1, 12); k.box(0.22, 0.012, 0.16, m.std(0xe0574a, 0.7, 0), -tw / 4, 0.46, 0.02).rotation.y = -0.2; }
};
const dining: Model = k => {
  const { m, lv } = k;
  const top = lv >= 3 ? m.std(0xf2f0ec, 0.2, 0.05) : paint(k, 0xb88a52, 0.55, 0.02);
  const tw = 1.2, td = 0.85;
  k.rbox(tw, 0.05, td, 0.02, top, 0, 0.73, 0);
  legs(k, tw, td, 0.73, 0.03, lv >= 3 ? m.gold() : wood(k), 0.1);
  const seat = lv >= 2 ? m.fabric(k.col ? new THREE.Color(k.col).getHex() : 0x6b7a8f) : wood(k);
  const chair = (x: number, z: number, ry: number) => {
    const g = k.group(x, 0, z); g.rotation.y = ry;
    k.box(0.42, 0.05, 0.42, seat, 0, 0.44, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.035, 0.44, 0.035, wood(k), sx * 0.18, 0, sz * 0.18, g);
    k.box(0.42, 0.45, 0.04, lv >= 2 ? seat : wood(k), 0, 0.49, -0.2, g);
    if (lv >= 3) k.box(0.42, 0.02, 0.045, m.gold(), 0, 0.94, -0.2, g);
  };
  chair(-0.3, -0.62, 0); chair(0.3, -0.62, 0); chair(-0.3, 0.62, Math.PI); chair(0.3, 0.62, Math.PI);
  if (lv >= 2) { k.box(0.3, 0.005, td - 0.1, m.fabric(0xc9a25a), 0, 0.756, 0); for (const x of [-0.35, 0, 0.35]) k.cyl(0.11, 0.1, 0.02, m.white(), x, 0.756, -0.24, 16); }
  if (lv >= 3) {
    k.cyl(0.05, 0.08, 0.03, m.gold(), 0, 0.76, 0, 12); k.cyl(0.012, 0.012, 0.3, m.gold(), 0, 0.79, 0, 6);
    for (const s of [-1, 1]) { k.box(0.24, 0.012, 0.012, m.gold(), s * 0.12, 0.98, 0); k.cyl(0.012, 0.012, 0.12, m.white(), s * 0.24, 0.99, 0, 6); k.sph(0.018, m.glow(0xffc46b, 2.2), s * 0.24, 1.13, 0, 6, 5); }
    k.light(0, 1.15, 0, 0xffc46b, 1.4, 2.5);
  }
};
const bookshelf: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.12, sh = 1.9, sd = 0.34, z = -k.d / 2 + sd / 2 + 0.04;
  const mat = k.body(wood(k));
  for (const s of [-1, 1]) k.box(0.04, sh, sd, mat, s * (sw / 2 - 0.02), 0, z);
  for (let i = 0; i < 5; i++) k.box(sw, 0.03, sd, mat, 0, i * (sh - 0.03) / 4, z);
  k.box(sw, sh, 0.02, mat, 0, 0, z - sd / 2 + 0.01);
  for (let i = 0; i < 4; i++) books(k, -sw / 2 + 0.04, sw / 2 - (i % 2 ? 0.4 : 0.04), i * (sh - 0.03) / 4 + 0.03, z + 0.02, 0.22, i * 7 + 2);
  if (lv >= 2) { k.cyl(0.07, 0.05, 0.18, m.std(0x2f6b4a, 0.3, 0.05), sw / 2 - 0.2, (sh - 0.03) / 4 + 0.03, z, 12); k.sph(0.08, m.gold(), sw / 2 - 0.22, 3 * (sh - 0.03) / 4 + 0.11, z, 10, 8); }
  if (lv >= 3) for (let i = 1; i < 5; i++) k.box(sw - 0.1, 0.012, 0.012, m.glow(0xfff0c8, 2), 0, i * (sh - 0.03) / 4 - 0.015, z + sd / 2 - 0.03);
};
const bookcase: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.1, sh = 2.62, sd = 0.4, z = -k.d / 2 + sd / 2 + 0.04;
  const mat = k.body(lv >= 2 ? m.walnut() : m.std(0xf3f0ea, 0.5, 0.02));
  for (const s of [-1, 0, 1]) k.box(0.05, sh, sd, mat, s * (sw / 2 - 0.025), 0, z);
  for (let i = 0; i < 7; i++) k.box(sw, 0.035, sd, mat, 0, i * (sh - 0.05) / 6, z);
  k.box(sw + 0.06, 0.08, sd + 0.04, mat, 0, sh - 0.04, z + 0.01);
  k.box(sw, sh, 0.02, mat, 0, 0, z - sd / 2 + 0.01);
  for (let i = 1; i < 6; i++) { books(k, -sw / 2 + 0.05, -0.04, i * (sh - 0.05) / 6 + 0.035, z + 0.03, 0.24, i * 3); books(k, 0.04, sw / 2 - 0.05, i * (sh - 0.05) / 6 + 0.035, z + 0.03, 0.24, i * 5 + 1); }
  k.box(sw, 0.42, 0.02, mat, 0, 0.035, z + sd / 2 - 0.01);   // closed doors below
  for (const s of [-1, 1]) k.box(0.02, 0.12, 0.02, metal(k), s * 0.08, 0.2, z + sd / 2 + 0.01);
  if (lv >= 2) {   // the library ladder on its rail
    k.rod(0.012, sw, m.brass(), 0, 2.3, z + sd / 2 + 0.06, 'x');
    const lad = k.group(-sw / 4, 0, z + sd / 2 + 0.28); lad.rotation.x = -0.2;
    for (const s of [-1, 1]) k.box(0.035, 2.35, 0.035, m.walnut(), s * 0.18, 0, 0, lad);
    for (let i = 0; i < 7; i++) k.box(0.36, 0.025, 0.05, m.walnut(), 0, 0.25 + i * 0.3, 0, lad);
  }
  if (lv >= 3) { k.box(sw, sh - 0.5, 0.01, m.glass(0xeaf6ff, 0.16), 0, 0.46, z + sd / 2 + 0.005); for (let i = 1; i < 6; i++) k.box(sw - 0.1, 0.01, 0.01, m.glow(0xfff0c8, 2), 0, (i + 1) * (sh - 0.05) / 6 - 0.012, z + sd / 2 - 0.04); k.light(0, 1.6, z + 0.6, 0xfff0c8, 1.4, 2.5); }
};
const wardrobe: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.1, sh = 2.25, sd = 0.6, z = -k.d / 2 + sd / 2 + 0.04;
  const mat = k.body(lv >= 2 ? m.walnut() : m.std(0xf3f0ea, 0.45, 0.02));
  k.box(sw, sh, sd, mat, 0, 0.05, z);
  k.box(sw - 0.04, 0.05, sd - 0.04, m.black(), 0, 0, z);
  const doorMat = lv >= 2 ? m.std(0xdfe8ee, 0.05, 0.9) : mat;   // mirrored doors from L2
  for (const s of [-1, 1]) { k.box(sw / 2 - 0.04, sh - 0.14, 0.02, doorMat, s * (sw / 4 + 0.005), 0.12, z + sd / 2 + 0.012 + (s > 0 ? 0.025 : 0)); k.box(0.02, sh - 0.14, 0.03, metal(k), s * 0.02, 0.12, z + sd / 2 + 0.03); }
  k.box(sw, 0.03, 0.04, metal(k), 0, sh + 0.02, z + sd / 2);
  if (lv >= 3) { k.box(sw, 0.015, 0.015, k.edge(), 0, 0.03, z + sd / 2 + 0.03); k.box(0.36, 0.26, 0.3, m.std(0xc9a25a, 0.6, 0.1), sw / 2 - 0.3, sh + 0.05, z); }
};
const nightstand: Model = k => {
  const { m, lv } = k;
  const z = -k.d / 2 + 0.26;
  const mat = k.body(wood(k));
  k.rbox(0.5, 0.5, 0.42, 0.02, mat, 0, 0.08, z);
  legs(k, 0.46, 0.38, 0.08, 0.018, metal(k), 0.04);
  for (const y of [0.18, 0.4]) { k.box(0.44, 0.005, 0.005, m.black(), 0, y + 0.06, z + 0.212); k.box(0.1, 0.02, 0.02, metal(k), 0, y, z + 0.22); }
  // the lamp
  k.cyl(0.06, 0.08, 0.04, metal(k), 0.08, 0.58, z, 12); k.cyl(0.012, 0.012, 0.22, metal(k), 0.08, 0.62, z, 6);
  k.lathe([[0.06, 0], [0.13, -0.18], [0.135, -0.19], [0.065, 0.01]], m.std(0xf4ead8, 0.9, 0, { side: THREE.DoubleSide }), 0.08, 0.98, z, 16);
  k.cyl(0.11, 0.11, 0.01, m.glow(0xffe0a8, 2), 0.08, 0.8, z, 14);
  k.light(0.08, 0.9, z + 0.2, 0xffd9a0, 1 + lv * 0.4, 2.2);
  k.box(0.14, 0.03, 0.2, m.std(0x1f3557, 0.8, 0), -0.12, 0.58, z + 0.02);
  if (lv >= 2) k.cyl(0.035, 0.03, 0.08, m.white(), -0.14, 0.61, z + 0.02, 10);
  if (lv >= 3) k.box(0.52, 0.015, 0.015, m.gold(), 0, 0.58, z + 0.21);
};
const dresser: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.3, z = -k.d / 2 + 0.28;
  const mat = k.body(lv >= 2 ? m.walnut() : m.std(0xe9e2d4, 0.5, 0.02));
  k.rbox(sw, 0.78, 0.48, 0.02, mat, 0, 0.1, z);
  legs(k, sw - 0.04, 0.44, 0.1, 0.02, metal(k), 0.05);
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { k.box(sw / 2 - 0.04, 0.005, 0.005, m.black(), s * sw / 4, 0.12 + (r + 1) * 0.25, z + 0.242); k.box(0.12, 0.02, 0.02, metal(k), s * sw / 4, 0.22 + r * 0.25, z + 0.25); }
  if (lv >= 2) { k.box(0.8, 0.9, 0.03, metal(k), 0, 0.9, z - 0.2); k.box(0.74, 0.84, 0.01, m.std(0xdfe8ee, 0.05, 0.9), 0, 0.93, z - 0.18); }
  k.cyl(0.07, 0.05, 0.2, m.std(0x7fa38a, 0.3, 0.05), sw / 2 - 0.25, 0.88, z, 12);
  if (lv >= 3) { for (let i = 0; i < 4; i++) k.sph(0.035, m.std([0xe0574a, 0xffffff][i % 2], 0.8, 0), sw / 2 - 0.25 + Math.cos(i * 1.6) * 0.04, 1.12, z + Math.sin(i * 1.6) * 0.04, 8, 6); k.box(sw, 0.015, 0.015, m.gold(), 0, 0.88, z + 0.24); }
};
const vanity: Model = k => {
  const { m, lv } = k;
  const z = -k.d / 2 + 0.24;
  const mat = k.body(lv >= 2 ? m.std(0xf3f0ea, 0.35, 0.05) : m.oak());
  k.box(0.8, 0.04, 0.4, mat, 0, 0.74, z);
  k.box(0.8, 0.14, 0.38, mat, 0, 0.6, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.limb([sx * 0.36, 0, z + sz * 0.16], [sx * 0.34, 0.6, z + sz * 0.15], 0.018, metal(k));
  const mirror = k.group(0, 0.78, z - 0.15);
  if (lv >= 2) {   // a round mirror in a ring
    k.tor(0.3, 0.025, metal(k), 0, 0.45, 0, false, 8, 32, mirror);
    k.cyl(0.285, 0.285, 0.01, m.std(0xdfe8ee, 0.05, 0.95), 0, 0.45, 0.012, 32, mirror).rotation.x = Math.PI / 2;
  } else {   // a tall oak frame on two posts
    for (const s of [-1, 1]) k.box(0.035, 0.72, 0.035, m.oak(), s * 0.27, 0.06, 0, mirror);
    k.box(0.5, 0.6, 0.02, m.oak(), 0, 0.14, 0, mirror);
    k.box(0.44, 0.54, 0.01, m.std(0xdfe8ee, 0.05, 0.95), 0, 0.17, 0.014, mirror);
  }
  if (lv >= 3) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.sph(0.025, m.glow(0xfff0c8, 2.2), Math.cos(a) * 0.33, 0.45 + Math.sin(a) * 0.33, 0.03, 6, 5, mirror); }
  if (lv >= 3) k.light(0, 1.25, z + 0.3, 0xfff0c8, 1.4, 2);
  k.cyl(0.16, 0.16, 0.06, m.fabric(0xe8c4c4), 0, 0.42, z + 0.45, 16); k.cyl(0.015, 0.015, 0.42, metal(k), 0, 0, z + 0.45, 6);
  for (let i = 0; i < 3; i++) k.cyl(0.02, 0.02, 0.06 + i * 0.02, m.std([0xe0574a, 0xc9a25a, 0x9fd0f0][i], 0.3, 0.2), 0.2 + i * 0.06, 0.78, z + 0.05, 8);
};

// ---------------------------------------------------------------- beds
function bedFrame(k: K, bw: number, bl: number, headH: number) {
  const { m, lv } = k;
  const z0 = -bl / 2;
  const frame = k.body(lv >= 3 ? m.std(0x2b2d31, 0.4, 0.3) : wood(k));
  k.box(bw, 0.26, bl, frame, 0, 0.1, 0);
  legs(k, bw, bl, 0.1, 0.03, lv >= 3 ? m.gold() : wood(k), 0.06);
  const head = lv >= 2 ? fab(k, 0x6b7a8f) : frame;
  k.rbox(bw + 0.08, headH, 0.1, 0.04, head, 0, 0.1, z0 - 0.02);
  if (lv >= 2) for (let i = 0; i < Math.round(bw / 0.22); i++) for (const yy of [0.62, 0.86]) k.sph(0.015, m.fabric(0x4a5668), -bw / 2 + 0.11 + i * 0.22, yy, z0 + 0.035, 5, 4);
  k.rbox(bw - 0.06, 0.2, bl - 0.08, 0.06, m.white(), 0, 0.36, 0.01);   // the mattress
  const blanket = m.fabric(lv >= 3 ? 0x9c2f3f : lv === 2 ? 0x2f4b6e : 0x8fa8c8);
  k.rbox(bw - 0.02, 0.06, bl * 0.62, 0.03, blanket, 0, 0.54, bl * 0.18);
  k.box(bw + 0.01, 0.2, 0.02, blanket, 0, 0.38, bl / 2 - 0.02);
  if (lv >= 2) k.box(bw - 0.02, 0.025, 0.3, m.fabric(0xe9dcc4), 0, 0.6, bl * 0.42);
  const n = bw > 1.2 ? 2 : 1;
  for (let i = 0; i < n; i++) k.rbox(n === 1 ? bw - 0.2 : bw / 2 - 0.12, 0.13, 0.36, 0.05, m.white(), n === 1 ? 0 : (i - 0.5) * (bw / 2), 0.55, z0 + 0.3);
  if (lv >= 3) k.box(bw + 0.08, 0.015, 0.015, k.edge(), 0, 0.12, bl / 2 + 0.01);
}
const bedSingle: Model = k => bedFrame(k, 0.92, k.d - 0.16, k.lv >= 2 ? 1.0 : 0.75);
const bedDouble: Model = k => {
  bedFrame(k, k.w - 0.3, k.d - 0.16, k.lv >= 2 ? 1.15 : 0.85);
  if (k.lv >= 3) { k.box(k.w - 0.4, 0.02, 0.02, k.m.glow(0xfff0c8, 2), 0, 1.23, -(k.d - 0.16) / 2 - 0.02); k.light(0, 1.2, -0.5, 0xfff0c8, 1.2, 2.5); }
};
const bedKing: Model = k => {
  const { m, lv } = k;
  const bw = 2.0, bl = k.d - 0.16;
  bedFrame(k, bw, bl, 1.3);
  // the canopy: four posts, a frame on top and drapes at the corners
  const post = lv >= 2 ? m.gold() : m.walnut();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(0.035, 0.04, 2.3, post, sx * (bw / 2 + 0.02), 0, sz * (bl / 2 - 0.02), 10);
  for (const sz of [-1, 1]) k.box(bw + 0.08, 0.05, 0.05, post, 0, 2.28, sz * (bl / 2 - 0.02));
  for (const sx of [-1, 1]) k.box(0.05, 0.05, bl, post, sx * (bw / 2 + 0.02), 2.28, 0);
  const drape = m.std(k.col ?? (lv >= 3 ? '#9c2f3f' : '#f4efe6'), 0.95, 0, { side: THREE.DoubleSide });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) k.box(0.08, 2.2, 0.03, drape, sx * (bw / 2 + 0.02 - i * 0.07), 0.08, sz * (bl / 2 - 0.08)).rotation.y = i * 0.3;
  if (lv >= 2) k.box(bw, 0.015, bl, m.std(0xf4efe6, 0.95, 0, { transparent: true, opacity: 0.55 }), 0, 2.31, 0);
  // nightstands built into the wide headboard
  for (const s of [-1, 1]) { k.rbox(0.42, 0.5, 0.4, 0.02, k.body(wood(k)), s * (bw / 2 + 0.3), 0.06, -bl / 2 + 0.22); k.sph(0.08, m.glow(0xffe0a8, 2), s * (bw / 2 + 0.3), 0.7, -bl / 2 + 0.2, 10, 8); }
  k.light(0, 1.0, -bl / 2 + 0.4, 0xffd9a0, 1.6, 3);
  if (lv >= 3) k.plane(0.4, 0.46, m.pic('crest', k.env.crest, 0.6, 0, true), 0, 1.02, -bl / 2 + 0.045);
};

// ---------------------------------------------------------------- tech and play
const tvUnit: Model = k => {
  const { m, lv, env } = k;
  const uw = k.w - 0.2, z = -k.d / 2 + 0.25;
  const mat = k.body(lv >= 2 ? m.walnut() : m.std(0xf3f0ea, 0.4, 0.02));
  k.rbox(uw, 0.42, 0.42, 0.02, mat, 0, 0.12, z);
  legs(k, uw - 0.1, 0.38, 0.12, 0.018, metal(k), 0.05);
  for (const s of [-1, 0, 1]) k.box(uw / 3 - 0.03, 0.005, 0.005, m.black(), s * uw / 3, 0.32, z + 0.212);
  const tw = lv >= 3 ? 1.9 : lv === 2 ? 1.6 : 1.3, th = tw * 0.5625, ty = 0.62 + (lv >= 3 ? 0.18 : 0.1);
  k.box(0.32, 0.04, 0.2, m.darkMetal(), 0, 0.54, z); k.box(0.06, 0.12, 0.04, m.darkMetal(), 0, 0.56, z - 0.02);
  k.box(tw + 0.04, th + 0.04, 0.04, m.std(0x111317, 0.3, 0.3), 0, ty, z - 0.03);
  k.plane(tw, th, env.tv, 0, ty + 0.02 + th / 2, z - 0.008);
  if (lv >= 2) { k.box(0.9, 0.07, 0.1, m.std(0x16181c, 0.5, 0.2), 0, 0.54, z + 0.12); k.box(0.36, 0.06, 0.24, m.white(), uw / 2 - 0.35, 0.54, z); for (const s of [-1, 1]) k.rbox(0.18, 0.9, 0.2, 0.02, m.std(0x16181c, 0.6, 0.1), s * (uw / 2 - 0.12), 0.54, z - 0.02); }
  if (lv >= 3) { k.box(tw + 0.3, th + 0.3, 0.01, m.glow(0x5f9dff, 1.4), 0, ty - 0.13, z - 0.06); k.box(uw, 0.015, 0.015, m.gold(), 0, 0.54, z + 0.21); }
  k.light(0, ty + th / 2, z + 0.7, 0x8fb8ff, 1.2 + lv * 0.5, 3);
};
const homeCinema: Model = k => {
  const { m, lv, env } = k;
  const sw = Math.min(3.2, k.w - 0.7), sh = sw * 0.5625, y = 1.0;
  k.box(sw + 0.12, sh + 0.12, 0.05, m.std(0x101114, 0.4, 0.2), 0, y - 0.06, 0.025);
  k.plane(sw, sh, env.tv, 0, y + sh / 2, 0.052);
  for (const s of [-1, 1]) {   // tower speakers
    k.rbox(0.24, 1.3, 0.26, 0.02, m.std(0x16181c, 0.6, 0.1), s * (sw / 2 + 0.24), 0, 0.15);
    for (const yy of [0.35, 0.7, 1.05]) k.cyl(0.07, 0.07, 0.02, m.std(0x303338, 0.7, 0.1), s * (sw / 2 + 0.24), yy, 0.285, 16).rotation.x = Math.PI / 2;
  }
  k.box(sw * 0.6, 0.12, 0.14, m.std(0x16181c, 0.5, 0.2), 0, y - 0.24, 0.08);
  if (lv >= 2) { k.box(sw + 0.5, 0.025, 0.025, m.glow(0x5f9dff, 1.6), 0, y - 0.1, 0.06); k.box(sw + 0.5, 0.025, 0.025, m.glow(0x5f9dff, 1.6), 0, y + sh + 0.1, 0.06); }
  if (lv >= 3) {   // a velvet valance and curtains at the sides, gold rod
    const vel = m.fabric(0x7a1f2b);
    k.rod(0.025, sw + 1.1, m.gold(), 0, y + sh + 0.38, 0.14, 'x');
    k.box(sw + 1.0, 0.26, 0.06, vel, 0, y + sh + 0.18, 0.12);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(0.1, y + sh + 0.2, 0.05, vel, s * (sw / 2 + 0.5 - i * 0.08), 0, 0.12 + (i % 2) * 0.03);
  }
  k.light(0, y + sh / 2, 1.0, 0x8fb8ff, 2.5 + lv * 0.5, 4);
};
const gamingSetup: Model = k => {
  const { m, lv, env } = k;
  const dw = k.w - 0.2, z = -k.d / 2 + 0.32;
  const rgb = liveGlow(k, 'h-rgb', 0xff3cac, 1.8);
  k.box(dw, 0.04, 0.6, m.std(0x1b1d21, 0.4, 0.2), 0, 0.72, z);
  for (const s of [-1, 1]) { k.box(0.06, 0.72, 0.5, m.std(0x1b1d21, 0.4, 0.3), s * (dw / 2 - 0.1), 0, z); k.box(0.012, 0.6, 0.012, rgb, s * (dw / 2 - 0.1), 0.06, z + 0.26); }
  const mons = lv >= 2 ? [-0.62, 0, 0.62] : [0];
  for (const x of mons) {
    const g = k.group(x, 0.76, z - 0.12); if (x) g.rotation.y = -Math.sign(x) * 0.35;
    k.box(0.12, 0.02, 0.12, m.darkMetal(), 0, 0, 0, g); k.box(0.03, 0.22, 0.03, m.darkMetal(), 0, 0, -0.02, g);
    k.box(0.6, 0.36, 0.03, m.std(0x101114, 0.3, 0.2), 0, 0.18, 0, g);
    k.plane(0.57, 0.33, env.tv, 0, 0.36, 0.016, g);
  }
  k.box(0.46, 0.025, 0.16, m.std(0x16181c, 0.5, 0.1), -0.05, 0.76, z + 0.12); k.box(0.44, 0.006, 0.14, rgb, -0.05, 0.786, z + 0.12);
  k.rbox(0.07, 0.03, 0.11, 0.015, m.std(0x16181c, 0.5, 0.1), 0.32, 0.76, z + 0.14);
  // the chair
  const ch = k.group(0, 0, z + 0.62);
  const seat = m.leather(lv >= 3 ? 0x1b1d21 : 0x2b2d31), accent = m.leather(k.env.c1);
  k.cyl(0.28, 0.3, 0.04, m.darkMetal(), 0, 0, 0, 5, ch); k.cyl(0.03, 0.03, 0.4, m.chrome(), 0, 0.04, 0, 8, ch);
  k.rbox(0.52, 0.1, 0.5, 0.04, seat, 0, 0.44, 0, ch);
  const back = k.rbox(0.5, 0.78, 0.1, 0.05, seat, 0, 0.52, 0.24, ch); back.rotation.x = 0.12;
  k.rbox(0.18, 0.7, 0.105, 0.04, accent, 0, 0.56, 0.25, ch).rotation.x = 0.12;
  for (const s of [-1, 1]) k.box(0.06, 0.2, 0.36, seat, s * 0.27, 0.5, 0.02, ch);
  k.ticks.push(t => { rgb.emissive.setHSL((t * 0.12) % 1, 1, 0.55); rgb.emissiveIntensity = 1.6; });
  if (lv >= 3) { k.box(dw, 0.02, 0.02, rgb, 0, 0.7, z + 0.3); k.light(0, 1.0, z + 0.5, 0xb388ff, 1.4, 2.5); }
  k.light(0, 1.0, z + 0.3, 0x8fb8ff, 1, 2);
};
const arcade: Model = k => {
  const { m, lv } = k;
  const body = m.std(lv >= 3 ? 0x1b1d21 : lv === 2 ? 0x2f4b6e : 0x9c2f3f, 0.45, 0.1);
  const z = -0.05;
  k.box(0.66, 0.95, 0.62, body, 0, 0, z);
  k.box(0.66, 0.8, 0.4, body, 0, 0.95, z - 0.11);
  const panel = k.box(0.66, 0.06, 0.32, m.std(0x16181c, 0.5, 0.1), 0, 0.95, z + 0.18); panel.rotation.x = 0.2;
  k.cyl(0.012, 0.012, 0.09, m.chrome(), -0.15, 1.0, z + 0.18, 6); k.sph(0.03, m.std(0xe0574a, 0.3, 0.1), -0.15, 1.1, z + 0.18, 8, 6);
  for (let i = 0; i < 4; i++) k.cyl(0.022, 0.022, 0.02, m.std([0xf2c53d, 0x4f80ec, 0x4f9e5a, 0xe0574a][i], 0.3, 0.1), 0.02 + (i % 2) * 0.08, 1.0 + Math.floor(i / 2) * 0.01, z + 0.14 + Math.floor(i / 2) * 0.06, 10);
  const tex = m.tex('arcade', arcadeCanvas, true);
  tex.repeat.set(1, 0.5);
  const scr = k.plane(0.5, 0.42, m.basic('arcade', tex), 0, 1.33, z + 0.095); scr.rotation.x = -0.12;
  k.box(0.66, 0.2, 0.36, body, 0, 1.75, z - 0.1);
  k.box(0.6, 0.14, 0.01, m.glow(lv >= 2 ? 0xffd166 : 0xff8a5c, 1.8), 0, 1.78, z + 0.085);
  for (const s of [-1, 1]) k.box(0.02, 1.95, 0.64, lv >= 3 ? m.gold() : m.std(0x16181c, 0.5, 0.1), s * 0.34, 0, z);
  if (lv >= 3) for (const s of [-1, 1]) k.box(0.012, 1.7, 0.012, k.edge(), s * 0.35, 0.1, z + 0.31);
  k.ticks.push(t => { tex.offset.y = (t * 0.15) % 1; });
  k.light(0, 1.35, z + 0.6, 0x9f7bff, 1 + lv * 0.4, 2.5);
};
const poolTable: Model = k => {
  const { m, lv } = k;
  const tw = k.w - 0.5, td = k.d - 0.45;
  const cloth = m.std(k.col ?? (lv >= 3 ? '#1f4f8a' : '#2f7a46'), 0.95, 0);
  const rail = lv >= 2 ? m.walnut() : m.std(0x6b4428, 0.5, 0.05);
  k.box(tw - 0.2, 0.04, td - 0.2, cloth, 0, 0.78, 0);
  for (const s of [-1, 1]) { k.box(tw, 0.1, 0.12, rail, 0, 0.74, s * (td / 2 - 0.06)); k.box(0.12, 0.1, td - 0.24, rail, s * (tw / 2 - 0.06), 0.74, 0); k.box(tw - 0.24, 0.04, 0.03, cloth, 0, 0.8, s * (td / 2 - 0.13)); }
  k.box(tw - 0.1, 0.18, td - 0.1, rail, 0, 0.56, 0);
  const leg = lv >= 2 ? (lv >= 3 ? m.gold() : m.walnut()) : m.std(0x6b4428, 0.5, 0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.lathe([[0, 0], [0.09, 0], [0.06, 0.12], [0.08, 0.3], [0.05, 0.48], [0.07, 0.56], [0, 0.56]], leg, sx * (tw / 2 - 0.22), 0, sz * (td / 2 - 0.2), 10);
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) k.cyl(0.05, 0.05, 0.03, m.black(), sx * (tw / 2 - 0.12), 0.8, sz * (td / 2 - 0.12), 12);
  const cols = [0xf2c53d, 0x2b6cb0, 0xe0574a, 0x6b3fa0, 0xf08a24, 0x2f7a46, 0x8c2f2f, 0x111111];
  for (let i = 0; i < (lv >= 2 ? 10 : 6); i++) { const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), col = i - row * (row + 1) / 2; k.sph(0.028, m.std(cols[i % 8], 0.15, 0.05), tw / 5 + row * 0.05, 0.83, (col - row / 2) * 0.058, 10, 8); }
  k.sph(0.028, m.white(), -tw / 4, 0.83, 0, 10, 8);
  k.limb([-tw / 4 - 0.1, 0.84, 0.02], [-tw / 4 - 1.2, 0.95, 0.15], 0.012, m.oak(), k.root, 0.006);
  if (lv >= 3) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.13, 0.11, 0.13, m.gold(), sx * (tw / 2 - 0.06), 0.74, sz * (td / 2 - 0.06)); k.box(tw - 0.2, 0.015, 0.015, k.edge(), 0, 0.5, td / 2 - 0.04); }
};
const airHockey: Model = k => {
  const { m, lv } = k;
  const tw = k.w - 0.2, td = 0.86;
  const body = m.std(lv >= 3 ? 0x1b1d21 : 0x2f4b6e, 0.45, 0.15);
  k.box(tw, 0.18, td, body, 0, 0.62, 0);
  k.box(tw - 0.1, 0.012, td - 0.1, m.std(0xeef6fb, 0.2, 0.05, lv >= 2 ? { emissive: 0x9fd8ff, ei: 0.35 } : {}), 0, 0.8, 0);
  for (const s of [-1, 1]) { k.box(tw, 0.05, 0.05, m.std(0xe0574a, 0.4, 0.1), 0, 0.8, s * (td / 2 - 0.025)); k.box(0.05, 0.05, td, m.std(0xe0574a, 0.4, 0.1), s * (tw / 2 - 0.025), 0.8, 0); }
  k.box(0.01, 0.002, td - 0.1, m.std(0xe0574a, 0.5, 0), 0, 0.813, 0);
  k.tor(0.14, 0.006, m.std(0x2b6cb0, 0.5, 0), 0, 0.813, 0, true, 4, 24);
  for (const s of [-1, 1]) k.box(0.02, 0.03, 0.26, m.black(), s * (tw / 2 - 0.05), 0.81, 0);
  for (const s of [-1, 1]) { k.cyl(0.06, 0.06, 0.03, m.std(s > 0 ? 0xe0574a : 0x2b6cb0, 0.4, 0.1), s * (tw / 2 - 0.3), 0.81, 0.1, 16); k.cyl(0.025, 0.025, 0.06, m.std(s > 0 ? 0xe0574a : 0x2b6cb0, 0.4, 0.1), s * (tw / 2 - 0.3), 0.84, 0.1, 10); }
  legs(k, tw - 0.1, td - 0.1, 0.62, 0.04, m.darkMetal(), 0.08);
  const puck = k.keep(k.cyl(0.04, 0.04, 0.012, m.std(0x111111, 0.3, 0.1), 0, 0.812, 0, 14));
  const ax = tw / 2 - 0.2, az = td / 2 - 0.15;
  k.ticks.push(t => { puck.position.x = Math.sin(t * 1.3) * ax; puck.position.z = Math.sin(t * 2.1 + 1) * az; });
  if (lv >= 2) { k.box(0.4, 0.22, 0.04, m.std(0x16181c, 0.5, 0.1), 0, 1.1, -td / 2 + 0.02); k.box(0.36, 0.14, 0.01, m.glow(0xff4d6d, 1.8), 0, 1.14, -td / 2 + 0.045); k.box(0.02, 0.3, 0.02, m.darkMetal(), 0, 0.8, -td / 2 + 0.02); }
  if (lv >= 3) { k.box(tw, 0.015, 0.015, k.edge(), 0, 0.6, td / 2 + 0.005); k.light(0, 1.0, 0, 0x9fd8ff, 1.2, 2.5); }
};
const tableTennis: Model = k => {
  const { m, lv } = k;
  const tw = k.w - 0.3, td = Math.min(1.5, k.d - 0.3);
  const top = m.std(k.col ?? (lv >= 3 ? '#1f3557' : '#2f6b4a'), 0.6, 0.05);
  k.box(tw, 0.04, td, top, 0, 0.72, 0);
  k.box(tw, 0.002, 0.02, m.white(), 0, 0.761, 0); for (const s of [-1, 1]) { k.box(tw, 0.002, 0.02, m.white(), 0, 0.761, s * (td / 2 - 0.01)); k.box(0.02, 0.002, td, m.white(), s * (tw / 2 - 0.01), 0.761, 0); }
  k.box(0.01, 0.16, td + 0.12, m.std(0x111111, 0.9, 0, { transparent: true, opacity: 0.6 }), 0, 0.76, 0);
  for (const s of [-1, 1]) k.box(0.03, 0.18, 0.03, m.darkMetal(), 0, 0.74, s * (td / 2 + 0.07));
  const leg = lv >= 2 ? m.chrome() : m.darkMetal();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.05, 0.72, 0.05, leg, sx * (tw / 2 - 0.25), 0, sz * (td / 2 - 0.15));
  for (const s of [-1, 1]) k.box(0.04, 0.04, td - 0.2, leg, s * (tw / 2 - 0.25), 0.2, 0);
  for (const [x, c] of [[-tw / 4, 0xe0574a], [tw / 4, 0x111111]] as const) { k.cyl(0.075, 0.075, 0.012, m.std(c, 0.6, 0), x, 0.765, td / 4, 16); k.box(0.03, 0.012, 0.1, m.oak(), x, 0.765, td / 4 + 0.12); }
  if (lv >= 2) {
    const ball = k.keep(k.sph(0.02, m.std(0xff9f1c, 0.4, 0), 0, 0.8, 0, 10, 8));
    k.ticks.push(t => { const f = (t * 0.6) % 1, x = (f < 0.5 ? f * 2 : 2 - f * 2) - 0.5; ball.position.x = x * tw * 0.8; ball.position.y = 0.78 + Math.abs(Math.sin(f * Math.PI * 4)) * 0.3; ball.position.z = Math.sin(t * 1.7) * td * 0.25; });
  }
  if (lv >= 3) k.box(tw, 0.015, 0.015, k.edge(), 0, 0.7, td / 2 + 0.01);
};
const vrZone: Model = k => {
  const { m, lv } = k;
  const r = Math.min(k.w, k.d) / 2 - 0.12;
  const ringMat = liveGlow(k, 'h-vr', 0x4cc9f0, 1.6);
  k.cyl(r, r, 0.012, m.std(0x1b1d21, 0.9, 0), 0, 0, 0, 40);
  k.tor(r - 0.05, 0.012, ringMat, 0, 0.014, 0, true, 4, 48);
  if (lv >= 2) k.tor(r * 0.55, 0.008, ringMat, 0, 0.014, 0, true, 4, 40);
  for (const [sx, sz] of [[-1, -1], [1, -1]] as const) { k.cyl(0.08, 0.1, 0.02, m.darkMetal(), sx * (r - 0.1), 0, sz * (r - 0.1), 10); k.cyl(0.012, 0.012, 1.8, m.darkMetal(), sx * (r - 0.1), 0.02, sz * (r - 0.1), 6); k.box(0.09, 0.07, 0.07, m.std(0x16181c, 0.4, 0.2), sx * (r - 0.1), 1.82, sz * (r - 0.1)); k.sph(0.015, m.glow(0x4cc9f0, 2), sx * (r - 0.1), 1.855, sz * (r - 0.1) + 0.035 * -sz, 6, 5); }
  // the headset on its stand
  k.cyl(0.12, 0.14, 0.02, m.darkMetal(), r - 0.2, 0, r - 0.2, 12); k.cyl(0.015, 0.015, 1.1, m.chrome(), r - 0.2, 0.02, r - 0.2, 6);
  k.rbox(0.2, 0.1, 0.12, 0.03, m.white(), r - 0.2, 1.12, r - 0.2); k.box(0.18, 0.06, 0.005, m.std(0x111111, 0.2, 0.3), r - 0.2, 1.14, r - 0.14);
  for (const s of [-1, 1]) k.rbox(0.05, 0.12, 0.05, 0.02, m.white(), r - 0.2 + s * 0.16, 1.05, r - 0.25);
  k.ticks.push(t => { ringMat.emissiveIntensity = 1.0 + 0.8 * (0.5 + 0.5 * Math.sin(t * 2.4)); });
  if (lv >= 3) { k.tor(r + 0.04, 0.015, m.gold(), 0, 0.012, 0, true, 4, 48); k.light(0, 0.5, 0, 0x4cc9f0, 1.4, 3); k.pool(0, 0, r, 0x4cc9f0, 0.8); }
};
const exerciseBike: Model = k => {
  const { m, lv } = k;
  const frame = m.std(lv >= 3 ? 0x1b1d21 : 0x2b2f36, 0.4, 0.4), acc = m.std(lv >= 2 ? 0xe0574a : 0x4a4f58, 0.4, 0.2);
  for (const z of [-0.6, 0.55]) k.box(0.5, 0.05, 0.08, frame, 0, 0, z);
  k.limb([0, 0.05, -0.55], [0, 0.85, -0.1], 0.04, frame); k.limb([0, 0.05, 0.5], [0, 1.05, 0.38], 0.04, frame);
  const wheel = k.keep(k.group(0, 0.42, 0.4));
  k.cyl(0.22, 0.22, 0.05, acc, 0, 0, 0, 24, wheel).rotation.z = Math.PI / 2;
  k.box(0.06, 0.3, 0.03, m.chrome(), 0, -0.15, 0, wheel);
  k.rbox(0.26, 0.07, 0.32, 0.03, m.leather(0x16181c), 0, 0.88, -0.12);
  k.box(0.44, 0.03, 0.03, m.chrome(), 0, 1.06, 0.4); k.box(0.2, 0.14, 0.03, m.std(0x16181c, 0.4, 0.2), 0, 1.1, 0.36);
  k.plane(0.16, 0.1, m.glow(lv >= 2 ? 0x4fe3ff : 0x7fd88f, 1.6), 0, 1.17, 0.378);
  const pedals = k.keep(k.group(0, 0.42, 0.08));
  for (const s of [-1, 1]) { k.box(0.02, 0.2, 0.03, m.chrome(), s * 0.08, -0.1, 0, pedals); k.box(0.08, 0.02, 0.1, m.black(), s * 0.12, -0.2, 0, pedals); }
  k.ticks.push((_t, dt) => { wheel.rotation.x += dt * 4; pedals.rotation.x += dt * 4; });
  if (lv >= 3) k.box(0.02, 0.015, 1.1, k.edge(), 0.26, 0.05, 0);
};
const homeGym: Model = k => {
  const { m, lv } = k;
  const frame = lv >= 3 ? m.chrome() : m.std(0x2b2f36, 0.4, 0.4);
  const fw = k.w - 0.3, fz = -k.d / 2 + 0.3;
  for (const s of [-1, 1]) k.box(0.08, 2.1, 0.08, frame, s * (fw / 2 - 0.04), 0, fz);
  k.box(fw, 0.08, 0.08, frame, 0, 2.06, fz); k.box(fw, 0.06, 0.5, frame, 0, 0, fz + 0.2);
  for (let i = 0; i < 10; i++) k.box(0.3, 0.05, 0.16, m.std(0x16181c, 0.4, 0.3), -fw / 4, 0.1 + i * 0.055, fz);
  k.cyl(0.01, 0.01, 1.4, m.chrome(), -fw / 4, 0.65, fz, 6);
  k.rod(0.015, 0.8, m.chrome(), 0, 1.9, fz + 0.15, 'x');
  k.box(0.32, 0.08, 1.1, m.leather(k.env.c1), fw / 6, 0.44, fz + 0.75); k.box(0.06, 0.44, 0.06, frame, fw / 6, 0, fz + 0.4); k.box(0.06, 0.44, 0.06, frame, fw / 6, 0, fz + 1.2);
  if (lv >= 2) for (const s of [-1, 1]) { k.cyl(0.12, 0.12, 0.04, m.std(0x16181c, 0.5, 0.2), fw / 2 - 0.25 + s * 0.06, 0.6 + s * 0.2, fz + 0.1, 16).rotation.z = Math.PI / 2; }
  if (lv >= 2) for (let i = 0; i < 4; i++) { const x = -fw / 2 + 0.25 + i * 0.22; k.rod(0.012, 0.22, m.chrome(), x, 0.18, k.d / 2 - 0.25, 'x'); for (const s of [-1, 1]) k.cyl(0.05, 0.05, 0.05, m.std(0x16181c, 0.5, 0.2), x + s * 0.1, 0.18, k.d / 2 - 0.25, 10).rotation.z = Math.PI / 2; }
  if (lv >= 3) k.box(fw, 0.015, 0.015, k.edge(), 0, 2.1, fz + 0.05);
};

// ---------------------------------------------------------------- kitchen
const counterTop = (k: K) => (k.lv >= 2 ? k.m.std(0xf2f0ec, 0.2, 0.05) : k.m.std(0x3a3f46, 0.35, 0.1));
const cabinetMat = (k: K) => k.body(k.lv >= 3 ? k.m.std(0x1f3557, 0.45, 0.05) : k.lv === 2 ? k.m.std(0x4f6b58, 0.5, 0.05) : k.m.std(0xf3f0ea, 0.5, 0.02));
function baseCabinet(k: K, cw: number, z: number, doors: number) {
  const mat = cabinetMat(k);
  k.box(cw, 0.1, 0.56, k.m.black(), 0, 0, z - 0.02);
  k.box(cw, 0.76, 0.6, mat, 0, 0.1, z);
  k.box(cw + 0.02, 0.04, 0.64, counterTop(k), 0, 0.86, z + 0.02);
  for (let i = 0; i < doors; i++) { const x = -cw / 2 + (i + 0.5) * cw / doors; k.box(cw / doors - 0.02, 0.005, 0.005, k.m.black(), x, 0.62, z + 0.302); k.box(0.12, 0.02, 0.02, metal(k), x, 0.72, z + 0.31); }
}
const stove: Model = k => {
  const { m, lv } = k;
  const z = -k.d / 2 + 0.34;
  const steel = lv >= 3 ? m.std(0x1f3557, 0.35, 0.3) : m.std(0xc9ced4, 0.3, 0.8);
  k.box(0.82, 0.86, 0.62, steel, 0, 0.04, z);
  k.box(0.8, 0.03, 0.6, m.std(0x16181c, 0.3, 0.3), 0, 0.9, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.cyl(0.08, 0.08, 0.02, m.std(0x2b2d31, 0.5, 0.3), sx * 0.2, 0.93, z + sz * 0.15, 14); if (lv >= 2 && sx < 0 && sz > 0) k.tor(0.08, 0.01, m.glow(0xff4d1f, 1.6), sx * 0.2, 0.945, z + sz * 0.15, true, 4, 18); }
  k.box(0.6, 0.38, 0.01, m.std(0x101114, 0.1, 0.3), 0, 0.22, z + 0.31); k.box(0.5, 0.025, 0.04, lv >= 3 ? m.brass() : m.chrome(), 0, 0.66, z + 0.33);
  for (let i = 0; i < 5; i++) k.cyl(0.022, 0.022, 0.03, lv >= 3 ? m.brass() : m.black(), -0.3 + i * 0.15, 0.76, z + 0.32, 10).rotation.x = Math.PI / 2;
  // the hood over it, against the wall
  k.lathe([[0.42, 0], [0.12, 0.3], [0.12, 0.31], [0.42, 0.01]], steel, 0, 1.75, z - 0.1, 4).rotation.y = Math.PI / 4;
  k.box(0.22, 0.55, 0.22, steel, 0, 2.05, z - 0.18);
  k.light(0, 1.7, z, 0xfff0d0, 0.8, 1.8);
  if (lv >= 2) { k.cyl(0.11, 0.1, 0.14, m.std(0xe0574a, 0.3, 0.2), -0.2, 0.94, z + 0.15, 16); k.cyl(0.115, 0.115, 0.012, m.std(0xe0574a, 0.3, 0.2), -0.2, 1.08, z + 0.15, 16); steam(k, -0.2, 1.1, z + 0.15, 0.12, 0.18, 6); }
  if (lv >= 3) { k.rod(0.01, 0.84, m.brass(), 0, 0.82, z + 0.36, 'x'); k.box(0.84, 0.015, 0.015, k.edge(), 0, 0.05, z + 0.315); }
};
const ovenColumn: Model = k => {
  const { m, lv } = k;
  const z = -k.d / 2 + 0.34;
  const mat = cabinetMat(k);
  k.box(0.7, 2.2, 0.62, mat, 0, 0, z);
  k.box(0.6, 0.55, 0.02, m.std(0x101114, 0.1, 0.3), 0, 0.85, z + 0.31);
  k.box(0.46, 0.34, 0.01, m.std(0xffb46b, 0.4, 0, { emissive: 0xff8a3c, ei: lv >= 2 ? 1.2 : 0.7 }), 0, 0.95, z + 0.322);
  k.box(0.6, 0.32, 0.02, m.std(0x101114, 0.1, 0.3), 0, 1.5, z + 0.31); k.box(0.36, 0.2, 0.01, m.std(0x2b2d31, 0.2, 0.3), -0.06, 1.56, z + 0.322);
  for (const y of [1.42, 1.84]) k.box(0.44, 0.02, 0.03, metal(k), 0, y, z + 0.33);
  for (const y of [0.4, 2.0]) k.box(0.68, 0.005, 0.005, m.black(), 0, y, z + 0.312);
  if (lv >= 2) { k.cyl(0.08, 0.07, 0.05, m.std(0xc9a25a, 0.5, 0.2), 0, 0.92, z + 0.1, 14); k.light(0, 1.0, z + 0.5, 0xff8a3c, 0.8, 1.5); }
  if (lv >= 3) k.box(0.72, 0.015, 0.015, k.edge(), 0, 2.18, z + 0.32);
};
const fridge: Model = k => {
  const { m, lv } = k;
  const z = -k.d / 2 + 0.38;
  const mat = k.body(lv >= 3 ? m.std(0x2b2f36, 0.3, 0.6) : m.std(0xd9dde2, 0.25, 0.75));
  k.rbox(0.8, 1.95, 0.7, 0.03, mat, 0, 0.02, z);
  if (lv >= 2) { for (const s of [-1, 1]) k.box(0.39, 1.15, 0.02, mat, s * 0.2, 0.8, z + 0.355); k.box(0.78, 0.7, 0.02, mat, 0, 0.06, z + 0.355); k.box(0.16, 0.24, 0.01, m.std(0x16181c, 0.2, 0.3), -0.2, 1.25, z + 0.368); k.plane(0.08, 0.05, m.glow(0x4fe3ff, 1.6), -0.2, 1.33, z + 0.375); }
  else { k.box(0.78, 0.005, 0.005, m.black(), 0, 1.3, z + 0.352); }
  for (const s of (lv >= 2 ? [-1, 1] : [1])) k.box(0.025, 0.7, 0.04, lv >= 3 ? m.gold() : m.chrome(), s * 0.04 * (lv >= 2 ? 1 : 0) + (lv >= 2 ? 0 : 0.32), 1.0, z + 0.38);
  for (let i = 0; i < 3; i++) k.box(0.06, 0.06, 0.005, m.std([0xe0574a, 0xf2c53d, 0x4f80ec][i], 0.6, 0), 0.15 + i * 0.07, 1.55 - i * 0.05, z + 0.354 + (lv >= 2 ? 0.012 : 0));
  if (lv >= 3) { k.box(0.36, 0.8, 0.01, m.std(0xbfe8ff, 0.1, 0.1, { emissive: 0x7fd4ff, ei: 0.6, transparent: true, opacity: 0.55 }), 0.2, 0.9, z + 0.37); for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) k.cyl(0.03, 0.03, 0.16, m.std([k.env.c1, '#f2c53d', '#4f9e5a'][(r + i) % 3], 0.25, 0.2), 0.1 + i * 0.1, 0.95 + r * 0.25, z + 0.3, 8); k.light(0.2, 1.2, z + 0.6, 0x7fd4ff, 1, 2); }
};
const sinkUnit: Model = k => {
  const { m, lv } = k;
  const cw = k.w - 0.1, z = -k.d / 2 + 0.34;
  baseCabinet(k, cw, z, 3);
  k.box(0.6, 0.02, 0.4, m.std(0x8a929c, 0.25, 0.85), -0.25, 0.885, z + 0.02);
  k.box(0.56, 0.005, 0.36, m.std(0x5a6068, 0.3, 0.8), -0.25, 0.887, z + 0.02);
  const tap = lv >= 3 ? m.brass() : m.chrome();
  k.cyl(0.02, 0.025, 0.3, tap, -0.25, 0.9, z - 0.2, 8); k.limb([-0.25, 1.2, z - 0.2], [-0.25, 1.2, z - 0.02], 0.016, tap); k.cyl(0.014, 0.014, 0.06, tap, -0.25, 1.14, z - 0.02, 6);
  k.box(0.32, 0.08, 0.24, m.chrome(), 0.4, 0.9, z); for (let i = 0; i < 4; i++) k.cyl(0.08, 0.08, 0.01, m.white(), 0.32 + i * 0.05, 0.9, z, 14).rotation.z = Math.PI / 2;
  if (lv >= 2) { k.cyl(0.03, 0.03, 0.18, m.std(0x4f9e5a, 0.3, 0.1), 0.05, 0.9, z - 0.18, 8); k.cyl(0.06, 0.05, 0.12, m.std(0xb5643c, 0.8, 0), cw / 2 - 0.12, 0.9, z - 0.15, 10); for (let i = 0; i < 5; i++) k.sph(0.03, m.std(0x3f8f4a, 0.7, 0), cw / 2 - 0.12 + Math.cos(i) * 0.04, 1.06, z - 0.15 + Math.sin(i) * 0.04, 6, 5); }
};
const island: Model = k => {
  const { m, lv } = k;
  const cw = k.w - 0.3, cd = 0.8;
  const mat = cabinetMat(k);
  k.box(cw - 0.1, 0.1, cd - 0.3, m.black(), 0, 0, -0.05);
  k.box(cw - 0.1, 0.78, cd - 0.25, mat, 0, 0.1, -0.08);
  k.box(cw + 0.1, 0.05, cd, counterTop(k), 0, 0.88, 0);
  if (lv >= 2) for (const s of [-1, 1]) k.box(0.05, 0.88, cd, counterTop(k), s * (cw / 2 + 0.025), 0, 0);   // the waterfall edges
  for (let i = 0; i < 3; i++) { const x = -cw / 2 + 0.1 + (i + 0.5) * (cw - 0.2) / 3; k.box(0.12, 0.02, 0.02, metal(k), x, 0.76, -0.08 - (cd - 0.25) / 2 - 0.01); }
  k.cyl(0.15, 0.08, 0.08, m.std(0xe9e2d4, 0.4, 0), 0.2, 0.93, 0, 16);
  for (let i = 0; i < 5; i++) k.sph(0.04, m.std([0xe0574a, 0xf2c53d, 0x4f9e5a, 0xf08a24][i % 4], 0.5, 0), 0.2 + Math.cos(i * 1.3) * 0.06, 1.0, Math.sin(i * 1.3) * 0.06, 8, 6);
  k.box(0.36, 0.02, 0.26, m.oak(), -0.3, 0.93, 0.05);
  if (lv >= 3) { k.box(cw, 0.015, 0.015, k.edge(), 0, 0.85, cd / 2 - 0.01); k.box(cw + 0.12, 0.012, 0.012, m.gold(), 0, 0.905, cd / 2 + 0.002); }
};
const barStools: Model = k => {
  const { m, lv } = k;
  const seat = lv >= 2 ? lea(k, 0x3b2a1e) : paint(k, 0xe0574a, 0.4, 0.1);
  for (const x of [-0.45, 0.45]) {
    k.cyl(0.18, 0.2, 0.025, m.darkMetal(), x, 0, 0, 16);
    k.cyl(0.025, 0.025, 0.66, lv >= 3 ? m.gold() : m.chrome(), x, 0.02, 0, 8);
    k.tor(0.15, 0.012, lv >= 3 ? m.gold() : m.chrome(), x, 0.3, 0, true, 6, 20);
    k.cyl(0.19, 0.17, 0.08, seat, x, 0.68, 0, 18);
    if (lv >= 2) k.rbox(0.34, 0.24, 0.05, 0.02, seat, x, 0.76, -0.17).rotation.x = -0.15;
  }
};
const coffeeCorner: Model = k => {
  const { m, lv } = k;
  const z = -k.d / 2 + 0.3;
  baseCabinet(k, 0.9, z, 2);
  const mach = lv >= 3 ? m.brass() : lv === 2 ? m.chrome() : m.std(0x1b1d21, 0.4, 0.3);
  k.rbox(0.34, 0.36, 0.3, 0.03, mach, -0.12, 0.9, z - 0.02);
  k.box(0.2, 0.03, 0.08, m.black(), -0.12, 1.08, z + 0.15); k.cyl(0.025, 0.025, 0.04, m.black(), -0.12, 1.04, z + 0.16, 8);
  k.cyl(0.035, 0.03, 0.06, m.white(), -0.12, 0.9, z + 0.16, 12);
  steam(k, -0.12, 0.96, z + 0.16, 0.04, 0.08, 4);
  k.cyl(0.07, 0.08, 0.26, m.std(0x16181c, 0.4, 0.3), 0.22, 0.9, z, 12); k.cyl(0.05, 0.04, 0.12, m.glass(0xffffff, 0.4), 0.22, 1.16, z, 10);
  for (let i = 0; i < 3; i++) k.cyl(0.03, 0.025, 0.05, m.std([0xffffff, 0xe0574a, 0x2f4b6e][i], 0.4, 0), 0.08 + i * 0.08, 0.9, z + 0.2, 10);
  if (lv >= 2) { k.box(0.9, 0.03, 0.22, m.walnut(), 0, 1.55, z - 0.18); for (let i = 0; i < 4; i++) k.cyl(0.04, 0.04, 0.16, m.glass(0xffe9c4, 0.6), -0.3 + i * 0.2, 1.58, z - 0.18, 10); }
  if (lv >= 3) k.light(0, 1.3, z + 0.3, 0xffd9a0, 0.8, 1.5);
};
const kitchenCabinets: Model = k => {
  const { m, lv } = k;
  const cw = k.w - 0.1, y0 = 1.5, ch = 0.72;
  const mat = cabinetMat(k);
  k.box(cw, ch, 0.36, mat, 0, y0, 0.18);
  const n = Math.round(cw / 0.48);
  for (let i = 0; i < n; i++) {
    const x = -cw / 2 + (i + 0.5) * cw / n;
    if (lv >= 2 && i % 2 === 0) {   // glass doors with plates behind
      k.box(cw / n - 0.08, ch - 0.12, 0.01, m.glass(0xeaf6ff, 0.3), x, y0 + 0.06, 0.365);
      for (let j = 0; j < 2; j++) for (let p = 0; p < 4; p++) k.cyl(0.09, 0.09, 0.01, m.white(), x - 0.06 + p * 0.04, y0 + 0.12 + j * 0.3, 0.2, 14).rotation.x = Math.PI / 2 - 0.2;
    }
    k.box(cw / n - 0.02, 0.005, 0.005, m.black(), x + cw / n / 2 - 0.01, y0 + 0.36, 0.362);
    k.box(0.02, 0.12, 0.02, metal(k), x + (i % 2 ? -1 : 1) * (cw / n / 2 - 0.06), y0 + 0.08, 0.37);
  }
  k.box(cw, 0.012, 0.3, m.glow(0xfff0c8, lv >= 2 ? 2 : 1.4), 0, y0 - 0.012, 0.18);
  k.light(0, y0 - 0.2, 0.5, 0xfff0c8, 0.8 + lv * 0.3, 2);
  if (lv >= 3) { k.box(cw, 0.03, 0.24, m.walnut(), 0, y0 + ch + 0.25, 0.12); for (let i = 0; i < 5; i++) k.cyl(0.05, 0.05, 0.16, m.glass(0xffe9c4, 0.6), -cw / 2 + 0.2 + i * (cw - 0.4) / 4, y0 + ch + 0.28, 0.12, 10); k.box(cw, 0.015, 0.015, m.gold(), 0, y0 + ch, 0.36); }
};

// ---------------------------------------------------------------- bath
const bathtub: Model = k => {
  const { m, lv } = k;
  const tw = k.w - 0.2, td = 0.8;
  const tub = k.body(m.std(0xf8f8f6, 0.18, 0.05));
  const water = m.std(0x9fd8f0, 0.05, 0.1, { emissive: 0x5fb8e8, ei: 0.25, transparent: true, opacity: 0.75 });
  if (lv >= 2) {   // freestanding, a rolled rim on feet
    k.lathe([[0, 0], [0.38, 0], [0.4, 0.2], [0.4, 0.56], [0.36, 0.56], [0.34, 0.08], [0, 0.08]], tub, 0, 0.08, 0, 28).scale.set((tw - 0.1) / 0.8, 1, td / 0.8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.sph(0.05, lv >= 3 ? m.gold() : m.chrome(), sx * (tw / 2 - 0.25), 0.05, sz * (td / 2 - 0.12), 8, 6);
    k.cyl(0.33 * (tw - 0.1) / 0.8, 0.33 * (tw - 0.1) / 0.8, 0.01, water, 0, 0.5, 0, 28).scale.z = td / (tw - 0.1);
  } else {   // built in, a tiled apron
    k.box(tw, 0.56, td, tub, 0, 0, 0);
    k.box(tw - 0.16, 0.012, td - 0.16, water, 0, 0.5, 0);
    k.box(tw + 0.02, 0.5, 0.02, m.std(0xdfe9ee, 0.3, 0.05), 0, 0, td / 2 + 0.005);
  }
  const tap = lv >= 3 ? m.gold() : m.chrome();
  k.cyl(0.018, 0.02, lv >= 2 ? 0.9 : 0.12, tap, -tw / 2 + 0.12, lv >= 2 ? 0 : 0.56, -td / 2 + 0.1, 8);
  k.limb([-tw / 2 + 0.12, lv >= 2 ? 0.9 : 0.68, -td / 2 + 0.1], [-tw / 2 + 0.28, lv >= 2 ? 0.9 : 0.68, -td / 2 + 0.1], 0.014, tap);
  k.rbox(0.36, 0.06, 0.06, 0.02, m.fabric(0xe0574a), tw / 2 - 0.3, 0.56, -td / 2 + 0.04);
  if (lv >= 2) { k.cyl(0.04, 0.04, 0.08, m.std(0xf2c53d, 0.4, 0), tw / 2 - 0.25, 0.53, 0.05, 10); steam(k, 0, 0.55, 0, tw * 0.4, 0.3, 8); }
  if (lv >= 3) { for (let i = 0; i < 3; i++) { k.cyl(0.03, 0.03, 0.08, m.white(), tw / 2 - 0.1 - i * 0.08, 0.56, td / 2 - 0.06, 10); k.sph(0.012, m.glow(0xffc46b, 2.2), tw / 2 - 0.1 - i * 0.08, 0.66, td / 2 - 0.06, 5, 4); } k.light(0, 0.9, 0, 0xffc46b, 0.9, 2); }
};
const shower: Model = k => {
  const { m, lv } = k;
  const s = 0.86;
  k.box(s, 0.08, s, m.std(0xf3f3f1, 0.25, 0.05), 0, 0, 0);
  k.box(s - 0.12, 0.005, s - 0.12, m.std(0xdfe9ee, 0.3, 0.05), 0, 0.08, 0);
  k.box(s, 2.1, 0.02, m.std(0xe9eff1, 0.3, 0.05), 0, 0.08, -s / 2 + 0.01);
  for (const sx of [-1, 1]) k.box(0.02, 2.0, s, m.glass(0xdff3ff, 0.25), sx * (s / 2 - 0.01), 0.08, 0);
  k.box(s, 2.0, 0.02, m.glass(0xdff3ff, 0.22), 0, 0.08, s / 2 - 0.01);
  const fit = lv >= 3 ? m.gold() : m.chrome();
  for (const sx of [-1, 1]) k.box(0.025, 2.0, 0.025, fit, sx * (s / 2 - 0.012), 0.08, s / 2 - 0.012);
  k.box(0.025, 0.8, 0.025, fit, 0.2, 1.2, -s / 2 + 0.03);
  if (lv >= 2) { k.limb([0, 2.05, -s / 2 + 0.02], [0, 2.05, -0.05], 0.014, fit); k.cyl(0.16, 0.16, 0.015, fit, 0, 2.03, 0, 20); }
  else { k.limb([0.2, 2.0, -s / 2 + 0.04], [0.2, 1.92, -s / 2 + 0.16], 0.015, fit); k.cyl(0.05, 0.035, 0.05, fit, 0.2, 1.88, -s / 2 + 0.18, 12); }
  k.cyl(0.03, 0.03, 0.04, fit, 0.2, 1.2, -s / 2 + 0.03, 10).rotation.x = Math.PI / 2;
  k.box(0.2, 0.02, 0.1, fit, -0.22, 1.2, -s / 2 + 0.07);
  for (let i = 0; i < 2; i++) k.cyl(0.025, 0.025, 0.14, m.std([0x4f80ec, 0xe0574a][i], 0.3, 0.1), -0.26 + i * 0.08, 1.22, -s / 2 + 0.07, 8);
  steam(k, 0, 1.0, 0, 0.5, 0.35, 12);
  if (lv >= 3) { k.box(0.02, 1.9, 0.02, m.glow(0x9fe0ff, 1.8), -s / 2 + 0.03, 0.12, -s / 2 + 0.03); k.light(0, 1.6, 0, 0x9fe0ff, 1.2, 2); }
};
const bathSink: Model = k => {
  const { m, lv } = k;
  const fit = lv >= 3 ? m.gold() : m.chrome();
  if (lv >= 2) { k.box(0.8, 0.42, 0.44, k.body(m.walnut()), 0, 0.42, 0.22); k.box(0.78, 0.005, 0.005, m.black(), 0, 0.63, 0.442); }
  k.box(0.82, 0.06, 0.48, m.std(0xf8f8f6, 0.2, 0.05), 0, 0.84, 0.24);
  k.lathe([[0, 0], [0.18, 0.0], [0.2, 0.1], [0.19, 0.1], [0.17, 0.02], [0, 0.02]], m.std(0xf8f8f6, 0.15, 0.05), 0, 0.9, 0.26, 24);
  k.cyl(0.015, 0.015, 0.18, fit, 0, 0.9, 0.06, 8); k.limb([0, 1.08, 0.06], [0, 1.08, 0.17], 0.012, fit);
  // the mirror
  if (lv >= 3) { k.cyl(0.36, 0.36, 0.02, m.std(0xdfe8ee, 0.05, 0.95), 0, 1.6, 0.012, 40).rotation.x = Math.PI / 2; k.tor(0.37, 0.018, m.glow(0xfff0c8, 2), 0, 1.6, 0.022, false, 6, 40); k.light(0, 1.6, 0.5, 0xfff0c8, 1.2, 2); }
  else { k.box(0.66, 0.82, 0.03, lv === 2 ? m.walnut() : m.std(0xe9eff1, 0.3, 0.1), 0, 1.2, 0.015); k.box(0.6, 0.76, 0.01, m.std(0xdfe8ee, 0.05, 0.95), 0, 1.23, 0.035); }
  k.cyl(0.03, 0.03, 0.12, m.std(0x7fa38a, 0.3, 0.1), 0.3, 0.9, 0.15, 8); k.cyl(0.035, 0.03, 0.06, m.white(), -0.3, 0.9, 0.15, 10);
};
const towelRack: Model = k => {
  const { m, lv } = k;
  const rail = lv >= 3 ? m.gold() : lv === 2 ? m.std(0x2b2d31, 0.4, 0.4) : m.chrome();
  for (const s of [-1, 1]) k.cyl(0.018, 0.018, 1.0, rail, s * 0.22, 0.6, 0.06, 8);
  for (let i = 0; i < 6; i++) k.rod(0.012, 0.44, rail, 0, 0.66 + i * 0.17, 0.06, 'x');
  const cols = [k.col ?? '#f3f1ec', k.col ? '#f3f1ec' : '#9fd0f0'];
  k.box(0.4, 0.42, 0.04, m.fabric(cols[0]), 0, 0.98, 0.08); k.box(0.4, 0.3, 0.04, m.fabric(cols[0]), 0, 1.1, 0.04);
  if (lv >= 2) { k.box(0.34, 0.3, 0.035, m.fabric(cols[1]), 0, 0.68, 0.08); k.box(0.34, 0.2, 0.035, m.fabric(cols[1]), 0, 0.78, 0.04); }
  if (lv >= 3) { k.box(0.24, 0.06, 0.12, m.white(), 0, 1.68, 0.08); k.box(0.24, 0.06, 0.12, m.std(0x9fd0f0, 0.9, 0), 0, 1.74, 0.08); }
};
const saunaCorner: Model = k => {
  const { m, lv } = k;
  const sw = k.w - 0.1, sd = k.d - 0.1, h = 2.2;
  const plank = m.std(lv >= 2 ? 0xc08a52 : 0xd9a86c, 0.7, 0.02);
  k.box(sw, 0.04, sd, plank, 0, 0, 0);
  k.box(sw, h, 0.05, plank, 0, 0, -sd / 2 + 0.025); k.box(0.05, h, sd, plank, -sw / 2 + 0.025, 0, 0);
  k.box(0.05, h, sd * 0.45, plank, sw / 2 - 0.025, 0, -sd * 0.275);
  k.box(sw * 0.45, h, 0.05, plank, -sw * 0.275, 0, sd / 2 - 0.025);
  for (const s of [-1, 1]) { k.box(sw, 0.06, 0.06, plank, 0, h, s * (sd / 2 - 0.03)); k.box(0.06, 0.06, sd, plank, s * (sw / 2 - 0.03), h, 0); }   // an open roof frame: the room's camera looks in
  for (let i = 0; i < 9; i++) k.box(sw - 0.1, 0.004, 0.004, m.std(0x6b4428, 0.8, 0), 0, 0.2 + i * 0.22, -sd / 2 + 0.055);
  // the glass door in the open corner
  const door = k.group(sw / 2, 0, sd / 2); door.rotation.y = -Math.PI / 4;
  k.box(sw * 0.62, h - 0.1, 0.03, m.glass(0xffe2b8, 0.35), 0, 0.04, 0, door); k.box(0.03, 0.4, 0.04, m.walnut(), sw * 0.25, 0.9, 0.03, door);
  // benches, the stove with stones, a bucket
  k.box(sw - 0.2, 0.05, 0.5, plank, 0, 0.45, -sd / 2 + 0.3); k.box(sw - 0.2, 0.05, 0.45, plank, 0, 0.9, -sd / 2 + 0.25);
  k.box(0.5, 0.05, sd - 0.7, plank, -sw / 2 + 0.3, 0.45, 0.15);
  k.box(0.36, 0.5, 0.36, m.std(0x2b2d31, 0.5, 0.5), sw / 2 - 0.35, 0.04, -0.05);
  for (let i = 0; i < 8; i++) k.sph(0.06, m.std(0x6a6f76, 0.8, 0), sw / 2 - 0.35 + Math.cos(i * 2.1) * 0.1, 0.6, -0.05 + Math.sin(i * 2.1) * 0.1, 7, 5);
  k.box(0.3, 0.02, 0.3, m.glow(0xff6a2a, 1.4), sw / 2 - 0.35, 0.55, -0.05);
  k.cyl(0.1, 0.09, 0.16, m.std(0x8a5a33, 0.7, 0), -sw / 2 + 0.35, 0.5, 0.4, 12);
  steam(k, sw / 2 - 0.35, 0.7, -0.05, 0.3, 0.35, 10);
  k.light(0, 1.6, 0, 0xffb46b, 1.4 + lv * 0.3, 2.5);
  if (lv >= 2) k.box(sw - 0.2, 0.012, 0.012, m.glow(0xffb46b, 1.8), 0, 0.43, -sd / 2 + 0.55);
  if (lv >= 3) { k.box(sw - 0.2, 0.012, 0.012, m.glow(0xffb46b, 1.8), 0, 0.88, -sd / 2 + 0.47); k.box(0.24, 0.3, 0.02, m.gold(), -sw / 4, 1.5, -sd / 2 + 0.06); }
};
const jacuzzi: Model = k => {
  const { m, lv } = k;
  const s = Math.min(k.w, k.d) - 0.16;
  const shell = lv >= 2 ? m.std(0x2b2d31, 0.35, 0.3) : m.walnut();
  k.rbox(s, 0.7, s, 0.08, shell, 0, 0, 0);
  // the round pool on top: a white lip, the glowing water a little below it, jets round the edge
  k.tor(s * 0.42, 0.035, m.std(0xeaf6fb, 0.15, 0.05), 0, 0.705, 0, true, 8, 40);
  const water = liveGlow(k, 'h-jacuzzi', 0x3fa9ff, 0.7);
  k.cyl(s * 0.41, s * 0.41, 0.012, water, 0, 0.69, 0, 32);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.sph(0.03, m.chrome(), Math.cos(a) * s * 0.36, 0.705, Math.sin(a) * s * 0.36, 8, 6); }
  k.box(0.6, 0.18, 0.3, shell, 0, 0, s / 2 + 0.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rbox(0.3, 0.08, 0.14, 0.03, m.fabric(0xf3f1ec), sx * s * 0.33, 0.72, sz * s * 0.33).rotation.y = Math.atan2(sz, sx) + Math.PI / 2;
  steam(k, 0, 0.65, 0, s * 0.6, 0.35, 12);
  k.ticks.push(t => { water.emissiveIntensity = 0.55 + 0.25 * Math.sin(t * 3.1) + 0.1 * Math.sin(t * 7.3); });
  k.light(0, 0.8, 0, 0x3fa9ff, 1.4 + lv * 0.4, 3); k.pool(0, 0, s * 0.8, 0x3fa9ff, 0.6);
  if (lv >= 3) { k.box(s + 0.02, 0.02, 0.02, m.gold(), 0, 0.7, s / 2); k.box(s + 0.02, 0.02, 0.02, m.gold(), 0, 0.7, -s / 2); k.box(s + 0.04, 0.015, 0.015, k.edge(), 0, 0.03, s / 2 + 0.01); for (let i = 0; i < 2; i++) k.cyl(0.03, 0.025, 0.2, m.std(0x2f6b4a, 0.2, 0.1), s / 2 - 0.15 - i * 0.1, 0.7, -s / 2 + 0.12, 10); }
};

// ---------------------------------------------------------------- study
const desk: Model = k => {
  const { m, lv, env } = k;
  const dw = k.w - 0.3, z = -k.d / 2 + 0.36;
  const top = k.body(lv >= 3 ? m.walnut() : lv === 2 ? m.oak() : m.std(0xf3f0ea, 0.45, 0.02));
  k.box(dw, 0.05, 0.66, top, 0, 0.72, z);
  if (lv >= 3) { k.box(0.5, 0.72, 0.6, top, -dw / 2 + 0.25, 0, z); k.box(0.5, 0.72, 0.6, top, dw / 2 - 0.25, 0, z); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(0.1, 0.02, 0.02, m.gold(), s * (dw / 2 - 0.25), 0.15 + i * 0.22, z + 0.31); k.box(dw - 1.0, 0.6, 0.02, top, 0, 0.12, z - 0.29); k.box(0.6, 0.004, 0.42, m.leather(0x2f4b3a), 0, 0.772, z + 0.04); }
  else legs(k, dw, 0.62, 0.72, 0.025, lv === 2 ? m.walnut() : m.black(), 0.05);
  const mons = lv >= 2 ? [-0.32, 0.32] : [0.1];
  for (const x of mons) { k.box(0.1, 0.02, 0.1, m.darkMetal(), x, 0.77, z - 0.18); k.box(0.025, 0.2, 0.025, m.darkMetal(), x, 0.77, z - 0.2); const g = k.group(x, 0.96, z - 0.16); if (lv >= 2) g.rotation.y = -Math.sign(x) * 0.2; k.box(0.54, 0.32, 0.025, m.std(0x101114, 0.3, 0.2), 0, 0, 0, g); k.plane(0.5, 0.28, env.tv, 0, 0.16, 0.014, g); }
  k.box(0.4, 0.02, 0.14, m.std(0xdfe2e6, 0.4, 0.1), 0, 0.775, z + 0.14);
  if (lv === 1) k.box(0.3, 0.012, 0.2, m.white(), -dw / 2 + 0.3, 0.775, z + 0.05);
  // the lamp: a banker's lamp from L2
  if (lv >= 2) { k.cyl(0.06, 0.07, 0.03, m.brass(), -dw / 2 + 0.22, 0.775, z - 0.15, 12); k.cyl(0.01, 0.01, 0.3, m.brass(), -dw / 2 + 0.22, 0.8, z - 0.15, 6); k.rod(0.055, 0.3, m.std(0x1f6b4a, 0.15, 0.2), -dw / 2 + 0.22, 1.12, z - 0.08, 'x', 14); k.box(0.24, 0.01, 0.07, m.glow(0xffe0a8, 2), -dw / 2 + 0.22, 1.06, z - 0.08); k.light(-dw / 2 + 0.22, 0.95, z, 0xffd9a0, 1.2, 2); }
  else { k.limb([dw / 2 - 0.2, 0.775, z - 0.2], [dw / 2 - 0.25, 1.15, z - 0.1], 0.012, m.black()); k.cyl(0.04, 0.08, 0.1, m.black(), dw / 2 - 0.25, 1.08, z - 0.05, 12); k.light(dw / 2 - 0.25, 1.0, z, 0xfff0d0, 1, 2); }
};
const officeChair: Model = k => {
  const { m, lv } = k;
  const seat = lv >= 3 ? lea(k, 0x3b2a1e) : fab(k, lv === 2 ? 0x2b2d31 : 0x4a5668);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; k.limb([0, 0.08, 0], [Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3], 0.02, m.darkMetal()); k.sph(0.03, m.black(), Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, 6, 5); }
  k.cyl(0.03, 0.03, 0.35, lv >= 3 ? m.gold() : m.chrome(), 0, 0.08, 0, 8);
  k.rbox(0.52, 0.1, 0.5, 0.04, seat, 0, 0.44, 0.02);
  const back = k.rbox(0.48, lv >= 3 ? 0.78 : 0.6, 0.08, 0.04, seat, 0, 0.56, -0.24); back.rotation.x = 0.1;
  for (const s of [-1, 1]) { k.box(0.04, 0.2, 0.04, m.darkMetal(), s * 0.27, 0.48, 0); k.box(0.06, 0.03, 0.26, seat, s * 0.27, 0.68, 0.02); }
  if (lv >= 3) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.sph(0.01, m.gold(), -0.12 + i * 0.12, 0.85 + j * 0.2, -0.19, 4, 3);
};
const medalWall: Model = k => {
  const { m, lv, env } = k;
  const bw = k.w - 0.2, y = 1.45, bh = 0.9;
  k.box(bw, bh, 0.03, k.body(lv >= 2 ? m.walnut() : m.std(0x2b2d31, 0.6, 0.1)), 0, y - bh / 2, 0.015);
  k.rod(0.012, bw - 0.1, lv >= 3 ? m.gold() : m.brass(), 0, y + bh / 2 - 0.12, 0.06, 'x');
  const n = Math.round((bw - 0.2) / 0.16);
  const ribbon = [env.c1, '#f3f1ec', '#2b6cb0', '#e0574a'];
  const med = [m.gold(), m.std(0xc9ced4, 0.3, 0.85), m.std(0xb87333, 0.35, 0.8)];
  for (let i = 0; i < n; i++) {
    const x = -bw / 2 + 0.16 + i * ((bw - 0.32) / Math.max(1, n - 1));
    const len = 0.22 + (i % 3) * 0.06;
    k.box(0.035, len, 0.005, m.fabric(ribbon[i % 4]), x, y + bh / 2 - 0.12 - len, 0.07);
    k.cyl(0.04, 0.04, 0.01, med[i % 3], x, y + bh / 2 - 0.12 - len - 0.04, 0.072, 16).rotation.x = Math.PI / 2;
  }
  if (lv >= 2) { k.box(0.5, 0.36, 0.02, m.std(0x16181c, 0.4, 0.1), 0, y - bh / 2 + 0.05, 0.04); k.plane(0.3, 0.3, m.pic('crest', env.crest, 0.6, 0, true), 0, y - bh / 2 + 0.23, 0.052); }
  if (lv >= 3) { k.box(bw + 0.06, 0.02, 0.06, m.gold(), 0, y + bh / 2, 0.03); k.box(bw - 0.1, 0.012, 0.012, m.glow(0xfff0c8, 2), 0, y + bh / 2 - 0.03, 0.06); k.light(0, y, 0.5, 0xfff0c8, 1.2, 2); }
};
const globe: Model = k => {
  const { m, lv } = k;
  const base = lv >= 2 ? m.walnut() : m.oak();
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.limb([Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], [Math.cos(a) * 0.1, lv >= 2 ? 0.62 : 0.5, Math.sin(a) * 0.1], 0.02, base); }
  const cy = lv >= 2 ? 0.95 : 0.8;
  if (lv >= 2) { k.cyl(0.3, 0.3, 0.04, base, 0, 0.6, 0, 20); k.lathe([[0, 0], [0.28, 0.02], [0.3, 0.2], [0, 0.2]], m.walnut(), 0, 0.42, 0, 18); for (let i = 0; i < 3; i++) k.cyl(0.03, 0.035, 0.24, m.glass([0x7a3a1a, 0x2f6b4a, 0xc9a25a][i], 0.7), -0.1 + i * 0.1, 0.44, 0.02, 8); }
  const g = k.keep(k.group(0, cy, 0));
  const sea = m.std(0x3f7fb8, 0.5, 0.05), land = m.std(0xd9c58a, 0.7, 0);
  k.sph(0.26, sea, 0, 0, 0, 20, 14, g);
  for (let i = 0; i < 7; i++) { const a = i * 0.9, b = Math.sin(i * 1.7) * 0.8; const p = k.sph(0.08 + (i % 3) * 0.03, land, Math.cos(a) * Math.cos(b) * 0.24, Math.sin(b) * 0.24, Math.sin(a) * Math.cos(b) * 0.24, 8, 6, g); p.scale.multiplyScalar(0.6); p.scale.z *= 0.4; p.lookAt(0, 0, 0); }
  g.rotation.z = 0.4;
  k.tor(0.29, 0.012, lv >= 3 ? m.gold() : m.brass(), 0, cy, 0, false, 6, 32).rotation.y = Math.PI / 2;
  k.ticks.push((_t, dt) => { g.rotation.y += dt * 0.35; });
};
const trophyCabinet: Model = k => {
  const { m, lv } = k;
  const cw = k.w - 0.2, ch = 1.9, cd = 0.45, z = -k.d / 2 + cd / 2 + 0.05;
  const body = lv >= 2 ? m.walnut() : m.std(0x2b2d31, 0.5, 0.1);
  k.box(cw, 0.5, cd, body, 0, 0, z); k.box(cw, 0.06, cd, body, 0, ch, z);
  for (const s of [-1, 1]) k.box(0.05, ch - 0.5, cd, body, s * (cw / 2 - 0.025), 0.5, z);
  k.box(cw - 0.1, ch - 0.5, 0.02, body, 0, 0.5, z - cd / 2 + 0.01);
  k.box(cw - 0.1, ch - 0.5, 0.01, m.glass(0xeaf6ff, 0.18), 0, 0.5, z + cd / 2 - 0.01);
  for (let i = 1; i < 3; i++) k.box(cw - 0.1, 0.012, cd - 0.06, m.glass(0xffffff, 0.35), 0, 0.5 + i * 0.45, z);
  const cup = (x: number, y: number, s: number, mat: THREE.Material) => {
    k.box(0.14 * s, 0.06 * s, 0.14 * s, m.std(0x16181c, 0.5, 0.1), x, y, z);
    k.cyl(0.015 * s, 0.03 * s, 0.1 * s, mat, x, y + 0.06 * s, z, 10);
    k.lathe([[0, 0], [0.04, 0.0], [0.09, 0.08], [0.1, 0.18], [0.0, 0.18]], mat, x, y + 0.16 * s, z, 16, s);
    for (const sd of [-1, 1]) k.tor(0.035 * s, 0.008 * s, mat, x + sd * 0.1 * s, y + 0.26 * s, z, false, 5, 12);
  };
  const g = m.gold(), sv = m.std(0xc9ced4, 0.25, 0.9), br = m.std(0xb87333, 0.3, 0.85);
  cup(-cw / 4, 0.51, 1.2, g); cup(cw / 4, 0.51, 1.0, sv);
  cup(-cw / 3, 0.96, 0.9, br); cup(0, 0.96, 1.1, g); cup(cw / 3, 0.96, 0.9, sv);
  if (lv >= 2) { cup(-cw / 5, 1.41, 0.9, g); cup(cw / 5, 1.41, 0.9, g); k.plane(0.26, 0.3, m.pic('crest', k.env.crest, 0.6, 0, true), 0, 0.28, z + cd / 2 + 0.002); }
  if (lv >= 3) { for (let i = 0; i < 3; i++) k.box(cw - 0.14, 0.01, 0.01, m.glow(0xfff0c8, 2.2), 0, 0.88 + i * 0.45, z + cd / 2 - 0.04); for (const s of [-1, 1]) k.box(0.02, ch, 0.02, m.gold(), s * (cw / 2), 0, z + cd / 2); k.light(0, 1.2, z + 0.6, 0xfff0c8, 1.6, 2.5); }
};

// ---------------------------------------------------------------- living-room centre pieces
const fireplace: Model = k => {
  const { m, lv } = k;
  const fw = k.w - 0.2, fh = 1.25;
  const stone = lv >= 2 ? m.std(0xf2f0ec, 0.22, 0.05) : m.std(0x9a8f84, 0.85, 0);
  k.box(fw, fh, 0.42, stone, 0, 0, 0.21);
  k.box(fw + 0.16, 0.08, 0.5, lv >= 2 ? m.std(0xe9e4dc, 0.25, 0.05) : m.walnut(), 0, fh, 0.25);
  if (lv === 1) for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) k.box(fw / 4 - 0.02, 0.005, 0.005, m.std(0x6a625a, 0.9, 0), -fw / 2 + (i + 0.5) * fw / 4 + (r % 2) * 0.1, 0.2 * r + 0.05, 0.422);
  // the firebox: dark, logs, flames, glowing embers
  k.box(fw * 0.56, 0.72, 0.02, m.std(0x141110, 0.9, 0), 0, 0.14, 0.12);
  for (const s of [-1, 1]) k.box(0.04, 0.72, 0.3, m.std(0x1f1a17, 0.9, 0), s * fw * 0.28, 0.14, 0.27);
  k.box(fw * 0.56, 0.04, 0.3, m.std(0x1f1a17, 0.9, 0), 0, 0.86, 0.27);
  k.box(fw * 0.56, 0.02, 0.3, m.std(0x1f1a17, 0.9, 0), 0, 0.14, 0.27);
  for (const [x, ry] of [[-0.12, 0.3], [0.1, -0.25], [0, 0.05]] as const) { const lg = k.rod(0.045, 0.5, m.std(0x5b3a22, 0.9, 0), x, 0.22 + (x === 0 ? 0.07 : 0), 0.28, 'x'); lg.rotation.y = ry; }
  k.box(fw * 0.45, 0.02, 0.2, m.glow(0xff5a1f, 1.6), 0, 0.16, 0.28);
  flames(k, 0, 0.22, 0.28, fw * 0.32, lv >= 2 ? 5 : 3);
  k.light(0, 0.6, 0.8, 0xff8a3c, 2.2 + lv * 0.6, 4); k.pool(0, 0.9, 1.0, 0xff8a3c, 1);
  // the mantle: candles, a clock, a frame
  for (let i = 0; i < 3; i++) { k.cyl(0.025, 0.025, 0.1 + i * 0.04, m.white(), -fw / 2 + 0.2 + i * 0.08, fh + 0.08, 0.25, 8); k.sph(0.012, m.glow(0xffc46b, 2.2), -fw / 2 + 0.2 + i * 0.08, fh + 0.2 + i * 0.04, 0.25, 5, 4); }
  k.box(0.2, 0.16, 0.06, m.walnut(), fw / 2 - 0.3, fh + 0.08, 0.25); k.cyl(0.05, 0.05, 0.01, m.white(), fw / 2 - 0.3, fh + 0.16, 0.282, 14).rotation.x = Math.PI / 2;
  if (lv >= 2) { k.box(0.06, 0.3, 0.3, m.black(), fw / 2 + 0.12, 0, 0.5); for (let i = 0; i < 3; i++) k.cyl(0.008, 0.008, 0.5, m.black(), fw / 2 + 0.1 + i * 0.02, 0.05, 0.5, 4); }
  if (lv >= 3) {   // a gold mirror over the mantle
    k.box(fw * 0.7 + 0.12, 0.92, 0.04, m.gold(), 0, fh + 0.38, 0.03);
    k.box(fw * 0.7, 0.8, 0.01, m.std(0xdfe8ee, 0.05, 0.95), 0, fh + 0.44, 0.055);
    for (const s of [-1, 1]) k.box(0.06, fh, 0.06, m.gold(), s * (fw / 2 - 0.03), 0, 0.42);
  }
};
const piano: Model = k => {
  const { m, lv } = k;
  const lac = k.body(lv >= 3 ? m.std(0xf8f8f6, 0.12, 0.1) : m.std(0x0d0e10, 0.1, 0.15));
  // the curved case as an extruded outline: the straight bass side at x = -0.6, the keyboard side towards +z
  const sh = new THREE.Shape();
  sh.moveTo(-0.7, 0.6); sh.lineTo(0.7, 0.6); sh.lineTo(0.7, 0.1);
  sh.bezierCurveTo(0.7, -0.5, 0.2, -0.3, 0.05, -0.8); sh.bezierCurveTo(-0.1, -1.05, -0.7, -0.9, -0.7, -0.6); sh.lineTo(-0.7, 0.6);
  const outline = (depth: number) => { const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 10 }); g.rotateX(Math.PI / 2); g.scale(0.85, 1, 0.85); return g; };
  const body = new THREE.Mesh(outline(0.3).translate(0, 1.0, -0.06), lac); k.root.add(body);
  // the lid, propped open on its stick, hinged along the straight side
  const hinge = k.group(-0.6, 1.0, 0); hinge.rotation.z = lv >= 2 ? 0.6 : 0.35;
  const lid = new THREE.Mesh(outline(0.02).translate(0.6, 0.02, -0.06), lac); hinge.add(lid);
  k.limb([0.25, 1.0, -0.25], [0.25, 1.0 + 0.85 * Math.sin(lv >= 2 ? 0.6 : 0.35), -0.25], 0.008, m.black());
  // the keyboard
  k.box(1.2, 0.1, 0.26, lac, 0, 0.72, 0.58);
  k.box(1.12, 0.02, 0.15, m.white(), 0, 0.82, 0.62);
  for (let i = 0; i < 31; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) k.box(0.02, 0.025, 0.085, m.black(), -0.55 + i * 0.036, 0.84, 0.59);
  k.box(1.2, 0.18, 0.04, lac, 0, 0.84, 0.47);
  if (lv >= 2) k.box(0.42, 0.28, 0.01, m.white(), 0.05, 0.95, 0.46).rotation.x = -0.25;
  for (const [x, z] of [[-0.52, 0.5], [0.52, 0.5], [-0.25, -0.6]] as const) k.cyl(0.05, 0.04, 0.7, lac, x, 0, z, 10);
  k.box(0.04, 0.2, 0.04, lv >= 2 ? m.gold() : m.brass(), 0, 0.08, 0.35);
  // the bench
  const bench = k.group(0, 0, 0.86);
  k.rbox(0.7, 0.07, 0.3, 0.02, lac, 0, 0.46, 0, bench);
  if (lv >= 2) k.rbox(0.66, 0.04, 0.27, 0.015, m.leather(0x16181c), 0, 0.53, 0, bench);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(0.02, 0.018, 0.46, lac, sx * 0.31, 0, sz * 0.11, 8, bench);
  if (lv >= 3) { k.box(1.22, 0.012, 0.012, m.gold(), 0, 0.82, 0.71); k.cyl(0.05, 0.04, 0.2, m.std(0xc9a25a, 0.3, 0.6), 0.4, 1.0, -0.1, 10); k.sph(0.012, m.glow(0xffc46b, 2.2), 0.4, 1.22, -0.1, 5, 4); k.light(0.4, 1.3, -0.1, 0xffc46b, 1, 2); }
};
const floorLamp: Model = k => {
  const { m, lv } = k;
  const pole = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.brass() : m.black());
  if (lv >= 2) {   // an arc lamp: a marble or stone block, a long bow and a dome hanging out in front
    k.box(0.3, 0.1, 0.3, lv >= 3 ? m.std(0xf2f0ec, 0.2, 0.05) : m.std(0x2b2d31, 0.4, 0.2), 0, 0, -0.3);
    let py = 0.1, pz = -0.3;
    for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2, ny = 0.1 + Math.sin(a) * 1.85, nz = -0.3 + (1 - Math.cos(a)) * 0.72; k.limb([0, py, pz], [0, ny, nz], 0.016, pole); py = ny; pz = nz; }
    k.limb([0, py, pz], [0, py - 0.12, pz], 0.01, pole);
    k.lathe([[0.04, 0], [0.2, -0.16], [0.21, -0.17], [0.05, 0.01]], pole, 0, py - 0.1, pz, 18);
    k.cyl(0.18, 0.18, 0.01, m.glow(0xffe0a8, 2.2), 0, py - 0.27, pz, 16);
    k.light(0, py - 0.4, pz, 0xffd9a0, 2 + lv * 0.5, 3.5); k.pool(0, pz, 0.9, 0xffd9a0, 0.9);
  } else {   // a tripod with a drum shade
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.limb([Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], [0, 1.1, 0], 0.014, m.walnut()); }
    k.cyl(0.012, 0.012, 0.45, pole, 0, 1.1, 0, 6);
    k.cyl(0.22, 0.22, 0.32, m.std(0xf4ead8, 0.9, 0, { side: THREE.DoubleSide }), 0, 1.4, 0, 20);
    k.cyl(0.2, 0.2, 0.01, m.glow(0xffe0a8, 2), 0, 1.41, 0, 16);
    k.light(0, 1.5, 0, 0xffd9a0, 1.8, 3.2); k.pool(0, 0, 0.8, 0xffd9a0, 0.8);
  }
};

// ---------------------------------------------------------------- decor
const plantSmall: Model = k => {
  const { m, lv } = k;
  const s = [0.8, 1.0, 1.2][lv - 1];
  const pot = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.std(0x2b2d31, 0.3, 0.1) : m.std(0xb5643c, 0.8, 0));
  k.lathe([[0, 0], [0.14, 0], [0.17, 0.3], [0, 0.3]], pot, 0, 0, 0, 16, s);
  k.cyl(0.16 * s, 0.16 * s, 0.02, m.std(0x3a2a1e, 1, 0), 0, 0.29 * s, 0, 12);
  const leaf = m.std(0x4a9a52, 0.7, 0, { side: THREE.DoubleSide }), leaf2 = m.std(0x2f7a3a, 0.7, 0, { side: THREE.DoubleSide });
  for (let i = 0; i < 11; i++) { const a = i * 2.4, h = 0.35 + (i % 4) * 0.08; const lf = k.sph(1, i % 2 ? leaf : leaf2, Math.cos(a) * 0.1 * s, (0.3 + h) * s, Math.sin(a) * 0.1 * s, 8, 6); lf.scale.set(0.09 * s, 0.02 * s, 0.17 * s); lf.rotation.set(-0.9, -a + Math.PI / 2, 0, 'YXZ'); }
  if (lv >= 2) for (let i = 0; i < 4; i++) k.sph(0.025 * s, m.std(lv >= 3 ? 0xffffff : 0xe0574a, 0.6, 0), Math.cos(i * 1.6) * 0.12 * s, 0.78 * s, Math.sin(i * 1.6) * 0.12 * s, 6, 5);
};
const palm: Model = k => {
  const { m, lv } = k;
  const s = [0.9, 1.05, 1.2][lv - 1];
  const pot = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.std(0xf3f1ec, 0.3, 0.05) : m.std(0x9a8f84, 0.85, 0));
  k.box(0.42 * s, 0.42 * s, 0.42 * s, pot, 0, 0, 0);
  k.box(0.38 * s, 0.02, 0.38 * s, m.std(0x3a2a1e, 1, 0), 0, 0.41 * s, 0);
  k.limb([0, 0.4 * s, 0], [0.05, 1.3 * s, 0.02], 0.04 * s, m.std(0x7a5a3a, 0.9, 0), k.root, 0.03 * s);
  const fr = m.std(0x3f8f4a, 0.7, 0, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, g = k.group(0.05, 1.3 * s, 0.02); g.rotation.set(0, a, 0);
    const f = k.box(0.08 * s, 0.01, 0.75 * s, fr, 0, 0, 0.35 * s, g); f.rotation.x = 0.5 + (i % 2) * 0.25;
  }
};
const aquarium: Model = k => {
  const { m, lv } = k;
  const tw = k.w - 0.3, td = 0.5, ty = 0.75, th = 0.6;
  k.box(tw, ty, td, k.body(lv >= 2 ? m.walnut() : m.std(0x2b2d31, 0.4, 0.1)), 0, 0, 0);
  k.box(tw, th, td, m.std(0x8fd4ff, 0.05, 0.1, { emissive: 0x2a8fd0, ei: 0.45, transparent: true, opacity: 0.45 }), 0, ty, 0);
  k.box(tw - 0.04, 0.06, td - 0.04, m.std(0xe8d5a8, 0.9, 0), 0, ty, 0);
  k.plane(tw - 0.02, th - 0.02, m.std(0x1f6fa8, 0.8, 0), 0, ty + th / 2, -td / 2 + 0.01);
  for (let i = 0; i < 6; i++) { const x = -tw / 2 + 0.15 + i * (tw - 0.3) / 5; for (let j = 0; j < 3; j++) { const b = k.box(0.03, 0.16 + j * 0.06 + (i % 2) * 0.1, 0.01, m.std(0x3f8f4a, 0.7, 0), x + j * 0.03, ty + 0.06, -td / 4 + (j - 1) * 0.06); b.rotation.z = (j - 1) * 0.2; } }
  k.sph(0.08, m.std(0x8a7f74, 0.9, 0), tw / 4, ty + 0.08, 0, 8, 6);
  k.box(tw + 0.02, 0.06, td + 0.02, m.black(), 0, ty + th, 0);
  k.box(tw - 0.1, 0.01, 0.1, m.glow(0xbfe8ff, 2), 0, ty + th - 0.01, 0);
  const fish = k.keep(k.group(0, ty + th * 0.5, 0));
  const fcols = [0xff8a3c, 0xffd166, 0x4cc9f0, 0xe0574a, 0xffffff];
  const list: THREE.Object3D[] = [];
  for (let i = 0; i < (lv >= 2 ? 6 : 4); i++) {
    const f = k.group(0, 0, 0, fish);
    const b = k.sph(1, m.std(fcols[i % 5], 0.4, 0.1), 0, 0, 0, 8, 6, f); b.scale.set(0.045, 0.025, 0.012);
    k.box(0.02, 0.03, 0.004, m.std(fcols[i % 5], 0.4, 0.1), -0.05, -0.015, 0, f);
    list.push(f);
  }
  const ax = tw / 2 - 0.12;
  k.ticks.push(t => {
    for (let i = 0; i < list.length; i++) {
      const sp = 0.25 + i * 0.07, ph = i * 1.9, x = Math.sin(t * sp + ph) * ax;
      list[i].position.set(x, Math.sin(t * 0.7 + i) * 0.15, Math.cos(t * 0.5 + ph) * 0.12);
      list[i].rotation.y = Math.cos(t * sp + ph) >= 0 ? 0 : Math.PI;
    }
  });
  steam(k, tw / 3, ty + 0.1, 0.05, 0.03, 0.18, 5);   // bubbles
  k.light(0, ty + th, 0.4, 0x4cc9f0, 1.2 + lv * 0.4, 2.5);
  if (lv >= 3) { k.box(tw + 0.04, 0.015, 0.015, m.gold(), 0, ty, td / 2 + 0.01); k.box(tw + 0.04, 0.015, 0.015, m.gold(), 0, ty + th + 0.06, td / 2 + 0.01); }
};
const xmasTree: Model = k => {
  const { m, lv } = k;
  const s = [0.85, 1.0, 1.15][lv - 1];
  k.cyl(0.18, 0.2, 0.25, m.std(0x9c2f3f, 0.6, 0.1), 0, 0, 0, 14);
  k.cyl(0.05, 0.05, 0.3, m.std(0x5b3a22, 0.9, 0), 0, 0.25, 0, 8);
  const green = m.std(0x2f6b3a, 0.8, 0);
  for (let i = 0; i < 4; i++) k.cyl(0.02, (0.55 - i * 0.12) * s, (0.55 - i * 0.05) * s, green, 0, (0.4 + i * 0.38) * s, 0, 14);
  const lights = liveGlow(k, 'h-xmas', 0xffd166, 2);
  const balls = [m.std(0xe0574a, 0.2, 0.4), m.gold(), m.std(0x4f80ec, 0.2, 0.4)];
  for (let i = 0; i < 22; i++) {
    const h = 0.45 + (i / 22) * 1.4, r = (0.5 - (h - 0.45) / 1.4 * 0.42) * s, a = i * 2.3;
    k.sph(i % 2 ? 0.035 : 0.02, i % 2 ? balls[i % 3] : lights, Math.cos(a) * r, h * s, Math.sin(a) * r, 8, 6);
  }
  k.sph(0.07 * s, m.glow(0xffd166, 2.4), 0, (0.4 + 4 * 0.38 + 0.1) * s, 0, 8, 6);
  k.ticks.push(t => { lights.emissiveIntensity = 1.2 + 1.0 * (0.5 + 0.5 * Math.sin(t * 3.3)); lights.emissive.setHex(Math.sin(t * 0.7) > 0 ? 0xffd166 : 0xff7a8a); });
  for (const [x, z, c] of [[0.3, 0.2, 0xe0574a], [-0.25, 0.25, 0x4f80ec], [0.05, 0.35, 0xf2c53d]] as const) { k.box(0.18, 0.14, 0.18, m.std(c, 0.6, 0), x, 0, z); k.box(0.19, 0.02, 0.04, m.gold(), x, 0.13, z); }
  k.light(0, 1.0, 0.3, 0xffd166, 1.2 + lv * 0.4, 2.5);
};
const painting: Model = k => {
  const { m, lv, env } = k;
  const kind = 'abstract';
  const tex = m.tex(`paint:${kind}:${env.c1}`, () => paintingCanvas(kind, env.c1));
  const frame = lv >= 2 ? m.gold() : m.walnut();
  framed(k, 0.6, 0.6, 1.6, m.pic(`paint:${kind}:${env.c1}`, tex, 0.8), frame, lv >= 2 ? 0.07 : 0.04);
  if (lv >= 3) { k.box(0.3, 0.03, 0.12, m.brass(), 0, 2.02, 0.08); k.box(0.26, 0.01, 0.01, m.glow(0xfff0c8, 2), 0, 2.01, 0.13); k.light(0, 1.8, 0.4, 0xfff0c8, 0.9, 1.8); }
};
const paintingBig: Model = k => {
  const { m, lv, env } = k;
  const kind = lv >= 3 ? 'rink' : 'landscape';
  const tex = m.tex(`paint:${kind}:${env.c1}`, () => paintingCanvas(kind, env.c1));
  const pw = Math.min(1.5, k.w - 0.3);
  framed(k, pw, pw * 0.66, 1.6, m.pic(`paint:${kind}:${env.c1}`, tex, 0.8), lv >= 2 ? m.gold() : m.std(0x1b1d21, 0.5, 0.1), lv >= 2 ? 0.08 : 0.04);
  if (lv >= 2) { k.box(0.5, 0.03, 0.14, m.brass(), 0, 2.15, 0.09); k.box(0.46, 0.01, 0.01, m.glow(0xfff0c8, 2), 0, 2.14, 0.15); k.light(0, 1.9, 0.5, 0xfff0c8, 1.1, 2); }
};
const curtains: Model = k => {
  const { m, lv, env } = k;
  const cw = k.w - 0.1, top = 2.62;
  // the window they hang at: the town behind glass, a white frame and a sill
  const ww = cw - 0.7, wy0 = 0.95, wh = 1.45;
  k.plane(ww, wh, m.basic(`town:${env.c1}`, m.tex(`town:${env.c1}`, () => townViewCanvas(env.c1))), 0, wy0 + wh / 2, 0.006);
  for (const s of [-1, 1]) k.box(0.06, wh + 0.06, 0.06, m.std(0xf8f6f2, 0.4, 0.05), s * (ww / 2 + 0.02), wy0 - 0.03, 0.03);
  k.box(ww + 0.1, 0.06, 0.06, m.std(0xf8f6f2, 0.4, 0.05), 0, wy0 + wh, 0.03); k.box(ww + 0.2, 0.05, 0.16, m.std(0xf8f6f2, 0.4, 0.05), 0, wy0 - 0.05, 0.08);
  k.box(0.04, wh, 0.03, m.std(0xf8f6f2, 0.4, 0.05), 0, wy0, 0.02); k.box(ww, 0.04, 0.03, m.std(0xf8f6f2, 0.4, 0.05), 0, wy0 + wh * 0.6, 0.02);
  // the rod and the drapes, folded
  const rod = lv >= 3 ? m.gold() : lv === 2 ? m.brass() : m.black();
  k.rod(0.018, cw, rod, 0, top, 0.14, 'x'); for (const s of [-1, 1]) k.sph(0.035, rod, s * cw / 2, top, 0.14, 8, 6);
  const cloth = m.std(k.col ?? (lv >= 3 ? '#7a1f2b' : lv === 2 ? '#2f4b6e' : '#d9cbb4'), 0.95, 0, { side: THREE.DoubleSide });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (cw / 2 - 0.1 - i * 0.075);
    k.cyl(0.045, 0.06, top - 0.06, cloth, x, 0.04, 0.1 + (i % 2) * 0.03, 8);
  }
  if (lv >= 2) k.box(ww + 0.1, wh + 0.4, 0.01, m.std(0xffffff, 0.95, 0, { transparent: true, opacity: 0.35 }), 0, wy0 - 0.1, 0.08);   // a sheer
  if (lv >= 3) for (const s of [-1, 1]) { k.tor(0.09, 0.015, m.gold(), s * (cw / 2 - 0.25), 1.2, 0.14, false, 6, 16); k.sph(0.04, m.gold(), s * (cw / 2 - 0.25), 1.05, 0.16, 8, 6); }
};
const wallClock: Model = k => {
  const { m, lv } = k;
  const y = 2.0, r = 0.26;
  k.cyl(r + 0.03, r + 0.03, 0.05, lv >= 3 ? m.gold() : lv === 2 ? m.walnut() : m.black(), 0, y, 0.025, 32).rotation.x = Math.PI / 2;
  k.cyl(r, r, 0.01, m.std(0xf8f6f2, 0.6, 0), 0, y, 0.052, 32).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.box(i % 3 ? 0.012 : 0.022, i % 3 ? 0.03 : 0.05, 0.005, m.black(), Math.sin(a) * r * 0.82, y + Math.cos(a) * r * 0.82 - 0.02, 0.058).rotation.z = -a; }
  const hands = k.keep(k.group(0, y, 0.062));
  const hourG = k.group(0, 0, 0, hands), minG = k.group(0, 0, 0.004, hands), secG = k.group(0, 0, 0.008, hands);
  k.box(0.018, r * 0.5, 0.004, m.black(), 0, 0, 0, hourG); k.box(0.012, r * 0.75, 0.004, m.black(), 0, 0, 0, minG); k.box(0.005, r * 0.85, 0.004, m.std(0xe0574a, 0.5, 0), 0, -0.04, 0, secG);
  k.sph(0.015, m.black(), 0, 0, 0.012, 6, 5, hands);
  if (lv >= 2) { k.box(0.04, 0.35, 0.02, lv >= 3 ? m.gold() : m.brass(), 0, y - r - 0.42, 0.04); k.cyl(0.07, 0.07, 0.015, lv >= 3 ? m.gold() : m.brass(), 0, y - r - 0.45, 0.05, 16).rotation.x = Math.PI / 2; }
  const offset = -new Date().getTimezoneOffset() * 60;
  k.ticks.push(() => {
    const s = (Date.now() / 1000 + offset) % 43200;
    hourG.rotation.z = -(s / 43200) * Math.PI * 2; minG.rotation.z = -((s % 3600) / 3600) * Math.PI * 2; secG.rotation.z = -Math.floor(s % 60) / 60 * Math.PI * 2;
  });
};
function rugModel(look: 'geo' | 'persian' | 'rings' | 'stripes'): Model {
  return k => {
    const { m, lv } = k;
    const rw = k.w - 0.12, rd = k.d - 0.12;
    const key = `rug:${look}:${lv >= 2 ? 2 : 1}`;
    const tex = m.tex(key, () => rugCanvas(look, lv));
    const tint = look === 'persian' ? '#ffffff' : k.col ?? (look === 'geo' ? '#e9dcc4' : look === 'rings' ? '#9fb8c8' : '#d9cbb4');
    const mat = m.std(tint, 1, 0, { map: tex });
    if (look === 'rings') { const c = k.cyl(rw / 2, rw / 2, 0.016, mat, 0, 0, 0, 40); c.scale.z = rd / rw; }
    else k.box(rw, 0.016, rd, mat, 0, 0, 0);
    if (look === 'persian' || lv >= 2) {   // fringes on the short sides
      const fr = m.std(0xf3eadb, 1, 0);
      if (look !== 'rings') for (const s of [-1, 1]) for (let i = 0; i < Math.round(rd / 0.05); i++) k.box(0.07, 0.006, 0.012, fr, s * (rw / 2 + 0.03), 0, -rd / 2 + 0.03 + i * 0.05);
    }
    if (lv >= 3 && look !== 'rings') { for (const s of [-1, 1]) k.box(rw, 0.018, 0.03, m.gold(), 0, 0, s * (rd / 2 - 0.015)); }
  };
}
const ceilingLamp: Model = k => {
  const { m, lv } = k;
  k.cyl(0.08, 0.08, 0.03, m.white(), 0, -0.03, 0, 12);
  if (lv >= 3) {   // a crystal chandelier
    k.cyl(0.008, 0.008, 0.5, m.gold(), 0, -0.5, 0, 4);
    k.tor(0.42, 0.015, m.gold(), 0, -0.85, 0, true, 6, 32); k.tor(0.25, 0.012, m.gold(), 0, -0.68, 0, true, 6, 24);
    const cr = m.std(0xeaf6ff, 0.05, 0.2, { emissive: 0xfff0c8, ei: 0.5, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.sph(0.03, m.glow(0xfff0c8, 2.2), Math.cos(a) * 0.42, -0.82, Math.sin(a) * 0.42, 6, 5); k.cyl(0.004, 0.02, 0.1, cr, Math.cos(a) * 0.42, -0.98, Math.sin(a) * 0.42, 5); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, rr = 0.15 + (i % 3) * 0.08; k.cyl(0.002, 0.018, 0.12 - (i % 3) * 0.02, cr, Math.cos(a) * rr, -1.1 + (i % 3) * 0.08, Math.sin(a) * rr, 5); }
    k.light(0, -1.0, 0, 0xfff0c8, 3, 5); k.pool(0, 0, 1.5, 0xfff0c8, 1);
  } else if (lv === 2) {   // a six-arm brass fixture
    k.cyl(0.008, 0.008, 0.6, m.brass(), 0, -0.6, 0, 4); k.sph(0.06, m.brass(), 0, -0.65, 0, 10, 8);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.limb([0, -0.65, 0], [Math.cos(a) * 0.35, -0.6, Math.sin(a) * 0.35], 0.01, m.brass()); k.cyl(0.05, 0.07, 0.1, m.std(0xf4ead8, 0.9, 0), Math.cos(a) * 0.35, -0.6, Math.sin(a) * 0.35, 10); k.sph(0.035, m.glow(0xffe8bc, 2.2), Math.cos(a) * 0.35, -0.6, Math.sin(a) * 0.35, 6, 5); }
    k.light(0, -0.8, 0, 0xffd9a0, 2.4, 4.5); k.pool(0, 0, 1.3, 0xffd9a0, 0.9);
  } else {   // a dome pendant
    k.cyl(0.006, 0.006, 0.7, m.black(), 0, -0.7, 0, 4);
    k.lathe([[0.03, 0], [0.3, -0.22], [0.31, -0.24], [0.04, 0.01]], m.std(0x2b2d31, 0.5, 0.3, { side: THREE.DoubleSide }), 0, -0.7, 0, 20);
    k.cyl(0.26, 0.26, 0.01, m.glow(0xffe8bc, 2), 0, -0.93, 0, 18);
    k.light(0, -1.0, 0, 0xffd9a0, 2, 4); k.pool(0, 0, 1.1, 0xffd9a0, 0.8);
  }
};
const pendants: Model = k => {
  const { m, lv } = k;
  const n = lv >= 2 ? 3 : 2, span = k.w - 0.6;
  const shade = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.std(0x2f4b6e, 0.4, 0.3) : m.black());
  if (lv >= 2) k.box(span + 0.2, 0.04, 0.08, shade, 0, -0.04, 0);
  for (let i = 0; i < n; i++) {
    const x = -span / 2 + i * span / (n - 1);
    k.cyl(0.005, 0.005, 0.9, m.black(), x, -0.9, 0, 4);
    if (lv >= 3) { k.sph(0.16, m.glass(0xfff4dc, 0.45), x, -1.05, 0, 14, 10); k.sph(0.05, m.glow(0xffe8bc, 2.4), x, -1.05, 0, 8, 6); }
    else { k.lathe([[0.02, 0], [0.16, -0.24], [0.17, -0.26], [0.03, 0.01]], shade, x, -0.9, 0, 16); k.cyl(0.14, 0.14, 0.01, m.glow(0xffe8bc, 2), x, -1.15, 0, 14); }
    k.light(x, -1.2, 0, 0xffd9a0, 1.2 + lv * 0.4, 3); k.pool(x, 0, 0.7, 0xffd9a0, 0.7);
  }
};

// ---------------------------------------------------------------- the registry
export const HOUSE_MODELS: Record<string, Model> = {
  h_sofa: sofa, h_sofa_corner: sofaCorner, h_sofa_chester: chesterfield, h_armchair: armchair, h_coffee_table: coffeeTable,
  h_tv_unit: tvUnit, h_home_cinema: homeCinema, h_bookshelf: bookshelf, h_fireplace: fireplace, h_floor_lamp: floorLamp, h_piano: piano,
  h_stove: stove, h_oven_column: ovenColumn, h_fridge: fridge, h_sink_unit: sinkUnit, h_island: island, h_bar_stools: barStools,
  h_dining: dining, h_coffee_corner: coffeeCorner, h_kitchen_cabinets: kitchenCabinets,
  h_bed_single: bedSingle, h_bed_double: bedDouble, h_bed_king: bedKing, h_wardrobe: wardrobe, h_nightstand: nightstand, h_dresser: dresser, h_vanity: vanity,
  h_bathtub: bathtub, h_shower: shower, h_bath_sink: bathSink, h_towel_rack: towelRack, h_sauna_corner: saunaCorner, h_jacuzzi: jacuzzi,
  h_desk: desk, h_office_chair: officeChair, h_bookcase: bookcase, h_medal_wall: medalWall, h_globe: globe, h_trophy_cabinet: trophyCabinet,
  h_pool_table: poolTable, h_air_hockey: airHockey, h_table_tennis: tableTennis, h_gaming_setup: gamingSetup, h_arcade: arcade,
  h_bean_bags: beanBags, h_vr_zone: vrZone, h_exercise_bike: exerciseBike, h_home_gym: homeGym,
  h_plant: plantSmall, h_palm: palm, h_aquarium: aquarium, h_xmas_tree: xmasTree, h_painting: painting, h_painting_big: paintingBig,
  h_curtains: curtains, h_wall_clock: wallClock, h_rug: rugModel('geo'), h_rug_persian: rugModel('persian'), h_rug_round: rugModel('rings'),
  h_rug_stripes: rugModel('stripes'), h_ceiling_lamp: ceilingLamp, h_pendants: pendants,
};

/** Draws a house thing with its own model; anything else as the locker room draws it. */
export function drawAny(id: string, level: number, colorHex: string | null, w: number, d: number, place: Place, env: ItemEnv) {
  const model = HOUSE_MODELS[id];
  if (!model) return drawItem(id, level, colorHex, w, d, place, env);
  const root = new THREE.Group();
  const lv = Math.max(1, Math.min(3, Math.round(level) || 1));
  const k = maker(root, env, lv, colorHex, w, d);
  model(k);
  return { root, ticks: k.ticks, lights: k.lights, pools: k.pools };
}
