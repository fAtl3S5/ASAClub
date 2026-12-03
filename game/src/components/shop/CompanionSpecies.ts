import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Vec = [number, number, number];
type Palette = [number, number, number, number];

export interface SpeciesRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tail: THREE.Group;
  eyes: THREE.Object3D[];
  hover: boolean;
  stride: number;
  animateDetails?: (seconds: number, signatureProgress: number | null) => void;
}

const mat = (color: number, roughness = .65, metalness = .04) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const group = (parent: THREE.Object3D, at: Vec) => { const g = new THREE.Group(); g.position.set(...at); parent.add(g); return g; };
function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, at: Vec, size: Vec = [1, 1, 1], rotation: Vec = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at); m.scale.set(...size); m.rotation.set(...rotation);
  m.castShadow = true; m.receiveShadow = true; parent.add(m);
  return m;
}
const orb = (p: THREE.Object3D, m: THREE.Material, size: Vec, at: Vec, rotation: Vec = [0, 0, 0]) => mesh(p, new THREE.SphereGeometry(.5, 24, 16), m, at, size, rotation);
const panel = (p: THREE.Object3D, m: THREE.Material, size: Vec, at: Vec, radius = .04, rotation: Vec = [0, 0, 0]) => mesh(p, new RoundedBoxGeometry(...size, 2, Math.min(radius, ...size.map(v => v / 2))), m, at, [1, 1, 1], rotation);
const ring = (p: THREE.Object3D, m: THREE.Material, r: number, thickness: number, at: Vec, rotation: Vec = [0, 0, 0]) => mesh(p, new THREE.TorusGeometry(r, thickness, 8, 32), m, at, [1, 1, 1], rotation);
const disc = (p: THREE.Object3D, m: THREE.Material, r: number, depth: number, at: Vec, rotation: Vec = [Math.PI / 2, 0, 0]) => mesh(p, new THREE.CylinderGeometry(r, r, depth, 24), m, at, [1, 1, 1], rotation);
const taper = (p: THREE.Object3D, m: THREE.Material, size: Vec, at: Vec, rotation: Vec = [0, 0, 0]) => mesh(p, new THREE.ConeGeometry(.5, 1, 12), m, at, size, rotation);
function curve(p: THREE.Object3D, m: THREE.Material, points: Vec[], radius: number) {
  return mesh(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v))), 24, radius, 8, false), m, [0, 0, 0]);
}
function crest(p: THREE.Object3D, m: THREE.Material, at: Vec, back = false) {
  const badge = group(p, at); if (back) badge.rotation.y = Math.PI;
  panel(badge, m, [.11, .035, .025], [-.035, 0, 0], .008, [0, 0, -.65]);
  panel(badge, m, [.11, .035, .025], [.035, 0, 0], .008, [0, 0, .65]);
  panel(badge, m, [.08, .02, .025], [0, -.035, .005], .006);
}
function eye(p: THREE.Object3D, dark: THREE.Material, iris: THREE.Material, white: THREE.Material, at: Vec, size = .18) {
  const ball = orb(p, white, [size, size * .9, .065], at);
  ball.userData.animated = true;
  orb(ball, iris, [.68, .73, .5], [0, 0, .44]);
  orb(ball, dark, [.34, .48, .3], [0, 0, .65]);
  orb(ball, white, [.2, .2, .15], [-.16, .18, .8]);
  return ball;
}
function paw(p: THREE.Object3D, fur: THREE.Material, pads: THREE.Material, at: Vec, size = .32) {
  const g = group(p, at);
  orb(g, fur, [size, .23, .36], [0, 0, 0]);
  orb(g, pads, [size * .48, .1, .025], [0, -.015, .178]);
  [-1, 0, 1].forEach(i => {
    orb(g, fur, [.1, .14, .12], [i * size * .27, -.04, .14]);
    orb(g, pads, [.045, .04, .02], [i * size * .27, -.015, .202]);
  });
  return g;
}
function feather(p: THREE.Object3D, m: THREE.Material, at: Vec, length: number, angle = 0, width = .13) {
  return orb(p, m, [width, length, .075], at, [0, 0, angle]);
}

