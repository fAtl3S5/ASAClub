// «Раздевалка»: the club's locker room as a 3D builder over the whole screen, like the club town. Bottom bar Магазин /
// Склад / Комната / Форма. Building: pick a thing in the shop (or the storage), its ghost appears in the room, a tap or a
// drag on the floor or a wall moves it, «Повернуть» turns it, «Поставить» buys or puts it there. A tap on a thing opens its
// card (colours, level, upgrade, move, turn, storage, sell). The room sheet: size, style, walls, floor and the comfort that
// gives the team energy per hour. Форма is the kit designer, as before.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGameViewport } from '../lib/gameViewport';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Expand, Gem, Home, Minus, Package, Plus, RotateCcw, RotateCw, Scan, Shirt, ShoppingBag, X, Zap } from 'lucide-react';
import { ApiError, lockerApi, type LockerItem, type LockerKitOption, type LockerRoomKind, type LockerState } from '../api/client';
import { haptic } from '../components/HockeyMotion';
import KitDesigner, { clubColours, kitWithOption, missingOptions, type ColorField } from '../components/locker/KitDesigner';
import ItemSheet, { type SheetAction, type SheetStatus } from '../components/locker/ItemSheet';
import { paintThumb, PIECE_LABEL, type KitContext, type KitDesign, type KitPiece } from '../components/locker/kitTemplates';
import type { LockerGhost, LockerPlaced, LockerSceneProps } from '../components/locker/lockerTypes';
import { firstFreeSpot, spotFromCell, spotProblem, turnSpot, type Spot } from '../components/locker/lockerRules';
import { canPay, fmt, priceText, refundOf, SceneGuard, useCrestImage } from '../components/locker/builderUi';
import ShopSheet from '../components/locker/ShopSheet';
import StorageSheet from '../components/locker/StorageSheet';
import RoomSheet, { type RoomTopic } from '../components/locker/RoomSheet';
import ItemCard from '../components/locker/ItemCard';
import { StoryMissionBar } from '../components/StoryMissionBar';
import { emitStoryProgress } from '../story/events';
import '../hockey-fonts.css';
import '../locker.css';
import '../hm7-base.css';
import '../hm-story.css';
import '../hm5-locker.css';
import '../illustrated-kit.css';

// The scene takes the builder props of lockerTypes.ts.
const LockerScene = lazy(() => import('../components/locker/LockerScene'));
const Scene = LockerScene;
const KitPreviewScene = lazy(() => import('../components/locker/KitPreviewScene'));

type Sheet = 'shop' | 'store' | 'room' | null;
/** what the ghost is: a thing to buy (nothing charged until «Поставить») or a thing that already exists (moved, or out of storage) */
type Build = { mode: 'buy'; item_id: string; color: string } | { mode: 'move'; id: number; item_id: string; color: string; level: number; fromStore: boolean };
type OptionTarget = { kind: 'option'; id: string };
const KIND_LABEL: Record<LockerKitOption['kind'], string> = { template: 'Шаблон', finish: 'Покрытие', color: 'Цвет' };
const FINISH_SWATCH: Record<string, string> = {
  matte: '#5b6168', chrome: 'linear-gradient(135deg, #f4f7fa, #8d99a6 50%, #e8edf2)', gold_trim: 'linear-gradient(135deg, #d4af37, #fff1b8 50%, #8a6d1c)',
};
const errText = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Не получилось. Попробуйте ещё раз.');
const optPrice = (o: LockerKitOption) => (o.crystals > 0 ? `${o.crystals} крист.` : `${fmt(o.price)} ₳`);
/** The wall a wall thing is on, for the build banner (the scene shows all four walls, the near ones cut away). */
const WALL_LABEL: Record<'back' | 'left' | 'front' | 'right', string> = { back: 'На задней стене', left: 'На левой стене', front: 'На передней стене', right: 'На правой стене' };
const nightNow = () => { const h = new Date().getHours(); return h >= 21 || h < 6; };

/** The picture of a kit option in its detail sheet: the template drawn on the kit, or the colour, or the finish. */
function OptionArt({ o, design, ctx }: { o: LockerKitOption; design: KitDesign; ctx: KitContext }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (o.kind === 'template' && o.piece && ref.current) paintThumb(ref.current, o.piece as KitPiece, design, ctx); }, [o, design, ctx]);
  if (o.kind === 'template') return <canvas ref={ref} width={224} height={224} className="lk-detail-thumb" aria-hidden="true" />;
  const bg = o.kind === 'color' ? ctx.hex[o.ref] ?? '#888' : FINISH_SWATCH[o.ref] ?? '#5b6168';
  return <div style={{ background: bg }} aria-hidden="true" />;
}

