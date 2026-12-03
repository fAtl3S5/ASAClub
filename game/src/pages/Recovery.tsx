import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Activity, Check, CheckCircle2, History, RotateCcw } from 'lucide-react';
import { api, type RecoveryResult } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import { StateTabs, StateField, StateScale, StateTrend, stateDate, type StateView } from '../components/AthleteStateUI';
import type { Field } from '../health/config';
import { useWorkspaceScroll } from '../health/useWorkspaceScroll';
import '../health-workspace.css';

interface RecoveryHistoryItem { date: string; score: number; wellbeing: number; }
const fields: Field[] = [
  { key:'morning_pulse', label:'Утренний пульс, уд/мин', type:'number', min:1, step:'1' },
  { key:'norm_pulse', label:'Обычный пульс, уд/мин', type:'number', min:1, step:'any' },
  { key:'pulse_before_genchi', label:'Пульс до пробы, уд/мин', type:'number', min:1, step:'1' },
  { key:'pulse_after_genchi', label:'Пульс после пробы, уд/мин', type:'number', min:1, step:'1' },
  { key:'genchi_sec', label:'Проба Генчи, сек', type:'number', min:0, step:'1' },
  { key:'bolt_sec', label:'BOLT, сек', type:'number', min:0, step:'1' },
];
const cleanLabel = (text: string) => text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim();

