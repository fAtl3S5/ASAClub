import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Icon from '../Icon';
import type { UserProfile } from '../../api/client';
import { shopCollection, type CollectionProduct, type CollectionState, type PetGearSlot, type PetLeaderboardEntry } from '../../api/shopCollection';
import { companionAsset, COMPANION_TRAITS, COMPANION_TRICKS } from './companions';
import Companion3D from './Companion3D';
import CompanionArt from './CompanionArt';
import { XpGem } from '../home/StatIcons';
import { crystalApi } from '../../api/hockey';
import CompanionEmblem, { emblemTitle } from './CompanionEmblem';
import { ACCENT_COLORS, AURAS, BODY_COLORS, EYE_COLORS, setLook, useLook } from './companionCustom';
import ShopDialog from './ShopDialog';
import './PetCollection.css';

type Panel = { type: 'pet' | 'gear' | 'buy'; key: string };
const slots = [{ key: 'skin', title: 'Раскраски', icon: 'drop' }, { key: 'accessory', title: 'Атрибутика', icon: 'medal' }, { key: 'bowl', title: 'Миски', icon: 'nutrition' }, { key: 'stage', title: 'Сцены', icon: 'sparkles' }] as const;
const sections = [['pets', 'Компаньоны', 'ai'], ['look', 'Облик', 'spark'], ['gear', 'Оформление', 'jersey'], ['ranking', 'Рейтинг', 'trophy']] as const;
const amount = (n: number) => n.toLocaleString('ru-RU');

