// Offline asset renderer. Uses the exact meshes used by the live companion.
import * as THREE from 'three';
import { buildRig } from '../src/components/shop/Companion3DScene';

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(320, 320); renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

export function portrait(key: string, variant: string) {
  const scene = new THREE.Scene();
  const rig = buildRig(key, variant.startsWith('pet_skin_') ? variant : null,
    variant.startsWith('pet_accessory_') ? variant : null, variant.startsWith('pet_bowl_') ? variant : null);
  scene.add(rig.root); scene.updateMatrixWorld(true); scene.attach(rig.bowl);
  const bowlOnly = variant.startsWith('pet_bowl_');
  if (bowlOnly) scene.remove(rig.root); else scene.remove(rig.bowl);
  const target = bowlOnly ? rig.bowl : rig.root;
  target.rotation.y = variant === 'pet_accessory_jetpack' ? Math.PI * .78 : -.16;
  scene.add(new THREE.HemisphereLight(0xc8f7ff, 0x061522, 1.8));
  const keyLight = new THREE.DirectionalLight(0xdffbff, 3.4); keyLight.position.set(-3, 5, 5); scene.add(keyLight);
  const rim = new THREE.DirectionalLight(0x92ddff, 2.4); rim.position.set(-2, 3, -4); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xe8f3ff, 1.5); fill.position.set(3, 1.4, 4); scene.add(fill);
  const box = new THREE.Box3().setFromObject(target), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 30);
  const distance = Math.max(size.x, size.y) * .58 / Math.tan(THREE.MathUtils.degToRad(16)) + size.z * .5;
  camera.position.set(center.x, center.y + (bowlOnly ? distance * .65 : key === 'orbit_drone' ? distance * .28 : .14), center.z + distance);
  camera.lookAt(center); renderer.render(scene, camera);
  const result = { image: renderer.domElement.toDataURL('image/webp', .92), calls: renderer.info.render.calls };
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  [rig.root, rig.bowl].forEach(root => root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    resources.add(object.geometry);
    (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => {
      resources.add(material);
      for (const texture of [material.map, material.bumpMap]) if (texture) resources.add(texture);
    });
  }));
  resources.forEach(resource => resource.dispose());
  return result;
}
