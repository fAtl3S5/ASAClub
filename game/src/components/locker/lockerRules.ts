// The builder's placement rules, the same as the server's (backend locker_catalog.check_spot), so the ghost turns red
// before a request is sent. Cells are 1 × 1. Four walls: back (z = 0) and front (z = d) take a position along x in `cx`,
// left (x = 0) and right (x = w) a position along z in `cz`; the coordinate across the wall is always 0. Floor and ceiling
// things cover w × d cells (w and d swap at rot 1 and 3) and only collide with things of the same place; a rug (`flat`)
// only collides with other rugs, so furniture stands on it. Wall things are w wide and collide on the same wall only.
import type { LockerPlaced, LockerWall } from './lockerTypes';

export type Place = 'floor' | 'wall' | 'ceiling';
export type Wall = LockerWall;
export type Sizes = Record<string, { w: number; d: number; place: Place; flat?: boolean }>;
export type Spot = { cx: number; cz: number; rot: number; wall: Wall | null };
type Room = { w: number; d: number };

/** The walls in the order «Повернуть» walks them (a quarter turn round the room each time). */
export const WALL_ORDER: Wall[] = ['back', 'right', 'front', 'left'];
/** back and front run along x (position in cx), left and right along z (position in cz). */
export const alongX = (wall: Wall | null) => wall === 'back' || wall === 'front' || wall == null;
export const wallLength = (wall: Wall, room: Room) => (alongX(wall) ? room.w : room.d);
/** A wall thing's position along its wall. */
export const wallPos = (s: { cx: number | null; cz: number | null; wall: Wall | null }) => (alongX(s.wall) ? s.cx ?? 0 : s.cz ?? 0);
const onWall = (wall: Wall, pos: number): Spot => (alongX(wall) ? { cx: pos, cz: 0, rot: 0, wall } : { cx: 0, cz: pos, rot: 0, wall });

export function footprint(sizes: Sizes, itemId: string, rot: number): [number, number] {
  const s = sizes[itemId];
  if (!s) return [1, 1];
  return rot % 2 ? [s.d, s.w] : [s.w, s.d];
}

