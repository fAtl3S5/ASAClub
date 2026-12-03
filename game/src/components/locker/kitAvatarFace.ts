import * as THREE from 'three';

// The imported helmet's opaque visor was fused with the face. A small curved
// facial surface restores the nose, eyelids and cheeks behind real protection.
export function avatarFaceWidth(y: number): number {
  const t = THREE.MathUtils.clamp((y - 1.64) / .142, 0, 1);
  return .026 + .055 * Math.sin(Math.pow(t, .48) * Math.PI * .63);
}
export function avatarFaceGeometry(): THREE.BufferGeometry {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const columns = 48, rows = 48;
  const bump = (value: number, width: number) => Math.exp(-Math.pow(value / width, 2));
  for (let row = 0; row <= rows; row++) {
    const y = 1.64 + row / rows * .142, width = avatarFaceWidth(y);
    for (let col = 0; col <= columns; col++) {
      const t = col / columns * 2 - 1, across = t * width;
      // Wrap past the cheek to the original side of the head. Stopping at a
      // forward-facing plane leaves an open seam when the camera reaches 90°.
      let depth = -.015 + .094 * Math.sqrt(Math.max(0, 1 - t * t));
      depth += .027 * bump(across, .014) * bump(y - 1.718, .013); // nose tip
      depth += .010 * bump(across, .010) * bump(y - 1.742, .026); // nose bridge
      depth += .005 * bump(across, .037) * bump(y - 1.686, .012); // mouth and philtrum
      depth += .005 * bump(across, .035) * bump(y - 1.654, .012); // chin
      depth -= .002 * (bump(across - .034, .019) + bump(across + .034, .019)) * bump(y - 1.747, .009);
      const lateral = across + .00143;
      positions.push(lateral * .9286646 + depth * .3709205, y, -lateral * .3709205 + depth * .9286646);
      uv.push(across / .175 + .5, (1.798 - y) / .151);
    }
  }
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const a = row * (columns + 1) + col, b = a + columns + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('kitPiece', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3).fill(-1), 1));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}
