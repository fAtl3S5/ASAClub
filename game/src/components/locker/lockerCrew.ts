// The locker room's people: team mates dressing at their stalls (they sit, lace their skates, stand, stretch, walk out of
// the team door to the ice and come back) and the coach walking the room with his tablet. Everyone is rigged on ONE
// skeleton and drawn as one skinned mesh per material (the kit's jersey, sleeves and socks, and a vertex-coloured mesh
// for everything else), so the whole crew costs five draws however many people there are. The animation sets bone
// angles only; nothing is allocated per frame. Paths are found once per layout on the room's grid of free cells.
// Also here: the team door (frame, the leaf that swings open, the tunnel to the ice behind it, the lit sign).
import * as THREE from 'three';
import { ELBOW, FOREARM, pants, pantsLeg, pinUv, remapV, skate, sockLeg, soft, torsoGeometry, tube, UPPER_ARM, type KitMaterials } from './kitFigure';
import { plainGeometry } from './lockerItems';
import type { MatBank } from './lockerMats';
import type { Side } from './lockerRoom';

// ---------------------------------------------------------------- the rig
const NB = 12;   // bones per person
const ROOT = 0, PELVIS = 1, SPINE = 2, HEAD = 3, L_UP = 4, L_FORE = 5, R_UP = 6, R_FORE = 7, L_THIGH = 8, L_SHIN = 9, R_THIGH = 10, R_SHIN = 11;
// the pose: every value a person eases towards (the root's place and turn are handled apart)
const P_PEL = 0, P_LEAN = 1, P_TWIST = 2, P_BEND = 3, P_HY = 4, P_HX = 5, P_LUX = 6, P_LUZ = 7, P_LFX = 8, P_RUX = 9, P_RUZ = 10, P_RFX = 11,
  P_LTX = 12, P_LSX = 13, P_RTX = 14, P_RSX = 15, P_FWD = 16, NP = 17;
const SEAT_PEL = 0.53, STAND_FWD = 0.55;

type Sink = Map<THREE.Material, { geos: THREE.BufferGeometry[]; bones: number[] }>;
type Mat = { mat: THREE.Material; color: THREE.Color | null };

/** A stall a team mate dresses at: where he sits (the bench, in room space) and which way the stall faces. */
export type CrewStall = { x: number; z: number; yaw: number; /** room to stand up in front of the stall */ room: boolean };
export type CrewDoor = { wall: Side; at: number; width: number };
type Path = { x: Float32Array; z: Float32Array; s: Float32Array; len: number };

type Person = {
  kind: 'mate' | 'coach'; b: THREE.Bone[]; cur: Float32Array; goal: Float32Array;
  x: number; z: number; yaw: number; yawGoal: number; scale: number; scaleGoal: number;
  state: string; t: number; dur: number; seed: number; phase: number;
  stall: CrewStall | null; out: Path | null; back: Path | null; loop: Path[]; leg: number; walk: Path | null; walkS: number;
  look: number; faceTo: number; lookX: number; lookZ: number; rng: () => number;
};

