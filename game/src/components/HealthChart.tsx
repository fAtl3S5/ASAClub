import { useState } from 'react';
import { buildSeries } from '../health/series';
import type { HealthRecord } from '../api/health';

const number = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
export default function HealthChart({ records }: { records: HealthRecord[] }) {
  const series = buildSeries(records);
  const [selected, setSelected] = useState('');
  const current = series.find(s => s.label + s.unit === selected) ?? series[0];
  if (!current) return <p className="sport-inline-state">Для графика пока нет числовых записей.</p>;
  const points = current.points;
  const last = points[points.length - 1];
  const min = Math.min(...points.map(p => p.value)), max = Math.max(...points.map(p => p.value));
  const range = max - min || Math.max(max * .1, 1);
  const low = Math.max(0, min - range * .15), high = max + range * .15;
  const start = Date.parse(points[0].day), span = Date.parse(last.day) - start;
  const coords = points.map(p => ({ x: span ? 45 + 520 * (Date.parse(p.day) - start) / span : 300, y: 155 - (p.value - low) / (high - low) * 130, ...p }));
  return <div className="health-chart">
    <label>Показатель<select value={current.label + current.unit} onChange={e => setSelected(e.target.value)}>{series.map(s => <option key={s.label + s.unit} value={s.label + s.unit}>{s.label} ({s.unit})</option>)}</select></label>
    <div className="metric-reading"><strong>{number(last.value)} <small>{current.unit}</small></strong><span>{last.day}</span></div>
    <svg viewBox="0 0 600 190" role="img" aria-label={current.label + ': последнее значение ' + number(last.value) + ' ' + current.unit}>
      {[low, (low + high) / 2, high].map((value, i) => <g key={i}><line x1="45" x2="565" y1={155-i*65} y2={155-i*65} stroke="var(--border)"/><text x="1" y={159-i*65} fill="var(--text2)" fontSize="13">{number(value)}</text></g>)}
      {coords.length > 1 && <polyline points={coords.map(p => p.x + ',' + p.y).join(' ')} fill="none" stroke="var(--cyan)" strokeWidth="3" />}
      {coords.map(p => <circle key={p.day} cx={p.x} cy={p.y} r="4" fill="var(--cyan)"><title>{p.day}: {number(p.value)} {current.unit}</title></circle>)}
      <text x="45" y="185" fill="var(--text2)" fontSize="13">{points[0].day}</text><text x="565" y="185" textAnchor="end" fill="var(--text2)" fontSize="13">{last.day}</text>
    </svg>
    <details><summary>Значения по дням</summary><ul className="health-values">{points.map(p => <li key={p.day}><time>{p.day}</time><b>{number(p.value)} {current.unit}</b></li>)}</ul></details>
  </div>;
}
