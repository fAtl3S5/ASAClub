import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Gem, RefreshCw } from 'lucide-react';
import { request } from '../api/client';
import HutSheet from './HutSheet';
import '../hm7-econ.css';

// «Перевыпуск карты»: re-roll ONE rating of your card for crystals. The new value lands inside the card's rarity
// range; the card's overall rating cannot fall more than one point or leave its rarity. The sheet shows the rating
// before and after. Opened from the card's perks block (HockeyPerks.PerkSlots).
type Attr = { id: string; title: string; base: number; value: number };
type View = {
  player_id: string; cost: number; crystals: number; range: [number, number]; ovr_floor: number; ovr_top: number;
  ovr_base: number; ovr: number; attrs: Attr[];
};
type Rolled = View & { attr: string; title: string; before: number; after: number };

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export default function HockeyCardReissue({ playerId, playerName, onClose, onChanged }: {
  playerId: string; playerName?: string; onClose: () => void; onChanged?: () => void;
}) {
  const [view, setView] = useState<View | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [last, setLast] = useState<Rolled | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tap = useRef('');   // one id per tap: a retry of the same request pays nothing

  useEffect(() => {
    let alive = true;
    request<View>(`/api/hockey/reissue/${encodeURIComponent(playerId)}`)
      .then(v => { if (alive) setView(v); })
      .catch(e => { if (alive) setError(errText(e)); });
    return () => { alive = false; };
  }, [playerId]);

  const roll = async () => {
    if (!view || !pick || busy) return;
    setBusy(true); setError('');
    tap.current ||= newId();
    try {
      const r = await request<Rolled>(`/api/hockey/reissue/${encodeURIComponent(playerId)}/attr`, {
        method: 'POST', body: JSON.stringify({ attr: pick, request_id: tap.current }) });
      tap.current = '';
      setLast(r); setView(r); onChanged?.();
    } catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };

  const short = !!view && view.crystals < view.cost;
  return (
    <HutSheet title="Перевыпуск карты" onClose={onClose} className="hm7-reissue-sheet">
      <div className="hm7-reissue">
        {!view && <p className={error ? 'hm7-ticket-error' : 'hm7-ticket-note'} role={error ? 'alert' : undefined}>{error || 'Загружаем карту…'}</p>}
        {view && (
          <>
            <p className="hm7-reissue-lead">
              {playerName ? <b>{playerName}. </b> : null}Выберите одну характеристику: она выпадет заново, от {view.range[0]} до {view.range[1]}.
              Общий рейтинг карты не упадёт ниже {view.ovr_floor} и не поднимется выше {view.ovr_top}.
            </p>
            <div className="hm7-reissue-top">
              <span>Рейтинг карты <b>{view.ovr}</b></span>
              <span className="hm7-gems"><Gem size={14} aria-hidden="true" />{view.crystals}</span>
            </div>

            {last && (
              <div className="hm7-reissue-result" role="status">
                <span>{last.title}</span>
                <b className="was">{last.before}</b>
                <ArrowRight size={18} aria-hidden="true" />
                <b className={last.after > last.before ? 'up' : last.after < last.before ? 'down' : undefined}>{last.after}</b>
              </div>
            )}

            <ul className="hm7-reissue-list" aria-label="Характеристики карты">
              {view.attrs.map(a => (
                <li key={a.id}>
                  <button type="button" aria-pressed={pick === a.id} disabled={busy} onClick={() => { setPick(a.id); setError(''); }}>
                    <span>{a.title}</span>
                    <b>{a.value}</b>
                    {a.value !== a.base && <small>было {a.base}</small>}
                  </button>
                </li>
              ))}
            </ul>

            {error && <p className="hm7-ticket-error" role="alert">{error}</p>}
            {short && <p className="hm7-ticket-note dim">Не хватает кристаллов: нужно {view.cost}. Кристаллы дают за сезон в Лиге и за самые трудные достижения.</p>}
            <div className="hm7-ticket-actions">
              <button type="button" className="hm7-btn ghost" onClick={onClose}>Назад</button>
              <button type="button" className="hm7-btn primary" disabled={busy || !pick || short} onClick={() => void roll()}>
                <RefreshCw size={16} aria-hidden="true" />{busy ? 'Выпускаем…' : pick ? 'Перевыпустить' : 'Выберите строку'}
                <small><Gem size={12} aria-hidden="true" /> {view.cost}</small>
              </button>
            </div>
          </>
        )}
      </div>
    </HutSheet>
  );
}