const v3 = new THREE.Vector3();
const rnd = (seed: number) => { let s = seed % 2147483647 || 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const ease = (k: number) => k * k * (3 - 2 * k);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export class Crew {
  readonly group = new THREE.Group();
  private people: Person[] = [];
  private bones: THREE.Bone[] = [];
  private meshes: THREE.SkinnedMesh[] = [];
  private skeleton: THREE.Skeleton | null = null;
  private blobGeo: THREE.BufferGeometry; private blobPos: Float32Array; private blob: THREE.Mesh;
  private door: { pivot: THREE.Object3D; base: number; sign: number; x: number; z: number; nx: number; nz: number } | null = null;
  private doorOpen = 0;
  private room = { w: 8, d: 6 };
  /** How many people are on stage (for the QA readout). */
  active = 0;

  constructor(private kit: KitMaterials, private mats: MatBank, private c1: string, private c2: string, mates: number, coach: boolean, blobMat: THREE.Material) {
    const sink: Sink = new Map();
    const vcMat = mats.collapse(mats.std(0x808080, 0.6, 0.05)).mat;
    const textured = new Set<THREE.Material>([kit.jersey, kit.sleeve, kit.socks]);
    const map = (mt: THREE.Material): Mat => {
      if (textured.has(mt)) return { mat: mt, color: null };
      const s = mt as THREE.MeshStandardMaterial;
      if (s.emissive && s.emissive.getHex() !== 0 && s.color.getHex() === 0) return { mat: mats.vcGlow, color: s.emissive.clone().multiplyScalar(s.userData.ei ?? s.emissiveIntensity) };
      return { mat: vcMat, color: s.color.clone() };
    };
    const hair = [0x3a2a1e, 0xc9a66b, 0x1b1714, 0x8a4a26, 0x5a4030];
    const skin = [0xe2b89c, 0xd7a283, 0xc68c6a, 0xeac3a6, 0xb97c5a];
    for (let i = 0; i < mates; i++) this.person('mate', i, sink, map, hair[i % hair.length], skin[(i * 3) % skin.length]);
    if (coach) this.person('coach', mates, sink, map, 0x8c8c8c, 0xdcb092);
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    for (const [mat, { geos, bones }] of sink) {
      const merged = new THREE.BufferGeometry();
      let n = 0; for (const g of geos) n += g.attributes.position.count;
      const hasColor = !!geos[0].attributes.color;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = hasColor ? new Float32Array(n * 3) : null;
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      let o = 0;
      geos.forEach((g, gi) => {
        const c = g.attributes.position.count;
        pos.set(g.attributes.position.array as Float32Array, o * 3); nor.set(g.attributes.normal.array as Float32Array, o * 3); uv.set(g.attributes.uv.array as Float32Array, o * 2);
        if (col && g.attributes.color) col.set(g.attributes.color.array as Float32Array, o * 3);
        for (let k = 0; k < c; k++) { si[(o + k) * 4] = bones[gi]; sw[(o + k) * 4] = 1; }
        o += c; g.dispose();
      });
      merged.setAttribute('position', new THREE.BufferAttribute(pos, 3)); merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (col) merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
      merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); merged.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const sm = new THREE.SkinnedMesh(merged, mat);
      sm.frustumCulled = false;
      this.group.add(sm);
      sm.bind(this.skeleton, sm.matrixWorld);
      this.meshes.push(sm);
    }
    // soft shadows under the people: one mesh, the quads moved with them
    const P = this.people.length;
    this.blobPos = new Float32Array(P * 18);
    const uvs = new Float32Array(P * 12);
    for (let i = 0; i < P; i++) uvs.set([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], i * 12);
    this.blobGeo = new THREE.BufferGeometry();
    this.blobGeo.setAttribute('position', new THREE.BufferAttribute(this.blobPos, 3)); this.blobGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.blob = new THREE.Mesh(this.blobGeo, blobMat); this.blob.frustumCulled = false; this.blob.renderOrder = 1;
    this.group.add(this.blob);
    for (const p of this.people) { p.scale = p.scaleGoal = 0; }
    this.apply();
  }

  // ---------------------------------------------------------------- building a person
  private person(kind: 'mate' | 'coach', idx: number, sink: Sink, map: (m: THREE.Material) => Mat, hairHex: number, skinHex: number) {
    const km = this.kit, m = this.mats;
    const base = this.bones.length;
    const b: THREE.Bone[] = [];
    const bone = (parent: THREE.Object3D, x: number, y: number, z: number) => { const o = new THREE.Bone(); o.position.set(x, y, z); parent.add(o); b.push(o); this.bones.push(o); return o; };
    const root = bone(this.group, 0, 0, 0);
    const pelvis = bone(root, 0, 0.9, 0);
    const spine = bone(pelvis, 0, 0.12, 0);
    const head = bone(spine, 0, 0.69, 0);
    const lUp = bone(spine, -0.3, 0.48, 0), lFore = bone(lUp, 0, -0.29, 0);
    const rUp = bone(spine, 0.3, 0.48, 0), rFore = bone(rUp, 0, -0.29, 0);
    const lTh = bone(pelvis, -0.11, 0, 0), lSh = bone(lTh, 0, -0.42, 0);
    const rTh = bone(pelvis, 0.11, 0, 0), rSh = bone(rTh, 0, -0.42, 0);
    void lFore; void rFore; void lSh; void rSh;
    this.group.updateMatrixWorld(true);
    const M = new THREE.Matrix4();
    /** Puts a piece (a mesh or a group of them) on a bone, at (x, y, z) in the bone's frame. */
    const put = (bi: number, o: THREE.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const holder = new THREE.Group(); holder.position.set(x, y, z); holder.rotation.set(rx, ry, rz); holder.add(o);
      holder.updateMatrixWorld(true);
      holder.traverse(c => {
        const me = c as THREE.Mesh;
        if (!me.isMesh) return;
        const mm = map(me.material as THREE.Material);
        const g = plainGeometry(me.geometry, M.multiplyMatrices(b[bi].matrixWorld, me.matrixWorld), mm.color);
        const l = sink.get(mm.mat) ?? { geos: [], bones: [] };
        l.geos.push(g); l.bones.push(base + bi); sink.set(mm.mat, l);
        if (!me.geometry.userData.shared) me.geometry.dispose();
      });
    };
    const mesh = (g: THREE.BufferGeometry, mt: THREE.Material) => new THREE.Mesh(g, mt);
    const skin = m.std(skinHex, 0.8, 0), hair = m.std(hairHex, 0.9, 0), dark = m.std(0x15171b, 0.5, 0);
    // the head: a face, ears, the eyes, the hair; the coach wears a club cap
    put(HEAD, mesh(new THREE.SphereGeometry(0.1, 16, 12), skin), 0, 0, 0.005);
    for (const s of [-1, 1]) {
      put(HEAD, mesh(new THREE.SphereGeometry(0.024, 8, 6), skin), s * 0.098, -0.005, 0);
      put(HEAD, mesh(new THREE.SphereGeometry(0.012, 8, 6), dark), s * 0.036, 0.012, 0.094);
      put(HEAD, mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), hair), s * 0.038, 0.04, 0.094);
    }
    put(HEAD, mesh(new THREE.BoxGeometry(0.022, 0.04, 0.03), skin), 0, -0.012, 0.102);
    if (kind === 'coach') {
      const cap = m.std(this.c1, 0.7, 0);
      put(HEAD, mesh(new THREE.SphereGeometry(0.106, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), cap), 0, 0.02, 0);
      put(HEAD, mesh(new THREE.BoxGeometry(0.16, 0.012, 0.1), cap), 0, 0.03, 0.12, 0.12);
      put(HEAD, mesh(new THREE.SphereGeometry(0.104, 14, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.22), hair), 0, 0.01, -0.01);
    } else {
      const h = mesh(new THREE.SphereGeometry(0.105, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
      put(HEAD, h, 0, 0.012, -0.012);
    }
    const hand = (bi: number, s: number) => {
      put(bi, mesh(soft(0.085, 0.11, 0.05, 0.02), skin), 0, -0.32, 0.005);
      put(bi, mesh(soft(0.03, 0.06, 0.03, 0.012), skin), s * 0.045, -0.3, 0.02, 0, 0, -s * 0.4);
    };
    if (kind === 'mate') {
      put(PELVIS, pants(km), 0, -0.08, 0);
      put(SPINE, mesh(torsoGeometry(0.6, 0.66, 0.36, 10), km.jersey), 0, 0.245, 0);
      put(SPINE, mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.16, 12), skin), 0, 0.6, 0);
      for (const s of [-1, 1]) {
        const u = s > 0 ? 0.25 : 0.75;
        const sp = mesh(pinUv(new THREE.SphereGeometry(0.1, 12, 8), u, 0.97), km.sleeve); sp.scale.set(1.1, 0.62, 1.2);   // the shoulder pad
        put(SPINE, sp, s * 0.28, 0.468, 0);
        const up = s < 0 ? L_UP : R_UP, fo = s < 0 ? L_FORE : R_FORE;
        put(up, mesh(remapV(tube(UPPER_ARM, -0.29, 0, 12, 6), ELBOW, 1), km.sleeve), 0, 0, 0);
        put(fo, mesh(remapV(tube(FOREARM, -0.27, 0, 12, 6), 0, ELBOW), km.sleeve), 0, 0, 0);
        const el = mesh(pinUv(new THREE.SphereGeometry(0.078, 10, 6), u, ELBOW), km.sleeve); el.scale.set(1, 1.15, 0.95);   // the elbow pad
        put(fo, el, 0, 0, -0.02);
        hand(fo, s);
        const th = s < 0 ? L_THIGH : R_THIGH, sh = s < 0 ? L_SHIN : R_SHIN;
        put(th, pantsLeg(km, s, 12), 0, 0, 0);
        put(sh, sockLeg(km, -0.2, 0.08, 12), 0, 0, 0);
        put(sh, skate(km), 0, -0.48, 0.03);
      }
    } else {   // the coach: a tracksuit in the club's colour, white trainers, a tablet in his right hand
      const jacket = m.std(new THREE.Color(this.c1).multiplyScalar(0.42).getHex(), 0.75, 0), stripe = m.std(new THREE.Color(this.c2).getHex() === 0x000000 ? 0xffffff : this.c2, 0.6, 0);
      const trousers = m.std(0x23262c, 0.8, 0), shoe = m.std(0xf1f1ee, 0.6, 0), sole = m.std(0x2b2e34, 0.8, 0);
      put(PELVIS, mesh(soft(0.38, 0.2, 0.25, 0.08), trousers), 0, 0.03, 0);
      put(SPINE, mesh(torsoGeometry(0.48, 0.6, 0.27), jacket), 0, 0.24, 0);
      put(SPINE, mesh(new THREE.BoxGeometry(0.014, 0.5, 0.01), stripe), 0, 0.24, 0.135);
      put(SPINE, mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.09, 12), stripe), 0, 0.56, 0);
      put(SPINE, mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.16, 12), skin), 0, 0.6, 0);
      for (const s of [-1, 1]) {
        const sp = mesh(new THREE.SphereGeometry(0.075, 12, 8), jacket); sp.scale.set(1, 0.85, 1);
        put(SPINE, sp, s * 0.24, 0.5, 0);
        const up = s < 0 ? L_UP : R_UP, fo = s < 0 ? L_FORE : R_FORE;
        put(up, mesh(tube([[0, 0.058], [1, 0.072]], -0.29, 0, 10, 4), jacket), 0, 0, 0);
        put(up, mesh(new THREE.BoxGeometry(0.012, 0.28, 0.012), stripe), s * 0.068, -0.14, 0);
        put(fo, mesh(tube([[0, 0.048], [1, 0.058]], -0.27, 0, 10, 4), jacket), 0, 0, 0);
        hand(fo, s);
        const th = s < 0 ? L_THIGH : R_THIGH, sh = s < 0 ? L_SHIN : R_SHIN;
        put(th, mesh(tube([[0, 0.068], [1, 0.09]], -0.42, 0.04, 10, 4), trousers), 0, 0, 0);
        put(sh, mesh(tube([[0, 0.055], [1, 0.068]], -0.4, 0.02, 10, 4), trousers), 0, 0, 0);
        put(sh, mesh(soft(0.1, 0.08, 0.26, 0.035), shoe), 0, -0.44, 0.05);
        put(sh, mesh(soft(0.105, 0.025, 0.27, 0.01), sole), 0, -0.47, 0.05);
      }
      // the tablet, held in the right hand, its screen towards him when he raises it
      const tab = new THREE.Group();
      tab.add(mesh(new THREE.BoxGeometry(0.25, 0.012, 0.18), m.std(0x15171b, 0.4, 0.2)));
      const scr = mesh(new THREE.PlaneGeometry(0.22, 0.15), m.glow(0x7fc8ff, 1.5)); scr.rotation.x = -Math.PI / 2; scr.position.y = 0.007; tab.add(scr);
      put(R_FORE, tab, -0.02, -0.33, 0.07, 1.25, 0, 0);
    }
    const p: Person = {
      kind, b, cur: new Float32Array(NP), goal: new Float32Array(NP), x: 0, z: 0, yaw: 0, yawGoal: 0, scale: 0, scaleGoal: 0,
      state: 'idle', t: 0, dur: 1, seed: idx * 7.31 + 1.7, phase: 0, stall: null, out: null, back: null, loop: [], leg: 0, walk: null, walkS: 0,
      look: 0, faceTo: 0, lookX: 0, lookZ: 0, rng: rnd(idx * 7919 + 17),
    };
    p.cur[P_PEL] = p.goal[P_PEL] = 0.9;
    this.people.push(p);
  }

  // ---------------------------------------------------------------- the layout: who dresses where, the paths
  /** `blocked`: w × d cells taken by floor things (rugs excluded). `stalls`: the stalls team mates may use (first ones
   *  first). `door`: where the team door is (null: nobody walks out). `look`: where the coach looks when he stops. */
  layout(room: { w: number; d: number }, blocked: Uint8Array, stalls: CrewStall[], door: CrewDoor | null, doorPivot: THREE.Object3D | null, doorSign: number, look: { x: number; z: number }) {
    this.room = room;
    const { w, d } = room;
    const free = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < w && cz < d && !blocked[cz * w + cx];
    // the door's point inside the room and the tunnel's point behind it
    let doorIn: [number, number] | null = null, doorOut: [number, number] | null = null;
    this.door = null;
    if (door) {
      const mid = door.at + door.width / 2;
      const [ix, iz, ox, oz, nx, nz] = door.wall === 'back' ? [mid, 0.55, mid, -0.45, 0, 1] : door.wall === 'front' ? [mid, d - 0.55, mid, d + 0.45, 0, -1]
        : door.wall === 'left' ? [0.55, mid, -0.45, mid, 1, 0] : [w - 0.55, mid, w + 0.45, mid, -1, 0];
      doorIn = [ix, iz]; doorOut = [ox, oz];
      if (doorPivot) this.door = { pivot: doorPivot, base: doorPivot.rotation.y, sign: doorSign, x: ix, z: iz, nx, nz };
    }
    const mates = this.people.filter(p => p.kind === 'mate');
    let k = 0;
    this.active = 0;
    for (const p of mates) {
      const st = stalls[k++] ?? null;
      p.stall = st; p.out = p.back = null;
      if (!st) { p.scale = p.scaleGoal = 0; p.state = 'none'; continue; }
      this.active++;
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
      const sx = st.x + fx * STAND_FWD, sz = st.z + fz * STAND_FWD;
      if (doorIn && doorOut && st.room) {
        const cells = findPath(free, w, d, sx + fx * 0.5, sz + fz * 0.5, doorIn[0], doorIn[1]);
        if (cells) {
          const pts: number[] = [sx, sz, ...cells, doorIn[0], doorIn[1], doorOut[0], doorOut[1]];
          p.out = toPath(pts);
          const rev: number[] = [];
          for (let i = pts.length - 2; i >= 0; i -= 2) rev.push(pts[i], pts[i + 1]);
          p.back = toPath(rev);
        }
      }
      // a fresh start somewhere in the cycle, so the room is alive at once
      const r = rnd(Math.floor(p.seed * 1000));
      const startIn = ['sit', 'lace', 'sit', st.room ? 'stretch' : 'lace'][Math.floor(r() * 4)];
      this.enter(p, startIn, r() * 3);
      p.scale = p.scaleGoal = 1;
      p.x = sx; p.z = sz; p.yaw = p.yawGoal = st.yaw;
      this.snap(p);
    }
    // the coach: a loop of a few free spots spread over the room
    const coach = this.people.find(p => p.kind === 'coach');
    if (coach) {
      coach.loop = [];
      const spots: [number, number][] = [];
      for (const [fx, fz] of [[0.3, 0.62], [0.7, 0.55], [0.55, 0.85], [0.22, 0.4]]) {
        const c = nearestFree(free, w, d, fx * w, fz * d);
        if (c && !spots.some(s => s[0] === c[0] && s[1] === c[1])) spots.push(c);
      }
      for (let i = 0; i < spots.length && spots.length > 1; i++) {
        const a = spots[i], bb = spots[(i + 1) % spots.length];
        const cells = findPath(free, w, d, a[0] + 0.5, a[1] + 0.5, bb[0] + 0.5, bb[1] + 0.5);
        if (cells) coach.loop.push(toPath([a[0] + 0.5, a[1] + 0.5, ...cells, bb[0] + 0.5, bb[1] + 0.5]));
      }
      coach.faceTo = 0;
      if (spots.length) {
        this.active++;
        coach.x = spots[0][0] + 0.5; coach.z = spots[0][1] + 0.5;
        coach.yaw = coach.yawGoal = Math.atan2(look.x - coach.x, look.z - coach.z);
        coach.look = coach.yaw;
        coach.scale = coach.scaleGoal = 1; coach.leg = 0;
        this.enter(coach, 'read', 1.5);
        this.snap(coach);
      } else { coach.scale = coach.scaleGoal = 0; coach.state = 'none'; }
      coach.lookX = look.x; coach.lookZ = look.z;
    }
    this.doorOpen = 0;
    this.apply();
  }

  private enter(p: Person, state: string, t0 = 0) {
    p.state = state; p.t = t0;
    const r = p.rng();
    switch (state) {
      case 'sit': p.dur = 5 + r * 5; break;
      case 'lace': p.dur = 4.5 + r * 3; break;
      case 'stand': case 'sitDown': p.dur = 1.1; break;
      case 'stretch': p.dur = 3 + r * 2; break;
      case 'gone': p.dur = 5 + r * 6; break;
      case 'read': p.dur = 3 + r * 2.5; break;
      case 'point': p.dur = 2.2 + r; break;
      case 'clap': p.dur = 1.6; break;
      default: p.dur = 1e9;
    }
    if (state === 'walkOut' || state === 'walkIn' || state === 'walk') { p.walkS = 0; p.cur[P_FWD] = 0; }
    if (state === 'sitDown') p.cur[P_FWD] = STAND_FWD;
  }

  /** Jumps the pose to its goal (a still room, or a new layout). */
  private snap(p: Person) { this.target(p, 0, 0); p.cur.set(p.goal); }

  // ---------------------------------------------------------------- the animation
  /** One step of the life. `still`: reduced motion, the people are posed once and stay. */
  tick(t: number, dt: number) {
    let doorWant = 0;
    for (const p of this.people) {
      if (p.state === 'none') continue;
      p.t += dt;
      this.advance(p, dt);
      this.target(p, t, dt);
      const k = 1 - Math.exp(-dt * (p.state.startsWith('walk') ? 14 : 5));
      for (let i = 0; i < NP; i++) p.cur[i] += (p.goal[i] - p.cur[i]) * k;
      // the turn, the shortest way round
      let dy = p.yawGoal - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      p.yaw += dy * (1 - Math.exp(-dt * 7));
      p.scale += (p.scaleGoal - p.scale) * (1 - Math.exp(-dt * 10));
      if (this.door && p.scale > 0.05) {
        const ddx = p.x - this.door.x, ddz = p.z - this.door.z;
        if (ddx * ddx + ddz * ddz < 1.6 * 1.6 && (p.state === 'walkOut' || p.state === 'walkIn')) doorWant = 1;
      }
    }
    this.doorOpen += (doorWant - this.doorOpen) * (1 - Math.exp(-dt * (doorWant ? 5 : 2.2)));
    this.apply();
  }

  /** Moves a person on along his walk and through his cycle of states. */
  private advance(p: Person, dt: number) {
    const done = p.t >= p.dur;
    if (p.kind === 'mate') {
      const st = p.stall!;
      // no more than one out of the room at a time, so the room never empties
      const canGo = !!p.out && !this.people.some(q => q !== p && (q.state === 'walkOut' || q.state === 'gone' || q.state === 'walkIn'));
      switch (p.state) {
        case 'sit': if (done) this.enter(p, p.rng() < 0.55 || !st.room ? 'lace' : 'stand'); break;
        case 'lace': if (done) this.enter(p, st.room && p.rng() < 0.7 ? 'stand' : 'sit'); break;
        case 'stand': if (done) this.enter(p, canGo && p.rng() < 0.6 ? 'walkOut' : 'stretch'); break;
        case 'stretch': if (done) this.enter(p, canGo && p.rng() < 0.5 ? 'walkOut' : 'sitDown'); break;
        case 'walkOut': this.walkOn(p, p.out, 'gone', dt); break;
        case 'gone': p.scaleGoal = 0; if (done) { this.enter(p, 'walkIn'); p.scale = 0; } break;
        case 'walkIn': this.walkOn(p, p.back, 'sitDown', dt); break;
        case 'sitDown': if (done) this.enter(p, 'sit'); break;
      }
      if (p.state === 'sit' || p.state === 'lace' || p.state === 'stand' || p.state === 'sitDown' || p.state === 'stretch') {
        p.x = st.x; p.z = st.z; p.yawGoal = st.yaw;   // the root sits on the bench; the pose's FWD moves him out
      }
    } else {
      switch (p.state) {
        case 'read': if (done) this.enter(p, p.rng() < 0.45 ? 'point' : p.loop.length ? 'walk' : 'clap'); break;
        case 'point': if (done) this.enter(p, p.loop.length ? 'walk' : 'read'); break;
        case 'clap': if (done) this.enter(p, 'read'); break;
        case 'walk': {
          const path = p.loop[p.leg % Math.max(1, p.loop.length)];
          if (!path) { this.enter(p, 'read'); break; }
          p.walkS += dt * 0.95;
          const s = Math.min(path.len, p.walkS);
          at(path, s); p.x = v3.x; p.z = v3.z;
          p.yawGoal = Math.atan2(dirX, dirZ);
          p.phase = p.walkS / 0.6 * Math.PI;
          if (s >= path.len) {
            p.leg++;
            p.yawGoal = Math.atan2(p.lookX - p.x, p.lookZ - p.z);
            this.enter(p, p.rng() < 0.3 ? 'clap' : 'read');
          }
          break;
        }
      }
    }
  }

  /** A team mate on his way to or from the door. */
  private walkOn(p: Person, path: Path | null, next: string, dt: number) {
    if (!path) { this.enter(p, next); return; }
    p.walkS += dt * 1.15;
    const s = Math.min(path.len, p.walkS);
    at(path, s); p.x = v3.x; p.z = v3.z;
    p.yawGoal = Math.atan2(dirX, dirZ);
    p.phase = p.walkS / 0.62 * Math.PI;
    if (p.state === 'walkOut') p.scaleGoal = s > path.len - 0.55 ? 0 : 1;
    if (p.state === 'walkIn') p.scaleGoal = s < 0.35 ? 0 : 1;
    if (s >= path.len) this.enter(p, next);
  }

  /** The pose each state wants (written into p.goal). */
  private target(p: Person, t: number, _dt: number) {
    const g = p.goal;
    const ph = p.seed;
    // standing at ease
    g[P_PEL] = 0.9; g[P_LEAN] = 0.02; g[P_TWIST] = 0; g[P_BEND] = 0; g[P_HY] = 0; g[P_HX] = 0;
    g[P_LUX] = 0; g[P_LUZ] = -0.1; g[P_LFX] = -0.15; g[P_RUX] = 0; g[P_RUZ] = 0.1; g[P_RFX] = -0.15;
    g[P_LTX] = 0; g[P_LSX] = 0; g[P_RTX] = 0; g[P_RSX] = 0; g[P_FWD] = 0;
    switch (p.state) {
      case 'sit': {
        sitPose(g);
        g[P_HY] = Math.sin(t * 0.37 + ph) * 0.55 + Math.sin(t * 0.13 + ph * 2) * 0.25; g[P_HX] = 0.05 + Math.sin(t * 0.5 + ph) * 0.08;
        if (Math.sin(t * 0.21 + ph * 5) > 0.55) {   // he talks to the man next to him, one hand going
          g[P_RUX] = -0.75; g[P_RFX] = -1.35 + Math.sin(t * 5.3) * 0.25; g[P_RUZ] = 0.25 + Math.sin(t * 3.1) * 0.1;
          g[P_HY] = Math.sin(ph) > 0 ? 0.7 : -0.7;
        }
        break;
      }
      case 'lace': {   // bent over his skates, the hands pulling the laces
        sitPose(g);
        g[P_LEAN] = 0.82; g[P_HX] = 0.45; g[P_HY] = Math.sin(t * 0.4 + ph) * 0.1;
        g[P_LUX] = -0.62 + Math.sin(t * 8.5 + ph) * 0.07; g[P_RUX] = -0.62 + Math.sin(t * 8.5 + ph + 2) * 0.07;
        g[P_LFX] = -0.25; g[P_RFX] = -0.25; g[P_LUZ] = 0.12 + Math.sin(t * 6 + ph) * 0.06; g[P_RUZ] = -0.12 - Math.sin(t * 6 + ph) * 0.06;
        g[P_RSX] = 1.75; g[P_RTX] = -1.35;   // one foot drawn in under him
        break;
      }
      case 'stand': case 'sitDown': {
        const k = ease(Math.min(1, p.t / p.dur));
        const up = p.state === 'stand' ? k : 1 - k;
        g[P_PEL] = lerp(SEAT_PEL, 0.9, up); g[P_LTX] = g[P_RTX] = lerp(-1.52, 0, up); g[P_LSX] = g[P_RSX] = lerp(1.45, 0, up);
        g[P_LEAN] = lerp(0.14, 0.02, up) + Math.sin(up * Math.PI) * 0.45;   // he leans forward to get up
        g[P_LUX] = g[P_RUX] = lerp(-0.42, 0, up); g[P_LFX] = g[P_RFX] = lerp(-0.95, -0.15, up);
        g[P_FWD] = up * STAND_FWD;
        break;
      }
      case 'stretch': {   // on his feet: arms up over his head, a twist, a bounce
        g[P_FWD] = STAND_FWD;
        const k = Math.min(1, p.t / 0.6);
        g[P_LUX] = g[P_RUX] = -2.75 * k + Math.sin(t * 1.7 + ph) * 0.12;
        g[P_LUZ] = -0.3 * k; g[P_RUZ] = 0.3 * k; g[P_LFX] = g[P_RFX] = -0.3;
        g[P_BEND] = Math.sin(t * 1.3 + ph) * 0.22 * k; g[P_TWIST] = Math.sin(t * 0.9 + ph) * 0.25;
        g[P_PEL] = 0.9 - Math.max(0, Math.sin(t * 2.6 + ph)) * 0.04; g[P_HX] = -0.15;
        break;
      }
      case 'walkOut': case 'walkIn': case 'walk': {
        walkPose(g, p.phase, p.kind === 'coach' ? 0.42 : 0.55);
        if (p.kind === 'coach') { g[P_RUX] = -0.35; g[P_RFX] = -1.25; g[P_HX] = 0.12; }   // the tablet held before him
        break;
      }
      case 'gone': g[P_FWD] = 0; break;
      case 'read': {   // the coach reads his tablet, now and then lifting his eyes to the room
        g[P_RUX] = -0.55; g[P_RFX] = -1.45; g[P_RUZ] = 0.05; g[P_LUX] = -0.1; g[P_LFX] = -0.3;
        g[P_HX] = Math.sin(t * 0.45 + ph) > 0.4 ? 0.05 : 0.42; g[P_HY] = Math.sin(t * 0.3 + ph) * 0.2;
        g[P_LTX] = 0.06; g[P_RTX] = -0.04; g[P_LEAN] = 0.05;
        break;
      }
      case 'point': {   // he points at the lockers: «you, get ready»
        const k = Math.min(1, p.t / 0.4);
        g[P_LUX] = -1.45 * k; g[P_LUZ] = -0.3 * k + Math.sin(t * 2.2) * 0.05; g[P_LFX] = -0.12;
        g[P_RUX] = -0.3; g[P_RFX] = -1.2; g[P_HY] = 0.25 + Math.sin(t * 0.8) * 0.1; g[P_TWIST] = 0.18;
        break;
      }
      case 'clap': {   // claps twice: «let's go»
        g[P_LUX] = g[P_RUX] = -1.0; g[P_LFX] = g[P_RFX] = -0.9;
        const c = Math.abs(Math.sin(p.t * 9));
        g[P_LUZ] = 0.45 - 0.35 * c; g[P_RUZ] = -0.45 + 0.35 * c; g[P_HX] = -0.1;
        break;
      }
    }
  }

  /** Writes the poses into the bones and the shadows. */
  private apply() {
    const { w, d } = this.room;
    void w; void d;
    let pi = 0;
    for (const p of this.people) {
      const b = p.b, c = p.cur;
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      const sc = p.state === 'none' ? 0 : Math.max(0.0001, p.scale);
      b[ROOT].position.set(p.x + fx * c[P_FWD], 0, p.z + fz * c[P_FWD]);
      b[ROOT].rotation.set(0, p.yaw, 0);
      b[ROOT].scale.setScalar(sc);
      b[PELVIS].position.y = c[P_PEL];
      b[SPINE].rotation.set(c[P_LEAN], c[P_TWIST], c[P_BEND]);
      b[HEAD].rotation.set(c[P_HX] - c[P_LEAN] * 0.5, c[P_HY], 0);
      b[L_UP].rotation.set(c[P_LUX], 0, c[P_LUZ]); b[L_FORE].rotation.set(c[P_LFX], 0, 0);
      b[R_UP].rotation.set(c[P_RUX], 0, c[P_RUZ]); b[R_FORE].rotation.set(c[P_RFX], 0, 0);
      b[L_THIGH].rotation.set(c[P_LTX] - c[P_LEAN] * 0.0, 0, 0); b[L_SHIN].rotation.set(c[P_LSX], 0, 0);
      b[R_THIGH].rotation.set(c[P_RTX], 0, 0); b[R_SHIN].rotation.set(c[P_RSX], 0, 0);
      // the shadow
      const r = 0.34 * sc, x = b[ROOT].position.x, z = b[ROOT].position.z, y = 0.008, o = pi * 18;
      const q = this.blobPos;
      q[o] = x - r; q[o + 1] = y; q[o + 2] = z - r; q[o + 3] = x - r; q[o + 4] = y; q[o + 5] = z + r; q[o + 6] = x + r; q[o + 7] = y; q[o + 8] = z + r;
      q[o + 9] = x - r; q[o + 10] = y; q[o + 11] = z - r; q[o + 12] = x + r; q[o + 13] = y; q[o + 14] = z + r; q[o + 15] = x + r; q[o + 16] = y; q[o + 17] = z - r;
      pi++;
    }
    (this.blobGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    if (this.door) this.door.pivot.rotation.y = this.door.base + this.door.sign * ease(Math.min(1, this.doorOpen)) * 1.45;
  }

  /** Where everybody is (for the QA readout): state names. */
  states() { return this.people.map(p => p.state).join(','); }

  dispose() {
    for (const me of this.meshes) me.geometry.dispose();
    this.blobGeo.dispose();
    this.skeleton?.dispose();
    this.group.clear();
  }
}

