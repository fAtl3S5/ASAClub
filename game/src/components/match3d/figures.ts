// The skaters of the match: twelve players and a referee drawn as eleven instanced meshes (one per body part for all of
// them), in the look of the locker room's kit figure (shaped jersey with a yoke and a hem stripe, padded pants, socks
// with a stripe, gloves, skates, a helmet with a cage, a stick) at about a tenth of its triangles. There is no scene
// graph per player: every frame a small solver poses each one from the match state (two-bone legs to feet that stay on
// the ice, arms to the hands on the stick, the stick's blade on the ice) and writes the matrices straight into the
// instance buffers.
import * as THREE from 'three';
import { PartBuilder, V3, canvas2d, canvasTexture, lin, luma, mixRgb, tintPatch } from './geo';
import { PS } from './arena';
import type { TeamLook } from './types';
import * as S from './state';

const N = S.N;
// Math.hypot allocates on every call in V8; this does not (the match runs it hundreds of times a frame)
const hyp = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);
const THIGH = 0.44, SHIN = 0.42, UPPER = 0.29, FORE = 0.31, STICK = 1.42, ANKLE = 0.17;

function parts() {
  const black: V3 = lin('#14161b'), steel: V3 = lin('#cfd6dd'), skin: V3 = lin('#dcae90'), grey: V3 = lin('#8e98a6'), white: V3 = lin('#eef1f5'), tape: V3 = lin('#f1f1ee');
  const b = () => new PartBuilder();
  const trunk = b();
  trunk.loft([{ y: -0.36, rx: 0.2, rz: 0.15, tint: 3 }, { y: -0.2, rx: 0.235, rz: 0.175, tint: 3 }, { y: -0.03, rx: 0.22, rz: 0.16, tint: 3 }], 10, false, true);
  trunk.loft([{ y: -0.08, rx: 0.225, rz: 0.165, tint: 2 }, { y: -0.02, rx: 0.225, rz: 0.165, tint: 1 }, { y: 0.3, rx: 0.24, rz: 0.165, tint: 1 }, { y: 0.42, rx: 0.275, rz: 0.17, tint: 2 },
    { y: 0.53, rx: 0.25, rz: 0.145, tint: 2 }, { y: 0.585, rx: 0.1, rz: 0.09, tint: 2 }], 12, true, false);
  const head = b();
  head.loft([{ y: -0.03, rx: 0.06, rz: 0.06, tint: 0, color: skin }, { y: 0.06, rx: 0.058, rz: 0.058, tint: 0, color: skin }], 6, false, false);
  head.blob(0, 0.13, 0.012, 0.092, 0.105, 0.098, 0, skin, 10, 5, -0.9);
  head.blob(0, 0.15, -0.008, 0.118, 0.118, 0.13, 3, undefined, 10, 5, -0.12);
  head.box(0, 0.105, 0.118, 0.15, 0.1, 0.012, 0, grey);                 // the cage
  head.box(0, 0.165, 0.112, 0.2, 0.025, 0.04, 3);                       // the helmet's brow
  for (const s of [-1, 1]) head.box(s * 0.105, 0.1, 0.02, 0.02, 0.09, 0.09, 3);   // ear guards
  const upper = b();
  upper.blob(0, 0, 0, 0.105, 0.085, 0.11, 2, undefined, 8, 3, -0.2);    // the shoulder cap
  upper.loft([{ y: 0.02, rx: 0.088, rz: 0.09, tint: 1 }, { y: -0.17, rx: 0.08, rz: 0.08, tint: 2 }, { y: -0.215, rx: 0.08, rz: 0.08, tint: 1 }, { y: -UPPER - 0.02, rx: 0.076, rz: 0.076, tint: 1 }], 8, false, true);
  const fore = b();
  fore.loft([{ y: 0.03, rx: 0.08, rz: 0.08, tint: 1 }, { y: -0.15, rx: 0.066, rz: 0.066, tint: 2 }, { y: -0.19, rx: 0.085, rz: 0.08, tint: 3 }, { y: -0.3, rx: 0.08, rz: 0.07, tint: 3 }, { y: -0.39, rx: 0.06, rz: 0.055, tint: 3 }], 8, true, true);
  const thigh = b();
  thigh.loft([{ y: 0.05, rx: 0.125, rz: 0.13, tint: 3 }, { y: -0.29, rx: 0.115, rz: 0.115, tint: 3 }, { y: -0.29, rx: 0.09, rz: 0.09, tint: 1 }, { y: -THIGH - 0.03, rx: 0.088, rz: 0.092, tint: 1 }], 8, true, true);
  const shin = b();
  shin.loft([{ y: 0.05, rx: 0.092, rz: 0.1, z: 0.012, tint: 1 }, { y: -0.1, rx: 0.086, rz: 0.092, z: 0.012, tint: 2 }, { y: -0.17, rx: 0.082, rz: 0.088, z: 0.01, tint: 1 }, { y: -SHIN + 0.04, rx: 0.062, rz: 0.066, tint: 1 }], 8, true, true);
  const skate = b();
  skate.loft([{ y: 0.065, rx: 0.052, rz: 0.13, z: 0.035, tint: 0, color: black }, { y: 0.15, rx: 0.05, rz: 0.1, z: 0.015, tint: 0, color: black }, { y: 0.24, rx: 0.058, rz: 0.066, z: -0.012, tint: 0, color: black }], 8, true, true);
  skate.box(0, 0.045, 0.03, 0.03, 0.045, 0.25, 0, white);
  skate.box(0, 0.012, 0.03, 0.01, 0.026, 0.29, 0, steel);
  const stick = b();
  stick.box(0, STICK / 2, 0, 0.03, STICK, 0.024, 0, black);
  stick.box(0, STICK - 0.07, 0, 0.036, 0.14, 0.03, 0, tape);
  const blade = b();
  blade.box(0, 0.036, 0.14, 0.014, 0.07, 0.3, 0, black);
  blade.box(0, 0.036, 0.2, 0.017, 0.072, 0.15, 0, tape);
  const gpad = b();
  gpad.box(0, -0.14, 0.055, 0.28, 0.74, 0.14, 0, white);
  gpad.box(0, -0.02, 0.058, 0.285, 0.07, 0.142, 1);
  gpad.box(0, -0.34, 0.058, 0.285, 0.05, 0.142, 2);
  return { trunk, head, upper, fore, thigh, shin, skate, stick, blade, gpad };
}

