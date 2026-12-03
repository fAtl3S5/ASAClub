import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';

export type Sample = { date: string; value: number };
export type MetricHistory = { rows: Sample[]; status: 'loading' | 'ready' | 'error' };
const dateLabel = (date: string) => new Date(date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

export default function MetricChart({ recovery, mobility, onRetry }: {
  recovery: MetricHistory; mobility: MetricHistory; onRetry: () => void;
}) {
  const [metric, setMetric] = useState<'recovery' | 'mobility'>('recovery');
  const [selectedIndex, setSelected] = useState<number | null>(null);
  const history = metric === 'recovery' ? recovery : mobility;
  const samples = history.rows;
  const selected = Math.min(selectedIndex ?? samples.length - 1, samples.length - 1);
  const loading = history.status === 'loading';
  const error = history.status === 'error';
  const color = metric === 'recovery' ? '#4ee6a5' : '#50dfff';
  const gradientId = 'metric-fill-' + metric;

  const current = samples[selected];
  const span = samples.length > 1 ? Date.parse(samples[samples.length - 1].date) - Date.parse(samples[0].date) : 0;
  const coordinates = samples.map((sample, index) => ({
    x: span ? 36 + ((Date.parse(sample.date) - Date.parse(samples[0].date)) / span) * 540 : 306,
    y: 160 - Math.min(100, Math.max(0, sample.value)) * 1.4,
    index,
  }));
  const point = coordinates[selected];
  return <section className="sport-section metric-section" aria-labelledby="metric-title">
    <div className="sport-section-head"><h2 id="metric-title">Моя динамика</h2><Icon name="chart" size={19} /></div>
    <div className="sport-tabs" aria-label="Показатель прогресса">
      <button aria-pressed={metric === 'recovery'} onClick={() => { setMetric('recovery'); setSelected(null); }}>Восстановление</button>
      <button aria-pressed={metric === 'mobility'} onClick={() => { setMetric('mobility'); setSelected(null); }}>Мобильность</button>
    </div>
    {loading ? <div className="sport-chart-state" role="status">Загружаем замеры...</div>
      : error ? <div className="sport-chart-state"><p>Замеры временно недоступны.</p><button className="sport-text-link" onClick={onRetry}>Повторить <Icon name="arrow" size={16} /></button></div>
      : !current ? <div className="sport-chart-state"><Icon name="chart" size={30} /><p>Пока нет замеров</p><Link className="sport-text-link" to={'/' + metric}>Добавить первый <Icon name="plus" size={16} /></Link></div>
      : <>
        <div className="metric-reading"><div><strong style={{ color }}>{current.value.toLocaleString('ru-RU')}</strong><span> / 100</span></div><div className="metric-reading-date"><span>Оценка</span><b>{dateLabel(current.date)}</b></div></div>
        <svg className="sport-chart" viewBox="0 0 600 182" role="img" aria-label={'Оценка: ' + current.value + ' из 100, ' + dateLabel(current.date)}>
          <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".34" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
          {[0, 50, 100].map(value => <g key={value}><line x1="36" x2="580" y1={160 - value * 1.4} y2={160 - value * 1.4} stroke="#1d3a55" strokeDasharray="2 6" /><text x="0" y={164 - value * 1.4} fill="#8fa9c2" fontSize="17">{value}</text></g>)}
          {coordinates.length > 1 && <polygon points={'36,160 ' + coordinates.map(p => p.x + ',' + p.y).join(' ') + ' 576,160'} fill={'url(#' + gradientId + ')'} />}
          {coordinates.length > 1 && <polyline className="chart-line" points={coordinates.map(p => p.x + ',' + p.y).join(' ')} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 6px ' + color + '99)' }} />}
          {point && <line x1={point.x} x2={point.x} y1="16" y2="160" stroke={color} strokeDasharray="2 5" opacity=".45" />}
          {coordinates.map(p => <circle key={p.index} cx={p.x} cy={p.y} r={selected === p.index ? 6.5 : 3.5} fill={selected === p.index ? '#ffffff' : color} stroke={selected === p.index ? color : 'none'} strokeWidth="3" />)}
        </svg>
        <div className="metric-dates">{samples.map((sample, index) => <button key={sample.date + index} title={'Оценка: ' + sample.value} aria-pressed={selected === index} onClick={() => setSelected(index)}>{dateLabel(sample.date)}</button>)}</div>
        <Link to={'/' + metric} className="sport-text-link metric-add">Новый замер <Icon name="plus" size={17} /></Link>
      </>}
  </section>;
}