/** Seated on the bench: thighs forward, shins down, hands on the knees. */
function sitPose(g: Float32Array) {
  g[P_PEL] = SEAT_PEL; g[P_LTX] = g[P_RTX] = -1.52; g[P_LSX] = g[P_RSX] = 1.45; g[P_LEAN] = 0.14;
  g[P_LUX] = g[P_RUX] = -0.42; g[P_LFX] = g[P_RFX] = -0.95; g[P_LUZ] = -0.05; g[P_RUZ] = 0.05;
}
/** A step of the walk at phase `ph`: legs and arms swinging opposite, the knee bending as the foot comes through. */
function walkPose(g: Float32Array, ph: number, stride: number) {
  const s = Math.sin(ph), c = Math.cos(ph);
  g[P_LTX] = -stride * s; g[P_RTX] = stride * s;
  g[P_LSX] = 0.15 + 0.55 * Math.max(0, -Math.sin(ph - 0.9)); g[P_RSX] = 0.15 + 0.55 * Math.max(0, Math.sin(ph - 0.9));
  g[P_LUX] = stride * 0.8 * s; g[P_RUX] = -stride * 0.8 * s; g[P_LFX] = g[P_RFX] = -0.35;
  g[P_PEL] = 0.9 + 0.03 * Math.abs(c) - 0.015; g[P_TWIST] = 0.1 * s; g[P_LEAN] = 0.06;
}