export default function Recovery() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const returnTo = state?.returnTo === '/routine' ? '/routine' : '/functions/state';
  const [view, setView] = useState<StateView>('entry');
  const [busy, setBusy] = useState(false);
  const writeLock = useRef(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RecoveryResult | null>(null);
  const workspace = useWorkspaceScroll(view, result !== null);
  const [history, setHistory] = useState<RecoveryHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [retry, setRetry] = useState(0);
  const [form, setForm] = useState<Record<string, string>>(() => ({ ...Object.fromEntries(fields.map(field => [field.key, ''])), wellbeing:'' }));
  useEffect(() => {
    let alive = true;
    setHistoryLoading(true); setHistoryError('');
    api.recoveryHistory().then(items => { if (alive) setHistory(items); })
      .catch(e => { if (alive) setHistoryError(e.message); })
      .finally(() => { if (alive) setHistoryLoading(false); });
    return () => { alive = false; };
  }, [retry]);
  function set(key: string, value: string) { setForm(current => ({ ...current, [key]:value })); setError(''); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (writeLock.current || result || !event.currentTarget.reportValidity()) return;
    writeLock.current = true;
    setBusy(true); setError('');
    try {
      const saved = await api.saveRecovery(Object.fromEntries(Object.entries(form).map(([key, value]) => [key, Number(value)])));
      setResult(saved); setRetry(value => value + 1);
      window.dispatchEvent(new Event('asa:player-changed'));
    } catch (e) { setError((e as Error).message); }
    finally { writeLock.current = false; setBusy(false); }
  }
  const entryField = (field: Field) => <StateField key={field.key} field={field} value={form[field.key]} onChange={value => set(field.key, value)} />;
  const points = [...history].reverse().map(item => ({ day:item.date, value:item.score }));
  const loadingHistory = historyLoading ? <p className="sport-inline-state" role="status">Загружаем замеры...</p> : historyError ? <div className="state-error" role="alert"><p>Не удалось загрузить замеры. {historyError}</p><button onClick={() => setRetry(value => value + 1)}>Повторить загрузку</button></div> : null;
  return <div ref={workspace} className="sport-page function-measurement athlete-state-page health-workspace asa-hut hf hf-tool" data-kind="recovery">
    <FunctionToolHeader id="recovery" backTo={returnTo} compact description="Индекс по твоим замерам" />
    <StateTabs view={view} onChange={setView} disabled={busy} />
    {view === 'entry' && !result && !historyLoading && !historyError && history[0] && <div className="state-recovery-latest"><span>Последний замер · {stateDate(history[0].date)}</span><strong>{history[0].score}<small> / 100</small></strong></div>}
    {view === 'entry' && <section className="sport-section">
      {result ? <>
        <p className="health-success" role="status"><CheckCircle2 size={18} />Замер сохранён</p>
        <div className="state-recovery-result"><div className="state-score" role="meter" aria-label="Индекс восстановления" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.score} style={{ '--score-progress':`${Math.min(100, Math.max(0, result.score))}%` } as CSSProperties}><div><strong>{result.score}</strong><small>из 100</small></div></div><div><h2>Индекс восстановления</h2><p>Расчёт по твоим показателям. Это не медицинское заключение и не допуск к нагрузке.</p></div></div>
        <details className="state-result-details"><summary>Показатели замера</summary><dl className="state-result-values">{[...fields, { key:'wellbeing', label:'Самочувствие, 1–10' }].map(field => <div key={field.key}><dt>{field.label}</dt><dd>{form[field.key]}</dd></div>)}</dl></details>
        {!!result.flags.length && <div className="state-result-flags"><b>Отметки расчёта</b>{result.flags.map((flag, i) => <p key={i}>{cleanLabel(flag)}</p>)}</div>}
        <button className="state-primary" onClick={() => setView('dynamics')}><Activity size={18} />Посмотреть динамику</button>
        <div className="state-next-actions"><button className="health-outline" onClick={() => setView('history')}><History size={17} />История</button><button className="health-outline" onClick={() => { setResult(null); setForm({ ...Object.fromEntries(fields.map(field => [field.key, ''])), wellbeing:'' }); }}><RotateCcw size={16} />Новый замер</button></div><button className="state-return" onClick={() => navigate(returnTo)}>{returnTo === '/routine' ? 'Вернуться к рутине' : 'Состояние атлета'}</button>
      </> : <form className="state-recovery-form" onSubmit={submit}>
        <div className="state-section-heading"><h2>Новый замер</h2><Activity size={18} /></div>
        <fieldset className="state-form-group" disabled={busy}><legend>Пульс и самочувствие</legend><div className="state-fields">{fields.slice(0, 2).map(entryField)}<StateScale name="wellbeing" label="Общее самочувствие, 1–10" value={form.wellbeing} ends={['Плохое', 'Отличное']} onChange={value => set('wellbeing', value)} /></div></fieldset>
        <fieldset className="state-form-group" disabled={busy}><legend>Результаты функциональных проб</legend><div className="state-fields">{fields.slice(2).map(entryField)}</div></fieldset>
        {error && <p className="state-error" role="alert">{error}</p>}
        <button className="state-primary" disabled={busy} type="submit"><Check size={18} />{busy ? 'Сохраняем...' : 'Рассчитать и сохранить'}</button>
        <details className="health-guide"><summary>О замере и расчёте</summary><p>Обычный пульс — твоё среднее значение за последние спокойные дни. Для сравнения используй одинаковые условия измерения.</p><p>Внеси результаты функциональных проб, выполненных по согласованному со специалистом протоколу. Не нужно увеличивать задержку дыхания ради балла.</p><p>Индекс помогает вести дневник, но сам по себе не определяет состояние здоровья или готовность к тренировке.</p></details>
      </form>}
    </section>}
    {view !== 'entry' && history.length >= 2000 && <p className="sport-inline-state">Показаны последние 2000 замеров.</p>}
    {view === 'dynamics' && <section className="sport-section"><div className="state-section-heading"><h2>Динамика восстановления</h2><span>За всё время</span></div>{loadingHistory ?? <StateTrend series={[{ label:'Индекс восстановления', unit:'/ 100', points }, { label:'Самочувствие', unit:'/ 10', points:[...history].reverse().map(item => ({ day:item.date, value:item.wellbeing })) }]} />}</section>}
    {view === 'history' && <section className="sport-section"><div className="state-section-heading"><h2>История замеров</h2><span>{history.length} записей</span></div>{loadingHistory ?? (history.length ? <div className="health-records">{history.map((item, i) => <article className="health-record" key={item.date + i}><header><time dateTime={item.date}>{stateDate(item.date)}</time><Activity size={18} /></header><dl><div><dt>Индекс восстановления</dt><dd>{item.score} / 100</dd></div><div><dt>Самочувствие</dt><dd>{item.wellbeing} / 10</dd></div></dl></article>)}</div> : <div className="state-empty"><Activity size={30} /><h2>Пока нет замеров</h2><p>Здесь будет история сохранённых результатов.</p></div>)}</section>}
  </div>;
}
