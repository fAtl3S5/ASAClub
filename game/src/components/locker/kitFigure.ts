// The kit in 3D: materials built from the painted canvases, a full player figure wearing it, and the same pieces
// hanging in a locker stall. Tapered rounded blocks and tubes of revolution for the body; one material per piece so a
// room of lockers stays cheap.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { finishLook, hexOf, paintKit, trimHex, type KitContext, type KitDesign } from './kitTemplates';

export type KitMaterials = {
  jersey: THREE.MeshStandardMaterial; sleeve: THREE.MeshStandardMaterial; socks: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial; pantsStripe: THREE.MeshStandardMaterial; pantsTrim: THREE.MeshStandardMaterial;
  helmet: THREE.MeshStandardMaterial; helmetTop: THREE.MeshStandardMaterial; gloves: THREE.MeshStandardMaterial;
  glovesCuff: THREE.MeshStandardMaterial; glovesTrim: THREE.MeshStandardMaterial; skates: THREE.MeshStandardMaterial;
  skatesTrim: THREE.MeshStandardMaterial; stick: THREE.MeshStandardMaterial; stickBlade: THREE.MeshStandardMaterial;
  stickTape: THREE.MeshStandardMaterial;
  cage: THREE.MeshStandardMaterial; blade: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial;
  /** The jersey and sleeves as they hang in a stall: the same cloth, swaying gently in the shader (no per-frame work but
   *  setting `sway.value` to the time). The room merges every hanging jersey into one draw per material. */
  hangJersey: THREE.MeshStandardMaterial; hangSleeve: THREE.MeshStandardMaterial; sway: { value: number };
  design: KitDesign;
  dispose(): void;
};

const tex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o });

/** All materials of one kit. `scale` shrinks the canvases for the room's many small jerseys. */
export function buildKitMaterials(d: KitDesign, ctx: KitContext, scale = 1): KitMaterials {
  const c = paintKit(d, ctx, scale);
  const jerseyLook = finishLook(d.jersey.finish);
  const jersey = new THREE.MeshStandardMaterial({ map: tex(c.jersey), ...jerseyLook });
  const sleeve = new THREE.MeshStandardMaterial({ map: tex(c.sleeve), ...jerseyLook });
  const socks = new THREE.MeshStandardMaterial({ map: tex(c.socks), ...finishLook(d.socks.finish) });
  const sway = { value: 0 };
  const hangJersey = swaying(new THREE.MeshStandardMaterial({ map: jersey.map, ...jerseyLook }), sway);
  const hangSleeve = swaying(new THREE.MeshStandardMaterial({ map: sleeve.map, ...jerseyLook }), sway);
  const helmetHex = hexOf(ctx, d.helmet.primary), helmetTopHex = d.helmet.template === 'two_tone' ? hexOf(ctx, d.helmet.secondary, '#ffffff') : helmetHex;
  const m: KitMaterials = {
    jersey, sleeve, socks, hangJersey, hangSleeve, sway,
    pants: std(hexOf(ctx, d.pants.primary), finishLook(d.pants.finish)),
    pantsStripe: std(hexOf(ctx, d.pants.secondary, '#ffffff')),
    pantsTrim: std(trimHex(d.pants, ctx)),
    helmet: std(helmetHex, { ...finishLook(d.helmet.finish), roughness: Math.min(finishLook(d.helmet.finish).roughness, 0.45) }),
    helmetTop: std(helmetTopHex, { ...finishLook(d.helmet.finish), roughness: 0.4 }),
    gloves: std(hexOf(ctx, d.gloves.primary), finishLook(d.gloves.finish)),
    glovesCuff: std(hexOf(ctx, d.gloves.secondary, '#ffffff')),
    glovesTrim: std(trimHex(d.gloves, ctx)),
    skates: std(hexOf(ctx, d.skates.primary, '#111111'), { ...finishLook(d.skates.finish), roughness: 0.5 }),
    skatesTrim: std(trimHex(d.skates, ctx)),
    stick: std(d.stick.template === 'carbon' ? '#23262b' : hexOf(ctx, d.stick.primary, '#1a1a1a'), { roughness: d.stick.template === 'carbon' ? 0.35 : 0.6 }),
    stickBlade: std(trimHex(d.stick, ctx)),
    stickTape: std(d.stick.template === 'flame' ? hexOf(ctx, d.stick.accent, '#ff7043') : '#e8e8e8', { roughness: 0.9 }),
    cage: std('#d9dde3', { metalness: 0.7, roughness: 0.35 }),
    blade: std('#cfd6dd', { metalness: 0.9, roughness: 0.2 }),
    skin: std('#e2b89c', { roughness: 0.8 }),
    design: d,
    dispose() {
      for (const v of Object.values(m)) if (v instanceof THREE.Material) { (v as THREE.MeshStandardMaterial).map?.dispose(); v.dispose(); }
    },
  };
  return m;
}

