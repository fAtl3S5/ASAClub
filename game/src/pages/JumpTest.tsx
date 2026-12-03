import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { api, type JumpRecord } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import { StateTabs, StateTrend, stateDate, type StateView } from '../components/AthleteStateUI';
import { useWorkspaceScroll } from '../health/useWorkspaceScroll';
import './jump-test.css';

// «Прыжковый тест»: counter-movement jump. Stopwatch mode — hold the big button while in the air
// (press at take-off, release at landing); h = g·t²/8. Or type the height from a jump mat / tape.
// Three attempts, the best is the day's record (saved once a day, a new save overwrites).

const G = 9.81;
const flightToCm = (ms: number) => Math.round(G * (ms / 1000) ** 2 / 8 * 100 * 10) / 10;
type Attempt = { height_cm: number; flight_ms: number | null };
type Norm = { age: number; low: number; mid: number; high: number };
const LEVEL_TONE: Record<string, string> = { 'низко': 'var(--coral)', 'средне': 'var(--ice)', 'высоко': 'var(--mint)', 'отлично': 'var(--gold)' };

function HoldButton({ onJump, disabled }: { onJump: (ms: number) => void; disabled: boolean }) {
  const [holding, setHolding] = useState(false);
  const [live, setLive] = useState(0);
  const start = useRef(0), raf = useRef(0);
  const tick = () => { setLive(performance.now() - start.current); raf.current = requestAnimationFrame(tick); };
  const down = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || holding) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = performance.now(); setHolding(true); setLive(0); raf.current = requestAnimationFrame(tick);
    try { (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred('medium'); } catch { /* no haptics */ }
  };
  const up = () => {
    if (!holding) return;
    cancelAnimationFrame(raf.current); setHolding(false);
    const ms = Math.round(performance.now() - start.current);
    try { (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred('light'); } catch { /* no haptics */ }
    onJump(ms);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return <button type="button" className="jt-hold" data-holding={holding} disabled={disabled} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()} aria-label="Держи, пока в воздухе">
    <span className="jt-hold-ring" aria-hidden="true" />
    <b>{holding ? `${(live / 1000).toFixed(2)} с` : 'Держи в полёте'}</b>
    <small>{holding ? 'отпусти при приземлении' : 'нажми при отрыве, отпусти при приземлении'}</small>
  </button>;
}

