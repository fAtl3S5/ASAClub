import { CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Lock, RefreshCw } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useBack } from '../lib/back';
import { api, ApiError, CaseShopProduct, CaseShopState, CaseStatus, CaseRewardOdds, PrizeResult } from '../api/client';
import { flyCoins } from '../components/CoinFlight';
import { PrizeDialog } from '../components/PrizeExperience';
import Icon from '../components/Icon';
import CaseArtwork, { type CaseArtworkVariant } from '../components/CaseArtwork';
import { CaseReelOpening, loadCasePools } from '../components/CaseReveal';
import CaseOdds from '../components/CaseOdds';
import { useShellPlayer } from '../components/ShellPlayer';
import '../asa-hut-theme.css';
import '../hut-rewards.css';
import '../hm7-hub.css';

function requestId() { return crypto.randomUUID(); }

const CASE_TIER: Record<CaseArtworkVariant, string> = { ice: 'ICE', power: 'POWER', legend: 'LEGEND' };

type ShopAttempt = { kind: 'buy_open' | 'open'; key: string; requestId: string };
const caseVariant = (key?: string): 'ice' | 'power' | 'legend' => key?.toLowerCase() === 'power' ? 'power' : key?.toLowerCase() === 'legend' ? 'legend' : 'ice';

function savedAttempt(key: string): ShopAttempt | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    return value && ['buy_open', 'open'].includes(value.kind) && ['ice', 'power', 'legend'].includes(value.key)
      && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value.requestId) ? value : null;
  } catch { return null; }
}