export type Figures = {
  group: THREE.Group; head: Float32Array;          // world position of each head (for the name tag)
  setNumber(i: number, n: number): void;
  update(P: Float32Array, G: Float64Array): void;
  triangles: number;
  dispose(): void;
};

/** A dark shade for the pants, helmet and gloves that goes with the kit. */
function third(c1: V3, c2: V3): V3 {
  const l2 = luma(c2);
  if (l2 < 0.12 && hyp(c1[0] - c2[0], c1[1] - c2[1], c1[2] - c2[2]) > 0.12) return c2;
  return luma(c1) < 0.1 ? mixRgb(c1, [0, 0, 0], 0.35) : mixRgb(c1, [0, 0, 0], 0.72);
}

export function teamColours(home: TeamLook, away: TeamLook): { c1: V3; c2: V3; c3: V3; text: string }[] {
  const h1 = lin(home.color1), h2 = lin(home.color2);
  let a1 = lin(away.color1), a2 = lin(away.color2);
  // the visitors wear white when their colour is too close to the hosts'
  if (hyp(h1[0] - a1[0], h1[1] - a1[1], h1[2] - a1[2]) < 0.22) { a2 = a1; a1 = lin('#eef1f5'); }
  const fix = (c1: V3, c2: V3) => {
    if (hyp(c1[0] - c2[0], c1[1] - c2[1], c1[2] - c2[2]) < 0.1) c2 = luma(c1) > 0.3 ? mixRgb(c1, [0, 0, 0], 0.7) : lin('#eef1f5');
    return { c1, c2, c3: third(c1, c2), text: luma(c1) > 0.35 ? '#10131a' : '#ffffff' };
  };
  return [fix(h1, h2), fix(a1, a2), { c1: lin('#f2f2f0'), c2: lin('#15171c'), c3: lin('#15171c'), text: '#000000' }];
}

