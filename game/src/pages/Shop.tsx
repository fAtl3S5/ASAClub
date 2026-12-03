import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import type { IconTone } from '../components/Icon3D';
import { api, type ShopItem, type UserProfile } from '../api/client';
import SportHeader from '../components/SportHeader';
import ShopDialog from '../components/shop/ShopDialog';
import Collection from '../components/shop/Collection';
import PetCollection from '../components/shop/PetCollection';
import PurchaseHistory from '../components/shop/PurchaseHistory';
import StoreExtras from '../components/shop/StoreExtras';
import { CoinBurst, emitCoinBurst, useAnimatedNumber } from '../components/shop/shopFx';
import '../shop.css';
import '../asa-hut-theme.css';
import '../hut-rewards.css';
import '../shop-mobile.css';

const CharitySection = lazy(() => import('../components/shop/CharitySection'));
const tabs = [
  { key: 'store', title: 'Витрина', icon: 'shop', tone: 'ice' },
  { key: 'style', title: 'Оформление', icon: 'spark', tone: 'violet' },
  { key: 'pet', title: 'Компаньон', icon: 'ai', tone: 'ice' },
  { key: 'good', title: 'Добрые дела', icon: 'heart', tone: 'coral' },
] as const;
type Tab = typeof tabs[number]['key'];
const cleanTitle = (text: string) => text.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\u200d\ufe0f\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/\s+/g, ' ').trim();
const amount = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const consultTypes = ['video_review', 'anon_question', 'rehab', 'psychologist', 'consultation', 'expert'];
const serviceCopy: Record<string, string> = { video_review: '+1 разбор игрового видео', anon_question: '+1 анонимный вопрос', rehab: '+1 обращение к реабилитологу', psychologist: '+1 обращение к психологу', consultation: '+1 обращение к специалисту', expert: '+1 экспертная консультация', streak_freeze: 'Серия не сгорит 24 часа', title: 'Подпись под именем в профиле', profile_cover: 'Стандартные фоны профиля' };
// One icon and tone per kind of service; gold is kept for prices only.
const serviceLook: Record<string, { icon: string; tone: IconTone }> = {
  streak_freeze: { icon: 'snow', tone: 'ice' },
  video_review: { icon: 'video', tone: 'violet' },
  anon_question: { icon: 'anon', tone: 'violet' },
  rehab: { icon: 'rehab', tone: 'coral' },
  psychologist: { icon: 'psych', tone: 'violet' },
  consultation: { icon: 'coach', tone: 'mint' },
  expert: { icon: 'health', tone: 'mint' },
  title: { icon: 'edit', tone: 'blue' },
  profile_cover: { icon: 'spark', tone: 'blue' },
};
const lookOf = (type: string) => serviceLook[type] || { icon: 'gift', tone: 'blue' as IconTone };
const days = (n: number) => { const a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'день' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'дня' : 'дней'); };