export default function Cases() {
  const player = useShellPlayer();
  const storageKey = player?.user?.tg_id ? `asa:case-attempt:${player.user.tg_id}` : null;
  const [params, setParams] = useSearchParams();
  const goBack = useBack('/play?tab=rewards');
  const tab = params.get('tab') === 'shop' ? 'shop' : 'rewards';
  const [status, setStatus] = useState<CaseStatus | null>(null);
  const [rewardOdds, setRewardOdds] = useState<CaseRewardOdds[]>([]);
  const [shop, setShop] = useState<CaseShopState | null>(null);
  const [loading, setLoading] = useState(true);
  const [shopLoading, setShopLoading] = useState(true);
  const [error, setError] = useState('');
  const [shopError, setShopError] = useState('');
  const [retryAttempt, setRetryAttempt] = useState<ShopAttempt | null>(null);
  const [shopBusy, setShopBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [prize, setPrize] = useState<PrizeResult | null>(null);
  const [phase, setPhase] = useState<'idle' | 'request' | 'reel' | 'result'>('idle');
  const [openVariant, setOpenVariant] = useState<CaseArtworkVariant>('ice');   // the case on screen during the opening
  const alive = useRef(false);
  const locked = useRef(false);
  const loadId = useRef(0);
  const shopLoadId = useRef(0);
  const shopLock = useRef(false);
  const pending = useRef<ShopAttempt | null>(null);

  useEffect(() => {
    const attempt = storageKey ? savedAttempt(storageKey) : null;
    pending.current = attempt;
    setRetryAttempt(attempt);
  }, [storageKey]);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    try {
      const next = await api.caseStatus();
      if (!alive.current || id !== loadId.current) return;
      setStatus(next); setStale(false); setError('');
    } catch {
      if (!alive.current || id !== loadId.current) return;
      setStale(true); setError('Не удалось обновить доступные сундуки. Проверь соединение.');
    } finally {
      if (alive.current && id === loadId.current) setLoading(false);
    }
  }, []);

  const loadShop = useCallback(async (preserveError = false) => {
    const id = ++shopLoadId.current;
    setShopLoading(true);
    try {
      const next = await api.caseShop();
      if (!alive.current || id !== shopLoadId.current) return;
      setShop(next); if (!preserveError) setShopError('');
    } catch (cause) {
      if (!alive.current || id !== shopLoadId.current) return;
      setShopError(cause instanceof Error ? cause.message : 'Магазин временно недоступен');
    } finally {
      if (alive.current && id === shopLoadId.current) setShopLoading(false);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void load(); void loadShop();
    void loadCasePools().then(pools => { if (alive.current) setRewardOdds(pools?.daily ?? []); });
    return () => { alive.current = false; ++loadId.current; ++shopLoadId.current; };
  }, [load, loadShop]);

  async function open(request: () => Promise<PrizeResult>, variant: CaseArtworkVariant = 'ice') {
    if (locked.current || shopLock.current || pending.current || loading || stale) return;
    locked.current = true;
    setError(''); setPrize(null); setOpenVariant(variant); setPhase('request');
    try {
      const result = await request();
      if (!alive.current) return;
      if (!result.ok || !result.prize_key || !result.prize_label) throw new Error('Invalid result');
      setPrize(result); setPhase('reel');
      window.dispatchEvent(new Event('asa:player-changed'));
      void load();
      void loadShop();
    } catch {
      if (!alive.current) return;
      setPhase('idle'); setStale(true); locked.current = false;
      setError('Результат открытия не подтверждён. Обнови статус перед следующей попыткой.');
    }
  }

  async function runShop(attempt: ShopAttempt) {
    if (shopLock.current || locked.current || !storageKey || (pending.current && pending.current.requestId !== attempt.requestId)) return;
    // Persist before sending: a lost response or WebView reload must reuse this receipt.
    try { localStorage.setItem(storageKey, JSON.stringify(attempt)); }
    catch { setShopError('Не удалось сохранить операцию на устройстве. Покупка не выполнена.'); return; }
    pending.current = attempt;
    shopLock.current = true; locked.current = true; ++shopLoadId.current;
    setShopBusy(true); setShopError(''); setRetryAttempt(attempt);
    setPrize(null); setOpenVariant(caseVariant(attempt.key)); setPhase('request');
    try {
      const result = await (attempt.kind === 'buy_open' ? api.buyOpenCase(attempt.key, attempt.requestId) : api.openBoughtCase(attempt.key, attempt.requestId));
      if (!alive.current) return;
      if (!result.ok || !result.prize_key || !result.prize_label) throw new Error('Результат кейса не подтверждён');
      setShop(current => current ? { ...current, coins: result.coins_total,
        products: current.products.map(product => product.key === attempt.key && typeof result.inventory_left === 'number'
          ? { ...product, inventory: result.inventory_left } : product),
      } : current);
      setPrize(result); setPhase('reel');
      window.dispatchEvent(new Event('asa:player-changed'));
      void loadShop();
    } catch (cause) {
      if (!alive.current) return;
      setPhase('idle'); locked.current = false;
      // Auth/proxy failures happen before receipt lookup and cannot disprove a prior charge.
      if (cause instanceof ApiError && [400, 422].includes(cause.status)) {
        clearAttempt();
      }
      setShopError(cause instanceof Error ? cause.message : 'Операция не подтверждена');
      void loadShop(true);
    } finally {
      shopLock.current = false;
      if (alive.current) setShopBusy(false);
    }
  }

  function clearAttempt() {
    try { if (storageKey) localStorage.removeItem(storageKey); }
    catch { return; }
    pending.current = null; setRetryAttempt(null);
  }
  function closePrize() { clearAttempt(); setPhase('idle'); locked.current = false; }
  const blocked = phase !== 'idle' || !!retryAttempt || loading || stale;


  // «Мои кейсы»: everything the player can open now, the reward cases first, then the bought ones
  type Mine = { key: string; variant: CaseArtworkVariant; title: string; note: string; count: number; locked?: boolean; open: () => void };
  const mine: Mine[] = [];
  if (status) {
    if (status.gift_case_available) mine.push({ key: 'gift', variant: 'power', title: 'Подарочный', note: 'Подарок от команды ASA', count: 1, open: () => void open(api.openGift, 'power') });
    for (const days of ['7', '14', '30'] as const) if (status[`streak_case_${days}_available`]) {
      const variant: CaseArtworkVariant = days === '30' ? 'legend' : days === '14' ? 'power' : 'ice';
      mine.push({ key: 'streak' + days, variant, title: `Серия ${days} дней`, note: 'За дни подряд', count: 1, open: () => void open(() => api.openStreak(days), variant) });
    }
    if (status.bonus_case_opens) mine.push({ key: 'bonus', variant: 'power', title: 'Бонусный', note: 'Награда командной битвы', count: status.bonus_case_opens, open: () => void open(api.openBonus, 'power') });
  }
  for (const product of shop?.products ?? []) if (product.inventory > 0) mine.push({ key: 'shop-' + product.key, variant: caseVariant(product.key), title: product.name, note: 'Куплен в магазине', count: product.inventory,
    open: () => void runShop({ kind: 'open', key: product.key, requestId: requestId() }) });
  const openable = mine.filter(item => !item.locked);
  const shopBlocked = shopBusy || shopLoading || !!retryAttempt || !storageKey || phase !== 'idle';

  return <div className="asa-hut hr-page hr-cases h7 h7-cases">
    <header className="h7-head">
      <button type="button" className="h7-round" onClick={goBack} aria-label="Назад" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></button>
      <div className="h7-head-copy"><span>Награды</span><b>Кейсы</b></div>
      <span className="h7-chip gold" aria-label="Баланс монет"><Icon name="coin" size={20} /><b>{Math.round(shop?.coins ?? player?.user?.coins ?? 0).toLocaleString('ru-RU')}</b></span>
    </header>
    <div className="h7-tabs" role="tablist" aria-label="Раздел кейсов">
      <button role="tab" aria-selected={tab === 'rewards'} onClick={() => setParams({}, { replace: true })}>Мои кейсы{openable.length > 0 && <i className="h7-count">{openable.reduce((sum, item) => sum + item.count, 0)}</i>}</button>
      <button role="tab" aria-selected={tab === 'shop'} onClick={() => setParams({ tab: 'shop' }, { replace: true })}>Магазин</button>
    </div>

    {retryAttempt && phase === 'idle' && <div className="h7-resume" role="status">
      <div><b>Открытие не завершено</b><span>Покажем приз ещё раз. Платить снова не нужно.</span></div>
      <button className="h7-btn gold sm" disabled={shopBusy} onClick={() => void runShop(retryAttempt)}><RefreshCw size={16} /> Продолжить</button>
    </div>}

    {phase !== 'idle' && <PrizeDialog variant="case" title={phase === 'result' ? 'Твой приз' : 'Открытие кейса'}
      onClose={phase === 'result' ? closePrize : phase === 'reel' ? () => setPhase('result') : undefined}>
      <CaseReelOpening variant={openVariant} prize={phase === 'request' ? null : prize} shown={phase === 'result'} onPrize={() => setPhase('result')}>
        <button className="cr5-btn" onClick={e => { if (prize) flyCoins(prize.coins_gained, e.currentTarget); closePrize(); }}>Забрать</button>
      </CaseReelOpening>
    </PrizeDialog>}

    {tab === 'rewards' ? <section className="h7-panel" aria-label="Мои кейсы">
      {error && <div className="h7-error" role="alert">{error} <button className="h7-link" disabled={loading} onClick={() => void load()}>Обновить</button></div>}
      {shopError && <div className="h7-error" role="alert">{shopError}</div>}
      {loading && !status && <p className="h7-quest-note" role="status">Загружаем кейсы…</p>}
      {status && openable.length === 0 && <div className="h7-empty">
        <CaseArtwork variant="ice" />
        <b>Пока открывать нечего</b>
        <p>Кейсы приходят в подарок, за серии входов и командные битвы. Ещё их можно купить за монеты.</p>
        <button type="button" className="h7-btn sm" onClick={() => setParams({ tab: 'shop' }, { replace: true })}>В магазин кейсов</button>
      </div>}
      {status && <div className="h7-case-grid">{mine.map((item, index) =>
        <article key={item.key} className={`h7-case tone-${item.variant}${item.locked ? ' is-locked' : ''} ah-rise`} style={{ '--i': index } as CSSProperties}>
          <div className="h7-case-art"><CaseArtwork variant={item.variant} />{item.count > 1 && <i className="h7-count">×{item.count}</i>}</div>
          <b>{item.title}</b><small>{item.note}</small>
          {item.locked ? <span className="h7-case-lock"><Lock size={15} aria-hidden="true" />Закрыт</span>
            : <button type="button" className="h7-btn sm wide" disabled={blocked || (item.key.startsWith('shop-') && shopBlocked)} onClick={item.open}>Открыть</button>}
        </article>)}</div>}
      {status && status.pity_counter > 0 && <p className="h7-pity">Шанс на редкий приз вырастет через <b>{Math.max(0, 6 - status.pity_counter)}</b> обычных открытий</p>}
      {rewardOdds.length > 0 && <CaseOdds rewards={rewardOdds} independent={false} title="Призы подарочных и бонусных кейсов" />}
      {rewardOdds.length > 0 && <p className="h7-quest-note">У бонусного кейса после 6 обычных призов подряд призы 10 и 20 монет исключаются до следующего открытия; остальные шансы пропорционально растут.</p>}
    </section> : <section className="h7-panel" aria-label="Магазин кейсов">
      <p className="h7-quest-note">В каждом кейсе один приз: монеты, игрок или редкий кристалл. Состав и точные шансы доступны до покупки.</p>
      {shopError && <div className="h7-error" role="alert">{shopError}
        {!retryAttempt && <> <button className="h7-link" disabled={shopLoading} onClick={() => void loadShop()}>Обновить</button></>}
      </div>}
      {shopLoading && !shop && <p className="h7-quest-note" role="status">Готовим витрину…</p>}
      <div className="h7-shop-list">{shop?.products.map((product, index) =>
        <ShopCase key={product.key} index={index} product={product} busy={shopBlocked} canBuy={(shop.coins ?? 0) >= product.price}
          onBuy={() => void runShop({ kind: 'buy_open', key: product.key, requestId: requestId() })} />)}</div>
    </section>}
  </div>;
}