export default function PetCollection({ onChanged, user }: { onChanged: () => void; user: UserProfile | null }) {
  const [data, setData] = useState<CollectionState | null>(null);
  const [crystals, setCrystals] = useState(0);
  useEffect(() => { crystalApi.get().then(d => setCrystals(d.balance)).catch(() => undefined); }, []);
  const [ranking, setRanking] = useState<PetLeaderboardEntry[]>([]);
  const [rankError, setRankError] = useState(false);
  const [tab, setTab] = useState<'pets' | 'look' | 'gear' | 'ranking'>('pets');
  const [slot, setSlot] = useState<PetGearSlot>('skin');
  const [target, setTarget] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<'signature' | 'feed' | null>(null);
  const [token, setToken] = useState(0);
  const guard = useRef(false);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const receipt = useRef<{ key: string; id: string } | null>(null);
  const load = useCallback(async () => {
    const version = ++generation.current;
    const [catalog, league] = await Promise.allSettled([shopCollection.get(), shopCollection.petLeaderboard()]);
    if (generation.current !== version) return;
    if (catalog.status === 'fulfilled') setData(catalog.value);
    else throw catalog.reason;
    setRankError(league.status === 'rejected');
    if (league.status === 'fulfilled') setRanking(league.value);
    return catalog.value;
  }, []);
  useEffect(() => { void load().catch(e => setError(e instanceof Error ? e.message : 'Коллекция недоступна')); return () => { generation.current++; clearTimeout(timer.current); }; }, [load]);
  const animate = (next: 'signature' | 'feed') => {
    clearTimeout(timer.current); setAction(next); setToken(n => n + 1);
    timer.current = setTimeout(() => setAction(null), next === 'signature' ? 3400 : 2300);
  };
  async function run(work: () => Promise<unknown>, message: string, after?: (next: CollectionState | undefined) => void) {
    if (guard.current) return;
    guard.current = true; setBusy(true); setError(''); setNotice('');
    try { await work(); const next = await load(); onChanged(); setNotice(message); after?.(next); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить'); }
    finally { guard.current = false; setBusy(false); }
  }
  if (!data) return <div className="store-empty" role="status">{error || 'Загружаем коллекцию…'}{error && <button className="store-secondary" onClick={() => void load().catch(e => setError(String(e)))}>Повторить</button>}</div>;
  const pets = data.products.filter(p => p.kind === 'pet');
  const petState = (key: string) => data.pets?.find(p => p.key === key) || (data.appearance.pet_key === key ? {
    key, name: data.appearance.pet_name || 'Напарник', level: data.appearance.pet_bond_level, bond_xp: data.appearance.pet_bond_xp,
    can_feed: data.appearance.pet_can_feed, level_xp: data.appearance.pet_level_xp, next_level_xp: data.appearance.pet_next_level_xp,
    skin_key: data.appearance.pet_skin_key, accessory_key: data.appearance.pet_accessory_key, bowl_key: data.appearance.pet_bowl_key,
  } : null);
  const targetKey = target || data.appearance.pet_key || pets[0]?.key;
  const targetPet = petState(targetKey);
  const targetProduct = pets.find(p => p.key === targetKey);
  const item = data.products.find(p => p.key === panel?.key);
  const profile = item?.kind === 'pet' ? petState(item.key) : targetPet;
  const name = profile?.name || (item?.kind === 'pet' ? item.title : targetProduct?.title) || 'Напарник';
  const isOn = (p: CollectionProduct) => Boolean(p.slot && targetPet?.[`${p.slot}_key`] === p.key);
  function openPet(p: CollectionProduct) { setError(''); setNotice(''); setDraft(petState(p.key)?.name || p.title); setPanel({ type: 'pet', key: p.key }); setAction(null); }
  function purchase(p: CollectionProduct) {
    if (!receipt.current || receipt.current.key !== p.key) receipt.current = { key: p.key, id: crypto.randomUUID() };
    const id = receipt.current.id;
    void run(() => shopCollection.buy(p.key, id), 'Покупка в коллекции', next => {
      receipt.current = null;
      if (p.price_crystals) { crystalApi.get().then(d => setCrystals(d.balance)).catch(() => undefined); window.dispatchEvent(new Event('asa:crystals-changed')); }
      if (p.kind === 'pet') { setDraft(next?.pets?.find(pet => pet.key === p.key)?.name || p.title); }
      setPanel({ type: p.kind === 'pet' ? 'pet' : 'gear', key: p.key });
    });
  }
  const equip = (p: CollectionProduct) => void run(() => shopCollection.equipPetGear(p.slot!, isOn(p) ? null : p.key, targetKey), isOn(p) ? 'Предмет снят' : 'Образ сохранён');
  const price = (p: CollectionProduct) => p.price_crystals ? <><XpGem size={15} />{p.price_crystals} ◆</> : <><Icon name="coin" size={15} tone="gold" />{amount(p.price_coins)}</>;
  const canPay = (p: CollectionProduct) => p.price_crystals ? crystals >= p.price_crystals : data.coins >= p.price_coins;
  const gearAction = (p: CollectionProduct) => p.owned
    ? <button className={isOn(p) ? 'pc-secondary' : 'pc-primary'} disabled={busy || !targetProduct?.owned} onClick={() => equip(p)}><Icon name={isOn(p) ? 'close' : 'tick'} size={15} />{isOn(p) ? 'Снять' : 'Надеть'}</button>
    : <button className="pc-primary pc-price hr-price-btn" disabled={busy || !canPay(p)} onClick={() => { setError(''); setPanel({ type: 'buy', key: p.key }); }}>{price(p)}</button>;
  const message = <>{error && <p className="pc-message is-error" role="alert">{error}</p>}{notice && <p className="pc-message" role="status">{notice}</p>}</>;

  return <section className="pc-shop" aria-label="Компаньоны">
    <header className="pc-heading"><div><span className="ah-kicker">Коллекция</span><h2>Твои напарники</h2></div><span className="pc-count"><b className="ah-num">{pets.filter(p => p.owned).length}<small> / {pets.length}</small></b><i><i style={{ transform: `scaleX(${pets.length ? pets.filter(p => p.owned).length / pets.length : 0})` }} /></i></span></header>
    <div className="pc-tabs hr-ink-tabs" role="tablist" aria-label="Разделы компаньонов" style={{ '--tab': sections.findIndex(([key]) => key === tab), '--tabs': 4, gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' } as CSSProperties}>{sections.map(([key, title, icon]) => <button key={key} role="tab" aria-selected={tab === key} onClick={() => { setTab(key); setNotice(''); setError(''); }}><Icon name={icon} size={16} tone={tab === key ? 'ice' : 'steel'} />{title}</button>)}<i className="hr-tab-ink" aria-hidden="true" /></div>
    {!panel && message}
    {tab === 'pets' && <div className="pc-catalog">{pets.map((p, index) => <button key={p.key} style={{ '--j': index } as CSSProperties} className={'pc-pet-tile' + (p.equipped ? ' is-active' : '') + (p.owned ? ' is-owned' : '')} data-product-key={p.key} onClick={() => openPet(p)} aria-label={`Открыть: ${p.title}`}>
      <span className="pc-tile-stage"><CompanionArt petKey={p.key} skinKey={petState(p.key)?.skin_key} interactive={false} className="pc-art" />{p.equipped ? <span className="pc-equipped"><Icon name="home" size={11} tone="mint" />На Главной</span> : p.owned && <span className="pc-equipped is-owned"><Icon name="tick" size={11} />Есть</span>}{p.owned && <span className="pc-lvl ah-num">LVL {petState(p.key)?.level || 1}</span>}</span>
      <strong className="pc-tile-name"><CompanionEmblem petKey={p.key} size={20} /><span>{p.owned ? petState(p.key)?.name || p.title : p.title}</span></strong>{p.owned && (petState(p.key)?.name || p.title) === p.title && <small className="pc-name-hint">Придумай ему имя</small>}
      <small>{p.owned ? p.title : COMPANION_TRICKS[p.key]?.title} · {emblemTitle(p.key)}</small>
      <span className="pc-tile-footer">{p.owned ? <span className="pc-tile-own"><Icon name="tick" size={13} />В коллекции</span> : <span className="pc-tile-price">{price(p)}</span>}<Icon name="chevron" size={14} /></span>
    </button>)}</div>}
    {tab === 'look' && <Customizer pets={pets} targetKey={targetKey} setTarget={setTarget} profile={targetPet} />}
    {tab === 'gear' && <section aria-label="Мастерская компаньона">
      <label className="pc-target" htmlFor="gear-companion"><CompanionArt petKey={targetKey} interactive={false} className="pc-art" /><span>Компаньон<select id="gear-companion" value={targetKey} disabled={busy} onChange={e => { setTarget(e.target.value); setError(''); setNotice(''); }}>{pets.map(p => <option key={p.key} value={p.key}>{petState(p.key)?.name || p.title}{p.owned ? '' : ' · не куплен'}</option>)}</select></span></label>
      <div className="pc-tabs pc-slots hr-ink-tabs" role="tablist" aria-label="Тип оформления" style={{ '--tab': slots.findIndex(item => item.key === slot), '--tabs': 4 } as CSSProperties}>{slots.map(({ key, title, icon }) => <button key={key} role="tab" aria-selected={slot === key} onClick={() => setSlot(key)}><Icon name={icon} size={15} tone={slot === key ? 'ice' : 'steel'} />{title}</button>)}<i className="hr-tab-ink" aria-hidden="true" /></div>
      <div className="pc-gear-grid" key={slot}>{data.products.filter(p => p.slot === slot).map((p, index) => <article key={p.key} style={{ '--j': index } as CSSProperties} className={'pc-gear' + (isOn(p) ? ' is-active' : '') + (p.owned ? ' is-owned' : '')} data-product-key={p.key}>
        <button className="pc-gear-preview" aria-label={`Примерить: ${p.title}`} onClick={() => { setError(''); setNotice(''); setPanel({ type: 'gear', key: p.key }); }}><CompanionArt petKey={targetKey} skinKey={p.slot === 'skin' ? p.key : targetPet?.skin_key} accessoryKey={p.slot === 'accessory' ? p.key : targetPet?.accessory_key} bowlKey={p.slot === 'bowl' ? p.key : targetPet?.bowl_key} stageKey={p.slot === 'stage' ? p.key : targetPet?.stage_key} interactive={false} /><span><Icon name="search" size={11} />Примерить</span></button>
        <strong>{p.title}</strong><small>{isOn(p) ? 'Надето' : p.owned ? 'В коллекции' : 'Для всех напарников'}</small>{gearAction(p)}
      </article>)}</div>
    </section>}
    {tab === 'ranking' && <section className="pc-ranking" aria-label="Рейтинг компаньонов"><h3>Лига напарников</h3><p>Уровень и связь за ежедневную заботу</p>{rankError ? <button className="pc-secondary" onClick={() => void load().catch(e => setError(String(e)))}>Обновить рейтинг</button> : ranking.length ? ranking.slice(0, 20).map(p => <article key={`${p.user_id}:${p.pet_key}`} className={(p.user_id === user?.tg_id ? 'is-me' : '') + (p.rank <= 3 ? ' is-top' : '')}><b>{p.rank <= 3 ? <Icon name={p.rank === 1 ? 'medal' : p.rank === 2 ? 'medal2' : 'medal3'} size={18} tone={p.rank === 1 ? 'gold' : p.rank === 2 ? 'silver' : 'bronze'} /> : p.rank}</b><CompanionArt petKey={p.pet_key} interactive={false} className="pc-art" /><span><strong>{p.pet_name}</strong><small>{p.athlete_name}</small></span><span><strong>LVL {p.level}</strong><small>{amount(p.bond_xp)} связи</small></span></article>) : <p>Пока нет участников</p>}</section>}
    {panel && item && <ShopDialog className="pc-dialog" title={panel.type === 'buy' ? 'Подтверждение покупки' : item.title} busy={busy} onClose={() => { setPanel(null); setError(''); setNotice(''); }}>
      <div className="pc-detail">
        {panel.type === 'buy' ? <><CompanionArt className="pc-receipt" petKey={item.kind === 'pet' ? item.key : targetKey} skinKey={item.kind === 'pet' ? null : item.key} interactive={false} /><h3>{item.title}</h3><p>{item.description}</p><div className="pc-facts">{item.price_crystals ? <><span>Стоимость<strong>{item.price_crystals} ◆</strong></span><span>Останется<strong>{Math.max(0, crystals - item.price_crystals)} ◆</strong></span></> : <><span>Стоимость<strong>{amount(item.price_coins)} монет</strong></span><span>Останется<strong>{amount(data.coins - item.price_coins)} монет</strong></span></>}</div>{message}<button className="pc-primary pc-confirm hr-sheen-btn" disabled={busy || !canPay(item)} onClick={() => purchase(item)}>{busy ? 'Покупаем…' : 'Подтвердить покупку'}<Icon name="tick" size={16} /></button></> : <>
          <div className="pc-live"><Companion3D petKey={panel.type === 'pet' ? item.key : targetKey} skinKey={item.slot === 'skin' ? item.key : profile?.skin_key} accessoryKey={item.slot === 'accessory' ? item.key : profile?.accessory_key} bowlKey={item.slot === 'bowl' ? item.key : profile?.bowl_key} stageKey={item.slot === 'stage' ? item.key : profile?.stage_key} action={action} actionToken={token} label={`Компаньон ${name}`} /></div>
          {panel.type === 'pet' ? <>
            {item.owned ? <form className="pc-name" onSubmit={e => { e.preventDefault(); void run(() => shopCollection.pet({ product_key: item.key, name: draft.trim() }), 'Имя сохранено'); }}><label htmlFor="pc-name-input">Как его зовут? Придумай своё имя</label><div><input id="pc-name-input" value={draft} onChange={e => setDraft(e.target.value)} maxLength={24} required /><button className="pc-save" title="Сохранить имя" aria-label="Сохранить имя" disabled={busy || !draft.trim()}><Icon name="tick" size={17} /></button></div><small>До 24 символов. У каждого компаньона своё имя.</small></form> : <h3>{item.title}</h3>}
            <p className="pc-trait">{COMPANION_TRAITS[item.key] || item.description}</p>
            {item.owned && <div className="pc-facts"><span>Уровень<strong>{profile?.level || 1}</strong></span><span>Связь<strong>{amount(profile?.bond_xp || 0)} XP</strong></span></div>}
            {item.owned && profile?.next_level_xp && <div className="pc-level"><progress aria-label="Прогресс уровня компаньона" value={profile.level_xp || 0} max={profile.next_level_xp} /><span>{profile.level_xp || 0} / {profile.next_level_xp} XP</span></div>}
            <div className="pc-signature"><div><Icon name="spark" size={16} tone="ice" /><strong>{COMPANION_TRICKS[item.key]?.title}</strong></div><small>{COMPANION_TRICKS[item.key]?.description}</small><button className="pc-secondary" disabled={action !== null} onClick={() => animate('signature')}><Icon name="spark" size={15} />{action === 'signature' ? 'Выполняет трюк…' : 'Фирменный трюк'}</button></div>
            {message}
            {item.owned ? <><div className="pc-actions"><button className="pc-secondary" disabled={busy || profile?.can_feed === false} onClick={() => void run(() => shopCollection.feedPet(item.key), 'Компаньон накормлен', () => animate('feed'))}><Icon name="heart" size={15} tone="coral" />{profile?.can_feed === false ? 'Уже сыт' : 'Покормить'}</button><button className="pc-secondary" onClick={() => { setTarget(item.key); setTab('gear'); setPanel(null); setError(''); setNotice(''); }}><Icon name="jersey" size={15} />Оформление</button></div><button className={item.equipped ? 'pc-secondary' : 'pc-primary'} disabled={busy} onClick={() => void run(() => shopCollection.pet({ product_key: item.key, equipped: !item.equipped }), item.equipped ? 'Компаньон отдыхает' : 'Компаньон выбран')}><Icon name="home" size={15} />{item.equipped ? 'Убрать с Главной' : 'На Главную'}</button></> : <button className="pc-primary pc-price hr-price-btn" disabled={busy || !canPay(item)} onClick={() => setPanel({ type: 'buy', key: item.key })}>{price(item)}{item.price_crystals ? '' : ' монет'}</button>}
          </> : <><h3>{name}</h3><p>{item.description}</p>{!targetProduct?.owned && <p className="pc-message">Сначала приобрети этого компаньона</p>}{message}{gearAction(item)}</>}
        </>}
      </div>
    </ShopDialog>}
  </section>;
}

/** Free colour, eyes, trim and aura for every companion; saved on this device. */
function Customizer({ pets, targetKey, setTarget, profile }: { pets: CollectionProduct[]; targetKey: string; setTarget: (key: string) => void; profile?: { skin_key?: string | null; accessory_key?: string | null; bowl_key?: string | null } | null }) {
  const look = useLook(targetKey);
  const [trick, setTrick] = useState<{ action: 'signature'; token: number } | null>(null);
  const paid = !!profile?.skin_key && !/default/.test(profile.skin_key);
  const swatch = (items: { key: string; title: string; c: string | [string, string] }[], field: 'body' | 'eye' | 'accent') => <div className="pc-swatches" role="radiogroup" aria-label={field}>
    {items.map(item => {
      const c = Array.isArray(item.c) ? `linear-gradient(150deg, ${item.c[0]}, ${item.c[1]})` : item.c;
      return <button key={item.key} type="button" role="radio" aria-checked={look[field] === item.key} aria-label={item.title} title={item.title} className="pc-swatch" style={{ background: c }} onClick={() => setLook(targetKey, { [field]: look[field] === item.key ? undefined : item.key })} />;
    })}
  </div>;
  return <section className="pc-look" aria-label="Облик компаньона">
    <label className="pc-target" htmlFor="look-companion"><CompanionEmblem petKey={targetKey} size={34} /><span>Компаньон<select id="look-companion" value={targetKey} onChange={e => setTarget(e.target.value)}>{pets.map(p => <option key={p.key} value={p.key}>{p.title}</option>)}</select></span></label>
    <div className="pc-look-stage"><CompanionArt petKey={targetKey} skinKey={profile?.skin_key} accessoryKey={profile?.accessory_key} bowlKey={profile?.bowl_key} action={trick?.action} actionToken={trick?.token} onInteract={() => setTrick(t => ({ action: 'signature', token: (t?.token || 0) + 1 }))} label={'Компаньон ' + (pets.find(p => p.key === targetKey)?.title || '')} /></div>
    <div className="pc-look-group"><h4>Цвет шерсти</h4>{paid ? <p className="pc-look-note">Куплена раскраска: она сохраняется. Сними её во вкладке «Оформление», чтобы выбрать свой цвет.</p> : swatch(BODY_COLORS, 'body')}</div>
    <div className="pc-look-group"><h4>Глаза</h4>{swatch(EYE_COLORS, 'eye')}</div>
    <div className="pc-look-group"><h4>Отделка</h4>{swatch(ACCENT_COLORS, 'accent')}</div>
    <div className="pc-look-group"><h4>Аура</h4><div className="pc-chips" role="radiogroup" aria-label="Аура">{AURAS.map(item => <button key={item.key} type="button" role="radio" aria-checked={(look.aura || 'none') === item.key} className="pc-chip" onClick={() => setLook(targetKey, { aura: item.key })}>{item.title}</button>)}</div></div>
    <button type="button" className="pc-secondary" onClick={() => setLook(targetKey, null)}><Icon name="close" size={15} />Сбросить облик</button>
  </section>;
}
