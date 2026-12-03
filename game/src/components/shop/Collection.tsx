import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Icon';
import type { IconTone } from '../Icon3D';
import type { UserProfile } from '../../api/client';
import { shopCollection, type AppearanceSlot, type CollectionProduct, type CollectionState } from '../../api/shopCollection';
import ShopDialog from './ShopDialog';
import { XpGem } from '../home/StatIcons';
import { emitCoinBurst } from './shopFx';
import { SceneBackdrop, rememberCelebration } from './ProfileAppearance';
import Celebration, { type CelebrationKind } from '../Celebration';
import Sticker from '../Sticker';
import './collection-extras.css';

const tones: Record<string, IconTone> = { ice: 'ice', storm: 'gold', aurora: 'mint' };
const days = (n: number) => { const a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'день' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'дня' : 'дней'); };

/** The heart on a product card: a wish is remembered on the server and shows up in the «Желания» block of the Витрина. */
export function WishHeart({ wished, busy, onToggle }: { wished: boolean; busy?: boolean; onToggle: () => void }) {
  return <button type="button" className={'hr-wish' + (wished ? ' is-on' : '')} disabled={busy} aria-pressed={wished} aria-label={wished ? 'Убрать из желаний' : 'В список желаний'} title={wished ? 'Убрать из желаний' : 'В список желаний'} onClick={onToggle}>
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" /></svg>
  </button>;
}

