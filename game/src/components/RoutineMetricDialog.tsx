import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, RefreshCw, X } from 'lucide-react';
import { api, type RoutineTask, type RoutineUpdate } from '../api/client';
import { FormMetric } from './FormMetrics';
import type { Sample } from './MetricChart';
import './routine-sheet.css';

type MetricConfig = { title: string; unit: string; min: number; max: number; step: number; scale?: boolean; quick?: number[]; hint?: string };
export const METRIC_CFG: Record<string, MetricConfig> = {
  sleep: { title: 'Сколько часов ты спал?', unit: 'ч', min: 0, max: 24, step: .5, quick: [6, 7, 8, 9], hint: 'Норма для атлета 8–10 часов' },
  weight: { title: 'Твой вес сегодня', unit: 'кг', min: 20, max: 250, step: .1 },
  height: { title: 'Твой рост', unit: 'см', min: 100, max: 250, step: 1 },
  pulse: { title: 'Утренний пульс', unit: 'уд/мин', min: 25, max: 240, step: 1, quick: [50, 55, 60, 65, 70], hint: 'Меряй лёжа, сразу после пробуждения' },
  steps: { title: 'Шаги за вчера', unit: 'шагов', min: 0, max: 200000, step: 500, quick: [5000, 8000, 10000, 15000] },
  feelings: { title: 'Оцени самочувствие', unit: '/10', min: 1, max: 10, step: 1, scale: true },
};

