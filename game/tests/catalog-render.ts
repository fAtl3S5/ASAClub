import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createCampusCatalogModel } from '../src/components/ClubCampusScene';
import { drawItem, type ItemEnv, type Place } from '../src/components/locker/lockerItems';
import '../src/components/locker/lockerItems7';
import '../src/components/locker/lockerItems9';
import { MatBank } from '../src/components/locker/lockerMats';
import { buildKitMaterials } from '../src/components/locker/kitFigure';
import { crestCanvas, texture } from '../src/components/locker/lockerArt';
import type { KitContext, KitDesign } from '../src/components/locker/kitTemplates';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(320, 260); renderer.setPixelRatio(1); renderer.setClearColor(0, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#dfeeff', '#b6a48f', 2));
const key = new THREE.DirectionalLight('#fff4e3', 3.2); key.position.set(-5, 7, 9); scene.add(key);
const rim = new THREE.DirectionalLight('#b5d5ff', 1.8); rim.position.set(6, 4, -3); scene.add(rim);
const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
const envMap = pmrem.fromScene(room, .04); room.dispose(); pmrem.dispose();
scene.environment = envMap.texture; scene.environmentIntensity = .45;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 1000);
const piece = { template: 'classic', primary: 'navy', secondary: 'white', accent: 'red', finish: 'standard' as const };
const kit: KitDesign = { jersey: { ...piece, logo: 'chest' }, pants: piece, socks: piece, helmet: piece, gloves: piece, skates: piece, stick: piece, number: 17, number_font: 'block', captain: 'C', name_on_back: true };
const ctx: KitContext = { name: 'ASA', hex: { navy: '#25659c', white: '#f1f4f8', red: '#dc3848' }, club: { name: 'ASA', emblem: 'wolf', crest: 'shield', color1_hex: '#25659c', color2_hex: '#f1f4f8' } };
const mats = new MatBank();
const env: ItemEnv = { mats, c1: ctx.club.color1_hex, c2: ctx.club.color2_hex, ctx, kit: buildKitMaterials(kit, ctx, .5), playerName: 'ASA', playerNumber: 17,
  crest: texture(crestCanvas(ctx)), tv: mats.std('#477aaa'), hero: true, plateStyle: '', people: null, steam: mats.std('#d8f1ff', .9, 0, { transparent: true, opacity: .1 }), tier: 2 };

function render(group: THREE.Group, mode: 'locker' | 'city', place?: string) {
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(group), center = bounds.getCenter(new THREE.Vector3());
  group.position.sub(center); group.updateMatrixWorld(true);
  scene.add(group);
  const radius = Math.max(.5, bounds.getSize(new THREE.Vector3()).length());
  camera.position.set(radius * (place === 'wall' ? .35 : .9), radius * (mode === 'city' ? .78 : .55), radius * 1.5);
  camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
  const corners: THREE.Vector3[] = [];
  bounds.translate(center.clone().negate());
  for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) corners.push(new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse));
  const projected = new THREE.Box3().setFromPoints(corners), size = projected.getSize(new THREE.Vector3()), mid = projected.getCenter(new THREE.Vector3());
  const halfH = Math.max(size.y / 2, size.x / 2 / (320 / 260)) * 1.13;
  camera.left = mid.x - halfH * 320 / 260; camera.right = mid.x + halfH * 320 / 260;
  camera.top = mid.y + halfH; camera.bottom = mid.y - halfH; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const result = renderer.domElement.toDataURL('image/webp', .9);
  scene.remove(group);
  return result;
}
(window as any).renderCatalog = (mode: 'locker' | 'city', item: { id: string; w: number; d: number; place: Place; core?: boolean }) => {
  if (mode === 'city') {
    const model = createCampusCatalogModel(item.id, item.core);
    const result = render(model.root, mode); model.dispose(); return result;
  }
  const model = drawItem(item.id, 1, null, item.w, item.d, item.place, env);
  const result = render(model.root, mode, item.place);
  model.root.traverse(node => { if (node instanceof THREE.Mesh && !node.geometry.userData.shared) node.geometry.dispose(); });
  return result;
};