/** Wall things keep rot 0 and the coordinate across the wall at 0; floor and ceiling things have no wall. */
export function normalize(sizes: Sizes, itemId: string, spot: Spot): Spot {
  if (sizes[itemId]?.place === 'wall') {
    const wall: Wall = spot.wall ?? 'back';
    return onWall(wall, alongX(wall) ? spot.cx : spot.cz);
  }
  return { cx: spot.cx, cz: spot.cz, rot: ((spot.rot % 4) + 4) % 4, wall: null };
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;

/** What cuts the walls of a house room of w × d cells, as the scene draws it (houseRoom.ts) and the server checks it
 *  (locker_catalog.house_openings): high windows on the back wall (two from 7 cells wide), a tall window in the middle of
 *  the right wall, the doorway to the hall at the start of the front wall. Cells are [first, last] along the wall. */
export type Opening = { first: number; last: number; kind: 'window' | 'door' };
export function houseOpenings(room: Room): Record<Wall, Opening[]> {
  const eps = 1e-6;
  const span = (a: number, b: number, kind: Opening['kind']): Opening => ({ first: Math.max(0, Math.floor(a + eps)), last: Math.ceil(b - eps) - 1, kind });
  const n = room.w >= 7 ? 2 : 1, ww = Math.min(1.5, room.w / (n + 1.6));
  return {
    back: (n === 1 ? [room.w / 2] : [room.w / 4, (3 * room.w) / 4]).map(c => span(c - ww / 2, c + ww / 2, 'window')),
    left: [],
    front: [span(0.55, 1.55, 'door')],
    right: room.d >= 4 ? [span(room.d / 2 - 0.8, room.d / 2 + 0.8, 'window')] : [],
  };
}
/** Things that may hang over a window. */
const OVER_OPENINGS = new Set(['h_curtains']);

/** Why the thing cannot stand here, or null when it can. `others` are the other things of the same room (stored ones are
 *  skipped). `openings`: the windows and the doorway of a house room (a wall thing may not hang over them). */
export function spotProblem(sizes: Sizes, itemId: string, spot: Spot, room: Room, others: LockerPlaced[], openings?: Record<Wall, Opening[]>): string | null {
  const it = sizes[itemId];
  if (!it) return 'Это не ставится';
  const s = normalize(sizes, itemId, spot);
  const standing = others.filter(o => o.cx != null && o.cz != null && sizes[o.item_id]);
  if (it.place === 'wall') {
    const pos = wallPos(s);
    if (pos < 0 || pos + it.w > wallLength(s.wall!, room)) return 'Не помещается на стене';
    if (openings && !OVER_OPENINGS.has(itemId)) {
      const hit = openings[s.wall!].find(o => pos <= o.last && o.first < pos + it.w);
      if (hit) return hit.kind === 'door' ? 'Здесь дверной проём' : 'Здесь окно';
    }
    for (const o of standing) {
      if (sizes[o.item_id].place !== 'wall' || (o.wall ?? 'back') !== s.wall) continue;
      const opos = wallPos(o);
      if (overlap(pos, pos + it.w, opos, opos + sizes[o.item_id].w)) return 'На стене уже что-то висит';
    }
    return null;
  }
  const [w, d] = footprint(sizes, itemId, s.rot);
  if (s.cx < 0 || s.cz < 0 || s.cx + w > room.w || s.cz + d > room.d) return 'Не помещается в комнате';
  const flat = !!it.flat;
  for (const o of standing) {
    const os = sizes[o.item_id];
    if (os.place !== it.place || !!os.flat !== flat) continue;
    const [ow, od] = footprint(sizes, o.item_id, o.rot);
    if (overlap(s.cx, s.cx + w, o.cx!, o.cx! + ow) && overlap(s.cz, s.cz + d, o.cz!, o.cz! + od)) return flat ? 'Здесь уже лежит ковёр' : 'Место занято';
  }
  return null;
}

/** Keeps a spot inside the room (or on its wall) for this footprint. */
export function clampSpot(sizes: Sizes, itemId: string, spot: Spot, room: Room): Spot {
  const s = normalize(sizes, itemId, spot);
  const it = sizes[itemId];
  if (!it) return s;
  if (it.place === 'wall') return onWall(s.wall!, Math.max(0, Math.min(wallLength(s.wall!, room) - it.w, wallPos(s))));
  const [w, d] = footprint(sizes, itemId, s.rot);
  return { ...s, cx: Math.max(0, Math.min(room.w - w, s.cx)), cz: Math.max(0, Math.min(room.d - d, s.cz)) };
}

/** The wall nearest to a floor cell. */
export function nearestWall(cx: number, cz: number, room: Room): Wall {
  const dist: [Wall, number][] = [['back', cz], ['left', cx], ['front', room.d - 1 - cz], ['right', room.w - 1 - cx]];
  return dist.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

/** A tapped cell becomes the spot of the thing: centred on the tap for floor and ceiling things; along the tapped wall
 *  for wall things (a floor tap picks the nearest of the four walls). */
export function spotFromCell(sizes: Sizes, itemId: string, cur: Spot, cell: { cx: number; cz: number; wall: Wall | null }, room: Room): Spot {
  const it = sizes[itemId];
  if (!it) return cur;
  if (it.place === 'wall') {
    const wall: Wall = cell.wall ?? nearestWall(cell.cx, cell.cz, room);
    const mid = Math.floor((it.w - 1) / 2);
    return clampSpot(sizes, itemId, onWall(wall, (alongX(wall) ? cell.cx : cell.cz) - mid), room);
  }
  const [w, d] = footprint(sizes, itemId, cur.rot);
  return clampSpot(sizes, itemId, { cx: cell.cx - Math.floor((w - 1) / 2), cz: cell.cz - Math.floor((d - 1) / 2), rot: cur.rot, wall: null }, room);
}

/** «Повернуть»: a quarter turn for floor and ceiling things; a wall thing goes on to the next wall round the room
 *  (back → right → front → left), keeping its place along the wall as far as it fits. */
export function turnSpot(sizes: Sizes, itemId: string, cur: Spot, room: Room): Spot {
  if (sizes[itemId]?.place === 'wall') {
    const from = cur.wall ?? 'back';
    const next = WALL_ORDER[(WALL_ORDER.indexOf(from) + 1) % WALL_ORDER.length];
    return clampSpot(sizes, itemId, onWall(next, wallPos(cur)), room);
  }
  return clampSpot(sizes, itemId, { ...cur, rot: (cur.rot + 1) % 4 }, room);
}

/** The first free spot near the middle (floor, ceiling) or along the walls (back, left, front, right); the middle when all is taken. */
export function firstFreeSpot(sizes: Sizes, itemId: string, room: Room, others: LockerPlaced[], openings?: Record<Wall, Opening[]>): Spot {
  const it = sizes[itemId];
  const tries: Spot[] = [];
  if (it?.place === 'wall') {
    for (const wall of ['back', 'left', 'front', 'right'] as Wall[]) {
      const len = wallLength(wall, room);
      const mid = Math.max(0, Math.floor((len - it.w) / 2));
      for (let i = 0; i < len; i++) tries.push(onWall(wall, (mid + i) % len));
    }
  } else if (itemId.startsWith('lockers_')) {
    // stalls stand with their backs to a wall, as in a real dressing room: along the back wall first (from its middle
    // outwards), then down the left and the right walls, facing the room
    const mid = Math.max(0, Math.floor((room.w - it.w) / 2));
    for (let i = 0; i <= room.w; i++) for (const x of i ? [mid - i, mid + i] : [mid]) if (x >= 0 && x + it.w <= room.w) tries.push({ cx: x, cz: 0, rot: 0, wall: null });
    for (let z = 1; z + it.w <= room.d; z++) { tries.push({ cx: 0, cz: z, rot: 1, wall: null }); tries.push({ cx: room.w - it.d, cz: z, rot: 3, wall: null }); }
    for (let z = 1; z < room.d; z++) for (let x = 0; x + it.w <= room.w; x++) tries.push({ cx: x, cz: z, rot: 0, wall: null });
  } else {
    const mx = Math.floor(room.w / 2), mz = Math.floor(room.d / 2);
    const cellsByDistance: [number, number][] = [];
    for (let z = 0; z < room.d; z++) for (let x = 0; x < room.w; x++) cellsByDistance.push([x, z]);
    cellsByDistance.sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz));
    for (const rot of [0, 1]) for (const [x, z] of cellsByDistance) tries.push({ cx: x, cz: z, rot, wall: null });
  }
  for (const t of tries) if (!spotProblem(sizes, itemId, t, room, others, openings)) return normalize(sizes, itemId, t);
  return clampSpot(sizes, itemId, tries[0] ?? { cx: 0, cz: 0, rot: 0, wall: null }, room);
}

/** Energy per hour for a comfort value, from the ladder the server sends. */
export function regenFor(comfort: number, steps: { comfort: number; regen: number }[]): number {
  return steps.reduce((best, s) => (comfort >= s.comfort ? Math.max(best, s.regen) : best), 0);
}
