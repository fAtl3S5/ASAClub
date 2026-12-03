import { useId, useState } from 'react';
import { Crown, ShieldCheck, Sparkles } from 'lucide-react';
import Icon from '../Icon';
import type { RoyalReward, RoyalRewardItem } from '../../api/client';

const SKINS: Record<string, string> = { pet_skin_neon: 'Раскраска NEON', pet_skin_royal: 'Раскраска ROYAL', pet_skin_crimson: 'Раскраска IMPULSE' };
const RARITY: Record<string, string> = { common: 'Обычная карта', rare: 'Редкая карта', epic: 'Эпическая карта', legend: 'Легендарная карта' };
export const number = (value: number) => value.toLocaleString('ru-RU');
export const skinName = (value: string) => SKINS[value] ?? 'Раскраска компаньона';

/** The server describes the prize. The legacy fallback only supports a cached old response. */
export function rewardItems(reward: RoyalReward): RoyalRewardItem[] {
  if (reward.items) return reward.items;
  return [
    ...(reward.coins ? [{ id: 'coins', type: 'coins' as const, name: 'Монеты ASA', description: 'Игровая валюта для покупок в магазине.', amount: reward.coins, destination: '/shop', destination_label: 'В магазин' }] : []),
    ...(reward.crystals ? [{ id: 'crystals', type: 'crystals' as const, name: 'Кристаллы', description: 'Премиальная игровая валюта. Начисляется на твой баланс.', amount: reward.crystals, destination: '/crystals', destination_label: 'Мои кристаллы' }] : []),
    ...(reward.card_rarity ? [{ id: 'card', type: 'legacy_card' as const, name: RARITY[reward.card_rarity] ?? 'Карта игрока', description: 'Случайная карта указанной редкости.', amount: 1, rarity: reward.card_rarity, destination: '/cardgame?tab=collection', destination_label: 'В коллекцию' }] : []),
    ...(reward.skin ? [{ id: reward.skin, type: 'skin' as const, name: skinName(reward.skin), description: 'Раскраска для компаньона. Останется у тебя после сезона.', amount: 1, image_url: `/art/companions/v2/hockey_robot-${reward.skin}.webp`, destination: '/companion', destination_label: 'К компаньону' }] : []),
  ];
}

export function rewardAmount(item: RoyalRewardItem) {
  return item.type === 'coins' || item.type === 'crystals' ? number(item.amount) : item.amount > 1 ? `×${item.amount}` : '';
}

export function rewardTitle(item: RoyalRewardItem) {
  if (item.type !== 'coins' && item.type !== 'crystals') return `${item.amount > 1 ? `${item.amount} × ` : ''}${item.name}`;
  const n = Math.abs(item.amount), endings = item.type === 'coins' ? ['монета ASA', 'монеты ASA', 'монет ASA'] : ['кристалл', 'кристалла', 'кристаллов'];
  const word = n % 10 === 1 && n % 100 !== 11 ? endings[0] : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? endings[1] : endings[2];
  return `${number(item.amount)} ${word}`;
}

export function RoyalRewardArt({ item, large = false }: { item: RoyalRewardItem; large?: boolean }) {
  const id = useId();
  const [failed, setFailed] = useState(false);
  const isCard = item.type === 'hockey_card' || item.type === 'legacy_card';
  const isTop = item.rating_min ? item.rating_min >= 95 : item.rarity === 'legend';
  const image = item.image_url || (item.type === 'skin' && item.id.startsWith('pet_skin_') ? `/art/companions/v2/hockey_robot-${item.id}.webp` : null);
  const rating = item.rating_min ? item.rating_max && item.rating_max !== item.rating_min ? `${item.rating_min}–${item.rating_max}` : String(item.rating_min) : null;
  return <span className={`rp-reward-art rp-art-${item.type}${large ? ' large' : ''}${isTop ? ' elite' : ''}`} aria-hidden="true">
    {isCard ? <span className="rp-card-art">
      <svg viewBox="0 0 88 106" fill="none">
        <defs><linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={isTop ? '#ffeeb1' : '#d3e2ff'} /><stop offset=".48" stopColor={isTop ? '#ce9740' : '#8c75e6'} /><stop offset="1" stopColor={isTop ? '#fff0b5' : '#a9a0ff'} /></linearGradient><linearGradient id={`${id}-ice`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={isTop ? '#695231' : '#41418a'} /><stop offset="1" stopColor="#121e3c" /></linearGradient></defs>
        <path d="m12 3 64 0 8 8v84l-8 8H12l-8-8V11z" fill={`url(#${id}-metal)`} />
        <path d="m14 7 60 0 6 6v80l-6 6H14l-6-6V13z" fill={`url(#${id}-ice)`} stroke="#fff" strokeOpacity=".35" />
        <path d="m8 77 72-55M8 84 72 35M24 99l56-42" stroke="#fff" strokeOpacity=".08" strokeWidth="5" />
        <path d="m12 15 8-6M68 9l8 6M12 91l8 6M68 97l8-6" stroke="#f4dc91" strokeWidth="2" />
        {!image || failed ? <g><path d="M29 76V60q0-9 15-13 15 4 15 13v16" fill="#6d97d7" stroke="#c7deff" strokeWidth="1.2" /><path d="m31 57 13 8 13-8M35 74h18" stroke="#e4efff" strokeWidth="3" /><path d="M34 36q0-12 10-12t10 12v8q-2 9-10 9t-10-9z" fill="#e3b89d" /><path d="M32 38v-7q2-13 12-13t12 13v7l-8-4-16 3" fill="#3867ac" stroke="#bddaff" strokeWidth="1.4" /><path d="M33 37h22l-3 8H36z" fill="#acd8ed" fillOpacity=".6" stroke="#dcefff" /><path d="M42 50h5" stroke="#a36b5c" strokeWidth="1.2" /></g> : null}
        <path d="M14 80h60v13H14z" fill="#0c162c" stroke="#cbb883" strokeOpacity=".5" />
      </svg>
      {image && !failed && <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
      <span className="rp-card-rating">{rating ? `${rating} OVR` : 'КАРТА ИГРОКА'}</span>
      {isTop && <Crown className="rp-card-crown" size={16} />}
    </span> : image && !failed ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      : item.type === 'coins' ? <span className="rp-coin-stack"><Icon name="coin" size={large ? 62 : 38} /><Icon name="coin" size={large ? 62 : 38} /><Icon name="coin" size={large ? 62 : 38} /></span>
      : item.type === 'crystals' ? <span className="rp-gem-cluster"><Icon name="gem" size={large ? 68 : 44} /><i /><i /></span>
      : <span className="rp-cosmetic-fallback"><ShieldCheck size={large ? 48 : 30} /><Sparkles size={16} /></span>}
  </span>;
}

export function RoyalRewardList({ items, detailed = false }: { items: RoyalRewardItem[]; detailed?: boolean }) {
  return <ul className={`rp-reward-list${detailed ? ' detailed' : ''}`}>
    {items.map((item, index) => <li key={`${item.id}-${index}`}>
      <RoyalRewardArt item={item} large={detailed} />
      <span className="rp-reward-copy"><b>{rewardTitle(item)}</b>
        {detailed ? <small>{item.description}{item.preview && ' На рисунке пример; конкретный игрок определяется при получении.'}</small> : item.rating_min ? <small>Рейтинг {item.rating_min}{item.rating_max && item.rating_max !== item.rating_min ? `–${item.rating_max}` : ''} · случайный игрок</small> : item.type === 'skin' ? <small>Для твоего компаньона</small> : null}
      </span>
    </li>)}
  </ul>;
}
