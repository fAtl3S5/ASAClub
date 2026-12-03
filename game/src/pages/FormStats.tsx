import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Plus, X } from 'lucide-react';
import Icon from '../components/Icon';
import SportHeader from '../components/SportHeader';
import type { MetricHistory, Sample } from '../components/MetricChart';
import { api } from '../api/client';
import { FORM_METRICS as METRICS, loadHistory, pendingHistory as pending, type FormMetricDefinition } from '../components/FormMetrics';
import './form-stats.css';

// «Моя форма»: every tracked number as a card with a sparkline; a tap opens the detail sheet with the full chart,
// a period switch and the point under the finger. Numbers come from the morning check-in history.
const PERIODS = [{ days: 7, label: '7 дней' }, { days: 30, label: '30 дней' }, { days: 90, label: '90 дней' }, { days: 0, label: 'Всё' }];
const short = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
const long = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const fmt = (v: number | undefined, p = 1) => v == null ? '—' : v.toLocaleString('ru-RU', { maximumFractionDigits: p });
const TONE: Record<string, string> = { weight: '#f3c969', height: '#7fdcff', sleep: '#b39dff', pulse: '#ff8a8a', steps: '#7fe7b5', feelings: '#7fdcff', recovery: '#7fe7b5', mobility: '#b39dff', jump: '#f3c969' };
const ADD: Record<string, string> = { recovery: '/recovery', mobility: '/mobility', jump: '/functions/jump' };
// the better direction for the arrow colour: more is better for most, less for the morning pulse
const GOOD_UP: Record<string, boolean> = { pulse: false, weight: true, height: true, sleep: true, steps: true, feelings: true, recovery: true, mobility: true, jump: true };