export default function Collection({ onChanged, user }: { mode: 'style'; onChanged: () => void; user: UserProfile | null }) {
  const [data, setData] = useState<CollectionState | null>(null);
  const [selected, setSelected] = useState<CollectionProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fresh, setFresh] = useState<string | null>(null);
  const [preview, setPreview] = useState<CelebrationKind | null>(null);
  const guard = useRef(false);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const version = useRef(0);
  const freshTimer = useRef<ReturnType<typeof setTimeout>>();
  const load = useCallback(async () => {
    const current = ++version.current;
    try { const next = await shopCollection.get(); if (current === version.current) { setData(next); setError(''); rememberCelebration(next.appearance.celebration_key); } }
    catch (e) { if (current === version.current) setError(e instanceof Error ? e.message : 'Коллекция недоступна'); }
  }, []);
  useEffect(() => { void load(); return () => { version.current++; clearTimeout(freshTimer.current); }; }, [load]);
  async function run(action: () => Promise<unknown>, message: string, after?: () => void) {
    if (guard.current) return;
    guard.current = true; setBusy(true); setError(''); setNotice('');
    try { await action(); setSelected(null); setNotice(message); after?.(); onChanged(); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось выполнить действие'); }
    finally { guard.current = false; setBusy(false); }
  }
  function buy() {
    if (!selected) return;
    if (!intent.current || intent.current.key !== selected.key) intent.current = { key: selected.key, id: crypto.randomUUID() };
    const id = intent.current.id, key = selected.key;
    void run(async () => { await shopCollection.buy(key, id); intent.current = null; }, 'Покупка добавлена в коллекцию. Теперь её можно выбрать.', () => {
      emitCoinBurst(() => document.querySelector(`[data-pack="${CSS.escape(key)}"] .hr-pack-act`));
      setFresh(key); clearTimeout(freshTimer.current); freshTimer.current = setTimeout(() => setFresh(null), 1900);
    });
  }
  async function wish(key: string) {
    if (!data) return;
    const wanted = !(data.wishlist || []).includes(key);
    try { const r = await shopCollection.wish(key, wanted); setData({ ...data, wishlist: r.wishlist }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить желание'); }
  }
  if (!data) return <div className="store-empty">{error ? <><p role="alert">{error}</p><button className="store-secondary" onClick={() => void load()}>Повторить</button></> : <p role="status">Загружаем коллекцию...</p>}</div>;
  const crystals = data.crystals ?? 0;
  const wishlist = data.wishlist || [];
  const products = data.products.filter(p => p.kind === 'pack');
  const frames = data.products.filter(p => p.kind === 'frame' && !p.season_info);
  const scenes = data.products.filter(p => p.kind === 'scene');
  const celebrations = data.products.filter(p => p.kind === 'celebration');
  const titles = data.products.filter(p => p.kind === 'title');
  const stickerPacks = data.products.filter(p => p.kind === 'stickers');
  const seasonal = data.products.filter(p => p.season_info);
  const seasonLabel = seasonal.find(p => p.season_info?.open)?.season_info;
  const owned = products.filter(p => p.owned).length;
  const short = (p: CollectionProduct) => p.price_crystals ? crystals < p.price_crystals : data.coins < p.price_coins;

  /** The buy / wear button shared by the simple kinds (frames, scenes, celebrations, titles, seasonal gear). */
  function action(p: CollectionProduct, slot: AppearanceSlot | null, onLabel: string, offLabel: string, wornMsg: string, offMsg: string) {
    if (p.owned && slot) return <button className="hr-pack-act ah-btn line wide" disabled={busy} onClick={() => void run(() => shopCollection.equip(p.equipped ? null : p.key, slot), p.equipped ? offMsg : wornMsg)}><Icon name={p.equipped ? 'close' : 'tick'} size={15} />{p.equipped ? offLabel : onLabel}</button>;
    if (p.owned) return <span className="store-owned"><Icon name="tick" size={12} />В коллекции</span>;
    if (p.unlock) return <span className="store-owned is-locked"><Icon name="lock" size={12} tone="steel" />По достижению</span>;
    const s = short(p);
    return <button className="hr-pack-act store-primary ah-btn gold wide hr-price-btn is-gold" disabled={busy || s} onClick={() => { setError(''); setSelected(p); }}>{s ? <><Icon name="lock" size={14} tone="steel" />{p.price_crystals ? 'Не хватает кристаллов' : 'Не хватает монет'}</> : p.price_crystals ? <><XpGem size={15} />{p.price_crystals} ◆</> : <><Icon name="coin" size={15} tone="gold" />{p.price_coins.toLocaleString('ru-RU') + ' монет'}</>}</button>;
  }
  function card(p: CollectionProduct, index: number, demo: ReactNode, body: ReactNode, extraClass = '') {
    return <article key={p.key} data-pack={p.key} style={{ '--j': index } as CSSProperties} className={'hr-frame-card ' + extraClass + (p.owned ? ' is-owned' : '') + (p.equipped ? ' is-on' : '') + (p.rarity === 'legend' ? ' is-legend' : '') + (fresh === p.key ? ' is-bought' : '')}>
      {!p.owned && !p.unlock && <WishHeart wished={wishlist.includes(p.key)} onToggle={() => void wish(p.key)} />}
      {demo}
      <strong>{p.title}</strong><small>{p.description}</small>
      {body}
    </article>;
  }

  return <section className="store-collection hr-collect" aria-label="Оформление профиля">
    <div className="hr-group-row"><h2 className="hr-group-title">Наборы оформления · {owned} из {products.length}</h2><Link to="/profile" className="store-text-link hr-text-link">Профиль <Icon name="arrow" size={15} /></Link></div>
    <p className="store-muted">Меняется только вид профиля — ранг и XP остаются заработанными.</p>
    {notice && <p className="store-success" role="status"><Icon name="check" size={18} tone="mint" />{notice}</p>}
    {error && !selected && <p className="store-error" role="alert">{error}</p>}
    <div className="store-pack-grid">{products.map((p, index) => {
      const theme = p.theme || 'ice', tone = tones[theme] || 'ice', s = data.coins < p.price_coins;
      return <article key={p.key} data-pack={p.key} style={{ '--j': index } as CSSProperties} className={'store-product hr-pack theme-' + theme + (p.owned ? ' is-owned' : '') + (p.equipped ? ' is-on' : '') + (fresh === p.key ? ' is-bought' : '')}>
        {!p.owned && <WishHeart wished={wishlist.includes(p.key)} onToggle={() => void wish(p.key)} />}
        <div className="hr-pack-art" aria-hidden="true">
          <span className="hr-pack-frame"><img src="/asa-ice-athlete.png" alt="" /><i className="hr-pack-badge"><Icon name="pass" size={14} tone={tone} /></i></span>
          <b className="hr-pack-name">ASA ATHLETE</b>
          <small className="hr-pack-rank">{user?.current_rank || 'Атлет'}</small>
        </div>
        <div className="store-product-copy">
          <div className="store-product-label"><h3>{p.title}</h3>{p.equipped ? <span className="store-owned is-on"><Icon name="tick" size={12} />Надет</span> : p.owned && <span className="store-owned"><Icon name="tick" size={12} />В коллекции</span>}</div>
          <p>{p.description}</p>
          {p.owned ? <button className="hr-pack-act store-secondary ah-btn line wide" disabled={busy} onClick={() => void run(() => shopCollection.equip(p.equipped ? null : p.key), p.equipped ? 'Оформление снято.' : 'Выбор сохранён в профиле.')}>{fresh === p.key ? <span key="fresh" className="hr-price-flip"><Icon name="tick" size={15} />Выбрать набор</span> : <><Icon name={p.equipped ? 'close' : 'tick'} size={15} />{p.equipped ? 'Снять' : 'Выбрать набор'}</>}</button>
            : <button className="hr-pack-act store-primary ah-btn gold wide hr-price-btn is-gold" disabled={busy || s} onClick={() => { setError(''); setSelected(p); }}>{s ? <><Icon name="lock" size={14} tone="steel" />Не хватает монет</> : <><Icon name="coin" size={15} tone="gold" />{p.price_coins.toLocaleString('ru-RU') + ' монет'}</>}</button>}
        </div>
      </article>;
    })}</div>
    {!products.length && <p className="store-empty">Коллекция ещё не опубликована.</p>}

    {/* Seasonal collection: on sale only inside its window, kept forever once bought. */}
    {seasonal.length > 0 && <>
      <div className="hr-group-row" style={{ marginTop: 18 }}><h2 className="hr-group-title">Сезонная коллекция{seasonLabel ? ` · ${seasonLabel.label}` : ''}</h2></div>
      {seasonLabel?.ends_in_days != null && <p className="store-muted hr-season-timer"><Icon name="clock" size={14} tone="gold" />Исчезнет через {days(seasonLabel.ends_in_days)}. Купленное остаётся навсегда.</p>}
      {!seasonLabel && <p className="store-muted">Окно продаж закрыто — здесь только то, что ты успел купить.</p>}
      <div className="hr-frames">{seasonal.map((p, index) => card(p, index,
        <span className={'hr-frame-demo' + (p.kind === 'frame' ? ' hm-frame hm-frame-' + (p.visual || '') : ' hr-gear-demo')} data-visual={p.visual} aria-hidden="true">{p.kind === 'frame' ? <i /> : <Icon name={p.kind === 'pet_stage' ? 'trophy' : 'gift'} size={28} tone="gold" />}</span>,
        p.kind === 'frame' ? action(p, 'frame', 'Надеть', 'Снять', 'Рамка на карточке.', 'Рамка снята.') : p.owned ? <Link className="hr-pack-act ah-btn line wide" to="/shop?tab=pet">Надеть на компаньона</Link> : action(p, null, '', '', '', ''),
        'hr-season-card'))}</div>
    </>}

    {/* Frames of the player's card on Home: bought once for coins (one for crystals), one worn at a time. */}
    {frames.length > 0 && <>
      <div className="hr-group-row" style={{ marginTop: 18 }}><h2 className="hr-group-title">Рамки карточки · {frames.filter(f => f.owned).length} из {frames.length}</h2></div>
      <p className="store-muted">Окантовка карточки игрока на Главной. Одна рамка за раз. Анимированные — редкость «легенда», только за кристаллы.</p>
      <div className="hr-frames">{frames.map((f, index) => card(f, index,
        <span className={'hr-frame-demo hm-frame hm-frame-' + (f.visual || '')} aria-hidden="true"><i /></span>,
        action(f, 'frame', 'Надеть', 'Снять', 'Рамка на карточке.', 'Рамка снята.')))}</div>
    </>}

    {/* Scenes behind the profile card. */}
    {scenes.length > 0 && <>
      <div className="hr-group-row" style={{ marginTop: 18 }}><h2 className="hr-group-title">Фоны профиля · {scenes.filter(f => f.owned).length} из {scenes.length}</h2></div>
      <p className="store-muted">Картинка за карточкой в профиле и на Главной. Один фон за раз.</p>
      <div className="hr-frames">{scenes.map((p, index) => card(p, index,
        <span className="hr-frame-demo hr-scene-demo" aria-hidden="true"><SceneBackdrop scene={p.visual || ''} /></span>,
        action(p, 'scene', 'Поставить', 'Снять', 'Фон за карточкой.', 'Фон снят.')))}</div>
    </>}

    {/* Titles under the name. */}
    {titles.length > 0 && <>
      <div className="hr-group-row" style={{ marginTop: 18 }}><h2 className="hr-group-title">Титулы · {titles.filter(f => f.owned).length} из {titles.length}</h2></div>
      <p className="store-muted">Строка под именем в профиле. Часть открывается достижениями, часть покупается. Один титул за раз.</p>
      <div className="hr-titles">{titles.map((p, index) => <article key={p.key} data-pack={p.key} style={{ '--j': index } as CSSProperties} className={'hr-title-row' + (p.owned ? ' is-owned' : '') + (p.equipped ? ' is-on' : '') + (p.unlock ? ' is-unlock' : '')}>
        <span className="appearance-title">{p.title}</span>
        <small>{p.description}</small>
        <div className="hr-title-act">{action(p, 'title', 'Носить', 'Снять', 'Титул под именем.', 'Титул снят.')}</div>
      </article>)}</div>
    </>}

    {/* Win animations for the games. */}
    {celebrations.length > 0 && <>
      <div className="hr-group-row" style={{ marginTop: 18 }}><h2 className="hr-group-title">Эмоции · {celebrations.filter(f => f.owned).length} из {celebrations.length}</h2></div>
      <p className="store-muted">Анимация победы в играх раздела «Играть». Нажми на превью, чтобы посмотреть.</p>
      <div className="hr-frames">{celebrations.map((p, index) => card(p, index,
        <button type="button" className="hr-frame-demo hr-cel-demo" data-visual={p.visual} aria-label={'Посмотреть: ' + p.title} onClick={() => { setPreview(null); requestAnimationFrame(() => setPreview((p.visual || null) as CelebrationKind | null)); }}>
          <Icon name="sparkles" size={22} tone="gold" />
          {preview === p.visual && <Celebration key={p.visual} kind={preview} preview />}
        </button>,
        action(p, 'celebration', 'Включить', 'Выключить', 'Эта анимация будет играть при победе.', 'Анимация выключена.')))}</div>
    </>}

    {/* Sticker packs: reactions on club announcements. */}
    {stickerPacks.length > 0 && <>
      <div className="hr-group-row" style={{ marginTop: 18 }}><h2 className="hr-group-title">Стикеры · {stickerPacks.filter(f => f.owned).length} из {stickerPacks.length}</h2></div>
      <p className="store-muted">Реакции под объявлениями и в чате клуба («Моя команда»). Базовый набор есть у всех.</p>
      <div className="hr-stickers">{stickerPacks.map((p, index) => <article key={p.key} data-pack={p.key} style={{ '--j': index } as CSSProperties} className={'hr-sticker-pack' + (p.owned ? ' is-owned' : '') + (fresh === p.key ? ' is-bought' : '')}>
        {!p.owned && <WishHeart wished={wishlist.includes(p.key)} onToggle={() => void wish(p.key)} />}
        <div className="hr-sticker-row" aria-hidden="true">{(p.stickers || []).map(s => <Sticker key={s} name={s} size={26} />)}</div>
        <strong>{p.title}</strong><small>{p.description}</small>
        {action(p, null, '', '', '', '')}
      </article>)}</div>
    </>}

    {selected && <ShopDialog title={selected.title} busy={busy} onClose={() => setSelected(null)}>
      <div className="hr-buy-hero"><span className="hr-row-icon" aria-hidden="true"><Icon name="star" size={22} tone={tones[selected.theme || 'ice'] || 'ice'} /></span><p>{selected.description}</p></div>
      {selected.price_crystals
        ? <div className="store-receipt"><span>Стоимость</span><strong><XpGem size={15} />{selected.price_crystals} ◆</strong><span>После покупки</span><strong><XpGem size={15} />{Math.max(0, crystals - selected.price_crystals)} ◆</strong></div>
        : <div className="store-receipt"><span>Стоимость</span><strong><Icon name="coin" size={15} tone="gold" />{selected.price_coins.toLocaleString('ru-RU')} ₳</strong><span>После покупки</span><strong><Icon name="wallet" size={15} tone="steel" />{(data.coins - selected.price_coins).toLocaleString('ru-RU')} ₳</strong></div>}
      {error && <p className="store-error" role="alert">{error}</p>}
      <button className="store-primary ah-btn gold wide hr-sheen-btn" disabled={busy} onClick={buy}>{busy ? 'Покупаем...' : 'Подтвердить покупку'}<Icon name="tick" size={17} /></button>
    </ShopDialog>}
  </section>;
}