export function buildFigures(home: TeamLook, away: TeamLook, sizes?:Float32Array): Figures {
  const group = new THREE.Group();
  const P0 = parts();
  const cols = teamColours(home, away);
  const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [], texs: THREE.Texture[] = [];
  const mat = tintPatch(new THREE.MeshLambertMaterial(), 'fig'); mats.push(mat);
  let triangles = 0;
  const inst = (pb: PartBuilder, per: number, count = N * per, owner?: (k: number) => number) => {
    const g = pb.build(); geos.push(g);
    const c1 = new Float32Array(count * 3), c2 = new Float32Array(count * 3), c3 = new Float32Array(count * 3);
    for (let k = 0; k < count; k++) { const c = cols[S.team(owner ? owner(k) : Math.floor(k / per))]; c1.set(c.c1, k * 3); c2.set(c.c2, k * 3); c3.set(c.c3, k * 3); }
    g.setAttribute('iC1', new THREE.InstancedBufferAttribute(c1, 3)); g.setAttribute('iC2', new THREE.InstancedBufferAttribute(c2, 3)); g.setAttribute('iC3', new THREE.InstancedBufferAttribute(c3, 3));
    const m = new THREE.InstancedMesh(g, mat, count);
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m); triangles += pb.triangles * count;
    return m;
  };
  const mTrunk = inst(P0.trunk, 1), mHead = inst(P0.head, 1), mUpper = inst(P0.upper, 2), mFore = inst(P0.fore, 2), mThigh = inst(P0.thigh, 2), mShin = inst(P0.shin, 2),
    mSkate = inst(P0.skate, 2), mStick = inst(P0.stick, 1), mBlade = inst(P0.blade, 1), mPad = inst(P0.gpad, 1, 4, k => (k < 2 ? 5 : 11));
  const aTrunk = mTrunk.instanceMatrix.array as Float32Array, aHead = mHead.instanceMatrix.array as Float32Array, aUpper = mUpper.instanceMatrix.array as Float32Array,
    aFore = mFore.instanceMatrix.array as Float32Array, aThigh = mThigh.instanceMatrix.array as Float32Array, aShin = mShin.instanceMatrix.array as Float32Array,
    aSkate = mSkate.instanceMatrix.array as Float32Array, aStick = mStick.instanceMatrix.array as Float32Array, aBlade = mBlade.instanceMatrix.array as Float32Array, aPad = mPad.instanceMatrix.array as Float32Array;
  const all = [mTrunk, mHead, mUpper, mFore, mThigh, mShin, mSkate, mStick, mBlade, mPad];

  // ---- numbers: one atlas, two quads a player (back and chest), their corners written each frame ----
  const CELL = 64, atlas = canvas2d(CELL * 8, CELL * 2), atlasTex = canvasTexture(atlas.c, 4); texs.push(atlasTex);
  const nGeo = new THREE.BufferGeometry(); geos.push(nGeo);
  const NQ = S.NUMS;
  const nPos = new Float32Array(NQ * 2 * 4 * 3), nUv = new Float32Array(NQ * 2 * 4 * 2), nIdx = new Uint16Array(NQ * 2 * 6);
  for (let i = 0; i < NQ; i++) for (let f = 0; f < 2; f++) {
    const q = i * 2 + f, u0 = (i % 8) / 8, u1 = u0 + 1 / 8, v1 = 1 - Math.floor(i / 8) / 2, v0 = v1 - 0.5;
    nUv.set([u0, v0, u1, v0, u1, v1, u0, v1], q * 8);
    nIdx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
  }
  const nPosAttr = new THREE.BufferAttribute(nPos, 3); nPosAttr.setUsage(THREE.DynamicDrawUsage);
  nGeo.setAttribute('position', nPosAttr); nGeo.setAttribute('uv', new THREE.BufferAttribute(nUv, 2)); nGeo.setIndex(new THREE.BufferAttribute(nIdx, 1));
  const nMat = new THREE.MeshBasicMaterial({ map: atlasTex, transparent: true, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.push(nMat);
  const nMesh = new THREE.Mesh(nGeo, nMat); nMesh.frustumCulled = false; nMesh.matrixAutoUpdate = false; group.add(nMesh);
  const numbers = new Int16Array(NQ).fill(-1);
  const setNumber = (slot: number, n: number) => {
    if (slot < 0 || slot >= S.N || slot === S.REF) return;
    const i = S.numSlot(slot);
    if (numbers[i] === n) return;
    numbers[i] = n;
    const g = atlas.g, x = (i % 8) * CELL, y = Math.floor(i / 8) * CELL;
    g.clearRect(x, y, CELL, CELL);
    g.font = '700 54px Oswald, Arial Narrow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = cols[S.team(slot)].text;
    g.fillText(String(n), x + CELL / 2, y + CELL / 2 + 3, CELL - 6);
    atlasTex.needsUpdate = true;
  };

  // ---- soft shadows under the skaters and the puck ----
  const sh = canvas2d(64, 64);
  { const gr = sh.g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(10,20,45,0.5)'); gr.addColorStop(0.6, 'rgba(10,20,45,0.22)'); gr.addColorStop(1, 'rgba(10,20,45,0)'); sh.g.fillStyle = gr; sh.g.fillRect(0, 0, 64, 64); }
  const shTex = canvasTexture(sh.c); texs.push(shTex);
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2); geos.push(shGeo);
  const shMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }); mats.push(shMat);
  const mShadow = new THREE.InstancedMesh(shGeo, shMat, N + 1); mShadow.frustumCulled = false; mShadow.matrixAutoUpdate = false; mShadow.renderOrder = 1; mShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mShadow);
  const aShadow = mShadow.instanceMatrix.array as Float32Array;
  triangles += (N + 1) * 2 + 48;

  // ---- the solver ----
  const root = new THREE.Matrix4(), loc = new THREE.Matrix4(), trunk = new THREE.Matrix4(), tmp = new THREE.Matrix4(), out = new THREE.Matrix4();
  const vS = new THREE.Vector3(), vT = new THREE.Vector3(), vJ = new THREE.Vector3(), vP = new THREE.Vector3(), vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3(),
    vHint = new THREE.Vector3(), vBlade = new THREE.Vector3(), vTop = new THREE.Vector3(), vLow = new THREE.Vector3(), vDir = new THREE.Vector3(), vHip = new THREE.Vector3(), vFoot = new THREE.Vector3(),
    vAim = new THREE.Vector3(), vHand = new THREE.Vector3(), vIk = new THREE.Vector3();
  const head = new Float32Array(N * 3);
  const FWD = new THREE.Vector3(0, 0, 1);

  /** A part whose geometry runs from its origin down -y: placed from a to b, its front towards hint. */
  const seg = (arr: Float32Array, k: number, a: THREE.Vector3, b: THREE.Vector3, hint: THREE.Vector3, len: number, wide = 1, deep = 1) => {
    vY.subVectors(a, b); const l = vY.length() || 1e-4; vY.multiplyScalar(1 / l);
    vX.crossVectors(vY, hint); if (vX.lengthSq() < 1e-6) vX.set(1, 0, 0); vX.normalize();
    vZ.crossVectors(vX, vY);
    const sy = l / len;
    loc.set(vX.x * wide, vY.x * sy, vZ.x * deep, a.x, vX.y * wide, vY.y * sy, vZ.y * deep, a.y, vX.z * wide, vY.z * sy, vZ.z * deep, a.z, 0, 0, 0, 1);
    out.multiplyMatrices(root, loc); out.toArray(arr, k * 16);
  };
  /** Two-bone solve: the joint between a and target t with lengths l1, l2, bending towards pole. Result in vJ. */
  const ik = (a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) => {
    vIk.subVectors(t, a); let dist = vIk.length() || 1e-4; vIk.multiplyScalar(1 / dist);
    dist = Math.min(dist, (l1 + l2) * 0.999);
    const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    vP.copy(pole).addScaledVector(vIk, -pole.dot(vIk)); if (vP.lengthSq() < 1e-6) vP.set(0, 0, 1); vP.normalize();
    vJ.copy(a).addScaledVector(vIk, along).addScaledVector(vP, h);
  };
  const put = (arr: Float32Array, k: number) => { out.multiplyMatrices(root, loc); out.toArray(arr, k * 16); };
  const sm = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  aShadow.fill(0);
  const shadowAt = (k: number, r: number, x: number, z: number, y: number) => { const q = k * 16; aShadow[q] = r; aShadow[q + 5] = 1; aShadow[q + 10] = r; aShadow[q + 12] = x; aShadow[q + 13] = y; aShadow[q + 14] = z; aShadow[q + 15] = 1; };
  const update = (P: Float32Array, Gl: Float64Array) => {
    for (let i = 0; i < N; i++) {
      const o = i * S.STRIDE, goalie = S.role(i) === 5, isRef = i === S.REF;
      const x = P[o + S.X], z = P[o + S.Z], yaw = P[o + S.YAW], act = P[o + S.ACT];
      const ap = P[o + S.ACTD] > 0 ? Math.min(1, P[o + S.ACTT] / P[o + S.ACTD]) : 1;
      const sx = S.stickSide(i), amp = P[o + S.AMP], ph = P[o + S.PHASE];
      let pitch = P[o + S.PITCH], roll = P[o + S.ROLL], twist = 0, yOff = P[o + S.YOFF];
      let crouch = goalie ? 0.75 : 0.35 + amp * 0.3;
      let pelvisY = -1, headPitch = 0, feetWide = goalie ? 0.33 : 0.15, feetZ = 0, toeOut = goalie ? 0.35 : 0.1, kneeIn = 0;
      let celeb = 0, bf = 0;      // arms-up and butterfly blends
      if (act === S.A_FACEOFF) { crouch = 1; pitch = 0.78; feetWide = 0.3; }
      else if (act === S.A_SIT) { pelvisY = 0.62; pitch = 0.12; feetZ = 0.28; }
      else if (act === S.A_CELEB) { celeb = sm(Math.min(1, P[o + S.ACTT] * 3)); pitch *= 1 - celeb * 0.8; crouch *= 1 - celeb * 0.6; yOff += Math.abs(Math.sin(P[o + S.ACTT] * 7)) * 0.07 * celeb; }
      else if (act === S.A_SAD) { pitch = 0.5; headPitch = 0.45; }
      else if (act === S.A_HITGIVE) { const k = Math.sin(ap * Math.PI); roll += sx * 0 + k * 0.35; pitch += k * 0.25; twist = k * 0.4; }
      else if (act === S.A_HITTAKE) { const k = Math.sin(Math.min(1, ap * 1.4) * Math.PI); roll -= k * 0.45; pitch -= k * 0.3; }
      else if (act === S.A_BUTTERFLY) { bf = sm(ap < 0.25 ? ap / 0.25 : ap > 0.8 ? (1 - ap) / 0.2 : 1); }
      else if (act === S.A_GLOVE) { bf = 0.45 * sm(ap < 0.25 ? ap / 0.25 : ap > 0.8 ? (1 - ap) / 0.2 : 1); }
      else if (act === S.A_BLOCKER) { bf = 0.3 * sm(ap < 0.25 ? ap / 0.25 : ap > 0.8 ? (1 - ap) / 0.2 : 1); }
      else if (act === S.A_BLOCK) { const k = sm(ap < 0.12 ? ap / 0.12 : ap > 0.75 ? (1 - ap) / 0.25 : 1); bf = 0.85 * k; pitch += 0.3 * k; }
      let shootK = 0, shootP = 0;
      const slap = act === S.A_SLAP ? 1 : 0;
      if (act === S.A_SHOOT || act === S.A_PASS || act === S.A_SLAP || act === S.A_POKE) {
        shootP = ap; shootK = act === S.A_SHOOT || slap ? 1 : act === S.A_PASS ? 0.55 : 0.35;
        twist = (ap < 0.5 ? -sm(ap / 0.5) : -1 + 2 * sm((ap - 0.5) / 0.3)) * (0.5 + slap * 0.3) * shootK * sx; pitch += (0.12 + slap * 0.1) * shootK;
      }
      const back = P[o + S.BACK] > 0;
      if (pelvisY < 0) pelvisY = 0.93 - 0.17 * crouch;
      if (bf > 0) { pelvisY += (0.5 - pelvisY) * bf; pitch += (0.12 - pitch) * bf; feetWide += (0.6 - feetWide) * bf; feetZ -= 0.14 * bf; toeOut += (1.25 - toeOut) * bf; kneeIn = bf; }

      const c = Math.cos(yaw), s = Math.sin(yaw);
      root.set(c * PS, 0, s * PS, x, 0, PS, 0, yOff * PS, -s * PS, 0, c * PS, z, 0, 0, 0, 1);
      if(sizes){const w=sizes[2*i]||1,h=sizes[2*i+1]||1;root.scale(vS.set(w,h,w))}
      if(act===S.A_HITTAKE){
        const fall=sm(Math.min(1,Math.max(0,(ap-.2)*2)))*sm(Math.max(0,(1-ap)*5))
        root.multiply(tmp.makeRotationX(-fall*.94))
      }
      if(celeb>0 && (i%3===1))root.multiply(tmp.makeRotationY(celeb*.6))
      // the trunk
      trunk.makeTranslation(0, pelvisY, 0);
      if (twist) trunk.multiply(tmp.makeRotationY(twist));
      if (roll) trunk.multiply(tmp.makeRotationZ(roll));
      trunk.multiply(tmp.makeRotationX(pitch));
      out.multiplyMatrices(root, trunk); out.toArray(aTrunk, i * 16);
      // the numbers on the back and the chest
      if (!isRef) {
        const te = out.elements, q = S.numSlot(i) * 2 * 12;
        for (let f = 0; f < 2; f++) {
          const zz = f === 0 ? -0.172 : 0.166, hw = f === 0 ? 0.15 : 0.085, y0 = f === 0 ? 0.1 : 0.2, y1 = f === 0 ? 0.4 : 0.37, dir = f === 0 ? -1 : 1;
          for (let k = 0; k < 4; k++) {
            const lx = (k === 0 || k === 3 ? -1 : 1) * hw * dir, ly = k < 2 ? y0 : y1;
            nPos[q + f * 12 + k * 3] = te[0] * lx + te[4] * ly + te[8] * zz + te[12];
            nPos[q + f * 12 + k * 3 + 1] = te[1] * lx + te[5] * ly + te[9] * zz + te[13];
            nPos[q + f * 12 + k * 3 + 2] = te[2] * lx + te[6] * ly + te[10] * zz + te[14];
          }
        }
      }
      // the head keeps level and looks where the trunk faces
      vS.set(0, 0.585, 0.01).applyMatrix4(trunk);
      loc.makeTranslation(vS.x, vS.y, vS.z);
      loc.multiply(tmp.makeRotationX(pitch * 0.35 + headPitch));
      put(aHead, i);
      head[i * 3] = out.elements[12]; head[i * 3 + 1] = out.elements[13] + 0.3 * PS; head[i * 3 + 2] = out.elements[14];

      // legs: the stride pushes each skate out and back in turn, the other glides under the body
      for (let side = 0; side < 2; side++) {
        const sg = side === 0 ? 1 : -1;                       // +1 the left leg
        const push = Math.max(0, Math.sin(ph + (side ? Math.PI : 0))) * amp * (1 - bf), rec = Math.max(0, -Math.sin(ph + (side ? Math.PI : 0))) * amp;
        // forwards the push goes out and back; backwards it is a C-cut, out and forwards
        const fx = sg * (feetWide + push * (back ? 0.32 : 0.24)), fz = back ? feetZ + 0.04 + push * 0.22 - rec * 0.06 : feetZ + 0.04 - push * 0.36 + rec * 0.1, lift = push > 0.85 ? (push - 0.85) * 0.25 : 0;
        const toe = sg * (toeOut + push * 0.55);
        loc.makeRotationY(toe); loc.setPosition(fx, lift, fz); put(aSkate, i * 2 + side);
        vHip.set(sg * 0.105, -0.04, 0).applyMatrix4(trunk);
        vFoot.set(fx, ANKLE + lift, fz - 0.015);
        vHint.set(-sg * kneeIn * 0.9 + sg * 0.12, 0.1 - kneeIn * 0.5, 1);
        ik(vHip, vFoot, THIGH, SHIN, vHint);
        vT.copy(vJ);
        seg(aThigh, i * 2 + side, vHip, vT, FWD, THIGH);
        vHint.set(Math.sin(toe) * 0.6, 0, Math.cos(toe));
        if (bf > 0.5) vHint.set(0, 0.35, 1);
        seg(aShin, i * 2 + side, vT, vFoot, vHint, SHIN - 0.02);
        if (goalie) seg(aPad, (i === 5 ? 0 : 2) + side, vT, vFoot, vHint, SHIN - 0.02);
      }

      // the stick: its blade on the ice, the shaft up through the hands
      let bx = sx * 0.42, by = 0, bz = 0.78, tx = -sx * 0.1, ty = 0.2, tz = 0.3;     // top hand given in the trunk's frame
      if (goalie) { bx = -sx * 0.12; bz = 0.5; tx = -sx * 0.36; ty = 0.18; tz = 0.34; }
      if (act === S.A_FACEOFF) { bx = sx * 0.08; bz = 0.98; ty = 0.1; tz = 0.34; }
      if (shootK > 0) {
        const wind = sm(shootP / 0.5), sweep = sm((shootP - 0.5) / 0.25), up = sm((shootP - 0.75) / 0.25);
        bx += sx * (0.3 + slap * 0.15) * wind * (1 - sweep) * shootK; bz += (-(0.75 + slap * 0.3) * wind + 1.25 * sweep) * shootK; by = ((0.3 + slap * 0.75) * wind * (1 - sweep) + 0.38 * up) * shootK;
      }
      if (goalie && act === S.A_BLOCKER) { const k = sm(ap < 0.2 ? ap / 0.2 : ap > 0.7 ? (1 - ap) / 0.3 : 1); bx -= sx * 0.38 * k; by += 0.32 * k; bz += 0.08 * k; }
      if (isRef) { bx = 0; by = -5; }
      vBlade.set(bx, by, bz);
      vTop.set(tx, ty, tz).applyMatrix4(trunk);
      if (celeb > 0) { vBlade.lerp(vS.set(sx * 0.5, 2.3, 0.25), celeb); vTop.lerp(vS.set(-sx * 0.05, pelvisY + 1.0, 0.18), celeb); }
      vDir.subVectors(vTop, vBlade).normalize();
      vTop.copy(vBlade).addScaledVector(vDir, STICK - 0.04);
      vLow.copy(vBlade).addScaledVector(vDir, STICK * (goalie ? 0.5 : 0.6));
      if (isRef) { loc.makeScale(0, 0, 0); put(aStick, i); put(aBlade, i); }
      else {
        // the shaft
        vY.copy(vDir); vX.crossVectors(vY, FWD); if (vX.lengthSq() < 1e-6) vX.set(1, 0, 0); vX.normalize(); vZ.crossVectors(vX, vY);
        const w = goalie ? 1.5 : 1;
        loc.set(vX.x * w, vY.x, vZ.x * w, vBlade.x, vX.y * w, vY.y, vZ.y * w, vBlade.y, vX.z * w, vY.z, vZ.z * w, vBlade.z, 0, 0, 0, 1);
        put(aStick, i);
        // the blade lies along the ice, pointing forward and a little inwards
        loc.makeRotationY(-sx * 0.25 + (goalie ? sx * 0.6 : 0)); if (celeb > 0.3) loc.makeRotationX(-1.2);
        loc.setPosition(vBlade.x, vBlade.y, vBlade.z); if (goalie) loc.scale(vS.set(1, 1.25, 1.2));
        put(aBlade, i);
      }
      // arms: the top hand on the butt end, the lower hand down the shaft
      for (let side = 0; side < 2; side++) {
        const sg = side === 0 ? 1 : -1, lower = sg === sx;
        vS.set(sg * 0.245, 0.47, 0).applyMatrix4(trunk);
        vHand.copy(lower ? vLow : vTop);
        if (goalie) {
          if (lower) {   // the catching glove: out to the side, or to the puck
            vHand.set(sx * 0.5, pelvisY + 0.22 - bf * 0.12, 0.34);
            if (act === S.A_GLOVE) {
              const k = sm(ap < 0.3 ? ap / 0.3 : ap > 0.8 ? (1 - ap) / 0.2 : 1);
              const dx = P[o + S.AIMX] - x, dz = P[o + S.AIMZ] - z;
              vAim.set((dx * c - dz * s) / PS, P[o + S.AIMY] / PS, (dx * s + dz * c) / PS);
              vAim.sub(vS); if (vAim.length() > 0.56) vAim.setLength(0.56); vAim.add(vS);
              vHand.lerp(vAim, k);
            }
          } else vHand.copy(vBlade).addScaledVector(vDir, 0.72);      // the blocker on the paddle
        } else if (isRef) {
          vHand.set(sg * 0.3, pelvisY - 0.05, 0.08);
          if (act === S.A_REFDROP && side === 0) vHand.set(0.12, pelvisY + 0.12, 0.5);
          if (act === S.A_REFARM && side === 0) vHand.set(0.3, pelvisY + 1.05, 0.05);
        }
        if (celeb > 0 && lower) vHand.lerp(vAim.set(sg * 0.42, pelvisY + 1.02, 0.12), celeb);
        vHint.set(sg * 0.8, -0.7 + celeb * 0.5, -0.55);
        ik(vS, vHand, UPPER, FORE, vHint);
        vT.copy(vJ);
        seg(aUpper, i * 2 + side, vS, vT, FWD, UPPER);
        const big = goalie ? 1.55 : 1;
        seg(aFore, i * 2 + side, vT, vHand, FWD, FORE, big, big);
      }
      // the shadow
      const r = (goalie ? 1.5 : 1.25) * PS;
      shadowAt(i, r, x, z, 0.012);
    }
    // the puck's shadow
    const pr = 0.34 + Gl[S.PUY] * 0.25;
    shadowAt(N, pr, Gl[S.PUX], Gl[S.PUZ], 0.014);
    for (let k = 0; k < all.length; k++) all[k].instanceMatrix.needsUpdate = true;
    mShadow.instanceMatrix.needsUpdate = true; nPosAttr.needsUpdate = true;
  };

  return {
    group, head, setNumber, update, triangles,
    dispose() { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose(); for (const m of all) m.dispose(); mShadow.dispose(); group.clear(); },
  };
}
