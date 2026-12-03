import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Icon';
import type { IconTone } from '../Icon3D';
import { api, type PurchaseLog } from '../../api/client';
import ShopDialog from './ShopDialog';
import { useAnimatedNumber } from './shopFx';

const names: Record<string, string> = {horse: 'Конь', bison: 'Зубр', mammoth: 'Мамонт', white_wolf: 'Белый волк', snow_leopard: 'Барс', ember: 'Огонёк', dragon: 'Дракон', atlant: 'Атлант', snowman: 'Снеговик', book: 'Книга', film: 'Фильм', streak_freeze: 'Заморозка стрика', title: 'Подпись профиля', profile_cover: 'Фон профиля', video_review: 'Разбор видео', anon_question: 'Анонимный вопрос', rehab: 'Реабилитолог', psychologist: 'Психолог', consultation: 'Консультация', expert: 'Эксперт', 'collection:pack_ice': 'Набор ICE', 'collection:pack_storm': 'Набор STORM', 'collection:pack_aurora': 'Набор AURORA', 'collection:hockey_robot': 'Хоккейный робот', 'collection:polar_bear': 'Полярный страж', 'collection:cyber_husky': 'Хаски Вольт', 'collection:snow_owl': 'Полярная сова', 'collection:arctic_fox': 'Арктическая лиса', 'collection:goalie_penguin': 'Пингвин Блок', 'collection:orbit_drone': 'Дрон Пульс', 'collection:northern_lynx': 'Северная рысь', 'collection:pet_skin_neon': 'Раскраска NEON', 'collection:pet_skin_royal': 'Раскраска ROYAL', 'collection:pet_skin_crimson': 'Раскраска IMPULSE', 'collection:pet_accessory_visor': 'Визор капитана', 'collection:pet_accessory_medal': 'Медаль чемпиона', 'collection:pet_accessory_captain': 'Знак капитана', 'collection:pet_bowl_titanium': 'Миска TITANIUM', 'collection:pet_bowl_aurora': 'Миска AURORA', 'collection:pet_bowl_champion': 'Миска CHAMPION' };
const looks: Record<string, [string, IconTone]> = { book: ['books', 'mint'], film: ['films', 'violet'], streak_freeze: ['snow', 'ice'], title: ['edit', 'blue'], profile_cover: ['spark', 'blue'], video_review: ['video', 'violet'], anon_question: ['anon', 'violet'], rehab: ['rehab', 'coral'], psychologist: ['psych', 'violet'], consultation: ['coach', 'mint'], expert: ['health', 'mint'] };
function lookOf(type: string): [string, IconTone] {
  if (looks[type]) return looks[type];
  const key = type.startsWith('collection:') ? type.slice(11) : '';
  if (key.startsWith('pack_')) return ['star', 'gold'];
  if (key.startsWith('pet_skin')) return ['drop', 'violet'];
  if (key.startsWith('pet_accessory')) return ['medal', 'gold'];
  if (key.startsWith('pet_bowl')) return ['nutrition', 'mint'];
  if (key) return ['ai', 'ice'];
  return ['shop', 'blue'];
}
const when = (iso: string | null | undefined) => iso ? new Date(iso.endsWith('Z') ? iso : iso + 'Z').toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

export default function PurchaseHistory({ onClose }: { onClose: () => void }) {
  const [logs, setLogs] = useState<PurchaseLog[]>([]);
  const [discounts, setDiscounts] = useState<Awaited<ReturnType<typeof api.premiumMine>>>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const [nextLogs, nextDiscounts] = await Promise.all([api.purchaseHistory(), api.premiumMine()]); setLogs(nextLogs); setDiscounts(nextDiscounts); }
    catch (e) { setError(e instanceof Error ? e.message : 'История недоступна'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const spent = useAnimatedNumber(loading ? 0 : logs.reduce((sum, log) => sum + log.price_paid, 0), 700);
  return <ShopDialog title="Мои покупки" onClose={onClose} className="hr-history-dialog">
    {loading ? <p role="status">Загружаем покупки...</p> : error ? <><p className="store-error" role="alert">{error}</p><button className="store-secondary" onClick={() => void load()}>Повторить</button></> : <>
      <div className="hr-hist-stats"><span><small>Покупок</small><b className="ah-num">{logs.length}</b></span><span><small>Потрачено</small><b className="ah-num"><Icon name="coin" size={15} tone="gold" />{(spent || 0).toLocaleString('ru-RU')}</b></span></div>
      <div className="store-library-links"><Link to="/books"><Icon name="books" size={18} tone="mint" />Мои книги</Link><Link to="/films"><Icon name="films" size={18} tone="violet" />Мои фильмы</Link></div>
      {discounts.length > 0 && <section><h3>Скидки на подписку</h3>{discounts.map(discount => <article className="store-history-row" key={discount.id}><span className="hr-row-icon" aria-hidden="true"><Icon name="ticket" size={20} tone="mint" /></span><div><strong>Скидка {discount.discount_rub} ₽</strong><small>{discount.status === 'pending' ? 'Ожидает промокода' : discount.status === 'issued' ? 'Промокод выдан' : 'Отклонена, монеты возвращены'}</small>{discount.promo_code && <code className="store-promo">{discount.promo_code}</code>}</div><span>{discount.coins_spent.toLocaleString('ru-RU')}<Icon name="coin" size={13} tone="gold" /></span></article>)}</section>}
      <section><h3>Последние покупки</h3>{logs.length ? logs.map(log => { const [icon, tone] = lookOf(log.item_type); return <article className="store-history-row" key={log.id}><span className="hr-row-icon" aria-hidden="true"><Icon name={icon} size={20} tone={tone} /></span><div><strong>{names[log.item_type] || (log.item_type.startsWith('collection:') ? 'Коллекция / ' + log.item_type.split(':')[1] : log.item_type)}</strong><small>{when(log.purchased_at)}</small></div><span>{log.price_paid.toLocaleString('ru-RU')}<Icon name="coin" size={13} tone="gold" /></span></article>; }) : <p className="store-muted">Покупок пока нет.</p>}</section>
    </>}
  </ShopDialog>;
}
