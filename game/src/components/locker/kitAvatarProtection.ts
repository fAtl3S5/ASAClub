import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small real meshes, shared by all visor finishes. No transmission render pass
 * or per-frame geometry work: the same head pose shader moves the protection. */
export function createHelmetProtection(
  poseShader: string, time: { value: number }, blink: { value: number }, motion: { value: number },
) {
  const group = new THREE.Group(); group.name = 'HelmetProtection';
  const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  const point = (angle: number, y: number, depth = .117) => {
    const across = Math.sin(angle) * .106, forward = .007 + Math.cos(angle) * depth;
    return new THREE.Vector3(across * .9286646 + forward * .3709205, y, -across * .3709205 + forward * .9286646);
  };
  const bind = (geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial) => {
    geometry.setAttribute('kitPiece', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(3), 1));
    material.onBeforeCompile = shader => {
      shader.uniforms.avatarTime = time; shader.uniforms.avatarBlink = blink; shader.uniforms.avatarMotion = motion;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${poseShader}`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 avatarPosed; poseAvatar(position,objectNormal,avatarPosed,objectNormal);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=avatarPosed;');
    };
    material.customProgramCacheKey = () => 'helmet-protection-pose-v1';
    geometries.push(geometry); materials.push(material);
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false;
    group.add(mesh); return mesh;
  };
  const positions: number[] = [], indices: number[] = [];
  const segments = 28;
  for (let row = 0; row < 2; row++) for (let i = 0; i <= segments; i++) {
    const angle = -1.36 + i / segments * 2.72;
    const y = row ? 1.716 + .024 * Math.abs(Math.sin(angle)) : 1.772;
    positions.push(...point(angle, y).toArray());
  }
  for (let i = 0; i < segments; i++) {
    const next = i + segments + 1;
    indices.push(i, next, i + 1, i + 1, next, next + 1);
  }
  const visorGeometry = new THREE.BufferGeometry();
  visorGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); visorGeometry.setIndex(indices); visorGeometry.computeVertexNormals();
  const visorMaterial = new THREE.MeshPhysicalMaterial({ color: 0xcde7f4, roughness: .12, metalness: .08,
    transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: .08 });
  const visor = bind(visorGeometry, visorMaterial); visor.name = 'ClearVisor'; visor.renderOrder = 3;
  const curve = (points: THREE.Vector3[], radius: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(12, points.length * 2), radius, 5, false);
  const arc = (y: number, radius: number, bottom = false) => curve(Array.from({ length: 17 }, (_, i) => {
    const a = -1.36 + i / 16 * 2.72;
    return point(a, y + (bottom ? .024 * Math.abs(Math.sin(a)) : 0));
  }), radius);
  const join = (parts: THREE.BufferGeometry[]) => {
    const merged = mergeGeometries(parts, false)!; parts.forEach(part => part.dispose()); return merged;
  };
  const rim = bind(join([arc(1.772, .001), arc(1.716, .001, true)]), new THREE.MeshStandardMaterial({ color: 0xd6e7ee, roughness: .24, metalness: .52 }));
  rim.name = 'VisorEdges';
  const bars = [arc(1.769, .0019), arc(1.729, .0016), arc(1.693, .0016), arc(1.658, .0021, true)];
  for (const angle of [-1.16, -.70, -.25, .25, .70, 1.16]) {
    bars.push(curve([point(angle, 1.769), point(angle, 1.719, .126), point(angle, 1.658 + .024 * Math.abs(Math.sin(angle)))], .00145));
  }
  const cageMaterial = new THREE.MeshStandardMaterial({ color: 0xaab9c8, roughness: .3, metalness: .72 });
  const cage = bind(join(bars), cageMaterial); cage.name = 'FullCage';
  return {
    group,
    update(template: string) {
      const hasVisor = template.startsWith('visor');
      visor.visible = rim.visible = hasVisor; cage.visible = !hasVisor;
      visorMaterial.color.set(template === 'visor_tint' ? 0x536b8d : 0xcde7f4);
      visorMaterial.opacity = template === 'visor_tint' ? .36 : .18;
      cageMaterial.color.set(template === 'cage_pro' ? 0x263446 : 0xaab9c8);
    },
    dispose() { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); group.clear(); },
  };
}
