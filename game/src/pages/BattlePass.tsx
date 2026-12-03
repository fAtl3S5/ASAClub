import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CheckCheck, ChevronDown, Clock3, Crown, Gift, Info, LockKeyhole, Sparkles, Target, Zap } from 'lucide-react';
import { api, type RoyalClaim, type RoyalClaimAll, type RoyalLevel, type RoyalPassData, type RoyalRewardItem } from '../api/client';
import Icon from '../components/Icon';
import LockerDialog from '../components/locker/LockerDialog';
import { number, rewardItems, rewardTitle, RoyalRewardArt, RoyalRewardList, skinName } from '../components/royal-pass/RoyalRewardArt';
import { useBack } from '../lib/back';
import './battlepass.css';

type Track = 'free' | 'premium';
type Detail = { level: number; track: Track };
type Receipt = { title: string; items: RoyalRewardItem[] };
type Purchase = { season: string; cost: number; end?: string };
type Action = { kind: 'claim'; level: number; track: Track } | { kind: 'all' } | { kind: 'unlock'; purchase: Purchase };
const date = (iso: string, end = false) => new Date(new Date(iso).getTime() - (end ? 1 : 0)).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const days = (n: number) => n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'дня' : 'дней';
const getClaimed = (level: RoyalLevel, track: Track) => track === 'free' ? level.claimed : level.premium.claimed;

function actualItems(result: RoyalClaim | RoyalClaimAll): RoyalRewardItem[] {
  if ('items' in result && result.items) return result.items;
  if ('rewards' in result && result.rewards) return result.rewards.flatMap(reward => reward.items);
  const all = 'claimed_coins' in result;
  const items = rewardItems({ coins: all ? result.claimed_coins : result.coins, crystals: all ? result.claimed_crystals : result.crystals, card_rarity: null });
  for (const card of all ? result.cards : result.card ? [result.card] : []) items.push({ id: `card-${card.name}`, type: 'hockey_card', name: card.name, description: `Рейтинг ${card.rating}. Карта добавлена в коллекцию.`, amount: 1, rarity: card.rarity, rating_min: card.rating, rating_max: card.rating, destination: '/cardgame?tab=collection', destination_label: 'В коллекцию' });
  for (const skin of all ? result.skins : result.skin ? [result.skin] : []) items.push({ id: skin, type: 'skin', name: skinName(skin), description: 'Раскраска добавлена в гардероб компаньона.', amount: 1, destination: '/companion', destination_label: 'К компаньону' });
  return items;
}

function mergeItems(items: RoyalRewardItem[]) {
  const merged: RoyalRewardItem[] = [];
  for (const item of items) {
    const previous = merged.find(value => (item.type === 'coins' || item.type === 'crystals') && value.type === item.type && value.name === item.name && value.description === item.description);
    if (previous) previous.amount += item.amount; else merged.push({ ...item });
  }
  return merged;
}

