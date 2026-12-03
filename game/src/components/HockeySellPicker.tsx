import { useMemo, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import type { HockeyPlayer } from '../api/hockey';
import { displayName, monogramOf, POSITION_LABEL, usePhoto } from './HockeyUi';
import { CARD_TIER_LABEL, tierIdOf } from './cardTier';
import './hockey-sell.css';

const tierOf = (player: HockeyPlayer) => tierIdOf(player.ovr, (player as HockeyPlayer & { special?: string }).special);

/** Small portraits keep a long sale list readable without rendering dozens of full cards. */
export function SellPlayerPortrait({ player }: { player: HockeyPlayer }) {
  const photo = usePhoto(player.photo_path, true);
  return <span className="hk-sale-portrait" data-tier={tierOf(player)} aria-hidden="true">
    {photo.src
      ? <img src={photo.src} alt="" width={56} height={56} loading="lazy" decoding="async" onError={photo.onError} />
      : <span>{monogramOf(player)}</span>}
    <b>{player.ovr ?? '—'}</b>
  </span>;
}

export function SellPlayerIdentity({ player }: { player: HockeyPlayer }) {
  const tier = tierOf(player);
  return <span className="hk-sale-identity">
    <strong>{displayName(player)}</strong>
    <span><span>{POSITION_LABEL[player.position] ?? player.position}</span><em data-tier={tier}>{CARD_TIER_LABEL[tier]}</em></span>
  </span>;
}

export default function HockeySellPicker({ players, onChange, disabled }: {
  players: HockeyPlayer[]; onChange: (player: HockeyPlayer) => void; disabled?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<'all' | 'F' | 'D' | 'G'>('all');
  const options = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('ru');
    return players.filter(player => {
      const group = player.position === 'G' ? 'G' : player.position === 'D' ? 'D' : 'F';
      return (position === 'all' || group === position)
        && (!q || `${player.full_name_ru ?? ''} ${player.latin_name}`.toLocaleLowerCase('ru').includes(q));
    }).sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0) || displayName(a).localeCompare(displayName(b), 'ru'));
  }, [players, position, query]);

  return <div className="hk-sale-picker">
      <div className="hk-sale-field-head"><span>Карты в запасе</span><small>{players.length} доступно</small></div>
      <div className="hk-sale-searchbar">
        <label className="hk-sale-search"><Search size={18} aria-hidden="true" />
          <input type="search" aria-label="Найти игрока для продажи" placeholder="Имя или фамилия" value={query}
            onChange={event => setQuery(event.target.value)} autoComplete="off" />
        </label>
        {query && <button className="hk-sale-clear" type="button" aria-label="Очистить поиск" onClick={() => setQuery('')}><X size={18} /></button>}
      </div>
      <div className="hk-sale-filters" role="group" aria-label="Позиция игрока для продажи">
        {([['all', 'Все'], ['F', 'Атака'], ['D', 'Защита'], ['G', 'Вратари']] as const).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={position === id} onClick={() => setPosition(id)}>{label}</button>)}
      </div>
      <p className="hk-sale-results" role="status">Найдено: {options.length}<span>Сначала сильные</span></p>
      <ul className="hk-sale-options" aria-label="Карты для продажи">
        {options.map(player => <li key={player.id}>
          <button type="button" className="hk-sale-option" disabled={disabled} aria-haspopup="dialog"
            aria-label={`Выставить ${displayName(player)}, ${POSITION_LABEL[player.position] ?? player.position}, рейтинг ${player.ovr ?? 'не задан'}, ${CARD_TIER_LABEL[tierOf(player)]}`}
            onClick={() => onChange(player)}>
            <SellPlayerPortrait player={player} /><SellPlayerIdentity player={player} />
            <span className="hk-sale-check" aria-hidden="true"><ChevronRight size={18} /></span>
          </button>
        </li>)}
      </ul>
      {options.length === 0 && <div className="hk-sale-empty"><strong>Игроки не найдены</strong><span>Попробуйте другую фамилию или позицию.</span>
        <button type="button" onClick={() => { setQuery(''); setPosition('all'); }}>Сбросить фильтры</button></div>}
  </div>;
}