export default function RoutineMetricDialog({ metric, current, task, guided, onClose, onSaved }: {
  metric: string; current?: number | null; task?: RoutineTask; guided?: boolean;
  onClose: () => void; onSaved: (result: RoutineUpdate) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const edited = useRef(false);
  const savingRef = useRef(false);
  const cfg: MetricConfig = METRIC_CFG[metric] || { title: task?.label || 'Личный параметр', unit: task?.unit || '', min: task?.kind === 'scale' ? 1 : 0, max: task?.kind === 'scale' ? 10 : 1000000, step: 1, scale: task?.kind === 'scale' };
  const [txt, setTxt] = useState(current == null ? '' : String(current));
  const [history, setHistory] = useState<Sample[]>([]);
  const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [bed, setBed] = useState('');
  const [wake, setWake] = useState('');
  const normalized = txt.trim();
  const num = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(normalized) ? Number(normalized.replace(',', '.')) : NaN;
  const valid = Number.isFinite(num) && num >= cfg.min && num <= cfg.max && (!cfg.scale || Number.isInteger(num));
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current; element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  useEffect(() => {
    let alive = true;
    setHistoryStatus('loading');
    api.routineMetricHistory(metric).then(rows => {
      if (!alive) return;
      const sorted = rows.filter(row => Number.isFinite(row.value) && Number.isFinite(Date.parse(row.date))).sort((a, b) => b.date.localeCompare(a.date));
      setHistory(sorted); setHistoryStatus('ready');
      if (current == null && !edited.current && sorted.length) setTxt(String(sorted[0].value));
    }).catch(() => { if (alive) setHistoryStatus('error'); });
    return () => { alive = false; };
  }, [metric, current, retry]);
  function update(value: string) { edited.current = true; setTxt(value); setError(''); }
  function changeTime(value: string, field: 'bed' | 'wake') {
    if (field === 'bed') setBed(value); else setWake(value);
    const from = field === 'bed' ? value : bed, to = field === 'wake' ? value : wake;
    if (!from || !to) return;
    const [bh, bm] = from.split(':').map(Number), [wh, wm] = to.split(':').map(Number);
    const minutes = wh * 60 + wm - bh * 60 - bm;
    update(String(Math.round((minutes < 0 ? minutes + 1440 : minutes) / 60 * 100) / 100));
  }
  function bump(direction: number) {
    const base = Number.isFinite(num) ? num : cfg.min;
    update(String(Math.min(cfg.max, Math.max(cfg.min, Number((base + cfg.step * direction).toFixed(8))))));
  }
  async function save() {
    if (!valid || savingRef.current) return;
    savingRef.current = true; setSaving(true); setError('');
    try { onSaved(await api.routineSaveMetric(metric, num)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось сохранить замер'); }
    finally { savingRef.current = false; setSaving(false); }
  }
  return <dialog ref={dialog} className="routine-measure-dialog" aria-labelledby="routine-measure-title" onCancel={event => { event.preventDefault(); if (!savingRef.current) onClose(); }} onClick={event => { if (event.target === dialog.current && !savingRef.current) onClose(); }}>
    <form onSubmit={event => { event.preventDefault(); void save(); }}>
      <header><div><span>{guided ? 'ЕЖЕДНЕВНЫЙ ЧЕК-ИН' : 'МОИ ЗАМЕРЫ'}</span><h2 id="routine-measure-title">{cfg.title}</h2></div><button type="button" className="player-icon" title="Закрыть" aria-label="Закрыть" disabled={saving} onClick={onClose}><X size={19} /></button></header>
      <fieldset disabled={saving}>
        {metric === 'sleep' && <div className="routine-sleep-times"><label>Лёг спать<input type="time" value={bed} onChange={e => changeTime(e.target.value, 'bed')} /></label><label>Проснулся<input type="time" value={wake} onChange={e => changeTime(e.target.value, 'wake')} /></label></div>}
        {cfg.scale ? <div className="routine-measure-scale" role="group" aria-label={cfg.title}>{Array.from({ length: 10 }, (_, i) => i + 1).map(value => <button type="button" key={value} aria-pressed={num === value} onClick={() => update(String(value))}>{value}</button>)}</div> : <>
          <div className="routine-measure-input"><button type="button" aria-label="Уменьшить" title="Уменьшить" onClick={() => bump(-1)}><Minus size={20} /></button><input autoFocus type="text" inputMode="decimal" aria-label={cfg.title} aria-invalid={normalized !== '' && !valid} aria-describedby="routine-measure-range" placeholder="—" value={txt} onChange={e => update(e.target.value)} /><button type="button" aria-label="Увеличить" title="Увеличить" onClick={() => bump(1)}><Plus size={20} /></button></div><div className="routine-measure-unit">{cfg.unit}</div>
        </>}
        {cfg.quick && <div className="rs-quick" role="group" aria-label="Быстрый выбор">{cfg.quick.map(v => <button type="button" key={v} aria-pressed={num === v} onClick={() => update(String(v))}>{v.toLocaleString('ru-RU')}</button>)}</div>}
        {cfg.hint && <p className="rs-hint">{cfg.hint}</p>}
        <p id="routine-measure-range" className="routine-measure-range">{normalized && !valid ? 'Допустимое значение: ' : ''}{cfg.min}–{cfg.max} {cfg.scale ? '' : cfg.unit}</p>
      </fieldset>
      {error && <p className="player-error" role="alert">{error}</p>}
      <footer><button className="player-primary" type="submit" disabled={saving || !valid}><Check size={18} />{saving ? 'Сохраняем…' : guided ? 'Сохранить и продолжить' : 'Сохранить'}</button></footer>
    </form>
    {historyStatus === 'loading' && <p className="routine-measure-status" role="status">Загружаем историю…</p>}
    {historyStatus === 'error' && <p className="routine-measure-status" role="alert">История замеров недоступна. <button type="button" disabled={saving} onClick={() => setRetry(value => value + 1)}><RefreshCw size={14} />Повторить</button></p>}
    {historyStatus === 'ready' && history.length === 0 && <p className="routine-measure-status">Первый замер</p>}
    {history.length > 0 && <>
      <p className="routine-measure-status">Последний замер: {history[0].value.toLocaleString('ru-RU', { maximumFractionDigits: 8 })} {cfg.unit} · {new Date(history[0].date + 'T12:00:00').toLocaleDateString('ru-RU')}</p>
      <details className="routine-measure-history"><summary>История замеров · {history.length}</summary><FormMetric metric={{ key: metric, title: task?.label || cfg.title, unit: cfg.unit, icon: 'chart', tone: '#67ddeb' }} data={{ rows: history, status: historyStatus }} showHistory precision={8} /></details>
    </>}
  </dialog>;
}