export default function LockerRoom() {
  const [state, setState] = useState<LockerState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setBusy] = useState(false);
  const [refreshNeeded, setRefreshNeeded] = useState(false);
  const busyRef = useRef(false);
  const refreshRef = useRef(false);
  const busy = saving || refreshNeeded;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [shopCat, setShopCat] = useState<string>(() => { try { return sessionStorage.getItem('asa.locker.shop') || 'lockers'; } catch { return 'lockers'; } });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [build, setBuild] = useState<Build | null>(null);
  const [spot, setSpot] = useState<Spot>({ cx: 0, cz: 0, rot: 0, wall: null });
  const [camCmd, setCamCmd] = useState<LockerSceneProps['camCmd']>(undefined);
  const camId = useRef(0);
  const [timeOfDay] = useState<'day' | 'night'>(() => (nightNow() ? 'night' : 'day'));
  // «Назад» goes where the player came from (the base, the arena, the house): one step back in the app's history, or
  // the manager's base when the page was opened by a direct link.
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = useCallback(() => {
    if (location.key !== 'default') navigate(-1); else navigate('/cardgame?tab=base', { replace: true });
  }, [location.key, navigate]);
  // Форма: the kit designer, with its own try-on of an option and its detail window. `/locker?open=kit` (the base's «Форма
  // команды» card and any other «Изменить форму») opens it straight away, over the room that is still loading behind it.
  const [search] = useSearchParams();
  const kitDirect = search.get('open') === 'kit';
  const [kitOpen, setKitOpen] = useState(kitDirect);
  // opened for the kit alone, the room behind it is not drawn until the player goes on into it (one 3D scene at a time on a phone)
  const [roomShown, setRoomShown] = useState(!kitDirect);
  const [roomTopic, setRoomTopic] = useState<RoomTopic>('size');
  const [draft, setDraft] = useState<KitDesign | null>(null);
  const [showBack, setShowBack] = useState(false);
  const [optPreview, setOptPreview] = useState<OptionTarget | null>(null);
  const [optDetail, setOptDetail] = useState<OptionTarget | null>(null);
  const [editingKit, setEditingKit] = useState(false);
  const [kitPiece, setKitPiece] = useState<KitPiece>('jersey');
  const [colorField, setColorField] = useState<ColorField>('primary');
  const [hintOff, setHintOff] = useState(() => { try { return localStorage.getItem('asa.locker.hint-seen') === '1'; } catch { return false; } });
  const [crestImg, crestNode] = useCrestImage(state?.club);
  const viewport = useGameViewport();
  const viewportStyle = { ...viewport, bottom: 'auto' as const, right: 'auto' as const, ['--game-viewport-height' as string]: `${viewport.height}px` };
  const handleBack = useRef<() => void>(() => {});
  handleBack.current = () => {
    // The portal owns Back while an item/purchase window is open.
    if (document.querySelector('.lk-dialog-layer')) return;
    if (build) setBuild(null);
    else if (selectedId != null) setSelectedId(null);
    else if (sheet) setSheet(null);
    else if (kitOpen && !kitDirect) { setKitOpen(false); setRoomShown(true); setEditingKit(false); setOptPreview(null); setOptDetail(null); }
    else goBack();
  };
  useEffect(() => {
    const back = () => handleBack.current();
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('.lk-dialog-layer')) { event.preventDefault(); back(); } };
    const native = (window as Window & { Telegram?: { WebApp?: { BackButton?: {
      isVisible?: boolean; show(): void; hide(): void; onClick(fn: () => void): void; offClick(fn: () => void): void;
    } } } }).Telegram?.WebApp?.BackButton;
    const wasVisible = native?.isVisible;
    native?.onClick(back); native?.show(); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); native?.offClick(back); if (!wasVisible) native?.hide(); };
  }, []);


  const load = useCallback(async () => {
    try {
      const s = await lockerApi.get();
      setState(s);
      if (s.starter_given) setNotice('Клуб подарил шесть шкафов, две лавки и ковёр — раздевалка открыта');
      else if (s.room7_given) setNotice('Раздевалка стала больше: клуб добавил шкафы, лавку и ковёр. Всё ваше стоит на месте');
      setDraft(d => d ?? s.kit);
      setError(null);
      refreshRef.current = false; setRefreshNeeded(false);
      return true;
    } catch (e) { setError(errText(e)); return false; }
  }, []);
  useEffect(() => { load(); }, [load]);
  const reportedLocker = useRef(false);
  useEffect(() => {
    if (!state || reportedLocker.current) return;
    reportedLocker.current = true;
    emitStoryProgress('locker_visited');
  }, [state]);
  useEffect(() => { try { sessionStorage.setItem('asa.locker.shop', shopCat); } catch { /* storage may be off */ } }, [shopCat]);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), notice.length > 40 ? 4200 : 2600); return () => window.clearTimeout(t); }, [notice]);
  useEffect(() => { if (!error || !state || refreshNeeded) return; const t = window.setTimeout(() => setError(null), 4200); return () => window.clearTimeout(t); }, [error, state, refreshNeeded]);

  const ctx: KitContext | null = useMemo(() => {
    if (!state) return null;
    const hex: Record<string, string> = {};
    for (const c of state.kit_rules.palette) hex[c.id] = c.hex;
    return { hex, club: state.club, name: state.player.name, crest: crestImg };
  }, [state, crestImg]);

  const room = useMemo(() => (state ? { w: state.room.w, d: state.room.d } : { w: 8, d: 6 }), [state]);
  const sizes = state?.sizes ?? {};
  const itemOf = useCallback((id: string) => state?.catalog.find(i => i.id === id), [state]);
  const others = useMemo(() => (state ? state.placed.filter(p => !(build?.mode === 'move' && p.id === build.id)) : []), [state, build]);
  const problem = build && state ? spotProblem(sizes, build.item_id, spot, room, others) : null;
  const ghost: LockerGhost | null = build && state && sizes[build.item_id] ? {
    item_id: build.item_id, place: sizes[build.item_id].place, cx: spot.cx, cz: spot.cz, rot: spot.rot, wall: spot.wall,
    color: build.color, level: build.mode === 'move' ? build.level : 1, ok: !problem,
  } : null;

  const run = async (work: () => Promise<unknown>, done?: string) => {
    // React state alone does not guard two taps in the same event turn.
    if (busyRef.current || refreshRef.current) return false;
    busyRef.current = true;
    setBusy(true); setError(null);
    try {
      await work();
      haptic('success');
      if (done) setNotice(done);
      if (!await load()) {
        // The write already succeeded. Do not offer it again against stale balances/placement.
        refreshRef.current = true; setRefreshNeeded(true);
        setError('Изменение сохранено. Обновите комнату, чтобы продолжить.');
        if (!kitOpen) { setSheet(null); setSelectedId(null); }
      }
      return true;
    } catch (e) {
      haptic('heavy');
      setError(errText(e));
      if (!kitOpen) { setSheet(null); setSelectedId(null); }
      return false;
    } finally { busyRef.current = false; setBusy(false); }
  };

  const cam = (c: Omit<NonNullable<LockerSceneProps['camCmd']>, 'id'>) => { haptic('tick'); camId.current += 1; setCamCmd({ id: camId.current, ...c }); };

  if (!state || !ctx || !draft) {
    return createPortal(
      <div className="lkb-page lk7-dark lkb-pro" style={viewportStyle}>
        <header className="lkb-top"><button type="button" className="lkb-icon-btn" onClick={goBack} aria-label="Назад"><ArrowLeft size={20} /></button>
          <div className="lkb-title"><h1>{kitDirect ? 'Форма команды' : 'Раздевалка'}</h1></div></header>
        {error ? <div className="lkb-toast err" role="alert">{error} <button type="button" className="lkb-btn ghost" onClick={load}>Повторить</button></div>
          : <div className="lkb-scene-fallback" aria-busy="true">{kitDirect ? 'Открываем редактор формы…' : 'Открываем раздевалку…'}</div>}
      </div>, document.body,
    );
  }

  const roomName = state.room.catalog.find(r => r.id === state.room.kind)?.name ?? '';
  const stored = state.placed.filter(p => p.cx == null);
  const selected = selectedId != null ? state.placed.find(p => p.id === selectedId && p.cx != null) : undefined;
  const selectedItem = selected ? itemOf(selected.item_id) : undefined;
  const buildItem = build ? itemOf(build.item_id) : undefined;

  // ---- the build flow
  const startBuy = (item: LockerItem) => {
    if (busyRef.current || refreshRef.current) return;
    haptic('tick');
    setSheet(null); setSelectedId(null);
    setBuild({ mode: 'buy', item_id: item.id, color: '' });
    setSpot(firstFreeSpot(sizes, item.id, room, state.placed));
  };
  const startMove = (row: LockerPlaced, turned = false) => {
    if (busyRef.current || refreshRef.current) return;
    haptic('tick');
    setSheet(null); setSelectedId(null);
    setBuild({ mode: 'move', id: row.id, item_id: row.item_id, color: row.color, level: row.level, fromStore: row.cx == null });
    const rest = state.placed.filter(p => p.id !== row.id);
    const at: Spot = row.cx == null ? firstFreeSpot(sizes, row.item_id, room, rest) : { cx: row.cx, cz: row.cz ?? 0, rot: row.rot, wall: row.wall };
    setSpot(turned ? turnSpot(sizes, row.item_id, at, room) : at);
  };
  const cancelBuild = () => { haptic('tick'); setBuild(null); };
  const onCell = (cx: number, cz: number, wall: Spot['wall']) => {
    if (!build || busyRef.current || refreshRef.current) return;
    setSpot(s => spotFromCell(sizes, build.item_id, s, { cx, cz, wall }, room));
  };
  const onItem = (id: number) => {
    if (build || busyRef.current || refreshRef.current) return;
    haptic('tick');
    setSheet(null);
    setSelectedId(cur => (cur === id ? null : id));
  };
  const confirmBuild = async () => {
    if (!build || problem) return;
    const name = buildItem?.name ?? '';
    const ok = build.mode === 'buy'
      ? await run(() => lockerApi.placeBuy(build.item_id, spot, build.color), `«${name}» в раздевалке`)
      : await run(() => lockerApi.move(build.id, spot), build.fromStore ? `«${name}» в раздевалке` : 'Переставлено');
    if (ok) {
      setBuild(null);
      emitStoryProgress('locker_placed');
    }
  };
  const turnSelected = async () => {
    if (!selected) return;
    const next = turnSpot(sizes, selected.item_id, { cx: selected.cx!, cz: selected.cz ?? 0, rot: selected.rot, wall: selected.wall }, room);
    if (spotProblem(sizes, selected.item_id, next, room, state.placed.filter(p => p.id !== selected.id))) {
      // turned it does not fit where it stands: let the player find a spot for it
      startMove(selected, true);
      setNotice('Так не помещается — сдвиньте и поставьте');
      return;
    }
    await run(() => lockerApi.move(selected.id, next));
  };

  // ---- Форма: the kit designer, as before the builder
  const ownedOptions = new Set(state.kit_options.filter(o => o.owned).map(o => o.id));
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.kit);
  const previewOpt = optPreview ? state.kit_options.find(o => o.id === optPreview.id) : undefined;
  const previewKit = previewOpt ? kitWithOption(draft, previewOpt, kitPiece, colorField) : draft;
  const optSheet = (() => {
    if (!optDetail) return null;
    const o = state.kit_options.find(x => x.id === optDetail.id);
    if (!o) return null;
    const actions: SheetAction[] = o.owned ? [] : [
      { label: 'Примерить', tone: 'ghost', disabled: busy, onClick: () => { haptic('tick'); setOptDetail(null); setEditingKit(false); setOptPreview({ kind: 'option', id: o.id }); } },
      { label: `Купить за ${optPrice(o)}`, tone: o.crystals ? 'crystal' : 'primary', disabled: busy || !canPay(state, o),
        onClick: () => { setOptDetail(null); run(() => lockerApi.buyOption(o.id), 'Опция куплена'); } },
    ];
    const shortfall = o.crystals > 0 ? o.crystals - state.crystals : o.price - state.coins;
    const status: SheetStatus = o.owned ? { tone: 'ok', text: 'Куплено: выбирайте в форме' }
      : !canPay(state, o) ? { tone: 'warn', text: `Не хватает ${fmt(shortfall)} ${o.crystals > 0 ? 'кристаллов' : 'монет'}. Примерить можно бесплатно.` }
      : { tone: 'muted', text: 'Покупка навсегда. Сначала можно бесплатно примерить на игроке.' };
    const rows: [string, string][] = [['Раздел', KIND_LABEL[o.kind]]];
    if (o.piece) rows.push(['Деталь', PIECE_LABEL[o.piece as KitPiece] ?? o.piece]);
    rows.push(['Цена', o.owned ? 'куплено' : optPrice(o)]);
    if (!o.owned) rows.push(['Ваш баланс', o.crystals > 0 ? `${state.crystals} крист.` : `${fmt(state.coins)} ₳`]);
    return { title: o.name, status, actions, rows, art: <OptionArt o={o} design={kitWithOption(draft, o, kitPiece, colorField)} ctx={ctx} /> };
  })();

  const openSheet = (s: Sheet) => { haptic('tick'); setSelectedId(null); setRoomTopic('size'); setSheet(cur => (cur === s ? null : s)); };
  const openInterior = (topic: RoomTopic) => { haptic('tick'); setSelectedId(null); setRoomTopic(topic); setSheet('room'); };
  // round 7, the two things the owner asked to have at hand: one more stall, and a bigger hall
  const stall = state.catalog.find(i => i.id === 'lockers_steel');
  const stallCount = state.placed.filter(p => p.cx != null && p.item_id.startsWith('lockers_')).length;
  const nextSize = state.room.sizes.find(z => z.level === state.room.size_level + 1);
  const closeKit = () => { setEditingKit(false); setKitOpen(false); setRoomShown(true); setOptPreview(null); setOptDetail(null); };
  const priceOfBuild = build?.mode === 'buy' && buildItem ? buildItem : null;
  const payOk = priceOfBuild ? canPay(state, priceOfBuild) : true;
  const nudge = (dx: number, dz: number) => {
    if (!build || busy) return;
    const size = sizes[build.item_id];
    if (!size) return;
    setSpot(s => {
      const wallX = s.wall === 'back' || s.wall === 'front';
      const fw = size.place === 'wall' ? size.w : s.rot % 2 ? size.d : size.w;
      const fd = s.rot % 2 ? size.w : size.d;
      if (s.wall) return { ...s, cx: wallX ? Math.max(0, Math.min(room.w - fw, s.cx + dx + dz)) : 0,
        cz: wallX ? 0 : Math.max(0, Math.min(room.d - fw, s.cz + dx + dz)) };
      return { ...s, cx: Math.max(0, Math.min(room.w - fw, s.cx + dx)), cz: Math.max(0, Math.min(room.d - fd, s.cz + dz)) };
    });
  };
  const dismissHint = () => { setHintOff(true); try { localStorage.setItem('asa.locker.hint-seen', '1'); } catch { /* optional preference */ } };

  return createPortal(
    <>
    <div className={`lkb-page lk7-dark lkb-pro${viewport.height < 500 ? ' lkb-short' : ''}${build ? ' building' : ''}${kitOpen ? ' kit-covered' : ''}`} aria-hidden={kitOpen || !!sheet || !!selected} style={{ ...viewportStyle, ['--c1' as string]: state.club.color1_hex, ['--c2' as string]: state.club.color2_hex }}>
      <StoryMissionBar />
      {crestNode}
      <div className="lkb-scene">
        {roomShown && <SceneGuard>
          <Suspense fallback={<div className="lkb-scene-fallback">Загружаем 3D…</div>}>
            <Scene
              room={{ kind: state.room.kind, w: state.room.w, d: state.room.d, wallColor: state.room.wall_color, floorItem: state.room.floor_item,
                wallFinish: state.room.wall_finish ?? '', ceiling: state.room.ceiling ?? '', light: state.room.light ?? '' }}
              placed={others}
              sizes={state.sizes}
              kit={state.kit} ctx={ctx} playerName={state.player.name} playerNumber={state.kit.number}
              build={{ ghost, selectedId: selected?.id ?? null }}
              onCell={onCell} onItem={onItem} camCmd={camCmd} timeOfDay={timeOfDay} active={!kitOpen && !sheet && !selected}
            />
          </Suspense>
        </SceneGuard>}
      </div>

      <header className="lkb-top">
        <button type="button" className="lkb-icon-btn" onClick={goBack} aria-label="Назад"><ArrowLeft size={20} aria-hidden="true" /></button>
        <div className="lkb-title">
          <h1>Раздевалка</h1>
          <small>{state.club.name} · {roomName}</small>
        </div>
        <dl className="lkb-wallet" aria-label="Баланс">
          <div><dt className="sr-only">Монеты</dt><dd className="lkb-num">{fmt(state.coins)} ₳</dd></div>
          <div className="crystal"><dt className="sr-only">Кристаллы</dt><dd><Link to="/crystals" aria-label={`Кристаллы: ${state.crystals}. Пополнить`}><Gem size={13} aria-hidden="true" /> {state.crystals}</Link></dd></div>
        </dl>
      </header>
      <button type="button" className={`lkb-comfort-chip${state.regen_bonus ? ' on' : ''}`} onClick={() => openInterior('comfort')}
        aria-label={`Уют раздевалки ${state.comfort}${state.regen_bonus ? `: +${state.regen_bonus} энергии в час` : ''}. Открыть комнату`}>
        <span>Комфорт <b className="lkb-num">{state.comfort}</b></span>
        <i><Zap size={12} aria-hidden="true" />{state.regen_bonus ? `+${state.regen_bonus}/ч` : state.comfort_next != null ? `до ${state.comfort_next}` : ''}</i>
      </button>

      {!build && !selected && !sheet && (
        <div className="lk7-quick" role="group" aria-label="Развитие раздевалки">
          {stall && (
            <button type="button" disabled={busy} onClick={() => startBuy(stall)} data-act="add-stall" aria-label={`Купить ещё шкафчик за ${fmt(stall.price)} ₳. Сейчас шкафов: ${stallCount}`}>
              <Plus size={16} aria-hidden="true" /><span>Добавить шкаф<small className="lkb-num">{fmt(stall.price)} ₳ · сейчас {stallCount}</small></span>
            </button>
          )}
          {nextSize && (
            <button type="button" onClick={() => openInterior('size')} data-act="grow"
              aria-label={`Расширить раздевалку до ${nextSize.w}×${nextSize.d}`}>
              <Expand size={15} aria-hidden="true" /><span>Расширить зал<small className="lkb-num">{state.room.w}×{state.room.d} → {nextSize.w}×{nextSize.d}</small></span>
            </button>
          )}
        </div>
      )}

      <div className="lkb-cam" role="group" aria-label="Камера">
        <button type="button" onClick={() => cam({ zoom: 1 })} aria-label="Приблизить"><Plus size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => cam({ zoom: -1 })} aria-label="Отдалить"><Minus size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => cam({ rotate: 1 })} aria-label="Повернуть вид"><RotateCcw size={19} aria-hidden="true" /></button>
        <button type="button" onClick={() => cam({ reset: true })} aria-label="Вся комната"><Scan size={18} aria-hidden="true" /></button>
      </div>

      {!build && !selected && !sheet && <div className="lkb-room-caption" aria-hidden="true"><span>ТЕРРИТОРИЯ КОМАНДЫ</span><strong>Здесь начинается победа</strong><small>Поверните комнату пальцем · нажмите на предмет</small></div>}

      {(error || notice) && (
        <div className={`lkb-toast ${error ? 'err' : 'ok'}`} role={error ? 'alert' : 'status'}>
          <span>{error ?? notice}</span>
          {refreshNeeded ? <button type="button" className="lkb-btn ghost" onClick={load}>Обновить</button>
            : error && <button type="button" className="lkb-toast-x" onClick={() => setError(null)} aria-label="Скрыть"><X size={16} aria-hidden="true" /></button>}
        </div>
      )}

      {build && buildItem && (
        <>
          <div className={`lkb-banner${problem ? ' no' : ''}`} role="status" aria-live="polite">
            <span className="lkb-build-step">ШАГ 2 ИЗ 2 · РАЗМЕЩЕНИЕ</span>
            <strong>{build.mode === 'buy' ? 'Ставим' : build.fromStore ? 'Со склада' : 'Переносим'}: {buildItem.name}</strong>
            <small>{problem ? `${problem}: выберите свободное место` : buildItem.place === 'wall'
              ? `${WALL_LABEL[spot.wall ?? 'back']}. Ведите по любой из четырёх стен, «Повернуть» — на следующую`
              : 'Свободное место. Перетащите предмет или используйте стрелки.'}</small>
            {priceOfBuild && <small className="lkb-build-payment">{payOk ? 'Оплата только после нажатия «Поставить»' : `Не хватает ${priceOfBuild.crystals ? `${priceOfBuild.crystals - state.crystals} крист.` : `${fmt(priceOfBuild.price - state.coins)} ₳`}`}</small>}
          </div>
          <div className="lkb-placement" role="group" aria-label="Точное размещение предмета">
            <span className="lkb-num">{spot.wall ? WALL_LABEL[spot.wall] : `Клетка ${spot.cx + 1} : ${spot.cz + 1}`}</span>
            <button type="button" disabled={busy} onClick={() => nudge(-1, 0)} aria-label="Сдвинуть влево"><ArrowLeft size={17} /></button>
            {!spot.wall && <button type="button" disabled={busy} onClick={() => nudge(0, -1)} aria-label="Сдвинуть назад"><ArrowUp size={17} /></button>}
            {!spot.wall && <button type="button" disabled={busy} onClick={() => nudge(0, 1)} aria-label="Сдвинуть вперёд"><ArrowDown size={17} /></button>}
            <button type="button" disabled={busy} onClick={() => nudge(1, 0)} aria-label="Сдвинуть вправо"><ArrowRight size={17} /></button>
          </div>
          <div className="lkb-buildbar" role="group" aria-label={`${buildItem.name}: установка`}>
            <button type="button" className="lkb-btn ghost" disabled={saving} onClick={cancelBuild}>Отмена</button>
            <button type="button" className="lkb-btn ghost" disabled={busy} onClick={() => { haptic('tick'); setSpot(s => turnSpot(sizes, build.item_id, s, room)); }}>
              <RotateCw size={17} aria-hidden="true" />Повернуть</button>
            <button type="button" className={`lkb-btn ${priceOfBuild?.crystals ? 'crystal' : 'primary'} grow`} disabled={!!problem || busy || !payOk}
              onClick={confirmBuild} aria-label={priceOfBuild ? `Поставить за ${priceText(priceOfBuild)}${payOk ? '' : ': не хватает'}` : 'Поставить здесь'}>
              {saving ? 'Сохраняем…' : priceOfBuild ? <>Поставить · {priceOfBuild.crystals ? <><Gem size={13} aria-hidden="true" />{priceOfBuild.crystals}</> : `${fmt(priceOfBuild.price)} ₳`}</> : <><Check size={16} aria-hidden="true" />Поставить</>}
            </button>
          </div>
        </>
      )}

      {!build && selected && selectedItem && (
        <div className="lkb-dock">
          <ItemCard state={state} row={selected} item={selectedItem} busy={busy} refund={selected.gift ? 0 : refundOf(selectedItem, selected.level)}
            onClose={() => setSelectedId(null)}
            onMove={() => startMove(selected)}
            onTurn={turnSelected}
            onStore={async () => { if (await run(() => lockerApi.store(selected.id), 'Убрано на склад')) setSelectedId(null); }}
            onSell={async () => { const r = selected.gift ? 0 : refundOf(selectedItem, selected.level); if (await run(() => lockerApi.sell(selected.id), selected.gift ? 'Подарок убран' : `Продано за ${fmt(r)} ₳`)) setSelectedId(null); }}
            onUpgrade={() => run(() => lockerApi.upgrade(selected.id), `Уровень ${selected.level + 1}`)}
            onColor={key => run(() => lockerApi.color(selected.id, key))} />
        </div>
      )}

      {!build && !selected && sheet === 'shop' && (
        <ShopSheet state={state} category={shopCat} onCategory={c => { haptic('tick'); setShopCat(c); }} busy={busy}
          onPick={startBuy} onClose={() => setSheet(null)}
          onFloor={f => run(() => lockerApi.floor(f.id), f.owned ? 'Пол постелен' : `«${f.name}» куплен и постелен`)} />
      )}
      {!build && !selected && sheet === 'store' && (
        <StorageSheet state={state} busy={busy} refundOf={r => (r.gift ? 0 : refundOf(itemOf(r.item_id), r.level))} onClose={() => setSheet(null)}
          onShop={() => setSheet('shop')} onPlace={r => startMove(r)}
          onSell={r => run(() => lockerApi.sell(r.id), r.gift ? 'Подарок убран' : `Продано за ${fmt(refundOf(itemOf(r.item_id), r.level))} ₳`)} />
      )}
      {!build && !selected && sheet === 'room' && (
        <RoomSheet key={roomTopic} state={state} busy={busy} onClose={() => setSheet(null)} topic={roomTopic}
          onSize={to => run(() => lockerApi.size(to), 'Раздевалка стала больше')}
          onLook={(slot, look) => run(() => lockerApi.look(slot, look ? look.id : ''),
            look && !look.owned ? `«${look.name}» куплено` : slot === 'light' ? 'Свет сменён' : slot === 'ceiling' ? 'Потолок сменён' : 'Отделка сменена')}
          onStyle={(kind: LockerRoomKind, price: number) => run(() => lockerApi.room(kind), price ? `Стиль куплен за ${fmt(price)} ₳` : 'Стиль сменён')}
          onWall={c => run(() => lockerApi.wall(c))}
          onFloor={f => run(() => lockerApi.floor(f ? f.id : ''), f && !f.owned ? `«${f.name}» куплен и постелен` : 'Пол сменён')} />
      )}

      {!build && !selected && (
        <nav className="lkb-bar" aria-label="Раздевалка">
          <button type="button" aria-pressed={sheet === 'shop'} onClick={() => openSheet('shop')}><ShoppingBag size={21} aria-hidden="true" /><span>Магазин</span><small>Мебель и декор</small></button>
          <button type="button" aria-pressed={sheet === 'store'} onClick={() => openSheet('store')}>
            <Package size={21} aria-hidden="true" /><span>Склад · <b className="lkb-num">{stored.length}</b></span><small>Ваши предметы</small></button>
          <button type="button" aria-pressed={sheet === 'room'} onClick={() => openSheet('room')}><Home size={21} aria-hidden="true" /><span>Интерьер</span><small>Отделка и свет</small></button>
          <button type="button" className="lkb-kit-entry" onClick={() => { haptic('tick'); setSheet(null); setKitOpen(true); }}><Shirt size={21} aria-hidden="true" /><span>Форма</span><small>Экипировка</small></button>
        </nav>
      )}
      {!build && !selected && !sheet && !hintOff && (state.placed.every(p => p.cx == null) ? (
        <p className="lkb-hint">{stored.length ? 'В комнате пусто: откройте «Склад» и поставьте вещи' : 'Комната пуста: откройте «Магазин» и поставьте первые шкафы'}</p>
      ) : state.placed.every(p => p.gift) ? (
        <p className="lkb-hint lkb-hint-step">
          <span><b>Ваша раздевалка.</b> Нажмите на предмет, чтобы улучшить, перекрасить или переставить его.</span>
          <button type="button" onClick={dismissHint} aria-label="Скрыть подсказку"><X size={16} aria-hidden="true" /></button>
        </p>
      ) : null)}

    </div>

      {kitOpen && (
        <div className="lk-page lkb-kit lk-illustrated" role="dialog" aria-modal="true" aria-label="Форма команды" aria-hidden={editingKit || !!optDetail}
          style={{ ...viewportStyle, ['--c1' as string]: state.club.color1_hex, ['--c2' as string]: state.club.color2_hex }}>
          <header className="lk-top">
            <button type="button" className="lk-back" onClick={kitDirect ? goBack : closeKit} aria-label={kitDirect ? 'Назад' : 'Назад в раздевалку'}><ArrowLeft size={18} /></button>
            <h1>Форма команды<small>{state.club.name}</small></h1>

            <dl className="lk-wallet" aria-label="Баланс">
              <div><dt className="sr-only">Монеты</dt><dd>{fmt(state.coins)} ₳</dd></div>
              <div><dt className="sr-only">Кристаллы</dt><dd><Link to="/crystals" className="lk-wallet-link" aria-label={`Кристаллы: ${state.crystals}. Пополнить`}><Gem size={13} aria-hidden="true" /> {state.crystals}</Link></dd></div>
            </dl>
          </header>
          <div className="lk-viewport">
            <Suspense fallback={<div className="lk-loading">Загружаем форму…</div>}>
              <KitPreviewScene kit={previewKit} ctx={ctx} showBack={showBack} piece={kitPiece} active={!editingKit && !optDetail} />
            </Suspense>
            {kitDirect && <button type="button" className="lk7-to-room" onClick={closeKit}>В раздевалку</button>}
            <button type="button" className="lk-flip" aria-pressed={showBack} onClick={() => setShowBack(b => !b)} aria-label={showBack ? 'Показать перед формы' : 'Показать спину формы'}>
              {showBack ? 'Перед' : 'Спина'}
            </button>
          </div>
          <div className="lk-sheet">
            {previewOpt && (
              <div className="lk-preview" role="region" aria-label="Примерка">
                <div className="lk-preview-copy"><strong>Примерка: {previewOpt.name}</strong><small>Только примерка: на форме, без покупки</small></div>
                <div className="lk-preview-act">
                  <button type="button" className={`lk-btn ${previewOpt.crystals > 0 ? 'lk-btn-crystal' : 'lk-btn-primary'}`} disabled={busy || !canPay(state, previewOpt)}
                    onClick={() => { setOptPreview(null); run(() => lockerApi.buyOption(previewOpt.id), 'Опция куплена'); }}>Купить за {optPrice(previewOpt)}</button>
                  <button type="button" className="lk-btn lk-btn-ghost" onClick={() => setOptPreview(null)}>Отмена</button>
                </div>
              </div>
            )}
            {error && <div className="lk-note lk-note-err" role="alert">{error}</div>}
            {refreshNeeded && <button type="button" className="lk-btn lk-btn-ghost" onClick={load}>Обновить данные</button>}
            {notice && <div className="lk-note lk-note-ok" role="status">{notice}</div>}
            <KitDesigner draft={draft} onChange={next => { setOptPreview(null); setDraft(next); }} rules={state.kit_rules} options={state.kit_options} club={state.club} ctx={ctx} busy={busy} dirty={dirty}
              editing={editingKit} onEditing={setEditingKit} piece={kitPiece} onPiece={next => { setOptPreview(null); setKitPiece(next); }} colorField={colorField} onColorField={setColorField}
              tryingId={optPreview?.id ?? null} onTry={id => { haptic('tick'); setOptDetail(null); setOptPreview({ kind: 'option', id }); }}
              onOpen={id => { haptic('tick'); setOptDetail({ kind: 'option', id }); }}
              onShowBack={setShowBack} coins={state.coins} crystals={state.crystals}
              feedback={<>{error && <div className="lk-note lk-note-err" role="alert">{error}</div>}
                {notice && <div className="lk-note lk-note-ok" role="status">{notice}</div>}
                {refreshNeeded && <button type="button" className="lk-btn lk-btn-ghost" onClick={load}>Обновить данные</button>}</>}
              onBuyOption={id => run(() => lockerApi.buyOption(id), 'Опция куплена')}
              onReset={() => { haptic('light'); setOptPreview(null); setDraft(clubColours(draft, state.club)); }}
              onSave={() => {
                if (missingOptions(draft, state.kit_rules, ownedOptions).length) return;
                run(async () => { const r = await lockerApi.saveKit(draft); setDraft(r.kit); }, 'Форма сохранена — она уже в раздевалке');
              }} />
          </div>
          {optSheet && <ItemSheet kicker="Экипировка" title={optSheet.title} art={optSheet.art} rows={optSheet.rows} status={optSheet.status}
            actions={optSheet.actions} onClose={() => setOptDetail(null)} />}
        </div>
      )}
    </>, document.body,
  );
}
