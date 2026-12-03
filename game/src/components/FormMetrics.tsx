import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import Icon from './Icon';
import type { IconTone } from './Icon3D';
import type { MetricHistory, Sample } from './MetricChart';

export type FormMetricDefinition = { key: string; title: string; unit: string; icon: string; tone: string; iconTone?: IconTone };
export const FORM_METRICS: FormMetricDefinition[] = [
  { key: 'weight', title: 'Вес', unit: 'кг', icon: 'body', tone: 'var(--gold)', iconTone: 'gold' },
  { key: 'height', title: 'Рост', unit: 'см', icon: 'mobility', tone: 'var(--ice)', iconTone: 'ice' },
  { key: 'sleep', title: 'Сон', unit: 'ч', icon: 'clock', tone: 'var(--violet)', iconTone: 'violet' },
  { key: 'pulse', title: 'Пульс', unit: 'уд/мин', icon: 'heart', tone: 'var(--coral)', iconTone: 'coral' },
  { key: 'steps', title: 'Шаги', unit: 'шагов', icon: 'path', tone: 'var(--mint)', iconTone: 'mint' },
  { key: 'feelings', title: 'Самочувствие', unit: '/10', icon: 'health', tone: 'var(--ice)', iconTone: 'ice' },
  { key: 'recovery', title: 'Восстановление', unit: '/100', icon: 'recovery', tone: 'var(--mint)', iconTone: 'mint' },
  { key: 'mobility', title: 'Мобильность', unit: '/100', icon: 'mobility', tone: 'var(--violet)', iconTone: 'violet' },
  { key: 'jump', title: 'Прыжок', unit: 'см', icon: 'rocket', tone: 'var(--gold)', iconTone: 'gold' },
];
export const pendingHistory: MetricHistory = { rows: [], status: 'loading' };
export const loadHistory = async (key: string, request: Promise<Sample[]>): Promise<readonly [string, MetricHistory]> => {
  try {
    const rows = (await request).filter(row => Number.isFinite(row.value) && Number.isFinite(Date.parse(row.date)))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    return [key, { rows, status: 'ready' }];
  } catch {
    return [key, { rows: [], status: 'error' }];
  }
};
const date = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

function EmptyMetricChart({ metric, status }: { metric: FormMetricDefinition; status: MetricHistory['status'] }) {
  const label = status === 'loading' ? 'Загружаем замеры' : status === 'error' ? 'Не удалось загрузить' : 'Пока нет замеров';
  return <>
    <svg className="fs-line fs-line--empty" viewBox="0 0 240 48" role="img" aria-label={`${metric.title}: ${label}`} preserveAspectRatio="none">
      <path className="fs-empty-grid" d="M4 8H236M4 24H236M4 40H236" />
      <path className="fs-empty-stroke" d="M4 34 C42 34 51 20 83 24 S132 38 163 27 S204 19 236 22" />
      <circle cx="4" cy="34" r="2.5" /><circle cx="83" cy="24" r="2.5" /><circle cx="163" cy="27" r="2.5" /><circle cx="236" cy="22" r="2.5" />
    </svg>
    <div className="fs-line-dates fs-line-dates--empty"><span>{label}</span><span>Заполни чек-ин</span></div>
  </>;
}

export function FormMetric({ metric, data, showHistory = false, precision = 1 }: { metric: FormMetricDefinition; data: MetricHistory; showHistory?: boolean; precision?: number }) {
  const fmt = (value: number | undefined) => value == null ? '—' : value.toLocaleString('ru-RU', { maximumFractionDigits: precision });
  const points = data.rows, latest = points[0];
  const ordered = [...points].reverse();
  const values = ordered.map(point => point.value);
  const min = Math.min(...values), max = Math.max(...values), range = max - min || 1;
  const start = Date.parse(ordered[0]?.date), span = Date.parse(latest?.date) - start;
  const coords = ordered.map(point => ({ x: span ? 4 + (Date.parse(point.date) - start) / span * 232 : 120, y: max === min ? 24 : 42 - (point.value - min) / range * 32 }));
  return <article className="fs-card" data-metric={metric.key} style={{ '--fs-tone': metric.tone } as CSSProperties}>
    <div className="fs-card-head"><span className="fs-icon"><Icon name={metric.icon} size={20} tone={metric.iconTone} /></span><span><b>{metric.title}</b><small>{data.status === 'loading' ? 'Загрузка' : data.status === 'error' ? 'Недоступно' : latest ? date(latest.date) : 'Нет данных'}</small></span></div>
    <strong className="fs-value">{fmt(latest?.value)}{latest && <small> {metric.unit}</small>}</strong>
    {latest ? <>
      <svg className="fs-line" viewBox="0 0 240 48" role="img" aria-label={`${metric.title}: ${fmt(latest.value)} ${metric.unit}, ${date(latest.date)}`} preserveAspectRatio="none">
        {coords.length > 1 && <polyline points={coords.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
        {coords.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={i === coords.length - 1 ? 3 : 1.5} fill="currentColor"><title>{date(ordered[i].date)}: {fmt(ordered[i].value)} {metric.unit}</title></circle>)}
      </svg>
      <div className="fs-line-dates"><time>{date(ordered[0].date)}</time>{points.length > 1 && <time>{date(latest.date)}</time>}</div>
    </> : <EmptyMetricChart metric={metric} status={data.status} />}
    {showHistory && latest && <details className="fs-records">
      <summary>Все записи <span>{points.length}</span></summary>
      <div className="fs-records-scroll" tabIndex={0} role="region" aria-label={`${metric.title}: история записей`}>
        <table><caption>{metric.key === 'steps' ? 'Шаги за предыдущий день' : metric.title}</caption>
          <thead><tr><th scope="col">Дата чек-ина</th><th scope="col">{metric.unit}</th></tr></thead>
          <tbody>{points.map(point => <tr key={point.date}><td><time dateTime={point.date}>{new Date(point.date + 'T12:00:00').toLocaleDateString('ru-RU')}</time></td><td>{fmt(point.value)}</td></tr>)}</tbody>
        </table>
      </div>
    </details>}
  </article>;
}

const HOME_METRICS = FORM_METRICS.filter(metric => ['weight', 'sleep', 'pulse', 'steps'].includes(metric.key));
export function HomeFormPreview() {
  const [history, setHistory] = useState<Record<string, MetricHistory>>({});
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setHistory({});
    Promise.all(HOME_METRICS.map(metric => loadHistory(metric.key, api.routineMetricHistory(metric.key))))
      .then(rows => { if (alive) setHistory(Object.fromEntries(rows)); });
    return () => { alive = false; };
  }, [retry]);
  return <>
    <div className="hm-form-preview">{HOME_METRICS.map(metric => <Link key={metric.key} to="/form" aria-label={metric.title + ': открыть дашборд'}><FormMetric metric={metric} data={history[metric.key] || pendingHistory} /></Link>)}</div>
    {Object.values(history).some(data => data.status === 'error') && <button className="hm-link" onClick={() => setRetry(value => value + 1)}>Повторить загрузку замеров</button>}
  </>;
}
