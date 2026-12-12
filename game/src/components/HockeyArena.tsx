import {IceReport} from '../season/IceReport';
import {citySnapshot} from '../season/venue';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from './HockeySound';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, Beer, Briefcase, Building, Building2, Car, Check, DoorOpen, Dumbbell, Hammer, Home, House, Info, Landmark, LogOut, MapPin, Maximize2, Move, RotateCw, Scan, Sofa, ChevronRight, SlidersHorizontal, Sparkles, Trash2, Trophy, Users, Warehouse, X, type LucideIcon } from 'lucide-react';
import { arenaApi, type ArenaEconomy, type ArenaView, type CosmeticItem, type SeasonNow } from '../api/hockey';
import { CAMPUS_SPOTS, ClubCampus, ROOM_OF_ITEM, SPOT_SHORT, interiorCaption, preloadCampusScene, roomCaption, type CampusSpot, type CamCommand, type PlacedObject, type RoomKind, type StreetPlay } from './ClubCampus';
import { CityBar, CityBuy, CityCam, CityCaption, CityCard, CityDock, CityEditTool, CityFlash, CityMoveBar, CityOpen, CityPlay, CityTool, useCityFlash, useCityFull, useTabInView } from './CityHud';
import { CORE_FOOTPRINT, type CoreKind } from './campusCore';
import HutSheet from './HutSheet';
import ArenaFinishSheet from './ArenaFinishSheet';
import { ARENA_FINISH_DEFAULT, type ArenaFinish } from './ClubCampus';
import { Paintbrush } from 'lucide-react';
import { BUILD_ICON, Gives, givesOf, useBaseBuild } from './HockeyBuild';
import { BaseHud, RARITY_TITLE, prestigeMetal } from './HockeyPrestige';
import { LevelUp } from './HockeyMotion';
import { RoomTabs, useSubRoom } from './RoomTabs';
import { lockScroll } from '../lib/scrollLock';
import { money } from './HockeyUi';
import '../locker.css';
import '../hm5-base.css';
import '../hm7-base.css';
import '../hm8-town.css';
import HockeyTicketPrice from './HockeyTicketPrice';

// seats by arena level, as hockey_club_domain.ARENA_CAPACITY (levels 11–15: the mega-arena)
const ARENA_SEATS = [1000, 2000, 3000, 4000, 5000, 6500, 8500, 11000, 14000, 18000, 22000, 26000, 30000, 35000, 40000];
const BUILDING_GAIN: Record<string, string> = {
  sponsor: 'Спонсоры платят больше за каждую игру', training: 'Энергия восстанавливается быстрее', bar: 'Болельщики тратят больше',
};
const errText = (e: unknown) => (e as Error).message || 'Что-то пошло не так. Попробуйте ещё раз.';
type BuildingKind = 'sponsor' | 'training' | 'bar';
const isBuilding = (s: CampusSpot): s is BuildingKind => s === 'sponsor' || s === 'training' || s === 'bar';
const SLOT_TITLE: Record<'house' | 'car', string> = { house: 'Дом', car: 'Машина' };
// the icon of each place in the town, on its card and on the caption inside
const SPOT_ICON: Record<CampusSpot, LucideIcon> = { arena: Trophy, sponsor: Briefcase, training: Dumbbell, bar: Beer, decor: Sparkles, house: House, car: Car };
// a placed object of the grid; the server also sends its top level
type Placed = PlacedObject & { max_level?: number; upgrade_price?: number | null };

// One slot's items: the one in use, the ones owned, the ones to buy.
function ItemRows({ label, items, coins, busy, onBuy, onEquip }: {
  label: string; items: CosmeticItem[]; coins: number; busy: boolean;
  onBuy: (item: CosmeticItem) => void; onEquip: (item: CosmeticItem) => void;
}) {
  return (
    <ul className="hut-shop-rows" aria-label={label}>
      {items.map(item => {
        const away = !!item.season && !item.season.active && !item.owned;
        return (
          <li key={item.id} className={`${item.equipped ? 'on' : ''}${away ? ' away' : ''}`} data-rarity={item.rarity ?? 'common'}>
            <div className="hut-shop-name">
              <strong>{item.name}</strong>
              {item.rarity && (
                <span className="hut-rarity">{item.season ? item.season.title : RARITY_TITLE[item.rarity]}</span>
              )}
            </div>
            {item.equipped
              ? <span className="hut-shop-state">Сейчас</span>
              : item.owned
                ? <button className="hk-btn line" disabled={busy} onClick={() => onEquip(item)}>Выбрать</button>
                : away
                  ? <span className="hut-shop-away">Вернётся {item.season!.back}</span>
                  : <button className="hk-btn primary" disabled={busy || coins < item.price} onClick={() => onBuy(item)}
                      aria-label={`Купить ${item.name} за ${money(item.price)} ₳`}>
                      Купить <small>{money(item.price)} ₳</small>
                    </button>}
          </li>
        );
      })}
    </ul>
  );
}

const fmt = (n: number) => n.toLocaleString('ru-RU');
const upFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Fans and money of home games: the last game (or a forecast), the ticket price, what makes the stands full.
function Economy({ econ, capacity, busy, onPrice }: { econ: ArenaEconomy; capacity: number; busy: boolean; onPrice: (p: string) => void }) {
  const game = econ.last ?? econ.forecast;
  const fill = Math.round((game.attendance / Math.max(1, capacity)) * 100);
  const parts: [string, number, number][] = [['Арена', econ.appeal.arena, 70], ['Бар', econ.appeal.bar, 30], ['Декор', econ.appeal.decor, 21], ['Объекты', econ.appeal.objects, 45],
    ...(econ.appeal.fans ? [['Городок', econ.appeal.fans, 12] as [string, number, number]] : [])];
  const grounds = game.grounds ?? econ.grounds?.income ?? 0;
  return (
    <div className="hut-econ">
      <div className="hut-econ-crowd">
        <div className="hut-econ-crowd-head">
          <span>{econ.last ? 'Последняя домашняя игра' : 'Прогноз на домашнюю игру'}</span>
          <strong className="hk-num">{fmt(game.attendance)} <small>из {fmt(capacity)}</small></strong>
        </div>
        <span className={`hut-econ-bar${fill >= 100 ? ' full' : ''}`} role="img" aria-label={`Заполнено ${fill}%`}><i style={{ width: `${Math.min(100, fill)}%` }} /></span>
        <dl className={`hut-econ-money${grounds ? ' four' : ''}`}>
          <div><dt>Билеты</dt><dd className="hk-num">{game.gate} ₳</dd></div>
          <div><dt>Бар</dt><dd className="hk-num">{game.bar} ₳</dd></div>
          <div><dt>Мерч</dt><dd className="hk-num">{game.merch} ₳</dd></div>
          {grounds > 0 && <div><dt>Городок</dt><dd className="hk-num">{grounds} ₳</dd></div>}
        </dl>
        {!!econ.grounds?.media && <p className="hut-econ-note">Медиацентр: ещё {econ.grounds.media} ₳ с каждой игры, дома и на выезде</p>}
      </div>

      {/* the ticket price itself is set in the «Арена» topic (HockeyTicketPrice): any price, with the forecast */}
      <div className="hut-econ-block">
        <div className="hut-econ-appeal-head">
          <h4 className="hut-obj-sub">Привлекательность</h4>
          <strong className="hk-num">{econ.appeal.total}<small> / 100</small></strong>
        </div>
        <ul className="hut-econ-appeal">
          {parts.map(([label, v, max]) => (
            <li key={label}><span>{label}</span><span className="hut-econ-bar small"><i style={{ width: `${Math.min(100, (v / max) * 100)}%` }} /></span><b className="hk-num">+{v}</b></li>
          ))}
        </ul>
      </div>

      <dl className="hut-obj-stats">
        <div><dt>Болельщиков за всё время</dt><dd className="hk-num">{fmt(econ.fans_total)}</dd></div>
        <div><dt>Аншлагов</dt><dd className="hk-num">{econ.sellouts} <small>из {econ.home_games}</small></dd></div>
      </dl>
    </div>
  );
}