/** Cloth hanging from a hook at about 1.5 m sways a little: the lower a point hangs, the further it swings; the phase
 *  runs along the room so no two jerseys move together. Works in the merged room space (the meshes sit at the origin). */
function swaying(mt: THREE.MeshStandardMaterial, sway: { value: number }) {
  mt.onBeforeCompile = sh => {
    sh.uniforms.uSway = sway;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float hang = clamp(1.5 - transformed.y, 0.0, 0.75);
      float ph = transformed.x * 1.3 + transformed.z * 1.7;
      float swing = sin(uSway * 1.05 + ph) * 0.05 + sin(uSway * 2.4 + ph * 1.7) * 0.016;
      transformed.x += swing * hang * hang * 1.6;
      transformed.z += sin(uSway * 0.75 + ph * 1.2) * 0.03 * hang * hang;`);
  };
  mt.customProgramCacheKey = () => 'lk-sway';
  return mt;
}

const add = <T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x = 0, y = 0, z = 0): T => { o.position.set(x, y, z); parent.add(o); return o; };
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
// soft edges for the gear a player wears (gloves, boots, pants, pads): a box with its corners rounded off
const soft = (w: number, h: number, d: number, r: number, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
/** The same, lighter: for the small pieces (a glove's fingers, a boot, a folded pair of pants). */
const pad = (w: number, h: number, d: number, r: number) => soft(w, h, d, r, 2);

// ---------------------------------------------------------------- smooth shapes
/** A curve through [t, value] pairs, t from 0 to 1; each stretch eases in and out, so the joins have no corners. */
type Curve = [number, number][];
function ease(c: Curve, t: number): number {
  if (t <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (t <= c[i][0]) {
      const [t0, v0] = c[i - 1], [t1, v1] = c[i];
      const k = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * k * k * (3 - 2 * k);
    }
  }
  return c[c.length - 1][1];
}

/** A tube of revolution: its radius follows `ctrl` from y0 (t = 0, the bottom) to y1 (t = 1, the top). The texture's v runs bottom to top. */
function tube(ctrl: Curve, y0: number, y1: number, seg = 16, steps = 12): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    pts.push(new THREE.Vector2(ease(ctrl, t), y0 + (y1 - y0) * t));
  }
  return new THREE.LatheGeometry(pts, seg);
}
/** Squeezes a tube's texture rows into [v0, v1], so an arm made of two tubes shows the sleeve picture like one. */
function remapV<T extends THREE.BufferGeometry>(g: T, v0: number, v1: number): T {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0));
  return g;
}
/** Every point of the piece takes one spot of the picture (a shoulder cap in the colour of the sleeve's top). */
function pinUv<T extends THREE.BufferGeometry>(g: T, u: number, v: number): T {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  return g;
}

// A hockey player in his gear is wider than a man: the shoulder pads square the top, the elbow pads thicken the middle
// of the arm, the pants are short and wide, the shin guards make the socks thick down to the boot.
// The whole sleeve, shoulder to cuff, as one tube (the jersey on its hanger); worn, it is two: the upper arm and the forearm.
const SLEEVE: Curve = [[0, 0.058], [0.2, 0.07], [0.4, 0.074], [0.5, 0.083], [0.62, 0.08], [0.85, 0.09], [1, 0.097]];
const UPPER_ARM: Curve = [[0, 0.084], [0.3, 0.08], [0.72, 0.09], [1, 0.097]];      // the elbow pad (t = 0) up to the shoulder
const FOREARM: Curve = [[0, 0.058], [0.3, 0.07], [0.72, 0.075], [1, 0.084]];       // the cuff up to the elbow pad
const ELBOW = 0.52;                                                                // where the sleeve picture splits (v from the cuff)
const THIGH: Curve = [[0, 0.128], [0.12, 0.134], [0.5, 0.142], [0.85, 0.136], [1, 0.126]];   // the pants' leg: its hem over the knee (t = 0) up to the hip
const SHIN: Curve = [[0, 0.062], [0.25, 0.08], [0.6, 0.088], [0.86, 0.096], [1, 0.09]];      // the sock over the shin guard: the boot's top up to the knee
const HIP = 0.92, HIP_X = 0.118, SHOULDER_X = 0.3, SHOULDER_Y = 1.5, ARM = 0.56, UPPER = 0.29, STICK_LEN = 1.5;

// The jersey body, bottom to top: [t, width, depth] as shares of the given width and depth. A loose hem over the pants, the
// waist a little in, the chest, the square of the shoulder pads, then the slope up to the collar.
const TORSO: [number, number, number][] = [
  [0, 0.9, 0.9], [0.06, 0.915, 0.93], [0.18, 0.885, 0.9], [0.32, 0.865, 0.88], [0.46, 0.9, 0.95], [0.6, 0.95, 1], [0.72, 0.985, 1],
  [0.82, 1, 0.95], [0.9, 0.985, 0.83], [0.95, 0.8, 0.68], [0.985, 0.52, 0.54], [1, 0.3, 0.46],
];
const SQUARE = 0.78;   // how square the body's cross-section is (1 = an ellipse, less = a rounded box)

/** The jersey body, centred on the origin: rings of a rounded cross-section from the hem up to the collar. The picture
 * lies on it as on a jersey laid flat: the front on the left half of the atlas, the back on the right half; v runs from
 * the hem (0) to the collar (1). */
export function torsoGeometry(w: number, h: number, d: number, half = 12): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const R = TORSO.length, C = half + 1;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let r = 0; r < R; r++) {
      const [t, fw, fd] = TORSO[r];
      const hw = (w / 2) * fw, hd = (d / 2) * fd, y = -h / 2 + h * t;
      for (let c = 0; c < C; c++) {
        const a = (Math.PI * c) / half, cx = Math.cos(a), sz = Math.sin(a);
        const x = side * hw * Math.sign(cx) * Math.pow(Math.abs(cx), SQUARE), z = side * hd * Math.pow(Math.max(0, sz), SQUARE);
        pos.push(x, y, z);
        const s = x / (w / 2);                                // -1 at the left edge, 1 at the right, seen from the front
        uv.push(side > 0 ? 0.25 * (s + 1) : 0.5 + 0.25 * (1 - s), t);
      }
    }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < half; c++) {
      const a = base + r * C + c, b = a + C;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the side seams: the front's edge and the back's edge are the same points, so they share one normal (no crease)
  const nor = g.attributes.normal as THREE.BufferAttribute;
  for (let r = 0; r < R; r++) for (const [f, b] of [[r * C, R * C + r * C + half], [r * C + half, R * C + r * C]]) {
    const x = nor.getX(f) + nor.getX(b), y = nor.getY(f) + nor.getY(b), z = nor.getZ(f) + nor.getZ(b), l = Math.hypot(x, y, z) || 1;
    nor.setXYZ(f, x / l, y / l, z / l); nor.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/** Turns a geometry into non-indexed form, so pieces with different index layouts can be merged. */
const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

/** A jersey on a hanger, as it hangs in a stall: a flattened body, the sleeves hanging down from the shoulders, a wooden
 * hanger with a chrome hook. The hook's top is at the origin; the jersey hangs below it (hem about 0.7 down). With
 * `back` the number and the name face +z, as the pros hang them. `swing` picks the swaying cloth materials. It is the
 * same cloth as the worn jersey (the same pictures), so what hangs in the stall is what the player wears. */
export function hangingJersey(m: KitMaterials, o: { back?: boolean; swing?: boolean; hanger?: THREE.Material } = {}): THREE.Group {
  const g = new THREE.Group();
  const jm = o.swing ? m.hangJersey : m.jersey, sm = o.swing ? m.hangSleeve : m.sleeve;
  const body = add(g, new THREE.Group(), 0, 0, 0);
  if (o.back) body.rotation.y = Math.PI;
  const tw = 0.5, th = 0.6;
  add(body, mesh(torsoGeometry(tw, th, 0.12, 8), jm), 0, -0.07 - th / 2, 0);
  for (const s of [-1, 1]) {   // a sleeve: hanging from the shoulder, turned a little out and forward, flattened like cloth
    add(body, mesh(pinUv(new THREE.SphereGeometry(0.085, 10, 6), s > 0 ? 0.25 : 0.75, 0.97), sm), s * (tw / 2 - 0.035), -0.135, 0).scale.set(1.05, 0.7, 0.62);
    const sl = add(body, mesh(tube(SLEEVE, -0.46, 0, 12, 8), sm), s * (tw / 2 - 0.03), -0.13, 0.0);
    sl.rotation.z = s * 0.3; sl.rotation.x = 0.06; sl.scale.set(0.95, 1, 0.6);
  }
  const wood = o.hanger ?? m.stick;
  for (const s of [-1, 1]) { const arm = add(g, mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.25, 6), wood), s * 0.115, -0.083, 0); arm.rotation.z = s * 1.3; }
  add(g, mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 5), m.cage), 0, -0.045, 0);
  add(g, mesh(new THREE.TorusGeometry(0.026, 0.004, 5, 12, Math.PI), m.cage), 0, -0.02, 0).rotation.y = Math.PI / 2;
  return g;
}

/** The cage: curved bars round the face (they follow the shell), the uprights and the chin cup. One merged mesh, in
 * helmet space. */
function cageGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const arc = 2.2;   // the bars run from ear to ear round the front
  // a bar: a part of a ring lying flat, opening to the back; lower bars are tighter (the cage closes under the chin)
  const bars: [number, number][] = [[-0.03, 0.12], [-0.062, 0.122], [-0.094, 0.118], [-0.126, 0.106], [-0.15, 0.086]];
  for (const [y, r] of bars) parts.push(new THREE.TorusGeometry(r, 0.0042, 4, 12, arc).rotateX(Math.PI / 2).rotateY(arc / 2 - Math.PI / 2).translate(0, y, 0));
  for (const a of [-0.84, -0.42, 0, 0.42, 0.84]) {   // the uprights, leaning in towards the chin
    const up = box(0.0075, 0.13, 0.0075).translate(0, -0.09, 0.12);
    parts.push(up.rotateX(0.14).rotateY(a));
  }
  parts.push(pad(0.085, 0.03, 0.05, 0.013).translate(0, -0.158, 0.072));   // the chin cup
  const cage = mergeGeometries(parts.map(flat), false) ?? parts[0];
  return cage.scale(1, 1, 1.12).translate(0, 0, 0.004);
}

/** A helmet: the crown, the shell round the sides and the back down over the ears and the nape, a brow over the face,
 * and the cage in front (`cage` false: an open face, as on a shelf seen from behind). Centred on the head; about 0.12
 * across. A two-tone helmet has its crown in the second colour. */
export function helmet(m: KitMaterials, cage = true): THREE.Group {
  const g = new THREE.Group();
  const crown = add(g, mesh(new THREE.SphereGeometry(0.119, 22, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m.helmetTop), 0, 0, 0);
  crown.scale.set(1, 0.98, 1.14);
  // the lower shell leaves the face open: it runs from one temple round the back to the other
  const open = 1.02;
  const shell = add(g, mesh(new THREE.SphereGeometry(0.1215, 18, 5, Math.PI / 2 + open, Math.PI * 2 - open * 2, Math.PI * 0.47, Math.PI * 0.27), m.helmet), 0, 0, 0);
  shell.scale.set(1, 0.98, 1.14);
  // the brow: the front rim of the shell over the eyes, and the ridge down the middle of the crown
  const brow = add(g, mesh(new THREE.TorusGeometry(0.119, 0.011, 5, 12, open * 2), m.helmet), 0, 0.004, 0);
  brow.rotation.set(Math.PI / 2, 0, Math.PI / 2 - open); brow.scale.set(1, 1.14, 1);
  add(g, mesh(pad(0.034, 0.02, 0.2, 0.008), m.helmet), 0, 0.108, -0.004);
  for (const s of [-1, 1]) add(g, mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 10), m.cage), s * 0.118, -0.048, 0.004).rotation.z = Math.PI / 2;   // the ear guards
  if (cage) add(g, mesh(cageGeometry(), m.cage), 0, 0, 0);
  return g;
}

/** A hockey glove: the long flared cuff up the forearm, the padded back of the hand in three rolls, the fingers curled
 * as round a stick, the thumb on the mirror side. The origin is the wrist; the hand hangs below it. */
export function glove(m: KitMaterials, mirror = 1): THREE.Group {
  const g = new THREE.Group();
  add(g, mesh(tube([[0, 0.066], [0.5, 0.074], [1, 0.086]], -0.04, 0.085, 12, 4), m.glovesCuff), 0, 0, 0).scale.set(1, 1, 0.92);
  add(g, mesh(pad(0.15, 0.022, 0.135, 0.008), m.glovesTrim), 0, -0.045, 0.004);
  add(g, mesh(pad(0.145, 0.13, 0.125, 0.045), m.gloves), 0, -0.115, 0.006);
  const fingers = add(g, mesh(pad(0.14, 0.11, 0.11, 0.045), m.gloves), 0, -0.21, 0.03);
  fingers.rotation.x = -0.5;
  const thumb = add(g, mesh(pad(0.052, 0.12, 0.066, 0.024), m.gloves), mirror * 0.086, -0.135, 0.04);
  thumb.rotation.z = -mirror * 0.3; thumb.rotation.x = -0.25;
  // the rolls across the back of the hand (the trim colour on the «про» glove)
  const roll = m.design.gloves.template === 'pro' ? m.glovesTrim : m.gloves;
  for (const y of [-0.085, -0.135]) add(g, mesh(box(0.152, 0.016, 0.06), roll), 0, y, -0.036);
  return g;
}

/** A skate on the ice: the steel runner in its holder, the sole, the boot with its toe cap, the ankle with the tendon
 * guard behind and the tongue in front. The origin is on the ice under the middle of the foot; the toe points to +z. */
export function skate(m: KitMaterials): THREE.Group {
  const g = new THREE.Group();
  add(g, mesh(box(0.007, 0.024, 0.29), m.blade), 0, 0.012, 0);                                // the runner
  for (const z of [-0.085, 0.075]) add(g, mesh(box(0.022, 0.04, 0.05), m.skatesTrim), 0, 0.044, z);   // the holder's two posts
  add(g, mesh(box(0.03, 0.014, 0.25), m.skatesTrim), 0, 0.03, -0.005);                        // the holder's rail
  add(g, mesh(box(0.088, 0.016, 0.262), m.skatesTrim), 0, 0.071, 0);                          // the sole
  add(g, mesh(pad(0.1, 0.1, 0.26, 0.04), m.skates), 0, 0.128, 0);                             // the boot
  add(g, mesh(pad(0.098, 0.17, 0.13, 0.04), m.skates), 0, 0.215, -0.055).rotation.x = -0.06;  // the ankle
  add(g, mesh(box(0.05, 0.075, 0.014), m.skates), 0, 0.305, -0.118).rotation.x = -0.18;        // the tendon guard
  add(g, mesh(box(0.058, 0.13, 0.016), m.skatesTrim), 0, 0.245, 0.016).rotation.x = -0.32;     // the tongue with the laces' line
  if (m.design.skates.template === 'pro') add(g, mesh(box(0.103, 0.024, 0.09), m.skatesTrim), 0, 0.118, 0.092);   // the toe cap's band
  return g;
}

/** A stick standing on its blade, the shaft along +y (tilt it where it leans). Length STICK_LEN. */
export function stick(m: KitMaterials): THREE.Group {
  const g = new THREE.Group();
  add(g, mesh(box(0.03, STICK_LEN, 0.02), m.stick), 0, STICK_LEN / 2, 0);
  add(g, mesh(box(0.012, 0.062, 0.27), m.stickBlade), 0, 0.034, 0.125).rotation.y = -0.07;
  add(g, mesh(box(0.014, 0.064, 0.13), m.stickTape), 0, 0.034, 0.16).rotation.y = -0.07;        // tape on the blade
  add(g, mesh(box(0.034, 0.18, 0.024), m.stickTape), 0, STICK_LEN - 0.1, 0);                     // the grip
  add(g, mesh(box(0.04, 0.03, 0.03), m.stickTape), 0, STICK_LEN - 0.005, 0);                     // the knob
  if (m.design.stick.template !== 'classic') for (let i = 0; i < 3; i++) add(g, mesh(box(0.032, 0.03, 0.022), m.stickBlade), 0, 0.5 + i * 0.12, 0);
  return g;
}

/** The pants' seat and waist (the legs are the wearer's own): the origin is at its bottom. */
export function pants(m: KitMaterials): THREE.Group {
  const g = new THREE.Group();
  add(g, mesh(soft(0.47, 0.25, 0.3, 0.11), m.pants), 0, 0.125, 0);
  add(g, mesh(pad(0.4, 0.03, 0.25, 0.012), m.pantsTrim), 0, 0.236, 0);   // the belt
  return g;
}
/** One leg of the pants, hanging from the hip: wide, down to just over the knee; the side stripe when the design has one. */
function pantsLeg(m: KitMaterials, s: number, seg = 16): THREE.Group {
  const g = new THREE.Group();
  add(g, mesh(tube(THIGH, -0.4, 0.04, seg, 8), m.pants), 0, 0, 0);
  if (m.design.pants.template === 'stripe') {
    add(g, mesh(box(0.014, 0.4, 0.07), m.pantsStripe), s * 0.134, -0.19, 0);
    add(g, mesh(box(0.015, 0.4, 0.016), m.pantsTrim), s * 0.134, -0.19, 0.045);
  }
  return g;
}
/** The knee and the shin under the sock: the guard's cap in front of the knee, then the sock down to the boot. */
function sockLeg(m: KitMaterials, y0: number, y1: number, seg = 16): THREE.Group {
  const g = new THREE.Group();
  add(g, mesh(tube(SHIN, y0, y1, seg, 8), m.socks), 0, 0, 0);
  add(g, mesh(pinUv(new THREE.SphereGeometry(0.082, 10, 6), 0.5, 0.96), m.socks), 0, y1 - 0.045, 0.034).scale.set(0.95, 1.05, 0.7);
  return g;
}

/** A full player, 1.87 tall, standing at the origin facing +z, stick in the right hand. The joints the animations turn
 * are the hips (legs), the shoulders (arms) and the neck (head). */
export type Figure = { root: THREE.Group; head: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group };
export function player(m: KitMaterials): Figure {
  const root = new THREE.Group();
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = add(root, new THREE.Group(), s * HIP_X, HIP, 0);
    add(leg, sockLeg(m, -0.66, -0.34), 0, 0, 0);
    add(leg, pantsLeg(m, s), 0, 0, 0);
    add(leg, skate(m), 0, -HIP, 0.03);
    legs.push(leg);
  }
  add(root, pants(m), 0, 0.82, 0);
  add(root, mesh(torsoGeometry(0.6, 0.66, 0.36), m.jersey), 0, 1.265, 0);
  add(root, mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.16, 12), m.skin), 0, 1.63, 0);   // the neck
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const u = s > 0 ? 0.25 : 0.75;
    // the shoulder pad's cap under the jersey, in the colour of the sleeve's top
    add(root, mesh(pinUv(new THREE.SphereGeometry(0.1, 14, 8), u, 0.97), m.sleeve), s * (SHOULDER_X - 0.02), SHOULDER_Y - 0.012, 0).scale.set(1.1, 0.62, 1.2);
    const arm = add(root, new THREE.Group(), s * SHOULDER_X, SHOULDER_Y, 0);
    add(arm, mesh(remapV(tube(UPPER_ARM, -UPPER, 0, 16, 6), ELBOW, 1), m.sleeve), 0, 0, 0);
    add(arm, mesh(remapV(tube(FOREARM, -ARM, -UPPER, 16, 6), 0, ELBOW), m.sleeve), 0, 0, 0);
    add(arm, mesh(pinUv(new THREE.SphereGeometry(0.078, 10, 6), u, ELBOW), m.sleeve), 0, -UPPER, -0.02).scale.set(1, 1.15, 0.95);   // the elbow pad
    add(arm, glove(m, s), 0, -ARM, 0);
    arms.push(arm);
  }
  const head = add(root, new THREE.Group(), 0, 1.74, 0);
  add(head, mesh(new THREE.SphereGeometry(0.1, 16, 12), m.skin), 0, 0, 0.004);
  add(head, mesh(pad(0.022, 0.034, 0.03, 0.01), m.skin), 0, -0.012, 0.1);   // the nose
  add(head, helmet(m), 0, 0.045, 0);
  // the stick: the blade on the ice, the shaft leaning back through the glove
  const st = add(arms[1], stick(m), 0, -SHOULDER_Y, 0.2);
  st.rotation.x = -0.2;
  return { root, head, leftArm: arms[0], rightArm: arms[1], leftLeg: legs[0], rightLeg: legs[1] };
}

/** The kit laid out in a locker stall of width w, as in a pro room: the helmet and the gloves on the top shelf, the jersey
 * on its hanger on the rail with its back out, the pants and socks folded on the bench, the skates under it, the stick
 * leaning in the corner. The stall's back is at z = 0, open to +z. `taken`: a team mate wears this kit (he sits here),
 * so only the empty hanger, the helmet and the gloves are left. `hanger` is the wood of the hanger. */
export function stallKit(m: KitMaterials, w: number, shelfY: number, benchY: number, railY = 1.52, taken = false, hanger?: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const top = shelfY + 0.0175;
  // the top shelf: the helmet, cage out, turned a little; the gloves lying side by side, cuffs to the back
  // (it rests on the rim of its shell at the shelf's edge, the cage hanging over the edge, so the crown shows under the lintel)
  const hm = add(g, helmet(m, true), -w * 0.2, top + 0.076, 0.44);
  hm.rotation.y = 0.3; hm.scale.setScalar(0.9);
  for (const s of [0, 1]) {
    const gl = add(g, glove(m, s ? -1 : 1), w * (0.12 + s * 0.19), top + 0.066, 0.14);
    gl.rotation.set(-Math.PI / 2 + 0.05, (s - 0.5) * 0.3, 0);
  }
  // the jersey on the rail
  if (taken) { const empty = add(g, hangingJersey(m, { hanger }), 0, railY + 0.03, 0.14); empty.remove(empty.children[0]); }   // only the hanger
  else add(g, hangingJersey(m, { back: true, swing: true, hanger }), 0, railY + 0.03, 0.14);
  if (!taken) {
    // the pants folded on the bench, the socks rolled beside them
    const p = add(g, new THREE.Group(), w * 0.2, benchY, 0.3);
    add(p, mesh(pad(0.3, 0.09, 0.24, 0.035), m.pants), 0, 0.045, 0);
    add(p, mesh(box(0.305, 0.022, 0.245), m.pantsTrim), 0, 0.083, 0);
    add(p, mesh(pad(0.28, 0.07, 0.22, 0.03), m.pants), 0.01, 0.129, -0.005).rotation.y = 0.06;
    if (m.design.pants.template === 'stripe') add(p, mesh(box(0.012, 0.07, 0.2), m.pantsStripe), 0.15, 0.129, 0);
    for (const s of [-1, 1]) { const so = add(g, mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10), m.socks), -w * 0.12 + s * 0.05, benchY + 0.045, 0.36); so.rotation.x = Math.PI / 2; so.rotation.z = s * 0.15; }
    // the skates under the bench, a pair, toes out
    add(g, skate(m), -w * 0.12, 0, 0.3).rotation.y = -0.1;
    add(g, skate(m), w * 0.1, 0, 0.32).rotation.y = 0.12;
  }
  // the stick leaning in the corner, the blade on the floor
  const st = add(g, stick(m), w * 0.4, 0, 0.12);
  st.rotation.z = -0.1; st.rotation.x = -0.12;
  return g;
}

// ---------------------------------------------------------------- the pieces the room's people are made of
export { tube, remapV, pinUv, pantsLeg, sockLeg, soft, SLEEVE, UPPER_ARM, FOREARM, ELBOW, THIGH, SHIN, HIP_X };
