import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Anchor, Archive, Armchair, BedDouble, Building2, Castle, CircleDot, Coffee, Dumbbell, FerrisWheel, Flame, Gem, Helicopter, Hotel, Landmark, Lightbulb, Mountain, Popcorn, Rows3, TreeDeciduous, Trophy, UtensilsCrossed, Volleyball, Waves, Bus, BusFront, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Disc, DoorOpen, Droplets, Flag, Flower2,
  Goal, LampFloor, Move, Presentation, RotateCw, Shrub, Snowflake, Sparkles, SquareParking, Store, Target, TreePine, Trees, Truck,
  Bath, CarFront, ChartColumn, Crosshair, GraduationCap, Hospital, Medal, RadioTower, Shield, ShoppingBag, Sofa, Swords, Theater, Ticket,
  TrainFront, Users, Zap, type LucideIcon,
  Award, Beer, Bike, Briefcase, Car, Crown, Diamond, Disc3, Footprints, Gamepad2, HandFist, House, LandPlot, MountainSnow, Orbit, SprayCan,
  Trash2, TrafficCone, Umbrella, Building, Home, Warehouse, Hammer, School, FireExtinguisher, Factory, SunMedium, Tv,
} from 'lucide-react';
import { baseApi, type BaseCore, type BaseItem, type BaseObject, type BaseState } from '../api/hockey';
import type { BuildView, CampusProps, LandView, PlacedObject } from './ClubCampus';
import { CORE_FOOTPRINT, CORE_KINDS, type CoreKind } from './campusCore';
import HutSheet from './HutSheet';
import { money } from './HockeyUi';
import { haptic } from './HockeyMotion';
import './hockey-build-find.css';
import CatalogArtwork from './CatalogArtwork';

export const BUILD_ICON: Record<string, LucideIcon> = {
  pine: TreePine, birch: Trees, bush: Shrub, flowers: Flower2, snowman: Snowflake, xmas_tree: Sparkles, bench: Armchair,
  lamp: LampFloor, fountain: Droplets, bus_stop: BusFront, parking: SquareParking, team_bus: Bus, arch: DoorOpen, flagpole: Flag,
  kiosk: Store, food_truck: Truck, billboard: Presentation, goal: Goal, target: Target, mini_rink: Disc,
  ice_sculpture: Gem, fire_pit: Flame, hot_dog: Popcorn, snow_fort: Castle, carousel: Sparkles, cafe: Coffee, tribune: Rows3,
  helipad: Helicopter, cup_monument: Trophy, ferris: FerrisWheel,
  cafe_terrace: Coffee, restaurant: UtensilsCrossed, hotel: Hotel, grand_hotel: BedDouble, rink2: Snowflake, gym_hall: Dumbbell, tennis: CircleDot,
  padel: CircleDot, basket_hall: Volleyball, football: Landmark, amfootball: Landmark, pool: Waves, park: TreeDeciduous, pier: Anchor,
  lighthouse: Lightbulb, ski: Mountain, tower: Building2,
  // the club town
  med_center: Hospital, youth_academy: GraduationCap, goalie_school: Shield, shooting_lab: Crosshair, analytics_hub: ChartColumn,
  recovery_center: Bath, megastore: ShoppingBag, media_center: RadioTower, hall_of_fame: Medal, metro: TrainFront,
  parking_tower: CarFront, ice_show: Theater,
  // round 2: the sports venues («Арены и корты»)
  ice_palace: Crown, outdoor_rink: Snowflake, baseball: Diamond, tennis_arena: Award, basket_arena: Orbit, volleyball: Volleyball,
  beach_volley: Umbrella, athletics: Footprints, velodrome: Bike, boxing: HandFist, curling: Disc3, climbing: MountainSnow,
  skatepark: SprayCan, golf: LandPlot, karting: TrafficCone, esports: Gamepad2,
  // round 5: homes for the town's residents («Жилые дома»)
  cottage: Home, townhouse: Warehouse, highrise: Building,
  // round 7: the rare buildings bought for crystals
  club_museum: Landmark, fan_zone: Flag,
  // round 8: ten more buildings of the hockey town
  kids_rink: Snowflake, stick_shop: Hammer, dorm: BedDouble, sauna: Flame, school: School, fire_station: FireExtinguisher,
  boiler: Factory, solar: SunMedium, station: TrainFront, sports_bar: Tv,
};
// the five club buildings that move and go to storage (the arena stays): their icon on cards and storage tiles
export const CORE_ICON: Record<CoreKind, LucideIcon> = { sponsor: Briefcase, training: Dumbbell, bar: Beer, house: House, car: Car };
const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
// what a club building does, on its card in build mode: while it stands, and while it waits in storage
const CORE_MOVE_LINE: Record<CoreKind, string> = {
  sponsor: 'Перенесите офис куда угодно на своей земле: спонсоры платят как прежде.',
  training: 'Базу можно перенести или повернуть: бонус команде остаётся.',
  bar: 'Бар работает на любом месте города.',
  house: 'Дом можно поставить в любом уголке участка.',
  car: 'Гараж с машиной переезжает вместе с вами.',
};
const CORE_STORED_LINE: Record<CoreKind, string> = {
  sponsor: 'На складе спонсоры не платят. Поставьте офис на карту — доход вернётся.',
  training: 'На складе база не даёт бонус и энергию. Уровень сохранён.',
  bar: 'На складе бар закрыт: болельщики ничего не тратят. Уровень сохранён.',
  house: 'Дом на складе. Поставьте его на карту, когда найдёте место.',
  car: 'Гараж на складе.',
};
type Spot = { cx: number; cz: number; rot: number };
const coreSize = (kind: CoreKind, rot: number): [number, number] => {
  const f = CORE_FOOTPRINT[kind];
  return rot % 2 ? [f.d, f.w] : [f.w, f.d];
};
const coreCellsOf = (kind: CoreKind, s: Spot) => {
  const [w, d] = coreSize(kind, s.rot);
  const out: string[] = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push(`${s.cx + i},${s.cz + j}`);
  return out;
};
// What an object gives, as short chips with a small icon (`text`) and in full words for screen readers (`say`).
// The catalog sends level-1 values; a level-N object gives N times (the server caps the totals).
export type Gift = { key: string; Icon: LucideIcon; text: string; say: string };
export function givesOf(c: BaseItem, level = 1): Gift[] {
  const n = Math.max(1, level);
  const out: Gift[] = [];
  if (c.boost) {
    const parts = (['АТК', 'ЗАЩ', 'ВРТ'] as const).flatMap((t, i) => (c.boost![i] ? [`+${c.boost![i] * n} ${t}`] : []));
    const says = (['атака', 'защита', 'вратарь'] as const).flatMap((t, i) => (c.boost![i] ? [`+${c.boost![i] * n} ${t}`] : []));
    if (parts.length) out.push({ key: 'boost', Icon: Swords, text: parts.join(' '), say: says.join(', ') });
  } else if (c.practice) out.push({ key: 'practice', Icon: Target, text: `тренировка ${c.practice * n}`, say: `очки тренировки ${c.practice * n}` });
  if (c.comfort) out.push({ key: 'comfort', Icon: Sofa, text: `комфорт ${c.comfort * n}`, say: `комфорт ${c.comfort * n}` });
  if (c.regen) out.push({ key: 'regen', Icon: Zap, text: `+${c.regen * n}/ч`, say: `+${c.regen * n} энергии в час` });
  if (c.income) out.push({ key: 'income', Icon: Ticket, text: `+${c.income * n} ₳ за дом. игру`, say: `+${c.income * n} ₳ с домашней игры` });
  if (c.media) out.push({ key: 'media', Icon: RadioTower, text: `+${c.media * n} ₳ за игру`, say: `+${c.media * n} ₳ с каждой игры` });
  if (c.fans) out.push({ key: 'fans', Icon: Users, text: `+${c.fans * n} интерес`, say: `+${c.fans * n} к интересу болельщиков` });
  if (c.residents) out.push({ key: 'residents', Icon: Users, text: `+${c.residents * n} жителей`, say: `+${c.residents * n} жителей города` });
  return out;
}
export const givesText = (c: BaseItem, level = 1) => givesOf(c, level).map(g => g.say).join(', ');
/** The chips of what an object gives: a small icon and a few words each. */
export function Gives({ item, level = 1, plus, wide, className }: { item: BaseItem; level?: number; plus?: boolean; wide?: boolean; className?: string }) {
  const gifts = givesOf(item, level);
  if (!gifts.length) return null;
  return (
    <span className={`hut-gives${plus ? ' plus' : ''}${className ? ` ${className}` : ''}`}>
      {gifts.map(g => <span key={g.key} className={`hut-give ${g.key}`}><g.Icon size={wide ? 14 : 12} strokeWidth={2.4} aria-hidden="true" />{wide ? g.say : g.text}</span>)}
    </span>
  );
}