function coatTexture() {
  const size = 64, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const strand = Math.sin(x * 2.4 + Math.sin(y * .22 + x) * .7);
    const grain = ((Math.imul(x + 13, 73856093) ^ Math.imul(y + 7, 19349663)) >>> 0) % 31;
    const value = Math.round(125 + strand * 30 + grain);
    const i = (y * size + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = value; data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.repeat.set(4, 3); texture.needsUpdate = true;
  return texture;
}

// Batch rigid details per joint/material, while preserving eyes and articulated parts.
function batchDetails(root: THREE.Group) {
  root.traverse(parent => {
    if (!(parent instanceof THREE.Group)) return;
    const batches = new Map<THREE.Material, THREE.Mesh[]>();
    parent.children.forEach(child => {
      if (!(child instanceof THREE.Mesh) || child.children.length || child.userData.animated || Array.isArray(child.material)) return;
      const batch = batches.get(child.material) || []; batch.push(child); batches.set(child.material, batch);
    });
    batches.forEach((parts, material) => {
      if (parts.length < 2) return;
      const geometries = parts.map(part => {
        part.updateMatrix();
        const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
        return geometry.applyMatrix4(part.matrix);
      });
      const merged = mergeGeometries(geometries);
      geometries.forEach(geometry => geometry.dispose());
      if (!merged) return;
      parts.forEach(part => { parent.remove(part); part.geometry.dispose(); });
      mesh(parent, merged, material, [0, 0, 0]);
    });
  });
}

export function buildCompanionSpecies(key: string, colors: Palette, skinKey?: string | null): SpeciesRig {
  const tint = (base: number) => skinKey ? new THREE.Color(base).lerp(new THREE.Color(colors[0]), .32).getHex() : base;
  const fur = mat(tint(0xc8d7e2), .88), warm = mat(tint(0x92adbf), .84), shadow = mat(tint(0x38546b), .76);
  const dark = mat(0x152b3e, .5), white = mat(0xf3fbff, .48), pink = mat(0xc88f9b, .75);
  const accent = new THREE.MeshPhysicalMaterial({ color: colors[0], metalness: .16, roughness: .35, clearcoat: .5 });
  const steel = mat(0xa9c8d8, .34, .35), gold = mat(0xeebd61, .42, .18);
  const glow = new THREE.MeshStandardMaterial({ color: colors[3], emissive: colors[3], emissiveIntensity: .28, roughness: .4 });
  const root = new THREE.Group(), body = group(root, [0, .14, 0]), head = group(root, [0, .9, .02]);
  const leftArm = group(body, [-.46, .32, 0]), rightArm = group(body, [.46, .32, 0]);
  const leftLeg = group(root, [-.23, -.35, 0]), rightLeg = group(root, [.23, -.35, 0]);
  const tail = group(root, [0, -.05, -.36]);
  const rig: SpeciesRig = { root, body, head, leftArm, rightArm, leftLeg, rightLeg, tail, eyes: [], hover: false, stride: 1 };
  const bump = key === 'orbit_drone' ? null : coatTexture();
  if (bump) [fur, warm, shadow].forEach(material => { material.bumpMap = bump; material.bumpScale = .012; });

  if (key === 'orbit_drone') {
    rig.hover = true; rig.stride = 0;
    body.position.y = .26; head.position.set(0, .55, .02);
    panel(body, steel, [1.05, .56, .83], [0, .15, 0], .16);
    panel(body, white, [.86, .42, .74], [0, .21, .035], .14);
    panel(body, accent, [.65, .105, .61], [0, .455, -.015], .05);
    panel(head, dark, [.59, .23, .12], [0, 0, .41], .07);
    rig.eyes = [-1, 1].map(side => eye(head, dark, glow, white, [side * .16, .01, .485], .12));
    const lens = group(body, [0, -.12, .41]);
    disc(lens, steel, .16, .07, [0, 0, 0]); disc(lens, dark, .125, .08, [0, 0, .02]);
    disc(lens, glow, .083, .09, [0, 0, .03]); orb(lens, white, [.035, .035, .02], [-.035, .035, .085]);
    const rotors: THREE.Group[] = [];
    [-1, 1].forEach(side => [-1, 1].forEach(end => {
      const mount = group(body, [side * .59, .15, end * .35]);
      panel(mount, steel, [.43, .08, .1], [side * .1, 0, 0], .025);
      ring(mount, accent, .25, .045, [side * .29, .02, 0], [Math.PI / 2, 0, 0]);
      ring(mount, steel, .27, .018, [side * .29, .055, 0], [Math.PI / 2, 0, 0]);
      const rotor = group(mount, [side * .29, .03, 0]);
      disc(rotor, dark, .045, .07, [0, 0, 0], [0, 0, 0]);
      [0, 1, 2].forEach(blade => panel(rotor, shadow, [.33, .02, .055], [0, 0, 0], .015, [0, blade * Math.PI / 3, 0]));
      rotors.push(rotor);
      orb(mount, end > 0 ? glow : gold, [.07, .06, .07], [side * .49, .04, 0]);
    }));
    [-1, 1].forEach(side => {
      curve(body, steel, [[side * .36, -.02, -.22], [side * .43, -.28, -.22], [side * .43, -.31, .32]], .027);
      panel(body, dark, [.09, .05, .51], [side * .43, -.32, .04], .02);
      [-.08, .01, .1].forEach(y => panel(body, shadow, [.19, .026, .04], [side * .25, y + .22, -.417], .007));
    });
    crest(body, accent, [0, .13, -.43], true);
    const scanner = group(body, [0, -.45, .05]);
    const scanMat = new THREE.MeshBasicMaterial({ color: colors[3], transparent: true, opacity: .6, depthWrite: false });
    ring(scanner, scanMat, .4, .012, [0, 0, 0], [Math.PI / 2, 0, 0]);
    ring(scanner, scanMat, .29, .008, [0, -.09, 0], [Math.PI / 2, 0, 0]);
    scanner.visible = false;
    rig.animateDetails = (t, p) => {
      rotors.forEach((rotor, i) => { rotor.rotation.y = t * (i % 2 ? 12 : -12); });
      const s = p === null ? 0 : Math.sin(p * Math.PI);
      scanner.visible = s > .01; scanner.scale.setScalar(.65 + s * 1.2);
      scanner.position.y = -.45 - s * .22;
      lens.rotation.y = s * Math.sin((p || 0) * Math.PI * 4) * .35;
      root.rotation.z += s * Math.sin((p || 0) * Math.PI * 2) * .18;
      root.rotation.y += s * Math.sin((p || 0) * Math.PI * 2) * .5;
      scanMat.opacity = s * .65;
      root.position.y += s * .18;
    };
  } else if (key === 'snow_owl') {
    rig.stride = .35; head.position.y = .94;
    orb(body, warm, [1.02, 1.17, .85], [0, -.02, 0]);
    orb(body, fur, [.82, .94, .3], [0, -.04, .32]);
    orb(head, fur, [1.1, .98, .85], [0, 0, 0]);
    [-1, 1].forEach(side => {
      orb(head, warm, [.51, .58, .15], [side * .245, .025, .365]);
      orb(head, white, [.43, .5, .12], [side * .24, .035, .425]);
      rig.eyes.push(eye(head, dark, gold, white, [side * .24, .06, .5], .23));
      feather(head, shadow, [side * .24, .24, .47], .26, side * -.9, .075);
      const ear = group(head, [side * .4, .34, -.04]);
      [0, 1, 2].forEach(i => feather(ear, i === 1 ? warm : fur, [side * i * .035, i * .035, 0], .28, side * -.3));
    });
    taper(head, gold, [.18, .26, .24], [0, -.13, .5], [-Math.PI / 2, 0, 0]);
    [leftArm, rightArm].forEach((wing, i) => {
      const side = i ? 1 : -1;
      orb(wing, warm, [.35, .74, .31], [side * .09, -.27, -.015]);
      for (let j = 0; j < 6; j++) {
        feather(wing, j % 2 ? fur : warm, [side * (.045 + j * .047), -.22 - j * .045, .12], .51 - j * .025, side * -.11, .125);
        feather(wing, j % 2 ? warm : fur, [side * (.045 + j * .042), -.22 - j * .045, -.16], .43, side * -.11, .105);
      }
      panel(wing, accent, [.15, .09, .04], [0, -.07, .17], .025);
    });
    for (let row = 0; row < 3; row++) for (let col = -1; col <= 1; col++) {
      feather(body, row % 2 ? warm : fur, [col * .19, .16 - row * .17, .44], .22, col * -.15, .14);
      feather(body, row % 2 ? fur : warm, [col * .24, .22 - row * .18, -.4], .29, col * -.2, .16);
    }
    [leftLeg, rightLeg].forEach(leg => {
      orb(leg, warm, [.24, .29, .22], [0, -.16, 0]);
      [-1, 0, 1].forEach(i => curve(leg, gold, [[i * .065, -.27, .05], [i * .09, -.37, .15], [i * .1, -.38, .24]], .025));
    });
    [-1, 0, 1].forEach(i => feather(tail, warm, [i * .12, -.2, -.12], .49, i * -.2, .18));
    crest(body, accent, [0, .32, .42]);
    for (let row = 0; row < 3; row++) for (let col = -2; col <= 2; col++) {
      const x = col * .14, z = -.36 * Math.sqrt(1 - (x / .55) ** 2);
      feather(head, row % 2 ? fur : warm, [x, .25 - row * .18, z], .23, col * -.13, .12);
    }
    rig.animateDetails = (_t, p) => {
      const s = p === null ? 0 : Math.sin(p * Math.PI);
      const flap = Math.sin((p || 0) * Math.PI * 8);
      leftArm.rotation.z -= s * (1.05 + .28 * flap);
      rightArm.rotation.z += s * (1.05 + .28 * flap);
      leftArm.rotation.x -= s * .2; rightArm.rotation.x -= s * .2;
      root.position.y += s * .25;
      root.rotation.y += s * .15;
      head.rotation.z += s * .08;
    };
  } else if (key === 'goalie_penguin') {
    rig.stride = .55; head.position.y = .82;
    orb(body, shadow, [1.07, 1.24, .86], [0, -.02, 0]);
    orb(body, white, [.8, .99, .25], [0, -.04, .36]);
    orb(head, shadow, [.88, .83, .8], [0, 0, 0]);
    [-1, 1].forEach(side => {
      orb(head, fur, [.32, .43, .11], [side * .21, .01, .35]);
      rig.eyes.push(eye(head, dark, accent, white, [side * .2, .08, .42], .155));
    });
    orb(head, gold, [.28, .14, .3], [0, -.14, .43]);
    panel(head, dark, [.2, .018, .05], [0, -.16, .57], .006);
    orb(head, accent, [.99, .42, .84], [0, .29, -.025]);
    panel(head, white, [.095, .045, .53], [0, .498, -.015], .015);
    [-1, 1].forEach(side => {
      disc(head, steel, .12, .07, [side * .44, .07, -.02], [0, 0, Math.PI / 2]);
      curve(head, steel, [[side * .38, .18, .32], [side * .39, -.08, .48], [side * .27, -.29, .44]], .016);
    });
    curve(head, steel, [[-.34, -.26, .45], [0, -.32, .53], [.34, -.26, .45]], .016);
    [leftArm, rightArm].forEach((wing, i) => {
      const side = i ? 1 : -1;
      orb(wing, shadow, [.3, .63, .23], [side * .07, -.22, 0]);
      panel(wing, accent, [.27, .21, .26], [0, -.1, 0], .065);
      if (i) {
        panel(wing, white, [.32, .42, .13], [.06, -.5, .16], .055);
        panel(wing, accent, [.25, .055, .03], [.06, -.39, .24], .01);
        panel(wing, accent, [.25, .055, .03], [.06, -.56, .24], .01);
      } else {
        orb(wing, fur, [.43, .4, .24], [-.05, -.48, .12]);
        orb(wing, shadow, [.28, .25, .07], [-.05, -.45, .25]);
        [-1, 0, 1].forEach(j => panel(wing, steel, [.018, .19, .02], [-.05 + j * .07, -.45, .293], .005));
      }
    });
    [leftLeg, rightLeg].forEach(leg => {
      panel(leg, white, [.33, .52, .23], [0, -.2, .12], .06);
      [-.04, -.19, -.34].forEach(y => panel(leg, accent, [.28, .04, .035], [0, y, .25], .01));
      panel(leg, dark, [.34, .11, .46], [0, -.5, .13], .03);
      panel(leg, steel, [.035, .07, .43], [0, -.58, .12], .01);
    });
    [-1, 0, 1].forEach(i => feather(tail, shadow, [i * .1, -.19, -.1], .31, i * -.2, .14));
    crest(body, accent, [0, .17, .5]);
    crest(body, white, [0, .15, -.44], true);
    [-1, 1].forEach(side => {
      curve(head, steel, [[side * .26, .42, .12], [side * .25, .39, -.2], [side * .2, .25, -.38]], .012);
      [0, 1, 2].forEach(i => panel(head, dark, [.06, .024, .018], [side * .15, .24 - i * .055, -.407], .005));
    });
    const puck = disc(root, dark, .095, .055, [.7, -.87, .5], [0, 0, 0]);
    ring(puck, steel, .065, .007, [0, .031, 0], [Math.PI / 2, 0, 0]); puck.visible = false;
    rig.animateDetails = (_t, p) => {
      const s = p === null ? 0 : Math.sin(p * Math.PI);
      root.position.y -= s * .18; root.position.x -= s * .2;
      root.rotation.z -= s * .12;
      leftLeg.rotation.z = -s * .43; rightLeg.rotation.z = s * .43;
      leftArm.rotation.z -= s * .8; rightArm.rotation.z += s * .5;
      const catchProgress = Math.min(1, (p || 0) / .58);
      puck.visible = s > .04; puck.position.set(.68 - catchProgress * 1.17, -.73 + catchProgress * .47, .5);
      head.rotation.y -= s * .16;
    };
  } else {
    const bear = key === 'polar_bear', husky = key === 'cyber_husky', fox = key === 'arctic_fox';
    const coat = bear || fox ? fur : husky ? mat(tint(0x748c9e), .87) : mat(tint(0x9babb6), .87);
    if (bump) { coat.bumpMap = bump; coat.bumpScale = .012; }
    const width = bear ? 1.23 : fox ? .81 : 1;
    head.position.y = bear ? .96 : .91;
    orb(body, coat, [width, 1.13, .82], [0, -.035, 0]);
    orb(body, white, [width * .66, .84, .25], [0, -.035, .34]);
    orb(head, coat, [bear ? 1.13 : fox ? .91 : 1.02, bear ? .92 : .88, .8], [0, 0, 0]);
    const ears: THREE.Group[] = [];
    [-1, 1].forEach(side => {
      const ear = group(head, [side * (bear ? .37 : .34), bear ? .33 : .32, -.025]); ears.push(ear);
      if (bear) {
        orb(ear, coat, [.3, .31, .2], [0, .06, 0]); orb(ear, warm, [.17, .19, .045], [0, .07, .095]);
      } else {
        const h = fox ? .47 : .42;
        taper(ear, coat, [.32, h, .22], [side * .025, .16, 0], [0, 0, side * -.13]);
        taper(ear, husky ? shadow : pink, [.19, h * .66, .045], [side * .025, .16, .096], [0, 0, side * -.13]);
        if (!husky && !fox) taper(ear, shadow, [.07, .19, .07], [side * .05, .43, 0], [0, 0, side * -.15]);
      }
      if (husky) orb(head, shadow, [.33, .38, .08], [side * .225, .11, .359], [0, 0, side * -.24]);
      else if (!bear) orb(head, warm, [.3, .3, .1], [side * .27, .065, .37]);
      const iris = !fox && !bear && !husky ? gold : husky && side > 0 ? gold : accent;
      feather(head, bear || fox ? warm : coat, [side * .22, .205, .38], .19, side * -.95, .07);
      rig.eyes.push(eye(head, dark, iris, white, [side * .22, .09, .42], bear ? .17 : .18));
      orb(head, white, [.25, .26, .2], [side * .115, -.15, .405]);
      if (!bear) {
        for (let i = 0; i < 3; i++) feather(head, i % 2 ? warm : coat, [side * (.36 + i * .02), -.1 - i * .045, .16], .23, side * -.85, .105);
        [-.04, .035].forEach(y => curve(head, warm, [[side * .16, -.16 + y, .51], [side * .31, -.15 + y, .53], [side * .43, -.13 + y, .48]], .005));
      }
    });
    orb(head, bear ? warm : white, [bear ? .48 : .37, .27, bear ? .34 : .32], [0, -.14, .37]);
    orb(head, dark, [bear ? .19 : .135, .105, .09], [0, -.105, .55]);
    curve(head, dark, [[-.09, -.225, .49], [0, -.25, .52], [.09, -.225, .49]], .008);
    const jaw = orb(head, pink, [.12, .075, .04], [0, -.263, .48]); jaw.visible = husky; jaw.userData.animated = true;
    if (husky) orb(head, white, [.11, .4, .075], [0, .18, .39]);
    for (let row = 0; row < 3; row++) for (let col = -2; col <= 2; col++) {
      const x = col * .135, z = -.35 * Math.sqrt(1 - (x / .52) ** 2);
      feather(head, row % 2 ? coat : warm, [x, .22 - row * .15, z], .2, col * -.12, .1);
    }
    if (fox) [-2, -1, 0, 1, 2].forEach(i => feather(body, i % 2 ? warm : fur, [i * .12, .3 - Math.abs(i) * .025, .355], .31, i * -.22, .16));

    [leftArm, rightArm].forEach((arm, i) => {
      const side = i ? 1 : -1;
      arm.position.x = side * (width * .43);
      orb(arm, coat, [bear ? .39 : .28, .67, .31], [side * .025, -.25, 0]);
      paw(arm, coat, shadow, [side * .025, -.59, .05], bear ? .36 : .28);
      orb(arm, accent, [.3, .24, .33], [0, -.04, -.01]);
      panel(arm, white, [.15, .035, .03], [0, -.025, .165], .01);
    });
    [leftLeg, rightLeg].forEach(leg => {
      orb(leg, coat, [bear ? .35 : .29, .43, .31], [0, -.18, 0]);
      paw(leg, coat, shadow, [0, -.47, .1], bear ? .39 : .32);
    });
    ring(body, accent, bear ? .39 : .32, .055, [0, .4, 0], [Math.PI / 2, 0, 0]);
    disc(body, steel, .1, .03, [0, .28, .46]); crest(body, accent, [0, .28, .48]);
    [-1, 1].forEach(side => {
      curve(body, accent, [[side * .23, .37, .31], [side * .29, .02, .4], [side * .24, -.33, .3]], .038);
      curve(body, accent, [[side * .23, .37, -.3], [side * .27, .04, -.42], [side * .2, -.3, -.31]], .038);
      [-.2, -.07, .06, .19].forEach(y => {
        orb(body, steel, [.025, .025, .02], [side * .275, y, .43]);
        orb(body, steel, [.025, .025, .02], [side * .25, y, -.449]);
      });
    });
    panel(body, steel, [.22, .23, .04], [0, .1, -.424], .035); crest(body, accent, [0, .1, -.45], true);
    for (let row = 0; row < 3; row++) for (let col = -1; col <= 1; col++) {
      feather(body, col % 2 ? warm : coat, [col * .16, .18 - row * .16, -.4], .22, col * -.18, .115);
    }
    if (bear) {
      orb(tail, fur, [.32, .32, .29], [0, .02, -.1]);
      [-1, 1].forEach(side => {
        for (let i = 0; i < 3; i++) feather(head, fur, [side * .39, -.18 - i * .045, -.06], .2, side * -.65, .13);
      });
      rig.animateDetails = (_t, p) => {
        const s = p === null ? 0 : Math.sin(p * Math.PI), beat = Math.sin((p || 0) * Math.PI * 6);
        leftArm.rotation.x -= s * (.95 + beat * .12); rightArm.rotation.x -= s * (.95 - beat * .12);
        leftArm.rotation.z -= s * .85; rightArm.rotation.z += s * .85;
        root.rotation.y += s * Math.sin((p || 0) * Math.PI * 2) * .18;
        body.scale.x += s * .035; head.rotation.x -= s * .09;
      };
    } else if (husky) {
      curve(tail, coat, [[0, 0, -.05], [.2, .05, -.32], [.32, .4, -.35], [.18, .6, -.22], [-.05, .48, -.2]], .13);
      orb(tail, white, [.25, .24, .24], [-.05, .48, -.2]);
      rig.animateDetails = (t, p) => {
        const s = p === null ? 0 : Math.sin(p * Math.PI);
        tail.rotation.y = Math.sin(t * (s ? 12 : 4)) * (.18 + s * .3);
        ears.forEach((ear, i) => { ear.rotation.z = Math.sin(t * 1.7 + i) * .035 + s * (i ? -.15 : .15); });
        head.rotation.x -= s * .18; jaw.scale.y = .075 * (1 + s * 1.1);
        body.scale.z += s * .04; rightArm.rotation.x -= s * 1.95;
        rightArm.rotation.z += s * .25;
        root.rotation.z += s * .05; root.position.y += s * .05;
      };
    } else if (fox) {
      curve(tail, warm, [[0, -.02, -.05], [.35, -.2, -.24], [.55, .08, -.36], [.48, .41, -.32]], .16);
      orb(tail, white, [.34, .47, .33], [.47, .39, -.32], [0, 0, -.25]);
      [-1, 0, 1].forEach(i => feather(tail, fur, [.51 + i * .08, .43, -.33], .29, -.35, .13));
      rig.animateDetails = (t, p) => {
        const s = p === null ? 0 : Math.sin(p * Math.PI);
        tail.rotation.y = .2 + Math.sin(t * 1.6) * .16 + s * 1.25;
        head.rotation.z += s * -.12;
        if (p !== null) root.rotation.y += Math.PI * 2 * (p * p * (3 - 2 * p));
        root.position.y += s * .08;
        leftArm.rotation.x -= s * .35; rightArm.rotation.z += s * .22;
        ears.forEach((ear, i) => { ear.rotation.z = s * (i ? -.12 : .12); });
      };
    } else {
      curve(tail, coat, [[0, 0, 0], [.1, -.12, -.18], [.19, -.2, -.25]], .09);
      orb(tail, shadow, [.19, .19, .2], [.19, -.2, -.25]);
      [-1, 1].forEach(side => {
        for (let i = 0; i < 5; i++) orb(body, shadow, [.055, .075, .025], [side * (.32 + (i % 2) * .055), .18 - i * .11, .29]);
        for (let i = 0; i < 3; i++) orb(head, shadow, [.05, .07, .025], [side * (.31 + i * .04), -.04 - i * .04, .36]);
      });
      rig.animateDetails = (_t, p) => {
        const s = p === null ? 0 : Math.sin(p * Math.PI), leap = p === null ? 0 : Math.sin(Math.max(0, (p - .25) / .75) * Math.PI);
        const crouch = p !== null && p < .25 ? Math.sin(p * Math.PI / .25) : 0;
        root.position.y += leap * .33 - crouch * .12;
        root.rotation.x -= s * .1; leftLeg.rotation.x -= s * .2; rightLeg.rotation.x -= s * .2;
        if (p !== null) { const turn = Math.max(0, Math.min(1, (p - .25) / .65)); root.rotation.y += Math.PI * 2 * turn * turn * (3 - 2 * turn); }
        leftArm.rotation.x -= s * .5; rightArm.rotation.x -= s * .5;
        ears.forEach((ear, i) => { ear.rotation.z = s * (i ? -.1 : .1); });
      };
    }
  }
  root.scale.setScalar(key === 'polar_bear' ? .88 : .94);
  root.position.y = .72;
  batchDetails(root);
  return rig;
}
