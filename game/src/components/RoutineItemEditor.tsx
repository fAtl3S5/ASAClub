import { useEffect, useRef, useState } from 'react';
import { Check, Hash, ListChecks, Save, X } from 'lucide-react';
import { api, type RoutineTask } from '../api/client';

export default function RoutineItemEditor({ block, task, onClose, onSaved }: {
  block: string; task?: RoutineTask; onClose: () => void; onSaved: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [label, setLabel] = useState(task?.label || '');
  const [period, setPeriod] = useState(block);
  const [kind, setKind] = useState(task?.kind || 'manual');
  const [unit, setUnit] = useState(task?.unit || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { const previous = document.activeElement as HTMLElement; const node = ref.current; node?.showModal(); return () => { node?.close(); previous?.focus(); }; }, []);
  return <dialog ref={ref} className="routine-item-editor player-editor" aria-labelledby="routine-item-title" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={async e => {
      e.preventDefault(); if (busy || !label.trim()) return;
      setBusy(true); setError('');
      try {
        const body = { block: period, label: label.trim(), kind, unit: kind === 'scale' ? '/10' : kind === 'manual' ? '' : unit.trim() };
        if (task?.custom_id) await api.routineEditCustom(task.custom_id, body);
        else await api.routineAddCustom(body.block, body.label, body.kind, body.unit);
        onSaved(); onClose();
      } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить'); } finally { setBusy(false); }
    }}>
      <header><h2 id="routine-item-title">{task ? 'Изменить пункт' : 'Новый пункт'}</h2><button type="button" className="player-icon" title="Закрыть" aria-label="Закрыть" disabled={busy} onClick={onClose}><X size={18} /></button></header>
      <fieldset disabled={busy}>
        <label>Название<input autoFocus required maxLength={80} value={label} onChange={e => setLabel(e.target.value)} /></label>
        <label>Часть дня<select aria-label="Часть дня" value={period} onChange={e => setPeriod(e.target.value)}><option value="morning">Утро</option><option value="evening">Вечер</option></select></label>
        <div className="routine-kind" aria-label="Тип пункта">{([['manual', 'Галочка', Check], ['number', 'Число', Hash], ['scale', 'Шкала 1–10', ListChecks]] as const).map(([key, title, Glyph]) => <button key={key} type="button" aria-pressed={kind === key} disabled={!!task} onClick={() => setKind(key)}><Glyph size={18} />{title}</button>)}</div>
        {kind === 'number' && <label>Единица измерения<input required maxLength={16} disabled={!!task} placeholder="мин, км, повторов" value={unit} onChange={e => setUnit(e.target.value)} /></label>}
      </fieldset>
      {error && <p className="player-error" role="alert">{error}</p>}
      <footer><button className="player-primary" disabled={busy || !label.trim()}><Save size={18} />{busy ? 'Сохраняем…' : 'Сохранить пункт'}</button></footer>
    </form>
  </dialog>;
}