export default function JumpTest() {
  const navigate = useNavigate(), { state } = useLocation();
  const returnTo = state?.returnTo === '/routine' ? '/routine' : '/functions/body';
  const [view, setView] = useState<StateView>('entry');
  const [mode, setMode] = useState<'timer' | 'manual'>('timer');
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [manual, setManual] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [result, setResult] = useState<JumpRecord | null>(null);
  const [history, setHistory] = useState<JumpRecord[]>([]);
  const [norms, setNorms] = useState<Norm[]>([]);
  const [age, setAge] = useState<number | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [loading, setLoading] = useState(true), [historyError, setHistoryError] = useState(''), [retry, setRetry] = useState(0);
  const lock = useRef(false);
  const workspace = useWorkspaceScroll(view, result !== null);

  useEffect(() => {
    let alive = true; setLoading(true); setHistoryError('');
    api.jumpHistory().then(r => { if (!alive) return; setHistory(r.items); setNorms(r.norms); setAge(r.age); setBest(r.best_cm); })
      .catch(e => { if (alive) setHistoryError((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [retry]);

  const addFlight = (ms: number) => {
    if (ms < 80 || ms > 1200) { setError(ms < 80 ? 'Слишком короткое нажатие — попробуй ещё раз' : 'Больше 1,2 с в полёте не бывает — попробуй ещё раз'); return; }
    setError(''); setAttempts(a => a.length >= 3 ? a : [...a, { height_cm: flightToCm(ms), flight_ms: ms }]);
  };
  const addManual = () => {
    const v = Number(manual.replace(',', '.'));
    if (!Number.isFinite(v) || v <= 0 || v > 120) { setError('Высота от 1 до 120 см'); return; }
    setError(''); setManual(''); setAttempts(a => a.length >= 3 ? a : [...a, { height_cm: Math.round(v * 10) / 10, flight_ms: null }]);
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || result || !attempts.length) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const r = await api.saveJump({ mode, attempts: attempts.map(a => a.flight_ms ? { flight_ms: a.flight_ms } : { height_cm: a.height_cm }), note: note.trim() || undefined });
      setResult(r); setRetry(n => n + 1);
      window.dispatchEvent(new Event('asa:player-changed'));
      try { (window as any).Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success'); } catch { /* no haptics */ }
    } catch (e) { setError((e as Error).message); } finally { lock.current = false; setBusy(false); }
  }
  const bestNow = attempts.length ? Math.max(...attempts.map(a => a.height_cm)) : 0;
  const myNorm = age != null ? norms.find(n => n.age === Math.max(10, Math.min(18, age))) : null;

  return <div ref={workspace} className="sport-page health-page function-measurement athlete-state-page mobility-page jt-page asa-hut hf hf-tool" data-kind="jump">
    <FunctionToolHeader id="jump" compact backTo={returnTo} /><StateTabs view={view} onChange={setView} disabled={busy} />
    {view === 'entry' && <section className="sport-section">{result ? <>
      <div className="state-saved-heading"><CheckCircle2 size={28} /><h2 role="status">Тест сохранён</h2></div>
      <div className="measure-score"><strong>{result.height_cm}<small>см</small></strong><p>{result.level ? <span style={{ color: LEVEL_TONE[result.level] }}>{result.level}</span> : 'лучшая попытка дня'}</p><small>{[result.attempts.length > 1 && result.avg_cm != null ? `среднее ${result.avg_cm} см · ${result.attempts.length} попытки` : null, result.flight_ms ? `полёт ${(result.flight_ms / 1000).toFixed(2)} с` : null].filter(Boolean).join(' · ') || 'одна попытка'}</small></div>
      {best != null && result.height_cm >= best && history.length > 1 && <p className="jt-record">Личный рекорд!</p>}
      <button className="state-primary" onClick={() => setView('dynamics')}>Посмотреть динамику</button>
      <button className="state-return" onClick={() => { setResult(null); setAttempts([]); setNote(''); }}>Повторить тест</button>
    </> : <form className="health-form" onSubmit={submit}>
      <div className="state-section-heading"><h2>Прыжок вверх с места</h2><span>{attempts.length} / 3</span></div>
      <div className="jt-modes" role="group" aria-label="Способ замера">
        <button type="button" aria-pressed={mode === 'timer'} onClick={() => { setMode('timer'); setError(''); }}>Секундомер</button>
        <button type="button" aria-pressed={mode === 'manual'} onClick={() => { setMode('manual'); setError(''); }}>Ввести вручную</button>
      </div>
      <fieldset disabled={busy} className="jt-field">
        {mode === 'timer' ? <>
          <HoldButton onJump={addFlight} disabled={busy || attempts.length >= 3} />
          <p className="jt-hint">Телефон держит напарник: нажимает в момент отрыва ног от пола и отпускает при касании. Высота считается по времени полёта: h = g·t² / 8.</p>
        </> : <>
          <label className="state-field"><span>Высота, см</span><input inputMode="decimal" placeholder="38" value={manual} onChange={e => setManual(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addManual(); } }} /></label>
          <button type="button" className="health-outline" disabled={attempts.length >= 3} onClick={addManual}>Добавить попытку</button>
          <p className="jt-hint">Число с прыжкового мата, датчика или по касанию стены: разница между высотой касания в прыжке и стоя с вытянутой рукой.</p>
        </>}
      </fieldset>
      <ol className="jt-attempts" aria-label="Попытки">
        {[0, 1, 2].map(i => { const a = attempts[i]; return <li key={i} data-best={!!a && a.height_cm === bestNow}>
          <span>Попытка {i + 1}</span>
          {a ? <b>{a.height_cm} см{a.flight_ms ? <small> · {(a.flight_ms / 1000).toFixed(2)} с</small> : null}</b> : <em>—</em>}
          {a && <button type="button" aria-label={`Убрать попытку ${i + 1}`} onClick={() => setAttempts(x => x.filter((_, j) => j !== i))}><RotateCcw size={14} /></button>}
        </li>; })}
      </ol>
      {attempts.length > 0 && <div className="measure-score jt-live"><strong>{bestNow}<small>см</small></strong><p>лучшая из {attempts.length}{myNorm ? ` · ориентир для ${age} лет: ${myNorm.low}–${myNorm.high} см` : ''}</p></div>}
      <label className="state-field"><span>Заметка</span><input maxLength={300} placeholder="после тренировки, на льду…" value={note} onChange={e => setNote(e.target.value)} /></label>
      {error && <p role="alert" className="state-error">{error}</p>}
      <div className="health-actions"><button className="state-primary" disabled={busy || !attempts.length}>{busy ? 'Сохраняем...' : attempts.length ? 'Сохранить результат' : 'Сделай хотя бы одну попытку'}</button></div>
      <details className="health-guide"><summary>Ориентир по возрасту</summary>
        <p>Прыжок с подседом без маха руками, юноши. Это справочные диапазоны, а не норматив академии; у девушек значения обычно на 10–15% ниже.</p>
        <table className="jt-norms"><thead><tr><th>Лет</th><th>низко</th><th>средне</th><th>высоко</th><th>отлично</th></tr></thead>
          <tbody>{norms.map(n => <tr key={n.age} data-me={age != null && Math.max(10, Math.min(18, age)) === n.age}><td>{n.age}</td><td>&lt; {n.low}</td><td>{n.low}–{n.mid}</td><td>{n.mid}–{n.high}</td><td>&gt; {n.high}</td></tr>)}</tbody></table>
        <p>Разминка обязательна: 5 минут лёгкой работы и 3–4 подскока. Между попытками — 30–60 секунд. При боли в коленях или стопе тест не делай.</p>
      </details>
    </form>}</section>}
    {view !== 'entry' && <section className="sport-section"><div className="state-section-heading"><h2>{view === 'dynamics' ? 'Динамика прыжка' : 'История тестов'}</h2><span>Последние {history.length}</span></div>
      {loading ? <p role="status">Загружаем тесты...</p> : historyError ? <div className="state-error" role="alert"><p>{historyError}</p><button onClick={() => setRetry(n => n + 1)}>Повторить загрузку</button></div>
        : view === 'dynamics' ? <StateTrend series={[{ label: 'Высота прыжка', unit: 'см', points: [...history].reverse().map(r => ({ day: r.date, value: r.height_cm })) }]} />
        : history.length ? <div className="health-records">{history.map((r, i) => <article className="health-record" key={r.date + i}><header><time>{stateDate(r.date)}</time><b>{r.height_cm} см</b></header><p>{r.attempts.length} {r.attempts.length === 1 ? 'попытка' : 'попытки'}{r.avg_cm != null && r.attempts.length > 1 ? ` · среднее ${r.avg_cm}` : ''}{r.level ? ` · ${r.level}` : ''}{r.note ? ` · ${r.note}` : ''}</p></article>)}</div>
        : <div className="state-empty"><h2>Пока нет тестов</h2></div>}
    </section>}
    <button className="state-return" onClick={() => navigate(returnTo)}>{returnTo === '/routine' ? 'Вернуться к рутине' : 'Тело и сила'}</button>
  </div>;
}
