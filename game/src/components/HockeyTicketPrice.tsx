import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Ticket, Users } from 'lucide-react';
import { request } from '../api/client';
import '../hm7-econ.css';

// The ticket price panel (SPEC7 C3): the player sets the price himself and sees how many fans will come and what
// the home game will bring BEFORE he saves. The server sends the whole scale at once (`curve`), so moving the
// slider needs no requests. Loads and saves itself; no props.
type Row = { price: number; attendance: number; gate: number; bar: number; merch: number; total: number; full: boolean };
type TicketView = {
  price: number; min: number; max: number; default: number; step: number; capacity: number; form_wins: number;
  town: { total: number; residents: number; buildings: number }; ceiling: number; fixed: number;
  forecast: Row; best_price: number; best_total: number; curve: Row[];
};

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU');
const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const townWord = (t: number) => (t >= 70 ? 'Большой город' : t >= 35 ? 'Город растёт' : t >= 10 ? 'Небольшой город' : 'Маленький город');

export default function HockeyTicketPrice() {
  const [view, setView] = useState<TicketView | null>(null);
  const [price, setPrice] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    request<TicketView>('/api/hockey/ticket')
      .then(v => { if (alive) { setView(v); setPrice(v.price); } })
      .catch(e => { if (alive) setError(errText(e)); });
    return () => { alive = false; };
  }, []);

  const row = useMemo(() => view?.curve.find(r => r.price === price) ?? view?.forecast, [view, price]);

  if (!view || !row) {
    return (
      <section className="hm7-ticket" aria-label="Цена билета">
        <h3 className="hm7-ticket-title"><Ticket size={18} aria-hidden="true" />Цена билета</h3>
        <p className={error ? 'hm7-ticket-error' : 'hm7-ticket-note'} role={error ? 'alert' : undefined}>{error || 'Считаем зрителей…'}</p>
      </section>
    );
  }

  const set = (p: number) => { setPrice(Math.max(view.min, Math.min(view.max, p))); setSaved(false); setError(''); };
  const changed = price !== view.price;
  const diff = row.total - view.forecast.total;
  const fill = Math.min(100, Math.round(row.attendance / view.capacity * 100));
  const save = async () => {
    if (busy || !changed) return;
    setBusy(true); setError('');
    try {
      const next = await request<TicketView>('/api/hockey/ticket', { method: 'PUT', body: JSON.stringify({ price }) });
      setView(next); setPrice(next.price); setSaved(true);
    } catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };
  // one plain line about what this price does
  const top = row.total >= view.best_total;
  const advice = row.full && price < view.best_price ? 'Аншлаг: билеты можно сделать дороже, зрители всё равно придут.'
    : top ? 'Лучшая касса для вашего города сейчас.'
    : price > view.best_price ? 'Дороговато для вашего города: часть зрителей останется дома.'
    : 'Билеты дешёвые: людей больше, но касса меньше.';

  return (
    <section className="hm7-ticket" aria-label="Цена билета">
      <header className="hm7-ticket-head">
        <h3 className="hm7-ticket-title"><Ticket size={18} aria-hidden="true" />Цена билета</h3>
        <span className="hm7-ticket-town" title="Жители и здания города">{townWord(view.town.total)} · {view.town.total} из 100</span>
      </header>

      <div className="hm7-ticket-control">
        <button type="button" className="hm7-ticket-step" aria-label="Дешевле" disabled={busy || price <= view.min} onClick={() => set(price - view.step)}>
          <Minus size={20} aria-hidden="true" />
        </button>
        <div className="hm7-ticket-value" aria-live="polite">
          <b>{price} ₳</b>
          <span>за 1 000 билетов</span>
        </div>
        <button type="button" className="hm7-ticket-step" aria-label="Дороже" disabled={busy || price >= view.max} onClick={() => set(price + view.step)}>
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
      <input className="hm7-ticket-range" type="range" min={view.min} max={view.max} step={view.step} value={price} disabled={busy}
        onChange={e => set(Number(e.target.value))} aria-label="Цена билета" aria-valuetext={`${price} ₳ за 1 000 билетов`} />
      <div className="hm7-ticket-scale" aria-hidden="true"><span>{view.min}</span><span>обычная {view.default}</span><span>{view.max}</span></div>

      <dl className="hm7-ticket-out">
        <div>
          <dt><Users size={14} aria-hidden="true" />Придёт зрителей</dt>
          <dd><b>{fmt(row.attendance)}</b> из {fmt(view.capacity)}</dd>
          <span className="hm7-ticket-bar" aria-hidden="true"><i style={{ width: `${fill}%` }} className={row.full ? 'full' : undefined} /></span>
        </div>
        <div>
          <dt>Касса за игру дома</dt>
          <dd><b className="hm7-money">{fmt(row.total)} ₳</b></dd>
          <span className="hm7-ticket-parts">билеты {fmt(row.gate)} · бар {fmt(row.bar)} · мерч {fmt(row.merch)}{view.fixed ? ` · город ${fmt(view.fixed)}` : ''}</span>
        </div>
      </dl>

      <p className="hm7-ticket-note">{advice}{!top
        ? <> Выгоднее всего <button type="button" className="hm7-ticket-link" disabled={busy} onClick={() => set(view.best_price)}>{view.best_price} ₳</button>.</>
        : null}</p>
      <p className="hm7-ticket-note dim">Чем больше в городе жителей и зданий, тем больше людей идёт на хоккей и тем дороже можно ставить билет. В гостях клуб получает пятую часть своей домашней кассы.</p>

      {error && <p className="hm7-ticket-error" role="alert">{error}</p>}
      <div className="hm7-ticket-actions">
        {changed && <button type="button" className="hm7-btn ghost" disabled={busy} onClick={() => set(view.price)}>Отмена</button>}
        <button type="button" className="hm7-btn primary" disabled={busy || !changed} onClick={() => void save()}>
          {busy ? 'Сохраняем…' : saved && !changed ? 'Сохранено' : changed ? <>Сохранить{diff !== 0 ? <small>{diff > 0 ? '+' : '−'}{fmt(Math.abs(diff))} ₳</small> : null}</> : 'Цена сохранена'}
        </button>
      </div>
    </section>
  );
}
