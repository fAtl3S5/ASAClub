import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import '../hm7-hub.css';
import { api, type AchievementCatalogItem, type PinnedAchievement } from '../api/client';
import { AchievementEmblem } from './GameEmblem';
import { achievementGlyph } from './Icon';

export default function AchievementSlots({ pinned, items, onChange, disabled, onBusy }: {
  pinned: PinnedAchievement[]; items: AchievementCatalogItem[]; onChange: (items: PinnedAchievement[]) => void; disabled: boolean; onBusy: (busy: boolean) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const savingRef = useRef(false);
  async function save(next: PinnedAchievement[]) {
    if (savingRef.current || disabled) return;
    savingRef.current = true;
    setSaving(true); onBusy(true); setMessage(''); setFailed(false);
    try { await api.setPinnedAchievements(next.map(item => item.key)); onChange(next); setMessage('Награды в профиле обновлены'); }
    catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : 'Не удалось сохранить'); }
    finally { savingRef.current = false; setSaving(false); onBusy(false); }
  }
  function move(index: number, direction: number) { const next = [...pinned]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; void save(next); }
  return <section className="h7-slots" aria-label="Три главные награды"><div className="h7-sec-head"><b>На моей карточке</b><small>{pinned.length} из 3</small></div><div className="h7-slots-grid">{[0, 1, 2].map(index => {
    const item = pinned[index];
    return <div key={index} className={`h7-slot${item ? ' is-set' : ''}`}>
      <label className="h7-slot-pick">
        {item ? <AchievementEmblem icon={achievementGlyph(item.key)} achievementKey={item.key} size={48} level={item.level || 1} /> : <span className="h7-slot-empty"><Plus size={24} aria-hidden="true" /></span>}
        <b>{item?.name || 'Выбрать'}</b>
        <select aria-label={`Награда на месте ${index + 1}`} disabled={saving || disabled} value={item?.key || ''} onChange={e => {
          const next = [...pinned]; const chosen = items.find(award => award.key === e.target.value);
          if (chosen) next[index] = chosen; else next.splice(index, 1);
          void save(next.filter(Boolean));
        }}><option value="">Не выбрана</option>{items.filter(award => award.earned && (!pinned.some(pin => pin.key === award.key) || award.key === item?.key)).map(award => <option value={award.key} key={award.key}>{award.name}</option>)}</select>
      </label>
      <div className="h7-slot-order"><button title="Левее" aria-label={`Переместить награду ${index + 1} левее`} disabled={saving || disabled || !item || index === 0} onClick={() => move(index, -1)}><ArrowLeft size={16} aria-hidden="true" /></button><button title="Правее" aria-label={`Переместить награду ${index + 1} правее`} disabled={saving || disabled || !item || index >= pinned.length - 1} onClick={() => move(index, 1)}><ArrowRight size={16} aria-hidden="true" /></button></div>
    </div>;
  })}</div>{message && <p className={failed ? 'h7-error' : 'h7-quest-note'} role={failed ? 'alert' : 'status'}>{message}</p>}</section>;
}
