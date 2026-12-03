import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Check, CheckCheck, Clapperboard, Coins,
  Headphones, Library, LoaderCircle, RefreshCw, Search, Send, ShieldCheck,
  ShoppingBag, Wallet, X } from 'lucide-react';
import { api } from '../api/client';
import './media-store.css';

interface MediaItem {
  id: number;
  title: string;
  price_coins: number;
  owned: boolean;
  has_audio?: boolean;
  description?: string | null;
}

interface Catalog {
  kind: 'books' | 'films';
  list: () => Promise<MediaItem[]>;
  buy: (id: number) => Promise<{ ok: boolean; price_paid: number; coins_left: number }>;
  send: (id: number) => Promise<{ ok: boolean; sent: boolean }>;
}

const money = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 20 });
const message = (error: unknown) => error instanceof Error ? error.message : 'Не удалось выполнить запрос.';

function PurchaseDialog({ item, balance, busy, onClose, onConfirm }: {
  item: MediaItem; balance: number | null; busy: boolean; onClose: () => void; onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const insufficient = balance !== null && balance < item.price_coins;
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    node.showModal();
    cancel.current?.focus();
    return () => {
      node.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  return createPortal(<dialog ref={dialog} className="media-confirm" aria-labelledby="media-confirm-title"
    aria-describedby="media-confirm-item" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <header>
      <ShieldCheck size={24} aria-hidden="true" />
      <h2 id="media-confirm-title">Подтвердить покупку</h2>
      <button type="button" className="media-icon" aria-label="Закрыть" title="Закрыть" disabled={busy} onClick={onClose}><X size={20} /></button>
    </header>
    <p id="media-confirm-item" className="media-confirm-name">{item.title}</p>
    <dl className="media-receipt">
      <div><dt>Стоимость</dt><dd>{money(item.price_coins)} ₳</dd></div>
      <div><dt>Ваш баланс</dt><dd>{balance === null ? 'Обновляем...' : `${money(balance)} ₳`}</dd></div>
    </dl>
    {insufficient && !busy && <p className="media-insufficient" role="status">Не хватает {money(item.price_coins - (balance ?? 0))} ₳</p>}
    <footer>
      <button ref={cancel} type="button" className="media-button media-secondary" disabled={busy} onClick={onClose}>Отмена</button>
      <button type="button" className="media-button media-primary" disabled={busy || insufficient || balance === null} onClick={onConfirm}>
        {busy ? <LoaderCircle className="media-spin" size={18} /> : <ShoppingBag size={18} />}
        {busy ? 'Покупаем...' : `Купить за ${money(item.price_coins)} ₳`}
      </button>
    </footer>
    <p className="media-confirm-status" role="status">{busy ? 'Ожидаем подтверждение сервера' : 'Оплата монетами ASA'}</p>
  </dialog>, document.body);
}

export default function MediaStore({ catalog }: { catalog: Catalog }) {
  const isBook = catalog.kind === 'books';
  const FormatIcon = isBook ? BookOpen : Clapperboard;
  const [items, setItems] = useState<MediaItem[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [synced, setSynced] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [view, setView] = useState<'catalog' | 'owned'>('catalog');
  const [query, setQuery] = useState('');
  const [audioOnly, setAudioOnly] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [busy, setBusy] = useState<{ id: number; type: 'buy' | 'send' } | null>(null);
  const flight = useRef(false);
  const refreshingRef = useRef(false);
  const mounted = useRef(false);
  const generation = useRef(0);

  async function refresh() {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    const current = generation.current;
    setRefreshing(true);
    setSynced(false);
    setLoadError('');
    const [list, profile] = await Promise.allSettled([catalog.list(), api.me()]);
    if (!mounted.current || current !== generation.current) return;
    refreshingRef.current = false;
    if (list.status === 'fulfilled') { setItems(list.value); setLoaded(true); }
    if (profile.status === 'fulfilled' && Number.isFinite(profile.value?.coins)) setBalance(profile.value.coins);
    else setBalance(null);
    const errors = [];
    if (list.status === 'rejected') errors.push(`Каталог не обновлён. ${message(list.reason)}`);
    if (profile.status === 'rejected' || !Number.isFinite(profile.value?.coins)) errors.push('Баланс не обновлён. Покупки временно недоступны.');
    setLoadError(errors.join(' '));
    setSynced(errors.length === 0);
    setRefreshing(false);
  }

  useEffect(() => {
    mounted.current = true;
    refreshingRef.current = false;
    void refresh();
    return () => { mounted.current = false; generation.current += 1; };
  }, [catalog]);

  async function buy() {
    if (!selected || flight.current || refreshingRef.current || !synced || balance === null || balance < selected.price_coins) return;
    const item = selected;
    flight.current = true;
    setBusy({ id: item.id, type: 'buy' });
    setActionError('');
    setNotice('');
    try {
      const result = await catalog.buy(item.id);
      if (!result?.ok) throw new Error('Сервер не подтвердил покупку.');
      if (!mounted.current) return;
      setItems(previous => previous.map(row => row.id === item.id ? { ...row, owned: true } : row));
      setNotice(`«${item.title}» теперь в библиотеке. Покупка подтверждена.`);
    } catch (error) {
      if (mounted.current) setActionError(`Покупка не подтверждена. ${message(error)}`);
    } finally {
      // A failed response can still follow a committed purchase. Never retry a POST automatically.
      if (mounted.current) {
        setBalance(null);
        await refresh();
        if (mounted.current) { setBusy(null); setSelected(null); }
      }
      flight.current = false;
    }
  }

  async function send(item: MediaItem) {
    if (!item.owned || flight.current) return;
    flight.current = true;
    setBusy({ id: item.id, type: 'send' });
    setActionError('');
    setNotice('');
    try {
      const result = await catalog.send(item.id);
      if (!result?.ok || !result.sent) throw new Error('Сервер не подтвердил отправку.');
      if (mounted.current) setNotice(`«${item.title}»: сервер подтвердил отправку в Telegram.`);
    } catch (error) {
      if (mounted.current) setActionError(`Не удалось отправить материал. ${message(error)}`);
    } finally {
      flight.current = false;
      if (mounted.current) setBusy(null);
    }
  }

  const ownedCount = items.filter(item => item.owned).length;
  const visible = items.filter(item => (view !== 'owned' || item.owned)
    && (!audioOnly || item.has_audio)
    && `${item.title} ${item.description || ''}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));

  return <div className={`media-store media-store-${catalog.kind}`}>
    <header className="media-topbar">
      <Link to="/shop" className="media-back" aria-label="Назад в магазин"><ArrowLeft size={19} /><span>Магазин</span></Link>
      <div className="media-wallet" aria-label={`Баланс: ${balance === null ? 'неизвестен' : `${money(balance)} монет`}`}>
        <Wallet size={18} aria-hidden="true" /><span><small>Баланс</small><b>{balance === null ? 'Нет данных' : `${money(balance)} ₳`}</b></span>
      </div>
    </header>
    <section className="media-heading" aria-labelledby="media-title">
      <div className="media-category-mark" aria-hidden="true"><FormatIcon size={32} strokeWidth={1.5} /></div>
      <div><p className="media-kicker">Медиатека ASA</p><h1 id="media-title">{isBook ? 'Книги' : 'Фильмы'}</h1></div>
      <img className="media-brand" src="/brand/atlant-plate.svg" alt="ASA" width="48" height="48" />
    </section>
    <div className="media-toolbar">
      <div className="media-views" role="group" aria-label="Раздел каталога">
        <button type="button" aria-pressed={view === 'catalog'} onClick={() => setView('catalog')}><ShoppingBag size={17} />Каталог <span>{loaded ? items.length : '…'}</span></button>
        <button type="button" aria-pressed={view === 'owned'} onClick={() => setView('owned')}><Library size={17} />Моя библиотека <span>{loaded ? ownedCount : '…'}</span></button>
      </div>
      <div className="media-tools">
        <label className="media-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label={isBook ? 'Поиск книг' : 'Поиск фильмов'} placeholder="Поиск по названию" value={query} onChange={event => setQuery(event.target.value)} /></label>
        {isBook && <label className="media-audio"><input type="checkbox" checked={audioOnly} onChange={event => setAudioOnly(event.target.checked)} /><Headphones size={17} />С аудио</label>}
        <button type="button" className="media-icon" aria-label="Обновить каталог и баланс" title="Обновить каталог и баланс" disabled={refreshing || !!busy} onClick={() => void refresh()}><RefreshCw size={18} className={refreshing ? 'media-spin' : ''} /></button>
      </div>
    </div>
    <div className="media-feedback">
      {loadError && <div className="media-alert" role="alert"><p>{loadError}</p><button className="media-button media-secondary" disabled={refreshing || !!busy} onClick={() => void refresh()}><RefreshCw size={17} />Повторить загрузку</button></div>}
      {actionError && <div className="media-alert" role="alert"><p>{actionError}</p><button className="media-icon" aria-label="Скрыть сообщение об ошибке" title="Скрыть сообщение об ошибке" onClick={() => setActionError('')}><X size={18} /></button></div>}
      {notice && <div className="media-notice" role="status"><CheckCheck size={20} /><p>{notice}</p><button className="media-icon" aria-label="Скрыть уведомление" title="Скрыть уведомление" onClick={() => setNotice('')}><X size={18} /></button></div>}
    </div>
    {!loaded && refreshing ? <div className="media-state" role="status"><LoaderCircle size={30} className="media-spin" /><h2>Загружаем {isBook ? 'книги' : 'фильмы'}...</h2></div>
      : loaded && <section className="media-results" aria-label={view === 'owned' ? 'Моя библиотека' : 'Товары'} aria-busy={refreshing}>
        <div className="media-results-heading"><h2>{view === 'owned' ? 'Моя библиотека' : isBook ? 'Книжная полка' : 'Кинозал'}</h2><span aria-live="polite">{refreshing ? 'Обновляем...' : `${visible.length} из ${items.length}`}</span></div>
        {visible.length === 0 ? <div className="media-state"><Library size={32} /><h2>{query || audioOnly ? 'Ничего не найдено' : view === 'owned' ? 'В библиотеке пока пусто' : 'Каталог пополняется'}</h2>
          <p>{query || audioOnly ? 'Другой запрос может дать больше результатов.' : view === 'owned' ? 'Приобретённые материалы появятся здесь.' : 'Новые материалы появятся позже.'}</p>
          {(query || audioOnly) && <button className="media-button media-secondary" onClick={() => { setQuery(''); setAudioOnly(false); }}>Сбросить фильтры</button>}
          {view === 'owned' && !query && !audioOnly && <button className="media-button media-secondary" onClick={() => setView('catalog')}>Открыть каталог<ArrowUpRight size={18} /></button>}
        </div> : <div className="media-grid">{visible.map(item => <article key={item.id} className={`media-item${item.owned ? ' is-owned' : ''}`} data-item-id={item.id}>
          <div className="media-item-top"><FormatIcon className="media-format-icon" size={34} strokeWidth={1.5} aria-hidden="true" />
            <span className={`media-tag${item.owned ? ' media-tag-owned' : ''}`}>{item.owned ? <><Check size={14} />В библиотеке</> : isBook ? 'Книга' : 'Фильм'}</span>
          </div>
          <h3>{item.title}</h3>
          {item.description && <p className="media-description">{item.description}</p>}
          {isBook && <div className="media-formats">{item.has_audio ? <><Headphones size={16} />Есть аудиоверсия</> : <><BookOpen size={16} />Электронная книга</>}</div>}
          <div className="media-item-bottom"><div className="media-price">{item.owned ? <><Check size={17} /><span>Приобретено</span></> : <><Coins size={17} /><strong>{money(item.price_coins)} <small>₳</small></strong></>}</div>
            <button type="button" className={`media-button ${item.owned ? 'media-secondary' : 'media-primary'}`} disabled={!!busy || (!item.owned && (!synced || refreshing))}
              aria-label={`${item.owned ? (isBook ? 'Читать' : 'Смотреть') : 'Купить'}: ${item.title}`}
              onClick={() => { if (flight.current) return; if (item.owned) void send(item); else setSelected(item); }}>
              {busy?.id === item.id ? <LoaderCircle size={17} className="media-spin" /> : item.owned ? <Send size={17} /> : <ShoppingBag size={17} />}
              {busy?.id === item.id ? (busy.type === 'send' ? 'Отправляем...' : 'Покупаем...') : item.owned ? (isBook ? 'Читать' : 'Смотреть') : 'Купить'}
            </button>
          </div>
        </article>)}</div>}
      </section>}
    {selected && <PurchaseDialog item={selected} balance={balance} busy={busy?.type === 'buy'} onClose={() => { if (!flight.current) setSelected(null); }} onConfirm={() => void buy()} />}
  </div>;
}