// ---------------------------------------------------------------- paths on the grid
/** The cells (their centres, as x, z pairs) from the cell of (ax, az) to the cell of (bx, bz), straightened where the
 *  way is clear; null when there is no way. The start and end cells may be taken (a stall's front, a doorway). */
function findPath(free: (cx: number, cz: number) => boolean, w: number, d: number, ax: number, az: number, bx: number, bz: number): number[] | null {
  const cl = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
  const s = cl(az, d) * w + cl(ax, w), e = cl(bz, d) * w + cl(bx, w);
  const prev = new Int32Array(w * d).fill(-1);
  const q = new Int32Array(w * d); let qh = 0, qt = 0;
  q[qt++] = s; prev[s] = s;
  const ok = (cx: number, cz: number, i: number) => i === e || free(cx, cz);
  while (qh < qt) {
    const i = q[qh++];
    if (i === e) break;
    const cx = i % w, cz = (i - cx) / w;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= d) continue;
      const ni = nz * w + nx;
      if (prev[ni] >= 0 || !ok(nx, nz, ni)) continue;
      if (dx && dz && (!ok(cx + dx, cz, cz * w + cx + dx) || !ok(cx, cz + dz, (cz + dz) * w + cx))) continue;   // no cutting corners
      prev[ni] = i; q[qt++] = ni;
    }
  }
  if (prev[e] < 0) return null;
  const cells: number[] = [];
  for (let i = e; i !== s; i = prev[i]) cells.push(i);
  cells.reverse();
  // straighten: keep a cell only when the line past it would cross a taken cell
  const pts: number[] = [];
  let lx = ax, lz = az;
  const clear = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2);
    for (let k = 1; k < n; k++) {
      const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n;
      for (const [ox, oz] of [[0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) {
        const cx = Math.floor(x + ox), cz = Math.floor(z + oz), i = cz * w + cx;
        if (i !== s && i !== e && !free(cx, cz)) return false;
      }
    }
    return true;
  };
  for (let k = 0; k < cells.length - 1; k++) {
    const nxt = cells[k + 1], nx = (nxt % w) + 0.5, nz = Math.floor(nxt / w) + 0.5;
    if (!clear(lx, lz, nx, nz)) { const c = cells[k]; lx = (c % w) + 0.5; lz = Math.floor(c / w) + 0.5; pts.push(lx, lz); }
  }
  return pts;
}
function nearestFree(free: (cx: number, cz: number) => boolean, w: number, d: number, x: number, z: number): [number, number] | null {
  let best: [number, number] | null = null, bd = 1e9;
  for (let cz = 0; cz < d; cz++) for (let cx = 0; cx < w; cx++) {
    if (!free(cx, cz)) continue;
    // keep a step away from the walls, the coach walks the middle
    const edge = cx === 0 || cz === 0 || cx === w - 1 || cz === d - 1 ? 1.5 : 0;
    const dd = Math.hypot(cx + 0.5 - x, cz + 0.5 - z) + edge;
    if (dd < bd) { bd = dd; best = [cx, cz]; }
  }
  return best;
}
function toPath(pts: number[]): Path {
  const n = pts.length / 2;
  const x = new Float32Array(n), z = new Float32Array(n), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = pts[i * 2]; z[i] = pts[i * 2 + 1]; if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); }
  return { x, z, s, len: s[n - 1] };
}
let dirX = 0, dirZ = 1;
/** The point at distance s along a path, into v3 (x, z; y = 1), and its direction into dirX / dirZ. */
function at(p: Path, s: number) {
  const n = p.x.length;
  let i = 1;
  while (i < n - 1 && p.s[i] < s) i++;
  const s0 = p.s[i - 1], s1 = p.s[i], k = s1 > s0 ? Math.min(1, Math.max(0, (s - s0) / (s1 - s0))) : 1;
  v3.set(p.x[i - 1] + (p.x[i] - p.x[i - 1]) * k, 1, p.z[i - 1] + (p.z[i] - p.z[i - 1]) * k);
  const dx = p.x[i] - p.x[i - 1], dz = p.z[i] - p.z[i - 1], l = Math.hypot(dx, dz);
  if (l > 1e-4) { dirX = dx / l; dirZ = dz / l; }
}

