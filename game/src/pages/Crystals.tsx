import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { crystalApi, type CrystalCaseResult, type CrystalState } from '../api/hockey';
import { api, ApiError, referralApi, type ReferralInfo } from '../api/client';
import { shopCollection, type CollectionState } from '../api/shopCollection';
import { XpGem } from '../components/home/StatIcons';
import SportHeader from '../components/SportHeader';
import { CaseReelOpening, loadCasePools } from '../components/CaseReveal';
import CaseOdds from '../components/CaseOdds';
import { useShellPlayer } from '../components/ShellPlayer';
import { PrizeDialog } from '../components/PrizeExperience';
import type { PrizeResult, CaseRewardOdds } from '../api/client';
import '../asa-hut-theme.css';
import '../hut-rewards.css';
import './materials.css';

const LEAGUES = ['Юниоры', 'Любители', 'ВХЛ', 'АХЛ', 'КХЛ', 'НХЛ'];

export default function Crystals() {
  const player = useShellPlayer();
  const caseStorageKey = player?.user?.tg_id ? `asa:crystal-case:${player.user.tg_id}` : null;
  const [caseAttempt, setCaseAttempt] = useState<string | null>(null);
  const caseLock = useRef(false);
  const [data, setData] = useState<CrystalState | null>(null);
  const [odds, setOdds] = useState<CaseRewardOdds[]>([]);
  useEffect(() => { let alive = true; void loadCasePools().then(p => { if (alive) setOdds(p?.crystal ?? []); }); return () => { alive = false; }; }, []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState<CrystalCaseResult | null>(null);
  const [reeling, setReeling] = useState(false);   // the opening runs over the page before the prize is named
  const [shownPrize, setShownPrize] = useState(false);   // the prize is on screen (the dialog's ✕ then closes it)
  const [packs, setPacks] = useState<{ key: string; stars: number; crystals: number; title: string; emoji: string }[]>([]);
  const [buying, setBuying] = useState<string | null>(null);
  const [paid, setPaid] = useState<number | null>(null);
  const [shop, setShop] = useState<CollectionState | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [swapNote, setSwapNote] = useState('');
  const [ref, setRef] = useState<ReferralInfo | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!caseStorageKey) return;
    try {
      const saved = localStorage.getItem(caseStorageKey);
      setCaseAttempt(saved && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(saved) ? saved : null);
    } catch { setError('Не удалось прочитать сохранённое открытие кейса.'); }
  }, [caseStorageKey]);
  // Рефералка: ссылка в бот оплаты с ?start=rl_<id>; кристаллы капают за каждого, кто стал подписчиком.
  function shareRef() {
    if (!ref) return;
    const url = `https://t.me/share/url?url=${encodeURIComponent(ref.link)}&text=${encodeURIComponent('Заходи в Академию ASA: тренировки, игры и личная карточка.')}`;
    const tg = (window as any).Telegram?.WebApp;
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, '_blank', 'noopener');
  }
  async function copyRef() {
    if (!ref) return;
    try { await navigator.clipboard.writeText(ref.link); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setError('Не удалось скопировать. Выдели ссылку вручную.'); }
  }
  const loadShop = () => shopCollection.get().then(setShop).catch(() => undefined);
  // 200 ₳ → 1 ◆, up to five times a day; idempotent by request_id
  async function swap() {
    if (swapping) return;
    setSwapping(true); setError(''); setSwapNote('');
    try { const r = await shopCollection.exchange(crypto.randomUUID()); setSwapNote(`+${shop?.exchange?.crystals ?? 1} ◆ на балансе. Сегодня осталось обменов: ${r.left_today}.`); window.dispatchEvent(new Event('asa:player-changed')); await Promise.all([reload(), loadShop()]); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось обменять'); }
    finally { setSwapping(false); }
  }
  // Crystals for Telegram Stars: the invoice comes from the backend, the bot credits the ledger after the payment.
  async function buy(key: string) {
    if (buying) return;
    setBuying(key); setError(''); setPaid(null);
    try {
      const res = await api.crystalInvoice(key);
      const tg = (window as any).Telegram?.WebApp;
      if (tg?.openInvoice) {
        tg.openInvoice(res.invoice_link, (status: string) => {
          setBuying(null);
          if (status === 'paid') { setPaid(packs.find(p => p.key === key)?.crystals ?? 0); window.dispatchEvent(new Event('asa:crystals-changed')); setTimeout(reload, 1500); setTimeout(reload, 5000); }
          else if (status === 'failed') setError('Оплата не прошла — звёзды не списаны. Попробуй ещё раз.');
        });
      } else { window.open(res.invoice_link, '_blank'); setBuying(null); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось создать счёт'); setBuying(null); }
  }
  const reload = () => crystalApi.get().then(setData).catch(() => {});
  function clearCaseAttempt() {
    try { if (caseStorageKey) localStorage.removeItem(caseStorageKey); setCaseAttempt(null); } catch { /* Keep the receipt recoverable. */ }
  }
  function closeCasePrize() { clearCaseAttempt(); setReeling(false); }
  async function openCase() {
    if (caseLock.current || !caseStorageKey) return;
    caseLock.current = true;
    setBusy(true); setError(''); setWon(null);
    try {
      const id = caseAttempt ?? (crypto.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16);
      }));
      // Persist before sending. Retry and WebView reload must reuse the same receipt.
      localStorage.setItem(caseStorageKey, id); setCaseAttempt(id);
      const result = await crystalApi.openCase(id);
      setWon(result); setShownPrize(false); setReeling(true);
      window.dispatchEvent(new Event('asa:player-changed'));
      await reload();
    }
    catch (e) {
      if (e instanceof ApiError && [400, 422].includes(e.status)) clearCaseAttempt();
      setError(e instanceof Error ? e.message : 'Не удалось подтвердить открытие. Нажми ещё раз — оплата не повторится.');
    }
    finally { caseLock.current = false; setBusy(false); }
  }
  useEffect(() => { crystalApi.get().then(setData).catch(e => setError(e instanceof Error ? e.message : 'Не удалось загрузить')); api.crystalPackages().then(setPacks).catch(() => setPacks([])); void loadShop(); referralApi.get().then(setRef).catch(() => setRef(null)); }, []);
  return <div className="store-page asa-hut hr-page hr-shop crystals-page"><SportHeader />
    <header className="hr-shop-head">
      <Link className="ah-back" to="/shop" aria-label="Назад" title="Назад"><ArrowLeft size={20} /></Link>
      <div className="hr-head-copy"><h1 className="ah-title">Кристаллы</h1></div>
    </header>
    {error && <p className="ah-error" role="alert">{error}</p>}
    <section className="crystal-hero"><XpGem size={64} /><div><b className="ah-num">{data ? data.balance : '…'}</b><span>Редкая валюта: за сезоны Лиги, сезонный пасс и за Telegram Stars.</span></div></section>
    {packs.length > 0 && <section className="crystal-block crystal-buy"><h2>Купить за Stars</h2>
      <p>Оплата через Telegram Stars, кристаллы приходят на баланс сразу после оплаты.</p>
      {paid != null && <p role="status" className="crystal-paid">Оплачено: +{paid} ◆ уже на балансе</p>}
      <div className="crystal-packs">{packs.map(p => <button key={p.key} type="button" className="crystal-pack" disabled={buying !== null} onClick={() => void buy(p.key)} aria-label={`${p.title}: ${p.crystals} кристаллов за ${p.stars} Stars`}>
        <XpGem size={28} /><b className="ah-num">{p.crystals} ◆</b><span>{p.title}</span><em className="ah-num">{buying === p.key ? '…' : `${p.stars} ⭐`}</em>
      </button>)}</div>
    </section>}
    <section className="crystal-block"><h2>Как заработать</h2>
      <p>Кристаллы приходят в конце сезона Лиги (раз в три месяца) за самую высокую лигу, которую ты достиг.</p>
      {data && <ul>{data.season.map((n, i) => <li key={i}><span>{LEAGUES[i]}</span><b>{n > 0 ? `${n} ◆` : 'нет'}</b></li>)}</ul>}
      <p>И по ходу сезона:</p>
      <ul><li><span>Уровни 10, 20 и 30 сезонного пасса</span><b>◆</b></li><li><span>Победа команды в недельной битве — каждому участнику</span><b>2 ◆</b></li><li><span>Достижение III уровня — за каждое</span><b>1 ◆</b></li><li><span>Обмен монет — до {shop?.exchange?.per_day ?? 5} раз в день</span><b>{shop?.exchange?.coins ?? 200} ₳ → 1 ◆</b></li><li><span>Покупка за Telegram Stars</span><b>выше ↑</b></li></ul>
    </section>
    {ref && <section className="crystal-block crystal-ref"><h2>Пригласи в Академию</h2>
      <p>За каждого атлета, который оформит подписку по твоей ссылке, — {ref.reward} ◆ на баланс.</p>
      <div className="crystal-ref-stats">
        <div><b className="ah-num">{ref.invited}</b><span>перешли по ссылке</span></div>
        <div><b className="ah-num">{ref.subscribed}</b><span>подписались</span></div>
        <div><b className="ah-num">{ref.crystals_earned}</b><span>◆ получено</span></div>
      </div>
      <div className="crystal-ref-actions">
        <button type="button" className="ah-btn gold" onClick={shareRef}>Отправить другу</button>
        <button type="button" className="ah-btn" onClick={() => void copyRef()}>{copied ? 'Скопировано' : 'Скопировать ссылку'}</button>
      </div>
    </section>}
    {shop?.exchange && <section className="crystal-block crystal-swap"><h2>Обменять монеты</h2>
      <p>{shop.exchange.coins} ₳ → {shop.exchange.crystals} ◆. Курс невыгодный нарочно: кристаллы должны оставаться редкими. У тебя {Math.round(shop.coins).toLocaleString('ru-RU')} ₳, сегодня осталось обменов: {shop.exchange.left_today} из {shop.exchange.per_day}.</p>
      <button type="button" className="ah-btn gold" disabled={swapping || shop.coins < shop.exchange.coins || shop.exchange.left_today <= 0} onClick={() => void swap()}>{swapping ? 'Меняем…' : `Обменять ${shop.exchange.coins} ₳`}</button>
      {swapNote && <p role="status"><b>{swapNote}</b></p>}
    </section>}
    <section className="crystal-block crystal-case"><h2>Кристальный кейс</h2>
      <p>Монеты до 3 000, игрок 85–89 или 95–99 OVR, раскраска компаньона или кристалл обратно.</p>
      {odds.length > 0 && <CaseOdds rewards={odds} />}
      <p>Если все три раскраски уже получены, вместо новой выпадет 1 500 монет.</p>
      <button type="button" className="ah-btn gold" disabled={busy || !caseStorageKey || (!caseAttempt && (!data || data.balance < 2))} onClick={openCase}>{busy ? 'Открываем…' : caseAttempt ? 'Продолжить открытие' : 'Открыть за 2 ◆'}</button>
      {caseAttempt && !reeling && <p>Восстановим незавершённое открытие. Повторного списания за тот же кейс не будет.</p>}
      {!caseAttempt && data && data.balance < 2 && <p>Нужно 2 ◆, у тебя {data.balance}.</p>}
      {won && reeling && <PrizeDialog variant="case" title={shownPrize ? 'Твой приз' : 'Кристальный кейс'}
        onClose={shownPrize ? closeCasePrize : () => setShownPrize(true)}>
        <CaseReelOpening variant="legend" poolKey="crystal" prize={crystalPrize(won)} shown={shownPrize} onPrize={() => setShownPrize(true)}
          balance={<>Кристаллов: {won.crystals_total} ◆</>}>
          <button className="cr5-btn" onClick={closeCasePrize}>Забрать</button>
        </CaseReelOpening>
      </PrizeDialog>}
      {won && !reeling && <p role="status"><b>Выпало: {won.prize_label}</b>{won.crystals_gained ? ' (кристалл вернулся)' : ''}</p>}
    </section>
    <section className="crystal-block"><h2>На что потратить</h2>
      <ul>
        <li><span>Магазин: золотой облик компаньона</span><b>5 ◆</b></li>
        <li><span>Магазин: золотая рамка карточки</span><b>4 ◆</b></li>
        <li><span>Магазин: анимированные рамки AURORA / PULSE / FROST</span><b>6–8 ◆</b></li>
        <li><span>Магазин: бустер ×1,5 XP на 24 часа</span><b>3 ◆</b></li>
        <li><span>Магазин: титул «Легенда ASA», эмоция «Сирена»</span><b>3 ◆ / 2 ◆</b></li>
        <li><span>Магазин: корона для компаньона</span><b>3 ◆</b></li>
        <li><span>Магазин: сцена «Космос» для компаньона</span><b>2 ◆</b></li>
        <li><span>Royal Pass: платная дорожка сезонного пасса</span><b>3 ◆</b></li>
        <li><span>Кристальный кейс</span><b>2 ◆</b></li>
        <li><span>Лига: отдохнуть сразу, команда снова на полной энергии</span><b>{data?.refill_cost ?? 2} ◆</b></li>
      </ul>
      <p>Товары за кристаллы лежат в магазине во вкладках «Оформление» и «Компаньон» — они не продаются за монеты.</p>
    </section>
    {data && data.history.length > 0 && <section className="crystal-block"><h2>История</h2>
      <ul>{data.history.map((h, i) => <li key={i}><span>{h.reason}</span><b>{h.delta > 0 ? `+${h.delta}` : h.delta} ◆</b></li>)}</ul></section>}
  </div>;
}

// The crystal case's answer in the shape the case opening draws (PrizeResult). Kept per answer, so the opening sees
// one prize object from the tap to the end.
const crystalPrizes = new WeakMap<CrystalCaseResult, PrizeResult>();
function crystalPrize(won: CrystalCaseResult): PrizeResult {
  let p = crystalPrizes.get(won);
  if (!p) {
    p = { ...won, ok: true, prize_key: won.prize_key ?? (won.card ? 'card_epic' : won.skin ? 'skin' : won.crystals_gained ? 'crystal_1' : `coins_${won.coins_gained}`),
      prize_tier: won.prize_tier, prize_label: won.prize_label, prize_emoji: '', coins_gained: won.coins_gained, xp_gained: 0,
      coins_total: won.coins_total ?? 0, case_key: 'crystal' };
    crystalPrizes.set(won, p);
  }
  return p;
}
