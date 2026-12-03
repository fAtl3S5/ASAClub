import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Activity, BarChart3, CheckCircle2, ChevronDown, ChevronRight, History, PenLine, Plus, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { HealthRecord } from '../api/health';
import type { Series } from '../health/series';
import type { Field } from '../health/config';
import { findFunction } from '../health/catalog';

export type StateView = 'entry' | 'dynamics' | 'history';
export const stateDate = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
const number = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });

export function StateTabs({ view, onChange, disabled = false }: { view: StateView; onChange: (view: StateView) => void; disabled?: boolean }) {
  const tabs: [StateView, string, LucideIcon][] = [['entry', 'Запись', PenLine], ['dynamics', 'Динамика', BarChart3], ['history', 'История', History]];
  return <nav className="state-tabs" aria-label="Разделы замера">{tabs.map(([id, label, Glyph]) => <button key={id} type="button" disabled={disabled} aria-pressed={view === id} onClick={() => onChange(id)}><Glyph size={17} /><span>{label}</span></button>)}</nav>;
}

export function StateCompletion({ record, fields, onView, onNew, nutrition = false, children }: { record: HealthRecord; fields: Field[]; onView: (view: StateView) => void; onNew: () => void; nutrition?: boolean; children?: ReactNode }) {
  const group = findFunction(String(record.data.kind))?.group;
  return <section className="sport-section state-completion" aria-label="Сохранённый результат">
    <div className="state-saved-heading"><CheckCircle2 size={30} /><div><h2 role="status">Запись сохранена</h2><time dateTime={record.day}>{stateDate(record.day)}</time></div></div>
    {children}
    <dl className="state-result-values">{fields.filter(field => record.data[field.key] != null && record.data[field.key] !== '').map(field => <div key={field.key}><dt>{field.label}</dt><dd>{field.options?.find(([key]) => key === String(record.data[field.key]))?.[1] ?? String(record.data[field.key])}</dd></div>)}</dl>
    {record.data.note && <p className="state-saved-note">{String(record.data.note)}</p>}
    <button className="state-primary" onClick={() => onView('dynamics')}><BarChart3 size={18} />Посмотреть динамику</button>
    <div className="state-next-actions"><button className="health-outline" onClick={() => onView('history')}><History size={17} />История</button><button className="health-outline" onClick={onNew}><Plus size={17} />Новая запись</button></div>
    <Link className="state-return" to={'/functions/' + (group?.id ?? (nutrition ? 'nutrition' : 'state'))}>{group?.title ?? 'Все функции'}<ChevronRight size={17} /></Link>
  </section>;
}

export function StateScale({ name, label, value, min = 1, max = 10, ends, onChange }: {
  name: string; label: string; value: string; min?: number; max?: number; ends: [string, string]; onChange: (value: string) => void;
}) {
  const id = useId();
  const progress = value === '' ? 0 : (Number(value) - min) / (max - min) * 100;
  return <div className="state-scale" style={{ '--scale-progress': `${Math.max(0, Math.min(100, progress))}%` } as CSSProperties}>
    <div className="state-scale-heading"><label htmlFor={id}>{label}</label><div><input id={id} name={name} type="number" inputMode="numeric" required min={min} max={max} step={1} placeholder="—" value={value} onChange={e => onChange(e.target.value)} /><span>/ {max}</span></div></div>
    <input className="state-range" aria-label={'Шкала: ' + label} type="range" min={min} max={max} step={1} value={value === '' ? min : Number(value)} onChange={e => onChange(e.target.value)} onPointerUp={e => { if (value === '') onChange(e.currentTarget.value); }} />
    <div className="state-scale-ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>
  </div>;
}

export function StateField({ field, value, onChange }: { field: Field; value: string; onChange: (value: string) => void }) {
  return <label className={'state-field state-field-' + field.key}><span>{field.label}{field.optional && <small> · необяз.</small>}</span>
    {field.options ? <select name={field.key} value={value} onChange={e => onChange(e.target.value)}>{field.options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
      : <input name={field.key} type={field.type ?? 'text'} inputMode={field.type === 'number' ? 'decimal' : undefined} required={!field.optional} min={field.min} max={field.max} step={field.step} maxLength={field.key === 'text_result' || field.key === 'schedule' ? 200 : 120} value={value} onChange={e => onChange(e.target.value)} />}
  </label>;
}

export function StateSnapshot({ records, fields }: { records: HealthRecord[]; fields: Field[] }) {
  const latest = [...records].sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id)[0];
  if (!latest) return null;
  const shown = fields.filter(field => field.type === 'number' && latest.data[field.key] !== null && latest.data[field.key] !== undefined);
  const context = fields.filter(field => ['source','method','context','region','side'].includes(field.key) && latest.data[field.key]).map(field => field.options?.find(([key]) => key === latest.data[field.key])?.[1] ?? latest.data[field.key]);
  return <details className="state-snapshot" aria-label="Последняя запись"><summary><span>Последняя запись</span><time dateTime={latest.day}>{stateDate(latest.day)}</time></summary>{!!context.length && <p className="state-snapshot-context">{context.join(' · ')}</p>}<dl>{shown.map(field => <div key={field.key}><dt>{field.label.split(',')[0]}</dt><dd>{number(Number(latest.data[field.key]))}<small>{field.key === 'sleep_hours' ? 'ч' : field.key === 'pulse' ? 'уд/мин' : field.key === 'hrv' ? 'мс' : '/ 10'}</small></dd></div>)}</dl></details>;
}

