import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { healthApi, type HealthRecord, type RecordBody } from '../api/health';
import { api } from '../api/client';
import { tools, defaultValues } from '../health/config';
import HealthGate, { useHealthDay } from '../components/HealthGate';
import PainMap from '../components/PainMap';
import FunctionToolHeader from '../components/FunctionToolHeader';
import { ArrowLeft, Check, Pencil, Trash2, SlidersHorizontal } from 'lucide-react';
import { StateTabs, StateField, StateScale, StateSnapshot, StateTrend, StateCompletion, stateDate, type StateView } from '../components/AthleteStateUI';
import { buildSeries } from '../health/series';
import { useWorkspaceScroll } from '../health/useWorkspaceScroll';
import type { Field } from '../health/config';
import '../health-workspace.css';

const labels: Record<string, string> = { value: 'Выбранный метод', epley: 'Epley, кг', brzycki: 'Brzycki, кг', fat_mass: 'Жировая масса, кг', lean_mass: 'Безжировая масса, кг', tdee: 'Суточная оценка, ккал', planned_amount: 'Запланировано', taken_amount: 'Принято', total_mg: 'Кофеин, мг', status: 'Референс', protein_g: 'Белок, г', fat_g: 'Жиры, г', carbs_g: 'Углеводы, г', kcal: 'Энергия, ккал' };
const statuses: Record<string, string> = { below: 'Ниже указанного интервала', above: 'Выше указанного интервала', within: 'В указанном интервале', unknown: 'Не сравнивается' };
function Result({ result, kind }: { result: HealthRecord['result']; kind: string }) {
  if (!Object.keys(result).length) return null;
  return <dl className="health-results">{Object.entries(result).map(([key, value]) => <div key={key} className={key === 'notice' ? 'health-notice' : undefined}><dt>{key === 'notice' ? 'О расчёте' : key === 'value' ? ({ strength:'1ПМ, кг', bodyfat:'Оценка жира, %', energy:'Базовый обмен, ккал' }[kind] ?? labels[key]) : labels[key] ?? key}</dt><dd>{typeof value === 'number' ? value.toLocaleString('ru-RU', { maximumFractionDigits: 3 }) : statuses[value] ?? value}</dd></div>)}</dl>;
}

export default function Health({ fixedKind }: { fixedKind?: string }) {
  const { kind: param } = useParams();
  const kind = fixedKind ?? param ?? 'daily';
  if (!tools[kind]) return <div className="sport-page asa-hut hf hf-tool"><header className="ah-head"><Link className="ah-back" to="/functions" aria-label="Назад: Функции" title="Функции"><ArrowLeft size={18} aria-hidden="true" /></Link><div><span className="ah-kicker">Функции</span><h1 className="ah-title">Раздел не найден</h1></div></header><section className="sport-section ah-tile"><p className="ah-note">Такого инструмента нет. Выбери другой в каталоге.</p><Link className="ah-btn primary wide" to="/functions">Все функции</Link></section></div>;
  return <HealthGate><RecordEditor key={kind} kind={kind} /></HealthGate>;
}

