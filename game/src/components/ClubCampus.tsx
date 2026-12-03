import { lazy, Suspense } from 'react';
import type { CoreKind } from './campusCore';

// The club's grounds in 3D: arena, sponsor office, training base, fan bar, the athlete's house and car.
// three.js is heavy, so the scene loads on its own when the club page opens.

export type CampusSpot = 'arena' | 'sponsor' | 'training' | 'bar' | 'decor' | 'house' | 'car';
export const CAMPUS_SPOTS: CampusSpot[] = ['arena', 'sponsor', 'training', 'bar', 'decor', 'house', 'car'];
export const SPOT_SHORT: Record<CampusSpot, string> = {
  arena: 'Арена', sponsor: 'Офис', training: 'База', bar: 'Бар', decor: 'Декор', house: 'Дом', car: 'Гараж',
};

export type CampusProps = {
  arenaName: string;
  arenaLevel: number;
  levels: { sponsor: number; training: number; bar: number };
  house: string | null;          // cottage | loft | villa
  car: string | null;            // hatch | sedan | sports
  decor?: Record<string, string | null>;  // equipped decor and furniture by slot (statue, plaza, lights, sofa, tv…)
  interior?: boolean | CampusSpot;  // true: the inside of the house; a core building's spot: the scene inside that building
  onEvent?: (text: string) => void;  // inside a building: something just happened in its scene (a goal, the bell), for a caption
  color1?: string;               // club colours; the page's --c1 / --c2 when not given
  color2?: string;
  selected: CampusSpot | null;   // ringed on the ground
  focus: CampusSpot | null;      // the camera flies to it; null is the whole view
  immersive?: boolean;           // full screen: drag in any direction, pinch and wheel zoom
  onSelect?: (spot: CampusSpot) => void;
  label?: string;
  clearTopLeft?: number;         // height in px of an overlay in the top left corner that labels keep out of
  objects?: PlacedObject[];      // objects placed on the grid of the grounds
  crowd?: number;                // fans at the last home game: how many walk to the arena
  build?: BuildView | null;      // build mode: the grid, taken cells, the preview and the picked object
  onCell?: (cx: number, cz: number) => void;   // build mode: a tap on the ground, as a grid cell
  onObject?: (id: number) => void;             // build mode: a tap on a placed object
  land?: LandView | null;                       // plots the club can still buy around its town
  camCmd?: CamCommand | null;                   // on-screen buttons: move the view along the ground or zoom
  spots?: CampusSpot[];                         // which labels to show (all by default)
  spotNames?: Partial<Record<CampusSpot, string>>;  // other names for the labels (a team base calls the bar «Столовая»)
  tapObjects?: boolean;                         // a tap on a placed object calls onObject outside build mode too
  onGhostScreen?: (pos: { x: number; y: number } | null) => void;   // build mode: where the preview is on screen, for floating controls
  // Optional, added with the daylight town (all can be left out):
  timeOfDay?: 'day' | 'night' | 'auto';         // the light: a sunny day, the lit night, or by the viewer's clock (default: always day, like the reference town; 'auto' switches to night after 21:00)
  onPlay?: (play: StreetPlay | null) => void;   // a little scene in the streets begins (its caption) or ends (null); without it the caption goes to onEvent as «Title · line»
  interiorRoom?: RoomKind | null;               // inside one of the town's buildings (see ROOM_KINDS); wins over `interior` while set
  roomLevel?: number;                           // the level of that building (1–5), for how full its room is
  subRoom?: string;                             // which room of the building is shown (campusRooms.SUB_ROOMS ids); missing: the first
  // Round 2 (move / store the club buildings; footprints in campusCore.CORE_FOOTPRINT):
  corePlaces?: Partial<Record<CoreKind, { cx: number; cz: number; rot: number } | null>>;   // missing: where it always was; null: in storage, not drawn
  onCoreSelect?: (kind: CoreKind) => void;      // build mode: a tap on a club building (never the arena)
  // Round 4 (the arena's inside by level):
  arenaFinish?: ArenaFinish | null;             // the look of the arena's bowl («Отделка арены»); the defaults when left out
  arenaShow?: { id: number } | null;            // a new id: the face-off and a goal with the whole show, inside the arena
  // Round 5 (the old quarters: the ordinary houses that stand on the land before the club builds there):
  cleared?: [number, number][];                 // blocks of old houses the club demolished (hockey_base.OLD_BLOCKS), not drawn
  onOldBlock?: (bx: number, bz: number) => void;   // a tap on one of the old houses (outside build mode): its block
  oldSelected?: [number, number] | null;        // the block framed on the ground
};
// The finish of the arena's inside: the seats' colour, what is painted in the ice, what hangs in the rafters, the LED ribbon.
export type ArenaFinish = { seats: 'club' | 'red' | 'black' | 'white' | 'mosaic'; ice: 'crest' | 'name' | 'clean'; banners: 'champions' | 'legends' | 'flags'; ribbon: 'cyan' | 'gold' | 'club' | 'red' };
export const ARENA_FINISH_DEFAULT: ArenaFinish = { seats: 'club', ice: 'crest', banners: 'champions', ribbon: 'cyan' };
// A little scripted scene in the streets of the town, with its caption.
export type StreetPlay = { id: string; title: string; sub: string };
// The caption over the scene inside a building, as the diorama's little captions: what the room is and what goes on.
export const INTERIORS: CampusSpot[] = ['arena', 'training', 'sponsor', 'bar'];
const ARENA_SEATS_IN = [1000, 2000, 3000, 4000, 5000, 6500, 8500, 11000, 14000, 18000, 22000, 26000, 30000, 35000, 40000];   // hockey_club_domain.ARENA_CAPACITY
export function interiorCaption(spot: CampusSpot, level: number, name?: string): { title: string; sub: string } {
  if (level < 1) return { title: 'Стройка', sub: spot === 'arena' ? 'каркас растёт, кран над будущим льдом' : 'рабочие носят доски, мешалка крутится' };
  const L = Math.max(1, Math.min(5, level));
  switch (spot) {
    case 'arena': {
      // the arena's inside grows with all fifteen levels (see the scene's «the arena inside»)
      const A = Math.max(1, Math.min(15, level)), seats = ARENA_SEATS_IN[A - 1].toLocaleString('ru-RU');
      if (A <= 3) return { title: 'Тренировочный лёд', sub: 'разминка у конусов, родители на трибуне, дети прилипли к стеклу' };
      if (A <= 7) return { title: 'Ледовая арена', sub: `${seats} мест, две трибуны и табло на стене${name ? `: матч «${name}»` : ''}` };
      if (A <= 11) return { title: 'Ледовый дворец', sub: `полная чаша на ${seats} мест, куб над льдом, ложа прессы` };
      return { title: 'Большая арена', sub: `${seats} мест, ${A >= 15 ? 'три яруса, баннеры чемпионов и светошоу' : 'два яруса, VIP-ложи и LED-кольцо'}` };
    }
    case 'training': return { title: 'Зал', sub: `силовая: ${Math.min(6, 2 + L)} жмут, двое прыгают на скакалке` };
    case 'sponsor': return { title: 'Скауты', sub: `разбор кандидатов, ${Math.min(5, 1 + L)} за мониторами, планёрка у доски` };
    case 'bar': return { title: 'Столовая', sub: 'смотрят повтор матча, официант разносит обеды' };
    case 'house': return houseCaption();
    default: return { title: '', sub: '' };
  }
}
// Every place that can be entered, for a «Зайти внутрь» button. The campus spots open with `interior` (the house with
// `interior: true`); the town's buildings (placed objects) open with `interiorRoom`: ROOM_OF_ITEM gives the room of a
// placed object by its item_id (a page may also pick a room itself, e.g. 'med' for its medical centre).
export const ENTERABLE_SPOTS: CampusSpot[] = ['arena', 'training', 'sponsor', 'bar', 'house'];
export type RoomKind = 'cafe' | 'hotel' | 'med' | 'gym' | 'rink' | 'pool';
export const ROOM_KINDS: RoomKind[] = ['cafe', 'hotel', 'med', 'gym', 'rink', 'pool'];
export const ROOM_OF_ITEM: Record<string, RoomKind> = {
  cafe: 'cafe', cafe_terrace: 'cafe', restaurant: 'cafe', hotel: 'hotel', grand_hotel: 'hotel', tower: 'hotel',
  gym_hall: 'gym', basket_hall: 'gym', rink2: 'rink', mini_rink: 'rink', pool: 'pool',
  // the club town
  med_center: 'med', recovery_center: 'pool', youth_academy: 'rink', goalie_school: 'rink', shooting_lab: 'gym',
  megastore: 'cafe', hall_of_fame: 'hotel', ice_show: 'rink',
  // round 2: the sports venues
  ice_palace: 'rink', outdoor_rink: 'rink', curling: 'rink', boxing: 'gym', climbing: 'gym', esports: 'cafe',
  // round 8
  kids_rink: 'rink', dorm: 'hotel', sauna: 'pool', sports_bar: 'cafe',
};
export function roomCaption(kind: RoomKind, level = 1): { title: string; sub: string } {
  const L = Math.max(1, Math.min(5, level));
  switch (kind) {
    case 'cafe': return { title: 'Кафе болельщиков', sub: 'бариста варит кофе, за столиками спорят о матче' };
    case 'hotel': return { title: 'Отель', sub: 'гости команды заселяются, носильщик везёт чемоданы' };
    case 'med': return { title: 'Медцентр', sub: 'врач осматривает колено, массажист разминает спину' };
    case 'gym': return { title: 'Спортзал', sub: `кроссфит: ${Math.min(8, 3 + L)} человек на круговой` };
    case 'rink': return { title: 'Вторая ледовая', sub: 'детская школа: малыши учатся кататься' };
    case 'pool': return { title: 'Бассейн', sub: 'восстановление: заплывы по дорожкам' };
  }
}
export function houseCaption(): { title: string; sub: string } { return { title: 'Дом', sub: 'друзья смотрят матч, пёс ждёт прогулки' }; }
export type CamCommand = { id: number; pan?: [number, number]; zoom?: number; look?: [number, number]; dist?: number; reset?: boolean; again?: boolean };  // again: fly back to the focused spot (picked once more after the view moved)  // look: fly to a point on the ground (scene units); reset: back to the whole view
export type LandView = { plot: number; plots: number; owned: [number, number][]; buyable: [number, number][]; price: number;
  picked?: [number, number] | null };