function ShopCase({ product, busy, canBuy, onBuy, index = 0 }: {
  product: CaseShopProduct; busy: boolean; canBuy: boolean; onBuy: () => void; index?: number;
}) {
  const variant = caseVariant(product.key);
  return <article className={`h7-shop-case tone-${variant} ah-rise`} style={{ '--i': index } as CSSProperties}>
    <div className="h7-case-art"><CaseArtwork variant={variant} /></div>
    <div className="h7-shop-copy">
      <span className="h7-kicker">{CASE_TIER[variant]}{product.inventory > 0 ? ` · у тебя ${product.inventory}` : ''}</span>
      <b>{product.name}</b>
      <small>Монеты: {product.min_prize.toLocaleString('ru-RU')}–{product.max_prize.toLocaleString('ru-RU')} ₳</small>
      <div className="case-reward-tags">
        {product.rewards?.filter(row => row.rating_min != null).map(row => <span key={row.key}>{row.rating_min}–{row.rating_max} OVR</span>)}
        {product.rewards?.some(row => row.key === 'crystal_1') && <span className="case-reward-crystal">Редкий кристалл</span>}
      </div>
    </div>
    {product.rewards && <CaseOdds rewards={product.rewards} />}
    <button type="button" className={`h7-btn wide${variant === 'legend' ? ' gold' : ''}`} disabled={busy || !canBuy} onClick={onBuy}>
      {canBuy ? 'Купить и открыть' : 'Не хватает монет'}<span className="h7-price"><Icon name="coin" size={18} />{product.price.toLocaleString('ru-RU')}</span></button>
  </article>;
}