function Spark({ rows, tone }: { rows: Sample[]; tone: string }) {
  const ordered = [...rows].reverse().slice(-30);
  if (ordered.length < 2) return <svg className="fsx-spark" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true"><path d="M4 40 C60 36 120 44 236 20" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="2" strokeDasharray="3 5" /></svg>;
  const vals = ordered.map(r => r.value), min = Math.min(...vals), max = Math.max(...vals), range = max - min || 1;
  const pts = ordered.map((r, i) => ({ x: 4 + i / (ordered.length - 1) * 232, y: 50 - (r.value - min) / range * 40 }));
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return <svg className="fsx-spark" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={`g${tone.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tone} stopOpacity=".35" /><stop offset="1" stopColor={tone} stopOpacity="0" /></linearGradient></defs>
    <path d={`${d} L236 56 L4 56 Z`} fill={`url(#g${tone.slice(1)})`} />
    <path d={d} fill="none" stroke={tone} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r="3.5" fill="#fff" stroke={tone} strokeWidth="2" />
  </svg>;
}

function MetricCard({ metric, data, onOpen }: { metric: FormMetricDefinition; data: MetricHistory; onOpen: () => void }) {
  const latest = data.rows[0], prev = data.rows[1];
  const delta = latest && prev ? latest.value - prev.value : null;
  const good = delta == null || delta === 0 ? null : (delta > 0) === (GOOD_UP[metric.key] ?? true);
  const tone = TONE[metric.key] ?? '#7fdcff';
  return <button type="button" className="fsx-card" style={{ '--tone': tone } as CSSProperties} onClick={onOpen} aria-label={`${metric.title}: ${latest ? `${fmt(latest.value)} ${metric.unit}` : 'нет замеров'}. Открыть график`}>
    <span className="fsx-card-head"><span className="fsx-icon"><Icon name={metric.icon} size={18} tone={metric.iconTone} /></span><span>{metric.title}</span><ChevronRight size={16} aria-hidden="true" /></span>
    <span className="fsx-value"><b>{data.status === 'loading' ? '…' : fmt(latest?.value)}</b><small>{latest ? metric.unit : data.status === 'error' ? 'недоступно' : 'нет замеров'}</small></span>
    <Spark rows={data.rows} tone={tone} />
    <span className="fsx-foot">
      {latest ? <time dateTime={latest.date}>{short(latest.date)}</time> : <span>Заполни чек-ин</span>}
      {delta != null && delta !== 0 && <em className={good ? 'up' : 'down'}>{delta > 0 ? '+' : '−'}{fmt(Math.abs(delta))}</em>}
    </span>
  </button>;
}

function DetailSheet({ metric, data, onClose }: { metric: FormMetricDefinition; data: MetricHistory; onClose: () => void }) {
  const [period, setPeriod] = useState(30);
  const [pick, setPick] = useState<number | null>(null);
  const tone = TONE[metric.key] ?? '#7fdcff';
  const rows = useMemo(() => {
    const ordered = [...data.rows].reverse();
    if (!period) return ordered;
    const since = Date.now() - period * 86400000;
    const inRange = ordered.filter(r => Date.parse(r.date) >= since);
    return inRange.length >= 2 ? inRange : ordered.slice(-Math.max(2, Math.min(ordered.length, period)));
  }, [data.rows, period]);
  useEffect(() => { setPick(null); }, [period, metric.key]);
  const vals = rows.map(r => r.value);
  const min = vals.length ? Math.min(...vals) : 0, max = vals.length ? Math.max(...vals) : 0, range = max - min || 1;
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const W = 340, H = 180, L = 36, R = 12, T = 14, B = 28;
  const span = rows.length > 1 ? Date.parse(rows[rows.length - 1].date) - Date.parse(rows[0].date) : 0;
  const pts = rows.map((r, i) => ({ x: span ? L + (Date.parse(r.date) - Date.parse(rows[0].date)) / span * (W - L - R) : (L + W - R) / 2, y: T + (H - T - B) - (r.value - min) / range * (H - T - B), i }));
  const sel = pick ?? (pts.length ? pts.length - 1 : null);
  const cur = sel != null ? rows[sel] : null;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const pickAt = (clientX: number, el: SVGSVGElement) => {
    const rect = el.getBoundingClientRect(); const x = (clientX - rect.left) / rect.width * W;
    let best = 0; pts.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(pts[best].x - x)) best = i; }); setPick(best);
  };
  return createPortal(<div className="fsx-sheet" role="dialog" aria-modal="true" aria-label={metric.title} onClick={onClose}>
    <div className="fsx-sheet-box" style={{ '--tone': tone } as CSSProperties} onClick={e => e.stopPropagation()}>
      <header className="fsx-sheet-head">
        <span className="fsx-icon"><Icon name={metric.icon} size={20} tone={metric.iconTone} /></span>
        <div><h2>{metric.title}</h2><small>{rows.length ? `${rows.length} ${rows.length === 1 ? 'замер' : rows.length < 5 ? 'замера' : 'замеров'}` : 'Пока нет замеров'}</small></div>
        <button type="button" className="fsx-x" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </header>
      <div className="fsx-periods" role="tablist" aria-label="Период">
        {PERIODS.map(p => <button key={p.days} type="button" role="tab" aria-selected={period === p.days} className={period === p.days ? 'on' : undefined} onClick={() => setPeriod(p.days)}>{p.label}</button>)}
      </div>
      {cur ? <>
        <div className="fsx-reading" aria-live="polite"><b>{fmt(cur.value, 2)}</b><small>{metric.unit}</small><time dateTime={cur.date}>{long(cur.date)}</time></div>
        <svg className="fsx-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${metric.title}: ${fmt(cur.value, 2)} ${metric.unit}, ${long(cur.date)}`}
          onPointerDown={e => pickAt(e.clientX, e.currentTarget)} onPointerMove={e => { if (e.buttons) pickAt(e.clientX, e.currentTarget); }}>
          <defs><linearGradient id="fsx-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tone} stopOpacity=".3" /><stop offset="1" stopColor={tone} stopOpacity="0" /></linearGradient></defs>
          {[0, .5, 1].map(k => { const y = T + (H - T - B) * (1 - k); return <g key={k}><line x1={L} x2={W - R} y1={y} y2={y} stroke="rgba(255,255,255,.1)" strokeDasharray="2 5" /><text x={L - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#8e9bc4">{fmt(min + range * k, 1)}</text></g>; })}
          {pts.length > 1 && <path d={`${d} L${pts[pts.length - 1].x.toFixed(1)} ${H - B} L${pts[0].x.toFixed(1)} ${H - B} Z`} fill="url(#fsx-fill)" />}
          {pts.length > 1 && <path d={d} fill="none" stroke={tone} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
          {sel != null && <line x1={pts[sel].x} x2={pts[sel].x} y1={T} y2={H - B} stroke={tone} strokeDasharray="2 4" opacity=".6" />}
          {pts.map(p => <circle key={p.i} cx={p.x} cy={p.y} r={p.i === sel ? 6 : 3} fill={p.i === sel ? '#fff' : tone} stroke={p.i === sel ? tone : 'none'} strokeWidth="2.5" />)}
          {rows.length > 1 && <><text x={L} y={H - 8} fontSize="10" fill="#8e9bc4">{short(rows[0].date)}</text><text x={W - R} y={H - 8} fontSize="10" fill="#8e9bc4" textAnchor="end">{short(rows[rows.length - 1].date)}</text></>}
        </svg>
        <dl className="fsx-stats">
          <div><dt>Мин.</dt><dd>{fmt(min, 1)}</dd></div><div><dt>Средн.</dt><dd>{fmt(avg, 1)}</dd></div><div><dt>Макс.</dt><dd>{fmt(max, 1)}</dd></div>
        </dl>
        <p className="fsx-hint">Проведи пальцем по графику, чтобы увидеть значение в точке.</p>
      </> : <p className="fsx-empty">Замеров пока нет. Заполни утренний чек-ин, и график появится.</p>}
      <Link to={ADD[metric.key] ?? '/routine'} className="fsx-add"><Plus size={16} aria-hidden="true" /> Новый замер</Link>
    </div>
  </div>, document.body);
}

export default function FormStats() {
  const [history, setHistory] = useState<Record<string, MetricHistory>>({});
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setStatus('loading'); setHistory({});
    Promise.all(METRICS.map(metric => loadHistory(metric.key, api.routineMetricHistory(metric.key))))
      .then(rows => { if (!alive) return; setHistory(Object.fromEntries(rows)); setStatus('ready'); });
    return () => { alive = false; };
  }, [retry]);

  const tracked = METRICS.filter(metric => history[metric.key]?.rows.length).length;
  const days = new Set(Object.values(history).flatMap(metric => metric.rows.map(row => row.date)));
  const records = Object.values(history).reduce((total, metric) => total + metric.rows.length, 0);
  const current = open ? METRICS.find(m => m.key === open) : null;

  return <div className="sport-page insignia-page asa-hut hut-home fsx-page">
    <SportHeader />
    <header className="fsx-head">
      <Link to="/home" className="fsx-back" aria-label="Назад"><ArrowLeft size={20} /></Link>
      <div><h1>Моя форма</h1><p>Вес, сон, пульс и всё, что ты отмечаешь в чек-ине</p></div>
    </header>
    <section className="fsx-summary" aria-label="Сводка формы">
      <div><b>{status === 'loading' ? '—' : `${tracked}/${METRICS.length}`}</b><span>показателей ведётся</span></div>
      <div><b>{status === 'loading' ? '—' : days.size}</b><span>дней с замерами</span></div>
      <div><b>{status === 'loading' ? '—' : records}</b><span>записей</span></div>
    </section>
    <section className="fsx-grid" aria-label="Показатели атлета">
      {METRICS.map(metric => <MetricCard key={metric.key} metric={metric} data={history[metric.key] || pending} onOpen={() => setOpen(metric.key)} />)}
    </section>
    {METRICS.some(metric => history[metric.key]?.status === 'error') && <p className="fsx-error" role="alert">Часть замеров недоступна. <button type="button" onClick={() => setRetry(v => v + 1)}>Повторить</button></p>}
    <Link to="/routine" className="fsx-routine"><Icon name="routine" size={24} /><span><b>Заполнить чек-ин</b><small>Утренняя рутина: сон, вес, пульс, самочувствие</small></span><ChevronRight size={20} aria-hidden="true" /></Link>
    {current && <DetailSheet metric={current} data={history[current.key] || pending} onClose={() => setOpen(null)} />}
  </div>;
}
