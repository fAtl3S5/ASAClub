import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, TicketPercent } from 'lucide-react';
import { api } from '../../api/client';
import ShopDialog from './ShopDialog';

export default function SubscriptionDiscount({ revision, onChanged }: { revision: number; onChanged: () => void }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.premiumDiscounts>> | null>(null);
  const [rub, setRub] = useState(0);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const guard = useRef(false);
  const intent = useRef<{ rub: number; id: string } | null>(null);
  const loadVersion = useRef(0);
  async function load() {
    const version = ++loadVersion.current;
    try {
      const next = await api.premiumDiscounts();
      if (version !== loadVersion.current) return;
      setData(next); setError('');
      setRub(value => next.steps.some(step => step.rub === value) ? value : next.steps[0]?.rub || 0);
    } catch (e) { if (version === loadVersion.current) setError(e instanceof Error ? e.message : 'Не удалось загрузить скидки'); }
  }
  useEffect(() => { void load(); return () => { loadVersion.current++; }; }, [revision]);
  const selected = data?.steps.find(step => step.rub === rub);
  const cost = selected?.coins || 0;
  async function buy() {
    if (guard.current || !selected || !data?.can_request) return;
    guard.current = true; setBusy(true); setError('');
    if (!intent.current || intent.current.rub !== rub) intent.current = { rub, id: crypto.randomUUID() };
    try {
      await api.premiumRequest(rub, intent.current.id);
      intent.current = null; setConfirm(false); onChanged(); void load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Заявка не отправлена'); }
    finally { guard.current = false; setBusy(false); }
  }
  return <section className="store-discount" aria-labelledby="discount-heading">
    <div className="store-discount-heading"><span className="store-kicker">ASA / MEMBERSHIP</span><TicketPercent size={28} /><h2 id="discount-heading">Скидка на подписку</h2><p>Месячный абонемент</p></div>
    {!data ? <div className="store-discount-controls">{error ? <><p role="alert">{error}</p><button onClick={() => void load()}>Повторить</button></> : <p role="status">Загружаем условия...</p>}</div> : <div className="store-discount-controls">
      {data.pending ? <div className="store-discount-status"><Check size={24} /><strong>Заявка на {data.pending.discount_rub} ₽ отправлена</strong><p>Администратор выдаст промокод. Он появится в истории магазина.</p><small>Списано {data.pending.coins_spent.toLocaleString('ru-RU')} монет</small></div> : !data.can_request ? <div className="store-discount-status"><strong>Скидка уже получена</strong><p>Следующая заявка: {data.active_until ? new Date(data.active_until).toLocaleDateString('ru-RU') : 'после обработки текущей'}.</p></div> : <>
        <div className="store-discount-value"><strong>{rub.toLocaleString('ru-RU')} <span>₽</span></strong><span>за {cost.toLocaleString('ru-RU')} монет</span></div>
        <label htmlFor="discount-amount">Сумма скидки</label>
        <select id="discount-amount" value={rub} onChange={e => setRub(Number(e.target.value))}>{data.steps.map(step => <option key={step.rub} value={step.rub}>{step.rub} ₽ / {step.coins.toLocaleString('ru-RU')} монет</option>)}</select>
        <button className="store-primary" disabled={!selected || busy || data.coins < cost} onClick={() => { setError(''); setConfirm(true); }}>{data.coins < cost ? 'Недостаточно монет' : 'Получить скидку'}<ArrowRight size={18} /></button>
      </>}
      {error && !confirm && <p className="store-error" role="alert">{error}</p>}
    </div>}
    {confirm && <ShopDialog title="Заявка на скидку" busy={busy} onClose={() => setConfirm(false)}><p>Скидка {rub} ₽ на месячный абонемент за <strong>{cost.toLocaleString('ru-RU')} монет</strong>.</p><p>Промокод выдаёт администратор. При отклонении заявки монеты возвращаются.</p>{error && <p className="store-error" role="alert">{error}</p>}<button className="store-primary" disabled={busy} onClick={() => void buy()}>{busy ? 'Отправляем...' : 'Подтвердить заявку'}<Check size={18} /></button></ShopDialog>}
  </section>;
}
