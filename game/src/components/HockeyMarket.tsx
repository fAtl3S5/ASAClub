import { useEffect, useRef, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import { seasonApi, type FinishedListing, type HockeyPlayer, type Listing } from '../api/hockey';
import { haptic } from './HockeyMotion';
import { cardTier } from './cardTier';
import { observeCardMotion } from './cardMotion';
import { POSITION_SHORT, SortPicker, displayName, lastName, money, monogramOf, usePhoto } from './HockeyUi';
import { usePerkCatalog } from './HockeyPerks';
import HutSheet from './HutSheet';
import LockerDialog from './locker/LockerDialog';
import HockeySellPicker, { SellPlayerIdentity, SellPlayerPortrait } from './HockeySellPicker';
import '../hm7-shell.css';

const errText = (e: unknown) => (e as Error).message || 'Что-то пошло не так. Попробуйте ещё раз.';
const MARKET_FEE = 0.08, MIN_PRICE = 5, MAX_PRICE = 50000;
// The server keeps a lot within a range around the card's market reference value and sends it with the card as
// `market: {min, max, hint}`. Read defensively: without it the old limits apply.
type MarketRange = { min?: number; max?: number; hint?: number };
const rangeOf = (p: HockeyPlayer | null): { min: number; max: number; hint: number | null } => {
  const m = (p as unknown as { market?: MarketRange } | null)?.market;
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  return { min: ok(m?.min) ? Math.ceil(m.min) : MIN_PRICE, max: ok(m?.max) ? Math.floor(m.max) : MAX_PRICE, hint: ok(m?.hint) ? Math.round(m.hint) : null };
};

// Time left on an auction, in words: «ещё 2 ч 5 мин», «ещё 12 мин», «завершён».
const msLeft = (ends?: string | null) => (ends ? new Date(ends).getTime() - Date.now() : Infinity);
export function timeLeft(ends?: string | null): string {
  if (!ends) return 'без срока';
  const ms = msLeft(ends);
  if (ms <= 0) return 'завершён';
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}` : `${m} мин`;
}
const bidsWord = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'ставка' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'ставки' : 'ставок'}`;

// What a lot is for the viewer right now. One state at a time, the most important first.
type LotState = 'ended' | 'mine' | 'lead' | 'outbid' | 'have' | 'open';
function stateOf(l: Listing): LotState {
  if (l.kind === 'auction' && msLeft(l.ends_at) <= 0) return 'ended';
  if (l.seller_is_me) return 'mine';
  if (l.leader_is_me) return 'lead';
  if (l.outbid) return 'outbid';
  if (l.have) return 'have';
  return 'open';
}
const RESULT_TEXT: Record<FinishedListing['result'], string> = {
  sold: 'Продано', unsold: 'Не продан', bought: 'Вы купили', won: 'Вы выиграли', lost: 'Лот ушёл другому',
};

const KINDS = [['', 'Все лоты'], ['fixed', 'Купить сразу'], ['auction', 'Аукционы']] as const;
const POSITIONS = [['', 'Все'], ['F', 'Нападающие'], ['D', 'Защитники'], ['G', 'Вратари']] as const;
const SORTS = [['price', 'дешёвые'], ['ovr', 'сильные'], ['new', 'новые'], ['ending', 'скоро конец']] as const;
type MarketSort = (typeof SORTS)[number][0];
type Tab = 'buy' | 'sell';

// The tier of a card (round 8, cardTier.ts): the top of a tile is the card's face in the colour of its tier, with
// the light over gold and up, and the tier word on it, so it never depends on colour alone.
// Two numbers that say the most about a card: a skater's shot and speed, a goalie's reflexes and defence.
function twoStats(p: HockeyPlayer): [string, number | null][] {
  const a = (p.attrs ?? {}) as Record<string, number | null>;
  const avg = (x: number | null | undefined, y: number | null | undefined) => (typeof x === 'number' && typeof y === 'number' ? Math.round((x + y) / 2) : x ?? y ?? null);
  return p.position === 'G' ? [['Реакция', a.goalie_reflex], ['Защита', a.goalie_defense]] : [['Бросок', avg(a.shot_accuracy, a.shot_power)], ['Скорость', avg(a.speed, a.skating)]];
}

// The top of a lot: the face of the card in its tier, the cut-out photo on it, the rating and the position.
function LotTop({ p }: { p: HockeyPlayer }) {
  const card = useRef<HTMLSpanElement>(null);
  const photo = usePhoto(p.photo_path);
  const tier = cardTier(p.ovr ?? 0, { special: (p as HockeyPlayer & { special?: string }).special });
  const premium = tier.id === 'elite' || tier.id === 'legend' || tier.id === 'icon';
  useEffect(() => {
    if (!premium || !card.current) return;
    return observeCardMotion(card.current);
  }, [premium]);
  return (
    <span ref={card} className={`hm7-lot-top ${tier.className}`}>
      {photo.src
        ? <img src={photo.src} alt="" width={130} height={130} loading="lazy" decoding="async" onError={photo.onError} />
        : <span className="hm7-lot-mono hk-num" aria-hidden="true">{monogramOf(p)}</span>}
      <b className="hm7-lot-ovr hk-num">{p.ovr ?? '—'}</b>
      <b className="hm7-lot-pos">{POSITION_SHORT[p.position] ?? p.position}</b>
      <span className="hm7-lot-rar">{tier.label}</span>
      <i className="hm8-lot-frame" aria-hidden="true" />
      {premium && <svg className="hm7-lot-ornament" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="pc8-edge-light" d="M5 25V9l4-4h20m42 0h20l4 4v16M5 75v16l4 4h20m42 0h20l4-4V75" />
      </svg>}
    </span>
  );
}
// The small card in a row of «Продать свою»: the face of its tier and the rating.
function MiniCard({ p }: { p: HockeyPlayer }) {
  const photo = usePhoto(p.photo_path, true);
  return (
    <span className={`hm7-mini ${cardTier(p.ovr ?? 0).className}`} aria-hidden="true">
      {photo.src && <img src={photo.src} alt="" width={52} height={52} loading="lazy" decoding="async" onError={photo.onError} />}
      <b className="hk-num">{p.ovr ?? '—'}</b>
    </span>
  );
}

// The market: every athlete of the academy trades cards here. «Купить» shows other athletes' cards (and the auctions
// the viewer has bid on); «Продать свою» shows the viewer's free cards, his lots and how his recent deals ended.
export function HockeyMarket({ owned, coins, onChanged }: { owned: HockeyPlayer[]; coins: number; onChanged?: () => void }) {
  const [tab, setTab] = useState<Tab>('buy');
  const [, tick] = useState(0);
  const [items, setItems] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [kind, setKind] = useState<'' | 'auction' | 'fixed'>('');
  const [position, setPosition] = useState<'' | 'F' | 'D' | 'G'>('');
  const [sort, setSort] = useState<MarketSort>('price');
  const [myBids, setMyBids] = useState<Listing[]>([]);
  const [mine, setMine] = useState<Listing[]>([]);
  const [history, setHistory] = useState<FinishedListing[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [bidOn, setBidOn] = useState<Listing | null>(null);
  const [buyOn, setBuyOn] = useState<Listing | null>(null);
  const [sellOn, setSellOn] = useState<HockeyPlayer | null>(null);
  const [amount, setAmount] = useState(0);
  const [sheetError, setSheetError] = useState('');
  const perkCatalog = usePerkCatalog();

  const loadMarket = async (append = false) => {
    try {
      const r = await seasonApi.market({ offset: append ? items.length : 0, position, sort, kind: kind || undefined });
      setItems(prev => (append ? [...prev, ...r.items] : r.items)); setTotal(r.total); setLoaded(true);
    } catch (e) { setError(errText(e)); }
  };
  const loadMine = async () => {
    try {
      const [m, b, h] = await Promise.all([seasonApi.market({ mine: true, limit: 100, sort: 'new' }), seasonApi.market({ bids: true, limit: 100, sort: 'ending' }), seasonApi.marketHistory()]);
      setMine(m.items); setMyBids(b.items); setHistory(h.items);
    } catch (e) { setError(errText(e)); }
  };
  const reload = () => Promise.all([loadMarket(), loadMine()]);
  useEffect(() => { void loadMine(); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void loadMarket(); }, [position, sort, kind]);

  // the clock on the lots moves every 20 s; when an auction on the screen runs out, the lists are asked again once
  const reloadRef = useRef(reload); reloadRef.current = reload;
  const seenEnded = useRef(new Set<number>());
  const allRef = useRef<Listing[]>([]); allRef.current = [...items, ...myBids, ...mine];
  useEffect(() => {
    const t = window.setInterval(() => {
      tick(n => n + 1);
      const fresh = allRef.current.filter(l => l.kind === 'auction' && msLeft(l.ends_at) <= 0 && !seenEnded.current.has(l.id));
      if (fresh.length) { fresh.forEach(l => seenEnded.current.add(l.id)); void reloadRef.current(); onChanged?.(); }
    }, 20000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // one request at a time: a second tap while the first is on its way does nothing (the server refuses a repeat too)
  const running = useRef(false);
  const run = async (fn: () => Promise<string>, inSheet = false) => {
    if (running.current) return;
    running.current = true;
    setBusy(true); setError(''); setMsg(''); setSheetError('');
    try {
      const text = await fn();
      setMsg(text); setBidOn(null); setBuyOn(null); setSellOn(null);
      await reload();
      onChanged?.();
    } catch (e) {
      if (inSheet) setSheetError(errText(e)); else setError(errText(e));
      await reload();   // the lot may have changed under the viewer: show how it stands now
    } finally { running.current = false; setBusy(false); }
  };

  const openBid = (l: Listing) => { setAmount(l.min_bid ?? l.price); setSheetError(''); setBidOn(l); };
  const openBuy = (l: Listing) => { setSheetError(''); setBidOn(null); setBuyOn(l); };
  const buyPrice = (l: Listing) => (l.kind === 'auction' ? l.buyout ?? 0 : l.price);
  // a leader who buys out pays only what is missing: his bid is already held
  const buyDue = (l: Listing) => buyPrice(l) - (l.leader_is_me ? l.bid ?? 0 : 0);
  const confirmBid = () => {
    if (!bidOn) return;
    const l = bidOn;
    void run(async () => {
      await seasonApi.bid(l.id, amount);
      haptic('medium');
      return `Ставка ${money(amount)} ₳ на карту «${displayName(l.player)}» принята. Монеты вернутся, если вас перебьют.`;
    }, true);
  };
  const confirmBuy = () => {
    if (!buyOn) return;
    const l = buyOn;
    void run(async () => {
      const r = await seasonApi.buyListing(l.id);
      haptic('medium');
      return `Карта «${displayName(l.player)}» куплена за ${money(r.price)} ₳ и уже в коллекции.`;
    }, true);
  };
  const cancel = (l: Listing) => run(async () => { await seasonApi.cancelListing(l.id); return `Лот снят: ${displayName(l.player)}. Карта осталась у вас.`; });

  const perkLine = (p: HockeyPlayer) => (p.perks?.length
    ? `Перки: ${p.perks.map(x => `${perkCatalog[x.perk_id]?.name ?? x.perk_id} ${['', 'I', 'II', 'III'][x.level]}`).join(', ')}` : '');

  // One lot: a dark tile of a fixed height. The coloured top with the photo, the name, who sells, two numbers, and
  // one yellow button with the price on it.
  const lotTile = (l: Listing) => {
    const st = stateOf(l);
    const auction = l.kind === 'auction';
    const minBid = l.min_bid ?? l.price;
    const canBid = auction && l.can_bid !== false;
    const p = l.player;
    const name = lastName(displayName(p));
    let button;
    if (st === 'mine') {
      button = <button type="button" className="hm7-lot-btn ghost" disabled={busy || (auction && !!l.bids)} onClick={() => void cancel(l)}>{auction && l.bids ? 'Идут торги' : 'Снять с продажи'}</button>;
    } else if (st === 'ended') {
      button = <button type="button" className="hm7-lot-btn ghost" disabled>Торги завершены</button>;
    } else if (st === 'have') {
      button = <button type="button" className="hm7-lot-btn ghost" disabled>Уже есть у вас</button>;
    } else if (!auction) {
      button = coins < l.price
        ? <button type="button" className="hm7-lot-btn" disabled aria-label={`Не хватает монет: ${name} стоит ${money(l.price)} ₳`}>Мало монет, {money(l.price)} ₳</button>
        : <button type="button" className="hm7-lot-btn" disabled={busy} onClick={() => openBuy(l)} aria-label={`Купить ${displayName(p)} за ${money(l.price)} ₳`}>Купить, {money(l.price)} ₳</button>;
    } else if (st === 'lead') {
      button = <button type="button" className="hm7-lot-btn lead" disabled={busy} onClick={() => openBid(l)}><Check size={14} aria-hidden="true" /> Ваша ставка {money(l.bid ?? 0)} ₳</button>;
    } else if (!canBid) {
      button = <button type="button" className="hm7-lot-btn" disabled={busy || coins < buyDue(l)} onClick={() => openBuy(l)}>Выкупить, {money(buyPrice(l))} ₳</button>;
    } else {
      button = <button type="button" className="hm7-lot-btn" disabled={busy} onClick={() => openBid(l)} aria-label={`Ставка от ${money(minBid)} ₳ на ${displayName(p)}`}>Ставка, {money(minBid)} ₳</button>;
    }
    return (
      <li key={l.id} className={`hm7-lot is-${st}`}>
        <LotTop p={p} />
        <span className="hm7-lot-body">
          <b className="hm7-lot-name" title={displayName(p)}>{name}</b>
          <span className="hm7-lot-seller" title={l.seller}>{l.seller_is_me ? 'Продаёте вы' : `Продаёт ${l.seller ?? 'атлет'}`}</span>
          {auction
            ? <span className={`hm7-lot-meta${st === 'outbid' ? ' warn' : ''}`}><Clock size={12} aria-hidden="true" />{st === 'outbid' ? 'Ставку перебили' : st === 'ended' ? 'Время вышло' : `${timeLeft(l.ends_at)} · ${l.bids ? bidsWord(l.bids) : 'ставок нет'}`}</span>
            : <span className="hm7-lot-meta">{twoStats(p).map(([label, v]) => <span key={label}>{label} <b className="hk-num">{v ?? '—'}</b></span>)}</span>}
          {button}
        </span>
      </li>
    );
  };

  // ---- selling ----
  const [sellKind, setSellKind] = useState<'fixed' | 'auction'>('fixed');
  const [hours, setHours] = useState(12);
  const [price, setPrice] = useState('');
  const [buyout, setBuyout] = useState('');
  const range = rangeOf(sellOn);
  const suggested = sellOn ? Math.min(range.max, Math.max(range.min, range.hint ?? sellOn.price ?? 10)) : 0;
  const priceNum = Number(price || suggested);
  const buyoutNum = sellKind === 'auction' && buyout.trim() ? Number(buyout) : 0;
  const fee = Math.round(priceNum * MARKET_FEE);
  const priceBad = !Number.isInteger(priceNum) || !(priceNum >= range.min && priceNum <= range.max);
  const buyoutBad = buyoutNum !== 0 && (!Number.isInteger(buyoutNum) || !(buyoutNum > priceNum && buyoutNum <= range.max));
  const openSell = (p: HockeyPlayer) => { setPrice(''); setBuyout(''); setSheetError(''); setSellOn(p); };
  const list = () => {
    if (!sellOn || priceBad || buyoutBad) return;
    const p = sellOn;
    void run(async () => {
      await seasonApi.list(p.id, priceNum, sellKind, hours, buyoutNum || undefined);
      return sellKind === 'auction'
        ? `Аукцион начат: ${displayName(p)}, старт ${money(priceNum)} ₳, ${hours} ч.`
        : `${displayName(p)} выставлен за ${money(priceNum)} ₳. Снять лот можно здесь же.`;
    }, true);
  };
  const listedIds = new Set(mine.map(l => l.player.id));
  const free = owned.filter(p => !listedIds.has(p.id)).sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0));

  const step = bidOn ? Math.max(10, Math.ceil((bidOn.min_bid ?? bidOn.price) * 0.05)) : 10;
  const bidMin = bidOn ? bidOn.min_bid ?? bidOn.price : 0;
  const bidMax = bidOn?.buyout ? bidOn.buyout - 1 : 500000;
  const bidBad = !bidOn || amount < bidMin || amount > bidMax || amount > coins;
  const RESULT_NOTE = (l: FinishedListing) => ({
    sold: `Продано. Вы получили ${money(l.net)} ₳`, unsold: 'Не продан. Карта осталась у вас', bought: `Вы купили за ${money(l.final)} ₳`,
    won: `Вы выиграли за ${money(l.final)} ₳`, lost: 'Лот ушёл другому. Ставка вернулась',
  }[l.result] ?? RESULT_TEXT[l.result]);

  return (
    <section className="hm7-market" aria-label="Рынок атлетов">
      <div className="hm7-market-head">
        <h2 className="hm7-h">Рынок</h2>
        <p className="hm7-lead">Атлеты академии продают здесь свои карты. Уровень и перки переходят вместе с картой.</p>
      </div>

      <div className="hm7-seg" role="group" aria-label="Разделы рынка">
        <button type="button" aria-pressed={tab === 'buy'} onClick={() => { setTab('buy'); setError(''); }}>Купить</button>
        <button type="button" aria-pressed={tab === 'sell'} onClick={() => { setTab('sell'); setError(''); }}>Продать свою{mine.length > 0 && <i>{mine.length}</i>}</button>
      </div>

      {error && <p className="hk-error" role="alert">{error}</p>}
      {msg && <p className="hm7-ok" role="status"><Check size={16} aria-hidden="true" /> {msg}</p>}

      {tab === 'buy' && (
        <>
          <div className="hm7-chips" role="group" aria-label="Позиция">
            {POSITIONS.map(([id, label]) => <button key={id || 'all'} type="button" aria-pressed={position === id} onClick={() => setPosition(id)}>{label}</button>)}
          </div>
          <div className="hm7-market-tools">
            <div className="hm7-chips small" role="group" aria-label="Вид продажи">
              {KINDS.map(([id, label]) => <button key={id || 'all'} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>)}
            </div>
            <SortPicker label="Сначала" value={sort} options={SORTS} onChange={v => setSort(v)} />
          </div>
          {myBids.length > 0 && (
            <>
              <h3 className="hm7-sub">Мои ставки</h3>
              <ul className="hm7-lots" aria-label="Мои ставки">{myBids.map(lotTile)}</ul>
              <h3 className="hm7-sub">Все лоты</h3>
            </>
          )}
          {loaded && items.length === 0 && (
            <p className="hm7-empty">{kind || position ? 'По этому фильтру сейчас нет лотов.' : 'Пока никто ничего не выставил. Будь первым: открой «Продать свою».'}</p>
          )}
          <ul className="hm7-lots" aria-label="Лоты">{items.map(lotTile)}</ul>
          {items.length < total && <button type="button" className="hm7-cta line" disabled={busy} onClick={() => void loadMarket(true)}>Показать ещё ({total - items.length})</button>}
        </>
      )}

      {tab === 'sell' && (
        <>
          <p className="hm7-lead">Выберите карту и укажите цену. Комиссия рынка — 8%.</p>
          {mine.length === 0 && free.length === 0 && (
            <p className="hm7-empty">Свободных карт нет. Продать можно карту, которая не стоит в составе: сначала убери игрока со льда или из резерва.</p>
          )}
          {mine.length > 0 && <h3 className="hm7-sub">На продаже · {mine.length}</h3>}
          <ul className="hm7-rows hk-sale-active" aria-label="Мои лоты">
            {mine.map(l => {
              const auction = l.kind === 'auction';
              return (
                <li key={`lot-${l.id}`} className="hm7-row on-market">
                  <SellPlayerPortrait player={l.player} />
                  <span className="hm7-row-text">
                    <b>{displayName(l.player)}</b>
                    <small>{auction
                      ? (l.bids ? `Аукцион: ставка ${money(l.bid ?? l.price)} ₳, ещё ${timeLeft(l.ends_at)}` : `Аукцион от ${money(l.price)} ₳, ещё ${timeLeft(l.ends_at)}`)
                      : `На рынке за ${money(l.price)} ₳. Получишь ${money(l.net)} ₳`}</small>
                  </span>
                  <button type="button" className="hm7-row-btn ghost" disabled={busy || (auction && !!l.bids)} onClick={() => void cancel(l)}>{auction && l.bids ? 'Торги' : 'Снять'}</button>
                </li>
              );
            })}
          </ul>
          {free.length > 0 && <HockeySellPicker players={free} onChange={openSell} disabled={busy} />}
          {history.length > 0 && (
            <>
              <h3 className="hm7-sub">Сделки за две недели</h3>
              <ul className="hm7-rows" aria-label="Завершённые сделки">
                {history.map(l => (
                  <li key={`done-${l.id}`} className={`hm7-row done is-${l.result}`}>
                    <MiniCard p={l.player} />
                    <span className="hm7-row-text"><b>{displayName(l.player)}</b><small>{RESULT_NOTE(l)}</small></span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {sellOn && (
        <LockerDialog title="Выставить карту" onClose={() => setSellOn(null)} className="hk-sale-window"
          footer={<>
            <p className="hk-sale-sum"><span>{sellKind === 'auction' ? 'Минимум получите' : 'Вы получите'}</span>
              <b>{priceBad ? '—' : `${money(priceNum - fee)} ₳`}</b><small>Комиссия 8%{priceBad ? '' : ` · ${money(fee)} ₳`}</small></p>
            {sheetError && <p className="hk-error" role="alert">{sheetError}</p>}
            <button type="button" className="hk-sale-submit" disabled={busy || priceBad || buyoutBad} onClick={list}>
              {busy ? 'Выставляем…' : sellKind === 'auction' ? 'Начать аукцион' : `Выставить за ${money(priceNum)} ₳`}
            </button>
          </>}>
          <div className="hk-sale-summary"><SellPlayerPortrait player={sellOn} /><SellPlayerIdentity player={sellOn} /></div>
          {perkLine(sellOn) && <p className="hk-sale-note">{perkLine(sellOn)}</p>}
          <div className="hk-sale-filters hk-sale-kind" role="group" aria-label="Как продать">
            <button type="button" disabled={busy} aria-pressed={sellKind === 'fixed'} onClick={() => setSellKind('fixed')}>Фикс. цена</button>
            <button type="button" disabled={busy} aria-pressed={sellKind === 'auction'} onClick={() => setSellKind('auction')}>Аукцион</button>
          </div>
          {sellKind === 'auction' && (
            <div className="hk-sale-filters hk-sale-duration" role="group" aria-label="Сколько идёт аукцион">
              {[6, 12, 24].map(h => <button key={h} type="button" disabled={busy} aria-pressed={hours === h} onClick={() => setHours(h)}>{h} часов</button>)}
            </div>
          )}
          <div className="hk-sale-price">
            <div><label htmlFor="hm7-sell-price">{sellKind === 'auction' ? 'Стартовая цена' : 'Цена продажи'}, ₳</label>
              <input id="hm7-sell-price" type="number" inputMode="numeric" min={range.min} max={range.max} step={1} disabled={busy}
                placeholder={String(suggested)} value={price} onChange={e => setPrice(e.target.value)} aria-invalid={priceBad} aria-describedby="hk-sale-range" /></div>
            <button type="button" className="hk-sale-suggest" disabled={busy} onClick={() => setPrice(String(suggested))}
              aria-label={`Установить рекомендуемую цену ${suggested} монет`}><small>Рекомендовано</small><b>{money(suggested)} ₳</b></button>
          </div>
          <p id="hk-sale-range" className={`hk-sale-range${priceBad ? ' warn' : ''}`}>От {money(range.min)} до {money(range.max)} ₳ · целое число</p>
          {sellKind === 'auction' && (
            <div className="hk-sale-buyout">
              <label htmlFor="hm7-sell-buyout">Выкуп сразу, ₳ <small>Необязательно</small></label>
              <input id="hm7-sell-buyout" type="number" inputMode="numeric" min={Math.max(range.min, priceNum + 1)} max={range.max} step={1} placeholder="Без выкупа" disabled={busy}
                value={buyout} onChange={e => setBuyout(e.target.value)} aria-invalid={buyoutBad} aria-describedby="hk-sale-buyout-note" />
              <p id="hk-sale-buyout-note" className={`hk-sale-note${buyoutBad ? ' warn' : ''}`}>{buyoutBad
                ? `Выкуп: целое число выше старта, не больше ${money(range.max)} ₳.`
                : 'За эту цену карту можно купить, не дожидаясь конца торгов.'}</p>
            </div>
          )}
          <p className="hk-sale-note">{sellKind === 'auction' ? 'Если ставок не будет, карта останется у вас.' : 'Лот можно снять, пока карту не купили.'} Пока карта на рынке, она недоступна для состава.</p>
        </LockerDialog>
      )}

      {bidOn && (
        <HutSheet title="Ставка" onClose={() => setBidOn(null)} className="hm7-sheet">
          <p className="hm7-sheet-who"><b>{displayName(bidOn.player)}</b>, рейтинг {bidOn.player.ovr ?? '—'}. Продаёт {bidOn.seller ?? 'атлет'}, до конца {timeLeft(bidOn.ends_at)}.{perkLine(bidOn.player) && ` ${perkLine(bidOn.player)}.`}</p>
          <dl className="hm7-facts">
            <div><dt>{bidOn.bid ? 'Ставка сейчас' : 'Старт'}</dt><dd className="hk-num">{money(bidOn.bid ?? bidOn.price)} ₳</dd></div>
            <div><dt>Минимум</dt><dd className="hk-num">{money(bidMin)} ₳</dd></div>
            <div><dt>У вас</dt><dd className="hk-num">{money(coins)} ₳</dd></div>
          </dl>
          {bidOn.leader_is_me
            ? <p className="hm7-sheet-note">Вы лидируете со ставкой {money(bidOn.bid ?? 0)} ₳. Монеты удержаны и вернутся, если вас перебьют.</p>
            : (
              <>
                <div className="hm7-stepper">
                  <button type="button" aria-label={`Меньше на ${step}`} disabled={amount - step < bidMin} onClick={() => setAmount(a => Math.max(bidMin, a - step))}>−</button>
                  <label className="sr-only" htmlFor="hm7-bid-amount">Ваша ставка, ₳</label>
                  <input id="hm7-bid-amount" type="number" inputMode="numeric" min={bidMin} max={bidMax} value={amount || ''}
                    onChange={e => setAmount(Math.max(0, Math.round(Number(e.target.value) || 0)))} />
                  <button type="button" aria-label={`Больше на ${step}`} disabled={amount + step > bidMax} onClick={() => setAmount(a => Math.min(bidMax, a + step))}>+</button>
                </div>
                <p className={`hm7-sheet-note${bidBad ? ' warn' : ''}`}>
                  {amount < bidMin ? `Ставка не может быть меньше ${money(bidMin)} ₳.`
                    : amount > coins ? `Не хватает ${money(amount - coins)} ₳.`
                      : amount > bidMax ? `Ставка должна быть ниже цены выкупа ${money(bidOn.buyout ?? 0)} ₳: за неё карту можно купить сразу.`
                        : 'Монеты держатся, пока вы лидируете. Если вас перебьют, они сразу вернутся.'}
                </p>
              </>
            )}
          {sheetError && <p className="hk-error" role="alert">{sheetError}</p>}
          {!bidOn.leader_is_me && <button type="button" className="hm7-cta gold" disabled={busy || bidBad} onClick={confirmBid}>Поставить {money(amount)} ₳</button>}
          {buyPrice(bidOn) > 0 && (
            <button type="button" className="hm7-cta line" disabled={busy || coins < buyDue(bidOn)} onClick={() => openBuy(bidOn)}>Выкупить сразу за {money(buyPrice(bidOn))} ₳</button>
          )}
        </HutSheet>
      )}

      {buyOn && (
        <HutSheet title="Покупка" onClose={() => setBuyOn(null)} className="hm7-sheet">
          <p className="hm7-sheet-who"><b>{displayName(buyOn.player)}</b>, рейтинг {buyOn.player.ovr ?? '—'}. Продаёт {buyOn.seller ?? 'атлет'}.{perkLine(buyOn.player) && ` ${perkLine(buyOn.player)}.`}</p>
          <dl className="hm7-facts">
            <div><dt>Цена</dt><dd className="hk-num">{money(buyPrice(buyOn))} ₳</dd></div>
            <div><dt>{buyOn.leader_is_me ? 'Доплатить' : 'К оплате'}</dt><dd className="hk-num">{money(buyDue(buyOn))} ₳</dd></div>
            <div><dt>Останется</dt><dd className="hk-num">{money(coins - buyDue(buyOn))} ₳</dd></div>
          </dl>
          <p className="hm7-sheet-note">{buyOn.leader_is_me
            ? 'Ваша ставка уже удержана, поэтому доплачиваете только разницу. Карта сразу попадёт в коллекцию.'
            : 'Карта сразу попадёт в вашу коллекцию вместе с уровнем и перками.'}</p>
          {sheetError && <p className="hk-error" role="alert">{sheetError}</p>}
          <button type="button" className="hm7-cta gold" disabled={busy || coins < buyDue(buyOn)} onClick={confirmBuy}>Купить за {money(buyPrice(buyOn))} ₳</button>
        </HutSheet>
      )}
    </section>
  );
}
