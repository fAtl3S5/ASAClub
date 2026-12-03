import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { companionAsset } from './companions';
import { buildCompanionSpecies, type SpeciesRig } from './CompanionSpecies';
import { isLowEndDevice, isLowPower } from '../../lib/devicePerf';

export type CompanionAction = 'wave' | 'hop' | 'turn' | 'feed' | 'celebrate' | 'signature';

export interface Companion3DProps {
  petKey?: string | null;
  skinKey?: string | null;
  accessoryKey?: string | null;
  bowlKey?: string | null;
  stageKey?: string | null;
  action?: CompanionAction | null;
  actionToken?: number;
  className?: string;
  compact?: boolean;
  interactive?: boolean;
  label?: string;
  onInteract?: () => void;
  look?: { body?: string; eye?: string; accent?: string; aura?: string };   // an override of the saved look (CompanionArt only)
}

type Motion = CompanionAction | 'idle' | 'look' | 'stretch' | 'sleep';

interface Rig extends SpeciesRig {
  bowl: THREE.Group;
}

const PET_KEYS = new Set(['hockey_robot', 'polar_bear', 'cyber_husky', 'snow_owl', 'arctic_fox', 'goalie_penguin', 'orbit_drone', 'northern_lynx']);

const palettes: Record<string, [number, number, number, number]> = {
  default: [0x28bdf2, 0x09293f, 0xe9fbff, 0x68eeff],
  neon: [0x8df33f, 0x123f39, 0xf1ffe8, 0x65ffbd],
  royal: [0x786cff, 0x171947, 0xf4f0ff, 0xbf74ff],
  crimson: [0xff465c, 0x421429, 0xfff2f4, 0x63d9ff],
  solar: [0xffb323, 0x3a2b18, 0xfff5df, 0xffdc68],
  glacier: [0x62d7d4, 0x28505b, 0xf8ffff, 0xa9ffff],
  graphite: [0x435363, 0x151f28, 0xa7b7c5, 0x5ce4ff],
};

const speciesPalettes: Record<string, [number, number, number, number]> = {
  hockey_robot: [0x28bdf2, 0x09293f, 0xe9fbff, 0x68eeff],
  polar_bear: [0x2584c6, 0x24455c, 0xf7fdff, 0x61dcff],
  cyber_husky: [0x269fd5, 0x102b43, 0xe8f8ff, 0x4ce7ff],
  snow_owl: [0x368e9d, 0x415c74, 0xf8fdff, 0x84e7ff],
  arctic_fox: [0x397f9f, 0x29455f, 0xf7fbff, 0x7bdfff],
  goalie_penguin: [0x42bce8, 0x071725, 0xf2fbff, 0x55dfff],
  orbit_drone: [0x736ff2, 0x151a43, 0xeafaff, 0x62ebff],
  northern_lynx: [0x568bb7, 0x172b42, 0xe6f0f5, 0x86d8ff],
};

function paletteFor(skinKey?: string | null, petKey?: string | null) {
  const suffix = skinKey?.replace('pet_skin_', '') || 'default';
  return suffix === 'default' ? speciesPalettes[petKey || ''] || palettes.default : palettes[suffix] || palettes.default;
}

function material(color: number, metalness = .16, roughness = .38, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity, flatShading: false });
}

function armorMaterial(color: number, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness: .55, roughness: .24, clearcoat: .72, clearcoatRoughness: .18,
    emissive, emissiveIntensity,
  });
}

function mesh(geometry: THREE.BufferGeometry, mat: THREE.Material, scale: [number, number, number], position: [number, number, number], parent: THREE.Object3D) {
  const value = new THREE.Mesh(geometry, mat);
  value.scale.set(...scale);
  value.position.set(...position);
  value.castShadow = true;
  value.receiveShadow = true;
  parent.add(value);
  return value;
}

function joint(parent: THREE.Object3D, position: [number, number, number]) {
  const value = new THREE.Group();
  value.position.set(...position);
  parent.add(value);
  return value;
}

function sphere(parent: THREE.Object3D, mat: THREE.Material, scale: [number, number, number], position: [number, number, number], segments = 24) {
  return mesh(new THREE.SphereGeometry(.5, segments, Math.max(10, Math.floor(segments * .65))), mat, scale, position, parent);
}

function armorPanel(parent: THREE.Object3D, mat: THREE.Material, size: [number, number, number], position: [number, number, number], radius = .045, rotation: [number, number, number] = [0, 0, 0]) {
  const value = mesh(new RoundedBoxGeometry(...size, 3, Math.min(radius, ...size.map(edge => edge / 2))), mat, [1, 1, 1], position, parent);
  value.rotation.set(...rotation);
  return value;
}

function cylinder(parent: THREE.Object3D, mat: THREE.Material, radius: number, height: number, position: [number, number, number], rotation: [number, number, number] = [0, 0, 0], segments = 20) {
  const value = mesh(new THREE.CylinderGeometry(radius, radius, height, segments), mat, [1, 1, 1], position, parent);
  value.rotation.set(...rotation);
  return value;
}

