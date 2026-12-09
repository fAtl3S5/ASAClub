// «Дом»: the club owner's house as six rooms (Гостиная, Кухня, Спальня, Ванная, Кабинет, Игровая), each a 3D builder room
// over the whole screen like the locker room. The top card names the room with its size and comfort and draws a mini plan
// of the house; the row of room tabs switches rooms; a tip card says what suits the room; the bottom bar is Магазин /
// Склад / Комната / Выйти. Building works as in the locker room (the same sheets with a `space`): pick a thing, its ghost
// appears, a tap or a drag moves it, «Повернуть» turns it (a wall thing goes round the four walls), «Поставить» buys it.
// The house's comfort (all rooms) gives the club town comfort points, like a hotel.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Gem, Home, LogOut, Minus, Package, Plus, RotateCcw, RotateCw, Scan, ShoppingBag, X } from 'lucide-react';
import { ApiError, houseApi, lockerApi, type HouseRoomId, type HouseState, type LockerItem } from '../api/client';
import { haptic } from '../components/HockeyMotion';
import type { KitContext } from '../components/locker/kitTemplates';
import type { LockerGhost, LockerPlaced, LockerSceneProps } from '../components/locker/lockerTypes';
import { firstFreeSpot, houseOpenings, spotFromCell, spotProblem, turnSpot, type Spot } from '../components/locker/lockerRules';
import { canPay, fmt, placedIn, priceText, refundOf, SceneGuard, useCrestImage } from '../components/locker/builderUi';
import ShopSheet from '../components/locker/ShopSheet';
import StorageSheet from '../components/locker/StorageSheet';
import RoomSheet from '../components/locker/RoomSheet';
import ItemCard from '../components/locker/ItemCard';
import { StoryMissionBar } from '../components/StoryMissionBar';
import { emitStoryProgress } from '../story/events';
import '../hockey-fonts.css';
import '../locker.css';
import '../hm5-locker.css';
import '../hm7-base.css';
import '../hm-story.css';

const LockerScene = lazy(() => import('../components/locker/LockerScene'));

type Sheet = 'shop' | 'store' | 'room' | null;
type Build = { mode: 'buy'; item_id: string; color: string } | { mode: 'move'; id: number; item_id: string; color: string; level: number; fromStore: boolean };
const ROOM_IDS: HouseRoomId[] = ['living', 'kitchen', 'bedroom', 'bath', 'study', 'playroom'];
/** The first category of the shop for each room. */
const FIRST_CAT: Record<HouseRoomId, string> = { living: 'furniture', kitchen: 'kitchen', bedroom: 'furniture', bath: 'bath', study: 'furniture', playroom: 'play' };
/** The house's plan for the mini map: where each room sits on a 3 × 2 grid. */
const PLAN: Record<HouseRoomId, [number, number]> = { living: [0, 0], kitchen: [1, 0], bedroom: [2, 0], bath: [2, 1], study: [1, 1], playroom: [0, 1] };
const errText = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Не получилось. Попробуйте ещё раз.');
const nightNow = () => { const h = new Date().getHours(); return h >= 21 || h < 6; };
const readRoom = (search: string): HouseRoomId => {
  const q = new URLSearchParams(search).get('room');
  if (q && (ROOM_IDS as string[]).includes(q)) return q as HouseRoomId;
  try { const s = sessionStorage.getItem('asa.house.room'); if (s && (ROOM_IDS as string[]).includes(s)) return s as HouseRoomId; } catch { /* storage may be off */ }
  return 'living';
};

