import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, RoutineToday, RoutineTask, type RoutineUpdate } from '../api/client';
import { applyRoutineUpdate } from '../routineProgress';
import Icon from '../components/Icon';
import SportHeader from '../components/SportHeader';
import RoutineItemEditor from '../components/RoutineItemEditor';
import RoutineMetricDialog, { METRIC_CFG } from '../components/RoutineMetricDialog';
import { Check, ChevronDown, ChevronUp, LoaderCircle, Pencil, MoonStar, Plus, RotateCcw, Sunrise, X } from 'lucide-react';

const uiLabel = (value: string) => value.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim();

// Куда вести по тапу на авто-пункт рутины («подтверждается в разделе …»)
const ACTION_ROUTE: Record<string, string> = {
  recovery: '/recovery', mobility: '/mobility', habits: '/habits',
  nutrition: '/nutrition', strength: '/strength',
};

export default function Routine() {
  const navigate = useNavigate();
  const [data, setData] = useState<RoutineToday | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [layoutBusy, setLayoutBusy] = useState(false);
  const writeLock = useRef(false);
  const requestVersion = useRef(0);
  const [metricModal, setMetricModal] = useState<{ metric: string; current?: number | null; task?: RoutineTask } | null>(null);
  const [activeTab, setActiveTab] = useState<'morning' | 'evening'>('morning');
  // Свои пункты рутины
  const [itemEditor, setItemEditor] = useState<{ block: string; task?: RoutineTask } | null>(null);
  const [guided, setGuided] = useState(false);
  // Режим настройки: скрывать/переставлять встроенные пункты
  const [editMode, setEditMode] = useState(false);

  async function refresh() {
    const version = ++requestVersion.current;
    setError('');
    try {
      const snapshot = await api.routineToday();
      if (version === requestVersion.current) setData(snapshot);
    } catch (reason) {
      if (version === requestVersion.current) setError(reason instanceof Error ? reason.message : 'Не удалось обновить рутину');
    }
  }
  useEffect(() => {
    void refresh().finally(() => setLoading(false));
    return () => { requestVersion.current++; };
  }, []);

  async function changeLayout(action: () => Promise<unknown>) {
    if (writeLock.current) return;
    writeLock.current = true; requestVersion.current++;
    setLayoutBusy(true); setError('');
    try { await action(); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось сохранить настройки'); }
    finally { writeLock.current = false; setLayoutBusy(false); }
  }
  const hideItem = (key: string) => changeLayout(() => api.routineHideItem(key));
  const restoreItem = (key: string) => changeLayout(() => api.routineShowItem(key));
  const resetLayout = () => changeLayout(() => api.routineResetLayout());
  const removeCustom = (id: number) => changeLayout(() => api.routineDeleteCustom(id));
  async function moveItem(blockKey: string, idx: number, dir: -1 | 1) {
    const block = data?.blocks.find(b => b.key === blockKey);
    if (!block) return;
    const keys = block.tasks.map(t => t.key), j = idx + dir;
    if (j < 0 || j >= keys.length || block.tasks[idx].required || block.tasks[j].required) return;
    [keys[idx], keys[j]] = [keys[j], keys[idx]];
    await changeLayout(() => api.routineReorder(blockKey, keys));
  }
  async function toggle(taskKey: string, next: boolean) {
    if (writeLock.current) return;
    writeLock.current = true; requestVersion.current++;
    setBusy(taskKey); setError('');
    try {
      const res = await api.routineToggle(taskKey, next);
      setData(d => d && applyRoutineUpdate(d, res));
      window.dispatchEvent(new Event('asa:player-changed'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить пункт');
    } finally { writeLock.current = false; setBusy(null); }
  }

  function openTracker(t: RoutineTask) {
    if (t.action) setMetricModal({ metric: t.action, current: t.value, task: t });
  }

  function onMetricSaved(res: RoutineUpdate) {
    requestVersion.current++;
    setData(d => d && applyRoutineUpdate(d, res));
    const next = res.blocks.flatMap(block => block.tasks).find(t => t.required && !t.done);
    if (guided && next?.confirm === 'tracker') openTracker(next);
    else setMetricModal(null);
    window.dispatchEvent(new Event('asa:player-changed'));
  }

  const checkin = data?.blocks.flatMap(b => b.tasks).filter(t => t.required) || [];
  const nextCheckin = checkin.find(t => !t.done);
  function continueCheckin() {
    if (!nextCheckin || writeLock.current) return;
    setActiveTab('morning'); setGuided(true);
    if (nextCheckin.confirm === 'tracker') openTracker(nextCheckin);
    else if (nextCheckin.action && ACTION_ROUTE[nextCheckin.action]) navigate(ACTION_ROUTE[nextCheckin.action], { state: { returnTo: '/routine' } });
  }

  const blocksDone = data?.blocks_done ?? 0;
  const totalBlocks = data?.total_blocks ?? 2;

  return (
    <div className="insignia-page insignia-routine asa-hut hut-home">
      <SportHeader title="Рутина" backTo="/home" />
      <div className="ip-section-heading">
        {data && <small className="ip-muted">Твоё время {data.msk_time}</small>}
        {!!data?.streak && <span className="ip-inline"><Icon name="fire" size={24} />{data.streak}</span>}
      </div>
      {error && <div className="error-box" role="alert">{error}<button className="ip-text-button" disabled={layoutBusy || !!busy} onClick={() => void refresh()}><RotateCcw size={15} />Обновить рутину</button></div>}
      {loading && <p className="ip-muted" role="status">Загрузка…</p>}
      {data && <>
        <section className="ip-routine-progress" aria-label="Прогресс рутины">
          <div className="ip-progress-ring" role="progressbar" aria-label="Выполнение рутины" aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.pct ?? 0}>
            <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" /><circle cx="32" cy="32" r="27" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - (data.pct ?? 0)} /></svg>
            <b>{data.pct ?? 0}%</b>
          </div>
          <div><b>{data.done_tasks ?? 0} из {data.total_tasks ?? 0} пунктов выполнено</b><small>{blocksDone}/{totalBlocks} блоков личной рутины</small><small>Замеры сохраняются в «Мою форму»</small></div>
        </section>
        {!editMode && <section className="routine-guide" aria-label="Ежедневный чек-ин"><div><span>ЧЕК-ИН СЕГОДНЯ</span><b>{checkin.filter(t => t.done).length} / {checkin.length}</b></div><progress value={checkin.filter(t => t.done).length} max={checkin.length || 1} />{nextCheckin ? <button className="player-primary" onClick={continueCheckin}><Plus size={18} /><span>{checkin.some(t => t.done) ? 'Продолжить чек-ин' : 'Начать чек-ин'}<small>{uiLabel(nextCheckin.label)}</small></span></button> : <p><Check size={18} />Чек-ин завершён</p>}</section>}
        {layoutBusy && <p className="routine-layout-status" role="status">Сохраняем настройки…</p>}
        <div className="ip-section-heading ip-routine-tools">
          <h2>Личная рутина</h2>
          <button className="ip-text-button" aria-pressed={editMode} disabled={layoutBusy || !!busy} onClick={() => setEditMode(e => !e)}><Icon name={editMode ? 'check' : 'edit'} size={18} />{editMode ? 'Готово' : 'Настроить рутину'}</button>
        </div>
        <nav className="routine-tabs" aria-label="Часть рутины">
          {(['morning', 'evening'] as const).map(tab => {
            const block = data.blocks.find(item => item.key === tab);
            const complete = !!block?.complete;
            const ModeIcon = tab === 'morning' ? Sunrise : MoonStar;
            return <button key={tab} type="button" className={`${activeTab === tab ? 'is-active ' : ''}is-${tab}`} aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}>
              <ModeIcon size={21} /><span><b>{tab === 'morning' ? 'Утренняя' : 'Вечерняя'}</b><small>{complete ? 'Выполнено' : `${block?.done_count ?? 0} из ${block?.total ?? 0}`}</small></span><i aria-hidden="true">{complete ? <Icon name="check" size={14} /> : `${block?.done_count ?? 0}/${block?.total ?? 0}`}</i>
            </button>;
          })}
        </nav>
        <Link to="/form" className="routine-stats-link"><Icon name="chart" size={21} /><span><b>Статистика рутины</b><small>Отслеживай выполнение и динамику замеров</small></span><Icon name="chevron" size={19} /></Link>
        {data.blocks.filter(b => b.key === activeTab).map(b => <section key={b.key} className={`ip-routine-block is-${b.key}`}>
          <div className="ip-routine-block-heading"><Icon name="routine" size={23} /><h2>{uiLabel(b.title)}</h2><span>{b.complete ? 'Готово' : `${b.done_count}/${b.total}`}</span></div>
          {b.focus && <p className="ip-muted ip-routine-focus">{uiLabel(b.focus)}</p>}
          {b.tasks.map((t, ti) => {
            const isAuto = t.confirm === 'auto';
            const isTracker = t.confirm === 'tracker';
            const autoRoute = isAuto && t.action ? ACTION_ROUTE[t.action] : undefined;
            const onClick = editMode ? undefined : isTracker ? () => { setGuided(false); openTracker(t); }
              : isAuto ? (autoRoute ? () => navigate(autoRoute, { state: { returnTo: '/routine' } }) : undefined)
              : () => busy !== t.key && toggle(t.key, !t.done);
            return <Fragment key={t.key}>
              {ti === 0 && t.required && <h3 className="ip-checkin-heading">Утренний чек-ин <span>{b.tasks.filter(task => task.required).length} показателей</span></h3>}
              {!t.required && b.tasks[ti - 1]?.required && <h3 className="ip-checkin-heading">Мои привычки</h3>}
              <div className="ip-task-line" data-task-key={t.key} data-required={!!t.required}>
              {editMode && !t.required && <div className="ip-task-order">
                <button className="ip-icon-button" aria-label="Поднять пункт" title="Поднять пункт" disabled={layoutBusy || ti === 0 || b.tasks[ti - 1]?.required} onClick={() => moveItem(b.key, ti, -1)}><ChevronUp size={18} /></button>
                <button className="ip-icon-button" aria-label="Опустить пункт" title="Опустить пункт" disabled={layoutBusy || ti === b.tasks.length - 1} onClick={() => moveItem(b.key, ti, 1)}><ChevronDown size={18} /></button>
              </div>}
              <button className="ip-task" onClick={onClick} disabled={editMode || layoutBusy || !!busy || (isAuto && !autoRoute)} aria-pressed={t.done} data-complete={t.done}>
                <span className="ip-task-check">{busy === t.key ? <LoaderCircle className="routine-saving" size={16} /> : t.done ? <Check size={17} strokeWidth={3} /> : isTracker ? <Plus size={15} /> : null}</span>
                <span className="ip-row-copy"><b>{t.custom ? t.label : uiLabel(t.label)}</b>
                  {isTracker && <small>{t.done && t.value != null ? `Записано: ${t.value} ${t.unit || METRIC_CFG[t.action || '']?.unit || ''}` : (t.hint || 'Нажми, чтобы ввести')}</small>}
                  {isAuto && <small><Icon name="bolt" size={12} />{t.done && t.value != null ? `Результат: ${t.value}/100` : t.hint || 'Засчитывается автоматически по действию в системе'}{autoRoute ? ' · открыть' : ''}</small>}
                </span>{(isTracker || autoRoute) && <Icon name="chevron" size={18} />}
              </button>
              {editMode && t.custom && <button className="ip-icon-button" aria-label={`Изменить пункт «${t.label}»`} title="Изменить" disabled={layoutBusy} onClick={() => setItemEditor({ block: b.key, task: t })}><Pencil size={17} /></button>}
              {editMode && !t.required && (t.custom || t.confirm !== 'tracker') && <button className="ip-icon-button" aria-label={t.custom ? 'Удалить свой пункт' : 'Скрыть пункт'} title={t.custom ? 'Удалить свой пункт' : 'Скрыть пункт'} disabled={layoutBusy} onClick={() => t.custom ? removeCustom(t.custom_id!) : hideItem(t.key)}><X size={18} /></button>}
            </div></Fragment>;
          })}
          <button className="ip-text-button" disabled={layoutBusy || !!busy} onClick={() => setItemEditor({ block: b.key })}><Plus size={18} />Добавить свой пункт</button>
        </section>)}
        {editMode && <section className="ip-section">
          <h2>Скрытые пункты</h2>
          {data.hidden_items && data.hidden_items.length > 0 ? data.hidden_items.map(h => <div className="ip-row" key={h.key}>
            <span className="ip-row-copy"><b>{uiLabel(h.label)}</b><small>{h.block}</small></span><button className="btn btn-cyan btn-sm" disabled={layoutBusy} onClick={() => restoreItem(h.key)}>Вернуть</button>
          </div>) : <p className="ip-muted">Ничего не скрыто</p>}
          <button className="ip-text-button" disabled={layoutBusy} onClick={resetLayout}><RotateCcw size={18} />Сбросить к рекомендованной ASA</button>
        </section>}
      </>}

      {itemEditor && <RoutineItemEditor {...itemEditor} onClose={() => setItemEditor(null)} onSaved={refresh} />}
      {metricModal && (
        <RoutineMetricDialog key={metricModal.metric} metric={metricModal.metric} current={metricModal.current} task={metricModal.task} guided={guided}
          onClose={() => setMetricModal(null)} onSaved={onMetricSaved} />
      )}

    </div>
  );
}