const readable = (label: string) => label.split(' · ').map(part => ({ sleep: 'Во сне', rest: 'В покое', other: 'Другие условия', unknown: 'Метрика не указана', head: 'Голова', neck: 'Шея', shoulder: 'Плечо', back: 'Спина', elbow: 'Локоть', wrist: 'Кисть', hip: 'Бедро', knee: 'Колено', ankle: 'Голеностоп', foot: 'Стопа', left: 'Слева', right: 'Справа', center: 'По центру', both: 'С обеих сторон' }[part] ?? part)).join(' · ');

export function StateTrend({ series }: { series: Series[] }) {
  const [selected, setSelected] = useState('');
  const [index, setIndex] = useState<number | null>(null);
  const fillId = useId();
  const current = series.find(item => item.label + item.unit === selected) ?? series[0];
  const plot = useRef<SVGSVGElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const [size, setSize] = useState({ width:320, height:180 });
  const hasData = !!current?.points.length;
  useLayoutEffect(() => {
    if (!plot.current) return;
    const element = plot.current;
    const resize = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width && rect.height) setSize({ width:rect.width, height:rect.height });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element); resize();
    return () => observer.disconnect();
  }, [hasData]);
  if (!current?.points.length) return <div className="state-empty"><Activity size={30} /><h2>Пока нет динамики</h2><p>Сохранённые замеры появятся здесь.</p></div>;
  const points = current.points;
  const activeIndex = Math.min(index ?? points.length - 1, points.length - 1);
  const active = points[activeIndex];
  const min = Math.min(...points.map(p => p.value)), max = Math.max(...points.map(p => p.value));
  const average = points.reduce((total, point) => total + point.value, 0) / points.length;
  const range = max - min || Math.max(max * .1, 1);
  const low = Math.max(0, min - range * .15), high = max + range * .15;
  const start = Date.parse(points[0].day), span = Date.parse(points[points.length - 1].day) - start;
  const floor = size.height - 12, ceiling = 16;
  const coords = points.map(p => ({ x: span ? 8 + (size.width - 16) * (Date.parse(p.day) - start) / span : size.width / 2, y: floor - (p.value - low) / (high - low) * (floor - ceiling) }));
  const currentPoint = coords[activeIndex];
  return <div className="health-chart state-trend">
    <span className="state-series-label">Показатель</span><details ref={menu} className="state-series-menu"><summary><span>{readable(current.label)}<small>{current.unit}</small></span><ChevronDown size={17} /></summary><div role="group" aria-label="Показатель">{series.map(s => <button type="button" className="state-series-option" key={s.label + s.unit} aria-pressed={s === current} onClick={() => { setSelected(s.label + s.unit); setIndex(null); if (menu.current) { menu.current.open = false; menu.current.querySelector('summary')?.focus(); } }}><span>{readable(s.label)}<small>{s.unit}</small></span></button>)}</div></details>
    <div className="state-trend-reading"><strong>{number(active.value)}<small>{current.unit}</small></strong><time dateTime={active.day}>{stateDate(active.day)}</time></div>
    <div className="state-plot"><div className="state-axis"><span>{number(high)}</span><span>{number((low + high) / 2)}</span><span>{number(low)}</span></div><svg ref={plot} viewBox={`0 0 ${size.width} ${size.height}`} role="img" aria-label={readable(current.label) + ': ' + number(active.value) + ' ' + current.unit + ', ' + stateDate(active.day)}>
      <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--state-accent)" stopOpacity=".2" /><stop offset="1" stopColor="var(--state-accent)" stopOpacity="0" /></linearGradient></defs>
      {[ceiling, (floor + ceiling) / 2, floor].map(y => <line key={y} x1="8" x2={size.width - 8} y1={y} y2={y} stroke="#ffffff12" />)}
      {coords.length > 1 && <><polygon points={`${coords[0].x},${floor} ${coords.map(p => p.x + ',' + p.y).join(' ')} ${coords[coords.length - 1].x},${floor}`} fill={`url(#${fillId})`} /><polyline points={coords.map(p => p.x + ',' + p.y).join(' ')} fill="none" stroke="var(--state-accent)" strokeWidth="2.5" strokeLinejoin="round" /></>}
      <line x1={currentPoint.x} x2={currentPoint.x} y1={ceiling} y2={floor} stroke="var(--state-accent)" opacity=".25" />
      {coords.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={i === activeIndex ? 4 : 2} fill={i === activeIndex ? '#edf7fa' : 'var(--state-accent)'}><title>{stateDate(points[i].day)}: {number(points[i].value)} {current.unit}</title></circle>)}
    </svg></div>
    <div className="state-chart-dates"><time>{stateDate(points[0].day)}</time><time>{stateDate(points[points.length - 1].day)}</time></div>
    {points.length > 1 && <input className="state-range" type="range" aria-label="Дата на графике" min={0} max={points.length - 1} step={1} value={activeIndex} aria-valuetext={stateDate(active.day) + ': ' + number(active.value) + ' ' + current.unit} onChange={e => setIndex(Number(e.target.value))} />}
    <dl className="state-chart-stats">{[['Минимум', min], ['Среднее', average], ['Максимум', max]].map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{number(Number(value))}</dd></div>)}</dl>
    <details className="state-values"><summary>Значения по дням</summary><ul>{points.map((p, i) => <li key={p.day + i}><time>{stateDate(p.day)}</time><b>{number(p.value)} {current.unit}</b></li>)}</ul></details>
  </div>;
}