function externalLink(url: string) {
  try {
    const target = new URL(url);
    if (target.protocol !== 'https:') return;
    const tg = window.Telegram?.WebApp;
    if (tg && target.hostname === 't.me') tg.openTelegramLink(url);
    else if (tg) tg.openLink(url);
    else window.open(url, '_blank', 'noopener,noreferrer');
  } catch { /* Invalid configured links remain unavailable. */ }
}

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = tabs.find(item => item.key === params.get('tab'))?.key || 'store';
  const tabIndex = tabs.findIndex(item => item.key === tab);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const [selected, setSelected] = useState<ShopItem | null>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);
  const [revision, setRevision] = useState(0);
  const [bought, setBought] = useState<string | null>(null);
  const [hit, setHit] = useState(0);
  const guard = useRef(false);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const loadVersion = useRef(0);
  const wallet = useRef<HTMLSpanElement>(null);
  const boughtTimer = useRef<ReturnType<typeof setTimeout>>();
  const coins = useAnimatedNumber(user?.coins);
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    try { const [nextItems, nextUser] = await Promise.all([api.shopItems(), api.me()]); if (version !== loadVersion.current) return; setItems(nextItems); setUser(nextUser); setError(''); }
    catch (e) { if (version === loadVersion.current) setError(e instanceof Error ? e.message : 'Магазин недоступен'); }
    finally { if (version === loadVersion.current) setLoading(false); }
  }, []);
  useEffect(() => { void load(); return () => { loadVersion.current++; clearTimeout(boughtTimer.current); }; }, [load]);
  const changed = useCallback(() => { void load(); setRevision(value => value + 1); window.dispatchEvent(new Event('asa:player-changed')); }, [load]);
  async function purchase() {
    if (guard.current || !selected) return;
    guard.current = true; setBusy(true); setError('');
    const key = selected.item_key + ':' + title.trim();
    if (!intent.current || intent.current.key !== key) intent.current = { key, id: crypto.randomUUID() };
    try {
      const result = await api.buyItem(selected.item_key, { request_id: intent.current.id, ...(selected.purchase_type === 'title' ? { title_text: title.trim() } : {}) });
      const itemKey = selected.item_key;
      intent.current = null; setSelected(null);
      setNotice(result.action === 'streak_freeze' ? 'Стрик защищён на 24 часа.' : result.action === 'set_title' ? 'Подпись профиля обновлена.' : result.action === 'cover_set' ? 'Фоны открыты. Выбери фон в настройках профиля.' : result.action === 'premium_request' ? 'Заявка отправлена администратору.' : 'Покупка сохранена. Обращение добавлено к твоему лимиту.');
      setLink(result.action === 'open_link' ? result.link_url : null); changed();
      // the purchase moment: coins leave the card for the wallet and the card shows «Куплено» for a beat
      emitCoinBurst(() => document.querySelector(`[data-shop-item="${CSS.escape(itemKey)}"] .hr-price-btn`));
      setBought(itemKey); clearTimeout(boughtTimer.current); boughtTimer.current = setTimeout(() => setBought(null), 1900);
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось купить'); }
    finally { guard.current = false; setBusy(false); }
  }
  const services = items.filter(item => consultTypes.includes(item.purchase_type) || ['streak_freeze', 'title', 'profile_cover'].includes(item.purchase_type));
  // two short groups: what protects the streak / dresses the profile, and extra visits to specialists
  const order = ['streak_freeze', 'title', 'profile_cover'];
  const own = services.filter(item => order.includes(item.purchase_type)).sort((x, y) => order.indexOf(x.purchase_type) - order.indexOf(y.purchase_type));
  const experts = services.filter(item => consultTypes.includes(item.purchase_type));
  function changeTab(next: Tab) { setParams(next === 'store' ? {} : { tab: next }); setNotice(''); setLink(null); }
  function state(item: ShopItem) {
    const frozen = item.purchase_type === 'streak_freeze' && !!user?.streak_freeze_active;
    const owned = item.purchase_type === 'profile_cover' && !!user?.profile_cover;
    const cooldown = (!!item.next_available_at && new Date(item.next_available_at).getTime() > Date.now()) || (item.purchase_type === 'streak_freeze' && item.month_left === 0);
    const insufficient = !user || user.coins < item.price_coins;
    return { frozen, owned, cooldown, insufficient, done: bought === item.item_key };
  }
  function priceButton(item: ShopItem) {
    const { frozen, owned, cooldown, insufficient, done } = state(item);
    const name = cleanTitle(item.title);
    return <button className={'store-price hr-price-btn' + (done ? ' is-done' : frozen ? ' is-active' : owned ? ' is-owned' : '')} disabled={!!(frozen || owned || cooldown || insufficient || done)}
      onClick={() => { setSelected(item); setTitle(''); setError(''); }} aria-label={name + ': ' + (done ? 'куплено' : frozen ? 'уже активно' : owned ? 'куплено' : amount(item.price_coins) + ' монет')} title={insufficient && !frozen && !owned ? 'Недостаточно монет' : undefined}>
      {done ? <span key="done" className="hr-price-flip"><Icon name="tick" size={14} />Куплено</span>
        : frozen ? <><Icon name="tick" size={14} />Активно</> : owned ? <><Icon name="tick" size={14} />Куплено</>
        : <><b className="ah-num">{amount(item.price_coins)}</b>{insufficient ? <Icon name="lock" size={13} tone="steel" /> : <Icon name="coin" size={15} tone="gold" />}</>}
    </button>;
  }
  function serviceRow(item: ShopItem, index: number) {
    const look = lookOf(item.purchase_type); const { cooldown, done, owned, frozen } = state(item);
    const line = cooldown && item.next_available_at ? 'Снова доступно ' + new Date(item.next_available_at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
      : item.purchase_type === 'streak_freeze' ? (frozen ? 'Активна: один пропуск не сорвёт серию' : user?.streak_days ? `Серия ${days(user.streak_days)} не сгорит 24 ч` : serviceCopy[item.purchase_type]) + (item.month_left != null ? ` · в этом месяце осталось: ${item.month_left} из ${item.month_cap}` : '') : serviceCopy[item.purchase_type] || '';
    return <article className={'store-service hr-svc tone-' + look.tone + (done ? ' is-bought' : '') + (owned || frozen ? ' is-owned' : '') + (cooldown ? ' is-wait' : '')} key={item.item_key} data-shop-item={item.item_key} style={{ '--j': index } as CSSProperties}>
      <span className="hr-row-icon" aria-hidden="true"><Icon name={look.icon} size={22} tone={look.tone} /></span>
      <div className="hr-svc-copy"><h3>{cleanTitle(item.title)}</h3><p>{line}</p></div>
      {priceButton(item)}
    </article>;
  }
  return <div className="store-page asa-hut hr-page hr-shop"><SportHeader />
    <header className="hr-shop-head"><div className="hr-head-copy"><h1 className="ah-title">Магазин</h1></div>
      <div className="hr-shop-wallet"><Link to="/crystals" className="hr-donate" title="Донат: кристаллы за Telegram Stars"><Icon name="star" size={15} tone="gold" /><span>Донат</span></Link><span ref={wallet} key={hit} className={'hr-wallet' + (hit ? ' is-hit' : '')} title="Баланс монет"><Icon name="coin" size={18} tone="gold" /><b className="ah-num">{coins == null ? '—' : amount(coins)}</b></span>
        <button className="ah-back hr-history" title="Мои покупки" aria-label="Мои покупки" onClick={() => setHistory(true)}><Icon name="clock" size={17} tone="steel" /></button></div></header>
    <nav className="store-tabs ah-seg hr-shop-tabs" aria-label="Разделы магазина" style={{ '--tab': tabIndex } as CSSProperties}>
      {tabs.map(item => <button key={item.key} aria-current={tab === item.key ? 'page' : undefined} onClick={() => changeTab(item.key)}><Icon name={item.icon} size={18} tone={item.tone} /><span>{item.title}</span></button>)}
      <i className="hr-tab-ink" aria-hidden="true" />
    </nav>
    {error && !selected && <div className="hr-alert ah-error"><p role="alert">{error}</p><button className="ah-btn line" onClick={() => void load()}>Повторить</button></div>}
    {notice && <div className="hr-notice ah-ok" role="status"><Icon name="check" size={20} tone="mint" /><span>{notice}</span>{link && <button className="ah-btn line" onClick={() => externalLink(link)}>Перейти <Icon name="arrow" size={16} /></button>}<button className="hr-x" title="Закрыть сообщение" aria-label="Закрыть сообщение" onClick={() => setNotice('')}><Icon name="close" size={16} tone="steel" /></button></div>}
    <div className="hr-shop-stage" key={tab}>
      {tab === 'store' ? <>
        {loading && <p role="status" className="hr-loading">Загружаем предложения...</p>}
        {!loading && <StoreExtras onChanged={changed} revision={revision} />}
        {!loading && own.length > 0 && <section className="hr-shop-section" aria-labelledby="shop-own"><h2 id="shop-own" className="hr-group-title">Серия и профиль</h2><div className="store-services hr-list">{own.map(serviceRow)}</div></section>}
        {!loading && experts.length > 0 && <section className="hr-shop-section" aria-labelledby="shop-experts"><h2 id="shop-experts" className="hr-group-title">Специалисты сверх лимита</h2><div className="store-services hr-list">{experts.map(serviceRow)}</div></section>}
        {!loading && !services.length && <p className="ah-note">Новые предложения появятся после публикации администратором.</p>}
        <section className="hr-shop-section" aria-labelledby="shop-library"><h2 id="shop-library" className="hr-group-title">Библиотека</h2>
          <nav className="hr-list hr-shop-media" aria-label="Библиотека">
            <Link to="/books" className="hr-link-row"><span className="hr-row-icon" aria-hidden="true"><Icon name="books" size={22} tone="mint" /></span><span className="hr-svc-copy"><b>Книги</b><small>Каталог книг за монеты</small></span><Icon name="chevron" size={16} /></Link>
            <Link to="/films" className="hr-link-row"><span className="hr-row-icon" aria-hidden="true"><Icon name="films" size={22} tone="violet" /></span><span className="hr-svc-copy"><b>Фильмы</b><small>Каталог фильмов за монеты</small></span><Icon name="chevron" size={16} /></Link>
            <Link to="/materials" className="hr-link-row"><span className="hr-row-icon" aria-hidden="true"><Icon name="books" size={22} tone="ice" /></span><span className="hr-svc-copy"><b>Материалы</b><small>Видео, конспекты и подкасты от тренеров</small></span><Icon name="chevron" size={16} /></Link>
          </nav></section>
      </> : tab === 'good' ? <Suspense fallback={<p role="status" className="hr-loading">Загружаем инициативы...</p>}><CharitySection onChanged={changed} /></Suspense> : tab === 'pet' ? <PetCollection user={user} onChanged={changed} /> : <Collection mode="style" user={user} onChanged={changed} />}
    </div>
    {selected && <ShopDialog title={cleanTitle(selected.title)} busy={busy} onClose={() => setSelected(null)}>
      <div className="hr-buy-hero"><span className="hr-row-icon" aria-hidden="true"><Icon name={lookOf(selected.purchase_type).icon} size={22} tone={lookOf(selected.purchase_type).tone} /></span><p>{serviceCopy[selected.purchase_type]}</p></div>
      {selected.purchase_type === 'title' && <label className="store-label">Подпись<input autoFocus value={title} maxLength={32} onChange={event => setTitle(event.target.value)} placeholder="Твоя подпись" /></label>}
      <div className="store-receipt"><span>Стоимость</span><strong><Icon name="coin" size={15} tone="gold" />{amount(selected.price_coins)} ₳</strong><span>После покупки</span><strong><Icon name="wallet" size={15} tone="steel" />{amount((user?.coins || 0) - selected.price_coins)} ₳</strong></div>
      {error && <p className="store-error" role="alert">{error}</p>}
      <button className="store-primary ah-btn gold wide hr-sheen-btn" disabled={busy || (selected.purchase_type === 'title' && !title.trim())} onClick={() => void purchase()}>{busy ? 'Покупаем...' : 'Подтвердить покупку'}<Icon name="tick" size={17} /></button>
    </ShopDialog>}
    {history && <PurchaseHistory onClose={() => setHistory(false)} />}
    <CoinBurst target={wallet} onLand={() => setHit(n => n + 1)} />
  </div>;
}