function Dots({ level, max }: { level: number; max: number }) {
  return (
    <span className={`hut-dots${max > 10 ? ' many' : ''}`} role="img" aria-label={`Уровень ${level} из ${max}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < level ? 'on' : undefined} />)}
    </span>
  );
}

// The core buildings a player can walk into: each one plays its own little scene (level 0 shows the construction site).
type Room = 'house' | 'arena' | BuildingKind;
const ROOM_TITLE: Record<Exclude<Room, 'house'>, string> = { arena: 'Ледовая арена', sponsor: 'Спонсорский офис', training: 'Тренировочная база', bar: 'Бар для болельщиков' };

// The locker room and kit have direct entrances below the preview; these tabs live inside the opened town.
type BaseTab = 'city' | 'buildings' | 'people' | 'arena' | 'home';
const BASE_TABS: { id: BaseTab; name: string; lead: string }[] = [
  { id: 'city', name: 'Город', lead: 'Стройте, покупайте землю, сносите старые кварталы.' },
  { id: 'buildings', name: 'Здания', lead: 'Здания клуба: что дают и что даст следующий уровень.' },
  { id: 'people', name: 'Жители', lead: 'Жилые дома: больше жителей — больше болельщиков на матче.' },
  { id: 'arena', name: 'Арена', lead: 'Места, зрители и доход с домашней игры.' },
  { id: 'home', name: 'Дом', lead: 'Ваш дом в городе и гараж.' },
];
const readTab = (): BaseTab => {
  try { const t = sessionStorage.getItem('asa.base.tab'); if (BASE_TABS.some(b => b.id === t)) return t as BaseTab; } catch { /* storage may be off */ }
  return 'city';
};
/** The art of the two big cards of «Раздевалка»: a row of stalls with sweaters, and the club's sweater (its colours come
 *  from the page: --c1, --c2). Drawn, not icons. */
// the API may say what a building gives in words (`effect_text`) and what its next level will (`next_effect_text`): read defensively
const fx = (b: unknown) => (b ?? {}) as { effect_text?: string | null; next_effect_text?: string | null };
function StallsArt() {
  return (
    <svg className="hb7-art" viewBox="0 0 120 96" aria-hidden="true">
      <rect x="2" y="84" width="116" height="8" rx="2" fill="#0b1428" />
      {[0, 1, 2].map(i => (
        <g key={i} transform={`translate(${6 + i * 37} 0)`}>
          <rect x="0" y="6" width="34" height="78" rx="3" fill="#8a5a33" />
          <rect x="3" y="9" width="28" height="12" rx="2" fill="#5b3a22" />
          <rect x="3" y="24" width="28" height="44" rx="2" fill="#3a2414" />
          <rect x="6" y="26" width="22" height="2.5" rx="1" fill="#c9d0dc" />
          <path d="M9 31 l5 -3 h6 l5 3 l-3 5 l-2 -1.5 v17 h-12 v-17 l-2 1.5 z" fill={i === 1 ? 'var(--c2, #ffd65a)' : 'var(--c1, #2f69e5)'} />
          <rect x="11.5" y="40" width="11" height="3" fill={i === 1 ? 'var(--c1, #2f69e5)' : 'var(--c2, #ffd65a)'} />
          <rect x="1" y="68" width="32" height="5" rx="1.5" fill="#cf9f62" />
          <rect x="4" y="73" width="3" height="11" fill="#9aa3ad" /><rect x="27" y="73" width="3" height="11" fill="#9aa3ad" />
          <rect x="9" y="12" width="16" height="6" rx="1.5" fill="var(--c1, #2f69e5)" />
        </g>
      ))}
    </svg>
  );
}
function JerseyArt() {
  return (
    <svg className="hb7-art" viewBox="0 0 120 96" aria-hidden="true">
      <path d="M40 8 L22 16 L4 38 L20 52 L30 42 V90 H90 V42 L100 52 L116 38 L98 16 L80 8 Q60 22 40 8 Z" fill="var(--c1, #2f69e5)" stroke="rgba(255,255,255,.28)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M40 8 Q60 22 80 8 L74 6 Q60 15 46 6 Z" fill="var(--c2, #ffd65a)" />
      <rect x="30" y="72" width="60" height="7" fill="var(--c2, #ffd65a)" />
      <path d="M10.5 30.5 l16 14 M109.5 30.5 l-16 14" stroke="var(--c2, #ffd65a)" strokeWidth="5" />
      <text x="60" y="62" textAnchor="middle" fontFamily="Oswald, system-ui, sans-serif" fontWeight="700" fontSize="30" fill="var(--c2, #ffd65a)">10</text>
    </svg>
  );
}
function BaseDestinations() {
  return (
    <nav className="hb9-destinations" aria-label="Раздевалка и экипировка">
      <Link to="/locker" className="hb9-destination locker" data-act="locker">
        <span className="hb9-destination-art"><StallsArt /></span>
        <span className="hb9-destination-copy"><small>Комната команды</small><strong>Раздевалка</strong><span>Мебель, свет и комфорт</span></span>
        <span className="hb9-destination-enter">Войти <ChevronRight size={16} aria-hidden="true" /></span>
      </Link>
      <Link to="/locker?open=kit" className="hb9-destination kit" data-act="kit">
        <span className="hb9-destination-art"><JerseyArt /></span>
        <span className="hb9-destination-copy"><small>Стиль клуба</small><strong>Форма команды</strong><span>Цвета и вся экипировка</span></span>
        <span className="hb9-destination-enter">Настроить <ChevronRight size={16} aria-hidden="true" /></span>
      </Link>
    </nav>
  );
}
function BaseRow({ icon, name, note, next, cta, onClick, to, line }: { icon: ReactNode; name: string; note: string; next?: string; cta: string; onClick?: () => void; to?: string; line?: boolean }) {
  return (
    <li className={`hb5-row${next ? ' hb7-two' : ''}`}>
      <span className="hb5-row-ic" aria-hidden="true">{icon}</span>
      <span className="hb5-row-text"><b>{name}</b><span>{note}</span>{next && <em className="hb7-next">{next}</em>}</span>
      {to
        ? <Link to={to} className={`hb5-cta${line ? ' line' : ''}`} aria-label={`${name}: ${cta}`}>{cta}</Link>
        : <button type="button" className={`hb5-cta${line ? ' line' : ''}`} onClick={onClick} aria-label={`${name}: ${cta}`}>{cta}</button>}
    </li>
  );
}
// the three homes, in the order of the board: their icon and the word for a tile
const HOME_KINDS: { id: string; Icon: LucideIcon; name: string }[] = [
  { id: 'cottage', Icon: Home, name: 'Коттедж' }, { id: 'townhouse', Icon: Warehouse, name: 'Таунхаус' }, { id: 'highrise', Icon: Building, name: 'Многоэтажка' },
];

// The club's grounds as a little town: a preview on the page that opens on the whole screen, where the picked building
// has one card (build, upgrade, walk in, more), the camera is three small buttons and the build and land modes sit in the top bar.
export function ArenaBlock({ coins, onChanged }: { coins: number; onChanged?: () => void }) {
  // the 3D scene downloads while the arena data is still on its way, not after it
  useEffect(() => { void preloadCampusScene().catch(() => undefined); }, []);
  const [arena, setArena] = useState<ArenaView | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [spot, setSpot] = useState<CampusSpot>('arena');
  const [focus, setFocus] = useState<CampusSpot | null>(null);
  const [full, setFull] = useState(false);
  const [cam, setCam] = useState<CamCommand | null>(null);
  const camSeq = useRef(0);
  const look = (c: Omit<CamCommand, 'id'>) => setCam({ id: ++camSeq.current, ...c });
  const [houseTab, setHouseTab] = useState<'house' | 'inside'>('house');
  // Town management opens over the map; no construction panels appear on the entry page.
  const [tab, setTabState] = useState<BaseTab>(readTab);
  const setTab = (t: BaseTab) => { setTabState(t); try { sessionStorage.setItem('asa.base.tab', t); } catch { /* storage may be off */ } };
  const [townMenu, setTownMenu] = useState(false);
  const [oldSel, setOldSel] = useState<[number, number] | null>(null);
  const [oldAsk, setOldAsk] = useState(false);
  const navigate = useNavigate();   // «Зайти внутрь» on the house opens the house builder (/house); the old room stays the fallback
  const [slot, setSlot] = useState<Record<string, string>>({ outside: 'statue', interior: 'sofa' });
  // inside a building: its scene plays instead of the town, with a caption in the corner
  const [room, setRoom] = useState<Room | null>(null);
  // a placed object of the town picked over the opened town (a cafe, a pool…), and the room of one walked into
  const [obj, setObj] = useState<number | null>(null);
  const [objRoom, setObjRoom] = useState<{ id: number; item: string; kind: RoomKind; level: number; name: string } | null>(null);
  // a little scene in the streets that plays now (its caption floats over the card), and a count of the exits back onto the street
  const [play, setPlay] = useState<StreetPlay | null>(null);
  const [outs, setOuts] = useState(0);
  // the room of the building shown (its tabs while inside): the first one on every visit
  const rooms = useSubRoom(objRoom ? objRoom.kind : room && room !== 'house' ? room : null, `${outs}|${objRoom?.id ?? ''}`);
  useTabInView(`${spot}|${obj}`, full);
  // full screen: the secondary details of the picked building open in a sheet; the card can be put away to see the town
  const [sheet, setSheet] = useState(false);
  const [cardHidden, setCardHidden] = useState(false);
  const { flash, onEvent, clear: clearFlash } = useCityFlash();
  const build = useBaseBuild(onChanged);
  // «Отделка арены»: the look of the arena's inside (shown at once, saved by the sheet) and its «Вбрасывание» show
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishLocal, setFinishLocal] = useState<ArenaFinish | null>(null);
  const [arenaShow, setArenaShow] = useState<{ id: number } | null>(null);
  const arenaFinish = finishLocal ?? build.arenaFinish ?? ARENA_FINISH_DEFAULT;
  useEffect(() => { if (room !== 'arena') setFinishOpen(false); }, [room]);
  // city-builder feel: the preview carries its own place / turn / cancel bubble, and the camera flies to a newly chosen object
  const [ghostAt, setGhostAt] = useState<{ x: number; y: number } | null>(null);
  const lastGhostItem = useRef<string | null>(null);
  useEffect(() => {
    const g = build.ghost;
    if (!g) { lastGhostItem.current = null; return; }
    if (g.item !== lastGhostItem.current) {
      lastGhostItem.current = g.item;
      look({ look: [g.cx + g.size[0] / 2 - build.half, g.cz + g.size[1] / 2 - build.half], dist: 16 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.ghost?.item]);
  const stageRef = useRef<HTMLDivElement>(null);
  // celebrations waiting to be shown: a level reached, a prestige rank reached
  type Party = { title: string; level: number | string; line?: string; metal?: 'blue' | 'bronze' | 'silver' | 'gold' | 'elite' };
  const [party, setParty] = useState<Party[]>([]);
  const lastTier = useRef<number | null>(null);

  const load = () => arenaApi.get()
    .then(a => {
      setArena(a); setName(prev => prev || a.name);
      const tier = a.prestige?.tier ?? null;
      if (tier !== null && lastTier.current !== null && tier > lastTier.current && a.prestige) {
        const p = a.prestige;
        setParty(q => [...q, { title: 'Новый ранг престижа', level: p.title, line: p.next_title ? `Дальше: ${p.next_title}` : 'Высший ранг', metal: prestigeMetal(p.tier) }]);
      }
      if (tier !== null) lastTier.current = tier;
    })
    .catch(e => setError(errText(e)));
  useEffect(() => { void load(); }, []);
  // leaving the build mode: what was built there changes the arena's numbers (residents, fans, income)
  const wasBuilding = useRef(false);
  useEffect(() => { if (wasBuilding.current && !build.on) void load(); wasBuilding.current = build.on; }, [build.on]);

  const leave = () => {
    setRoom(null); setObjRoom(null); setFinishOpen(false); setSheet(false); setTownMenu(false);
    clearFlash(); setHouseTab('house'); setOuts(n => n + 1);
  };
  // A collapsed town must never retain an interior behind its preview.
  const closeFull = () => {
    if (room || objRoom) leave();
    setFull(false); setSheet(false); setTownMenu(false); setObj(null); setOldSel(null);
    setFocus(null); setCardHidden(true); look({ reset: true });
    build.stop();
  };
  const back = () => {
    if (finishOpen) setFinishOpen(false);
    else if (build.demolishSheet) build.closeDemolish();
    else if (sheet) setSheet(false);
    else if (townMenu) setTownMenu(false);
    else if (room || objRoom) leave();
    else if (build.on) build.stop();
    else closeFull();
  };
  const { closeBtn, openBtn } = useCityFull(full, back, lockScroll);

  const run = async (fn: () => Promise<string>) => {
    if (busy) return;
    setBusy(true); setError(''); setMsg('');
    try {
      setMsg(await fn());
      await load();
      onChanged?.();
    } catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };

  if (!arena) {
    return (
      <section className="hk-section" aria-label="База и раздевалка">
        <h2 className="hk-h2">База и раздевалка</h2>
        <div className="hb9-map-placeholder" role={error ? 'alert' : 'status'}>
          {error || 'Загружаем город…'}
          {error && <button type="button" className="hk-btn line" onClick={() => void load()}>Повторить загрузку</button>}
        </div>
        <BaseDestinations />
      </section>
    );
  }

  const hasHouse = !!arena.equipped.house?.id;
  const enter = (r: Room, keepSheet = false) => {
    if (r === 'house' && !hasHouse) return;
    setRoom(r); setObjRoom(null); setTownMenu(false); clearFlash();
    if (!keepSheet) setSheet(false);
    if (r === 'house') setHouseTab('inside');
    if (!full) requestAnimationFrame(() => document.querySelector('.hut-base .hut-campus-stage')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  const pick = (s: CampusSpot) => {
    if (s === focus) look({ again: true });   // the same building again: the camera flies back to it
    setSpot(s); setFocus(s); setMsg(''); setError(''); setCardHidden(false); setObj(null); setOldSel(null);
    if ((room && room !== s) || objRoom) leave();
    if (s !== 'house') setHouseTab('house');
  };
  // a placed object: its card over the town; from the tabs the camera also flies to it
  const placedList = build.placed as Placed[];
  const pickObj = (id: number, fly: boolean) => {
    const o = placedList.find(x => x.id === id);
    if (!o) return;
    setObj(id); setCardHidden(false); setMsg(''); setError(''); setFocus(null); setOldSel(null);
    if (objRoom && objRoom.id !== id) leave();
    if (fly) {
      const [w, d] = build.sizeOf(o.item_id, o.rot);
      look({ look: [o.cx + w / 2 - build.half, o.cz + d / 2 - build.half], dist: 16 });
    }
  };
  const enterObj = (o: Placed) => {
    const kind = ROOM_OF_ITEM[o.item_id];
    if (!kind) return;
    setObjRoom({ id: o.id, item: o.item_id, kind, level: Math.max(1, Math.min(5, o.level ?? 1)), name: build.nameOf(o.item_id) });
    setRoom(null); clearFlash(); setSheet(false); setHouseTab('house');
  };
  const level = (k: BuildingKind) => arena.buildings.find(b => b.kind === k)?.level ?? 0;
  const levels = { sponsor: level('sponsor'), training: level('training'), bar: level('bar') };

  const upgradeArena = () => run(async () => {
    const r = await arenaApi.upgrade();
    sfx.ui('build');
    setParty(q => [...q, { title: 'Арена', level: r.level, line: `${ARENA_SEATS[r.level - 1]?.toLocaleString('ru-RU') ?? ''} мест` }]);
    return `Арена расширена до уровня ${r.level}. Списано ${money(r.cost)} ₳.`;
  });
  const rename = () => run(async () => {
    const r = await arenaApi.rename(name);
    return `Арена называется «${r.name}».`;
  });
  const upgradeBuilding = (kind: string, title: string, built: boolean) => run(async () => {
    const r = await arenaApi.upgradeBuilding(kind);
    sfx.ui('build');
    setParty(q => [...q, { title, level: r.level, line: BUILDING_GAIN[kind] }]);
    return built ? `${title}: уровень ${r.level}. Списано ${money(r.cost)} ₳.` : `${title} построен. Списано ${money(r.cost)} ₳.`;
  });
  // the club buildings move, turn and go to storage (the arena is the town hall and stays); a stored one shows that
  const isCore = (s: CampusSpot): s is CoreKind => s === 'sponsor' || s === 'training' || s === 'bar' || s === 'house' || s === 'car';
  const coreStored = (k: CoreKind) => !!build.core?.[k]?.stored;
  const coreName = (k: CoreKind) => build.core?.[k]?.name ?? CORE_FOOTPRINT[k].name;
  const moveCore = (k: CoreKind) => { setSheet(false); setFocus(null); if ((room && room === k) || objRoom) leave(); build.startMoveCore(k); };
  const turnCoreNow = (k: CoreKind) => run(async () => { await build.turnCore(k); return `${coreName(k)}: повернули.`; });
  const storeCoreNow = (k: CoreKind) => run(async () => {
    await build.storeCore(k);
    if (room === k) leave();
    return k === 'house' || k === 'car' ? `${coreName(k)} — на складе.` : `${coreName(k)} — на складе. Пока здание не на карте, его эффект не действует.`;
  });
  const coreTools = (k: CoreKind) => (coreStored(k)
    ? <CityEditTool icon={<Move size={18} aria-hidden="true" />} label="На карту" onClick={() => moveCore(k)} act="core-place" />
    : (<>
        <CityEditTool icon={<Move size={18} aria-hidden="true" />} label="Перенести" onClick={() => moveCore(k)} act="core-move" />
        <CityEditTool icon={<RotateCw size={18} aria-hidden="true" />} label="Повернуть" disabled={busy} onClick={() => void turnCoreNow(k)} act="core-turn" />
        <CityEditTool icon={<Archive size={18} aria-hidden="true" />} label="На склад" disabled={busy} onClick={() => void storeCoreNow(k)} act="core-store" />
      </>));
  const storedLine = (k: CoreKind) => (k === 'house' || k === 'car' ? 'На складе: не стоит на карте' : 'На складе: эффект не действует, уровень сохранён');
  const buy = (id: string, itemName: string) => run(async () => {
    const r = await arenaApi.buyCosmetic(id);
    sfx.ui('buy');
    return `Куплено: ${itemName} за ${money(r.price)} ₳.`;
  });
  const equip = (id: string, itemName: string) => run(async () => {
    await arenaApi.equipCosmetic(id);
    return `Теперь у вас: ${itemName}.`;
  });

  // a tap on a seasonal item opens its place in the panel
  const openSeasonItem = (item: SeasonNow['items'][number]) => {
    setTownMenu(false);
    if (build.on) build.stop();
    if (item.zone === 'arena') pick('arena');
    else if (item.zone === 'interior') { pick('house'); setSlot(prev => ({ ...prev, interior: item.slot })); if (hasHouse) enter('house'); else setHouseTab('inside'); }
    else { pick('decor'); setSlot(prev => ({ ...prev, outside: item.slot })); }
    setSheet(true);
  };
  const building = isBuilding(spot) ? arena.buildings.find(b => b.kind === spot) : undefined;
  const econ = arena.economy;
  const setPrice = (price: string) => run(async () => {
    await arenaApi.ticket(price);
    return `Цена билетов: ${econ?.prices.find(p => p.id === price)?.title.toLowerCase() ?? price}.`;
  });
  const decor = Object.fromEntries(Object.entries(arena.equipped).map(([slot, e]) => [slot, e.id]));
  const slotsIn = (zone: string) => (arena.slots ?? []).filter(sl => sl.zone === zone);
  const placedIn = (zone: string) => slotsIn(zone).filter(sl => arena.equipped[sl.slot]?.id).length;
  const rowsFor = (slotId: string, label: string) => (
    <ItemRows label={label} items={arena.cosmetics[slotId] ?? []} coins={coins} busy={busy}
      onBuy={item => void buy(item.id, item.name)} onEquip={item => void equip(item.id, item.name)} />
  );
  // a row of slots, then the items of the one picked
  const slotPicker = (zone: 'outside' | 'interior', label: string) => {
    const list = slotsIn(zone);
    const current = list.find(sl => sl.slot === slot[zone]) ?? list[0];
    if (!current) return null;
    return (
      <>
        <div className="hut-slot-chips" role="group" aria-label={label}>
          {list.map(sl => (
            <button key={sl.slot} type="button" aria-pressed={sl.slot === current.slot}
              className={arena.equipped[sl.slot]?.id ? 'has' : undefined} onClick={() => setSlot(prev => ({ ...prev, [zone]: sl.slot }))}>
              {sl.title}
            </button>
          ))}
        </div>
        {rowsFor(current.slot, current.title)}
      </>
    );
  };

  // the room a building opens: a core building's scene or the house; what it is and what goes on, as the caption
  const roomOf: Room | null = isCore(spot) && build.core?.[spot]?.stored ? null
    : spot === 'house' ? (hasHouse ? 'house' : null) : spot === 'arena' || isBuilding(spot) ? spot : null;
  const roomLevel = (r: Room) => (r === 'arena' ? arena.level : r === 'house' ? 1 : levels[r]);
  const caption = (r: Room): { title: string; sub: string } => {
    if (r === 'house') {
      const n = placedIn('interior'), total = slotsIn('interior').length;
      return { title: arena.equipped.house?.name ?? 'Дом', sub: n ? `вечер после матча, обставлено ${n} из ${total}` : 'комната пока пустая, обставьте её' };
    }
    const lv = roomLevel(r);
    const c = interiorCaption(r, lv);
    if (lv < 1) return { title: ROOM_TITLE[r], sub: `стройка: ${c.sub}` };
    // the office of the manager is the sponsors' one: the same room of people at screens and a board of cards
    if (r === 'sponsor') return { title: ROOM_TITLE[r], sub: `${Math.min(5, 1 + Math.min(5, lv))} за мониторами, карточки сделок на доске` };
    return { title: r === 'arena' ? arena.name : ROOM_TITLE[r], sub: c.sub };
  };
  const enterLabel = (r: Room, short = false) => (r !== 'house' && roomLevel(r) < 1 ? (short ? 'На стройку' : 'Посмотреть стройку') : 'Зайти внутрь');
  const roomNow = rooms.caption ?? (objRoom ? { title: objRoom.name, sub: roomCaption(objRoom.kind, objRoom.level).sub } : room ? caption(room) : null);
  const RoomIcon = objRoom ? BUILD_ICON[objRoom.item] ?? Sparkles : room ? SPOT_ICON[room] : null;
  const inside = !!room || !!objRoom;

  // the panel of the picked object: under the preview on the page, in a sheet when the town is open
  const panelBody = (inSheet: boolean, withEnter = !inSheet) => (
    <>
      {error && <p className="hk-error" role="alert">{error}</p>}
      {msg && <p className="hk-status ok" role="status">{msg}</p>}

      {spot === 'arena' && (
        <>
          <div className="hut-obj-head">
            {!inSheet && <h3 className="hut-obj-title">Арена</h3>}
            <Dots level={arena.level} max={arena.max_level} />
          </div>
          <dl className="hut-obj-stats">
            <div><dt>Мест</dt><dd className="hk-num">{arena.capacity.toLocaleString('ru-RU')}</dd></div>
            <div><dt>Доход с домашней игры</dt><dd className="hk-num">{arena.ticket_income} ₳</dd></div>
          </dl>
          {withEnter && (
            <button type="button" className="hk-btn line wide hut-enter" onClick={() => (room === 'arena' ? leave() : enter('arena'))}>
              {room === 'arena' ? <><LogOut size={16} aria-hidden="true" /> На улицу</> : <><DoorOpen size={16} aria-hidden="true" /> Зайти внутрь</>}
            </button>
          )}
          {withEnter && inSheet && (
            <button type="button" className="hk-btn line wide hut-enter" onClick={() => openFinish()}><Paintbrush size={16} aria-hidden="true" /> Отделка арены</button>
          )}
          {econ && <Economy econ={econ} capacity={arena.capacity} busy={busy} onPrice={setPrice} />}
          <button className="hk-btn primary wide" disabled={busy || arena.next_cost === null || coins < (arena.next_cost ?? 0)}
            onClick={() => void upgradeArena()}>
            {arena.next_cost === null ? 'Максимальный уровень' : <>Расширить арену <small>{money(arena.next_cost)} ₳</small></>}
          </button>
          {slotsIn('arena').map(sl => <div key={sl.slot}>{rowsFor(sl.slot, sl.title)}</div>)}
          <label className="hk-meta" htmlFor={inSheet ? 'hk-arena-name-sheet' : 'hk-arena-name'}>Название арены</label>
          <div className="hk-inline-form">
            <input id={inSheet ? 'hk-arena-name-sheet' : 'hk-arena-name'} className="hk-search" value={name} maxLength={40} onChange={e => setName(e.target.value)} />
            <button className="hk-btn line" disabled={busy || name.trim().length < 3 || name.trim() === arena.name} onClick={() => void rename()}>Сохранить</button>
          </div>
        </>
      )}

      {building && (
        <>
          <div className="hut-obj-head">
            {!inSheet && <h3 className="hut-obj-title">{building.title}</h3>}
            <Dots level={building.level} max={building.max_level} />
          </div>
          <p className="hut-obj-effect">{building.level === 0 ? `Ещё не построено. ${BUILDING_GAIN[building.kind] ?? ''}` : building.effect}</p>
          <button className="hk-btn primary wide" disabled={busy || building.next_cost === null || coins < (building.next_cost ?? 0)}
            onClick={() => void upgradeBuilding(building.kind, building.title, building.level > 0)}>
            {building.next_cost === null
              ? 'Максимальный уровень'
              : <>{building.level === 0 ? 'Построить' : 'Улучшить'} <small>{money(building.next_cost)} ₳</small></>}
          </button>
          {building.next_cost !== null && coins < building.next_cost && <p className="hut-obj-need">Не хватает {money(building.next_cost - coins)} ₳</p>}
          {withEnter && !coreStored(building.kind) && (
            <button type="button" className="hk-btn line wide hut-enter" onClick={() => (room === building.kind ? leave() : enter(building.kind))}>
              {room === building.kind ? <><LogOut size={16} aria-hidden="true" /> На улицу</> : <><DoorOpen size={16} aria-hidden="true" /> {enterLabel(building.kind)}</>}
            </button>
          )}
        </>
      )}

      {(spot === 'house' || spot === 'car') && (
        <>
          <div className="hut-obj-head">
            {!inSheet && <h3 className="hut-obj-title">{SLOT_TITLE[spot]}</h3>}
            <span className="hk-meta">{arena.equipped[spot]?.name ?? 'Пока нет'}</span>
          </div>
          {spot === 'house' && (
            <div className="hut-segment hut-obj-tabs" role="group" aria-label="Дом">
              <button type="button" aria-pressed={houseTab === 'house'} onClick={() => (room === 'house' ? leave() : setHouseTab('house'))}>Дом</button>
              <button type="button" aria-pressed={houseTab === 'inside'} onClick={() => (hasHouse ? enter('house', inSheet) : setHouseTab('inside'))}>Интерьер</button>
            </div>
          )}
          {spot === 'house' && houseTab === 'inside'
            ? (hasHouse ? slotPicker('interior', 'Интерьер') : <p className="hut-obj-effect">Сначала купите дом</p>)
            : rowsFor(spot, SLOT_TITLE[spot])}
        </>
      )}

      {spot === 'decor' && (
        <>
          {!inSheet && <div className="hut-obj-head"><h3 className="hut-obj-title">Декор</h3></div>}
          {slotPicker('outside', 'Декор')}
        </>
      )}
      <p className="hut-campus-coins">Монеты: <span className="hk-num">{money(coins)}</span> ₳</p>
    </>
  );

  // the one card of the picked object over the opened town
  const more = (label = 'Подробнее') => (
    <button type="button" className="hcity-btn" onClick={() => setSheet(true)} data-act="more"><Info size={16} aria-hidden="true" /> {label}</button>
  );
  const enterBtn = roomOf && (
    <button type="button" className="hcity-btn" onClick={() => (roomOf === 'house' ? void import('../pages/HouseRoom').then(() => navigate('/house'), () => enter('house')) : enter(roomOf))} data-act="enter"><DoorOpen size={16} aria-hidden="true" /> {enterLabel(roomOf, true)}</button>
  );
  const status = () => (
    <>
      {error && <small className="hcity-need" role="alert">{error}</small>}
      {msg && <small className="hcity-ok" role="status">{msg}</small>}
    </>
  );
  const buyBtn = (label: string, cost: number | null, act: () => void) => (
    <CityBuy label={label} cost={cost} have={coins} busy={busy} onClick={act} fmt={money} />
  );
  const spotIcon = (s: CampusSpot) => { const I = SPOT_ICON[s]; return <I size={22} />; };
  // the finish opens inside the arena, on the whole screen, so every choice shows on the bowl at once
  const openFinish = () => { setFull(true); setSheet(false); setTownMenu(false); if (room !== 'arena') enter('arena', true); setFinishOpen(true); };
  const finishBtn = <button type="button" className="hcity-btn" onClick={openFinish} data-act="finish"><Paintbrush size={16} aria-hidden="true" /> Отделка</button>;
  const nextSeats = arena.next_cost !== null ? ARENA_SEATS[arena.level] : undefined;
  const card = spot === 'arena' ? (
    <CityCard kicker={`Уровень ${arena.level} из ${arena.max_level}`} level={arena.level} max={arena.max_level} title={arena.name}
      badge={<span className="hcity-badge gold"><Landmark size={14} aria-hidden="true" />Ратуша города</span>}
      line={`${fmt(arena.capacity)} мест · ${arena.ticket_income} ₳ с домашней игры. Стоит в центре города навсегда: её не переносят и не убирают.`}
      onHide={() => setCardHidden(true)} note={status()} icon={spotIcon('arena')}
      body={nextSeats ? <dl className="hcity-gives"><div><dt>Уровень {arena.level + 1}</dt><dd><span className="hut-gives plus"><span className="hut-give seats">{fmt(nextSeats)} мест, +{fmt(nextSeats - arena.capacity)}</span></span></dd></div></dl> : undefined}>
      {buyBtn(`Улучшить до ${arena.level + 1}`, arena.next_cost, () => void upgradeArena())}{enterBtn}{finishBtn}{more()}
    </CityCard>
  ) : building ? (
    <CityCard kicker={coreStored(building.kind) ? 'На складе' : building.level ? `Уровень ${building.level} из ${building.max_level}` : 'Не построено'} level={building.level} max={building.max_level}
      title={building.title} line={coreStored(building.kind) ? storedLine(building.kind) : building.level === 0 ? BUILDING_GAIN[building.kind] : building.effect}
      onHide={() => setCardHidden(true)} note={status()} icon={spotIcon(building.kind)} tools={coreTools(building.kind)}>
      {buyBtn(building.level === 0 ? 'Построить' : 'Улучшить', building.next_cost, () => void upgradeBuilding(building.kind, building.title, building.level > 0))}{enterBtn}{more()}
    </CityCard>
  ) : spot === 'house' ? (
    <CityCard kicker={coreStored('house') ? 'Дом · на складе' : 'Дом'} title={arena.equipped.house?.name ?? 'Дома пока нет'} onHide={() => setCardHidden(true)} note={status()} icon={spotIcon('house')}
      line={coreStored('house') ? storedLine('house') : hasHouse ? `Внутри обставлено ${placedIn('interior')} из ${slotsIn('interior').length}: диван, экран, трофеи` : 'Купите дом, потом обставьте его внутри'}
      tools={coreTools('house')}>
      <button type="button" className="hcity-btn primary" onClick={() => setSheet(true)} data-act="more">{hasHouse ? 'Сменить дом' : 'Выбрать дом'}</button>{enterBtn}
    </CityCard>
  ) : spot === 'car' ? (
    <CityCard kicker={coreStored('car') ? 'Гараж · на складе' : 'Гараж'} title={arena.equipped.car?.name ?? 'Машины пока нет'} line={coreStored('car') ? storedLine('car') : 'Машина стоит в гараже'}
      onHide={() => setCardHidden(true)} note={status()} icon={spotIcon('car')} tools={coreTools('car')}>
      <button type="button" className="hcity-btn primary" onClick={() => setSheet(true)} data-act="more">{arena.equipped.car?.id ? 'Сменить машину' : 'Выбрать машину'}</button>
    </CityCard>
  ) : (
    <CityCard kicker="Декор" title="Украшения базы" line={`Поставлено ${placedIn('outside')} из ${slotsIn('outside').length}: памятник, флаги, подсветка`}
      onHide={() => setCardHidden(true)} note={status()} icon={spotIcon('decor')}>
      <button type="button" className="hcity-btn primary" onClick={() => setSheet(true)} data-act="more">Украсить</button>
    </CityCard>
  );
  // a placed object of the town: its name, level, what it gives now and what the next level adds, the upgrade; the ones
  // with a room open it
  const objSel = obj != null ? placedList.find(o => o.id === obj) : undefined;
  const upgradeObj = (o: Placed) => run(async () => {
    const r = await build.upgradeObject(o.id);
    const lv = r.object.level ?? (o.level ?? 1) + 1;
    setParty(q => [...q, { title: build.nameOf(o.item_id), level: lv, line: `Уровень ${lv} из ${r.object.max_level ?? lv}` }]);
    return `${build.nameOf(o.item_id)}: уровень ${lv}. Списано ${money(r.price)} ₳.`;
  });
  const objCard = objSel && (() => {
    const kind = ROOM_OF_ITEM[objSel.item_id];
    const Ico = BUILD_ICON[objSel.item_id] ?? Sparkles;
    const item = build.itemOf(objSel.item_id);
    const gives = !!item && givesOf(item).length > 0;
    const lv = objSel.level ?? 1, mx = objSel.max_level ?? 1;
    const levels = gives && mx > 1;
    const next = objSel.upgrade_price ?? null;
    return (
      <CityCard icon={<Ico size={22} />} kicker={levels ? `Уровень ${lv} из ${mx}` : kind ? 'Здание города' : 'На участке'}
        level={levels ? lv : undefined} max={levels ? mx : undefined} title={build.nameOf(objSel.item_id)}
        line={fx(objSel).effect_text || fx(item).effect_text || (kind ? upFirst(roomCaption(kind, lv).sub) : gives ? undefined : item?.crystals ? 'Редкое здание клуба: одно на клуб' : 'Украшение: улучшать нечего')} onHide={() => setCardHidden(true)} note={status()}
        tools={(<>
          <CityEditTool icon={<Move size={18} aria-hidden="true" />} label="Перенести" act="obj-move"
            onClick={() => { setSheet(false); setObj(null); if (objRoom) leave(); build.startMoveObject(objSel.id); }} />
          <CityEditTool icon={<RotateCw size={18} aria-hidden="true" />} label="Повернуть" disabled={busy} act="obj-turn"
            onClick={() => void run(async () => { await build.turnObject(objSel.id); return `${build.nameOf(objSel.item_id)}: повернули.`; })} />
          <CityEditTool icon={<Archive size={18} aria-hidden="true" />} label="На склад" disabled={busy} act="obj-store"
            onClick={() => void run(async () => { const n = build.nameOf(objSel.item_id); await build.storeObject(objSel.id); setObj(null); return `${n} — на складе.`; })} />
          <CityEditTool icon={<Trash2 size={18} aria-hidden="true" />} label="Снести" danger act="obj-demolish" onClick={() => build.askDemolish(objSel.id)} />
        </>)}
        // the chips under «Уровень N добавит» already say what the next level gives; the badge is for what has no chips
        badge={fx(objSel).next_effect_text && next !== null && !gives ? <span className="hcity-badge">Дальше: {fx(objSel).next_effect_text}</span> : undefined}
        body={gives && item ? (
          <dl className="hcity-gives">
            <div><dt>Сейчас даёт</dt><dd><Gives item={item} level={lv} wide /></dd></div>
            {next !== null && <div><dt>Уровень {lv + 1} добавит</dt><dd><Gives item={item} plus wide /></dd></div>}
          </dl>
        ) : undefined}>
        {gives && <CityBuy label={`Улучшить до ${lv + 1}`} cost={levels ? next : null} have={coins} busy={busy} onClick={() => void upgradeObj(objSel)} fmt={money} />}
        {kind && <button type="button" className={`hcity-btn${gives ? '' : ' primary'}`} onClick={() => enterObj(objSel)} data-act="enter"><DoorOpen size={gives ? 16 : 18} aria-hidden="true" /> Зайти внутрь</button>}
      </CityCard>
    );
  })();
  // ---- the old town's ordinary houses: a tap on one in the opened town picks its block; it can be demolished for good
  const oldOwned = !!oldSel && !!build.landState?.owned.some(([px, pz]) => px === 1 + Math.floor(oldSel[0] / 2) && pz === 1 + Math.floor(oldSel[1] / 2));
  const clearOldNow = () => run(async () => {
    if (!oldSel) return '';
    await build.clearOld(oldSel[0], oldSel[1]);
    setOldSel(null); setOldAsk(false);
    return 'Квартал снесён: земля свободна, можно строить своё.';
  });
  const oldCard = oldSel && (
    <CityCard kicker="Старый город" title="Обычные дома" icon={<Home size={22} />} onHide={() => setOldSel(null)} note={status()}
      line={oldOwned
        ? 'Эти дома стояли здесь до клуба. Снесите квартал — земля освободится под ваши постройки. Бесплатно, вернуть нельзя.'
        : 'Эти дома стоят на земле, которую клуб ещё не купил. Купите участок — и квартал можно будет снести.'}>
      {oldOwned
        ? (oldAsk
          ? (<>
              <button type="button" className="hcity-btn hb5-danger" disabled={busy} onClick={() => void clearOldNow()} data-act="old-clear-yes"><Trash2 size={18} aria-hidden="true" /> Да, снести</button>
              <button type="button" className="hcity-btn" onClick={() => setOldAsk(false)}>Оставить</button>
            </>)
          : (<>
              <button type="button" className="hcity-btn hb5-danger" onClick={() => setOldAsk(true)} data-act="old-clear"><Trash2 size={18} aria-hidden="true" /> Снести квартал</button>
              <button type="button" className="hcity-btn" onClick={() => { setOldSel(null); setFocus(null); build.start(); }} data-act="old-build"><Hammer size={16} aria-hidden="true" /> Строить рядом</button>
            </>))
        : <button type="button" className="hcity-btn primary" onClick={() => { setOldSel(null); setFocus(null); build.startLand(); }} data-act="old-land"><MapPin size={18} aria-hidden="true" /> Купить землю</button>}
    </CityCard>
  );

  // ---- the town's management sheet
  const openSpot = (s: CampusSpot) => { setTownMenu(false); pick(s); setSheet(true); };
  const openCity = () => { setTownMenu(false); setFocus(null); setCardHidden(true); setFull(true); };
  const startBuild = () => { setTownMenu(false); setFocus(null); setSheet(false); setFull(true); build.start(); };
  const startLand = () => { setTownMenu(false); setFocus(null); setSheet(false); setFull(true); build.startLand(); };
  const startHome = (id: string) => { setTownMenu(false); setFocus(null); setSheet(false); setFull(true); build.start(); build.pickCategory('homes'); build.choose(id); };
  const people = econ?.residents;
  // counted from what stands on the map now (the build mode changes it without a reload)
  const homesBuilt: Record<string, number> = {};
  for (const o of build.placed) homesBuilt[o.item_id] = (homesBuilt[o.item_id] ?? 0) + 1;
  const peopleTotal = people?.total ?? build.residents?.total ?? 0;
  const peopleCap = people?.cap ?? build.residents?.cap ?? 20000;
  const peopleLine = !people ? 'На домашний матч приходит каждый пятый житель, пока на арене есть свободные места.'
    : people.total === 0 ? 'Домов пока нет. Постройте первый: каждый пятый житель будет ходить на домашние матчи, это больше дохода с билетов.'
    : people.limit === 'seats' ? `Арена заполнена: из ${fmt(people.want)} желающих место нашлось для ${fmt(people.come)}. Расширьте арену — придут все.`
    : people.limit === 'cap' ? `Город считает не больше ${fmt(people.cap)} жителей: это предел. На матч приходит ${fmt(people.come)}.`
    : `На матч приходит каждый пятый житель: сейчас ${fmt(people.come)}. На арене ещё ${fmt(people.free_seats)} свободных мест — стройте дома, зрителей и дохода с билетов станет больше.`;
  const bName = (k: BuildingKind) => arena.buildings.find(b => b.kind === k);
  const bNote = (k: BuildingKind) => { const b = bName(k); return !b ? '' : coreStored(k) ? 'На складе: эффект не действует' : b.level === 0 ? `Не построено. ${fx(b).effect_text || BUILDING_GAIN[k]}` : `Уровень ${b.level} из ${b.max_level}. ${fx(b).effect_text || b.effect}`; };
  const bNext = (k: BuildingKind) => { const b = bName(k); const t = fx(b).next_effect_text; return b && t && !coreStored(k) && b.next_cost !== null ? `${b.level === 0 ? 'После постройки' : `Уровень ${b.level + 1}`}: ${t}` : undefined; };
  const land = build.landState;
  const tabNow = BASE_TABS.find(t => t.id === tab) ?? BASE_TABS[0];
  const tabsBlock = (
    <div className="hb5">
      <div className="hb5-tabs hb7-tabs" role="tablist" aria-label="Разделы базы">
        {BASE_TABS.map((t, index) => (
          <button key={t.id} type="button" role="tab" id={`hb5-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="hb5-pane" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}
            onKeyDown={event => {
              const next = event.key === 'ArrowRight' ? (index + 1) % BASE_TABS.length
                : event.key === 'ArrowLeft' ? (index + BASE_TABS.length - 1) % BASE_TABS.length
                  : event.key === 'Home' ? 0 : event.key === 'End' ? BASE_TABS.length - 1 : null;
              if (next === null) return;
              event.preventDefault();
              setTab(BASE_TABS[next].id);
              document.getElementById(`hb5-tab-${BASE_TABS[next].id}`)?.focus();
            }}>{t.name}</button>
        ))}
      </div>
      <div key={tab} className="hb5-pane" id="hb5-pane" role="tabpanel" aria-labelledby={`hb5-tab-${tab}`}>
        <p className="hb5-lead">{tabNow.lead}</p>
        {error && !sheet && <p className="hk-error" role="alert">{error}</p>}
        {msg && !sheet && <p className="hk-status ok" role="status">{msg}</p>}
        {tab === 'city' && (<>
          <ul className="hb5-rows">
            <BaseRow icon={<Hammer size={20} />} name="Стройка" note={`Дома, арены, клубные здания, декор. На участке: ${build.placed.length}`} cta="Строить" onClick={startBuild} />
            <BaseRow icon={<MapPin size={20} />} name="Земля" line
              note={land ? (land.buyable.length ? `Куплено ${land.bought ?? 0} из ${land.total ?? 48} участков. Следующий: ${money(land.price)} ₳` : 'Вся земля вокруг города ваша') : 'Участки вокруг города'}
              cta="Участки" onClick={startLand} />
            <BaseRow icon={<Home size={20} />} name="Обычные дома" line note="В городе нажмите на дом: квартал можно снести"
              cta="Показать" onClick={openCity} />
          </ul>
          <IceReport v={citySnapshot(arena)}/>
          <BaseHud prestige={arena.prestige} season={arena.season} bonuses={arena.bonuses} onOpenItem={openSeasonItem} />
        </>)}
        {tab === 'buildings' && (
          <ul className="hb5-rows">
            {(['sponsor', 'training', 'bar'] as BuildingKind[]).map(k => {
              const b = bName(k); const I = SPOT_ICON[k];
              return b ? <BaseRow key={k} icon={<I size={20} />} name={b.title} note={bNote(k)} next={bNext(k)} cta={b.level === 0 ? 'Построить' : 'Открыть'} onClick={() => openSpot(k)} /> : null;
            })}
            <BaseRow icon={<Sparkles size={20} />} name="Декор у арены" line note={`Поставлено ${placedIn('outside')} из ${slotsIn('outside').length}: памятник, площадь, флаги`} cta="Украсить" onClick={() => openSpot('decor')} />
            <BaseRow icon={<Building2 size={20} />} name="Новые постройки" line note="Клубный городок, городские службы, арены и корты, редкие здания" cta="Строить" onClick={startBuild} />
          </ul>
        )}
        {tab === 'people' && (
          <section className="hb5-card hb7-people" aria-label="Жилые дома и жители">
            <div className="hb5-homes" role="group" aria-label="Построить жилой дом">
              {HOME_KINDS.map(h => {
                const item = build.itemOf(h.id);
                return (
                  <button key={h.id} type="button" onClick={() => startHome(h.id)} disabled={!item}
                    aria-label={`${h.name}: построить${item ? ` за ${money(item.price)} ₳, плюс ${item.residents ?? 0} жителей` : ''}. Сейчас в городе: ${homesBuilt[h.id] ?? 0}`}>
                    <h.Icon size={26} aria-hidden="true" />
                    <b>{h.name} <i className="hk-num">×{homesBuilt[h.id] ?? 0}</i></b>
                    <span>{fx(item).effect_text || `+${item?.residents ?? '…'} жителей`}</span>
                    <small className="hk-num">{item ? `${money(item.price)} ₳` : ''}</small>
                  </button>
                );
              })}
            </div>
            <div className="hb5-people">
              <div className="hb5-people-head"><span><Users size={15} aria-hidden="true" /> Жителей в городе</span><b className="hk-num">{fmt(peopleTotal)} <small>из {fmt(peopleCap)}</small></b></div>
              <span className="hb5-meter" role="img" aria-label={`Жителей ${peopleTotal} из ${peopleCap}`}><i style={{ width: `${Math.min(100, peopleTotal ? Math.max(2, (peopleTotal / peopleCap) * 100) : 0)}%` }} /></span>
              {people && (
                <dl className="hb5-stats">
                  <div><dt>Хотят на матч</dt><dd className="hk-num">{fmt(people.want)}</dd></div>
                  <div><dt>Приходят сейчас</dt><dd className="hk-num">{fmt(people.come)}</dd></div>
                  <div><dt>Мест на арене</dt><dd className="hk-num">{fmt(arena.capacity)}</dd></div>
                </dl>
              )}
              <p className="hb5-why">{peopleLine}</p>
            </div>
          </section>
        )}
        {tab === 'arena' && (() => {
          const game = econ ? econ.last ?? econ.forecast : null;
          const af = fx(arena);
          return (<>
            {/* the ticket-price panel of the "econ" part is mounted here by the integrator (contract C3) */}
            <div className="hm7-ticket-slot"><HockeyTicketPrice /></div>
            <section className="hb5-card hb7-arena" aria-label="Арена">
              <div className="hb7-arena-head">
                <span className="hb5-row-ic" aria-hidden="true"><Trophy size={20} /></span>
                <span className="hb5-row-text"><b>{arena.name}</b><span>Уровень {arena.level} из {arena.max_level}{af.effect_text ? `. ${af.effect_text}` : ''}</span></span>
              </div>
              <dl className="hb5-stats">
                <div><dt>Мест</dt><dd className="hk-num">{fmt(arena.capacity)}</dd></div>
                <div><dt>{econ?.last ? 'Пришло зрителей' : 'Придёт зрителей'}</dt><dd className="hk-num">{game ? fmt(game.attendance) : '—'}</dd></div>
                <div><dt>Доход с игры</dt><dd className="hk-num hb7-gold">{arena.ticket_income} ₳</dd></div>
              </dl>
              {arena.next_cost !== null && <p className="hb5-why">{af.next_effect_text || (nextSeats ? `Уровень ${arena.level + 1}: ${fmt(nextSeats)} мест, на ${fmt(nextSeats - arena.capacity)} больше.` : '')}</p>}
              <button className="hk-btn primary wide" disabled={busy || arena.next_cost === null || coins < (arena.next_cost ?? 0)} onClick={() => void upgradeArena()}>
                {arena.next_cost === null ? 'Максимальный уровень' : <>Расширить арену <small>{money(arena.next_cost)} ₳</small></>}
              </button>
              {arena.next_cost !== null && coins < arena.next_cost && <p className="hut-obj-need">Не хватает {money(arena.next_cost - coins)} ₳</p>}
              <div className="hb7-three">
                <button type="button" className="hb5-cta line" onClick={() => { pick('arena'); setFull(true); enter('arena', true); }}><DoorOpen size={16} aria-hidden="true" /> Внутрь</button>
                <button type="button" className="hb5-cta line" onClick={() => { pick('arena'); openFinish(); }}><Paintbrush size={16} aria-hidden="true" /> Отделка</button>
                <button type="button" className="hb5-cta line" onClick={() => openSpot('arena')}><Info size={16} aria-hidden="true" /> Подробнее</button>
              </div>
            </section>
          </>);
        })()}
        {tab === 'home' && (
          <ul className="hb5-rows">
            {hasHouse
              ? <BaseRow icon={<House size={20} />} name={arena.equipped.house?.name ?? 'Дом'} note="Комнаты, мебель и свет. Уют идёт в комфорт клуба" cta="Войти" to="/house" />
              : <BaseRow icon={<House size={20} />} name="Дома пока нет" note="Выберите дом: он встанет в городе" cta="Выбрать" onClick={() => { setHouseTab('house'); openSpot('house'); }} />}
            {hasHouse && <BaseRow icon={<Home size={20} />} name="Сменить дом" line note="Коттедж, лофт, вилла и другие: как дом выглядит в городе" cta="Выбрать" onClick={() => { setHouseTab('house'); openSpot('house'); }} />}
            {hasHouse && <BaseRow icon={<Sofa size={20} />} name="Гостиная в городе" line note={`Обставлено ${placedIn('interior')} из ${slotsIn('interior').length}: диван, экран, трофеи`}
              cta="Обставить" onClick={() => { setTownMenu(false); pick('house'); setHouseTab('inside'); setSheet(true); }} />}
            <BaseRow icon={<Car size={20} />} name="Гараж" line note={arena.equipped.car?.name ? `Сейчас: ${arena.equipped.car.name}` : 'Машины пока нет: выберите первую'} cta={arena.equipped.car?.id ? 'Сменить' : 'Выбрать'} onClick={() => openSpot('car')} />
          </ul>
        )}
        <p className="hut-campus-coins">Монеты: <span className="hk-num">{money(coins)}</span> ₳</p>
      </div>
    </div>
  );
  const roomObjs = placedList.filter(o => ROOM_OF_ITEM[o.item_id]);
  const sheetTitle = spot === 'arena' ? arena.name : spot === 'house' || spot === 'car' ? SLOT_TITLE[spot] : spot === 'decor' ? 'Декор' : building?.title ?? '';

  // the tabs of the places: the club's own, then (in the opened town) the town's buildings that can be walked into
  const spotsNav = (inCity: boolean) => (
    <nav className="hut-campus-spots" aria-label="Объекты клуба">
      {CAMPUS_SPOTS.map(s => (
        <button key={s} type="button" aria-pressed={obj == null && spot === s} onClick={() => pick(s)}>{SPOT_SHORT[s]}</button>
      ))}
      {inCity && roomObjs.map(o => (
        <button key={`o${o.id}`} type="button" className="obj" aria-pressed={obj === o.id} onClick={() => pickObj(o.id, true)}>{build.nameOf(o.item_id)}</button>
      ))}
    </nav>
  );
  const allView = () => { setFocus(null); look({ reset: true }); };

  return (
    <section className="hk-section" aria-label="База и раздевалка">
      {party[0] && <LevelUp key={`${party[0].title}${party[0].level}`} {...party[0]} onDone={() => setParty(q => q.slice(1))} />}
      <h2 className="hk-h2">База и раздевалка</h2>
      <div className={`hut-campus hut-base hcity hb7-dark no-nav${full ? ' full' : ''}${inside ? ' in-room' : ''}`} role={full ? 'dialog' : undefined} aria-modal={full || undefined}
        aria-label={full ? 'Моя база в 3D' : undefined}>
        <div className="hut-campus-stage" ref={stageRef}>
          <ClubCampus arenaName={arena.name} arenaLevel={arena.level} levels={levels}
            spots={full ? undefined : []}
            house={arena.equipped.house?.id ?? null} car={arena.equipped.car?.id ?? null} decor={decor}
            interior={room === 'house' ? true : room ?? undefined} interiorRoom={objRoom?.kind ?? null} roomLevel={objRoom?.level} subRoom={rooms.sub} onEvent={onEvent} onPlay={setPlay}
            selected={!full || obj != null || spot === 'decor' ? null : spot} focus={focus} immersive={full} onSelect={s => { if (full) pick(s); else openCity(); }} clearTopLeft={full ? (!inside && !build.on ? 190 : 80) : 66}
            objects={build.placed} build={build.view} onCell={build.onCell} land={build.land} camCmd={cam} onGhostScreen={setGhostAt}
            corePlaces={build.corePlaces} onCoreSelect={build.on ? build.onCore : k => pick(k)}
            tapObjects={full && !build.on} onObject={build.on ? build.onObject : id => pickObj(id, false)}
            crowd={arena.economy ? (arena.economy.last ?? arena.economy.forecast).attendance : 0}
            arenaFinish={arenaFinish} arenaShow={arenaShow}
            cleared={build.cleared} oldSelected={full && !build.on && !inside ? oldSel : null}
            onOldBlock={full && !build.on && !inside ? (bx, bz) => { setOldSel([bx, bz]); setOldAsk(false); setObj(null); setCardHidden(false); setMsg(''); setError(''); setFocus(null); } : undefined}
            label={`${arena.name}: арена ${arena.level} уровня, офис ${levels.sponsor}, база ${levels.training}, бар ${levels.bar}`} />
          {inside && <div key={objRoom ? `o${objRoom.id}` : room!} className="hcb-door" aria-hidden="true" />}
          {!inside && outs > 0 && <div key={`out${outs}`} className="hcity-veil" aria-hidden="true" />}

          {full ? (
            <CityBar title={build.on ? 'Стройка' : roomNow ? undefined : 'Моя база'}
              sub={build.on ? `На участке: ${build.placed.length}` : `Монеты: ${money(coins)} ₳`}>
              {build.on
                ? <CityTool wide on icon={<Check size={18} aria-hidden="true" />} label="Готово" onClick={build.stop} />
                : inside
                  ? (<>
                      {room === 'house' && <CityTool icon={<Sofa size={18} aria-hidden="true" />} label="Обставить" onClick={() => { setSpot('house'); setHouseTab('inside'); setSheet(true); }} />}
                      {room === 'arena' && <CityTool icon={<Paintbrush size={18} aria-hidden="true" />} label="Отделка" aria="Отделка арены" onClick={openFinish} act="finish" on={finishOpen} />}
                      <CityTool wide icon={<LogOut size={18} aria-hidden="true" />} label="На улицу" onClick={leave} act="leave" />
                    </>)
                  : (<>
                      <CityTool icon={<Hammer size={18} aria-hidden="true" />} label="Стройка" aria="Строить: поставить объекты" act="build"
                        onClick={() => { setFocus(null); setSheet(false); build.start(); }} />
                      <CityTool icon={<MapPin size={18} aria-hidden="true" />} label="Земля" aria="Земля: купить участки" act="land"
                        onClick={() => { setFocus(null); setSheet(false); build.startLand(); }} />
                    </>)}
              <CityTool refEl={closeBtn} icon={<X size={20} aria-hidden="true" />} label="Свернуть" aria="Свернуть город" onClick={closeFull} act="close" />
            </CityBar>
          ) : (
            <CityBar title={roomNow ? undefined : arena.name} sub={`${fmt(arena.capacity)} мест · монеты ${money(coins)} ₳`}>
              {inside
                ? (<>
                    <CityTool wide icon={<LogOut size={18} aria-hidden="true" />} label="На улицу" onClick={leave} act="leave" />
                    <CityTool refEl={openBtn} icon={<Maximize2 size={18} aria-hidden="true" />} label="Раскрыть" aria="Раскрыть на весь экран" onClick={() => setFull(true)} />
                  </>)
                : focus && <CityTool icon={<Scan size={18} aria-hidden="true" />} label="Весь клуб" aria="Показать весь клуб" onClick={allView} />}
            </CityBar>
          )}

          {build.on && build.ghost?.core && (() => {
            const k = build.ghost.core;
            const Ico = SPOT_ICON[k];
            return <CityMoveBar name={build.ghost.name} ok={build.ghost.ok} busy={build.busy} icon={<Ico size={20} />}
              onCancel={build.cancel} onTurn={build.turn} onPlace={() => void build.confirm()} />;
          })()}
          {build.on && build.ghost && !build.ghost.core && ghostAt && (
            <div className={`hut-ghost-bubble${build.ghost.ok ? ' ok' : ' no'}`} style={{
              // kept clear of the top bar and the edges: the bubble stands above the preview, or as close to it as fits
              // round 8: the name label over the bubble clears the top bar (top ≥ 172), the bubble stays over the scene, not
              // the panel under it, and a long name fits between the edges (left between 140 and the width − 140)
              left: Math.min(Math.max(ghostAt.x, 140), (stageRef.current?.clientWidth ?? 390) - 140),
              top: Math.min(Math.max(ghostAt.y, 172), Math.max(172, (stageRef.current?.clientHeight ?? 844) - 8)) }} role="group" aria-label={`${build.ghost.name}: поставить, повернуть или отменить`}>
              <button type="button" onClick={build.cancel} aria-label="Отмена"><X size={18} /></button>
              <button type="button" onClick={build.turn} aria-label="Повернуть"><RotateCw size={18} /></button>
              <button type="button" className="go" disabled={!build.ghost.ok || !build.ghost.canPay || build.busy} onClick={() => void build.confirm()} aria-label="Поставить"><Check size={20} /></button>
              <span className="hut-ghost-name">{build.ghost.name}{!build.ghost.ok ? ' · не помещается' : !build.ghost.canPay ? ' · не хватает' : ''}</span>
            </div>
          )}
          {full && !inside && <CityCam onZoom={d => look({ zoom: d })} onAll={allView} />}
          {full && !inside && !build.on && (
            <div className="hb9-city-actions">
              <button type="button" className="hb9-city-menu" data-act="city-menu" onClick={() => { setSheet(false); setTownMenu(true); }}>
                <SlidersHorizontal size={18} aria-hidden="true" /><span>Управление городом</span>
              </button>
              <Link to="/locker" className="hb9-city-locker" data-act="locker"><DoorOpen size={18} aria-hidden="true" /><span>Раздевалка</span><ChevronRight size={16} aria-hidden="true" /></Link>
            </div>
          )}
          {full && !inside && !build.on && (<>
            <CityDock>
              {cardHidden && <p className="hb9-city-hint">Нажмите на здание, чтобы открыть его и улучшить</p>}
              <CityPlay play={play} />
              {!cardHidden && (oldCard || objCard || card)}
            </CityDock>
            {spotsNav(true)}
          </>)}
          {roomNow && <CityCaption title={roomNow.title} sub={roomNow.sub} icon={RoomIcon && <RoomIcon size={20} />} />}
          {inside && !build.on && (objRoom || (room && room !== 'house' && roomLevel(room) >= 1)) && <RoomTabs state={rooms} locker />}
          {inside && <CityFlash flash={flash} />}
          {finishOpen && full && room === 'arena' && (
            <ArenaFinishSheet value={arenaFinish} onChange={setFinishLocal} onClose={() => setFinishOpen(false)} clubColor="var(--c1, #2f69e5)" name={arena.name} level={arena.level}
              onShow={() => { setFinishOpen(false); setArenaShow({ id: Date.now() }); }} />
          )}
          {!full && !inside && (
            <CityDock className="inline">
              <CityOpen refEl={openBtn} title="Раскрой город" sub="стройка, земля и здания изнутри" onClick={openCity} />
            </CityDock>
          )}
        </div>

        {full && build.on && build.panel}
      </div>
      {!full && <BaseDestinations />}
      {full && townMenu && (
        <HutSheet title="Управление городом" onClose={() => setTownMenu(false)} className="hcity-sheet hb9-city-management">
          {tabsBlock}
        </HutSheet>
      )}
      {full && build.demolishSheet}
      {sheet && (
        <HutSheet title={sheetTitle} onClose={() => setSheet(false)} className="hcity-sheet">
          <div className="hut-campus-panel hcity-sheet-panel">{panelBody(true, !full)}</div>
        </HutSheet>
      )}
    </section>
  );
}