// ---------------------------------------------------------------- the team door
/** Where the door goes: the first wall span (left wall near the front, back wall near the right, then the others) that no
 *  wall thing covers and whose floor cell inside is free. */
export function placeDoor(room: { w: number; d: number }, wallSpans: { wall: Side; a: number; b: number }[], blocked: Uint8Array): CrewDoor | null {
  const { w, d } = room;
  const W = 1.1;
  const order: [Side, number, number][] = [['left', d - 1.45, -1], ['back', w - 1.45, -1], ['right', 0.35, 1], ['front', 0.35, 1], ['left', 0.35, 1], ['back', 0.35, 1]];
  for (const [wall, start, dir] of order) {
    const len = wall === 'back' || wall === 'front' ? w : d;
    for (let at = start; at >= 0.3 && at + W <= len - 0.3; at += dir * 0.5) {
      if (wallSpans.some(s => s.wall === wall && s.a < at + W + 0.1 && s.b > at - 0.1)) continue;
      const mid = Math.floor(at + W / 2);
      const [cx, cz] = wall === 'back' ? [mid, 0] : wall === 'front' ? [mid, d - 1] : wall === 'left' ? [0, mid] : [w - 1, mid];
      if (blocked[cz * w + cx]) continue;
      return { wall, at, width: W };
    }
  }
  return null;
}

