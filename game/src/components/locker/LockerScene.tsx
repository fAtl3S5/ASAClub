// «Раздевалка» in 3D: a room of w × d cells you can walk all the way round. The floor finish, four walls, and every
// placed thing modelled one by one: lockers with the designed kit hanging in them, plates, lights, wall art, tech,
// furniture, rugs. The walls between the camera and the room slide down to a kerb as the view turns (The Sims' cutaway),
// and the things hanging on them sink away with them. Team mates dress at their stalls and walk out of the team door,
// the coach walks the room with his tablet, the jerseys sway, the TV shows the next match. All still meshes are merged
// per material and the people share one skeleton, so a full 14 × 9 room stays near a hundred draw calls on a phone.
// One finger on the room turns the view round it (and tilts it a little), two fingers pinch to zoom, twist to turn and
// slide to pan; the page's buttons zoom, step to the next corner view and reset. In build mode the ghost (the real
// model, green or red) follows a finger dragged from it, a wall thing snaps to the nearest of the four walls, and a tap
// on the floor or a wall reports the cell.
//
// Hook points for other rooms (feat/house): the room's look comes from `roomStyleFor(kind)` (lockerRoom.ts:
// `registerRoomStyle`), items no built-in model knows are drawn by `registerItemModel` models (lockerItems.ts) before
// the generic fallback; a style with `crew: false` / `door: false` has no team life. The house (feat/house) comes in
// through the two dispatch imports below: houseItems.drawAny and houseRoom.shellFor (its rooms turn the team life off).
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isLowEndDevice, isLowPower } from '../../lib/devicePerf';
import { buildKitMaterials, type KitMaterials } from './kitFigure';
import type { KitContext, KitDesign } from './kitTemplates';
import { blobCanvas, crestCanvas, doorCanvas, puffCanvas, texture, tvScreen } from './lockerArt';
import { Crew, buildDoor, placeDoor, type CrewDoor, type CrewStall } from './lockerCrew';
import { DEFAULT_SIZES, ROOM_H, bake, modelOf, type Baked, type ItemEnv, type LightReq, type Place, type Pool, type Size } from './lockerItems';
import { MatBank, type Tick } from './lockerMats';
import './lockerItems7';                               // round 7: registers the new things' models
import './lockerItems9';
import { drawAny as drawItem } from './houseItems';   // house things, else the locker room's drawItem
import { shellFor as buildShell } from './houseRoom';  // house rooms, else the locker room's buildShell
import { SIDES, WALL_DROP, type Shell, type Side } from './lockerRoom';
import { LOCKER_COLORS, type LockerGhost, type LockerPlaced, type LockerSceneProps } from './lockerTypes';

export type { LockerSceneProps, LockerPlaced, LockerGhost } from './lockerTypes';

/** The page before the builder (slots instead of placed things): still accepted, drawn through an adapter. */
export type LegacyLockerSceneProps = {
  roomKind: string; equipped: Record<string, string>; kit: KitDesign; ctx: KitContext; playerName: string; playerNumber: number;
  selectedSlot: string | null; onSelectSlot: (slot: string | null) => void; onStats?: (calls: number) => void;
};
type Wall = Side;

// ---------------------------------------------------------------- the old slots, placed
const LEGACY_SPOT: Record<string, { place: Place; cx: number; cz: number; wall: Wall | null; rot?: number }> = {
  plate: { place: 'wall', cx: 0, cz: 0, wall: 'back' }, ceiling: { place: 'ceiling', cx: 3, cz: 2, wall: null },
  wall_back: { place: 'wall', cx: 5, cz: 0, wall: 'back' }, wall_left: { place: 'wall', cx: 0, cz: 0, wall: 'left' },
  wall_right: { place: 'wall', cx: 0, cz: 3, wall: 'left' }, door: { place: 'wall', cx: 0, cz: 4, wall: 'left' },
  center: { place: 'floor', cx: 3, cz: 3, wall: null }, corner_l: { place: 'floor', cx: 0, cz: 5, wall: null }, corner_r: { place: 'floor', cx: 7, cz: 5, wall: null },
};
function fromLegacy(p: LegacyLockerSceneProps): { props: LockerSceneProps; slotOf: Map<number, string> } {
  const placed: LockerPlaced[] = [];
  const slotOf = new Map<number, string>();
  let id = 1;
  const eq = p.equipped;
  if (eq.lockers) {
    const level = eq.lockers === 'lockers_steel' ? 1 : eq.lockers === 'lockers_oak' ? 2 : 3;
    for (const cx of [0, 2, 4]) { placed.push({ id, item_id: eq.lockers, place: 'floor', cx, cz: 0, rot: 0, wall: null, color: '', level }); slotOf.set(id++, 'lockers'); }
  }
  for (const [slot, spot] of Object.entries(LEGACY_SPOT)) {
    const item = eq[slot];
    if (!item) continue;
    placed.push({ id, item_id: item, place: spot.place, cx: spot.cx, cz: spot.cz, rot: spot.rot ?? 0, wall: spot.wall, color: '', level: 1 });
    slotOf.set(id++, slot);
  }
  const selectedId = [...slotOf].find(([, s]) => s === p.selectedSlot)?.[0] ?? null;
  return {
    slotOf,
    props: {
      room: { kind: p.roomKind, w: 8, d: 6, wallColor: '', floorItem: eq.floor ?? '' }, placed, sizes: DEFAULT_SIZES,
      kit: p.kit, ctx: p.ctx, playerName: p.playerName, playerNumber: p.playerNumber,
      build: { ghost: null, selectedId }, onItem: i => p.onSelectSlot(slotOf.get(i) ?? null), onStats: p.onStats,
    },
  };
}

// ---------------------------------------------------------------- helpers
const rotOf = (r: number) => ((Math.round(r) % 4) + 4) % 4;
type Spot = { item_id: string; place: Place; cx: number; cz: number; rot: number; wall: Wall | null };
/** Along the back and front walls a wall thing's position is cx, along the left and right ones cz. */
const alongX = (w: Wall | null) => w !== 'left' && w !== 'right';
const alongOf = (w: Wall, cx: number, cz: number) => (alongX(w) ? cx : cz);
/** The turn of a wall's frame (its x along the wall, +z into the room). */
const WALL_ROT: Record<Wall, number> = { back: 0, left: Math.PI / 2, front: Math.PI, right: -Math.PI / 2 };
/** The footprint on the floor (w along x, d along z) after turning. */
function foot(size: Size, rot: number) { return rot % 2 ? { fw: size.d, fd: size.w } : { fw: size.w, fd: size.d }; }
/** A wall's frame at `centre` along it, `inset` into the room. */
function wallMatrix(side: Wall, centre: number, inset: number, room: { w: number; d: number }, out: THREE.Matrix4, y = 0): THREE.Matrix4 {
  out.makeRotationY(WALL_ROT[side]);
  switch (side) {
    case 'back': return out.setPosition(centre, y, inset);
    case 'front': return out.setPosition(centre, y, room.d - inset);
    case 'left': return out.setPosition(inset, y, centre);
    default: return out.setPosition(room.w - inset, y, centre);
  }
}
/** Where an item's own frame sits in the room. `lift` raises a floor thing, lowers a ceiling one, pulls a wall one out. */
function placeMatrix(s: Spot, size: Size, room: { w: number; d: number }, out: THREE.Matrix4, lift = 0): THREE.Matrix4 {
  const r = rotOf(s.rot);
  if (s.place === 'wall') { const w = s.wall ?? 'back'; return wallMatrix(w, alongOf(w, s.cx, s.cz) + size.w / 2, lift, room, out); }
  const { fw, fd } = foot(size, r);
  out.makeRotationY(r * Math.PI / 2);
  return out.setPosition(s.cx + fw / 2, s.place === 'ceiling' ? ROOM_H - lift : lift, s.cz + fd / 2);
}

type Item = { key: string; baked: Baked; size: Size; tv: boolean };
const isTv = (id: string) => modelOf(id) === 'tech_tv' || modelOf(id) === 'tech_tv_wall' || /^h_(tv_unit|home_cinema|gaming_setup|desk)$/.test(id);
const YAW0 = Math.PI / 4;   // the camera at the front-right corner
const QUARTER = Math.PI / 2;
const snapYaw = (y: number) => YAW0 + Math.round((y - YAW0) / QUARTER) * QUARTER;
const ITEM_SINK = 3.3;     // how far the things on a cut-away wall sink (behind the floor and the kerb, then clipped)

