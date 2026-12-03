// One bank of materials and textures for the whole locker room: every item asks for its materials here, so two sofas
// of the same colour share one material and merge into one draw call.
import * as THREE from 'three';
import { texture } from './lockerArt';

export type Tick = (t: number, dt: number) => void;
type Extra = { emissive?: THREE.ColorRepresentation; ei?: number; transparent?: boolean; opacity?: number; side?: THREE.Side; map?: THREE.Texture | null; flat?: boolean;
  /** A relief from a picture (wood grain, the seams of tiles, a rug's pile). */ bump?: THREE.Texture | null; bumpScale?: number;
  /** Multiplied by the geometry's vertex colours (a wall's shade at its foot). */ vc?: boolean };

const hexKey = (c: THREE.ColorRepresentation) => new THREE.Color(c).getHexString();

export class MatBank {
  private mats = new Map<string, THREE.Material>();
  private texs = new Map<string, THREE.Texture>();
  /** Lit materials; their glow follows the time of day. */
  readonly glows = new Set<THREE.MeshStandardMaterial>();
  night = false;

  std(color: THREE.ColorRepresentation, rough = 0.7, metal = 0.05, o: Extra = {}): THREE.MeshStandardMaterial {
    const key = `s:${hexKey(color)}:${rough}:${metal}:${o.emissive != null ? hexKey(o.emissive) : ''}:${o.ei ?? ''}:${o.transparent ? o.opacity : ''}:${o.side ?? ''}:${o.map?.uuid ?? ''}:${o.flat ? 1 : ''}:${o.bump?.uuid ?? ''}:${o.bumpScale ?? ''}:${o.vc ? 1 : ''}`;
    let m = this.mats.get(key) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: !!o.flat });
      if (o.emissive != null) { m.emissive.set(o.emissive); m.emissiveIntensity = o.ei ?? 1; m.userData.ei = m.emissiveIntensity; this.glows.add(m); this.applyGlow(m); }
      if (o.transparent) { m.transparent = true; m.opacity = o.opacity ?? 0.6; m.depthWrite = false; }
      if (o.side != null) m.side = o.side;
      if (o.map) m.map = o.map;
      if (o.bump) { m.bumpMap = o.bump; m.bumpScale = o.bumpScale ?? 1; }
      if (o.vc) m.vertexColors = true;
      this.mats.set(key, m);
    }
    return m;
  }
  /** A light source: black, lit by its own colour. */
  glow(color: THREE.ColorRepresentation, intensity = 1.6): THREE.MeshStandardMaterial {
    return this.std(0x000000, 1, 0, { emissive: color, ei: intensity });
  }
  /** A picture that shows its own colours whatever the light (screens, neon). */
  basic(key: string, map: THREE.Texture, transparent = false): THREE.MeshBasicMaterial {
    const k = `b:${key}:${map.uuid}:${transparent}`;
    let m = this.mats.get(k) as THREE.MeshBasicMaterial | undefined;
    if (!m) { m = new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false }); if (transparent) m.depthWrite = false; this.mats.set(k, m); }
    return m;
  }
  /** A painted picture lit like the rest of the room. */
  pic(key: string, map: THREE.Texture, rough = 0.8, metal = 0, transparent = false): THREE.MeshStandardMaterial {
    const k = `p:${key}:${map.uuid}:${rough}:${metal}:${transparent}`;
    let m = this.mats.get(k) as THREE.MeshStandardMaterial | undefined;
    if (!m) { m = new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: metal, transparent }); if (transparent) m.alphaTest = 0.05; this.mats.set(k, m); }
    return m;
  }
  /** Any other material under a key, made once. */
  custom<T extends THREE.Material>(key: string, make: () => T): T {
    let m = this.mats.get(key) as T | undefined;
    if (!m) { m = make(); this.mats.set(key, m); }
    return m;
  }
  tex(key: string, paint: () => HTMLCanvasElement, repeat = false): THREE.Texture {
    let t = this.texs.get(key);
    if (!t) { t = texture(paint(), repeat); this.texs.set(key, t); }
    return t;
  }
  addTexture(key: string, t: THREE.Texture) { this.texs.set(key, t); }

  // the materials every item reaches for
  steel() { return this.std(0x9aa3ad, 0.38, 0.75); }
  chrome() { return this.std(0xdfe5ea, 0.18, 0.95); }
  darkMetal() { return this.std(0x3a3f46, 0.45, 0.6); }
  brass() { return this.std(0xc9a44a, 0.32, 0.85); }
  gold() { return this.std(0xd9b23c, 0.25, 0.95); }
  black() { return this.std(0x1b1d21, 0.5, 0.1); }
  white() { return this.std(0xf1f1ee, 0.6, 0.02); }
  rubber() { return this.std(0x23252a, 0.95, 0); }
  oak() { return this.std(0xb88a52, 0.62, 0.02); }
  walnut() { return this.std(0x5b3a22, 0.55, 0.02); }
  glass(tint = 0xd9f3ff, opacity = 0.35) { return this.std(tint, 0.08, 0.1, { transparent: true, opacity }); }
  fabric(color: THREE.ColorRepresentation) { return this.std(color, 0.95, 0); }
  leather(color: THREE.ColorRepresentation) { return this.std(color, 0.42, 0.08); }
  paint(color: THREE.ColorRepresentation) { return this.std(color, 0.55, 0.15); }

  /** Where a material's meshes go when merged: plain opaque colours fold into a few shared vertex-coloured materials
   * (one per roughness / metalness class), plain glows into one; textured, see-through and animated ones stay. */
  collapse(mt: THREE.Material): { mat: THREE.Material; color: THREE.Color | null } {
    const s = mt as THREE.MeshStandardMaterial;
    if (!s.isMeshStandardMaterial || s.map || s.bumpMap || s.transparent || s.side !== THREE.FrontSide || s.flatShading || s.userData.live || s.vertexColors) return { mat: mt, color: null };
    const lit = s.emissive.getHex() !== 0 && (s.userData.ei ?? s.emissiveIntensity) > 0;
    if (lit) {
      if (s.color.getHex() !== 0) return { mat: mt, color: null };
      return { mat: this.vcGlow, color: s.emissive.clone().multiplyScalar(s.userData.ei ?? s.emissiveIntensity) };
    }
    // a few coarse classes (rough in quarters, metal none / half / full): a full room stays at a handful of draws per layer
    const r = Math.round(s.roughness * 4) / 4, m = s.metalness < 0.3 ? 0 : s.metalness < 0.7 ? 0.5 : 1;
    const key = `vc:${r}:${m}`;
    let v = this.mats.get(key);
    if (!v) { v = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: m }); this.mats.set(key, v); }
    return { mat: v, color: s.color };
  }
  readonly vcGlow = new THREE.MeshBasicMaterial({ vertexColors: true });

  setNight(night: boolean) {
    this.night = night;
    for (const m of this.glows) this.applyGlow(m);
    this.vcGlow.color.setScalar(night ? 1.25 : 0.8);
  }
  private applyGlow(m: THREE.MeshStandardMaterial) { m.emissiveIntensity = (m.userData.ei ?? 1) * (this.night ? 1.25 : 0.8); }

  dispose() {
    for (const m of this.mats.values()) m.dispose();
    this.vcGlow.dispose();
    for (const t of this.texs.values()) t.dispose();
    this.mats.clear(); this.texs.clear(); this.glows.clear();
  }
}
