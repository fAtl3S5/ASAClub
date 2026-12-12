// Small geometry tools of the match stage: a builder that collects vertex-coloured quads and boxes into one
// BufferGeometry (so the whole static arena is a draw or two), lofted tubes for the figures' parts, and the shader
// patch that lets one instanced mesh wear every team's colours.
import * as THREE from 'three';

export type V3 = [number, number, number];
const _c = new THREE.Color();

/** sRGB hex → linear rgb triple, optionally scaled. */
export function lin(hex: string | number, k = 1): V3 {
  _c.set(hex as THREE.ColorRepresentation);
  return [_c.r * k, _c.g * k, _c.b * k];
}
export function mixRgb(a: V3, b: V3, t: number): V3 { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export function luma(c: V3) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }

export class Builder {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; idx: number[] = [];
  /** A quad a→b→c→d; the normal comes from the winding (materials using these are double-sided). */
  quad(a: V3, b: V3, c: V3, d: V3, color: V3, uv?: [number, number, number, number]) {
    const n = this.pos.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c, d]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.col.push(color[0], color[1], color[2]); }
    const u = uv || [0, 0, 1, 1];
    this.uv.push(u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]);
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  /** A box by its centre and size; `skip` drops faces: any of 'x-','x+','y-','y+','z-','z+'. Normals point outwards. */
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, color: V3, skip = '') {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (!skip.includes('z+')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color);
    if (!skip.includes('z-')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color);
    if (!skip.includes('x+')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color);
    if (!skip.includes('x-')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color);
    if (!skip.includes('y+')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color);
    if (!skip.includes('y-')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color);
  }
  get triangles() { return this.idx.length / 3; }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ---- figure parts: lofts with a per-vertex tint code ----
// tint: 0 = the vertex's own colour, 1 = team colour 1 (jersey), 2 = team colour 2 (trim), 3 = team colour 3 (pants,
// helmet, gloves)
export type Section = { y: number; rx: number; rz: number; x?: number; z?: number; tint: number; color?: V3 };

export class PartBuilder {
  pos: number[] = []; nor: number[] = []; col: number[] = []; tint: number[] = []; idx: number[] = [];
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, tint: number, color?: V3) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.tint.push(tint);
    const c = color || [1, 1, 1]; this.col.push(c[0], c[1], c[2]);
    return this.pos.length / 3 - 1;
  }
  /** Elliptical sections along y joined into a tube; a section's colour is hard-edged (rings are doubled). */
  loft(sections: Section[], seg = 10, capTop = true, capBottom = true) {
    const ring = (s: Section, tint: number, color: V3 | undefined, slope: number) => {
      const first = this.pos.length / 3;
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
        let nx = cx / s.rx, nz = cz / s.rz, ny = slope; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        this.v((s.x || 0) + cx * s.rx, s.y, (s.z || 0) + cz * s.rz, nx, ny, nz, tint, color);
      }
      return first;
    };
    for (let k = 0; k < sections.length - 1; k++) {
      const a = sections[k], b = sections[k + 1];
      const dr = ((a.rx + a.rz) - (b.rx + b.rz)) / 2, dy = Math.abs(b.y - a.y) || 1e-3;
      const slope = (dr / dy) * Math.sign(b.y - a.y) / Math.max(0.05, (a.rx + a.rz + b.rx + b.rz) / 4) * 0.06;
      const r0 = ring(a, a.tint, a.color, slope), r1 = ring(b, a.tint, a.color, slope);
      const up = b.y > a.y;
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg;
        if (up) this.idx.push(r0 + i, r1 + i, r1 + j, r0 + i, r1 + j, r0 + j);
        else this.idx.push(r0 + i, r1 + j, r1 + i, r0 + i, r0 + j, r1 + j);
      }
    }
    const cap = (s: Section, tint: number, color: V3 | undefined, ny: number) => {
      const c = this.v(s.x || 0, s.y, s.z || 0, 0, ny, 0, tint, color);
      const first = this.pos.length / 3;
      for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; this.v((s.x || 0) + Math.cos(a) * s.rx, s.y, (s.z || 0) + Math.sin(a) * s.rz, 0, ny, 0, tint, color); }
      for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; if (ny > 0) this.idx.push(c, first + j, first + i); else this.idx.push(c, first + i, first + j); }
    };
    const top = sections[sections.length - 1], bot = sections[0];
    const topIsLast = top.y > bot.y;
    const hi = topIsLast ? top : bot, lo = topIsLast ? bot : top;
    if (capTop) cap(hi, hi.tint, hi.color, 1);
    if (capBottom) cap(lo, lo.tint, lo.color, -1);
  }
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, tint: number, color?: V3) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const f = (p: V3[], n: V3) => { const i = p.map(q => this.v(q[0], q[1], q[2], n[0], n[1], n[2], tint, color)); this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); };
    f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
    f([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1]);
    f([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0]);
    f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
    f([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0]);
    f([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
  }
  /** A sphere-ish blob (ellipsoid), for the helmet and the head. `cut` keeps only latitudes above it (-1..1). */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, tint: number, color?: V3, seg = 10, rings = 7, cut = -1) {
    const first = this.pos.length / 3;
    const lat0 = Math.asin(Math.max(-1, Math.min(1, cut)));
    for (let r = 0; r <= rings; r++) {
      const lat = lat0 + (Math.PI / 2 - lat0) * (r / rings), sy = Math.sin(lat), cr = Math.cos(lat);
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2, nx = Math.cos(a) * cr, nz = Math.sin(a) * cr;
        this.v(cx + nx * rx, cy + sy * ry, cz + nz * rz, nx, sy, nz, tint, color);
      }
    }
    for (let r = 0; r < rings; r++) for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg, a = first + r * seg + i, b = first + r * seg + j, c = first + (r + 1) * seg + i, d = first + (r + 1) * seg + j;
      this.idx.push(a, c, d, a, d, b);
    }
    if (cut > -1) {   // close the cut
      const c = this.v(cx, cy + Math.sin(lat0) * ry, cz, 0, -1, 0, tint, color);
      for (let i = 0; i < seg; i++) this.idx.push(c, first + i, first + (i + 1) % seg);
    }
  }
  get triangles() { return this.idx.length / 3; }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 1));
    g.setIndex(new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}

