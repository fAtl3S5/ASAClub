import * as THREE from 'three';
import * as S from './state';
import type { Dims } from './arena';

// Reusable ice spray, edge markings and moving arena lights. Fixed-size GPU buffers.
export function iceFX(scene: THREE.Scene, d: Dims, quality: number) {
  const count = quality === 0 ? 70 : 165;
  const flakes = new Float32Array(count * 3),
    lines = new Float32Array(count * 6);
  const snowGeo = new THREE.BufferGeometry(),
    tracksGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3).setUsage(THREE.DynamicDrawUsage));
  tracksGeo.setAttribute('position', new THREE.BufferAttribute(lines, 3).setUsage(THREE.DynamicDrawUsage));
  const particles = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      size: 0.062,
      color: 0xffffff,
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
    }),
  );
  const tracks = new THREE.LineSegments(
    tracksGeo,
    new THREE.LineBasicMaterial({ color: 0x5482a7, transparent: true, opacity: 0.24, depthWrite: false }),
  );
  particles.frustumCulled = tracks.frustumCulled = false;
  scene.add(particles, tracks);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!,
    g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.9)');
  g.addColorStop(0.73, 'rgba(255,255,255,.43)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas),
    plane = new THREE.PlaneGeometry(1, 1);
  const lights = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      color: i % 2 ? 0x00daff : 0x0064fa,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(plane, m);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    return mesh;
  });
  let prev = -1;
  return {
    update(P: Float32Array, t: number, show = 0, goal = 0) {
      if (t === prev) return;
      prev = t;
      let n = 0;
      for (let id = 0; id < S.N; id++) {
        const o = id * S.STRIDE,
          x = P[o],
          z = P[o + 1],
          vx = P[o + S.VX],
          vz = P[o + S.VZ],
          speed = Math.hypot(vx, vz);
        if (Math.abs(z) > d.b - 0.25 || speed < 1.8 || P[o + S.OFF]) continue;
        const k = Math.min(count - n, Math.round(speed * 1.65));
        for (let j = 0; j < k; j++, n++) {
          const u = (j * 0.618 + id * 0.18 + t * 1.78) % 1,
            side = j % 2 ? 1 : -1,
            w = side * (0.22 + u * 0.41);
          const px = x - u * vx * 0.25 + (w * vz) / speed,
            pz = z - u * vz * 0.25 - (w * vx) / speed;
          flakes[n * 3] = px;
          flakes[n * 3 + 1] = 0.02 + Math.sin(Math.PI * u) * (0.09 + (0.28 * (j % 4)) / 4);
          flakes[n * 3 + 2] = pz;
          const q = n * 6;
          lines[q] = x - vx * 0.048 + (side * 0.23 * vz) / speed;
          lines[q + 1] = 0.021;
          lines[q + 2] = z - vz * 0.048 - (side * 0.23 * vx) / speed;
          lines[q + 3] = lines[q] - vx * (0.06 + u * 0.28);
          lines[q + 4] = 0.021;
          lines[q + 5] = lines[q + 2] - vz * (0.06 + u * 0.28);
        }
      }
      particles.geometry.setDrawRange(0, n);
      tracks.geometry.setDrawRange(0, n * 2);
      tracks.geometry.attributes.position.needsUpdate = true;
      particles.geometry.attributes.position.needsUpdate = true;
      for (const [i, m] of lights.entries()) {
        m.visible = show > 0 || goal !== 0;
        if (!m.visible) continue;
        const a = (i * Math.PI) / 3 + t * 1.8,
          w = (goal ? 5.6 : 7) + Math.sin(t * 3 + i);
        m.scale.set(w, w * 1.32, 1);
        m.material.opacity = goal ? 0.23 : 0.49 * show;
        m.material.color.setHex(goal ? 0xff4420 : i % 2 ? 0x26eefa : 0x1370ff);
        m.position.set(
          goal ? goal * d.goalX + Math.cos(a) * 2 : Math.cos(a) * d.a * 0.65,
          0.029,
          Math.sin(a) * d.b * (goal ? 0.35 : 0.64),
        );
      }
    },
    dispose() {
      scene.remove(particles, tracks, ...lights);
      snowGeo.dispose();
      tracksGeo.dispose();
      plane.dispose();
      tex.dispose();
      particles.material.dispose();
      tracks.material.dispose();
      for (const m of lights) m.material.dispose();
    },
  };
}