export type PlacedObject = { id: number; item_id: string; cx: number; cz: number; rot: number; level?: number };
export type BuildView = {
  grid: number; taken: string[];   // per row of cells: 0 free, 1 taken, 2 land not bought yet
  ghost: { item_id: string; cx: number; cz: number; rot: number; ok: boolean } | null;
  selectedId: number | null;
  landMode?: boolean;              // the camera shows the whole land to buy plots
  ghostCore?: { kind: CoreKind; cx: number; cz: number; rot: number; ok: boolean } | null;   // a club building being moved
};

// The scene's code (three.js and the town) is fetched once. The hockey page starts the fetch early, while the
// player is still looking at the menu, so «База» opens without waiting for the download.
let scenePromise: Promise<typeof import('./ClubCampusScene')> | null = null;
export const preloadCampusScene = () => (scenePromise ??= import('./ClubCampusScene').catch(e => { scenePromise = null; throw e; }));
/** Starts the download when the browser is idle (or after a short delay where idle callbacks are not supported). */
export function preloadCampusSceneWhenIdle(delay = 1500): () => void {
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
  let idleId = 0;
  const timer = window.setTimeout(() => {
    const go = () => { void preloadCampusScene().catch(() => undefined); };
    if (w.requestIdleCallback) idleId = w.requestIdleCallback(go, { timeout: 3000 }); else go();
  }, delay);
  return () => { window.clearTimeout(timer); if (idleId) w.cancelIdleCallback?.(idleId); };
}

const Scene = lazy(preloadCampusScene);

export function ClubCampus(props: CampusProps) {
  return (
    <Suspense fallback={<div className="hut-campus-canvas loading" aria-hidden="true" />}>
      <Scene {...props} />
    </Suspense>
  );
}