/** Patches a material so each vertex takes its own colour or one of the instance's team colours (attributes iC1..iC3),
 * and optionally makes the instance hop (the crowd): uniforms uTime / uExcite / uExciteAway, attribute aPhase. */
export function tintPatch<T extends THREE.Material>(m: T, key: string, crowd?: { uTime: { value: number }; uExcite: { value: number }; uExciteAway: { value: number } }): T {
  m.vertexColors = true;
  m.onBeforeCompile = (shader) => {
    if (crowd) { shader.uniforms.uTime = crowd.uTime; shader.uniforms.uExcite = crowd.uExcite; shader.uniforms.uExciteAway = crowd.uExciteAway; }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float tint;
attribute vec3 iC1;
${crowd ? 'attribute float aPhase;\nuniform float uTime;\nuniform float uExcite;\nuniform float uExciteAway;' : 'attribute vec3 iC2;\nattribute vec3 iC3;'}`)
      .replace('#include <color_vertex>', crowd
        ? 'vColor = tint < 0.5 ? color : color * iC1;'
        : 'vColor = tint < 0.5 ? color : tint < 1.5 ? iC1 : tint < 2.5 ? iC2 : iC3;');
    if (crowd) shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{
  float e = aPhase > 0.9 ? uExciteAway : uExcite;
  float hop = abs(sin(uTime * (6.0 + fract(aPhase * 7.0) * 3.0) + aPhase * 40.0));
  float idle = step(0.985, fract(aPhase * 13.0 + uTime * 0.05)) * 0.18;
  // The outer sleeve vertices rise on a goal. Keep feet close to the seat.
  float sleeve = step(0.325,abs(position.x)) * (1.0-smoothstep(0.13,0.5,position.y));
  transformed.y += sleeve * e * (0.85+hop*0.34);
  transformed.x += sleeve * sign(position.x) * (e*0.09+0.028*sin(uTime*2.0+aPhase*20.0));
  transformed.y += (e * hop * 0.42 + idle) * step(0.3, position.y + 0.3);
  transformed.y *= 1.0 + e * 0.12;
}`);
  };
  m.customProgramCacheKey = () => 'm3d-' + key;
  return m;
}

/** A canvas and its 2D context. */
export function canvas2d(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, g: c.getContext('2d')! };
}
export function canvasTexture(c: HTMLCanvasElement, aniso = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