function createLabelTexture(text: string, color: string, stroke = '#061725') {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = `900 ${text.length > 3 ? 62 : 82}px Arial Black, Arial, sans-serif`;
    context.lineJoin = 'round'; context.lineWidth = 15; context.strokeStyle = stroke;
    context.strokeText(text, 128, 67); context.fillStyle = color; context.fillText(text, 128, 67);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function label(parent: THREE.Object3D, text: string, color: string, scale: [number, number], position: [number, number, number], back = false) {
  const texture = createLabelTexture(text, color);
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const value = mesh(new THREE.PlaneGeometry(1, .5), mat, [scale[0], scale[1], 1], position, parent);
  if (back) value.rotation.y = Math.PI;
  return value;
}

function addAccessory(head: THREE.Group, body: THREE.Group, key: string | null | undefined, accent: THREE.Material, gold: THREE.Material, front = .39) {
  if (key?.endsWith('scarf')) {
    const cloth = material(0x23799c, .04, .8);
    const trim = material(0xe5faff, .02, .65);
    mesh(new THREE.TorusGeometry(.33, .075, 12, 36), cloth, [1.15, 1, 1], [0, .42, 0], body).rotation.x = Math.PI / 2;
    armorPanel(body, cloth, [.2, .44, .06], [.2, .19, front + .04], .03, [0, 0, -.18]);
    for (let i = 0; i < 3; i++) armorPanel(body, trim, [.19, .023, .012], [.22, .05 + i * .07, front + .075], .005);
    label(body, 'ASA', '#f2fcff', [.16, .13], [.18, .26, front + .08]);
    for (let i = 0; i < 5; i++) armorPanel(body, cloth, [.018, .09, .024], [.14 + i * .04, -.07, front + .04], .005);
  } else if (key?.endsWith('headset')) {
    const shell = material(0x203443, .4, .3), cushion = material(0x101c25, .02, .85);
    mesh(new THREE.TorusGeometry(.51, .035, 10, 36, Math.PI), shell, [1, 1, 1], [0, .08, 0], head);
    for (const side of [-1, 1]) {
      armorPanel(head, cushion, [.13, .3, .28], [side * .5, .06, .015], .06);
      cylinder(head, shell, .145, .11, [side * .56, .06, .015], [0, 0, Math.PI / 2]);
      mesh(new THREE.TorusGeometry(.11, .014, 8, 28), accent, [1, 1, 1], [side * .62, .06, .015], head).rotation.y = Math.PI / 2;
    }
    armorPanel(head, shell, [.32, .025, .03], [.43, -.15, .26], .008, [0, .75, -.25]);
    sphere(head, cushion, [.12, .07, .07], [.27, -.19, .37]);
  } else if (key?.endsWith('jetpack')) {
    const steel = material(0x708b9c, .65, .3), dark = material(0x122937, .3, .55);
    armorPanel(body, dark, [.5, .55, .2], [0, .05, -.43], .06);
    for (const side of [-1, 1]) {
      cylinder(body, steel, .15, .56, [side * .35, .07, -.49]);
      sphere(body, accent, [.3, .19, .3], [side * .35, .35, -.49]);
      cylinder(body, dark, .12, .1, [side * .35, -.25, -.49]);
      mesh(new THREE.TorusGeometry(.095, .02, 8, 24), accent, [1, 1, 1], [side * .35, -.3, -.49], body).rotation.x = Math.PI / 2;
      armorPanel(body, steel, [.07, .5, .05], [side * .27, .07, front], .015);
    }
    label(body, 'ASA', '#b4f1ff', [.24, .18], [0, .12, -.55], true);
  } else if (key?.endsWith('visor')) {
    const visor = mesh(new THREE.BoxGeometry(1, 1, 1), accent, [.62, .12, .08], [0, .12, .5], head);
    visor.rotation.z = -.06;
  } else if (key?.endsWith('medal')) {
    [-1, 1].forEach(side => armorPanel(body, accent, [.075, .3, .035], [side * .085, .28, front], .01, [0, 0, side * -.42]));
    cylinder(body, gold, .145, .055, [0, .085, front + .025], [Math.PI / 2, 0, 0]);
    mesh(new THREE.TorusGeometry(.116, .012, 8, 32), material(0xffe7a2, .5, .3), [1, 1, 1], [0, .085, front + .058], body);
    label(body, 'ASA', '#17344b', [.18, .15], [0, .085, front + .062]);
  } else if (key?.endsWith('captain')) {
    const badge = joint(body, [.2, .16, front]);
    mesh(new THREE.CylinderGeometry(.16, .16, .06, 6), gold, [1, 1, 1], [0, 0, 0], badge).rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(.13, .13, .065, 6), accent, [1, 1, 1], [0, 0, .005], badge).rotation.x = Math.PI / 2;
    label(badge, 'C', '#f6fbff', [.16, .18], [0, 0, .041]);
  }
}