// Build mode of «База»: pick an object, see it on the grid in green where it fits and red where it does not, tap the
// ground or nudge it, turn it, place it. A tap on a placed object moves, turns or stores it.
export function useBaseBuild(onChanged?: () => void) {
  const [state, setState] = useState<BaseState | null>(null);
  const [on, setOn] = useState(false);
  const [category, setCategory] = useState('nature');
  const [search, setSearch] = useState('');
  const [affordable, setAffordable] = useState(false);
  const [item, setItem] = useState<string | null>(null);      // a new object being placed
  const [moving, setMoving] = useState<number | null>(null);  // a placed object being moved
  const [picked, setPicked] = useState<number | null>(null);  // a placed object tapped
  const [movingCore, setMovingCore] = useState<CoreKind | null>(null);   // a club building being moved (or put back from storage)
  const [pickedCore, setPickedCore] = useState<CoreKind | null>(null);   // a club building tapped in build mode
  const [demolishAsk, setDemolishAsk] = useState<number | null>(null);   // the object whose demolish sheet is open
  const [sheetError, setSheetError] = useState('');
  const [ghost, setGhost] = useState<Spot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [landPick, setLandPick] = useState<[number, number] | null>(null);   // a plot on sale, tapped
  const [landMode, setLandMode] = useState(false);                             // the whole land in view, to buy plots

  const seekFrom = useRef<{ cx: number; cz: number } | null>(null);   // after a placement: find the next free spot from here
  const load = () => baseApi.get().then(setState).catch(e => setError(errText(e)));
  useEffect(() => { void load(); }, []);

  const byId = useMemo(() => Object.fromEntries((state?.catalog ?? []).map(c => [c.id, c])) as Record<string, BaseItem>, [state]);
  const objects = state?.objects ?? [];
  const placed: PlacedObject[] = objects.filter((o): o is PlacedObject & BaseObject => o.cx != null && o.cz != null) as PlacedObject[];
  const stored = (id: string) => objects.filter(o => o.item_id === id && o.cx == null).length;
  const land = state?.land;
  const plotKey = (cx: number, cz: number) => (land ? `${Math.floor(cx / land.plot)},${Math.floor(cz / land.plot)}` : '');
  const owned = useMemo(() => new Set((land?.owned ?? []).map(([x, z]) => `${x},${z}`)), [land]);
  const onSale = useMemo(() => new Set((land?.buyable ?? []).map(([x, z]) => `${x},${z}`)), [land]);
  // the grid as the build view sees it: land the club has not bought yet counts as taken ('2')
  const taken = useMemo(() => (state ? state.taken.map((row, cz) => (land
    ? Array.from(row, (ch, cx) => (ch === '0' && !owned.has(plotKey(cx, cz)) ? '2' : ch)).join('')
    : row)) : []),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [state?.taken, land, owned]);

  const size = (id: string, rot: number): [number, number] => {
    const c = byId[id];
    if (!c) return [1, 1];
    return rot % 2 ? [c.d, c.w] : [c.w, c.d];
  };
  // the same rules as the server: inside the grid, not on a building or road, not on another object
  const fits = (id: string, s: Spot, skip: number | null) => {
    if (!state) return false;
    const [w, d] = size(id, s.rot);
    const mine = new Set<string>();
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
      const x = s.cx + i, z = s.cz + j;
      if (x < 0 || z < 0 || x >= state.grid || z >= state.grid || (taken[z]?.[x] ?? '1') !== '0') return false;
      mine.add(`${x},${z}`);
    }
    for (const o of placed) {
      if (o.id === skip) continue;
      const [ow, od] = size(o.item_id, o.rot);
      for (let i = 0; i < ow; i++) for (let j = 0; j < od; j++) if (mine.has(`${o.cx + i},${o.cz + j}`)) return false;
    }
    return true;
  };
  // a club building: the same rules, and the server's: the cells it stands on now and its own default footprint (the
  // edge of the arena, the start of its path that it always overlapped) do not count against it; other club
  // buildings and objects do
  const core = state?.core;
  const coreNow = (k: CoreKind): Spot | null => {
    const c = core?.[k];
    if (c) return c.stored ? null : { cx: c.cx, cz: c.cz, rot: c.rot };
    const f = CORE_FOOTPRINT[k];
    return { cx: f.cx, cz: f.cz, rot: 0 };
  };
  const fitsCore = (kind: CoreKind, s: Spot) => {
    if (!state) return false;
    const others = new Set<string>();
    for (const k of CORE_KINDS) { const at = k === kind ? null : coreNow(k); if (at) coreCellsOf(k, at).forEach(c => others.add(c)); }
    const own = new Set<string>(coreCellsOf(kind, { cx: CORE_FOOTPRINT[kind].cx, cz: CORE_FOOTPRINT[kind].cz, rot: 0 }).filter(c => !others.has(c)));
    const at = coreNow(kind);
    if (at) coreCellsOf(kind, at).forEach(c => own.add(c));
    const mine = new Set<string>();
    const [w, d] = coreSize(kind, s.rot);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
      const x = s.cx + i, z = s.cz + j, key = `${x},${z}`;
      const ch = taken[z]?.[x] ?? '1';
      if (x < 0 || z < 0 || x >= state.grid || z >= state.grid || ch === '2' || (ch !== '0' && !own.has(key)) || others.has(key)) return false;
      mine.add(key);
    }
    for (const o of placed) {
      const [ow, od] = size(o.item_id, o.rot);
      for (let i = 0; i < ow; i++) for (let j = 0; j < od; j++) if (mine.has(`${o.cx + i},${o.cz + j}`)) return false;
    }
    return true;
  };
  const nearestCore = (kind: CoreKind, rot: number, from: { cx: number; cz: number }): Spot | null => {
    if (!state) return null;
    let best: Spot | null = null, bestD = Infinity;
    for (let cz = 0; cz < state.grid; cz++) for (let cx = 0; cx < state.grid; cx++) {
      const d = (cx - from.cx) ** 2 + (cz - from.cz) ** 2;
      if (d < bestD && fitsCore(kind, { cx, cz, rot })) { best = { cx, cz, rot }; bestD = d; }
    }
    return best;
  };
  // the free spot closest to where the player last looked
  const nearest = (id: string, rot: number, from: { cx: number; cz: number }, skip: number | null): Spot | null => {
    if (!state) return null;
    let best: Spot | null = null, bestD = Infinity;
    for (let cz = 0; cz < state.grid; cz++) for (let cx = 0; cx < state.grid; cx++) {
      const d = (cx - from.cx) ** 2 + (cz - from.cz) ** 2;
      if (d < bestD && fits(id, { cx, cz, rot }, skip)) { best = { cx, cz, rot }; bestD = d; }
    }
    return best;
  };
  const DEFAULT_FROM = { cx: (state?.grid ?? 44) / 2 - 1, cz: (state?.grid ?? 44) / 2 - 2 };

  const choose = (id: string) => {
    setItem(id); setMoving(null); setPicked(null); setMovingCore(null); setPickedCore(null); setLandPick(null); setLandMode(false); setError('');
    // the scene is where the object goes: bring it back into view, the preview's bubble has the controls
    window.setTimeout(() => document.querySelector('.hut-campus-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    setGhost(prev => nearest(id, prev?.rot ?? 0, prev ?? DEFAULT_FROM, null) ?? { ...(prev ?? DEFAULT_FROM), rot: 0 });
  };
  const activeItem = item ?? (moving != null ? objects.find(o => o.id === moving)?.item_id ?? null : null);
  const onCell = (cx: number, cz: number) => {
    if (movingCore) {
      const [w, d] = coreSize(movingCore, ghost?.rot ?? 0);
      setGhost({ cx: cx - Math.floor((w - 1) / 2), cz: cz - Math.floor((d - 1) / 2), rot: ghost?.rot ?? 0 });
      return;
    }
    if (!activeItem) {
      setPicked(null); setPickedCore(null);
      const k = plotKey(cx, cz);
      setLandPick(onSale.has(k) ? (k.split(',').map(Number) as [number, number]) : null);
      return;
    }
    const [w, d] = size(activeItem, ghost?.rot ?? 0);
    setGhost({ cx: cx - Math.floor((w - 1) / 2), cz: cz - Math.floor((d - 1) / 2), rot: ghost?.rot ?? 0 });
  };
  const onObject = (id: number) => { if (!activeItem && !movingCore) { setPicked(id); setPickedCore(null); setLandPick(null); setError(''); } };
  // build mode: a tap on a club building picks it (move, turn, store); the arena is never picked for that
  const onCore = (kind: CoreKind) => { if (!activeItem && !movingCore) { setPickedCore(kind); setPicked(null); setLandPick(null); setError(''); } };
  const nudge = (dx: number, dz: number) => setGhost(g => (g ? { ...g, cx: g.cx + dx, cz: g.cz + dz } : g));
  const turn = () => setGhost(g => (g ? { ...g, rot: (g.rot + 1) % 4 } : g));
  const cancel = () => {
    if (movingCore) setPickedCore(core?.[movingCore]?.stored ? null : movingCore);
    setItem(null); setMoving(null); setMovingCore(null); setGhost(null); setError('');
  };
  const ok = movingCore ? !!(ghost && fitsCore(movingCore, ghost)) : !!(activeItem && ghost && fits(activeItem, ghost, moving));

  // short floating notes over the panel: what just happened (coins spent, XP, a new level)
  const [floats, setFloats] = useState<{ id: number; text: string; tone: 'gold' | 'green' | 'red' }[]>([]);
  const floatId = useRef(0);
  const float = (text: string, tone: 'gold' | 'green' | 'red' = 'gold') => {
    const id = ++floatId.current;
    setFloats(f => [...f, { id, text, tone }]);
    window.setTimeout(() => setFloats(f => f.filter(x => x.id !== id)), 1500);
  };
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  const setCore = (r: { core: Record<CoreKind, BaseCore>; taken: string[] }) => setState(s => (s ? { ...s, core: r.core, taken: r.taken } : s));
  const replace = (o: BaseObject) => setState(s => (s ? { ...s, objects: s.objects.some(x => x.id === o.id) ? s.objects.map(x => (x.id === o.id ? o : x)) : [...s.objects, o] } : s));
  const confirm = () => run(async () => {
    if (movingCore && ghost) {
      const kind = movingCore;
      setCore(await baseApi.moveCore(kind, ghost.cx, ghost.cz, ghost.rot));
      haptic('success'); float(`${CORE_FOOTPRINT[kind].name}: на новом месте`, 'green');
      setMovingCore(null); setGhost(null); setPickedCore(kind);
      onChanged?.();
      return;
    }
    if (!activeItem || !ghost) return;
    if (moving != null) {
      const r = await baseApi.move(moving, ghost.cx, ghost.cz, ghost.rot);
      replace(r.object); setPicked(moving); setMoving(null); setGhost(null);
    } else {
      const r = await baseApi.place(activeItem, ghost.cx, ghost.cz, ghost.rot);
      replace(r.object);
      setState(s => (s ? { ...s, coins: r.coins, crystals: r.crystals ?? s.crystals } : s));
      haptic('success');
      if (r.price) { float(`−${money(r.price)} ₳`, 'red'); onChanged?.(); }
      if (r.crystals_paid) { float(`−${r.crystals_paid} крист.`, 'red'); onChanged?.(); }
      if (r.xp) float(`+${r.xp} XP`, 'gold');
      if (byId[activeItem]?.unique) { setItem(null); setGhost(null); setPicked(r.object.id); return; }   // a rare building: there is no next one
      // stay on the same object: the preview moves to the nearest free spot for the next one
      seekFrom.current = { cx: ghost.cx + size(activeItem, ghost.rot)[0], cz: ghost.cz };
    }
  });
  useEffect(() => {
    if (!seekFrom.current || !item) return;
    const from = seekFrom.current;
    seekFrom.current = null;
    setGhost(g => nearest(item, g?.rot ?? 0, from, null) ?? g);
    // runs once the placed object is in the list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.objects]);
  const buyLand = () => run(async () => {
    if (!landPick) return;
    const r = await baseApi.buyLand(landPick[0], landPick[1]);
    setState(s => (s ? { ...s, land: r.land, coins: r.coins } : s));
    haptic('success'); float(`−${money(r.price)} ₳`, 'red'); float('Участок ваш', 'green');
    setLandPick(null);
    if (!r.land.buyable.length) setLandMode(false);
    onChanged?.();
  });
  const pickedObj = picked != null ? objects.find(o => o.id === picked) : undefined;
  // the panel sits under the 3D scene; after a tap on a plot or an object bring it into view so the tap visibly does something
  useEffect(() => {
    if (!on || (!landPick && picked == null)) return;
    const t = window.setTimeout(() => document.querySelector('.hut-build')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    return () => window.clearTimeout(t);
  }, [on, landPick, picked]);
  // from the town's card: raise a placed object one level (the card shows its own messages)
  const upgradeObject = async (id: number) => {
    const r = await baseApi.upgrade(id);
    replace(r.object);
    setState(s => (s ? { ...s, coins: r.coins } : s));
    haptic('success');
    onChanged?.();
    return r;
  };
  // the old town's ordinary houses: a block of them on the club's land is demolished for good (free)
  const clearOld = async (bx: number, bz: number) => {
    const r = await baseApi.clearOld(bx, bz);
    setState(s => (s ? { ...s, cleared: r.cleared } : s));
    haptic('success');
    onChanged?.();
  };
  const upgradePicked = () => run(async () => {
    if (!pickedObj) return;
    const r = await baseApi.upgrade(pickedObj.id);
    replace(r.object);
    setState(s => (s ? { ...s, coins: r.coins } : s));
    haptic('success'); float(`Уровень ${r.object.level ?? 2}`, 'green'); float(`−${money(r.price)} ₳`, 'red');
    if (r.xp) float(`+${r.xp} XP`, 'gold');
    onChanged?.();
  });
  // the actions on one placed object or club building; each throws with a message the caller shows
  const turnObject = async (id: number) => {
    const o = objects.find(x => x.id === id);
    if (!o || o.cx == null || o.cz == null) return;
    const next = { cx: o.cx, cz: o.cz, rot: (o.rot + 1) % 4 };
    if (!fits(o.item_id, next, o.id)) throw new Error('Не помещается после поворота');
    replace((await baseApi.move(o.id, next.cx, next.cz, next.rot)).object);
  };
  const storeObject = async (id: number) => {
    replace((await baseApi.store(id)).object);
    setPicked(p => (p === id ? null : p));
    onChanged?.();
  };
  const demolishObject = async (id: number) => {
    const r = await baseApi.demolish(id);
    setState(s => (s ? { ...s, coins: r.coins, objects: s.objects.filter(o => o.id !== id) } : s));
    setPicked(p => (p === id ? null : p));
    haptic('success'); float(`+${money(r.refund)} ₳`, 'green');
    onChanged?.();
    return r;
  };
  const turnCore = async (kind: CoreKind) => {
    const at = coreNow(kind);
    if (!at) return;
    const next = { ...at, rot: (at.rot + 1) % 4 };
    if (!fitsCore(kind, next)) throw new Error('Не помещается после поворота');
    setCore(await baseApi.moveCore(kind, next.cx, next.cz, next.rot));
    onChanged?.();
  };
  const storeCore = async (kind: CoreKind) => {
    setCore(await baseApi.storeCore(kind));
    setPickedCore(p => (p === kind ? null : p));
    onChanged?.();
  };
  const turnPicked = () => run(async () => { if (pickedObj) await turnObject(pickedObj.id); });
  const storePicked = () => run(async () => { if (pickedObj) await storeObject(pickedObj.id); });
  const movePicked = () => {
    if (!pickedObj || pickedObj.cx == null || pickedObj.cz == null) return;
    setMoving(pickedObj.id); setItem(null); setMovingCore(null); setGhost({ cx: pickedObj.cx, cz: pickedObj.cz, rot: pickedObj.rot }); setPicked(null);
  };
  // moving a club building: the real building as the preview where it stands (a stored one: the nearest free spot to its home)
  const moveCoreNow = (kind: CoreKind) => {
    const at = coreNow(kind);
    const f = CORE_FOOTPRINT[kind];
    setItem(null); setMoving(null); setPicked(null); setPickedCore(null); setLandPick(null); setLandMode(false); setError('');
    setMovingCore(kind);
    setGhost(at ?? nearestCore(kind, 0, { cx: f.cx, cz: f.cz }) ?? { cx: f.cx, cz: f.cz, rot: 0 });
  };

  const start = () => { setOn(true); setError(''); if (!state) void load(); };
  // straight to the plots on sale: the whole land in view, a tap on a sign opens the purchase
  const startLand = () => { setOn(true); setError(''); setLandMode(true); setLandPick(null); if (!state) void load(); };
  const stop = () => { setOn(false); cancel(); setPicked(null); setPickedCore(null); setLandPick(null); setLandMode(false); setDemolishAsk(null); };
  // from the town's card of a placed object: straight into build mode with that object picked (move, turn, store)
  const edit = (id: number) => { setOn(true); setError(''); cancel(); setLandPick(null); setLandMode(false); setPicked(id); if (!state) void load(); };
  // from the town's cards: straight into moving that object or club building (the preview, «Поставить здесь», «Отмена»)
  const startMoveObject = (id: number) => {
    const o = objects.find(x => x.id === id);
    if (!o || o.cx == null || o.cz == null) { edit(id); return; }
    setOn(true); setError(''); setLandPick(null); setLandMode(false); setItem(null); setMovingCore(null); setPicked(null); setPickedCore(null);
    setMoving(id); setGhost({ cx: o.cx, cz: o.cz, rot: o.rot });
  };
  const startMoveCore = (kind: CoreKind) => { setOn(true); moveCoreNow(kind); };
  const view: BuildView | null = on && state ? {
    grid: state.grid, taken,
    ghost: activeItem && ghost && !movingCore ? { item_id: activeItem, ...ghost, ok } : null,
    selectedId: moving ?? picked,
    landMode,
    ghostCore: movingCore && ghost ? { kind: movingCore, ...ghost, ok } : null,
  } : null;

  const coins = state?.coins ?? 0;
  const crystals = state?.crystals ?? 0;
  const catalog = state?.catalog ?? [];
  // round 7: a rare building costs crystals and a club holds one of each
  const has = (id: string) => objects.some(o => o.item_id === id);
  const canBuy = (c: BaseItem | undefined) => !!c && (c.crystals ? crystals >= c.crystals && !has(c.id) : coins >= c.price);
  const storedCore = CORE_KINDS.filter(k => core?.[k]?.stored);
  const hasStored = objects.some(o => o.cx == null) || storedCore.length > 0;
  // two extra shelves on top of the catalog's own: what helps the team, and what waits in storage
  const shelves = state ? [
    { id: 'team', title: 'Для команды' },
    ...(hasStored ? [{ id: 'stored', title: 'Склад' }] : []),
    ...state.categories,
  ] : [];
  const needle = search.trim().toLowerCase();
  const shelfItems = category === 'team' ? catalog.filter(c => c.boost || c.practice || c.comfort || c.regen).sort((a, b) => a.price - b.price)
    : category === 'stored' ? catalog.filter(c => stored(c.id) > 0)
    : catalog.filter(c => c.category === category);
  // a search looks through every shelf; «хватает монет» keeps what the club can pay for now (or already holds in storage)
  const items = (needle ? catalog.filter(c => c.name.toLowerCase().includes(needle)) : shelfItems)
    .filter(c => !affordable || stored(c.id) > 0 || canBuy(c));
  const name = (id: string) => byId[id]?.name ?? id;
  const priceText = (id: string) => (stored(id) ? `На складе ${stored(id)}` : byId[id]?.crystals ? (has(id) ? 'Уже стоит' : `${byId[id].crystals} крист.`) : `${money(byId[id]?.price ?? 0)} ₳`);

  const panel: ReactNode = on && state ? (
    <div className="hut-build" aria-label="Стройка">
      {floats.length > 0 && (
        <div className="hbf-floats" aria-live="polite">
          {floats.map((f, i) => <span key={f.id} className={`hbf-float ${f.tone}`} style={{ animationDelay: `${i * 0.12}s` }}>{f.text}</span>)}
        </div>
      )}
      {error && <p className="hk-error" role="alert">{error}</p>}
      {movingCore && ghost ? (
        <div className="hut-build-place hut-core-move">
          <div className="hut-build-title">
            <strong>{CORE_FOOTPRINT[movingCore].name}</strong>
            <span>{core?.[movingCore]?.stored ? 'Со склада на карту' : 'Перенос здания клуба'}</span>
          </div>
          <div className="hut-build-pad" role="group" aria-label="Сдвинуть">
            <button type="button" aria-label="Влево" onClick={() => nudge(-1, 0)}><ChevronLeft size={20} /></button>
            <button type="button" aria-label="Вверх" onClick={() => nudge(0, -1)}><ChevronUp size={20} /></button>
            <button type="button" aria-label="Вниз" onClick={() => nudge(0, 1)}><ChevronDown size={20} /></button>
            <button type="button" aria-label="Вправо" onClick={() => nudge(1, 0)}><ChevronRight size={20} /></button>
            <button type="button" aria-label="Повернуть" onClick={turn}><RotateCw size={20} /></button>
          </div>
          {!ok && <p className="hut-build-no">Здесь не помещается</p>}
          <div className="hut-build-actions">
            <button type="button" className="hk-btn primary" disabled={!ok || busy} onClick={() => void confirm()}>Поставить здесь</button>
            <button type="button" className="hk-btn line" onClick={cancel}>Отмена</button>
          </div>
        </div>
      ) : activeItem && ghost ? (
        <div className="hut-build-place">
          <div className="hut-build-title">
            <strong>{name(activeItem)}</strong>
            <span>{moving != null ? 'Перемещение' : priceText(activeItem)}</span>
          </div>
          <div className="hut-build-pad" role="group" aria-label="Сдвинуть">
            <button type="button" aria-label="Влево" onClick={() => nudge(-1, 0)}><ChevronLeft size={20} /></button>
            <button type="button" aria-label="Вверх" onClick={() => nudge(0, -1)}><ChevronUp size={20} /></button>
            <button type="button" aria-label="Вниз" onClick={() => nudge(0, 1)}><ChevronDown size={20} /></button>
            <button type="button" aria-label="Вправо" onClick={() => nudge(1, 0)}><ChevronRight size={20} /></button>
            <button type="button" aria-label="Повернуть" onClick={turn}><RotateCw size={20} /></button>
          </div>
          {!ok && <p className="hut-build-no">Здесь не помещается</p>}
          <div className="hut-build-actions">
            <button type="button" className="hk-btn primary" disabled={!ok || busy || (moving == null && !stored(activeItem) && !canBuy(byId[activeItem]))}
              onClick={() => void confirm()}>
              {moving != null ? 'Поставить здесь' : stored(activeItem) ? 'Поставить' : byId[activeItem]?.crystals
                ? <>Поставить <small><Gem size={12} aria-hidden="true" /> {byId[activeItem].crystals}</small></>
                : <>Поставить <small>{money(byId[activeItem]?.price ?? 0)} ₳</small></>}
            </button>
            <button type="button" className="hk-btn line" onClick={cancel}>{moving != null ? 'Отмена' : 'Хватит'}</button>
          </div>
        </div>
      ) : landPick && land ? (
        <div className="hut-build-place hut-land-pick">
          <div className="hut-build-title"><strong>Участок земли</strong><span>{land.plot} × {land.plot} клеток</span></div>
          <p className="hut-build-hint">Земля откроется для стройки сразу после покупки. Каждый следующий участок дороже.</p>
          {coins < land.price && <p className="hut-build-hint">Не хватает {money(land.price - coins)} ₳.</p>}
          <div className="hut-build-actions">
            <button type="button" className="hk-btn primary" disabled={busy || coins < land.price} onClick={() => void buyLand()}>
              Купить <small>{money(land.price)} ₳</small>
            </button>
            <button type="button" className="hk-btn line" onClick={() => setLandPick(null)}>Другой участок</button>
          </div>
        </div>
      ) : pickedObj ? (
        <div className="hut-build-place">
          <div className="hut-build-title"><strong>{name(pickedObj.item_id)}</strong>{byId[pickedObj.item_id] && givesText(byId[pickedObj.item_id]) && (pickedObj.max_level ?? 1) > 1 && <span>Уровень {pickedObj.level ?? 1} из {pickedObj.max_level}</span>}</div>
          {byId[pickedObj.item_id] && givesText(byId[pickedObj.item_id]) && (
            <div className="hut-build-gives-now"><small>Сейчас даёт</small><Gives item={byId[pickedObj.item_id]} level={pickedObj.level ?? 1} /></div>
          )}
          {byId[pickedObj.item_id] && pickedObj.upgrade_price != null && givesText(byId[pickedObj.item_id]) && (
            <div className="hut-build-gives-now"><small>Уровень {(pickedObj.level ?? 1) + 1} добавит</small><Gives item={byId[pickedObj.item_id]} plus /></div>
          )}
          {pickedObj.upgrade_price != null
            ? <button type="button" className="hk-btn primary wide" disabled={busy || coins < pickedObj.upgrade_price} onClick={() => void upgradePicked()}>
                Улучшить до уровня {(pickedObj.level ?? 1) + 1} <small>{money(pickedObj.upgrade_price)} ₳</small></button>
            : byId[pickedObj.item_id] && givesText(byId[pickedObj.item_id]) ? <p className="hut-build-hint">Максимальный уровень.</p> : <p className="hut-build-hint">{pickedObj.crystals ? 'Редкое здание клуба: одно на клуб, уровней у него нет.' : 'Это украшение: улучшать нечего.'}</p>}
          {pickedObj.upgrade_price != null && coins < pickedObj.upgrade_price && <p key={pickedObj.id} className="hut-build-hint hbf-short">Не хватает {money(pickedObj.upgrade_price - coins)} ₳.</p>}
          <div className="hut-build-actions four">
            <button type="button" className="hk-btn line" onClick={movePicked}><Move size={16} aria-hidden="true" /> Перенести</button>
            <button type="button" className="hk-btn line" disabled={busy} onClick={() => void turnPicked()}><RotateCw size={16} aria-hidden="true" /> Повернуть</button>
            <button type="button" className="hk-btn line" disabled={busy} onClick={() => void storePicked()}><Archive size={16} aria-hidden="true" /> На склад</button>
            <button type="button" className="hk-btn line danger" disabled={busy} onClick={() => askDemolish(pickedObj.id)}><Trash2 size={16} aria-hidden="true" /> Снести</button>
          </div>
        </div>
      ) : pickedCore ? (
        <div className="hut-build-place">
          <div className="hut-build-title"><strong>{CORE_FOOTPRINT[pickedCore].name}</strong>
            <span>{core?.[pickedCore]?.stored ? 'На складе' : core?.[pickedCore]?.level != null ? `Уровень ${core[pickedCore].level}` : 'Здание клуба'}</span></div>
          <p className="hut-build-hint">{core?.[pickedCore]?.stored ? CORE_STORED_LINE[pickedCore] : CORE_MOVE_LINE[pickedCore]}</p>
          <div className="hut-build-actions three">
            <button type="button" className="hk-btn line" onClick={() => moveCoreNow(pickedCore)}><Move size={16} aria-hidden="true" /> {core?.[pickedCore]?.stored ? 'На карту' : 'Перенести'}</button>
            <button type="button" className="hk-btn line" disabled={busy || !!core?.[pickedCore]?.stored} onClick={() => void run(() => turnCore(pickedCore))}><RotateCw size={16} aria-hidden="true" /> Повернуть</button>
            <button type="button" className="hk-btn line" disabled={busy || !!core?.[pickedCore]?.stored} onClick={() => void run(() => storeCore(pickedCore))}><Archive size={16} aria-hidden="true" /> На склад</button>
          </div>
        </div>
      ) : null}

      {land && !activeItem && !movingCore && !landPick && (
        <div className="hut-land-row">
          <span><b className="hk-num">{land.bought}</b> из <span className="hk-num">{land.total}</span> участков</span>
          <span className="hut-land-bar"><i style={{ width: `${(land.bought / Math.max(1, land.total)) * 100}%` }} /></span>
          {land.buyable.length > 0 && <small>Следующий — <b className="hk-num">{money(land.price)} ₳</b>.{landMode ? ' Нажмите на участок с табличкой.' : ''}</small>}
          {land.buyable.length > 0 && (
            <button type="button" className={`hk-btn ${landMode ? 'line' : 'primary'} wide`} onClick={() => {
              setLandMode(m => !m); setLandPick(null); cancel(); setPicked(null);
              document.querySelector('.hut-campus-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}>
              {landMode ? 'Вернуться к стройке' : 'Расширить территорию'}
            </button>
          )}
        </div>
      )}
      {!activeItem && !movingCore && !pickedObj && !pickedCore && !landPick && (
        <div className="hbf-guide">
          <strong>Спланируйте свой город</strong>
          <span>Картинка показывает здание на первом уровне. Размер — сколько клеток оно займёт.</span>
          <ol><li><b>1</b> Выберите здание</li><li><b>2</b> Найдите место на карте</li><li><b>3</b> Подтвердите стройку</li></ol>
          <small>Оплата только после «Поставить». Построенное можно переносить и убирать на склад.</small>
        </div>
      )}
      <div className="hut-build-find">
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Найти объект" aria-label="Найти объект по названию" />
        <button type="button" aria-pressed={affordable} onClick={() => setAffordable(a => !a)}>Хватает монет</button>
      </div>
      <div className="hut-slot-chips hut-build-shelves" role="group" aria-label="Разделы стройки">
        {shelves.map(c => (
          <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>{c.title}</button>
        ))}
      </div>
      {category === 'stored' && storedCore.length > 0 && (
        <div className="hut-build-items hut-core-stored" role="group" aria-label="Здания клуба на складе">
          {storedCore.map(k => {
            const Icon = CORE_ICON[k];
            return (
              <button key={k} type="button" className="hut-build-item core" aria-pressed={movingCore === k} onClick={() => moveCoreNow(k)}
                aria-label={`${CORE_FOOTPRINT[k].name}, на складе: поставить на карту`}>
                <span className="hut-build-size hk-num" aria-hidden="true">{CORE_FOOTPRINT[k].w}×{CORE_FOOTPRINT[k].d}</span>
                <span className="hut-build-icon"><CatalogArtwork kind="city" id={`core-${k}`} fallback={<Icon size={22} aria-hidden="true" />} /></span>
                <span className="hut-build-name">{CORE_FOOTPRINT[k].name}</span>
                <span className="hut-build-price">Поставить</span>
              </button>
            );
          })}
        </div>
      )}
      {items.length === 0 && !(category === 'stored' && storedCore.length > 0) && <p className="hut-build-hint">{needle ? 'Ничего не нашли. Попробуй другое слово.' : affordable ? 'На этой полке сейчас ничего не по карману. Выключи «Хватает монет» или выбери другой раздел.' : 'Здесь пока пусто.'}</p>}
      <div className="hut-build-items" role="group" aria-label="Объекты">
        {items.map(c => {
          const Icon = BUILD_ICON[c.id] ?? Sparkles;
          const poor = !stored(c.id) && !canBuy(c);
          const gives = givesText(c);
          return (
            <button key={c.id} type="button" className={`hut-build-item${poor ? ' poor' : ''}`} data-rarity={c.rarity ?? 'common'} aria-pressed={item === c.id} onClick={() => choose(c.id)}
              aria-label={`${c.name}, ${priceText(c.id)}${gives ? `, ${gives}` : ''}`}>
              <span className="hut-build-size hk-num" aria-hidden="true">{c.w}×{c.d}</span>
              <span className="hut-build-icon"><CatalogArtwork kind="city" id={c.id} fallback={<Icon size={22} aria-hidden="true" />} /></span>
              <span className="hut-build-name">{c.name}</span>
              <Gives item={c} className="hut-build-gives" />
              <span className="hut-build-price">{priceText(c.id)}</span>
            </button>
          );
        })}
      </div>
      {category === 'team' && <p className="hut-build-hint">Арены, корты и школы дают силу сразу (всего до +6). Очки тренировки: каждые 3 — +1 к атаке. Комфорт отелей и кафе: каждые 4 — +1 к атаке и защите. Медцентры: до +6 энергии в час.</p>}
      {category === 'homes' && <p className="hut-build-hint">Каждый дом добавляет жителей, каждый уровень — ещё столько же. На домашний матч приходит каждый пятый житель, пока на арене есть свободные места. Город считает до 20 000 жителей.</p>}
      {category === 'club' && <p className="hut-build-hint">Каждый уровень даёт столько же ещё, до 5 уровня. Предел для всего городка: +6 ⚡/ч, +120 ₳ за домашнюю игру, +60 ₳ за любую игру, +12 к интересу болельщиков, +6 к силе.</p>}
      {category === 'services' && <p className="hut-build-hint">Школа, вокзал, котельная, электростанция, пожарная часть и спорт-бар: доход с матчей, интерес болельщиков, город растёт. Каждый уровень — столько же ещё.</p>}
      {category === 'rare' && <p className="hut-build-hint">Музей клуба и фан-зона — редкие здания за кристаллы: по одному на клуб. У вас кристаллов: {crystals}.</p>}
      <p className="hut-campus-coins">На базе {objects.length} из {state.max_objects}. Монеты: <span className="hk-num">{money(coins)}</span> ₳ · кристаллы: <span className="hk-num">{crystals}</span></p>
    </div>
  ) : null;

  const landView: LandView | null = land ? { plot: land.plot, plots: land.plots, owned: land.owned, buyable: land.buyable, price: land.price,
    picked: landPick } : null;
  // for the floating controls over the preview in the scene
  const ghostInfo = movingCore && ghost ? { item: `core:${movingCore}`, name: CORE_FOOTPRINT[movingCore].name, cx: ghost.cx, cz: ghost.cz, rot: ghost.rot, ok,
    moving: true, canPay: true, size: coreSize(movingCore, ghost.rot), core: movingCore as CoreKind | null }
    : activeItem && ghost ? { item: activeItem, name: name(activeItem), cx: ghost.cx, cz: ghost.cz, rot: ghost.rot, ok, moving: moving != null,
    canPay: moving != null || !!stored(activeItem) || canBuy(byId[activeItem]), size: size(activeItem, ghost.rot), core: null } : null;
  // where the club buildings stand now, for the scene: stored ones are not drawn
  const corePlaces: CampusProps['corePlaces'] = core
    ? Object.fromEntries(CORE_KINDS.filter(k => core[k]).map(k => [k, core[k].stored ? null : { cx: core[k].cx, cz: core[k].cz, rot: core[k].rot }]))
    : undefined;

  // demolishing: a sheet first, with what was spent, what comes back and the gentler «Убрать на склад»
  const askDemolish = (id: number) => { setSheetError(''); setDemolishAsk(id); };
  const closeDemolish = () => setDemolishAsk(null);
  const asked = demolishAsk != null ? objects.find(o => o.id === demolishAsk) : undefined;
  const sheetRun = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setSheetError('');
    try { await fn(); setDemolishAsk(null); } catch (e) { setSheetError(errText(e)); } finally { setBusy(false); }
  };
  const demolishSheet: ReactNode = asked ? (() => {
    const Icon = BUILD_ICON[asked.item_id] ?? Sparkles;
    const spent = asked.spent ?? byId[asked.item_id]?.price ?? 0;
    const refund = asked.refund ?? Math.round(spent / 20) * 10;
    const lv = asked.level ?? 1;
    return (
      <HutSheet title={`Снести «${name(asked.item_id)}»?`} onClose={() => setDemolishAsk(null)} className="hcity-sheet hut-demolish">
        <div className="hut-demolish-head">
          <span className="hut-demolish-icon" aria-hidden="true"><Icon size={26} /></span>
          <p>{asked.crystals
            ? `Здание исчезнет навсегда. Оно куплено за кристаллы (${asked.crystals}): кристаллы не возвращаются. Лучше уберите его на склад.`
            : `Здание исчезнет навсегда${lv > 1 ? `, вместе с уровнем ${lv}` : ''}. Вернётся половина того, что в него вложено.`}</p>
        </div>
        {!asked.crystals && <dl className="hut-demolish-sum">
          <div><dt>Потрачено{lv > 1 ? ' с улучшениями' : ''}</dt><dd className="hk-num">{money(spent)} ₳</dd></div>
          <div className="back"><dt>Вернётся</dt><dd className="hk-num">+{money(refund)} ₳</dd></div>
        </dl>}
        {sheetError && <p className="hk-error" role="alert">{sheetError}</p>}
        <button type="button" className="hk-btn danger wide" disabled={busy} onClick={() => void sheetRun(() => demolishObject(asked.id))}>
          <Trash2 size={18} aria-hidden="true" /> {asked.crystals ? 'Снести без возврата' : `Снести за +${money(refund)} ₳`}
        </button>
        {asked.cx != null && (
          <button type="button" className="hk-btn line wide" disabled={busy} onClick={() => void sheetRun(() => storeObject(asked.id))}>
            <Archive size={18} aria-hidden="true" /> Убрать на склад
          </button>
        )}
        <p className="hut-demolish-tip">{asked.cx != null ? 'На складе здание сохранит уровень, его можно поставить снова бесплатно.' : 'Здание сейчас на складе.'}</p>
        <button type="button" className="hk-btn line wide" onClick={() => setDemolishAsk(null)}>Отмена</button>
      </HutSheet>
    );
  })() : null;
  // the scene is centred on 0: a cell's scene coordinate is its index minus half the grid
  const half = (state?.grid ?? 88) / 2;
  return { on, start, startLand, stop, edit, view, placed, nameOf: name, sizeOf: size, itemOf: (id: string) => byId[id] as BaseItem | undefined,
    upgradeObject, half, onCell, onObject, panel, reload: load, land: landView, ghost: ghostInfo, confirm, turn, cancel, busy,
    // round 2: the club buildings move and go to storage, objects can be demolished
    core, corePlaces, onCore, startMoveObject, startMoveCore, turnObject, storeObject, turnCore, storeCore, askDemolish, closeDemolish, demolishSheet,
    movingCore, arenaFinish: state?.arena_finish,
    // round 5: homes and the old quarters
    choose, catalog, coins, crystals, cleared: state?.cleared, clearOld, residents: state?.residents, landState: land,
    pickCategory: setCategory };
}
