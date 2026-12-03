import { Check, Coins, LockKeyhole, Pin, PinOff, Sparkles } from 'lucide-react';
import type { AchievementCatalogItem } from '../api/client';
import { achievementGlyph } from './Icon';
import { AchievementEmblem } from './GameEmblem';
import HubSheet from './HubSheet';
import '../hm7-hub.css';

export default function AchievementDetails({ award, pinned, busy, pinUnavailable = false, notice, error, onPin, onClose }: {
  award: AchievementCatalogItem; pinned: boolean; busy: boolean; notice: string; error: string;
  pinUnavailable?: boolean;
  onPin: () => void; onClose: () => void;
}) {
  return <HubSheet title={award.name} kicker={`Награда · уровень ${award.level}`} onClose={onClose} busy={busy} className="h7-award-sheet">
    <div className="h7-award-detail">
      <span className="h7-award-emblem"><AchievementEmblem icon={achievementGlyph(award.key)} achievementKey={award.key} level={award.level} locked={!award.earned} size={112} /></span>
      <span className={`h7-award-status${award.earned ? ' is-earned' : ''}`}>{award.earned ? <Check size={15} aria-hidden="true" /> : <LockKeyhole size={15} aria-hidden="true" />}{award.earned ? 'Получено' : 'Ещё не получено'}</span>
      <p>{award.description}</p>
      <div className="h7-award-bonus"><span><Sparkles size={16} aria-hidden="true" />+{Math.round(award.reward_xp)} XP</span><span className="gold"><Coins size={16} aria-hidden="true" />+{Math.round(award.reward_coins)} ₳</span></div>
    </div>
    {award.earned && <button className="h7-btn wide" disabled={busy || pinUnavailable} onClick={onPin}>{pinned ? <PinOff size={18} aria-hidden="true" /> : <Pin size={18} aria-hidden="true" />}{busy ? 'Сохраняем…' : pinUnavailable ? 'Выбор наград недоступен' : pinned ? 'Убрать с карточки' : 'Показать на карточке'}</button>}
    {notice && <p className="h7-quest-note" role="status">{notice}</p>}{error && <p className="h7-error" role="alert">{error}</p>}
    <button type="button" className="h7-btn line wide" onClick={onClose}>Назад</button>
  </HubSheet>;
}