export default function HouseRoom() {
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState<HouseState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [room, setRoom] = useState<HouseRoomId>(() => readRoom(location.search));
  const [sheet, setSheet] = useState<Sheet>(null);
  const [shopCat, setShopCat] = useState<string>(() => FIRST_CAT[readRoom(location.search)]);
  const [roomOnly, setRoomOnly] = useState(true);
  const [tipOff, setTipOff] = useState<Record<string, boolean>>({});
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [build, setBuild] = useState<Build | null>(null);
  const [spot, setSpot] = useState<Spot>({ cx: 0, cz: 0, rot: 0, wall: null });
  const [camCmd, setCamCmd] = useState<LockerSceneProps['camCmd']>(undefined);
  const camId = useRef(0);
  const [timeOfDay] = useState<'day' | 'night'>(() => (nightNow() ? 'night' : 'day'));
  const [crestImg, crestNode] = useCrestImage(state?.club);
  const reportedLoaded = useRef(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const space = `house:${room}`;

  const load = useCallback(async () => {
    try {
      const s = await houseApi.get();
      setState(s);
      setError(null);
      if (s.migrated > 0) setNotice(`Мебель старого дома перенесена в гостиную: ${s.migrated}`);
    } catch (e) { setError(errText(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!state || reportedLoaded.current) return;
    reportedLoaded.current = true;
    emitStoryProgress('house_visited');
  }, [state]);
  useEffect(() => { try { sessionStorage.setItem('asa.house.room', room); } catch { /* storage may be off */ } }, [room]);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 2800); return () => window.clearTimeout(t); }, [notice]);
  useEffect(() => { if (!error || !state) return; const t = window.setTimeout(() => setError(null), 4200); return () => window.clearTimeout(t); }, [error, state]);

  const ctx: KitContext | null = useMemo(() => (state ? { hex: state.palette, club: state.club, name: state.player.name, crest: crestImg } : null), [state, crestImg]);
  const here = state?.rooms.find(r => r.id === room);
  const headerReady = !!(state && ctx && here);
  useLayoutEffect(() => {
    const page = pageRef.current, header = headerRef.current, banner = bannerRef.current;
    if (!headerReady || !page || !header) return;
    // Room names, balances and fonts can change the header height on narrow screens.
    // Keep the scene controls below its actual bounds without a React render loop.
    const measure = () => {
      page.style.setProperty('--lkb-house-header-h', `${Math.ceil(header.getBoundingClientRect().height)}px`);
      page.style.setProperty('--lkb-house-banner-h', `${Math.ceil(banner?.getBoundingClientRect().height ?? 0)}px`);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(header);
    if (banner) observer?.observe(banner);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [headerReady, !!build]);
  const dims = useMemo(() => (here ? { w: here.w, d: here.d } : { w: 8, d: 6 }), [here]);
  const sizes = state?.sizes ?? {};
  const itemOf = useCallback((id: string) => state?.catalog.find(i => i.id === id), [state]);
  const inRoom = useMemo(() => (state ? placedIn(state.placed, space) : []), [state, space]);
  const others = useMemo(() => inRoom.filter(p => !(build?.mode === 'move' && p.id === build.id)), [inRoom, build]);
  const openings = useMemo(() => houseOpenings(dims), [dims]);
  const problem = build && state ? spotProblem(sizes, build.item_id, spot, dims, others, openings) : null;
  const ghost: LockerGhost | null = build && state && sizes[build.item_id] ? {
    item_id: build.item_id, place: sizes[build.item_id].place, cx: spot.cx, cz: spot.cz, rot: spot.rot, wall: spot.wall,
    color: build.color, level: build.mode === 'move' ? build.level : 1, ok: !problem,
  } : null;

  const run = async (work: () => Promise<unknown>, done?: string) => {
    if (busy) return false;
    setBusy(true); setError(null);
    try {
      await work();
      haptic('success');
      if (done) setNotice(done);
      await load();
      return true;
    } catch (e) {
      haptic('heavy');
      setError(errText(e));
      return false;
    } finally { setBusy(false); }
  };
  const cam = (c: Omit<NonNullable<LockerSceneProps['camCmd']>, 'id'>) => { haptic('tick'); camId.current += 1; setCamCmd({ id: camId.current, ...c }); };
  const exit = () => { haptic('tick'); if (location.key !== 'default') navigate(-1); else navigate('/cardgame?tab=base'); };

  if (!state || !ctx || !here) {
    return (
      <div className="lkb-page lkb-house lk7-dark">
        <header className="lkb-top"><div className="lkb-title"><h1>Дом</h1></div>
          <button type="button" className="lkb-icon-btn" onClick={exit} aria-label="Назад: выйти из дома"><LogOut size={20} aria-hidden="true" /></button></header>
        {error ? <div className="lkb-toast err" role="alert">{error} <button type="button" className="lkb-btn ghost" onClick={load}>Повторить</button></div>
          : <div className="lkb-scene-fallback" aria-busy="true">Открываем дом…</div>}
      </div>
    );
  }

  const storedCount = state.placed.filter(p => p.cx == null).length;
  const selected = selectedId != null ? inRoom.find(p => p.id === selectedId && p.cx != null) : undefined;
  const selectedItem = selected ? itemOf(selected.item_id) : undefined;
  const buildItem = build ? itemOf(build.item_id) : undefined;

  // ---- rooms
  const goRoom = (r: HouseRoomId) => {
    if (r === room) return;
    haptic('tick');
    setBuild(null); setSelectedId(null);
    setSheet(s => (s === 'room' || s === 'store' ? s : null));
    setRoom(r);
    setShopCat(FIRST_CAT[r]);
  };

  // ---- the build flow (the same as the locker room's, in this room's space)
  const startBuy = (item: LockerItem) => {
    haptic('tick');
    setSheet(null); setSelectedId(null);
    setBuild({ mode: 'buy', item_id: item.id, color: '' });
    setSpot(firstFreeSpot(sizes, item.id, dims, inRoom, openings));
  };
  const startMove = (row: LockerPlaced, turned = false) => {
    haptic('tick');
    setSheet(null); setSelectedId(null);
    setBuild({ mode: 'move', id: row.id, item_id: row.item_id, color: row.color, level: row.level, fromStore: row.cx == null });
    const rest = inRoom.filter(p => p.id !== row.id);
    const at: Spot = row.cx == null || (row.space ?? '') !== space ? firstFreeSpot(sizes, row.item_id, dims, rest, openings) : { cx: row.cx, cz: row.cz ?? 0, rot: row.rot, wall: row.wall };
    setSpot(turned ? turnSpot(sizes, row.item_id, at, dims) : at);
  };
  const onCell = (cx: number, cz: number, wall: Spot['wall']) => { if (build) setSpot(s => spotFromCell(sizes, build.item_id, s, { cx, cz, wall }, dims)); };
  const onItem = (id: number) => { if (build) return; haptic('tick'); setSheet(null); setSelectedId(cur => (cur === id ? null : id)); };
  const confirmBuild = async () => {
    if (!build || problem) return;
    const name = buildItem?.name ?? '';
    const ok = build.mode === 'buy'
      ? await run(() => lockerApi.placeBuy(build.item_id, spot, build.color, space), `«${name}» — ${here.name.toLowerCase()}`)
      : await run(() => lockerApi.move(build.id, spot, space), build.fromStore ? `«${name}» — ${here.name.toLowerCase()}` : 'Переставлено');
    if (ok) {
      setBuild(null);
      emitStoryProgress('house_placed', { room });
    }
  };
  const turnSelected = async () => {
    if (!selected) return;
    const next = turnSpot(sizes, selected.item_id, { cx: selected.cx!, cz: selected.cz ?? 0, rot: selected.rot, wall: selected.wall }, dims);
    if (spotProblem(sizes, selected.item_id, next, dims, inRoom.filter(p => p.id !== selected.id), openings)) {
      startMove(selected, true);
      setNotice('Так не помещается — сдвиньте и поставьте');
      return;
    }
    await run(() => lockerApi.move(selected.id, next, space));
  };
  const openSheet = (s: Sheet) => { haptic('tick'); setSelectedId(null); setSheet(cur => (cur === s ? null : s)); };
  const priceOfBuild = build?.mode === 'buy' && buildItem ? buildItem : null;
  const payOk = priceOfBuild ? canPay(state, priceOfBuild) : true;
  const empty = inRoom.every(p => p.cx == null);
  const showTip = !build && !selected && !sheet && !tipOff[room];
  const wallWord = (w: Spot['wall']) => (w === 'back' ? 'дальней' : w === 'left' ? 'левой' : w === 'front' ? 'ближней' : 'правой');

  return (
    <div ref={pageRef} className={`lkb-page lkb-house lk7-dark${build ? ' building' : ''}`} style={{ ['--c1' as string]: state.club.color1_hex, ['--c2' as string]: state.club.color2_hex }}>
      <StoryMissionBar />
      {crestNode}
      <div className="lkb-scene">
        <SceneGuard label="3D-дом недоступен на этом устройстве">
          <Suspense fallback={<div className="lkb-scene-fallback">Загружаем 3D…</div>}>
            <LockerScene
              room={{ kind: `house_${room}`, w: here.w, d: here.d, wallColor: here.wall_color, floorItem: here.floor_item }}
              placed={others}
              sizes={state.sizes}
              kit={state.kit} ctx={ctx} playerName={state.player.name} playerNumber={state.player.number}
              build={{ ghost, selectedId: selected?.id ?? null }}
              onCell={onCell} onItem={onItem} camCmd={camCmd} timeOfDay={timeOfDay}
            />
          </Suspense>
        </SceneGuard>
      </div>

      <header ref={headerRef} className="lkb-house-top">
        <div className="lkb-house-card">
          <button type="button" className="lkb-icon-btn" onClick={exit} aria-label="Выйти из дома"><LogOut size={20} aria-hidden="true" /></button>
          <div className="lkb-title">
            <h1>Дом · {here.name}</h1>
            <small><span className="lkb-num">{here.w}×{here.d}</span> · уют <b className="lkb-num">{here.comfort}</b> · <span className="lkb-num">{fmt(state.coins)} ₳</span>
              {' · '}<Link to="/crystals" className="lkb-house-crystals" aria-label={`Кристаллы: ${state.crystals}. Пополнить`}><Gem size={11} aria-hidden="true" />{state.crystals}</Link></small>
          </div>
          <svg className="lkb-plan" viewBox="0 0 66 46" role="img" aria-label={`План дома: сейчас ${here.name}`}>
            {state.rooms.map(r => {
              const [px, pz] = PLAN[r.id];
              return <rect key={r.id} x={px * 22 + 1} y={pz * 23 + 1} width={20} height={21} rx={4} className={r.id === room ? 'on' : r.comfort > 0 ? 'lived' : ''} />;
            })}
          </svg>
        </div>
        <nav className="lkb-room-tabs" aria-label="Комнаты дома">
          {state.rooms.map(r => (
            <button key={r.id} type="button" aria-current={r.id === room ? 'page' : undefined} onClick={() => goRoom(r.id)}>{r.name}</button>
          ))}
        </nav>
      </header>

      <button type="button" className={`lkb-comfort-chip lkb-house-chip${state.club_comfort_bonus ? ' on' : ''}`} onClick={() => openSheet('room')}
        aria-label={`Уют дома ${state.comfort_total}${state.club_comfort_bonus ? `: +${state.club_comfort_bonus} к комфорту клуба` : ''}. Открыть комнату`}>
        <span>Уют дома <b className="lkb-num">{state.comfort_total}</b></span>
        <i>{state.club_comfort_bonus ? `+${state.club_comfort_bonus} клубу` : state.club_comfort_next != null ? `до ${state.club_comfort_next}` : ''}</i>
      </button>

      <div className="lkb-cam lkb-house-cam" role="group" aria-label="Камера">
        <button type="button" onClick={() => cam({ zoom: 1 })} aria-label="Приблизить"><Plus size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => cam({ zoom: -1 })} aria-label="Отдалить"><Minus size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => cam({ rotate: 1 })} aria-label="Повернуть вид"><RotateCcw size={19} aria-hidden="true" /></button>
        <button type="button" onClick={() => cam({ reset: true })} aria-label="Вся комната"><Scan size={18} aria-hidden="true" /></button>
      </div>

      {(error || notice) && (
        <div className={`lkb-toast ${error ? 'err' : 'ok'}`} role={error ? 'alert' : 'status'}>
          <span>{error ?? notice}</span>
          {error && <button type="button" className="lkb-toast-x" onClick={() => setError(null)} aria-label="Скрыть"><X size={16} aria-hidden="true" /></button>}
        </div>
      )}

      {build && buildItem && (
        <>
          <div ref={bannerRef} className={`lkb-banner${problem ? ' no' : ''}`} role="status" aria-live="polite">
            <strong>{build.mode === 'buy' ? 'Ставим' : build.fromStore ? 'Со склада' : 'Переносим'}: {buildItem.name}</strong>
            <small>{problem ? (problem.startsWith('Здесь') ? `${problem}: повесьте рядом или на другую стену` : `${problem}: выберите свободное место`) : buildItem.place === 'wall'
              ? `На ${wallWord(spot.wall)} стене. Касание стены — сдвинуть, «Повернуть» — на следующую стену`
              : buildItem.flat ? 'Ковёр ляжет под мебель. Касание пола — сдвинуть' : 'Можно поставить. Касание пола — сдвинуть'}</small>
          </div>
          <div className="lkb-buildbar" role="group" aria-label={`${buildItem.name}: установка`}>
            <button type="button" className="lkb-btn ghost" onClick={() => { haptic('tick'); setBuild(null); }}>Отмена</button>
            <button type="button" className="lkb-btn ghost" onClick={() => { haptic('tick'); setSpot(s => turnSpot(sizes, build.item_id, s, dims)); }}>
              <RotateCw size={17} aria-hidden="true" />Повернуть</button>
            <button type="button" className={`lkb-btn ${priceOfBuild?.crystals ? 'crystal' : 'primary'} grow`} disabled={!!problem || busy || !payOk}
              onClick={confirmBuild} aria-label={priceOfBuild ? `Поставить за ${priceText(priceOfBuild)}${payOk ? '' : ': не хватает'}` : 'Поставить здесь'}>
              {priceOfBuild ? <>Поставить · {priceOfBuild.crystals ? <><Gem size={13} aria-hidden="true" />{priceOfBuild.crystals}</> : `${fmt(priceOfBuild.price)} ₳`}</> : 'Поставить'}
            </button>
          </div>
        </>
      )}

      {!build && selected && selectedItem && (
        <div className="lkb-dock">
          <ItemCard state={state} space={space} row={selected} item={selectedItem} busy={busy} refund={refundOf(selectedItem, selected.level)}
            onClose={() => setSelectedId(null)}
            onMove={() => startMove(selected)}
            onTurn={turnSelected}
            onStore={async () => { if (await run(() => lockerApi.store(selected.id), 'Убрано на склад')) setSelectedId(null); }}
            onSell={async () => { const r = refundOf(selectedItem, selected.level); if (await run(() => lockerApi.sell(selected.id), `Продано за ${fmt(r)} ₳`)) setSelectedId(null); }}
            onUpgrade={() => run(() => lockerApi.upgrade(selected.id), `Уровень ${selected.level + 1}`)}
            onColor={key => run(() => lockerApi.color(selected.id, key))} />
        </div>
      )}

      {!build && !selected && sheet === 'shop' && (
        <ShopSheet state={state} space={space} category={shopCat} onCategory={c => { haptic('tick'); setShopCat(c); }} busy={busy}
          roomOnly={roomOnly} onRoomOnly={on => { haptic('tick'); setRoomOnly(on); }}
          onPick={startBuy} onClose={() => setSheet(null)}
          onFloor={f => run(() => houseApi.floor(room, f.id), f.owned ? 'Пол постелен' : `«${f.name}» куплен и постелен`)} />
      )}
      {!build && !selected && sheet === 'store' && (
        <StorageSheet state={state} space={space} busy={busy} refundOf={r => refundOf(itemOf(r.item_id), r.level)} onClose={() => setSheet(null)}
          onShop={() => setSheet('shop')} onPlace={r => startMove(r)}
          onSell={r => run(() => lockerApi.sell(r.id), `Продано за ${fmt(refundOf(itemOf(r.item_id), r.level))} ₳`)} />
      )}
      {!build && !selected && sheet === 'room' && (
        <RoomSheet state={state} space={space} busy={busy} onClose={() => setSheet(null)} onRoom={goRoom}
          onWall={c => run(() => houseApi.wall(room, c))}
          onFloor={f => run(() => houseApi.floor(room, f ? f.id : ''), f && !f.owned ? `«${f.name}» куплен и постелен` : 'Пол сменён')} />
      )}

      {showTip && (
        <aside className="lkb-tip" aria-label="Подсказка">
          <div>
            <b>{here.name}: {empty ? 'пока пусто' : here.hint}</b>
            <span>{empty ? `Откройте «Магазин»: сначала показано то, что подходит — ${here.hint}.` : 'Мебель ставится, красится и улучшается как в раздевалке. Дверь ведёт в соседнюю комнату.'}</span>
          </div>
          <button type="button" className="lkb-icon-btn" onClick={() => setTipOff(t => ({ ...t, [room]: true }))} aria-label="Скрыть подсказку"><X size={18} aria-hidden="true" /></button>
        </aside>
      )}

      {!build && !selected && (
        <nav className="lkb-bar" aria-label="Дом">
          <button type="button" aria-pressed={sheet === 'shop'} onClick={() => openSheet('shop')}><ShoppingBag size={20} aria-hidden="true" /><span>Магазин</span></button>
          <button type="button" aria-pressed={sheet === 'store'} onClick={() => openSheet('store')}>
            <Package size={20} aria-hidden="true" /><span>Склад · <b className="lkb-num">{storedCount}</b></span></button>
          <button type="button" aria-pressed={sheet === 'room'} onClick={() => openSheet('room')}><Home size={20} aria-hidden="true" /><span>Комната</span></button>
          <button type="button" onClick={exit}><LogOut size={20} aria-hidden="true" /><span>Выйти</span></button>
        </nav>
      )}
    </div>
  );
}