export default function BattlePass() {
  const goBack = useBack('/play'), navigate = useNavigate();
  const [data, setData] = useState<RoyalPassData | null>(null);
  const [track, setTrack] = useState<Track>('free');
  const [view, setView] = useState<'available' | 'all'>('all');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false), [syncing, setSyncing] = useState(false), [needsSync, setNeedsSync] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null), [purchase, setPurchase] = useState<Purchase | null>(null), [receipt, setReceipt] = useState<Receipt | null>(null);
  const pending = useRef(false), alive = useRef(true), initialized = useRef(false), trackTop = useRef<HTMLDivElement>(null), lastRead = useRef(0), lastSeason = useRef('');
  const readEpoch = useRef(0), reading = useRef(false);

  const acceptFresh = useCallback((value: RoyalPassData) => {
    const changed = !!lastSeason.current && lastSeason.current !== value.season;
    setData(value); setNeedsSync(false); lastRead.current = Date.now(); lastSeason.current = value.season;
    if (changed) {
      setPurchase(null); setDetail(null); setPage(0); setView('all'); setError('');
      setNotice('Начался новый сезон Royal Pass. Уже полученные призы остаются у тебя. Платная дорожка открывается отдельно на каждый сезон.');
    }
    return changed;
  }, []);

  const load = useCallback(async () => {
    if (pending.current || reading.current) return;
    const epoch = ++readEpoch.current; reading.current = true;
    setSyncing(true); setError('');
    try {
      const value = await api.battlePass();
      if (!alive.current || epoch !== readEpoch.current) return;
      acceptFresh(value);
      if (!initialized.current) {
        const first = value.levels.find(level => level.reached && !level.claimed);
        setView(first ? 'available' : 'all');
        setPage(Math.floor(((first?.level ?? Math.max(1, value.level)) - 1) / 10)); initialized.current = true;
      }
    } catch (e) { if (alive.current && epoch === readEpoch.current) setError(e instanceof Error ? e.message : 'Не удалось загрузить награды.'); }
    finally { if (epoch === readEpoch.current) { reading.current = false; if (alive.current) setSyncing(false); } }
  }, [acceptFresh]);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, [load]);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState !== 'hidden' && Date.now() - lastRead.current > 60_000) void load(); };
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    const remaining = data?.season_ends_at ? new Date(data.season_ends_at).getTime() - (data.server_time ? new Date(data.server_time).getTime() : Date.now()) : null;
    // One boundary refresh, capped at the browser's maximum timeout. No polling while playing.
    const timer = remaining !== null && Number.isFinite(remaining) ? window.setTimeout(() => void load(), Math.min(2_147_000_000, remaining < 0 ? 60_000 : Math.max(250, remaining + 150))) : undefined;
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); if (timer !== undefined) clearTimeout(timer); };
  }, [data?.season_ends_at, data?.server_time, load]);

  async function act(action: Action) {
    if (pending.current || !data || needsSync) return;
    const before = data;
    if (action.kind === 'unlock' && (action.purchase.season !== data.season || action.purchase.cost !== data.premium.cost)) {
      setPurchase(null); setError('Условия сезона обновились. Проверь новую дату и стоимость.'); return;
    }
    pending.current = true; ++readEpoch.current; reading.current = false; setSyncing(false); setBusy(true); setError(''); setNotice('');
    let confirmed = false;
    try {
      if (action.kind === 'unlock') {
        await api.bpUnlock(before.season); confirmed = true;
        if (!alive.current) return;
        setData(value => value && ({ ...value, premium: { ...value.premium, unlocked: true, crystals: Math.max(0, value.premium.crystals - (value.premium.unlocked ? 0 : value.premium.cost)) } }));
        setPurchase(null); setTrack('premium'); setView(before.level > 0 ? 'available' : 'all'); setNotice('Платный Royal Pass открыт. Награды за уже пройденные уровни готовы к получению.');
      } else {
        const result = action.kind === 'all' ? await api.bpClaimAll(before.season) : await api.bpClaim(action.level, action.track, before.season);
        confirmed = true;
        if (!alive.current) return;
        setDetail(null);
        const items = mergeItems(actualItems(result));
        if (items.length) setReceipt({ title: action.kind === 'all' ? 'Твои награды получены!' : `Награда уровня ${action.level} получена!`, items });
        else setNotice('Все доступные награды уже получены. Статус обновлён.');
        setData(value => value && ({ ...value, levels: value.levels.map(level => {
          const free = action.kind === 'all' ? level.reached : action.track === 'free' && action.level === level.level;
          const paid = action.kind === 'all' ? level.reached && value.premium.unlocked : action.track === 'premium' && action.level === level.level;
          return { ...level, claimed: level.claimed || free, premium: { ...level.premium, claimed: level.premium.claimed || paid } };
        }), claimable: action.kind === 'all' ? 0 : Math.max(0, value.claimable - 1) }));
      }
      const fresh = await api.battlePass();
      if (alive.current) acceptFresh(fresh);
    } catch (e) {
      if (!alive.current) return;
      // A dropped response is not a failed transaction. Read authoritative state before allowing another tap.
      try {
        const fresh = await api.battlePass();
        if (!alive.current) return;
        const seasonChanged = acceptFresh(fresh);
        if (seasonChanged || fresh.season !== before.season) return;
        const changed = before.season === fresh.season && (action.kind === 'unlock' ? fresh.premium.unlocked : action.kind === 'claim'
          ? !!fresh.levels.find(level => level.level === action.level && getClaimed(level, action.track))
          : fresh.levels.some(level => { const old = before.levels.find(value => value.level === level.level); return old && ((!old.claimed && level.claimed) || (!old.premium.claimed && level.premium.claimed)); }));
        if (confirmed || changed) {
          setDetail(null); setPurchase(null);
          setNotice(action.kind === 'unlock' ? 'Платный пасс открыт — статус подтверждён сервером.' : 'Награда уже зачислена. Проверь баланс и коллекцию: статус получения подтверждён сервером.');
          if (action.kind === 'unlock') setTrack('premium');
        } else {
          setError(e instanceof Error ? e.message : 'Не удалось выполнить действие. Попробуй ещё раз.');
          if (fresh.season !== before.season) { setPurchase(null); setDetail(null); setPage(0); }
        }
      } catch {
        setNeedsSync(true); setPurchase(null);
        setError(confirmed ? `${action.kind === 'unlock' ? 'Покупка выполнена' : 'Награда выдана'}, но свежий баланс пока не загрузился. Обнови статус перед следующим действием.` : 'Связь прервалась. Сначала обнови статус: награда уже могла поступить на твой счёт.');
      }
    } finally { pending.current = false; if (alive.current) setBusy(false); }
  }

  const closeDetail = () => { if (!pending.current) setDetail(null); };
  const buy = () => { if (!data || pending.current) return; setDetail(null); setPurchase({ season: data.season, cost: data.premium.cost, end: data.season_ends_at }); };
  const jump = (level: number) => { setView('all'); setPage(Math.floor((level - 1) / 10)); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`rp-level-${level}`)?.scrollIntoView({ block: 'start', behavior: 'auto' }))); };
  const selectTrack = (value: Track) => { setTrack(value); setView(data?.levels.some(level => level.reached && !getClaimed(level, value) && (value === 'free' || data.premium.unlocked)) ? 'available' : 'all'); };

  if (!data) return <main className="bp-page rp-page">
    <header className="bp-head"><button className="bp-back" type="button" aria-label="Назад" onClick={goBack}><ArrowLeft size={20} /></button><h1>Royal Pass</h1></header>
    {error ? <div className="rp-error" role="alert"><p>{error}</p><button className="rp-button secondary" type="button" disabled={syncing} onClick={() => void load()}>Повторить загрузку</button></div> : <section className="rp-loading" role="status"><Crown size={44} /><b>Открываем награды сезона…</b><span>Готовим твой Royal Pass</span></section>}
  </main>;

  const { premium } = data;
  const currentThreshold = data.levels.find(level => level.level === data.level)?.threshold ?? 0;
  const pct = data.next_at ? Math.max(0, Math.min(100, ((data.points - currentThreshold) / Math.max(1, data.next_at - currentThreshold)) * 100)) : 100;
  const canBuy = premium.crystals >= premium.cost, disabled = busy || syncing || needsSync;
  const ready = data.levels.filter(level => level.reached && !getClaimed(level, track) && (track === 'free' || premium.unlocked));
  const nextLevel = data.levels.find(level => !level.reached);
  const selected = detail && data.levels.find(level => level.level === detail.level);
  const selectedClaimed = selected && detail ? getClaimed(selected, detail.track) : false;
  const selectedPrevious = selected && detail ? (detail.track === 'free' ? selected.claimed_previous_reward : selected.premium.claimed_previous_reward) : false;
  const selectedReady = selected?.reached && !selectedClaimed && (detail?.track === 'free' || premium.unlocked);
  const selectedItems = selected && detail ? rewardItems(detail.track === 'free' ? selected : selected.premium) : [];
  const premiumSummary = data.summary?.premium ?? data.levels.reduce((total, level) => ({ coins: total.coins + level.premium.coins, crystals: total.crystals + level.premium.crystals, cards: total.cards + Number(!!level.premium.card_rarity), cosmetics: total.cosmetics + Number(!!level.premium.skin) }), { coins: 0, crystals: 0, cards: 0, cosmetics: 0 });
  const destinations = receipt ? [...new Map(receipt.items.filter(item => item.destination?.startsWith('/') && !item.destination.startsWith('//') && item.destination_label).map(item => [item.destination, item])).values()] : [];

  return <main className="bp-page rp-page">
    <header className="bp-head">
      <button type="button" className="bp-back" aria-label="Назад" onClick={goBack}><ArrowLeft size={20} /></button>
      <h1>Royal Pass</h1><span className={`rp-access${premium.unlocked ? ' premium' : ''}`}>{premium.unlocked ? <Crown size={13} /> : <Gift size={13} />}{premium.unlocked ? 'Платный открыт' : 'Бесплатный'}</span>
    </header>

    <section className="rp-season-hero" aria-label="Текущий сезон Royal Pass">
      <div className="rp-season-copy"><span className="rp-eyebrow">СЕЗОН НА 3 МЕСЯЦА</span><h2>Твой сезон.<br />Твои награды.</h2><p>{data.season_title || 'Royal Season'}</p>
        {data.days_remaining !== undefined && <span className="rp-countdown"><Clock3 size={13} />Осталось {data.days_remaining} {days(data.days_remaining)}</span>}
      </div>
      <img className="rp-season-art" src="/assets/royal-pass/royal-season-hero.webp" alt="" width="640" height="640" decoding="async" />
      {data.season_starts_at && data.season_ends_at && <div className="rp-season-dates">{date(data.season_starts_at)} — {date(data.season_ends_at, true)} <span>UTC</span></div>}
    </section>

    <section className="rp-progress-panel" aria-label="Твой прогресс">
      <div className="rp-level-badge"><span>УРОВЕНЬ</span><b>{data.level}</b></div>
      <div className="rp-progress-copy"><div><b>{data.level === data.max_level ? 'Все уровни открыты!' : `Уровень ${data.level} из ${data.max_level}`}</b><span>{number(data.points)} XP</span></div>
        <div className="bp-bar" role="progressbar" aria-label="Опыт до следующего уровня" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><i style={{ width: `${pct}%` }} /></div>
        <small>{data.next_at ? <>Ещё <b>{number(Math.max(0, data.next_at - data.points))} XP</b> до уровня {data.level + 1}</> : 'Забери оставшиеся награды до конца сезона'}</small>
      </div>
    </section>

    <details className="rp-guide"><summary><Info size={16} /><span>Как получить награды</span><ChevronDown size={16} /></summary><div>
      <ol><li><span>1</span><p><b>Получай опыт XP</b>Играй и выполняй активности ASA, за которые начисляется XP.</p></li><li><span>2</span><p><b>Открывай уровни</b>Опыт текущего сезона автоматически заполняет пасс.</p></li><li><span>3</span><p><b>Забирай призы</b>Нажми «Забрать» на уровне или получи всё одной кнопкой.</p></li></ol>
      <p className="rp-reset-note">Каждые 3 месяца автоматически начинается новый сезон: уровень и платный доступ обновляются. Уже полученные монеты, карты и предметы остаются у тебя. Незабранные награды нужно получить до окончания сезона.</p>
    </div></details>

    {data.claimable > 0 && <button className="rp-button rp-claim-all" type="button" disabled={disabled} onClick={() => void act({ kind: 'all' })}><Gift size={19} /><span>{busy ? 'Получаем…' : `Забрать все награды · ${data.claimable}`}</span><ArrowRight size={17} /></button>}
    {notice && <div className="rp-notice" role="status"><CheckCheck size={18} /><span>{notice}</span></div>}
    {error && <div className="rp-error" role="alert"><p>{error}</p><button className="rp-button secondary" type="button" disabled={busy || syncing} onClick={() => void load()}>{syncing ? 'Обновляем…' : 'Обновить статус'}</button></div>}

    <div className="rp-track-top" ref={trackTop}>
      <div className="rp-tabs" role="tablist" aria-label="Дорожка наград" onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); const next = track === 'free' ? 'premium' : 'free'; selectTrack(next); document.getElementById(`rp-${next}-tab`)?.focus(); } }}>
        <button id="rp-free-tab" role="tab" type="button" aria-selected={track === 'free'} aria-controls="rp-level-panel" onClick={() => selectTrack('free')}><Gift size={17} /><span>Бесплатный<small>Доступен каждому</small></span></button>
        <button id="rp-premium-tab" role="tab" type="button" aria-selected={track === 'premium'} aria-controls="rp-level-panel" onClick={() => selectTrack('premium')}><Crown size={18} /><span>Платный<small>{premium.unlocked ? 'Доступ открыт' : 'Больше наград'}</small></span></button>
      </div>
      <div className="rp-level-navigation">
        <div className="rp-view-options"><button type="button" aria-pressed={view === 'available'} onClick={() => setView('available')}>К получению · {ready.length}</button><button type="button" aria-pressed={view === 'all'} onClick={() => setView('all')}>Все уровни</button>{view === 'all' && <button type="button" aria-label="К моему уровню" onClick={() => jump(Math.max(1, data.level))}><Target size={17} /></button>}</div>
        {view === 'all' && <nav aria-label="Уровни Royal Pass">{Array.from({ length: Math.ceil(data.max_level / 10) }, (_, index) => <button type="button" key={index} aria-current={page === index ? 'page' : undefined} onClick={() => setPage(index)}>{index * 10 + 1}–{Math.min(data.max_level, index * 10 + 10)}{data.level > index * 10 && data.level <= index * 10 + 10 && <span className="rp-page-dot" />}</button>)}</nav>}
      </div>
    </div>

    <section id="rp-level-panel" role="tabpanel" aria-labelledby={`rp-${track}-tab`} className={`rp-level-panel ${track}`}>
      {track === 'premium' && <section className={`rp-premium-offer${premium.unlocked ? ' unlocked' : ''}`}>
        <div className="rp-offer-head"><Crown size={23} /><div><h2>{premium.unlocked ? 'Платная дорожка открыта' : 'Больше за каждый уровень'}</h2><p>{premium.unlocked ? 'Дополнительные награды за тот же опыт' : 'Одна покупка на текущий сезон'}</p></div></div>
        <div className="rp-totals"><span><Icon name="coin" size={21} /><b>{number(premiumSummary.coins)}</b><small>монет</small></span><span><Icon name="gem" size={22} /><b>{premiumSummary.crystals}</b><small>кристаллов</small></span><span><Icon name="cards" size={22} /><b>{premiumSummary.cards}</b><small>карт</small></span><span><Sparkles size={21} /><b>{premiumSummary.cosmetics}</b><small>раскраски</small></span></div>
        {!premium.unlocked && <button className="rp-button gold" type="button" disabled={disabled} onClick={buy}>Открыть платный пасс<Icon name="gem" size={19} /><b>{premium.cost}</b></button>}
        <small>{premium.unlocked ? 'Призы выдаются после достижения уровней и нажатия «Забрать».' : 'Награды за уже пройденные уровни тоже станут доступны.'}</small>
      </section>}
      <div className="rp-list-caption"><b>{track === 'free' ? 'Бесплатные награды' : 'Платные награды'}</b><span>{ready.length ? `Готово: ${ready.length}` : nextLevel ? `Следующий — ${nextLevel.level} ур.` : 'Сезон пройден'}</span></div>
      <ol className="rp-levels" start={page * 10 + 1}>
        {(view === 'available' ? ready : data.levels.slice(page * 10, page * 10 + 10)).map(level => {
          const claimed = getClaimed(level, track), locked = track === 'premium' && !premium.unlocked;
          const isReady = level.reached && !claimed && !locked;
          const previous = track === 'free' ? level.claimed_previous_reward : level.premium.claimed_previous_reward;
          const items = rewardItems(track === 'free' ? level : level.premium);
          const featured = items.find(item => item.type === 'hockey_card' || item.type === 'legacy_card') ?? items.find(item => item.type === 'skin') ?? items.find(item => item.type === 'crystals') ?? items[0];
          const others = items.filter(item => item !== featured);
          return <li id={`rp-level-${level.level}`} key={`${track}-${level.level}`} className={`rp-level${claimed ? ' claimed' : isReady ? ' ready' : ''}${level.level % 5 === 0 ? ' milestone' : ''}`} aria-label={`${track === 'free' ? 'Бесплатный' : 'Платный'} пасс, уровень ${level.level}`}>
            <div className="rp-level-top"><span className="rp-level-number">{level.level}<small>уровень</small></span><span className={`rp-level-status${isReady ? ' is-ready' : ''}`}>{claimed ? <><CheckCheck size={14} />Получено</> : isReady ? <><Gift size={14} />Можно забрать</> : locked ? <><LockKeyhole size={13} />Нужен платный пасс</> : <><Zap size={13} />Ещё {number(Math.max(0, level.threshold - data.points))} XP</>}</span></div>
            {previous ? <div className="rp-previous-reward"><CheckCheck size={35} /><div><h3>Получено ранее</h3><p>Награда уже выдана по условиям прежней версии пасса.</p></div></div> : <>{featured && <div className="rp-featured-reward"><RoyalRewardArt item={featured} large /><div><small>{featured.type === 'hockey_card' || featured.type === 'legacy_card' ? 'КАРТА В КОЛЛЕКЦИЮ' : featured.type === 'skin' ? 'РАСКРАСКА КОМПАНЬОНА' : 'НАГРАДА УРОВНЯ'}</small><h3>{rewardTitle(featured)}</h3>{featured.rating_min && <span className="rp-rating-label">{featured.rating_min}{featured.rating_max && featured.rating_max !== featured.rating_min ? `–${featured.rating_max}` : ''} OVR · случайный игрок</span>}{featured.preview && <p>На рисунке пример карты</p>}{featured.type === 'skin' && <p>Остаётся после сезона</p>}</div></div>}
            {others.length > 0 && <RoyalRewardList items={others} />}</>}
            <div className="rp-level-actions"><button className="rp-detail-button" type="button" aria-label={`Подробнее о награде уровня ${level.level}`} onClick={() => setDetail({ level: level.level, track })}><Info size={15} />О награде</button>
              {isReady ? <button className={`rp-button${track === 'premium' ? ' gold' : ''}`} type="button" disabled={disabled} onClick={() => void act({ kind: 'claim', level: level.level, track })}>{busy ? 'Получаем…' : 'Забрать'}<Gift size={16} /></button>
                : locked ? <button className="rp-button secondary" type="button" disabled={disabled} onClick={buy}>Открыть пасс<Crown size={15} /></button>
                : <span className="rp-level-condition">{claimed ? <><Check size={14} />Уже твоё</> : <>{number(level.threshold)} XP за сезон</>}</span>}
            </div>
          </li>;
        })}
      </ol>
      {view === 'available' && !ready.length && <div className="rp-empty"><CheckCheck size={30} /><h3>Пока всё забрано</h3><p>{track === 'premium' && !premium.unlocked ? 'Открой платный пасс, чтобы получать награды второй дорожки.' : 'Следующие награды откроются с новыми уровнями. Продолжай зарабатывать XP.'}</p><button type="button" className="rp-button secondary" onClick={() => setView('all')}>Посмотреть будущие награды<ArrowRight size={15} /></button></div>}
      {view === 'all' && <div className="rp-pagination"><button className="rp-button secondary" type="button" disabled={page === 0} onClick={() => jump((page - 1) * 10 + 1)}><ArrowLeft size={15} />Назад</button><span>{page + 1} / {Math.ceil(data.max_level / 10)}</span><button className="rp-button secondary" type="button" disabled={(page + 1) * 10 >= data.max_level} onClick={() => jump((page + 1) * 10 + 1)}>Далее<ArrowRight size={15} /></button></div>}
    </section>

    {selected && detail && <LockerDialog title={`Награда · уровень ${selected.level}`} subtitle={detail.track === 'free' ? 'Бесплатная дорожка' : 'Платная дорожка'} onClose={closeDetail} className="rp-dialog" footer={selectedReady ? <button className="rp-button gold" type="button" disabled={disabled} onClick={() => void act({ kind: 'claim', level: selected.level, track: detail.track })}>{busy ? 'Получаем…' : 'Забрать награду'}<Gift size={18} /></button> : !premium.unlocked && detail.track === 'premium' ? <button className="rp-button gold" type="button" disabled={disabled} onClick={buy}>Открыть платный пасс<Crown size={18} /></button> : <button className="rp-button secondary" type="button" onClick={closeDetail}>Понятно</button>}>
      {selectedPrevious ? <div className="rp-detail-note"><CheckCheck size={24} /><p>Награда этого уровня уже выдана по условиям прежней версии Royal Pass. Она остаётся у тебя; повторно получить обновлённый набор за этот уровень нельзя.</p></div> : <><RoyalRewardList items={selectedItems} detailed />
      {selectedItems.some(item => item.fallback_coins) && <div className="rp-detail-note"><Info size={17} /><p>{selectedItems.filter(item => item.fallback_coins).map(item => <span key={item.id}>{item.fallback_description || `${item.type === 'skin' ? 'Если раскраска уже есть' : 'Если все карты этого диапазона уже собраны или недоступны'}: ${number(item.fallback_coins!)} монет взамен.`} </span>)}</p></div>}
      {selectedItems.some(item => item.type === 'skin') && <p className="rp-dialog-note">Это раскраска компаньона. Чтобы её надеть, нужен компаньон из магазина.</p>}</>}
      <div className="rp-detail-note"><Target size={18} /><p>{selectedClaimed ? 'Эта награда уже выдана.' : selected.reached ? 'Уровень достигнут. Нажми «Забрать», чтобы получить награду.' : `Нужно ${number(selected.threshold)} XP за сезон. Осталось ${number(Math.max(0, selected.threshold - data.points))} XP.`}</p></div>
      {error && <div className="rp-error" role="alert"><p>{error}</p><button className="rp-button secondary" type="button" disabled={busy || syncing} onClick={() => void load()}>{syncing ? 'Обновляем…' : 'Обновить статус'}</button></div>}
    </LockerDialog>}

    {purchase && <LockerDialog title="Открыть платный Royal Pass" subtitle="Дополнительная дорожка текущего сезона" className="rp-dialog" onClose={() => { if (!pending.current) setPurchase(null); }} footer={<><div className="rp-purchase-balance"><span>На твоём балансе</span><b><Icon name="gem" size={20} />{premium.crystals}</b></div><button type="button" className="rp-button gold" disabled={disabled || !canBuy} onClick={() => void act({ kind: 'unlock', purchase })}>{busy ? 'Открываем…' : 'Купить за'}<Icon name="gem" size={20} /><b>{purchase.cost}</b><span>кристалла</span></button>{!canBuy && <p className="rp-insufficient">Не хватает {purchase.cost - premium.crystals} кристаллов. Их можно заработать в игре и на бесплатной дорожке.</p>}</>}>
      <div className="rp-purchase-heading"><img src="/assets/royal-pass/royal-season-hero.webp" alt="" /><div><Crown size={22} /><h3>Все награды<br />платной дорожки</h3><p>Открывай их за тот же опыт XP</p></div></div>
      <div className="rp-purchase-totals"><span><Icon name="coin" size={24} /><b>{number(premiumSummary.coins)} монет</b></span><span><Icon name="gem" size={24} /><b>{premiumSummary.crystals} кристаллов</b></span><span><Icon name="cards" size={24} /><b>{premiumSummary.cards} карт игроков</b></span><span><Sparkles size={23} /><b>{premiumSummary.cosmetics} раскраски компаньона</b></span></div>
      <div className="rp-detail-note"><Clock3 size={18} /><p>{purchase.end ? <>Доступ действует <b>до {date(purchase.end, true)} включительно (UTC)</b>.</> : 'Доступ действует до конца текущего сезона.'} Это оставшаяся часть общего трёхмесячного сезона. Автоматического списания в следующем сезоне нет.</p></div>
      <p className="rp-dialog-note">Покупка открывает дорожку, а не выдаёт все призы сразу. Зарабатывай XP и забирай награды уровней. За уже открытые уровни можно забрать их сразу. Полученные призы остаются у тебя навсегда.</p>
      {error && <p className="rp-error" role="alert">{error}</p>}
    </LockerDialog>}

    {receipt && <LockerDialog title={receipt.title} subtitle="Всё уже добавлено на твой аккаунт" className="rp-dialog rp-receipt-dialog" onClose={() => setReceipt(null)} footer={<button type="button" className="rp-button gold" onClick={() => setReceipt(null)}>Отлично!<CheckCheck size={19} /></button>}>
      <div className="rp-received-seal" aria-hidden="true"><Gift size={34} /><Sparkles size={18} /><Check size={17} /></div>
      <RoyalRewardList items={receipt.items} detailed />
      {destinations.length > 0 && <div className="rp-destination-links">{destinations.map(item => <button className="rp-button secondary" type="button" key={item.destination} onClick={() => { setReceipt(null); navigate(item.destination!); }}>{item.destination_label}<ArrowRight size={16} /></button>)}</div>}
    </LockerDialog>}
  </main>;
}
