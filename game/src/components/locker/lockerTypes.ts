// The builder's contract between the pages (pages/LockerRoom.tsx, pages/HouseRoom.tsx) and the 3D scene (LockerScene.tsx).
// Cells are 1 × 1; the room is w cells along x and d cells along z. Four walls: back = the z = 0 side, front = the z = d
// side (a wall thing's position along x is `cx`), left = the x = 0 side, right = the x = w side (position along z is `cz`);
// the coordinate across the wall is always 0. Colours are palette keys (see LOCKER_COLORS), `club1` / `club2` are the
// club's colours, '' the item's own. A space is 'locker' (the locker room) or 'house:<room>' (a room of the house); the
// scene draws one space: `room.kind` is a locker style ('classic', 'nhl', …) or 'house_<room>' ('house_living', …).
import type { KitContext, KitDesign } from './kitTemplates';

export type LockerWall = 'back' | 'left' | 'front' | 'right';
export const LOCKER_WALLS: LockerWall[] = ['back', 'left', 'front', 'right'];
export type LockerPlaced = { id: number; item_id: string; place: 'floor' | 'wall' | 'ceiling'; cx: number | null; cz: number | null; rot: number; wall: LockerWall | null; color: string; level: number; space?: string;
  /** a thing of the club's welcome set: it was free and sells for nothing */
  gift?: boolean };
export type LockerGhost = { item_id: string; place: 'floor' | 'wall' | 'ceiling'; cx: number; cz: number; rot: number; wall: LockerWall | null; color: string; level: number; ok: boolean };
export type LockerSceneProps = {
  /** round 7: `wallFinish`, `ceiling`, `light` are looks of the catalogue's ROOM_LOOKS ('look_w_brick', 'look_c_truss', 'look_l_warm', …), '' = the style's own */
  room: { kind: string; w: number; d: number; wallColor: string; floorItem: string; wallFinish?: string; ceiling?: string; light?: string };
  placed: LockerPlaced[];                      // stored ones (cx null) are not drawn
  /** from the catalog; `flat` = a rug (it lies under the furniture and collides only with other rugs) */
  sizes: Record<string, { w: number; d: number; place: 'floor' | 'wall' | 'ceiling'; flat?: boolean }>;
  // the kit figures in the lockers and the club colours, as the scene took them before the builder
  kit: KitDesign;
  ctx: KitContext;
  playerName: string;
  playerNumber: number;
  build?: { ghost: LockerGhost | null; selectedId: number | null };
  onCell?: (cx: number, cz: number, wall: LockerWall | null) => void;      // tap/drag on the floor or a wall in build mode
  onItem?: (id: number) => void;                                            // tap on a placed thing
  camCmd?: { id: number; zoom?: 1 | -1; rotate?: 1 | -1; reset?: boolean }; // the + / − / turn buttons
  timeOfDay?: 'day' | 'night';
  /** Suspend GPU work while another full-screen editor covers the room. */
  active?: boolean;
  /** Draw calls of the last frame, for a debug readout. */
  onStats?: (calls: number) => void;
};

/** The 8 swatches of the item card. `club1` / `club2` map to the club's colours, '' to the item's own look. */
export const LOCKER_COLORS: Record<string, string> = {
  red: '#e0574a', blue: '#4f80ec', black: '#4a4f58', white: '#f3f1ec', brown: '#9a6a48', green: '#4f9e5a', yellow: '#f2c53d', maroon: '#9c2f3f',
};

/** The house rooms' scene kinds: `house_<room>`. */
export const isHouseKind = (kind: string) => kind.startsWith('house_');
