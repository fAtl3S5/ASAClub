import { useEffect, useMemo, useState } from 'react';
import { Check, Pin } from 'lucide-react';
import '../hm7-hub.css';
import { api, type AchievementCatalogItem, type PinnedAchievement } from '../api/client';
import { achievementGlyph } from './Icon';
import { AchievementEmblem } from './GameEmblem';
import AchievementDetails from './AchievementDetails';
import AchievementSlots from './AchievementSlots';

type Filter = 'all' | 'earned' | 'locked';

export default function AchievementBoard({ pinned, onPinnedChange, pinsStatus, onRetryPins }: {
  pinned: PinnedAchievement[];
  onPinnedChange: (items: PinnedAchievement[]) => void;
  pinsStatus: 'loading' | 'ready' | 'error';
  onRetryPins: () => void;
}) {
  const [items, setItems] = useState<AchievementCatalogItem[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<AchievementCatalogItem | null>(null);
  const load = () => {
    setLoading(true); setError('');
    api.allAchievements().then(setItems).catch(reason => setError(reason instanceof Error ? reason.message : 'Награды недоступны')).finally(() => setLoading(false));
  };
  useEffect(load, []);
  const pinnedKeys = useMemo(() => new Set(pinned.map(item => item.key)), [pinned]);
  const shown = items.filter(item => filter === 'all' || (filter === 'earned' ? item.earned : !item.earned));
  const earned = items.filter(item => item.earned).length;

  async function togglePin(item: AchievementCatalogItem) {
    if (!item.earned || busy || pinsStatus !== 'ready') return;
    if (!pinnedKeys.has(item.key) && pinned.length >= 3) {
      setNotice('Выбраны три награды. Замени одну в блоке «На моей карточке».');
      return;
    }
    setBusy(item.key); setError(''); setNotice('');
    try {
      if (pinnedKeys.has(item.key)) {
        await api.unpinAchievement(item.key);
        onPinnedChange(pinned.filter(entry => entry.key !== item.key));
        setNotice('Награда снята с карточки.');
      } else {
        await api.pinAchievement(item.key);
        onPinnedChange([...pinned, { key: item.key, name: item.name, emoji: item.emoji, description: item.description, level: item.level }]);
        setNotice('Награда теперь показана на карточке.');
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось изменить карточку'); }
    finally { setBusy(null); }
  }

  return <section className="h7-awards" aria-labelledby="player-awards-title">
    {pinsStatus === 'loading' && <p className="h7-quest-note" role="status">Загружаем награды на карточке…</p>}
    {pinsStatus === 'error' && <p className="h7-error" role="alert">Награды на карточке не загрузились. <button className="h7-link" onClick={onRetryPins}>Повторить</button></p>}
    <AchievementSlots pinned={pinned} items={items} onChange={onPinnedChange} disabled={loading || busy !== null || pinsStatus !== 'ready'} onBusy={value => setBusy(value ? '_slots' : null)} />
    <div className="h7-sec-head"><b id="player-awards-title">Все награды</b><small>{earned} из {items.length || '—'} получено</small></div>
    <span className="h7-bar gold" role="progressbar" aria-label="Коллекция наград" aria-valuemin={0} aria-valuemax={items.length || 1} aria-valuenow={earned}><i style={{ width: `${items.length ? Math.round(earned / items.length * 100) : 0}%` }} /></span>
    <nav className="h7-tabs" aria-label="Фильтр наград">{([
      ['all', 'Все'], ['earned', 'Получено'], ['locked', 'Впереди'],
    ] as [Filter, string][]).map(([key, label]) => <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}</nav>
    {notice && !selected && <p className="h7-quest-note" role="status">{notice}</p>}
    {error && !selected && <p className="h7-error" role="alert">{error} <button className="h7-link" onClick={load}>Повторить</button></p>}
    {loading ? <p className="h7-quest-note" role="status">Загружаем награды…</p> : <div className="h7-award-grid">{shown.map((award, index) => {
      const isPinned = pinnedKeys.has(award.key);
      return <button key={award.key} type="button" className="h7-award" data-earned={award.earned} data-pinned={isPinned} aria-label={`${award.name}: ${award.earned ? 'получено' : 'ещё не получено'}. Открыть`} onClick={() => setSelected(award)}>
        {isPinned && <i className="h7-award-pin" aria-hidden="true"><Pin size={11} /></i>}
        <AchievementEmblem icon={achievementGlyph(award.key)} achievementKey={award.key} level={award.level} tone={index} locked={!award.earned} size={56} />
        <b>{award.name}</b>
        <small>{award.earned ? <><Check size={12} aria-hidden="true" />Получено</> : `+${Math.round(award.reward_xp)} XP`}</small>
      </button>;
    })}</div>}
    {!loading && !error && shown.length === 0 && <p className="h7-quest-note">{filter === 'earned' ? 'Первые награды ещё впереди.' : filter === 'locked' ? 'Все награды получены.' : 'Наград пока нет.'}</p>}
    {selected && <AchievementDetails award={selected} pinned={pinnedKeys.has(selected.key)} busy={busy !== null} pinUnavailable={pinsStatus !== 'ready'} notice={notice} error={error} onPin={() => void togglePin(selected)} onClose={() => { setSelected(null); setNotice(''); }} />}
  </section>;
}
