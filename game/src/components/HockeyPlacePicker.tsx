import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { groupOf, type HockeyPlayer, type SquadSlot } from '../api/hockey';
import { POSITION_LABEL, displayName, fitsPlace, placeTitle } from './HockeyUi';
import { PlayerCard } from './PlayerCard';

const GROUP_TITLE: Record<string, string> = { F: 'Нападение', D: 'Защита', G: 'Вратари', RES: 'Резерв' };

// One place of the lineup, from the bottom of the screen: who stands there now, and every player
// of the collection who can stand there, the strongest first. Picking a player who already stands
// somewhere else swaps the two.
export function PlacePicker({ place, current, owned, placeOf, busy, error, onPick, onRemove, onCard, onCollection, onClose }: {
  place: SquadSlot;
  current: HockeyPlayer | null;
  owned: HockeyPlayer[] | null;                  // the collection; null while it loads
  placeOf: (id: string) => SquadSlot | null;
  busy: boolean;
  error: string;
  onPick: (p: HockeyPlayer) => void;
  onRemove: (p: HockeyPlayer) => void;
  onCard: (p: HockeyPlayer) => void;
  onCollection: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const reserve = place === 'RES';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (owned ?? [])
      .filter(p => p.id !== current?.id)
      // the reserve takes anyone who is not in the lineup yet; a place on the ice takes its position
      .filter(p => (reserve ? placeOf(p.id) == null : fitsPlace(place, p.position)))
      .filter(p => !q || displayName(p).toLowerCase().includes(q) || p.latin_name.toLowerCase().includes(q))
      .sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0));
  }, [owned, current, reserve, place, placeOf, query]);

  const title = reserve ? 'Запасной' : placeTitle(place);
  const group = GROUP_TITLE[groupOf(place) ?? 'RES'];

  return (
    <div className="hut-picker-overlay" role="dialog" aria-modal="true" aria-label={`Место: ${title}`} onClick={onClose}>
      <div className="hut-picker" onClick={e => e.stopPropagation()}>
        <header className="hut-picker-head">
          <div>
            <span className="hut-season-kicker">{group}</span>
            <h2 className="hut-picker-title">{title}</h2>
          </div>
          <button type="button" className="hk-close" aria-label="Назад: закрыть выбор" onClick={onClose}><X size={18} aria-hidden="true" /></button>
        </header>

        {current && (
          <div className="hut-picker-current">
            <span className="hut-lot-card"><PlayerCard p={current} size="xs" /></span>
            <div className="hut-picker-who">
              <span className="hut-season-kicker">Сейчас на месте</span>
              <strong>{displayName(current)}</strong>
              <div className="hut-picker-actions">
                <button type="button" className="hk-btn line" onClick={() => onCard(current)}>Карточка</button>
                <button type="button" className="hk-btn line" disabled={busy} onClick={() => onRemove(current)}>Убрать</button>
              </div>
            </div>
          </div>
        )}

        {error && <p className="hk-error" role="alert">{error}</p>}

        <input className="hk-search" type="search" placeholder="Найти игрока по имени" value={query}
          onChange={e => setQuery(e.target.value)} aria-label="Поиск игрока для места" />

        {owned === null
          ? <p className="hut-loading">Загружаем коллекцию…</p>
          : choices.length === 0
            ? <p className="hk-empty">{reserve ? 'Все игроки коллекции уже в составе.' : 'В коллекции нет игроков этой позиции.'}</p>
            : (
              <ul className="hut-picks" aria-label="Игроки для этого места">
                {choices.map(p => {
                  const at = placeOf(p.id);
                  return (
                    <li key={p.id}>
                      <button type="button" className="hut-pick-row" disabled={busy} onClick={() => onPick(p)}
                        aria-label={`Поставить ${displayName(p)}${at ? `, сейчас: ${placeTitle(at).toLowerCase()}` : ''}`}>
                        <span className="hut-lot-card"><PlayerCard p={p} size="xs" /></span>
                        <span className="hut-pick-who">
                          <strong>{displayName(p)}</strong>
                          <span className="hk-meta">{POSITION_LABEL[p.position] ?? p.position}</span>
                          <span className={`hut-pick-where${at ? ' placed' : ''}`}>{at ? `Сейчас: ${placeTitle(at).toLowerCase()}` : 'Свободен'}</span>
                        </span>
                        <b className="hk-num hut-pick-ovr">{p.ovr ?? '—'}</b>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

        <button type="button" className="hk-btn line wide" onClick={onCollection}>Открыть всю коллекцию</button>
      </div>
    </div>
  );
}