function createBowl(root: THREE.Group, key: string | null | undefined, colors: [number, number, number, number]) {
  const bowl = new THREE.Group();
  bowl.position.set(.92, -.78, .22);
  const carbon = key?.endsWith('carbon'), porcelain = key?.endsWith('porcelain'), pulse = key?.endsWith('pulse');
  const color = carbon ? 0x263947 : porcelain ? 0xf0f7ff : pulse ? 0x1d8eaa : key?.endsWith('champion') ? 0xffc72e : key?.endsWith('aurora') ? 0x42e5b7 : key?.endsWith('titanium') ? 0xa9c8dd : colors[0];
  const bowlMat = material(color, .28, .3, color, .04);
  const steel = material(0xc8dbe6, .4, .3);
  const base = material(0x24394c, .06, .7);
  cylinder(bowl, base, .35, .045, [0, -.12, 0]);
  if (carbon || pulse) mesh(new THREE.CylinderGeometry(.44, .46, .055, 8), base, [1, 1, 1], [0, -.13, 0], bowl);
  mesh(new THREE.CylinderGeometry(.42, .34, .2, 32, 1, true), bowlMat, [1, 1, 1], [0, 0, 0], bowl);
  const lining = mesh(new THREE.CylinderGeometry(.405, .29, .17, 32, 1, true), steel, [1, 1, 1], [0, .005, 0], bowl);
  lining.material = steel.clone();
  lining.material.side = THREE.DoubleSide;
  cylinder(bowl, steel, .3, .025, [0, -.07, 0]);
  mesh(new THREE.TorusGeometry(.415, .025, 10, 32), steel, [1, 1, 1], [0, .105, 0], bowl).rotation.x = Math.PI / 2;
  const foodMat = material(0xc79a5b, .02, .82);
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4, radius = .07 + (i % 3) * .065;
    sphere(bowl, foodMat, [.085, .065, .09], [Math.cos(angle) * radius, -.01 + (i % 2) * .035, Math.sin(angle) * radius], 10);
  }
  label(bowl, 'ASA', '#eafaff', [.21, .19], [0, -.015, .395]);
  if (pulse) mesh(new THREE.TorusGeometry(.43, .018, 10, 40), material(0x5af4e1, .25, .3, 0x5af4e1, .8), [1, 1, 1], [0, -.09, 0], bowl).rotation.x = Math.PI / 2;
  if (porcelain) for (const y of [-.06, .06]) mesh(new THREE.TorusGeometry(y > 0 ? .405 : .365, .012, 8, 40), material(0x287bca), [1, 1, 1], [0, y, 0], bowl).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    if (Math.cos(angle) > .8) continue;
    armorPanel(bowl, carbon ? steel : porcelain ? material(0x287bca) : key?.endsWith('champion') ? steel : material(color, .25, .4, color, key?.endsWith('aurora') || pulse ? .7 : .1),
      [.035, .09, .018], [Math.sin(angle) * .39, -.015, Math.cos(angle) * .39], .008, [0, angle, 0]);
  }
  root.add(bowl);
  return bowl;
}