function RecordEditor({ kind }: { kind: string }) {
  const tool = tools[kind], today = useHealthDay();
  const nutrition = ['meal', 'hydration', 'energy'].includes(kind);
  const specialFields = ['daily', 'cardio', 'pain'].includes(kind);
  const [view, setView] = useState<StateView>('entry');
  const [values, setValues] = useState(() => defaultValues(tool));
  const [day, setDay] = useState(today);
  const [note, setNote] = useState('');
  const [result, setResult] = useState<HealthRecord['result'] | null>(null);
  const [savedRecord, setSavedRecord] = useState<HealthRecord | null>(null);
  const workspace = useWorkspaceScroll(view, savedRecord !== null);
  const [items, setItems] = useState<HealthRecord[]>([]);
  const days = 0;
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<number>();
  const [truncated, setTruncated] = useState(false);
  const [retry, setRetry] = useState(0);
  const requestId = useRef(crypto.randomUUID());
  const writeLock = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const journalFields = kind === 'cardio' ? tool.fields.map(field => field.key === 'source' ? { ...field, label: 'Источник' } : field) : tool.fields;
  const fields = journalFields.filter(field => !field.when || field.when(values));
  useEffect(() => {
    let alive = true;
    setLoading(true); setHistoryError('');
    healthApi.history(kind, days).then(data => { if (alive) { setItems([...data.items].sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id)); setTruncated(data.truncated); } })
      .catch(e => { if (alive) setHistoryError(e.message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [kind, days, retry]);
  function changed() { setResult(null); setSavedRecord(null); setMessage(''); setError(''); requestId.current = crypto.randomUUID(); }
  function newEntry() {
    setEditing(undefined); setValues(defaultValues(tool)); setNote(''); setDay(today); changed(); setView('entry');
    requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('input')?.focus());
  }
  function body(): RecordBody {
    const data: HealthRecord['data'] = { kind, note };
    for (const field of fields) {
      const value = values[field.key]?.trim() ?? '';
      if (!value && field.optional) continue;
      data[field.key] = field.type === 'number' || field.key === 'activity' ? Number(value) : value;
    }
    return { request_id: requestId.current, day, data };
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (writeLock.current || message || !form.current?.reportValidity()) return;
    if (kind === 'cardio' && !values.pulse?.trim() && !values.hrv?.trim()) {
      setError('Внеси пульс или HRV. Достаточно одного показателя.');
      form.current.querySelector<HTMLInputElement>('[name="pulse"]')?.focus();
      return;
    }
    writeLock.current = true;
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await healthApi.save(body(), editing);
      setSavedRecord(saved);
      setItems(current => [saved, ...current.filter(item => item.id !== saved.id)].sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id));
      setResult(saved.result); setEditing(undefined); requestId.current = crypto.randomUUID();
      setMessage('Запись сохранена'); setRetry(n => n + 1);
    } catch (e) { setError((e as Error).message); }
    finally { writeLock.current = false; setBusy(false); }
  }
  async function calculate() {
    if (writeLock.current || !form.current?.reportValidity()) return;
    writeLock.current = true;
    setBusy(true); setError(''); setMessage('');
    try { setResult((await healthApi.calculate(body())).result); }
    catch (e) { setError((e as Error).message); }
    finally { writeLock.current = false; setBusy(false); }
  }
  function edit(record: HealthRecord) {
    setView('entry');
    setEditing(record.id); setDay(record.day); setNote(String(record.data.note ?? ''));
    setValues({ ...defaultValues(tool), ...Object.fromEntries(Object.entries(record.data).map(([k,v]) => [k,v === null ? '' : String(v)])) });
    changed(); requestAnimationFrame(() => form.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  }
  async function remove(id: number) {
    if (writeLock.current) return;
    if (!window.confirm('Удалить эту запись без возможности восстановления?')) return;
    writeLock.current = true;
    setBusy(true); setError('');
    try {
      await healthApi.remove(id); setItems(current => current.filter(item => item.id !== id));
      if (editing === id) { setEditing(undefined); setValues(defaultValues(tool)); setNote(''); changed(); }
      if (savedRecord?.id === id) { setSavedRecord(null); setMessage(''); setResult(null); }
      setRetry(n => n + 1);
    }
    catch (e) { setError((e as Error).message); }
    finally { writeLock.current = false; setBusy(false); }
  }
  const visible = items.filter(item => [...Object.values(item.data), ...tool.fields.map(field => field.options?.find(([value]) => value === item.data[field.key])?.[1])].some(value => String(value ?? '').toLocaleLowerCase().includes(query.toLocaleLowerCase())));
  const guide = <details className="health-guide"><summary>Как вносить данные{tool.calculation ? ' и чем отличаются формулы' : ''}</summary>{tool.help.map(line => <p key={line}>{line}</p>)}</details>;
  return <div ref={workspace} className="sport-page health-page function-measurement athlete-state-page health-workspace asa-hut hf hf-tool" data-kind={kind}>
    <FunctionToolHeader id={kind} description={tool.intro} compact />
    <StateTabs view={view} onChange={setView} disabled={busy} />
    {specialFields && view === 'entry' && !savedRecord && !loading && !historyError && <StateSnapshot records={items} fields={tool.fields} />}
    {error && view !== 'entry' && <p className="state-error" role="alert">{error}</p>}
    {view === 'entry' && savedRecord && <StateCompletion record={savedRecord} fields={journalFields} onView={setView} onNew={newEntry} nutrition={nutrition}><Result result={savedRecord.result} kind={kind} /></StateCompletion>}
    <section className="sport-section" hidden={view !== 'entry' || savedRecord !== null}><form ref={form} onSubmit={submit} className="health-form">
      <div className="state-section-heading"><h2>{editing ? 'Редактирование записи' : 'Новая запись'}</h2><SlidersHorizontal size={18} /></div>
      <fieldset disabled={busy}>
        <div className={kind === 'daily' ? 'state-date-sleep' : undefined}><label className="state-field state-field-day"><span>Дата</span><input name="day" type="date" required value={day} max={today} onChange={e => { setDay(e.target.value); changed(); }} /></label>{kind === 'daily' && <StateField field={fields.find(field => field.key === 'sleep_hours')!} value={values.sleep_hours} onChange={value => { setValues(v => ({ ...v, sleep_hours:value })); changed(); }} />}</div>
        {!specialFields ? <div className="state-fields nutrition-fields">{fields.map(field => <StateField key={field.key} field={field} value={values[field.key] ?? ''} onChange={value => { setValues(v => ({ ...v, [field.key]:value })); changed(); }} />)}</div> : <AthleteFields kind={kind} fields={fields} values={values} disabled={busy} set={patch => { setValues(v => ({ ...v, ...patch })); changed(); }} />}
        <details className="state-note-disclosure" open={note ? true : undefined}><summary>Заметка <span>необязательно</span></summary><label className="health-note"><span className="sr-only">Заметка к замеру</span><textarea rows={2} maxLength={1000} value={note} onChange={e => { setNote(e.target.value); changed(); }} /></label></details>
      </fieldset>
      {error && <p className="state-error" role="alert">{error}</p>}
      {result && <Result result={result} kind={kind} />}
      <div className="health-actions">
        {tool.calculation && <button type="button" disabled={busy} className="health-outline" onClick={calculate}>Рассчитать</button>}
        <button disabled={busy || !!message} className="state-primary" type="submit"><Check size={18} />{busy ? 'Сохраняем...' : editing ? 'Сохранить изменения' : 'Сохранить запись'}</button>
        {editing && <button type="button" disabled={busy} className="health-outline" onClick={newEntry}>Отмена</button>}
      </div>
    </form>{guide}</section>
    <section className="sport-section" hidden={view === 'entry'}><div className="state-history-toolbar"><h2>{view === 'dynamics' ? 'Динамика показателей' : 'Сохранённые записи'}</h2><span>За всё время</span></div>
      {view === 'history' && <label>Поиск в записях<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>}
      {loading ? <p role="status" className="sport-inline-state">Загружаем историю...</p> : historyError ? <p role="alert" className="health-error">{historyError} <button className="sport-text-link" onClick={() => setRetry(n => n + 1)}>Повторить загрузку</button></p> : <>
        {truncated && <p role="status">Показаны последние 2000 записей.</p>}
        {view === 'dynamics' && <StateTrend series={buildSeries(items)} />}
        {!visible.length && view === 'history' && <p className="sport-inline-state">{query ? 'По этому запросу записей нет.' : 'В этом периоде записей пока нет.'}</p>}
        {view === 'history' && <div className="health-records">{visible.map(item => <article key={item.id} className="health-record"><header><time dateTime={item.day}>{stateDate(item.day)}</time><div><button disabled={busy} aria-label="Редактировать запись" title="Редактировать" onClick={() => edit(item)}><Pencil size={16} /></button><button disabled={busy} aria-label="Удалить запись" title="Удалить" onClick={() => remove(item.id)}><Trash2 size={16} /></button></div></header>
          <dl>{journalFields.filter(field => item.data[field.key] !== undefined && item.data[field.key] !== null && item.data[field.key] !== '').map(field => <div key={field.key}><dt>{field.label}</dt><dd>{field.options?.find(([v]) => v === String(item.data[field.key]))?.[1] ?? String(item.data[field.key])}</dd></div>)}</dl>
          <Result result={item.result} kind={kind} />{item.data.note && <p>{String(item.data.note)}</p>}
        </article>)}</div>}
      </>}
      {(kind === 'strength' || kind === 'bodyfat') && <LegacyHistory kind={kind} />}
    </section>
  </div>;
}

function AthleteFields({ kind, fields, values, disabled, set }: { kind: string; fields: Field[]; values: Record<string, string>; disabled: boolean; set: (patch: Record<string, string>) => void }) {
  const field = (key: string) => {
    const item = fields.find(f => f.key === key)!;
    return <StateField key={key} field={item} value={values[key] ?? ''} onChange={value => set({ [key]: value })} />;
  };
  if (kind === 'pain') return <>
    <div className="state-pain-figure"><PainMap value={values.region} side={values.side} disabled={disabled} onChange={(region, side) => set({ region, side })} /><div>{field('region')}{field('side')}</div></div>
    <StateScale name="intensity" label="Боль, 0–10" value={values.intensity} min={0} ends={['Боли нет', 'Максимальная']} onChange={value => set({ intensity: value })} />
  </>;
  if (kind === 'daily') return <div className="state-fields">
    {(['energy', 'fatigue', 'mood'] as const).map(key => <StateScale key={key} name={key} label={fields.find(f => f.key === key)!.label} value={values[key]} ends={key === 'fatigue' ? ['Нет усталости', 'Сильная усталость'] : ['Низкое', 'Высокое']} onChange={value => set({ [key]: value })} />)}
  </div>;
  return <>
    <div className="state-fields state-vitals">{field('pulse')}{field('hrv')}</div>
    <fieldset className="state-form-group state-source-group"><legend>Источник измерения</legend><div className="state-fields"><StateField field={{ ...fields.find(item => item.key === 'source')!, label: 'Приложение или устройство' }} value={values.source} onChange={value => set({ source: value })} /><div className="state-source-options" aria-label="Источники измерений">{['WHOOP', 'Garmin', 'Apple Health'].map(source => <button key={source} type="button" aria-pressed={values.source === source} onClick={() => set({ source })}>{source}</button>)}</div>{field('method')}{field('context')}</div></fieldset>
  </>;
}

function LegacyHistory({ kind }: { kind: string }) {
  const [rows, setRows] = useState<{ date: string; value: number }[] | null>(null);
  const [error, setError] = useState('');
  async function load() {
    setError('');
    try { setRows(kind === 'strength' ? (await api.strengthHistory()).map(r => ({ date:r.date,value:r.one_rm })) : (await api.bodyfatHistory()).map(r => ({ date:r.date,value:r.body_fat }))); }
    catch (e) { setError((e as Error).message); }
  }
  return <details className="health-guide"><summary>Архив прежнего калькулятора</summary><p>Прежние результаты сохранены отдельно и не смешиваются с выбранными формулами. У старого расчета Navy была ошибка единиц: результаты процента жира требуют повторного расчета по исходным обхватам.</p><button className="sport-text-link" onClick={load}>Загрузить архив</button>{error && <p role="alert">{error}</p>}{rows?.map((r,i) => <p key={i}>{r.date}: {r.value}</p>)}{rows?.length === 0 && <p>Архив пуст.</p>}</details>;
}
