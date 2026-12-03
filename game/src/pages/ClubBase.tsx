import Icon from '../components/Icon';
import { ArrowLeft, Binoculars, KeyRound, DoorOpen, Dumbbell, Hammer, HeartPulse, Info, LogOut, Maximize2, Rows3, Scan, Swords, TreeDeciduous, Trophy, UtensilsCrossed, Waves, X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { team7, BaseConflict, type BaseState } from '../api/team7';
import BaseBuilders from '../components/team/BaseBuilders';
import { ClubCampus, INTERIORS, interiorCaption, preloadCampusScene, roomCaption, type CamCommand, type CampusSpot, type PlacedObject, type RoomKind, type StreetPlay } from '../components/ClubCampus';
import { CityBar, CityBuy, CityCam, CityCaption, CityCard, CityDock, CityFlash, CityOpen, CityPlay, CityTool, useCityFlash, useCityFull, useTabInView } from '../components/CityHud';
import HutSheet from '../components/HutSheet';
import { RoomTabs, useSubRoom } from '../components/RoomTabs';
import { lockScroll } from '../lib/scrollLock';
import '../asa-hut-theme.css';
import '../hockey-hut.css';
import '../hut-team.css';
import '../hm7-team.css';

// The team's grounds in the same 3D town as the hockey manager's base, with the team's own buildings:
// the four core buildings stand on the campus spots (level 0 is a construction site), the rest are
// objects on the grid around them. Each level of any building adds +1% to the club's XP in the weekly battle.
// The base is built together: the head of the team and the members he allowed build at the same time, and every
// open screen asks the server for changes every couple of seconds (a version counter), so nobody has to reload.

type BaseData = BaseState;
type Building = BaseData['buildings'][number];

const BUILDING_ICON: Record<string, string> = {
  palace: 'home', gym: 'dumbbell', pool: 'drop', arena: 'trophy', med: 'rehab', scout: 'search', canteen: 'nutrition', park: 'sparkles',
};
function BuildingIcon({ building, size }: { building: Building; size: number }) {
  return <Icon name={building.level > 0 ? BUILDING_ICON[building.key] || 'home' : 'builder'} size={size} detail="lite" />;
}

// the same buildings as line icons, for the card over the town and the caption inside
const BUILDING_LUCIDE: Record<string, LucideIcon> = {
  palace: Trophy, gym: Dumbbell, pool: Waves, arena: Rows3, med: HeartPulse, scout: Binoculars, canteen: UtensilsCrossed, park: TreeDeciduous,
};
const LucideOf = (key: string) => BUILDING_LUCIDE[key] ?? Hammer;
// Built team buildings that open a room of the town: the medical centre, the pool, the gym (the gym's site under construction
// is still the training base's scene)
const ROOM_OF_KEY: Partial<Record<string, RoomKind>> = { med: 'med', pool: 'pool', gym: 'gym' };

// Core buildings on the campus spots: the ice palace is the arena, the gym is the training base, the scouts sit in the office, the canteen is the bar.
const SPOT_OF: Record<string, CampusSpot> = { palace: 'arena', gym: 'training', scout: 'sponsor', canteen: 'bar' };
const KEY_OF_SPOT: Partial<Record<CampusSpot, string>> = { arena: 'palace', training: 'gym', sponsor: 'scout', bar: 'canteen' };
const SPOT_NAMES: Partial<Record<CampusSpot, string>> = { arena: 'Дворец', training: 'Зал', sponsor: 'Скауты', bar: 'Столовая' };
// The other buildings on the grid: item of the town's catalogue, cell and rotation; built ones only.
const GRID_OF: Record<string, { id: number; item_id: string; cx: number; cz: number; rot: number }> = {
  arena: { id: 1, item_id: 'tribune', cx: 14, cz: 28, rot: 0 },
  med:   { id: 2, item_id: 'hotel', cx: 47, cz: 28, rot: 0 },
  pool:  { id: 3, item_id: 'pool', cx: 14, cz: 13, rot: 0 },
  park:  { id: 4, item_id: 'park', cx: 44, cz: 12, rot: 0 },
};
const KEY_OF_ID: Record<number, string> = Object.fromEntries(Object.entries(GRID_OF).map(([k, v]) => [v.id, k]));
// the ground of the scene is 66 cells across, centred on the origin: the centre of cell (cx, cz) is at cx + 0.5 - GRID_HALF (see ClubCampusScene)
const GRID_HALF = 33;

export default function ClubBase() {
  const [data, setData] = useState<BaseData | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [full, setFull] = useState(false);
  const [focus, setFocus] = useState<CampusSpot | null>(null);
  // the camera's order for an object on the grounds (the spots are focused by `focus`); reset: back to the whole base
  const [cam, setCam] = useState<CamCommand | null>(null);
  // inside one of the core buildings: its scene plays instead of the grounds, with a caption like a diorama's
  const [inside, setInside] = useState<CampusSpot | null>(null);
  // inside one of the town's rooms (the medical centre, the pool, the gym): which building and its room
  const [room, setRoom] = useState<{ key: string; kind: RoomKind } | null>(null);
  // a little scene in the streets that plays now, and a count of the exits back onto the street (a short veil)
  const [play, setPlay] = useState<StreetPlay | null>(null);
  const [outs, setOuts] = useState(0);
  // the room of the building shown (its tabs while inside): the first one on every visit
  const rooms = useSubRoom(room ? room.kind : inside, `${outs}|${room?.key ?? ''}`);
  useTabInView(sel, full);
  const { flash, onEvent, clear: clearFlash } = useCityFlash();
  // full screen: the picked building's card over the town, its details in a sheet; the card can be put away
  const [sheet, setSheet] = useState(false);
  const [cardHidden, setCardHidden] = useState(false);
  const closeFull = () => { setFull(false); setSheet(false); };
  const { closeBtn, openBtn } = useCityFull(full, closeFull, lockScroll);
  const [builders, setBuilders] = useState(false);
  const [online, setOnline] = useState(true);
  const [fresh, setFresh] = useState<number>(0);     // events newer than this version are highlighted
  const version = useRef(0);
  const apply = (d: BaseData) => { version.current = d.version; setData(d); };
  const load = () => team7.base().then(d => { apply(d); setErr(''); }).catch(e => setErr(e.message));
  useEffect(() => { void load(); void preloadCampusScene().catch(() => undefined); return () => team7.baseLeave(); }, []);
  // live: «anything new since my version?» — the buildings, the treasury and the feed arrive without a reload
  const pollMs = Math.max(1500, Math.round((data?.poll_seconds ?? 2.5) * 1000));
  const ready = data != null;
  useEffect(() => {
    if (!ready) return;
    let stop = false, timer = 0;
    const ctl = new AbortController();
    const tick = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const r = await team7.baseLive(version.current, ctl.signal);
          if (stop) return;
          setOnline(true);
          if (r.changed) { setFresh(version.current); apply(r); }
          else setData(d => d ? { ...d, people: r.people, can_upgrade: r.can_upgrade } : d);
        } catch { if (!stop) setOnline(false); }
      }
      if (!stop) timer = window.setTimeout(tick, pollMs);
    };
    timer = window.setTimeout(tick, pollMs);
    return () => { stop = true; window.clearTimeout(timer); ctl.abort(); };
  }, [ready, pollMs]);
  const enter = (spot: CampusSpot) => {
    setInside(spot); setRoom(null); clearFlash(); setSheet(false);
    if (!full) document.querySelector('.hut-campus-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const enterRoom = (key: string, kind: RoomKind) => {
    setRoom({ key, kind }); setInside(null); clearFlash(); setSheet(false);
    if (!full) document.querySelector('.hut-campus-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const leave = () => { setInside(null); setRoom(null); clearFlash(); setOuts(n => n + 1); };
  const inAny = !!inside || !!room;
  const selected: Building | null = data?.buildings.find(b => b.key === sel) || null;
  const level = (key: string) => data?.buildings.find(b => b.key === key)?.level ?? 0;

  const objects = useMemo<PlacedObject[]>(() => data
    ? data.buildings.filter(b => GRID_OF[b.key] && b.level > 0).map(b => ({ ...GRID_OF[b.key], level: b.level }))
    : [], [data]);

  // one selection for the 3D scene and the tiles: the core buildings focus their spot, a built grid object
  // gets the camera flown to its cell, so both ways of picking end on the same building
  const pick = (key: string | null) => {
    setSel(key); setCardHidden(false);
    const spot = key ? SPOT_OF[key] ?? null : null;
    setFocus(spot);
    const cell = key && !spot && level(key) > 0 ? GRID_OF[key] : undefined;
    // nothing picked (the tile is pressed again): the view goes back to the whole base
    setCam(cell ? { id: Date.now(), look: [cell.cx + 0.5 - GRID_HALF, cell.cz + 0.5 - GRID_HALF], dist: 16 } : key ? null : { id: Date.now(), reset: true });
    if ((inside && spot !== inside) || (room && room.key !== key)) leave();
  };
  const resetView = () => { setFocus(null); setCam({ id: Date.now(), reset: true }); };
  const zoom = (d: 1 | -1) => setCam({ id: Date.now(), zoom: d });
  const zoomed = !inAny && (focus != null || (cam != null && !cam.reset));

  async function upgrade(key: string) {
    setBusy(true); setMsg(''); setErr('');
    const b = data?.buildings.find(x => x.key === key);
    try {
      // the level the player saw goes along: if another builder was first, nothing is charged
      const r = await team7.upgrade(key, b?.level ?? 0);
      setMsg(r.level === 1 ? `${b?.name ?? 'Здание'} построено` : `${b?.name ?? 'Здание'}: уровень ${r.level}`);
      await load();
    } catch (e: any) {
      if (e instanceof BaseConflict) apply(e.state);   // the server's state replaces ours
      setErr(e.message);
    }
    finally { setBusy(false); }
  }

  const page = (aside: ReactNode, children: ReactNode) => (
    <div className="asa-hut hut-zone hut-pad hut-base fade-in">
      <header className="ah-head">
        <Link className="ah-back" to="/play?tab=team" aria-label="Назад к разделу «Команда»" title="Назад"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="ah-title">База команды</h1>
          <p className="ah-sub">Постройки клуба и бонус в битвах</p>
        </div>
        {aside}
      </header>
      {children}
    </div>
  );
  if (!data) {
    return page(null, err ? (
      <>
        <div className="error-box" role="alert"><Icon name="question" size={16} detail="lite" />{" "}{String(err)}</div>
        <button type="button" className="ah-btn wide" onClick={() => { setErr(''); void load(); }}>Повторить загрузку</button>
        <Link className="ah-btn line wide" to="/team"><Icon name="chevron" size={16} detail="lite" style={{ transform: 'rotate(180deg)' }} /> К команде</Link>
      </>
    ) : <div className="loading"><div className="spinner" /><span>Загрузка базы…</span></div>);
  }
  const builtCount = data.buildings.filter(b => b.level > 0).length;
  const totalLevels = data.buildings.reduce((n, b) => n + b.level, 0);
  const maxLevels = data.buildings.reduce((n, b) => n + b.max, 0);
  const core = { arena: level('palace'), sponsor: level('scout'), training: level('gym'), bar: level('canteen') };
  const selSpot = sel ? SPOT_OF[sel] ?? null : null;
  // a built core building can be entered; its caption names the room and what goes on inside
  // a core building not built yet opens its site: the crane, the frame and the men at work
  // a built medical centre, pool or gym opens its room of the town
  const canRoom = selected && selected.level > 0 ? ROOM_OF_KEY[selected.key] ?? null : null;
  const canEnter = !canRoom && selected && selSpot && INTERIORS.includes(selSpot) ? selSpot : null;
  const goIn = () => { if (selected && canRoom) enterRoom(selected.key, canRoom); else if (canEnter) enter(canEnter); };
  const isIn = !!selected && ((!!room && room.key === selected.key) || (!!inside && inside === canEnter));
  const roomBuilding = room ? data.buildings.find(b => b.key === room.key) : undefined;
  const caption = room
    ? { title: roomBuilding?.name ?? roomCaption(room.kind).title, sub: roomCaption(room.kind, roomBuilding?.level ?? 1).sub }
    : inside ? interiorCaption(inside, core[inside as keyof typeof core] ?? 1, inside === 'arena' ? data.club_name ?? undefined : undefined) : null;
  const CaptionIcon = room ? LucideOf(room.key) : inside ? LucideOf(KEY_OF_SPOT[inside] ?? '') : null;
  const enterButton = (canEnter || canRoom) && selected && (
    isIn
      ? <button type="button" className="btn hcb-enter" onClick={leave} aria-label="Выйти на улицу"><LogOut size={16} aria-hidden="true" /> Выйти на улицу</button>
      : <button type="button" className="btn hcb-enter" onClick={goIn} aria-label={selected.level > 0 ? `Зайти внутрь: ${selected.name}` : `Посмотреть стройку: ${selected.name}`}><DoorOpen size={16} aria-hidden="true" /> {selected.level > 0 ? 'Зайти внутрь' : 'Посмотреть стройку'}</button>
  );

  // the picked building: its status, bonus and the enter / build controls; under the grounds on the page, in a sheet when the town is open
  const pickedPanel = (inSheet: boolean) => selected ? (
    <div className={`hcb-panel fade-in${inSheet ? ' in-sheet' : ''}`}>
      <div className="hcb-panel-top">
        <span className="ht-icon-box" style={{ width: 54, height: 54 }}><BuildingIcon building={selected} size={34} /></span>
        <div>
          <span className="ah-kicker">{selected.level > 0 ? `Уровень ${selected.level} из ${selected.max}` : 'Площадка — можно строить'}</span>
          {!inSheet && <h2>{selected.name}</h2>}
        </div>
        {selected.level >= selected.max && <span className="hcb-max">МАКС</span>}
      </div>
      <div className="hcb-pips" style={{ marginBottom: 12 }} aria-hidden="true">
        {Array.from({ length: selected.max }, (_, i) => <i key={i} className={i < selected.level ? 'on' : undefined} />)}
      </div>
      <p>{selected.desc}</p>
      <div className="hcb-bonus">
        <Icon name="bolt" size={14} detail="lite" /> <span>{selected.bonus}{selected.level > 0 && <em> · сейчас ×{selected.level}</em>}</span>
      </div>
      <div className="hcb-bonus battle">
        <Swords size={14} aria-hidden="true" /> <span>Каждый уровень: +1% к XP клуба в недельной битве</span>
      </div>
      {enterButton}
      {selected.next_cost != null && (
        data.can_upgrade ? (
          <button className={`btn ${data.treasury < selected.next_cost ? '' : 'btn-gold'}`}
            disabled={busy || data.treasury < selected.next_cost}
            onClick={() => upgrade(selected.key)}>
            {busy ? '…' : data.treasury < selected.next_cost
              ? `Не хватает казны (нужно ${selected.next_cost} ₳)`
              : <><Hammer size={16} aria-hidden="true" /> {selected.level === 0 ? 'Построить' : 'Улучшить'} за {selected.next_cost} ₳ из казны</>}
          </button>
        ) : (
          <p className="hcb-tip">Следующий уровень: {selected.next_cost} ₳ · строит глава команды и те, кому он разрешил</p>
        )
      )}
    </div>
  ) : (
    <p className="hcb-tip">
      <Icon name="arrow" size={12} detail="lite" /> Тапни по зданию на карте или по плитке ниже. Казна пополняется взносами участников.
      {!data.can_upgrade && ' Строить может глава команды и те, кому он разрешил.'}
    </p>
  );

  // the opened town: one card of the picked building over the scene, the details in a sheet
  const cost = selected?.next_cost ?? null;
  const CardIcon = selected ? LucideOf(selected.key) : null;
  const card = selected && CardIcon && (
    <CityCard kicker={selected.level > 0 ? `Уровень ${selected.level} из ${selected.max}` : 'Площадка — можно строить'} level={selected.level} max={selected.max}
      title={selected.name} line={`${selected.bonus}${selected.level > 0 ? ` · сейчас ×${selected.level}` : ''}`}
      onHide={() => setCardHidden(true)} icon={<CardIcon size={22} />}
      note={<>
        {cost != null && data.can_upgrade && data.treasury < cost && <small className="hcity-sub">В казне {data.treasury} ₳ · казну пополняют взносы участников</small>}
        {cost != null && !data.can_upgrade && <p className="hcity-tip">Следующий уровень: {cost} ₳ · строит глава и те, кому он разрешил</p>}
        {msg && <small className="hcity-ok" role="status">{msg}</small>}
        {err && <small className="hcity-need" role="alert">{err}</small>}
      </>}>
      {(cost == null || data.can_upgrade) && (
        <CityBuy label={selected.level === 0 ? 'Построить' : 'Улучшить'} cost={cost} have={data.treasury} busy={busy} gold
          onClick={() => void upgrade(selected.key)} icon={<Hammer size={16} aria-hidden="true" />} />
      )}
      {(canEnter || canRoom) && (
        <button type="button" className="hcity-btn" onClick={goIn} data-act="enter">
          <DoorOpen size={16} aria-hidden="true" /> {selected.level > 0 ? 'Зайти внутрь' : 'На стройку'}
        </button>
      )}
      <button type="button" className="hcity-btn" onClick={() => setSheet(true)} data-act="more"><Info size={16} aria-hidden="true" /> Подробнее</button>
    </CityCard>
  );

  return page(
    <span className="ah-head-aside" aria-label={`Казна ${data.treasury} ₳`}><Icon name="coin" size={16} detail="lite" /> {data.treasury} ₳</span>,
    <>
      <div className="hcb-progress three">
        <div><span>Построено</span><b className="ah-num">{builtCount}<small>/{data.buildings.length}</small></b></div>
        <div><span>Уровни базы</span><b className="ah-num">{totalLevels}<small>/{maxLevels}</small></b></div>
        <div><span>В битвах</span><b className="ah-num gold">+{data.battle_boost_pct ?? totalLevels}<small>%</small></b></div>
      </div>
      {/* ── BUILDING TOGETHER: who is here now, may I build, what was just built ── */}
      <div className="tm7 tm7-inbase">
        <div className="tm7-livebar" aria-label="Кто сейчас на базе">
          <span className={`tm7-dot${online ? '' : ' off'}`} aria-hidden="true" />
          <div className="tm7-people">
            {data.people.slice(0, 3).map(p => (
              <span key={p.tg_id} className={`tm7-person${p.can_build ? ' builder' : ''}`} title={p.can_build ? 'Может строить' : 'Смотрит'}>
                <i>{(p.name || '?').charAt(0).toUpperCase()}</i><span>{p.is_me ? 'Ты' : p.name.split(' ')[0]}</span>
              </span>
            ))}
            {data.people.length > 3 && <span className="tm7-person"><span>+{data.people.length - 3}</span></span>}
          </div>
          <small>{online ? (data.people.length > 1 ? 'строите вместе' : 'ты один на базе') : 'нет связи…'}</small>
        </div>
        <div className={`tm7-right${data.can_upgrade ? ' can' : ''}`}>
          <Hammer size={18} aria-hidden="true" />
          <span>{data.is_head ? 'Ты глава: строишь всегда' : data.can_upgrade ? 'Глава разрешил тебе строить' : 'Ты смотришь. Строить разрешает глава'}</span>
          <button type="button" className="tm7-btn line" onClick={() => setBuilders(true)}><KeyRound size={16} aria-hidden="true" /> {data.is_head ? 'Кто строит' : 'Список'}</button>
        </div>
        {msg && <div className="tm7-msg good" role="status"><Hammer size={16} aria-hidden="true" /> {msg}</div>}
        {err && <div className="tm7-msg bad" role="alert" onClick={() => setErr('')}><Info size={16} aria-hidden="true" /> {err}</div>}
        {data.events.length > 0 && (
          <ul className="tm7-feed" aria-label="Последние постройки">
            {data.events.slice(0, 3).map(e => (
              <li key={e.id} className={e.version > fresh && fresh > 0 ? 'new' : undefined}>
                <Hammer size={14} aria-hidden="true" /> <span><b>{e.is_me ? 'Ты' : e.name}</b> · {e.building_name}: {e.level === 1 ? 'построено' : `уровень ${e.level}`}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {builders && <BaseBuilders onClose={() => setBuilders(false)} onChanged={() => void load()} />}

      {/* ── THE GROUNDS IN 3D ── */}
      <div className="hk-root hut hcb-3d"><div className={`hut-campus hut-base hcity${full ? ' full' : ''}${inAny ? ' in-room' : ''}`} role={full ? 'dialog' : undefined} aria-modal={full || undefined}
        aria-label={full ? 'База команды в 3D' : undefined}>
        <div className="hut-campus-stage">
          <ClubCampus arenaName={data.club_name ?? 'База'} arenaLevel={core.arena} levels={{ sponsor: core.sponsor, training: core.training, bar: core.bar }}
            house={null} car={null} color1={data.club_color ?? undefined} interior={inside ?? undefined} onEvent={onEvent} onPlay={setPlay}
            interiorRoom={room?.kind ?? null} roomLevel={roomBuilding?.level} subRoom={rooms.sub}
            selected={selSpot} focus={focus} immersive={full} onSelect={spot => pick(KEY_OF_SPOT[spot] ?? null)}
            spots={['arena', 'sponsor', 'training', 'bar']} spotNames={SPOT_NAMES} camCmd={cam}
            objects={objects} tapObjects onObject={id => pick(KEY_OF_ID[id] ?? null)} clearTopLeft={full ? 80 : 66}
            label={`База команды ${data.club_name ?? ''}: дворец ${core.arena}, зал ${core.training}, скауты ${core.sponsor}, столовая ${core.bar}`} />
          {inAny && <div key={room ? `r${room.key}` : inside!} className="hcb-door" aria-hidden="true" />}
          {!inAny && outs > 0 && <div key={`out${outs}`} className="hcity-veil" aria-hidden="true" />}
          <CityBar title={inAny ? undefined : full ? 'База команды' : data.club_name ?? 'База команды'}
            sub={full ? `Казна: ${data.treasury} ₳` : `${builtCount} из ${data.buildings.length} построено`}>
            {inAny
              ? <CityTool wide icon={<LogOut size={18} aria-hidden="true" />} label="На улицу" aria="Выйти на улицу" onClick={leave} act="leave" />
              : !full && zoomed && <CityTool icon={<Scan size={18} aria-hidden="true" />} label="Вся база" aria="Показать всю базу" onClick={resetView} />}
            {!full && inAny && <CityTool refEl={openBtn} icon={<Maximize2 size={18} aria-hidden="true" />} label="Раскрыть" aria="Раскрыть на весь экран" onClick={() => setFull(true)} />}
            {full && <CityTool refEl={closeBtn} icon={<X size={20} aria-hidden="true" />} label="Свернуть" aria="Свернуть базу" onClick={closeFull} act="close" />}
          </CityBar>
          {full && !inAny && <CityCam onZoom={zoom} onAll={resetView} allLabel="Показать всю базу" />}
          {full && !inAny && (<>
            <CityDock>
              <CityPlay play={play} />
              {!cardHidden && card}
            </CityDock>
            <nav className="hut-campus-spots" aria-label="Здания базы">
              {data.buildings.map(b => (
                <button key={b.key} type="button" aria-pressed={sel === b.key} onClick={() => pick(sel === b.key ? null : b.key)}>{b.name}</button>
              ))}
            </nav>
          </>)}
          {inAny && caption && <CityCaption title={rooms.caption?.title ?? caption.title} sub={rooms.caption?.sub ?? caption.sub} icon={CaptionIcon && <CaptionIcon size={20} />} />}
          {inAny && (room || (inside && (core[inside as keyof typeof core] ?? 0) >= 1)) && <RoomTabs state={rooms} />}
          {inAny && <CityFlash flash={flash} />}
          {!full && !inAny && (
            <CityDock className="inline">
              <CityPlay play={play} />
              <CityOpen refEl={openBtn} title="Раскрыть базу" sub="здания, стройка и залы изнутри" onClick={() => setFull(true)} />
            </CityDock>
          )}
        </div>
      </div></div>
      {sheet && full && selected && (
        <HutSheet title={selected.name} onClose={() => setSheet(false)} className="hcity-sheet">{pickedPanel(true)}</HutSheet>
      )}

      {/* ── THE PICKED BUILDING ── */}
      {pickedPanel(false)}

      {/* ── THE BUILDINGS ── */}
      <div className="ht-h"><h2><Icon name="builder" size={20} /> Здания</h2><span className="ah-num">{builtCount}/{data.buildings.length}</span></div>
      <div className="hcb-tiles">
        {data.buildings.map((b, i) => {
          const isMax = b.level >= b.max;
          return (
            <button key={b.key} type="button" aria-pressed={sel === b.key}
              className={`hcb-tile ah-rise${b.level > 0 ? ' built' : ''}${isMax ? ' max' : ''}`} style={{ '--i': i } as CSSProperties}
              onClick={() => { pick(sel === b.key ? null : b.key); if (sel !== b.key) document.querySelector('.hut-campus-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
              <span className="hcb-tile-top">
                <span className="hcb-tile-icon"><BuildingIcon building={b} size={26} /></span>
                <span className="hcb-lvl ah-num">{isMax ? 'MAX' : `УР ${b.level}/${b.max}`}</span>
              </span>
              <strong>{b.name}</strong>
              <small>{b.bonus}</small>
              <span className="hcb-pips" aria-hidden="true">
                {Array.from({ length: b.max }, (_, j) => <i key={j} className={j < b.level ? 'on' : undefined} />)}
              </span>
              {b.next_cost != null && <small className="gold">{b.level === 0 ? 'Построить' : 'Улучшить'} · {b.next_cost} ₳</small>}
            </button>
          );
        })}
      </div>
    </>
  );
}