/** The door's still parts in room space (per material, to merge with its wall) and the leaf on its hinge (kept apart,
 *  it swings). `sign` is the leaf's opening direction for the pivot's y turn. */
export function buildDoor(door: CrewDoor, room: { w: number; d: number }, mats: MatBank, tex: THREE.Texture, c1: string) {
  const { w, d } = room;
  const H = 2.15, W = door.width;
  const collapse = (mt: THREE.Material) => mats.collapse(mt);
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  // the wall's frame: x along the wall from its start, the room on +z
  const frame = new THREE.Matrix4();
  const rot = door.wall === 'back' ? 0 : door.wall === 'left' ? Math.PI / 2 : door.wall === 'front' ? Math.PI : -Math.PI / 2;
  const mid = door.at + W / 2;
  const [px, pz] = door.wall === 'back' ? [mid, 0] : door.wall === 'front' ? [w - mid, d] : door.wall === 'left' ? [0, d - mid] : [w, mid];
  // along the left wall the wall frame's +x runs to -z and along the front to -x: the door's centre is mapped back
  const [cx, cz] = door.wall === 'back' ? [mid, 0] : door.wall === 'front' ? [mid, d] : door.wall === 'left' ? [0, mid] : [w, mid];
  void px; void pz;
  frame.makeRotationY(rot).setPosition(cx, 0, cz);
  const m4 = new THREE.Matrix4();
  const add = (g: THREE.BufferGeometry, mt: THREE.Material, x: number, y: number, z: number) => {
    const c = collapse(mt);
    const out = plainGeometry(g, m4.makeTranslation(x, y, z).premultiply(frame), c.color);
    g.dispose();
    const l = parts.get(c.mat) ?? []; l.push(out); parts.set(c.mat, l);
  };
  const trim = mats.std(0xd9dde3, 0.35, 0.6), dark = mats.std(0x0c0e12, 0.9, 0);
  // the frame: two jambs and the head, a threshold
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.09, H + 0.08, 0.07), trim, s * (W / 2 + 0.045), (H + 0.08) / 2, 0.035);
  add(new THREE.BoxGeometry(W + 0.18, 0.09, 0.07), trim, 0, H + 0.045, 0.035);
  add(new THREE.BoxGeometry(W, 0.012, 0.12), dark, 0, 0.006, 0.06);
  // the tunnel seen through the door and the sign over it: one picture (the door atlas)
  const pic = mats.basic('door', tex);
  const tunnel = new THREE.PlaneGeometry(W, H);
  const uv = tunnel.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5);
  add(tunnel, pic, 0, H / 2, 0.004);
  const sign = new THREE.PlaneGeometry(0.9, 0.34);
  const su = sign.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < su.count; i++) su.setXY(i, 0.5 + su.getX(i) * 0.5, 0.8125 + su.getY(i) * 0.1875);
  add(sign, pic, 0, H + 0.34, 0.012);
  add(new THREE.BoxGeometry(0.98, 0.42, 0.03), mats.std(0x15171b, 0.5, 0.2), 0, H + 0.13, -0.004);
  const merged = new Map<THREE.Material, THREE.BufferGeometry>();
  for (const [mt, list] of parts) {
    const g = list.length === 1 ? list[0] : mergeList(list);
    if (g) merged.set(mt, g);
  }
  // the leaf: hinged on the jamb at the wall's -x end, it swings into the room
  const pivot = new THREE.Group();
  pivot.position.set(-W / 2, 0, 0.02).applyMatrix4(frame);
  pivot.rotation.y = rot;
  const leafParts: THREE.BufferGeometry[] = [];
  const leafM = new THREE.Matrix4();
  const leafAdd = (g: THREE.BufferGeometry, mt: THREE.Material, x: number, y: number, z: number) => {
    const c = collapse(mt);
    leafParts.push(plainGeometry(g, leafM.makeTranslation(x, y, z), c.color)); g.dispose();
    return c.mat;
  };
  const vcMat = leafAdd(new THREE.BoxGeometry(W - 0.02, H - 0.02, 0.045), mats.std(new THREE.Color(c1).multiplyScalar(0.55).getHex(), 0.5, 0.1), W / 2, H / 2, 0.025);
  leafAdd(new THREE.BoxGeometry(W - 0.2, 0.22, 0.05), mats.std(0xc9ced6, 0.3, 0.8), W / 2, 0.16, 0.027);   // the kick plate
  leafAdd(new THREE.BoxGeometry(0.035, 0.32, 0.06), mats.std(0xdfe5ea, 0.2, 0.9), W - 0.12, 1.05, 0.06);   // the push bar
  leafAdd(new THREE.BoxGeometry(W - 0.3, 0.5, 0.05), mats.std(0x1b1d21, 0.3, 0.3), W / 2, 1.55, 0.027);   // a dark glass panel
  const leafGeo = mergeList(leafParts)!;
  const leaf = new THREE.Mesh(leafGeo, vcMat);
  pivot.add(leaf);
  return { parts: merged, pivot, sign: -1 };
}
function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  if (!n) return null;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color'] as const) {
    if (!list[0].attributes[name]) continue;
    const size = list[0].attributes[name].itemSize;
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const g of list) { const a = g.attributes[name]; if (a) arr.set(a.array as Float32Array, o); o += g.attributes.position.count * size; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  list.forEach(g => g.dispose());
  return out;
}