export function buildRig(rawKey: string | null | undefined, skinKey?: string | null, accessoryKey?: string | null, bowlKey?: string | null): Rig {
  const key = rawKey && PET_KEYS.has(rawKey) ? rawKey : 'hockey_robot';
  const colors = paletteFor(skinKey, key);
  if (key !== 'hockey_robot') {
    const rig = buildCompanionSpecies(key, colors, skinKey);
    const accent = material(colors[0], .15, .4);
    if (accessoryKey?.endsWith('visor')) {
      const browY = key === 'snow_owl' ? .32 : key === 'orbit_drone' ? .18 : .29;
      armorPanel(rig.head, accent, [.63, .055, .06], [0, browY, .44], .02);
      [-1, 1].forEach(side => armorPanel(rig.head, accent, [.055, .14, .07], [side * .34, browY - .04, .43], .015));
    } else {
      addAccessory(rig.head, rig.body, accessoryKey, accent, material(0xffcf69, .3, .4), key === 'orbit_drone' ? .45 : .52);
    }
    return { ...rig, bowl: createBowl(rig.root, bowlKey, colors) };
  }
  const light = material(colors[2], .06, .46);
  const glow = armorMaterial(colors[3], colors[3], .82);
  const gold = armorMaterial(0xffcc45, 0x8a5000, .18);
  const root = new THREE.Group();
  const body = joint(root, [0, .14, 0]);
  const head = joint(root, [0, 1.17, .02]);
  let leftArm = joint(body, [-.46, .42, 0]);
  let rightArm = joint(body, [.46, .42, 0]);
  let leftLeg = joint(root, [-.24, -.36, 0]);
  let rightLeg = joint(root, [.24, -.36, 0]);
  const tail = joint(root, [0, .15, -.4]);
  let eyes: THREE.Object3D[] = [];
  let hover = false;
  let stride = 1;

  if (key === 'hockey_robot') {
    const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xe5f1f5, metalness: .12, roughness: .3, clearcoat: .8, clearcoatRoughness: .24 });
    const enamel = new THREE.MeshPhysicalMaterial({ color: colors[0], metalness: .2, roughness: .3, clearcoat: .7, clearcoatRoughness: .25 });
    const graphite = material(0x304759, .16, .48);
    const titanium = material(0x8eaabe, .38, .34);
    const screen = new THREE.MeshPhysicalMaterial({ color: 0x081c2d, metalness: .08, roughness: .24, clearcoat: 1, emissive: 0x123449, emissiveIntensity: .22 });
    const led = material(0x98efff, .08, .3, 0x5fe4ff, .65);
    const amber = material(0xffbb50, .12, .38, 0xffa52e, .18);
    const rubber = material(0x243642, .02, .8);
    head.position.set(0, .98, .035);

    // The helmet and face stay one rigid assembly; the neck overlaps both shells.
    cylinder(root, titanium, .16, .24, [0, .65, 0]);
    cylinder(root, graphite, .21, .08, [0, .58, 0]);
    armorPanel(head, ceramic, [1.02, .75, .76], [0, 0, 0], .16);
    armorPanel(head, enamel, [.69, .16, .66], [0, .326, -.04], .075);
    armorPanel(head, titanium, [.88, .48, .12], [0, -.012, .365], .11);
    armorPanel(head, screen, [.81, .405, .115], [0, -.014, .406], .095);
    armorPanel(head, ceramic, [.64, .09, .08], [0, -.3, .335], .035);
    armorPanel(head, led, [.31, .025, .025], [0, .233, .394], .01);
    label(head, 'ASA', '#ecfaff', [.29, .22], [0, .328, .299]);
    eyes = [-1, 1].map(side => {
      const eye = sphere(head, led, [.175, .158, .045], [side * .2, .028, .477], 24);
      sphere(eye, screen, [.47, .51, .36], [0, 0, .48], 18);
      sphere(eye, light, [.22, .22, .2], [-.15, .18, .66], 12);
      return eye;
    });
    const smile = mesh(new THREE.TorusGeometry(.078, .009, 8, 24, Math.PI * .7), led, [1, .7, 1], [0, -.087, .472], head);
    smile.rotation.z = Math.PI * 1.15;
    [-1, 1].forEach(side => {
      cylinder(head, graphite, .205, .11, [side * .5, -.01, -.02], [0, 0, Math.PI / 2]);
      cylinder(head, titanium, .175, .12, [side * .54, -.01, -.02], [0, 0, Math.PI / 2]);
      cylinder(head, enamel, .137, .13, [side * .56, -.01, -.02], [0, 0, Math.PI / 2]);
      cylinder(head, led, .052, .135, [side * .57, -.01, -.02], [0, 0, Math.PI / 2]);
      sphere(head, titanium, [.045, .045, .025], [side * .39, -.263, .34], 12);
      armorPanel(head, amber, [.07, .022, .02], [side * .3, -.14, .472], .008);
      [0, 1, 2].forEach(i => armorPanel(head, graphite, [.12, .024, .025], [side * .29, .1 - i * .065, -.38], .009));
    });
    armorPanel(head, enamel, [.3, .39, .055], [0, .02, -.385], .04);
    label(head, '01', '#eafaff', [.19, .25], [0, .04, -.42], true);

    armorPanel(body, graphite, [.72, .77, .55], [0, .015, -.015], .13);
    armorPanel(body, ceramic, [.8, .66, .58], [0, .1, .035], .13);
    armorPanel(body, enamel, [.63, .15, .065], [0, .29, .327], .04);
    label(body, 'ASA', '#10364e', [.37, .31], [0, .12, .333]);
    cylinder(body, titanium, .108, .035, [0, -.105, .34], [Math.PI / 2, 0, 0]);
    cylinder(body, led, .074, .042, [0, -.105, .354], [Math.PI / 2, 0, 0]);
    armorPanel(body, enamel, [.58, .16, .55], [0, -.27, -.005], .05);
    armorPanel(root, graphite, [.5, .22, .46], [0, -.27, 0], .06);
    [-1, 1].forEach(side => {
      armorPanel(body, enamel, [.11, .36, .32], [side * .365, .03, .035], .035);
      sphere(body, titanium, [.045, .045, .025], [side * .27, -.11, .328], 12);
    });
    armorPanel(body, titanium, [.61, .57, .14], [0, .09, -.32], .07);
    armorPanel(body, enamel, [.51, .47, .115], [0, .1, -.407], .06);
    label(body, '01', '#f1faff', [.28, .33], [0, .16, -.471], true);
    [-.23, .23].forEach(x => armorPanel(body, ceramic, [.055, .37, .07], [x, .1, -.46], .018));
    [-.08, -.135].forEach(y => armorPanel(body, graphite, [.26, .024, .025], [0, y, -.47], .008));

    const robotArm = (side: number) => {
      const arm = joint(body, [side * .49, .34, 0]);
      sphere(arm, titanium, [.26, .27, .27], [0, 0, 0], 20);
      armorPanel(arm, enamel, [.29, .24, .33], [side * .03, -.025, .01], .075);
      armorPanel(arm, ceramic, [.22, .23, .25], [0, -.205, 0], .065);
      cylinder(arm, graphite, .09, .25, [0, -.33, 0], [0, 0, Math.PI / 2]);
      armorPanel(arm, ceramic, [.25, .25, .28], [0, -.47, .018], .065);
      armorPanel(arm, enamel, [.17, .1, .035], [0, -.43, .165], .025);
      armorPanel(arm, graphite, [.23, .085, .25], [0, -.605, .02], .025);
      armorPanel(arm, enamel, [.25, .17, .27], [0, -.71, .045], .055);
      [-1, 0, 1].forEach(finger => armorPanel(arm, ceramic, [.06, .095, .08], [finger * .073, -.71, .188], .023));
      armorPanel(arm, titanium, [.08, .13, .13], [-side * .14, -.68, .11], .035, [0, 0, side * .28]);
      return arm;
    };
    leftArm = robotArm(-1); rightArm = robotArm(1);
    const robotLeg = (side: number) => {
      const leg = joint(root, [side * .215, -.31, 0]);
      sphere(leg, titanium, [.23, .22, .23], [0, -.025, 0], 20);
      armorPanel(leg, graphite, [.22, .24, .24], [0, -.13, 0], .05);
      armorPanel(leg, ceramic, [.29, .2, .15], [0, -.27, .105], .065);
      armorPanel(leg, enamel, [.265, .28, .28], [0, -.44, .01], .06);
      armorPanel(leg, ceramic, [.125, .17, .035], [0, -.43, .17], .035);
      armorPanel(leg, rubber, [.34, .09, .48], [0, -.665, .09], .035);
      armorPanel(leg, ceramic, [.34, .2, .47], [0, -.57, .095], .075);
      armorPanel(leg, enamel, [.28, .045, .1], [0, -.59, .324], .015);
      [-.1, 0, .1].forEach(x => armorPanel(leg, titanium, [.035, .03, .09], [x, -.69, .28], .01));
      return leg;
    };
    leftLeg = robotLeg(-1); rightLeg = robotLeg(1);
    if (accessoryKey?.endsWith('visor')) {
      armorPanel(head, titanium, [.89, .045, .085], [0, .19, .445], .018);
      armorPanel(head, enamel, [.12, .21, .075], [-.44, .1, .41], .03);
      armorPanel(head, enamel, [.12, .21, .075], [.44, .1, .41], .03);
    }
  }

  if (key !== 'hockey_robot' || !accessoryKey?.endsWith('visor')) addAccessory(head, body, accessoryKey, glow, gold);
  const bowl = createBowl(root, bowlKey, colors);
  const trickPuck = cylinder(root, material(0x10202b, .3, .5), .105, .055, [0, -.81, .59]);
  mesh(new THREE.TorusGeometry(.077, .008, 8, 24), glow, [1, 1, 1], [0, .031, 0], trickPuck).rotation.x = Math.PI / 2;
  const stick = joint(rightArm, [.02, -.7, .19]);
  armorPanel(stick, material(0x152b3c, .35, .4), [.045, .62, .05], [0, -.21, .08], .012, [.22, 0, -.14]);
  armorPanel(stick, light, [.27, .065, .07], [-.08, -.51, .14], .02);
  [-.1, -.15, -.2].forEach(y => armorPanel(stick, glow, [.052, .018, .055], [0, y, .08], .005));
  trickPuck.visible = stick.visible = false;
  const animateDetails = (_seconds: number, p: number | null) => {
    const active = p !== null && p > 0 && p < 1;
    trickPuck.visible = stick.visible = active;
    if (!active || p === null) return;
    const s = Math.sin(p * Math.PI), lead = Math.sin(p * Math.PI * 4);
    trickPuck.position.set(.3 + lead * .22 * s, -.81, .57 + Math.cos(p * Math.PI * 4) * .07 * s);
    rightArm.rotation.x -= .22 * s;
    rightArm.rotation.z += lead * .22 * s;
    root.rotation.y += lead * .12 * s;
    head.rotation.x += .16 * s;
    leftArm.rotation.z -= Math.sin(Math.max(0, (p - .65) / .35) * Math.PI) * .65;
  };
  root.scale.setScalar(.94);
  root.position.y = .72;
  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, tail, eyes, bowl, hover, stride, animateDetails };
}