// ---------------------------------------------------------------- the component
export default function LockerScene(props: LockerSceneProps | LegacyLockerSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const p: LockerSceneProps = 'roomKind' in props ? fromLegacy(props).props : props;
  const propsRef = useRef(p); propsRef.current = p;
  const syncRef = useRef<((p: LockerSceneProps) => void) | null>(null);

  useEffect(() => {
    const host = hostRef.current, canvasEl = canvasRef.current;
    if (!host || !canvasEl) return;
    let renderer: THREE.WebGLRenderer;
    const lowEnd = isLowEndDevice();
    let wake = () => {};
    const dpr = window.devicePixelRatio || 1;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: !lowEnd && dpr < 2.5, alpha: true, powerPreference: lowEnd ? 'low-power' : 'high-performance' }); }
    catch { host.dataset.webgl = 'fallback'; return; }
    // reduced motion: the camera jumps, the walls drop at once, nothing loops (the QA harness asks for the same with ?still=1)
    const qs = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
    const reduce = (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) || !!qs?.has('still');
    // the phone's tier: 0 weak, 1 middling, 2 strong. It sets the pixel ratio, the lights and the people.
    const forced = qs ? Number(qs.get('tier') ?? NaN) : NaN;   // the QA harness picks a tier
    const tier = forced >= 0 && forced <= 2 ? forced : lowEnd ? 0 : ((navigator.hardwareConcurrency ?? 8) <= 6 || dpr >= 3) ? 1 : 2;
    host.dataset.tier = String(tier);
    let ratioCap = [1, 1.35, 1.75][tier];
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // everything below the base slab is cut: a wall sliding down to its kerb, and what hangs on it, never shows under the room
    renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.4)];
    const scene = new THREE.Scene();
    // Render-target pixels must be regenerated after a WebGL context restore.
    const makeEnvironment = () => {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRoom = new RoomEnvironment();
      try { return pmrem.fromScene(envRoom, 0.04); }
      finally { envRoom.dispose(); pmrem.dispose(); }
    };
    let envTarget = makeEnvironment();
    scene.environment = envTarget.texture;
    // The camera never enters an object: keep more depth precision for thin trim and decals
    // when a large room is fitted on a narrow phone screen.
    const camera = new THREE.PerspectiveCamera(32, 1, 0.3, 120);
    const mats = new MatBank();
    const collapse = (mt: THREE.Material) => mats.collapse(mt);
    const disposables: { dispose(): void }[] = [];

    // the shared bits: steam, soft shadows, light pools, the ghost, the selection
    const puff = texture(puffCanvas()); disposables.push(puff);
    const steamMat = new THREE.PointsMaterial({ map: puff, size: 0.5, color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, sizeAttenuation: true });
    const blobTex = texture(blobCanvas()); blobTex.colorSpace = THREE.NoColorSpace; disposables.push(blobTex);
    const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: blobTex, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const poolMat = new THREE.MeshBasicMaterial({ map: puff, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const ghostOk = new THREE.MeshStandardMaterial({ color: 0x35d07f, emissive: 0x1f9d55, emissiveIntensity: 0.55, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.6 });
    const ghostNo = new THREE.MeshStandardMaterial({ color: 0xff5a4f, emissive: 0xc0302a, emissiveIntensity: 0.55, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.6 });
    const footOk = new THREE.MeshBasicMaterial({ color: 0x35d07f, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const footNo = new THREE.MeshBasicMaterial({ color: 0xff5a4f, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const selMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const gridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false });
    disposables.push(steamMat, blobMat, poolMat, ghostOk, ghostNo, footOk, footNo, selMat, gridMat);

    // lights: the sky, a soft key from above the camera's side, and a few point lights given to the brightest lamps of the room
    const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
    const key = new THREE.DirectionalLight(0xffffff, 1);
    key.position.set(12, 14, 16);
    const keyTarget = new THREE.Object3D(); scene.add(keyTarget); key.target = keyTarget;
    scene.add(hemi, key);
    const points = Array.from({ length: tier === 0 ? 1 : tier === 1 ? 2 : 4 }, () => { const l = new THREE.PointLight(0xffffff, 0, 6, 2); scene.add(l); return l; });

    // ---------------------------------------------------------------- the state
    let shell: Shell | null = null, shellKey = '';
    let kitMats: KitMaterials | null = null, kitKey = '';
    let crest: THREE.Texture | null = null, crestKey = '';
    let tv: ReturnType<typeof tvScreen> | null = null, tvKey = '';
    let doorTex: THREE.Texture | null = null, doorKey = '';
    const tvMat = new THREE.MeshBasicMaterial({ toneMapped: false }); disposables.push(tvMat);
    const items = new Map<number, Item>();
    const layers = { floor: new THREE.Group(), ceil: new THREE.Group(), back: new THREE.Group(), left: new THREE.Group(), front: new THREE.Group(), right: new THREE.Group(), sel: new THREE.Group(), deco: new THREE.Group() };
    for (const g of Object.values(layers)) scene.add(g);
    // the build grid on each wall rides with its wall
    const wallGrids = {} as Record<Wall, THREE.Group>;
    for (const s of SIDES) { wallGrids[s] = new THREE.Group(); scene.add(wallGrids[s]); }
    let layoutKey = '';
    let picks: { id: number; box: THREE.Box3; wall: Wall | null; ceil: boolean }[] = [];
    let liveTicks: Tick[] = [];
    let anyTv = false, anySway = false;
    let lightReqs: LightReq[] = [], poolReqs: Pool[] = [];
    const selLift = new THREE.Vector3();
    let night = false;
    let room = { w: 8, d: 6 };
    // the cutaway: 1 = the wall stands, 0 = it is down to its kerb; `cut` is where each is going
    const wallF: Record<Wall, number> = { back: 1, left: 1, front: 0, right: 0 };
    const cut: Record<Wall, boolean> = { back: false, left: false, front: true, right: true };
    let cutMoving = true;
    // the people and the door
    let crew: Crew | null = null, crewKey = '';
    let door: CrewDoor | null = null;
    // the ghost
    const ghost = new THREE.Group(); scene.add(ghost);
    let ghostMesh: THREE.Mesh | null = null, ghostKey = '';
    const ghostFoot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), footOk); scene.add(ghostFoot); ghostFoot.visible = false;
    let ghostAt: { cx: number; cz: number; wall: Wall | null; fw: number; fd: number; place: Place } | null = null;
    // the selection frame
    let selFrame: THREE.Mesh | null = null, selKey = '';
    // the build grid on the floor
    let grid: THREE.LineSegments | null = null;

    const colorOf = (c: string) => {
      const cur = propsRef.current;
      if (!c) return null;
      if (c === 'club1') return cur.ctx.club.color1_hex;
      if (c === 'club2') return cur.ctx.club.color2_hex;
      if (LOCKER_COLORS[c]) return LOCKER_COLORS[c];
      return /^#[0-9a-f]{6}$/i.test(c) ? c : null;
    };
    const sizeOf = (id: string, place?: Place): Size => {
      const s = propsRef.current.sizes?.[id] ?? DEFAULT_SIZES[id];
      return s ? { w: Math.max(1, s.w), d: Math.max(1, s.d), place: s.place } : { w: 1, d: 1, place: place ?? 'floor' };
    };

    // ---------------------------------------------------------------- building
    const ensureBasics = (cur: LockerSceneProps) => {
      const k = JSON.stringify([cur.kit, cur.ctx.club, cur.ctx.hex]);
      if (k !== kitKey) {
        kitKey = k;
        kitMats?.dispose();
        kitMats = buildKitMaterials(cur.kit, cur.ctx, tier === 2 ? 0.75 : 0.5);
        clearItems();
        crewKey = '';
      }
      const ck = `${cur.ctx.club.name}:${cur.ctx.club.color1_hex}:${cur.ctx.club.color2_hex}:${cur.ctx.crest?.complete ? cur.ctx.crest.src.length : 0}`;
      if (ck !== crestKey) {
        crestKey = ck;
        const old = crest;
        crest = texture(crestCanvas(cur.ctx));
        mats.addTexture(`crest:${ck}`, crest);
        // the crest materials are keyed by name: drop them so they pick up the new picture
        if (old) { clearItems(); shellKey = ''; }
      }
      const tk = `${cur.ctx.club.name}:${cur.ctx.club.color1_hex}:${cur.ctx.club.color2_hex}`;
      if (tk !== tvKey) {
        tvKey = tk;
        tv?.map.dispose();
        tv = tvScreen(cur.ctx.club.name, cur.ctx.club.color1_hex, cur.ctx.club.color2_hex);
        tvMat.map = tv.map; tvMat.needsUpdate = true;
      }
      if (cur.ctx.club.color1_hex !== doorKey) {
        doorKey = cur.ctx.club.color1_hex;
        doorTex?.dispose();
        doorTex = texture(doorCanvas(doorKey));
        layoutKey = '';
      }
    };
    const clearItems = () => { for (const it of items.values()) it.baked.dispose(); items.clear(); layoutKey = ''; ghostKey = ''; };

    /** The team: rebuilt with the kit (their jerseys are the kit's), only in rooms that have a team life. */
    const ensureCrew = () => {
      const wantCrew = shell?.style.crew !== false;
      const k = wantCrew && kitMats ? `${kitKey.length}:${kitKey.slice(0, 64)}:${tier}:${crestKey}` : '';
      if (k === crewKey) return;
      crewKey = k;
      if (crew) { scene.remove(crew.group); crew.dispose(); crew = null; }
      if (!k) return;
      const cur = propsRef.current;
      crew = new Crew(kitMats!, mats, cur.ctx.club.color1_hex, cur.ctx.club.color2_hex, [1, 2, 4][tier], true, blobMat);
      scene.add(crew.group);
      layoutKey = '';
    };

    const rebuildShell = (cur: LockerSceneProps) => {
      const r = cur.room;
      const w = Math.max(4, Math.min(20, Math.round(r.w))), d = Math.max(4, Math.min(16, Math.round(r.d)));
      const k = JSON.stringify([r.kind, w, d, r.wallColor, r.floorItem, crestKey, r.wallFinish ?? '', r.ceiling ?? '']);
      if (k === shellKey) return false;
      shellKey = k;
      if (shell) { scene.remove(shell.group); shell.dispose(); }
      room = { w, d };
      shell = buildShell({ ...r, w, d }, mats, cur.ctx.club.color1_hex, cur.ctx.club.color2_hex, colorOf(r.wallColor), crest!);
      scene.add(shell.group);
      // the grids of build mode: the floor's cells, and the cells along each wall (in that wall's group)
      if (grid) { scene.remove(grid); grid.geometry.dispose(); }
      const fl: number[] = [];
      for (let x = 0; x <= w; x++) fl.push(x, 0.012, 0, x, 0.012, d);
      for (let z = 0; z <= d; z++) fl.push(0, 0.012, z, w, 0.012, z);
      grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(fl, 3)), gridMat);
      scene.add(grid);
      const m4 = new THREE.Matrix4(), pt = new THREE.Vector3();
      for (const s of SIDES) {
        for (const c of [...wallGrids[s].children]) { wallGrids[s].remove(c); (c as THREE.LineSegments).geometry.dispose(); }
        const len = alongX(s) ? w : d, wl: number[] = [];
        wallMatrix(s, len / 2, 0.012, room, m4);
        for (let i = 0; i <= len; i++) for (const y of [0.05, ROOM_H - 0.05]) { pt.set(i - len / 2, y, 0).applyMatrix4(m4); wl.push(pt.x, pt.y, pt.z); }
        for (const y of [0.05, ROOM_H - 0.05]) for (const x of [-len / 2, len / 2]) { pt.set(x, y, 0).applyMatrix4(m4); wl.push(pt.x, pt.y, pt.z); }
        wallGrids[s].add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wl, 3)), gridMat));
        wallGrids[s].visible = false;
      }
      host.style.setProperty('--lk-bg-a', shell.style.bg.day[0]);
      cutMoving = true;
      applyTime();
      fitGoal(true);
      ensureCrew();
      layoutKey = '';
      return true;
    };

    const envFor = (cur: LockerSceneProps, pl: LockerPlaced, roles: Map<number, 'sit' | 'change'>, heroId: number | null, plateStyle: string): ItemEnv => ({
      mats, c1: cur.ctx.club.color1_hex, c2: cur.ctx.club.color2_hex, ctx: cur.ctx, kit: kitMats!, playerName: cur.playerName, playerNumber: cur.playerNumber,
      crest: crest!, tv: tvMat, hero: pl.id === heroId, plateStyle, people: roles.get(pl.id) ?? null, steam: steamMat, tier,
    });

    /** Builds what changed, then lays the room out again when anything moved, appeared or was picked. */
    const layout = (cur: LockerSceneProps) => {
      const shown = cur.placed.filter(pl => pl.cx != null && pl.cz != null);
      const lockersSorted = shown.filter(pl => modelOf(pl.item_id).startsWith('lockers_') && pl.place === 'floor').sort((a, b) => a.id - b.id);
      const heroId = lockersSorted[0]?.id ?? null;
      // the team mates take the last stall of the first lockers (not the player's own stall in a one-stall locker)
      const roles = new Map<number, 'sit' | 'change'>();
      if (crew) {
        let n = [2, 3, 4][tier];
        for (const l of lockersSorted) {
          if (n <= 0) break;
          if (l.id === heroId && sizeOf(l.item_id).w < 2) continue;
          roles.set(l.id, 'sit'); n--;
        }
      }
      const plateStyle = shown.filter(pl => pl.item_id.startsWith('plate_')).sort((a, b) => a.id - b.id)[0]?.item_id ?? '';
      const env0 = `${cur.playerName}|${cur.playerNumber}|${plateStyle}|${cur.ctx.club.color1_hex}|${cur.ctx.club.color2_hex}`;
      const seen = new Set<number>();
      for (const pl of shown) {
        seen.add(pl.id);
        const size = sizeOf(pl.item_id, pl.place);
        const k = `${pl.item_id}|${pl.level}|${pl.color}|${size.w}x${size.d}|${pl.place}|${pl.id === heroId}|${roles.get(pl.id) ?? ''}|${env0}`;
        const old = items.get(pl.id);
        if (old && old.key === k) continue;
        old?.baked.dispose();
        const drawn = drawItem(pl.item_id, pl.level, colorOf(pl.color), size.w, size.d, pl.place, envFor(cur, pl, roles, heroId, plateStyle));
        items.set(pl.id, { key: k, baked: bake(drawn, collapse), size, tv: isTv(pl.item_id) });
      }
      for (const [id, it] of items) if (!seen.has(id)) { it.baked.dispose(); items.delete(id); }
      const b = cur.build;
      const selectedId = b?.selectedId ?? null;
      const hiddenId = b?.ghost && selectedId != null ? selectedId : null;   // the thing being moved: its ghost stands in for it
      const lk = JSON.stringify([shown.map(pl => [pl.id, items.get(pl.id)!.key, pl.cx, pl.cz, pl.rot, pl.wall]), selectedId, hiddenId, shellKey, crewKey, doorKey]);
      if (lk === layoutKey) return;
      layoutKey = lk;
      compose(shown, selectedId, hiddenId, roles);
    };

    const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3();
    type Buckets = Record<'floor' | 'ceil' | Wall | 'sel', Map<THREE.Material, THREE.BufferGeometry[]>>;
    const compose = (shown: LockerPlaced[], selectedId: number | null, hiddenId: number | null, roles: Map<number, 'sit' | 'change'>) => {
      for (const g of Object.values(layers)) {
        for (const c of [...g.children]) {
          g.remove(c);
          const me = c as THREE.Mesh;
          if (me.isMesh && !me.userData.kept) me.geometry.dispose();
          if (c.userData.door) c.traverse(o => { const dm = o as THREE.Mesh; if (dm.isMesh) dm.geometry.dispose(); });
        }
        g.position.set(0, 0, 0);
      }
      const buckets: Buckets = { floor: new Map(), ceil: new Map(), back: new Map(), left: new Map(), front: new Map(), right: new Map(), sel: new Map() };
      picks = []; liveTicks = []; anyTv = false; anySway = false;
      lightReqs = [...(shell?.lights ?? [])]; poolReqs = [...(shell?.pools ?? [])];
      const blobs: number[] = [];
      selLift.set(0, 0, 0);
      const { w, d } = room;
      const blocked = new Uint8Array(w * d);
      const spans: { wall: Wall; a: number; b: number }[] = [];
      const stalls: { id: number; x: number; z: number; yaw: number }[] = [];
      for (const pl of shown) {
        const it = items.get(pl.id);
        if (!it || pl.id === hiddenId) continue;
        const spot: Spot = { item_id: pl.item_id, place: pl.place, cx: pl.cx!, cz: pl.cz!, rot: pl.rot, wall: pl.place === 'wall' ? (pl.wall ?? 'back') : null };
        const M = placeMatrix(spot, it.size, room, new THREE.Matrix4());
        const which: keyof Buckets = pl.id === selectedId ? 'sel' : pl.place === 'wall' ? spot.wall! : pl.place === 'ceiling' ? 'ceil' : 'floor';
        if (which === 'sel') {
          if (pl.place === 'wall') { const r = WALL_ROT[spot.wall!]; selLift.set(Math.sin(r), 0, Math.cos(r)); }
          else selLift.set(0, pl.place === 'floor' ? 1 : -1, 0);
        }
        for (const [mat, geo] of it.baked.parts) {
          const l = buckets[which].get(mat) ?? [];
          const g = geo.clone(); g.applyMatrix4(M); l.push(g);
          buckets[which].set(mat, l);
          if (mat === kitMats?.hangJersey) anySway = true;
        }
        for (const kp of it.baked.keeps) {
          kp.obj.matrix.multiplyMatrices(M, kp.local);
          kp.obj.matrixWorldNeedsUpdate = true;
          kp.obj.userData.kept = true;
          layers[which].add(kp.obj);
        }
        liveTicks.push(...it.baked.ticks);
        if (it.tv) anyTv = true;
        for (const l of it.baked.lights) lightReqs.push({ ...l, pos: l.pos.clone().applyMatrix4(M) });
        for (const pool of it.baked.pools) { tmpV.set(pool.x, 0, pool.z).applyMatrix4(M); poolReqs.push({ ...pool, x: tmpV.x, z: tmpV.z }); }
        picks.push({ id: pl.id, box: it.baked.box.clone().applyMatrix4(M), wall: spot.place === 'wall' ? spot.wall : null, ceil: which === 'ceil' });
        const model = modelOf(pl.item_id);
        if (pl.place === 'floor') {
          const { fw, fd } = foot(it.size, rotOf(pl.rot));
          if (!/rug/.test(model) && !/rug|carpet|kovr/.test(pl.item_id) && !propsRef.current.sizes?.[pl.item_id]?.flat) {   // rugs lie flat: no shadow, people walk over them
            blobs.push(pl.cx! - 0.12, pl.cz! - 0.12, fw + 0.24, fd + 0.24, pl.id === selectedId ? 1 : 0);
            for (let z = pl.cz!; z < Math.min(d, pl.cz! + fd); z++) for (let x = pl.cx!; x < Math.min(w, pl.cx! + fw); x++) blocked[z * w + x] = 1;
          }
          // a stall a team mate dresses at: the bench of the locker's last stall, in room space
          if (roles.has(pl.id)) {
            const n = Math.max(1, Math.round(it.size.w));
            tmpV.set(-it.size.w / 2 + (n - 0.5) * (it.size.w / n), 0, -it.size.d / 2 + 0.33).applyMatrix4(M);
            stalls.push({ id: pl.id, x: tmpV.x, z: tmpV.z, yaw: rotOf(pl.rot) * QUARTER });
          }
        } else if (pl.place === 'wall') {
          const a = alongOf(spot.wall!, pl.cx!, pl.cz!);
          spans.push({ wall: spot.wall!, a, b: a + it.size.w });
        }
      }
      // the team door: on the first free stretch of wall, its still parts merged with that wall's things, its leaf apart
      door = shell?.style.door === false ? null : placeDoor(room, spans, blocked);
      let pivot: THREE.Object3D | null = null, doorSign = -1;
      if (door && doorTex) {
        const built = buildDoor(door, room, mats, doorTex, propsRef.current.ctx.club.color1_hex);
        for (const [mat, g] of built.parts) { const l = buckets[door.wall].get(mat) ?? []; l.push(g); buckets[door.wall].set(mat, l); }
        built.pivot.userData.door = true;
        layers[door.wall].add(built.pivot);
        pivot = built.pivot; doorSign = built.sign;
        host.dataset.door = `${door.wall}:${door.at.toFixed(2)}`;
      } else host.dataset.door = '';
      for (const [name, map] of Object.entries(buckets) as [keyof Buckets, Map<THREE.Material, THREE.BufferGeometry[]>][]) {
        for (const [mat, list] of map) {
          const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
          if (list.length > 1) list.forEach(g => g.dispose());
          if (!merged) continue;
          const me = new THREE.Mesh(merged, mat);
          me.matrixAutoUpdate = false;
          layers[name].add(me);
        }
      }
      // the soft shadows under the floor things: one mesh
      if (blobs.length) {
        const pos: number[] = [], uv: number[] = [];
        for (let i = 0; i < blobs.length; i += 5) {
          const [x, z, bw, bd] = [blobs[i], blobs[i + 1], blobs[i + 2], blobs[i + 3]];
          pos.push(x, 0.006, z, x, 0.006, z + bd, x + bw, 0.006, z + bd, x, 0.006, z, x + bw, 0.006, z + bd, x + bw, 0.006, z);
          uv.push(0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        const me = new THREE.Mesh(g, blobMat); me.renderOrder = 1; layers.deco.add(me);
      }
      // the team: their stalls, the way to the door, where the coach looks (the lockers)
      if (crew) {
        const free = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < w && cz < d && !blocked[cz * w + cx];
        const st: CrewStall[] = stalls.sort((a, b) => a.id - b.id).map(s => {
          const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
          return { x: s.x, z: s.z, yaw: s.yaw, room: free(Math.floor(s.x + fx * 0.95), Math.floor(s.z + fz * 0.95)) };
        });
        const lx = stalls.length ? stalls.reduce((a, s) => a + s.x, 0) / stalls.length : w / 2, lz = stalls.length ? stalls.reduce((a, s) => a + s.z, 0) / stalls.length : 0;
        crew.layout(room, blocked, st, door, pivot, doorSign, { x: lx, z: lz });
        host.dataset.crew = String(crew.active);
      }
      buildPools();
      assignLights();
      setCamera(cam, camera); applyCut(0, true);
      // one pose of the life, so a still room (reduced motion) still shows its steam and its people turned naturally
      for (const tick of liveTicks) tick(1.7, 0);
      dirty = true;
    };

    // light pools on the floor under the lamps: one additive mesh, the colours in the vertices
    const buildPools = () => {
      for (const c of [...layers.deco.children]) if (c.userData.pools) { layers.deco.remove(c); (c as THREE.Mesh).geometry.dispose(); }
      if (!poolReqs.length) return;
      const pos: number[] = [], uv: number[] = [], col: number[] = [];
      const c = new THREE.Color();
      const k = night ? 0.85 : 0.08;
      for (const pr of poolReqs) {
        const r = pr.r, y = 0.01;
        pos.push(pr.x - r, y, pr.z - r, pr.x - r, y, pr.z + r, pr.x + r, y, pr.z + r, pr.x - r, y, pr.z - r, pr.x + r, y, pr.z + r, pr.x + r, y, pr.z - r);
        uv.push(0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1);
        c.setHex(pr.color).multiplyScalar(pr.k * k);
        for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const me = new THREE.Mesh(g, poolMat); me.userData.pools = true; me.renderOrder = 2; layers.deco.add(me);
    };
    // the brightest lamps get the real point lights, spread out over the room
    const assignLights = () => {
      const sorted = [...lightReqs].sort((a, b) => b.intensity - a.intensity);
      const chosen: LightReq[] = [];
      for (const l of sorted) {
        if (chosen.length >= points.length) break;
        if (chosen.some(c => c.pos.distanceTo(l.pos) < 2.2)) continue;
        chosen.push(l);
      }
      const mult = night ? 1.5 : 0.8;
      points.forEach((pt, i) => {
        const l = chosen[i];
        if (!l) { pt.intensity = 0; return; }
        pt.position.copy(l.pos); pt.color.setHex(l.color); pt.intensity = l.intensity * mult; pt.distance = Math.max(3, l.dist * 1.3);
      });
    };

    // the light presets of round 7 (the room's `light`): each sets the sky, the key light and the exposure on top of the
    // style; «Ночь перед матчем» is the night look at any hour. Colours are made once here, not per frame.
    const tintA = new THREE.Color(), nightSky = new THREE.Color(0x4a6ea8);
    let lightLook = '';
    const applyTime = () => {
      const st = shell?.style;
      if (!st) return;
      mats.setNight(night);
      hemi.color.setHex(st.sky); hemi.groundColor.setHex(st.ground);
      scene.environmentIntensity = night ? 0.18 : 0.45;
      if (night) { hemi.intensity = 0.65; hemi.color.lerp(nightSky, 0.45); key.color.setHex(0xbacaff); key.intensity = 0.5; renderer.toneMappingExposure = 1.08; }
      else { hemi.intensity = 1.05; key.color.setHex(0xfff2e0); key.intensity = 1.5; renderer.toneMappingExposure = 1.0; }
      if (!night) switch (lightLook) {
        case 'look_l_warm': hemi.color.lerp(tintA.setHex(0xffc98a), 0.55); hemi.intensity = 0.95; key.color.setHex(0xffd9a6); key.intensity = 1.35; renderer.toneMappingExposure = 1.02; break;
        case 'look_l_cold': hemi.color.lerp(tintA.setHex(0xcfe6ff), 0.7); hemi.intensity = 1.15; key.color.setHex(0xe6f3ff); key.intensity = 1.55; break;
        case 'look_l_arena': hemi.color.setHex(0xffffff); hemi.intensity = 1.35; key.color.setHex(0xffffff); key.intensity = 2.0; renderer.toneMappingExposure = 1.08; scene.environmentIntensity = 0.6; break;
        case 'look_l_club': hemi.color.lerp(tintA.set(propsRef.current.ctx.club.color1_hex), 0.4); hemi.intensity = 1.0; key.color.setHex(0xffffff).lerp(tintA, 0.25); key.intensity = 1.45; break;
      }
      const [a, b] = night ? st.bg.night : st.bg.day;
      host.style.background = `radial-gradient(120% 90% at 50% 35%, ${a} 0%, ${b} 100%)`;
      host.dataset.tod = night ? 'night' : 'day';
      buildPools(); assignLights();
      dirty = true;
    };

    // ---------------------------------------------------------------- the ghost
    const syncGhost = (cur: LockerSceneProps) => {
      const g = cur.build?.ghost ?? null;
      if (!g) {
        ghost.visible = false; ghostFoot.visible = false; ghostAt = null;
        for (const s of SIDES) wallGrids[s].visible = false;
        return;
      }
      const size = sizeOf(g.item_id, g.place);
      const k = `${g.item_id}|${g.level}|${g.color}|${size.w}x${size.d}|${g.place}|${kitKey.length}|${crestKey}`;
      if (k !== ghostKey) {
        ghostKey = k;
        if (ghostMesh) { ghost.remove(ghostMesh); ghostMesh.geometry.dispose(); ghostMesh = null; }
        const env: ItemEnv = { mats, c1: cur.ctx.club.color1_hex, c2: cur.ctx.club.color2_hex, ctx: cur.ctx, kit: kitMats!, playerName: cur.playerName, playerNumber: cur.playerNumber,
          crest: crest!, tv: tvMat, hero: false, plateStyle: '', people: null, steam: steamMat, tier };
        const baked = bake(drawItem(g.item_id, g.level, colorOf(g.color), size.w, size.d, g.place, env));
        const merged = mergeGeometries([...baked.parts.values()].map(x => { const g = new THREE.BufferGeometry(); g.setAttribute('position', x.attributes.position.clone()); g.setAttribute('normal', x.attributes.normal.clone()); return g; }), false);
        baked.dispose();
        if (merged) { ghostMesh = new THREE.Mesh(merged, ghostOk); ghostMesh.renderOrder = 5; ghost.add(ghostMesh); }
      }
      if (ghostMesh) ghostMesh.material = g.ok ? ghostOk : ghostNo;
      ghostFoot.material = g.ok ? footOk : footNo;
      const r = rotOf(g.rot);
      const { fw, fd } = g.place === 'wall' ? { fw: size.w, fd: 1 } : foot(size, r);
      ghostAt = { cx: g.cx, cz: g.cz, wall: g.place === 'wall' ? (g.wall ?? 'back') : null, fw, fd, place: g.place };
      placeGhost(g.cx, g.cz, ghostAt.wall, g.rot, size);
      ghost.visible = true;
      for (const s of SIDES) wallGrids[s].visible = g.place === 'wall';
    };
    const placeGhost = (cx: number, cz: number, wall: Wall | null, rot: number, size: Size) => {
      const place = ghostAt?.place ?? 'floor';
      placeMatrix({ item_id: '', place, cx, cz, rot, wall }, size, room, tmpM, place === 'floor' ? 0.04 : place === 'wall' ? 0.03 : 0.04);
      tmpM.decompose(ghost.position, ghost.quaternion, ghost.scale);
      const { fw, fd } = place === 'wall' ? { fw: size.w, fd: 1 } : foot(size, rotOf(rot));
      ghostFoot.visible = true;
      if (place === 'wall') {   // a strip on the floor along the foot of its wall, under the span it takes
        const s = wall ?? 'back';
        wallMatrix(s, alongOf(s, cx, cz) + fw / 2, 0.22, room, tmpM, 0.016);
        ghostFoot.position.setFromMatrixPosition(tmpM);
        ghostFoot.rotation.set(-Math.PI / 2, WALL_ROT[s], 0, 'YXZ');
        ghostFoot.scale.set(fw - 0.06, 0.4, 1);
      } else {
        ghostFoot.scale.set(fw - 0.06, fd - 0.06, 1);
        ghostFoot.rotation.set(-Math.PI / 2, 0, 0, 'XYZ'); ghostFoot.position.set(cx + fw / 2, 0.016, cz + fd / 2);
      }
      host.dataset.ghostWall = wall ?? '';
      dirty = true;
    };

    // ---------------------------------------------------------------- the selection frame
    const syncSelection = (cur: LockerSceneProps) => {
      const id = cur.build?.ghost ? null : cur.build?.selectedId ?? null;
      const pl = id != null ? cur.placed.find(x => x.id === id && x.cx != null) : undefined;
      const k = pl ? `${pl.id}:${pl.cx}:${pl.cz}:${pl.rot}:${pl.wall}:${pl.item_id}:${layoutKey.length}` : '';
      if (k === selKey) return;
      selKey = k;
      if (selFrame) { scene.remove(selFrame); selFrame.geometry.dispose(); selFrame = null; }
      if (!pl) return;
      const size = sizeOf(pl.item_id, pl.place);
      const wallPlace = pl.place === 'wall';
      const box = picks.find(pk => pk.id === pl.id)?.box;
      // on the wall the frame hugs the thing itself; on the floor it follows the cells (a ceiling lamp: the cells under it)
      const fw = wallPlace ? size.w : foot(size, rotOf(pl.rot)).fw;
      const fd = wallPlace ? (box ? box.max.y - box.min.y : 1) : foot(size, rotOf(pl.rot)).fd;
      const yMid = wallPlace ? (box ? (box.max.y + box.min.y) / 2 : 1.6) : 0;
      const t = 0.1, m = 0.08, W = fw + 2 * m, D = fd + 2 * m;
      const parts = [[0, -D / 2 + t / 2, W, t], [0, D / 2 - t / 2, W, t], [-W / 2 + t / 2, 0, t, D], [W / 2 - t / 2, 0, t, D]].map(([x, y, a, b]) => new THREE.PlaneGeometry(a, b).translate(x, y, 0));
      const frame = mergeGeometries(parts, false)!; parts.forEach(q => q.dispose());
      // placed in the room once, so a wall thing's frame and its strip on the floor are one mesh (one draw)
      const mx = new THREE.Matrix4();
      if (wallPlace) {
        const s = pl.wall ?? 'back';
        frame.translate(0, yMid, 0.03);
        const strip = new THREE.PlaneGeometry(fw, 0.4).rotateX(-Math.PI / 2).translate(0, 0.02, 0.22);
        const both = mergeGeometries([frame, strip], false)!;
        frame.dispose(); strip.dispose();
        both.applyMatrix4(wallMatrix(s, alongOf(s, pl.cx!, pl.cz!) + fw / 2, 0, room, mx));
        selFrame = new THREE.Mesh(both, selMat);
      } else {
        frame.applyMatrix4(mx.makeRotationX(-Math.PI / 2).setPosition(pl.cx! + fw / 2, 0.02, pl.cz! + fd / 2));
        selFrame = new THREE.Mesh(frame, selMat);
      }
      selFrame.renderOrder = 6;
      scene.add(selFrame);
    };

    // ---------------------------------------------------------------- the camera
    // yaw: round the room (0 = from the front, +z); tilt: the finger's own lift of the view on top of the zoom's pitch
    const cam = { yaw: YAW0, pitch: 0.9, dist: 16, tilt: 0, target: new THREE.Vector3(4, 0.6, 3) };
    const goal = { yaw: YAW0, dist: 16, tilt: 0, target: new THREE.Vector3(4, 0.6, 3) };
    let fitDist = 16;
    let fitted = true;         // zoomed all the way out: the zoom follows the whole room as the view turns
    let yawVel = 0;            // the turn keeps going a little after the finger lets go
    const MIN_DIST = 4.2;
    let width = 1, height = 1;
    const zoomK = (dist: number) => THREE.MathUtils.clamp((dist - MIN_DIST) / Math.max(0.1, fitDist - MIN_DIST), 0, 1);
    const pitchFor = (dist: number, tilt: number) => THREE.MathUtils.clamp(0.52 + 0.33 * zoomK(dist) + tilt, 0.24, 1.22);   // closer in, the view comes down towards eye level
    const setCamera = (c: { yaw: number; pitch: number; dist: number; target: THREE.Vector3 }, to: THREE.PerspectiveCamera) => {
      const cp = Math.cos(c.pitch);
      to.position.set(c.target.x + Math.sin(c.yaw) * cp * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * cp * c.dist);
      to.lookAt(c.target);
      to.updateMatrixWorld();
    };
    // the distance at which the whole room fits the screen (above the page's bottom bar), for any turn of the view
    const probe = new THREE.PerspectiveCamera();
    const corners = Array.from({ length: 12 }, () => new THREE.Vector3());
    const probeCam = { yaw: 0, pitch: 0.85, dist: 10, target: new THREE.Vector3() };
    const computeFit = (yaw: number) => {
      const { w, d } = room;
      probe.copy(camera);
      probeCam.yaw = yaw; probeCam.pitch = THREE.MathUtils.clamp(0.85 + goal.tilt, 0.3, 1.2); probeCam.target.set(w / 2, 0.6, d / 2);
      const e = 0.5;   // the base slab's lip
      let n = 0;
      corners[n++].set(-e, -0.1, -e); corners[n++].set(w + e, -0.1, -e); corners[n++].set(-e, -0.1, d + e); corners[n++].set(w + e, -0.1, d + e);
      // the tops of the walls that stay up for this view (those facing away from the camera)
      const sx = Math.sin(yaw), cz = Math.cos(yaw);
      if (-cz < 0.3) { corners[n++].set(0, ROOM_H, 0); corners[n++].set(w, ROOM_H, 0); }   // back
      if (-sx < 0.3) { corners[n++].set(0, ROOM_H, 0); corners[n++].set(0, ROOM_H, d); }   // left
      if (cz < 0.3) { corners[n++].set(0, ROOM_H, d); corners[n++].set(w, ROOM_H, d); }    // front
      if (sx < 0.3) { corners[n++].set(w, ROOM_H, 0); corners[n++].set(w, ROOM_H, d); }    // right
      let lo = 3, hi = 80;
      for (let i = 0; i < 22; i++) {
        probeCam.dist = (lo + hi) / 2;
        setCamera(probeCam, probe);
        let ok = true;
        for (let j = 0; j < n; j++) {
          tmpV.copy(corners[j]).project(probe);
          if (Math.abs(tmpV.x) > 0.94 || tmpV.y > 0.78 || tmpV.y < -0.72) { ok = false; break; }
        }
        if (ok) hi = probeCam.dist; else lo = probeCam.dist;
      }
      return hi;
    };
    const fitGoal = (snap: boolean) => {
      fitDist = computeFit(goal.yaw);
      goal.dist = fitDist; fitted = true; goal.target.set(room.w / 2, 0.6, room.d / 2);
      if (snap) { cam.dist = goal.dist; cam.yaw = goal.yaw; cam.tilt = goal.tilt; cam.target.copy(goal.target); cam.pitch = pitchFor(cam.dist, cam.tilt); setCamera(cam, camera); applyCut(0, true); }
      dirty = true;
    };
    /** After the view turned: the fit follows, and a fully zoomed-out view stays fitted. */
    const refit = () => {
      fitDist = computeFit(goal.yaw);
      if (fitted) goal.dist = fitDist; else goal.dist = Math.min(goal.dist, fitDist * 1.15);
    };
    /** How far the view may wander from the middle: nowhere fully zoomed out, the whole room closer in. */
    const clampTarget = (v: THREE.Vector3, soft: boolean, dist: number) => {
      const k = 1 - zoomK(dist);
      const ax = (room.w / 2 - 0.5) * k, az = (room.d / 2 - 0.5) * k;
      const cx = room.w / 2, cz = room.d / 2;
      const lim = (x: number, lo: number, hi: number) => (x < lo ? (soft ? lo - (lo - x) * 0.3 : lo) : x > hi ? (soft ? hi + (x - hi) * 0.3 : hi) : x);
      v.x = lim(v.x, cx - ax, cx + ax); v.z = lim(v.z, cz - az, cz + az);
      return v;
    };
    const setZoom = (dist: number) => {
      goal.dist = THREE.MathUtils.clamp(dist, MIN_DIST, fitDist * 1.15);
      fitted = Math.abs(goal.dist - fitDist) < fitDist * 0.03;
    };

    // ---------------------------------------------------------------- the cutaway
    /** The walls the camera stands beyond slide down to a kerb, the others rise again; what hangs on a wall goes with it.
     *  Runs every frame without allocating. */
    const applyCut = (dt: number, reapply = false) => {
      if (!shell) return;
      const px = camera.position.x, pz = camera.position.z;
      let moving = false, flags = reapply;
      for (const s of SIDES) {
        const beyond = s === 'back' ? -pz : s === 'front' ? pz - room.d : s === 'left' ? -px : px - room.w;
        const want = cut[s] ? beyond > 0.15 : beyond > 0.7;   // a little hysteresis, so a wall seen edge-on does not flicker
        if (want !== cut[s]) { cut[s] = want; flags = true; }
        const goalF = cut[s] ? 0 : 1;
        let f = wallF[s];
        if (f !== goalF) {
          f = reduce ? goalF : f + (goalF - f) * (1 - Math.exp(-dt * 9));
          if (Math.abs(f - goalF) < 0.004) f = goalF;
          wallF[s] = f;
          if (f !== goalF) moving = true;
        } else if (!reapply) continue;
        const k = 1 - f;
        shell.walls[s].position.y = -k * WALL_DROP;
        layers[s].position.y = wallGrids[s].position.y = -k * ITEM_SINK;
        layers[s].visible = f > 0.02;
        wallGrids[s].visible = f > 0.5 && ghostAt?.place === 'wall';
        dirty = true;
      }
      cutMoving = moving;
      if (flags) {   // (strings only when a wall changes its way, not every frame of its slide)
        host.dataset.view = SIDES.filter(s => !cut[s]).join(',');
        host.dataset.cut = SIDES.filter(s => cut[s]).join(',');
        dirty = true;
      }
    };

    // ---------------------------------------------------------------- props in
    let lastCmd = propsRef.current.camCmd?.id ?? null;   // a command already there when the scene opens is not replayed
    const sync = (cur: LockerSceneProps) => {
      ensureBasics(cur);
      rebuildShell(cur);
      ensureCrew();
      const look = cur.room.light ?? '';
      const n = cur.timeOfDay === 'night' || look === 'look_l_night';
      if (n !== night || look !== lightLook) { night = n; lightLook = look; applyTime(); }
      layout(cur);
      syncGhost(cur);
      syncSelection(cur);
      if (grid) grid.visible = !!cur.build?.ghost;   // the cells show while something is being placed
      const cmd = cur.camCmd;
      if (cmd && cmd.id !== lastCmd) {
        lastCmd = cmd.id;
        yawVel = 0;
        if (cmd.zoom) setZoom(goal.dist * (cmd.zoom > 0 ? 0.72 : 1.38));
        if (cmd.rotate) {   // to the next corner view that way round
          const k = (goal.yaw - YAW0) / QUARTER;
          const next = cmd.rotate > 0 ? Math.floor(k + 1e-3) + 1 : Math.ceil(k - 1e-3) - 1;
          goal.yaw = YAW0 + next * QUARTER;
          refit();
        }
        if (cmd.reset) {
          goal.yaw = YAW0 + Math.round((goal.yaw - YAW0) / (2 * Math.PI)) * 2 * Math.PI; goal.tilt = 0;
          fitDist = computeFit(goal.yaw); goal.dist = fitDist; fitted = true; goal.target.set(room.w / 2, 0.6, room.d / 2);
        }
        clampTarget(goal.target, false, goal.dist);
      }
      host.dataset.items = String(cur.placed.filter(x => x.cx != null).length);
      host.dataset.ghost = cur.build?.ghost ? `${cur.build.ghost.item_id}:${cur.build.ghost.cx}:${cur.build.ghost.cz}:${cur.build.ghost.wall ?? ''}:${cur.build.ghost.ok ? 'ok' : 'no'}` : '';
      dirty = true;
    };
    syncRef.current = cur => { sync(cur); wake(); };

    // ---------------------------------------------------------------- input
    const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3(), nrm = new THREE.Vector3();
    const rayAt = (x: number, y: number) => {
      const rect = canvasEl.getBoundingClientRect();
      ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
      setCamera(cam, camera);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.ray;
    };
    const plane = new THREE.Plane();
    /** The point where the finger meets the floor (or the height the ceiling lamps hang at). */
    const floorPoint = (x: number, y: number, h = 0) => {
      const ray = rayAt(x, y);
      plane.set(nrm.set(0, 1, 0), -h);
      return ray.intersectPlane(plane, hit) ? hit.clone() : null;
    };
    /** The standing wall under the finger, seen from inside the room: { wall, along, dist }. */
    const wallPoint = (x: number, y: number): { wall: Wall; along: number; dist: number } | null => {
      const ray = rayAt(x, y);
      let best: { wall: Wall; along: number; dist: number } | null = null;
      for (const s of SIDES) {
        if (wallF[s] < 0.5) continue;
        // the wall's inner face and its normal into the room
        if (s === 'back') plane.set(nrm.set(0, 0, 1), 0); else if (s === 'front') plane.set(nrm.set(0, 0, -1), room.d);
        else if (s === 'left') plane.set(nrm.set(1, 0, 0), 0); else plane.set(nrm.set(-1, 0, 0), room.w);
        if (ray.direction.dot(nrm) >= 0) continue;   // seen from behind
        if (!ray.intersectPlane(plane, hit)) continue;
        const along = alongX(s) ? hit.x : hit.z, len = alongX(s) ? room.w : room.d;
        if (along < 0 || along > len || hit.y < 0 || hit.y > ROOM_H + 0.3) continue;
        const dd = ray.origin.distanceTo(hit);
        if (!best || dd < best.dist) best = { wall: s, along, dist: dd };
      }
      return best;
    };
    /** The nearest of the four walls to a point on the floor (inside the room or out past a wall). */
    const nearestWall = (fx: number, fz: number): { wall: Wall; along: number } => {
      const ds: [number, Wall][] = [[fz, 'back'], [fx, 'left'], [room.d - fz, 'front'], [room.w - fx, 'right']];
      let best = ds[0];
      for (const c of ds) if (c[0] < best[0]) best = c;
      return { wall: best[1], along: alongX(best[1]) ? fx : fz };
    };
    const pickItem = (x: number, y: number) => {
      const ray = rayAt(x, y);
      let best: { id: number; d: number } | null = null;
      for (const pk of picks) {
        if ((pk.wall && wallF[pk.wall] < 0.5) || (pk.ceil && !layers.ceil.visible)) continue;
        if (ray.intersectBox(pk.box, hit)) { const dd = ray.origin.distanceTo(hit); if (!best || dd < best.d) best = { id: pk.id, d: dd }; }
      }
      return best?.id ?? null;
    };
    const clampI = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    /** The first cell of a span `fw` wide centred on `along` (as the rows store it: the coordinate across the wall is 0). */
    const wallCell = (wall: Wall, along: number, fw: number) => {
      const len = alongX(wall) ? room.w : room.d;
      const at = clampI(Math.floor(along) - Math.floor((fw - 1) / 2), 0, Math.max(0, len - fw));
      return alongX(wall) ? { cx: at, cz: 0, wall } : { cx: 0, cz: at, wall };
    };
    /** The cell for the ghost under the finger: its top-left cell, centred on the finger and kept inside the room. A wall
     *  thing goes to the wall under the finger, or the nearest of the four walls to the floor under it. */
    const ghostCellAt = (x: number, y: number): { cx: number; cz: number; wall: Wall | null } | null => {
      const g = propsRef.current.build?.ghost;
      if (!g || !ghostAt) return null;
      const { fw, fd } = ghostAt;
      if (g.place === 'wall') {
        const wp = wallPoint(x, y);
        if (wp) return wallCell(wp.wall, wp.along, fw);
        const fp = floorPoint(x, y);
        if (!fp) return null;
        const nw = nearestWall(fp.x, fp.z);
        return wallCell(nw.wall, nw.along, fw);
      }
      const fp = floorPoint(x, y, g.place === 'ceiling' ? ROOM_H - 0.6 : 0);
      if (!fp) return null;
      return { cx: clampI(Math.floor(fp.x) - Math.floor((fw - 1) / 2), 0, Math.max(0, room.w - fw)), cz: clampI(Math.floor(fp.z) - Math.floor((fd - 1) / 2), 0, Math.max(0, room.d - fd)), wall: null };
    };
    const sameSpot = (a: { cx: number; cz: number; wall: Wall | null }, b: { cx: number; cz: number; wall: Wall | null }) =>
      a.wall ? a.wall === b.wall && alongOf(a.wall, a.cx, a.cz) === alongOf(a.wall, b.cx, b.cz) : a.cx === b.cx && a.cz === b.cz && !b.wall;
    const emitGhost = (x: number, y: number) => {
      const c = ghostCellAt(x, y);
      const g = propsRef.current.build?.ghost;
      if (!c || !g || !ghostAt) return;
      if (sameSpot(c, ghostAt)) return;
      ghostAt = { ...ghostAt, cx: c.cx, cz: c.cz, wall: c.wall };
      placeGhost(c.cx, c.cz, c.wall, g.rot, sizeOf(g.item_id, g.place));   // at once, before the page answers
      // the page centres the thing on the cell it gets (spotFromCell): hand it the cell under the finger, not the first one
      const mx = Math.floor((ghostAt.fw - 1) / 2), mz = Math.floor((ghostAt.fd - 1) / 2);
      if (c.wall) propsRef.current.onCell?.(alongX(c.wall) ? c.cx + mx : 0, alongX(c.wall) ? 0 : c.cz + mx, c.wall);
      else propsRef.current.onCell?.(c.cx + mx, c.cz + mz, null);
    };
    const tapCell = (x: number, y: number) => {
      const wp = wallPoint(x, y), fp = floorPoint(x, y);
      const fpIn = fp && fp.x >= 0 && fp.x <= room.w && fp.z >= 0 && fp.z <= room.d;
      if (wp && (!fpIn || wp.dist < rayAt(x, y).origin.distanceTo(fp!))) {
        const c = wallCell(wp.wall, Math.min(wp.along, (alongX(wp.wall) ? room.w : room.d) - 0.001), 1);
        propsRef.current.onCell?.(c.cx, c.cz, c.wall);
      } else if (fpIn) propsRef.current.onCell?.(clampI(Math.floor(fp!.x), 0, room.w - 1), clampI(Math.floor(fp!.z), 0, room.d - 1), null);
    };

    const pointers = new Map<number, { x: number; y: number }>();
    let moved = 0, downAt = 0, dragGhost = false, panDrag = false, pinch0 = 0, dist0 = 0, angle0 = 0, yaw0 = 0, lastMoveT = 0;
    const mid0 = { x: 0, y: 0 };
    const rawTarget = new THREE.Vector3();
    const two = () => { const it = pointers.values(); return [it.next().value!, it.next().value!] as const; };
    const spread = () => { const [a, b] = two(); return Math.hypot(a.x - b.x, a.y - b.y); };
    const angle = () => { const [a, b] = two(); return Math.atan2(b.y - a.y, b.x - a.x); };
    /** Slides the floor under the camera by a screen delta (the finger keeps its spot on the floor). */
    const pan = (dx: number, dy: number) => {
      const k = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * cam.dist) / Math.max(1, height);
      const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
      const kz = k / Math.max(0.5, Math.sin(cam.pitch));
      rawTarget.x += -dx * cy * k - dy * sy * kz;
      rawTarget.z += dx * sy * k - dy * cy * kz;
      goal.target.copy(rawTarget); clampTarget(goal.target, true, goal.dist);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      canvasEl.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      yawVel = 0;
      if (pointers.size === 1) {
        moved = 0; downAt = e.timeStamp; lastMoveT = e.timeStamp; dragGhost = false;   // event time: a busy frame between down and up is still a tap
        rawTarget.copy(goal.target);
        const g = propsRef.current.build?.ghost;
        // the right mouse button, or a finger in build mode away from the ghost, slides the view; otherwise it turns round
        panDrag = (e.pointerType === 'mouse' && (e.button === 2 || e.shiftKey)) || !!g;
        // a finger that lands on (or next to) the ghost drags it, like the city builder
        if (g && ghostAt) {
          const c = ghostCellAt(e.clientX, e.clientY);
          if (c) {
            if (g.place === 'wall') dragGhost = c.wall === ghostAt.wall && Math.abs(alongOf(c.wall!, c.cx, c.cz) - alongOf(ghostAt.wall!, ghostAt.cx, ghostAt.cz)) <= Math.ceil(ghostAt.fw / 2) + 1;
            else dragGhost = Math.abs(c.cx - ghostAt.cx) <= Math.ceil(ghostAt.fw / 2) + 1 && Math.abs(c.cz - ghostAt.cz) <= Math.ceil(ghostAt.fd / 2) + 1;
          }
        }
      }
      if (pointers.size === 2) {
        pinch0 = spread(); dist0 = goal.dist; angle0 = angle(); yaw0 = goal.yaw; moved = 99; dragGhost = false;
        const [a, b] = two(); mid0.x = (a.x + b.x) / 2; mid0.y = (a.y + b.y) / 2; rawTarget.copy(goal.target);
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      prev.x = e.clientX; prev.y = e.clientY;
      if (pointers.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (dragGhost) { emitGhost(e.clientX, e.clientY); return; }
        if (moved < 6) return;
        if (panDrag) pan(dx, dy);
        else {   // turn round the room; up and down tilts the view a little
          const turn = -dx * 0.0095;
          goal.yaw += turn;
          goal.tilt = THREE.MathUtils.clamp(goal.tilt + dy * 0.0032, -0.42, 0.32);
          const dtm = Math.max(8, e.timeStamp - lastMoveT) / 1000;
          yawVel = yawVel * 0.6 + (turn / dtm) * 0.4;
          lastMoveT = e.timeStamp;
          refit();
        }
      } else if (pointers.size === 2 && pinch0 > 0) {
        setZoom((dist0 * pinch0) / Math.max(20, spread()));
        goal.yaw = yaw0 - (angle() - angle0);
        const [a, b] = two();
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        pan(mx - mid0.x, my - mid0.y); mid0.x = mx; mid0.y = my;
        fitDist = computeFit(goal.yaw);
      }
      dirty = true;
    };
    const up = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const wasTwo = pointers.size === 2;
      pointers.delete(e.pointerId);
      if (canvasEl.hasPointerCapture?.(e.pointerId)) canvasEl.releasePointerCapture(e.pointerId);
      if (e.type === 'pointerup' && pointers.size === 0 && moved < 8 && e.timeStamp - downAt < 600) {
        yawVel = 0;
        const cur = propsRef.current;
        if (cur.build?.ghost) emitGhost(e.clientX, e.clientY);
        else {
          const id = pickItem(e.clientX, e.clientY);
          if (id != null) cur.onItem?.(id);
          else if (cur.build) tapCell(e.clientX, e.clientY);
        }
      }
      if (e.timeStamp - lastMoveT > 90) yawVel = 0;   // the finger stopped before it let go: no fling
      if (wasTwo) {
        refit();
        pinch0 = 0;
        if (pointers.size as number > 0) { rawTarget.copy(goal.target); moved = 99; }   // one finger still down: it goes on panning, not turning
      }
      if (pointers.size === 0) { dragGhost = false; clampTarget(goal.target, false, goal.dist); }
      dirty = true;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom(goal.dist * (1 + Math.sign(e.deltaY) * Math.min(0.2, Math.abs(e.deltaY) * 0.0015)));
      clampTarget(goal.target, false, goal.dist);
      dirty = true;
    };
    const noMenu = (e: Event) => e.preventDefault();
    canvasEl.addEventListener('pointerdown', down);
    canvasEl.addEventListener('pointermove', move);
    canvasEl.addEventListener('pointerup', up);
    canvasEl.addEventListener('pointercancel', up);
    canvasEl.addEventListener('wheel', wheel, { passive: false });
    canvasEl.addEventListener('contextmenu', noMenu);

    // ---------------------------------------------------------------- size and the loop
    const pixelRatio = () => Math.min(dpr, ratioCap);
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
      if (w === width && h === height) return;
      const first = width === 1;
      width = w; height = h;
      renderer.setPixelRatio(pixelRatio());
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < h ? 34 : 28;
      camera.updateProjectionMatrix();
      fitDist = computeFit(goal.yaw);
      if (first || fitted) { goal.dist = fitDist; if (first) { cam.dist = goal.dist; cam.pitch = pitchFor(cam.dist, cam.tilt); } }
      dirty = true;
      wake();
    };
    const ro = new ResizeObserver(resize); ro.observe(host);
    let visible = true;
    const io = new IntersectionObserver(en => { visible = en[0]?.isIntersecting ?? true; dirty = true; wake(); }, { rootMargin: '80px' });
    io.observe(host);

    let dirty = true, frame = 0, last = performance.now(), lastLife = 0, tvAcc = 0;
    let contextLost = false;
    let slowSince = 0, slowFrames = 0, shown = 0, lastCalls = -1, lastTris = -1, lastYaw = NaN;
    /** One step of the room's life: the items' ticks, the swaying kit, the people, the TV. */
    let simT = 0;   // (the QA hook can run the life on ahead of the clock)
    const live = (t: number, ldt: number) => {
      for (const tick of liveTicks) tick(t, ldt);
      if (kitMats) kitMats.sway.value = t;
      crew?.tick(t, ldt);
      if (anyTv && tv) {
        tvAcc += ldt;
        if (tvAcc > 0.12) { tv.tick(tvAcc); tvAcc = 0; tvMat.color.setScalar(Math.random() < 0.04 ? 0.82 : 0.95 + Math.random() * 0.05); }
      }
    };
    // DEV only: the QA harness turns the view, freezes the picture for a screenshot and runs the life on by hand
    const devHook = import.meta.env.DEV ? {
      renderer, scene, camera, cam, goal, crew: () => crew, wallF, cut, room: () => room, frozen: false,
      advance(sec: number) { for (let i = 0; i < sec * 30; i++) { simT += 1 / 30; live(performance.now() / 1000 + simT, 1 / 30); } dirty = true; },
      states: () => crew?.states() ?? '',
    } : null;
    if (devHook) (window as unknown as { __locker?: typeof devHook }).__locker = devHook;
    resize();
    sync(propsRef.current);
    fitGoal(true);

    const loop = (now: number) => {
      frame = 0;
      if (!visible || document.hidden || propsRef.current.active === false || contextLost) {
        host.dataset.rendering = 'paused'; last = now; lastLife = now; return;
      }
      frame = requestAnimationFrame(loop);
      host.dataset.rendering = 'active';
      if (devHook?.frozen) { last = now; return; }
      // Cap interaction as well as ambient animation on small GPUs and low battery.
      if (shown > 0 && now - last < (isLowPower() ? 50 : tier === 0 ? 32 : 0)) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      // the fling: the turn runs on and slows down
      if (!pointers.size && Math.abs(yawVel) > 0.02 && !reduce) {
        goal.yaw += yawVel * dt; yawVel *= Math.exp(-dt * 3.2);
        refit();
      } else if (!pointers.size) yawVel = 0;
      // (the target's height follows the zoom, so only x and z are compared)
      const flying = Math.abs(goal.yaw - cam.yaw) > 1e-3 || Math.abs(goal.dist - cam.dist) > 1e-3 || Math.abs(cam.target.x - goal.target.x) + Math.abs(cam.target.z - goal.target.z) > 1e-3
        || Math.abs(pitchFor(cam.dist, cam.tilt) - cam.pitch) > 1e-3 || Math.abs(goal.tilt - cam.tilt) > 1e-3 || cutMoving;
      // the room's life (people, the TV, steam, swaying kit, the pulse of the selection) at 30 fps, 15 on a low battery, none with reduced motion
      const lifeStep = isLowPower() ? 66 : tier === 0 ? 50 : 33;
      const alive = liveTicks.length > 0 || anyTv || anySway || !!selFrame || ghost.visible || (crew?.active ?? 0) > 0;
      const life = !reduce && alive && now - lastLife >= lifeStep;
      if (!dirty && !flying && !life && !pointers.size) return;
      last = now;
      const t = now / 1000 + simT;
      // the camera eases to its goal
      const k = reduce ? 1 : 1 - Math.exp(-dt * (pointers.size ? 16 : 7));
      cam.yaw += (goal.yaw - cam.yaw) * k;
      cam.dist += (goal.dist - cam.dist) * k;
      cam.tilt += (goal.tilt - cam.tilt) * k;
      cam.target.lerp(goal.target, k);
      if (Math.abs(goal.yaw - cam.yaw) < 1e-3 && Math.abs(goal.dist - cam.dist) < 1e-3) { cam.yaw = goal.yaw; cam.dist = goal.dist; }
      cam.target.y = 0.6 + 1.0 * (1 - zoomK(cam.dist));   // closer in, the eye rises to the walls and what hangs on them
      cam.pitch += (pitchFor(cam.dist, cam.tilt) - cam.pitch) * k;
      setCamera(cam, camera);
      // the key light comes from over the camera's shoulder, so every side of the room is lit as it turns to you
      key.position.set(room.w / 2 + Math.sin(cam.yaw + 0.5) * 12, 14, room.d / 2 + Math.cos(cam.yaw + 0.5) * 12);
      keyTarget.position.set(room.w / 2, 0, room.d / 2);
      applyCut(reduce ? 1 : dt);
      // close in, the lamps overhead would hang in front of the camera: they step aside (not while one is placed)
      // Separate hide/show thresholds prevent overhead fittings flashing on pinch and camera turns.
      const wasCeilingVisible = layers.ceil.visible;
      const ceilOn = (zoomK(cam.dist) > (wasCeilingVisible ? 0.16 : 0.28)
        && camera.position.y > ROOM_H + (wasCeilingVisible ? 0.5 : 0.9)) || propsRef.current.build?.ghost?.place === 'ceiling';
      if (layers.ceil.visible !== ceilOn) layers.ceil.visible = ceilOn;
      if (shell?.ceiling && shell.ceiling.visible !== ceilOn) shell.ceiling.visible = ceilOn;
      if (life) {
        const ldt = Math.min(0.1, (now - (lastLife || now)) / 1000);
        lastLife = now;
        live(t, ldt);
        const pulse = 0.5 + 0.5 * Math.sin(t * 4);
        selMat.opacity = 0.55 + 0.4 * pulse;
        footOk.opacity = footNo.opacity = 0.3 + 0.15 * Math.sin(t * 5);
        layers.sel.position.copy(selLift).multiplyScalar(0.07 + 0.025 * Math.sin(t * 3));
      } else if (reduce) layers.sel.position.copy(selLift).multiplyScalar(0.06);
      dirty = false;
      renderer.render(scene, camera);
      shown++;
      const calls = renderer.info.render.calls, tris = renderer.info.render.triangles;
      if (calls !== lastCalls) { lastCalls = calls; host.dataset.calls = String(calls); propsRef.current.onStats?.(calls); }
      if (tris !== lastTris) { lastTris = tris; host.dataset.tris = String(tris); }
      if (shown === 2) host.dataset.ready = '1';
      // the phone cannot keep up (frames over 45 ms for two seconds while moving): lower the pixel ratio a step
      if (shown > 20 && (flying || pointers.size)) {
        if (dt > 0.045) { if (!slowSince) slowSince = now; slowFrames++; } else if (dt < 0.036) { slowSince = 0; slowFrames = 0; }
        if (slowSince && now - slowSince > 2000 && slowFrames > 20 && ratioCap > 0.85) {
          ratioCap = ratioCap > 1.25 ? 1.25 : ratioCap > 1 ? 1 : 0.85;
          renderer.setPixelRatio(pixelRatio()); renderer.setSize(width, height, false);
          host.dataset.quality = String(ratioCap);
          slowSince = 0; slowFrames = 0;
        }
      }
      if (pointers.size === 0 && !flying && cam.yaw !== lastYaw) { lastYaw = cam.yaw; host.dataset.yaw = cam.yaw.toFixed(2); }
    };
    wake = () => {
      if (!frame && visible && !document.hidden && propsRef.current.active !== false && !contextLost) {
        last = performance.now(); lastLife = last; dirty = true; frame = requestAnimationFrame(loop);
      }
    };
    const visibility = () => wake();
    const lost = (event: Event) => { event.preventDefault(); contextLost = true; host.dataset.webgl = 'recovering'; };
    const restored = () => {
      envTarget.dispose();
      envTarget = makeEnvironment();
      scene.environment = envTarget.texture;
      contextLost = false; host.dataset.webgl = 'active'; dirty = true; wake();
    };
    document.addEventListener('visibilitychange', visibility);
    canvasEl.addEventListener('webglcontextlost', lost);
    canvasEl.addEventListener('webglcontextrestored', restored);
    wake();

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      canvasEl.removeEventListener('webglcontextlost', lost); canvasEl.removeEventListener('webglcontextrestored', restored);
      canvasEl.removeEventListener('pointerdown', down); canvasEl.removeEventListener('pointermove', move);
      canvasEl.removeEventListener('pointerup', up); canvasEl.removeEventListener('pointercancel', up);
      canvasEl.removeEventListener('wheel', wheel); canvasEl.removeEventListener('contextmenu', noMenu);
      syncRef.current = null;
      for (const g of Object.values(layers)) for (const c of [...g.children]) {
        g.remove(c); const me = c as THREE.Mesh;
        if (me.isMesh && !me.userData.kept) me.geometry.dispose();
        if (c.userData.door) c.traverse(o => { const dm = o as THREE.Mesh; if (dm.isMesh) dm.geometry.dispose(); });
      }
      for (const s of SIDES) for (const c of wallGrids[s].children) (c as THREE.LineSegments).geometry.dispose();
      for (const it of items.values()) it.baked.dispose();
      crew?.dispose();
      shell?.dispose();
      ghostMesh?.geometry.dispose(); ghostFoot.geometry.dispose(); selFrame?.geometry.dispose();
      grid?.geometry.dispose();
      kitMats?.dispose(); tv?.map.dispose(); doorTex?.dispose();
      mats.dispose();
      for (const x of disposables) x.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (devHook) delete (window as unknown as { __locker?: unknown }).__locker;
    };
  }, []);

  // every render hands the props to the scene; it rebuilds only what changed
  useEffect(() => { syncRef.current?.(p); });

  return (
    <div ref={hostRef} className="lk-scene" data-webgl="active">
      <canvas ref={canvasRef} aria-label="Раздевалка в 3D: ведите пальцем, чтобы обойти комнату со всех сторон; двумя пальцами — приблизить, повернуть и сдвинуть" role="img" />
      <p className="lk-scene-unavailable" role="status">3D временно недоступно. Магазин, интерьер и размещение стрелками работают.</p>
    </div>
  );
}
