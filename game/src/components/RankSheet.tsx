import { useEffect, useRef } from 'react';
import type { RankInfo } from '../api/client';
import RankBadge, { rankMetal } from './RankBadge';
import type { CSSProperties } from 'react';
import Icon from './Icon';
import './rank-sheet.css';

export const cleanRankName = (value: string | null | undefined) => (value || '').replace(/<[^>]+>/g, '')
  .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{20E3}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
const number = (value: number) => Math.round(value).toLocaleString('ru-RU');

/** Полная лестница рангов по возрастанию XP и позиция атлета на ней. */
export function rankLadder(ranks: RankInfo[], totalXp: number, storedRank?: string | null) {
  const all = [...ranks].sort((a, b) => a.xp_required - b.xp_required);
  const byXp = all.reduce((found, rank, index) => rank.xp_required <= totalXp ? index : found, -1);
  const stored = cleanRankName(storedRank);
  const storedIndex = stored ? all.findIndex(rank => cleanRankName(rank.name) === stored) : -1;
  const index = Math.max(byXp, storedIndex);
  const current = index >= 0 ? all[index] : null;
  const next = all.slice(index + 1).find(rank => rank.xp_required > totalXp) || null;
  const base = current?.xp_required || 0;
  const pct = next ? Math.max(0, Math.min(100, (totalXp - base) / Math.max(1, next.xp_required - base) * 100)) : all.length ? 100 : 0;
  return { all, index, current, next, pct };
}

export default function RankSheet({ ranks, totalXp, storedRank, error, onRetry, onClose }: {
  ranks: RankInfo[]; totalXp: number; storedRank?: string | null; error?: boolean; onRetry?: () => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const currentRow = useRef<HTMLLIElement>(null);
  const { all, index, current, next, pct } = rankLadder(ranks, totalXp, storedRank);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  useEffect(() => { currentRow.current?.scrollIntoView({ block: 'center' }); }, [index]);

  return <dialog ref={dialog} className="rank-sheet" aria-labelledby="rank-sheet-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="rs-panel">
      <header className="rs-head">
        <h2 id="rank-sheet-title">Лестница рангов</h2>
        <button type="button" className="rs-close" onClick={onClose} aria-label="Закрыть"><Icon name="close" size={22} /></button>
      </header>
      <section className="rs-current" aria-label="Твой ранг">
        <span className="rs-plate rs-plate-lg" style={{ '--rb-glow': rankMetal(Math.max(0, index)).glow } as CSSProperties}><RankBadge index={Math.max(0, index)} size={124} /></span>
        <div className="rs-current-copy">
          <small>Твой ранг{all.length ? ` · ${index + 1} из ${all.length}` : ''}</small>
          <b>{cleanRankName(current?.name) || cleanRankName(storedRank) || 'Новый игрок'}</b>
          <span className="rs-track" role="progressbar" aria-label="Прогресс до следующего ранга" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: pct + '%' }} /></span>
          <span className="rs-next">{next ? <><strong>{number(next.xp_required - totalXp)} XP</strong> до «{cleanRankName(next.name)}»</> : all.length ? 'Высший ранг достигнут' : ''}</span>
        </div>
      </section>
      {error && !all.length ? <p className="rs-state" role="alert">Не удалось загрузить ранги. {onRetry && <button type="button" onClick={onRetry}>Повторить</button>}</p>
        : !all.length ? <p className="rs-state" role="status">Загружаем ранги…</p>
        : <ol className="rs-list">{all.map((rank, i) => {
          const state = i < index ? 'done' : i === index ? 'current' : 'locked';
          return <li key={rank.name} ref={i === index ? currentRow : undefined} className={'rs-item is-' + state} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="rs-plate" style={{ '--rb-glow': rankMetal(i).glow } as CSSProperties}><RankBadge index={i} size={86} locked={state === 'locked'} /></span>
            <div className="rs-item-copy">
              <span className="rs-item-top"><b>{cleanRankName(rank.name)}</b>{state === 'current' && <em>Сейчас</em>}{state === 'done' && <Icon name="check" size={16} />}</span>
              <small>{rank.xp_required ? 'от ' + number(rank.xp_required) + ' XP' : 'Стартовый ранг'}{state === 'locked' ? ' · ещё ' + number(rank.xp_required - totalXp) + ' XP' : ''}</small>
              {rank.description && <p>{rank.description}</p>}
            </div>
          </li>;
        })}</ol>}
    </div>
  </dialog>;
}