function weightedMotion(key: string | null | undefined): Motion {
  if (key && key !== 'hockey_robot') {
    const motions: Motion[] = ['signature', 'look', 'signature', 'wave', 'hop', 'stretch'];
    return motions[Math.floor(Math.random() * motions.length)];
  }
  const common: Motion[] = ['look', 'wave', 'hop', 'stretch', 'celebrate', 'look'];
  return common[Math.floor(Math.random() * common.length)];
}

const actionDuration: Record<Motion, number> = { idle: 1.2, look: 1.8, stretch: 1.7, sleep: 3.2, wave: 1.6, hop: 1.25, turn: 1.45, feed: 2.1, celebrate: 1.8, signature: 2.8 };

export default function Companion3D({ petKey, skinKey, accessoryKey, bowlKey, action, actionToken, className = '', compact = false, interactive = true, label = '3D-компаньон', onInteract }: Companion3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const commandRef = useRef<{ action: Motion; token: number } | null>(null);
  const suppressClickRef = useRef(false);
  const [fallback, setFallback] = useState(false);
  const [motionLabel, setMotionLabel] = useState<Motion>('idle');
  const [reduceMotion, setReduceMotion] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (action) commandRef.current = { action, token: performance.now() };
  }, [action, actionToken]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    } catch {
      setFallback(true);
      return;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const isRobot = !petKey || petKey === 'hockey_robot';
    renderer.toneMappingExposure = isRobot ? 1.12 : 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(compact ? 29 : 34, 1, .1, 30);
    const ambient = new THREE.HemisphereLight(0xc8f7ff, 0x061522, isRobot ? 2.3 : 1.8);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xdffbff, isRobot ? 4.2 : 3.4);
    keyLight.position.set(-3.4, 5.2, 4.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.normalBias = .025;
    scene.add(keyLight);
    const rim = new THREE.PointLight(paletteFor(skinKey, petKey)[3], 6.2, 8, 2);
    rim.position.set(3, 2.5, 1.2);
    scene.add(rim);
    {
      const fill = new THREE.DirectionalLight(0xe8f3ff, 1.5);
      fill.position.set(3, 1.4, 4);
      scene.add(fill);
      const edge = new THREE.DirectionalLight(0x92ddff, 2.4);
      edge.position.set(-2, 3, -4);
      scene.add(edge);
    }

    const rig = buildRig(petKey, skinKey, accessoryKey, bowlKey);
    scene.add(rig.root);
    scene.updateMatrixWorld(true);
    scene.attach(rig.bowl);
    // Reserve the full animated silhouette, including jump height and raised arms.
    const framing = new THREE.Box3().setFromObject(rig.root).union(new THREE.Box3().setFromObject(rig.bowl));
    framing.expandByScalar(.12);
    framing.max.y += .5;
    framing.min.x -= .3;
    framing.max.x += .15;
    if (petKey === 'snow_owl') { framing.min.x -= .4; framing.max.x += .4; }
    const frameCenter = framing.getCenter(new THREE.Vector3());
    const frameSize = framing.getSize(new THREE.Vector3());
    const headRestPosition = rig.head.position.clone();
    const baseHeadRotation = new THREE.Euler();
    const bowlRestPosition = rig.bowl.position.clone();
    host.dataset.bowlDetached = String(rig.bowl.parent === scene);
    host.dataset.bowlStable = 'true';
    host.dataset.headStable = 'true';
    const floorY = new THREE.Box3().setFromObject(rig.bowl).min.y - .015;
    const ground = mesh(new THREE.CircleGeometry(1.28, 48), new THREE.MeshBasicMaterial({ color: 0x06121d, transparent: true, opacity: .46, depthWrite: false }), [1.18, .42, 1], [0, floorY, .05], scene);
    ground.rotation.x = -Math.PI / 2;

    let width = 0;
    let height = 0;
    const lite = isLowEndDevice();
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth; height = nextHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.25 : compact ? 1.5 : 1.8));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
      const distance = Math.max(frameSize.y / 2, frameSize.x / (2 * camera.aspect)) / Math.tan(halfFov) + frameSize.z / 2;
      camera.position.set(frameCenter.x, frameCenter.y + (rig.hover ? distance * .24 : .12), frameCenter.z + distance);
      camera.lookAt(frameCenter);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    let visible = true;
    const visibilityObserver = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; }, { rootMargin: '120px' });
    visibilityObserver.observe(host);
    let frame = 0;
    let current: Motion = 'idle';
    let currentStarted = performance.now();
    let nextMotionAt = currentStarted + 900 + Math.random() * 1000;
    let blinkAt = currentStarted + 1300 + Math.random() * 2200;
    let lastCommandToken = 0;
    let eyeScaleReported = false;
    const pointer = new THREE.Vector2(0, 0);
    const targetPointer = new THREE.Vector2(0, 0);
    let manualYaw = 0;
    let renderedYaw = 0;
    let activePointer: number | null = null;
    let captureTarget: Element | null = null;
    let dragStartX = 0;
    let dragStartYaw = 0;

    const begin = (next: Motion, now: number) => {
      current = next;
      currentStarted = now;
      nextMotionAt = now + actionDuration[next] * 1000 + 800 + Math.random() * 1600;
      setMotionLabel(next);
    };
    const point = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      targetPointer.set(THREE.MathUtils.clamp(((event.clientX - rect.left) / Math.max(1, rect.width) - .5) * 2, -1, 1), THREE.MathUtils.clamp(-(((event.clientY - rect.top) / Math.max(1, rect.height) - .5) * 2), -1, 1));
      if (activePointer !== event.pointerId || !interactive) return;
      const delta = event.clientX - dragStartX;
      if (Math.abs(delta) > 4) suppressClickRef.current = true;
      manualYaw = dragStartYaw + delta / Math.max(1, rect.width) * Math.PI * 2;
      const facing = Math.cos(manualYaw);
      host.dataset.view = facing > .55 ? 'front' : facing < -.55 ? 'back' : 'side';
      if (reduceMotion) { rig.root.rotation.y = manualYaw; renderer.render(scene, camera); }
    };
    const down = (event: PointerEvent) => {
      if (!interactive || event.button !== 0) return;
      activePointer = event.pointerId; dragStartX = event.clientX; dragStartYaw = manualYaw;
      suppressClickRef.current = false; host.dataset.dragging = 'true';
      // Keep a tap targeted at the hit button; capturing on the host swallows its click.
      captureTarget = event.target instanceof Element ? event.target : host;
      captureTarget.setPointerCapture?.(event.pointerId);
    };
    const up = (event: PointerEvent) => {
      if (activePointer !== event.pointerId) return;
      activePointer = null; delete host.dataset.dragging;
      if (captureTarget?.hasPointerCapture?.(event.pointerId)) captureTarget.releasePointerCapture(event.pointerId);
      captureTarget = null;
    };
    const leave = () => { if (activePointer === null) targetPointer.set(0, 0); };
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', point);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    host.addEventListener('pointerleave', leave);

    // the pet idles at 30 fps (15 on a weak phone or a low battery); a drag gets the full rate
    let lastDrawn = 0;
    const render = (now: number) => {
      if (!reduceMotion) frame = requestAnimationFrame(render);
      if (!visible || document.hidden) return;
      const step = activePointer !== null ? 0 : lite || isLowPower() ? 1000 / 15 : 1000 / 30;
      if (step && now - lastDrawn < step - 2) return;
      lastDrawn = now;
      const seconds = now / 1000;
      if (commandRef.current && commandRef.current.token !== lastCommandToken) {
        lastCommandToken = commandRef.current.token;
        begin(commandRef.current.action, now);
      } else if (!reduceMotion && now >= nextMotionAt) begin(weightedMotion(petKey), now);
      const duration = actionDuration[current] || 1.4;
      const progress = Math.min(1, (now - currentStarted) / (duration * 1000));
      const pulse = Math.sin(progress * Math.PI);
      const idle = reduceMotion ? 0 : Math.sin(seconds * 2.2) * .03;
      const moving = progress < 1;
      pointer.lerp(targetPointer, .055);

      rig.root.position.x = 0;
      rig.root.position.y = .72 + (rig.hover ? Math.sin(seconds * 2.5) * .08 : idle);
      rig.root.position.z = 0;
      rig.root.rotation.x = 0;
      rig.root.rotation.z = Math.sin(seconds * 1.05) * .015;
      renderedYaw += (manualYaw - renderedYaw) * .12;
      rig.root.rotation.y = renderedYaw + Math.sin(seconds * .7) * .018;
      rig.body.scale.set(1 + idle * .06, 1 - idle * .04, 1 + idle * .04);
      let headTargetX = pointer.y * .12 + (reduceMotion ? 0 : Math.sin(seconds * 1.1) * .035);
      let headTargetY = pointer.x * .26 + (reduceMotion ? 0 : Math.sin(seconds * .65) * .1);
      let headTargetZ = reduceMotion ? 0 : Math.sin(seconds * .85) * .025;
      rig.leftArm.rotation.set(0, 0, .08 + Math.sin(seconds * 1.4) * .02);
      rig.rightArm.rotation.set(0, 0, -.08 - Math.sin(seconds * 1.4) * .02);
      rig.leftLeg.rotation.x = Math.sin(seconds * 1.25) * .025 * rig.stride;
      rig.rightLeg.rotation.x = -Math.sin(seconds * 1.25) * .025 * rig.stride;
      rig.leftLeg.rotation.z = 0;
      rig.rightLeg.rotation.z = 0;
      rig.tail.rotation.y = Math.sin(seconds * 3.4) * .3;
      rig.bowl.rotation.z = 0;

      if (!reduceMotion && moving) {
        if (current === 'wave' || (current === 'signature' && !rig.animateDetails)) {
          rig.rightArm.rotation.z = isRobot
            ? -.08 - pulse * (.85 + Math.sin(progress * Math.PI * 6) * .32)
            : .08 + pulse * (1.8 + Math.sin(progress * Math.PI * 6) * .22);
          headTargetY -= .15 * pulse;
          headTargetZ -= .035 * pulse;
        } else if (current === 'hop') {
          const isRobot = (petKey || 'hockey_robot') === 'hockey_robot';
          const flight = THREE.MathUtils.clamp((progress - .16) / .66, 0, 1);
          const lift = Math.sin(flight * Math.PI);
          const anticipation = progress < .16
            ? Math.sin((progress / .16) * Math.PI) * .055
            : progress > .82 ? Math.sin(((progress - .82) / .18) * Math.PI) * .04 : 0;
          rig.root.position.y += lift * (isRobot ? .34 : .46) - anticipation;
          rig.body.scale.x += anticipation * .32;
          rig.body.scale.y -= anticipation * .58;
          rig.leftArm.rotation.x = -lift * (isRobot ? .26 : .18);
          rig.rightArm.rotation.x = -lift * (isRobot ? .26 : .18);
          rig.leftArm.rotation.z += lift * (isRobot ? .2 : .31);
          rig.rightArm.rotation.z -= lift * (isRobot ? .2 : .31);
          rig.leftLeg.rotation.x -= lift * .14;
          rig.rightLeg.rotation.x -= lift * .14;
          rig.root.rotation.x = -lift * .035;
        } else if (current === 'turn') {
          rig.root.rotation.y = renderedYaw + progress * Math.PI * 2;
          rig.root.position.y += Math.sin(progress * Math.PI) * .12;
        } else if (current === 'look') {
          headTargetY += Math.sin(progress * Math.PI * 2) * .45;
          headTargetX -= .1 * pulse;
        } else if (current === 'stretch') {
          rig.leftArm.rotation.z = .16 + pulse * .88;
          rig.rightArm.rotation.z = -.16 - pulse * .88;
          rig.body.scale.y += pulse * .08;
        } else if (current === 'feed') {
          headTargetX += .56 * pulse;
          rig.root.rotation.z += .06 * pulse;
          rig.root.position.x += .28 * pulse;
          rig.bowl.rotation.z = Math.sin(progress * Math.PI * 5) * .08 * pulse;
        } else if (current === 'celebrate') {
          rig.root.position.y += Math.abs(Math.sin(progress * Math.PI * 2)) * .34;
          rig.leftArm.rotation.z = .24 + pulse * .95;
          rig.rightArm.rotation.z = -.24 - pulse * .95;
          rig.root.rotation.y += Math.sin(progress * Math.PI * 4) * .24;
        }
      }
      rig.head.position.lerp(headRestPosition, .28);
      rig.head.rotation.x += (headTargetX - rig.head.rotation.x) * .16;
      rig.head.rotation.y += (headTargetY - rig.head.rotation.y) * .16;
      rig.head.rotation.z += (headTargetZ - rig.head.rotation.z) * .16;
      // Detail poses are absolute within a frame, including their head offsets.
      baseHeadRotation.copy(rig.head.rotation);
      rig.animateDetails?.(reduceMotion ? 0 : seconds, !reduceMotion && moving && current === 'signature' ? progress : null);
      if (rig.head.position.distanceTo(headRestPosition) > .01
        || Math.abs(rig.head.rotation.x) > .8
        || Math.abs(rig.head.rotation.y) > .9
        || Math.abs(rig.head.rotation.z) > .3) host.dataset.headStable = 'false';
      if (rig.bowl.position.distanceTo(bowlRestPosition) > .001) host.dataset.bowlStable = 'false';
      const blinking = !reduceMotion && now > blinkAt && now < blinkAt + 110;
      rig.eyes.forEach(eye => {
        const baseScaleY = typeof eye.userData.baseScaleY === 'number' ? eye.userData.baseScaleY : (eye.userData.baseScaleY = eye.scale.y);
        eye.scale.y = baseScaleY * (blinking ? .08 : 1);
      });
      if (!eyeScaleReported && rig.eyes.length) {
        host.dataset.eyeAspect = Math.max(...rig.eyes.map(eye => eye.scale.y / Math.max(.001, eye.scale.x))).toFixed(2);
        eyeScaleReported = true;
      }
      if (now > blinkAt + 110) blinkAt = now + 1800 + Math.random() * 3200;
      renderer.render(scene, camera);
      rig.head.rotation.copy(baseHeadRotation);
    };
    if (reduceMotion) render(performance.now());
    else frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', point);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
      host.removeEventListener('pointerleave', leave);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(value => {
            const surface = value as THREE.MeshStandardMaterial;
            surface.map?.dispose(); surface.bumpMap?.dispose(); value.dispose();
          });
        }
      });
      renderer.dispose();
    };
  }, [petKey, skinKey, accessoryKey, bowlKey, compact, reduceMotion]);

  const interact = () => {
    if (!interactive) return;
    if (suppressClickRef.current) { suppressClickRef.current = false; return; }
    commandRef.current = { action: petKey && petKey !== 'hockey_robot' ? 'signature' : Math.random() > .5 ? 'celebrate' : 'wave', token: performance.now() };
    onInteract?.();
  };

  return <div ref={hostRef} className={`companion-3d ${compact ? 'companion-3d--compact' : ''} ${className}`.trim()}
    data-pet-key={petKey || 'hockey_robot'} data-companion-state={motionLabel} data-webgl={fallback ? 'fallback' : 'active'} data-view="front">
    {fallback ? <img src={companionAsset(petKey)} alt="" /> : <canvas ref={canvasRef} aria-hidden="true" />}
    {interactive && <button type="button" className="companion-3d-hit" onClick={interact} aria-label={`${label}. Поздороваться`} title="Поздороваться с компаньоном" />}
  </div>;
}
