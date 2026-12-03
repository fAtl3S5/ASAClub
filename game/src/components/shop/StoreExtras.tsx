import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Icon';
import { XpGem } from '../home/StatIcons';
import { shopCollection, type CollectionProduct, type CollectionState } from '../../api/shopCollection';
import ShopDialog from './ShopDialog';
import { emitCoinBurst } from './shopFx';
import './collection-extras.css';

/**
 * The top of the Витрина: the wish list with saving progress, the XP booster for crystals and the coin→crystal exchange.
 * All three read the same /api/shop-collection payload; purchases are idempotent by request_id.
 */
const tabOf = (p: CollectionProduct) => p.kind.startsWith('pet') ? 'pet' : 'style';
const kindName: Record<string, string> = { pack: 'Набор оформления', frame: 'Рамка', scene: 'Фон', celebration: 'Эмоция', title: 'Титул', stickers: 'Стикеры', pet: 'Компаньон', pet_skin: 'Раскраска', pet_accessory: 'Атрибут', pet_bowl: 'Миска', pet_stage: 'Сцена' };

function countdown(until: string) {
  const ms = new Date(until).getTime() - Date.now();
  if (ms <= 0) return '';
  const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
  return h ? `${h} ч ${m} мин` : `${m} мин`;
}

export default function StoreExtras({ onChanged, revision }: { onChanged: () => void; revision: number }) {
  const [data, setData] = useState<CollectionState | null>(null);
  const [dialog, setDialog] = useState<'boost' | 'exchange' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [, tick] = useState(0);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const guard = useRef(false);
  const load = useCallback(() => shopCollection.get().then(setData).catch(() => undefined), []);
  useEffect(() => { void load(); }, [load, revision]);
  useEffect(() => { const t = window.setInterval(() => tick(n => n + 1), 30000); return () => window.clearInterval(t); }, []);
  if (!data) return null;
  const wishes = (data.wishlist || []).map(key => data.products.find(p => p.key === key)).filter((p): p is CollectionProduct => !!p && !p.owned);
  const crystals = data.crystals ?? 0, boost = data.boost, exchange = data.exchange;
  const boostOn = !!boost?.until && new Date(boost.until).getTime() > Date.now();
  async function run(kind: 'boost' | 'exchange') {
    if (guard.current) return;
    guard.current = true; setBusy(true); setError('');
    if (!intent.current || intent.current.key !== kind) intent.current = { key: kind, id: crypto.randomUUID() };
    try {
      if (kind === 'boost') { await shopCollection.boost(intent.current.id); setNotice(`Бустер включён: ×${boost?.multiplier ?? 1.5} XP на ${boost?.hours ?? 24} часа.`); }
      else { const r = await shopCollection.exchange(intent.current.id); setNotice(`Обмен проведён: +${exchange?.crystals ?? 1} ◆. Сегодня ещё ${r.left_today}.`); emitCoinBurst(() => document.querySelector('.hr-exchange .hr-price-btn')); }
      intent.current = null; setDialog(null); onChanged(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось выполнить'); }
    finally { guard.current = false; setBusy(false); }
  }
  return <>
    {notice && <p className="store-success" role="status"><Icon name="check" size={18} tone="mint" />{notice}<button className="hr-x" aria-label="Закрыть" onClick={() => setNotice('')}><Icon name="close" size={14} tone="steel" /></button></p>}
    {wishes.length > 0 && <section className="hr-shop-section" aria-labelledby="shop-wishes"><h2 id="shop-wishes" className="hr-group-title">Желания</h2>
      <div className="hr-wishes">{wishes.map(p => {
        const gem = !!p.price_crystals, have = gem ? crystals : data.coins, need = gem ? p.price_crystals! : p.price_coins;
        const ready = have >= need, pct = Math.min(100, Math.round(have / Math.max(1, need) * 100));
        return <Link key={p.key} to={`/shop?tab=${tabOf(p)}#${p.key}`} className="hr-wish-row" data-shop-item={'wish:' + p.key}>
          <span className="hr-row-icon" aria-hidden="true"><Icon name={gem ? 'star' : 'gift'} size={20} tone={gem ? 'violet' : 'gold'} /></span>
          <span className="hr-wish-copy"><b>{p.title}</b><small>{kindName[p.kind] || 'Товар'} · накопил {Math.min(have, need).toLocaleString('ru-RU')} из {need.toLocaleString('ru-RU')} {gem ? '◆' : '₳'}</small><span className="hr-wish-bar" aria-hidden="true"><i style={{ width: pct + '%' }} /></span></span>
          {ready ? <span className="hr-wish-ready"><Icon name="tick" size={12} />Можно купить</span> : <span className="hr-wish-price">{(need - have).toLocaleString('ru-RU')} {gem ? '◆' : '₳'}</span>}
        </Link>;
      })}</div>
    </section>}
    {boost && <section className="hr-shop-section" aria-labelledby="shop-boost"><h2 id="shop-boost" className="hr-group-title">Бустер XP</h2>
      <article className={'hr-boost-card' + (boostOn ? ' is-active' : '')}>
        <span className="hr-row-icon" aria-hidden="true"><Icon name="xp" size={24} /></span>
        <div><h3>×{boost.multiplier} XP на {boost.hours} часа</h3><p>{boostOn ? `Активен ещё ${countdown(boost.until!)}. Монеты не умножаются, дневной лимит XP остаётся.` : 'Весь опыт за игры, тренировки и чек-ины умножается. Только один бустер за раз.'}</p></div>
        {boostOn ? <span className="hr-wish-ready"><Icon name="tick" size={12} />Активен</span>
          : <button className="store-price hr-price-btn is-gem" disabled={crystals < boost.cost} title={crystals < boost.cost ? 'Не хватает кристаллов' : undefined} onClick={() => { setError(''); setDialog('boost'); }}><b className="ah-num">{boost.cost}</b>{crystals < boost.cost ? <Icon name="lock" size={13} tone="steel" /> : <XpGem size={15} />}</button>}
      </article>
    </section>}
    {exchange && <section className="hr-shop-section" aria-labelledby="shop-exchange"><h2 id="shop-exchange" className="hr-group-title">Обмен монет</h2>
      <article className="hr-exchange">
        <div><h3>Монеты → кристаллы</h3><p>Невыгодный курс, чтобы кристаллы оставались редкими. До {exchange.per_day} обменов в день{exchange.left_today < exchange.per_day ? `, сегодня осталось ${exchange.left_today}` : ''}.</p><span className="hr-rate"><Icon name="coin" size={14} tone="gold" />{exchange.coins} ₳ → <XpGem size={14} />{exchange.crystals} ◆</span></div>
        <button className="store-price hr-price-btn" disabled={exchange.left_today <= 0 || data.coins < exchange.coins} title={data.coins < exchange.coins ? 'Не хватает монет' : exchange.left_today <= 0 ? 'Лимит на сегодня' : undefined} onClick={() => { setError(''); setDialog('exchange'); }}>Обменять</button>
      </article>
    </section>}
    {dialog && <ShopDialog title={dialog === 'boost' ? 'Бустер XP' : 'Обмен монет'} busy={busy} onClose={() => setDialog(null)}>
      <div className="hr-buy-hero"><span className="hr-row-icon" aria-hidden="true"><Icon name={dialog === 'boost' ? 'xp' : 'coin'} size={22} tone="gold" /></span><p>{dialog === 'boost' ? `×${boost?.multiplier} ко всему XP на ${boost?.hours} часа.` : `${exchange?.coins} ₳ уйдут, ${exchange?.crystals} ◆ придёт. Обратного обмена нет.`}</p></div>
      {dialog === 'boost'
        ? <div className="store-receipt"><span>Стоимость</span><strong><XpGem size={15} />{boost?.cost} ◆</strong><span>После покупки</span><strong><XpGem size={15} />{Math.max(0, crystals - (boost?.cost ?? 0))} ◆</strong></div>
        : <div className="store-receipt"><span>Стоимость</span><strong><Icon name="coin" size={15} tone="gold" />{exchange?.coins} ₳</strong><span>После обмена</span><strong><Icon name="wallet" size={15} tone="steel" />{(data.coins - (exchange?.coins ?? 0)).toLocaleString('ru-RU')} ₳ · {crystals + (exchange?.crystals ?? 0)} ◆</strong></div>}
      {error && <p className="store-error" role="alert">{error}</p>}
      <button className="store-primary ah-btn gold wide hr-sheen-btn" disabled={busy} onClick={() => void run(dialog)}>{busy ? 'Проводим...' : dialog === 'boost' ? 'Включить бустер' : 'Обменять'}<Icon name="tick" size={17} /></button>
    </ShopDialog>}
  </>;
}
