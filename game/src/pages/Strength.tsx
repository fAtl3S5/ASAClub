import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { api, StrengthResult } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import './body-tools.css';

const EXERCISES = [
  'Приседания со штангой',
  'Жим лёжа',
  'Становая тяга',
  'Жим стоя',
  'Тяга штанги в наклоне',
];

interface StrengthHistoryItem {
  date: string; exercise: string; one_rm: number; weight?: number; reps?: number;
}

// Уровень относительной силы (×вес тела) по базовым движениям — конкретные пороги
const REL_LEVELS: Record<string, [number, number, number]> = {
  // [любитель, продвинутый, элита]
  'Приседания со штангой': [1.0, 1.5, 2.0],
  'Жим лёжа': [0.75, 1.25, 1.75],
  'Становая тяга': [1.25, 1.75, 2.25],
  'Жим стоя': [0.5, 0.8, 1.1],
  'Тяга штанги в наклоне': [0.7, 1.0, 1.4],
};

function relVerdict(exercise: string, rel: number): string | null {
  const lv = REL_LEVELS[exercise];
  if (!lv) return null;
  const [a, b, c] = lv;
  if (rel >= c) return `Элитный уровень (≥${c}× веса тела) — сила на уровне соревнующихся атлетов 🏆`;
  if (rel >= b) return `Продвинутый уровень (${b}–${c}× веса тела) — серьёзная база. До элиты: ${c}×.`;
  if (rel >= a) return `Уверенный любительский уровень (${a}–${b}× веса тела). Следующая цель: ${b}×.`;
  return `Начальный уровень (<${a}× веса тела) — нормальная точка старта. Первая цель: ${a}× веса тела.`;
}

/** Рабочие зоны от 1ПМ: конкретные веса под конкретные задачи. */
function TrainingZones({ oneRm }: { oneRm: number }) {
  const zones = [
    { pct: 90, reps: '2–4', goal: 'Максимальная сила', color: 'var(--red)' },
    { pct: 80, reps: '5–8', goal: 'Сила + масса', color: 'var(--gold)' },
    { pct: 70, reps: '8–12', goal: 'Мышечная масса', color: 'var(--green)' },
    { pct: 60, reps: '12–20', goal: 'Силовая выносливость', color: 'var(--cyan)' },
  ];
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px', marginTop: 10 }}>
      <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}> Твои рабочие веса (от 1ПМ)</div>
      {zones.map(z => (
        <div className="body-strength-zone" key={z.pct} style={{ padding: '5px 0', fontSize: 12.5 }}>
          <span style={{ width: 62, fontWeight: 800, color: z.color }}>{Math.round(oneRm * z.pct / 100)} кг</span>
          <div style={{ flex: 1, height: 7, borderRadius: 99, background: 'var(--surface2)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${z.pct}%`, background: z.color, opacity: 0.8 }} />
          </div>
          <span style={{ width: 120, color: 'var(--text2)', textAlign: 'right' }}>{z.reps} повт · {z.goal}</span>
        </div>
      ))}
      <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 6, lineHeight: 1.4 }}>
        Выбирай зону под задачу: хочешь силу — работай в тяжёлых зонах, массу — в средних, выносливость — в лёгких.
      </div>
    </div>
  );
}

/** График прогресса 1ПМ по выбранному упражнению. */
function OneRmChart({ history, exercise }: { history: StrengthHistoryItem[]; exercise: string }) {
  const pts = history.filter(h => h.exercise === exercise).slice(0, 12).reverse();
  if (pts.length < 2) return null;
  const vals = pts.map(p => p.one_rm);
  const mn = Math.min(...vals), mx = Math.max(...vals), rng = mx - mn || 1;
  const W = 280, H = 64;
  const xy = (i: number, v: number) => [8 + (i / (pts.length - 1)) * (W - 16), H - 10 - ((v - mn) / rng) * (H - 22)];
  const delta = +(vals[vals.length - 1] - vals[0]).toFixed(1);
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '10px 12px', marginTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
        <span className="body-strength-chart-title" style={{ fontWeight: 700 }}> Прогресс 1ПМ · {exercise}</span>
        <span style={{ fontWeight: 800, color: delta >= 0 ? 'var(--green)' : 'var(--red)' }}>
          {delta >= 0 ? '+' : ''}{delta} кг
        </span>
      </div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ display: 'block' }}>
        <polyline points={pts.map((p, i) => xy(i, p.one_rm).join(',')).join(' ')}
          fill="none" stroke="var(--green)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => {
          const [x, y] = xy(i, p.one_rm);
          return <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 3.5 : 2} fill={i === pts.length - 1 ? 'var(--gold)' : 'var(--green)'} />;
        })}
      </svg>
    </div>
  );
}

export default function Strength() {
  const { state } = useLocation();
  const returnTo = state?.returnTo === '/routine' ? '/routine' : '/functions/body';
  const [exercise, setExercise] = useState(EXERCISES[0]);
  const [custom, setCustom] = useState(false);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [bodyWeight, setBodyWeight] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<StrengthResult | null>(null);
  const [history, setHistory] = useState<StrengthHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [historyRetry, setHistoryRetry] = useState(0);
  const lock = useRef(false);

  useEffect(() => {
    let alive = true;
    setHistoryLoading(true); setHistoryError('');
    api.strengthHistory().then(rows => { if (alive) setHistory(rows); })
      .catch(e => { if (alive) setHistoryError(e.message); })
      .finally(() => { if (alive) setHistoryLoading(false); });
    return () => { alive = false; };
  }, [historyRetry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || result || !event.currentTarget.reportValidity()) return;
    if (!exercise.trim()) { setError('Укажи упражнение'); return; }
    lock.current = true;
    setLoading(true);
    setError('');
    try {
      const res = await api.saveStrength({
        exercise: exercise.trim(),
        working_weight: Number(weight),
        reps: Number(reps),
        body_weight: bodyWeight ? Number(bodyWeight) : undefined,
      });
      setResult(res);
      setHistoryRetry(value => value + 1);
      window.dispatchEvent(new Event('asa:player-changed'));
    } catch (e: any) {
      setError(e.message);
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="sport-page health-page function-measurement athlete-state-page body-tool-page asa-hut hf hf-tool" data-kind="strength">
      <FunctionToolHeader id="strength" compact backTo={returnTo}/>

      <div className="body-tool-content">
        {!result && <form className="body-tool-form" onSubmit={submit} onChange={() => setError('')}>
        {error && <div className="state-error" role="alert">{error}</div>}
        <fieldset disabled={loading}>

        <div className="measure-group">
          <label className="measure-label" htmlFor="strength-exercise">Упражнение</label>
          <select id="strength-exercise" name="exercise_choice" value={custom ? 'custom' : exercise} onChange={event => {
            const value = event.target.value;
            setCustom(value === 'custom'); setExercise(value === 'custom' ? '' : value); setError('');
          }}>
            {EXERCISES.map(ex => <option key={ex} value={ex}>{ex}</option>)}
            <option value="custom">Своё упражнение</option>
          </select>
          {custom && (
            <label className="body-tool-custom">Название упражнения
              <input name="exercise" className="input-field" autoFocus required maxLength={200}
                placeholder="Подтягивания с весом" value={exercise} onChange={e => setExercise(e.target.value)} />
            </label>
          )}
        </div>

        <div className="body-tool-fields">
          <div>
            <label className="measure-label" htmlFor="strength-weight">Рабочий вес (кг)</label>
            <input id="strength-weight" name="working_weight" className="input-field" type="number" min="0.1" step="any" inputMode="decimal" required placeholder="100" value={weight} onChange={e => setWeight(e.target.value)} />
          </div>
          <div>
            <label className="measure-label" htmlFor="strength-reps">Повторений</label>
            <input id="strength-reps" name="reps" className="input-field" type="number" placeholder="5" min="1" max="30" step="1" inputMode="numeric" required value={reps} onChange={e => setReps(e.target.value)} />
          </div>
        </div>
        <div style={{ color: 'var(--text2)', fontSize: 11, lineHeight: 1.4, marginBottom: 8 }}>
          * Не проверяй 1ПМ напрямую — это травмоопасно. Возьми вес, с которым делаешь 3–8 чистых повторений до отказа с правильной техникой, и укажи число повторов — формула сама рассчитает твой максимум.
        </div>

        <div className="measure-group">
          <label className="measure-label" htmlFor="strength-body-weight">Вес тела (кг, необязательно)</label>
          <input id="strength-body-weight" name="body_weight" className="input-field" type="number" min="0.1" step="any" inputMode="decimal" placeholder="80" value={bodyWeight} onChange={e => setBodyWeight(e.target.value)} />
          <div style={{ color: 'var(--text2)', fontSize: 11, marginTop: 3 }}>Для расчёта относительной силы</div>
        </div>

        </fieldset>
          <button
            type="submit"
            className="btn btn-cyan"
            style={{ width: '100%', marginTop: 8 }}
            disabled={loading}
          >
            {loading ? 'Считаем...' : 'Рассчитать 1ПМ'}
          </button>
        </form>}
        {result && (
          <>
            <h2 className="body-tool-saved" role="status">Расчёт сохранён</h2>
            <p className="body-tool-result-exercise">{exercise}</p>
            <div style={{
              background: 'var(--surface)', borderRadius: 20, padding: '20px',
              textAlign: 'center', marginTop: 8, border: '1px solid var(--cyan)',
            }}>
              <div style={{ color: 'var(--text2)', fontSize: 13, marginBottom: 4 }}>Прогнозируемый 1ПМ</div>
              <div style={{ fontSize: 52, fontWeight: 900, color: 'var(--cyan)', lineHeight: 1 }}>{result.one_rm}</div>
              <div style={{ fontSize: 15, color: 'var(--text2)', marginBottom: 12 }}>кг</div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div style={{ background: 'var(--surface2)', borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>Epley</div>
                  <div style={{ fontWeight: 700 }}>{result.epley} кг</div>
                </div>
                <div style={{ background: 'var(--surface2)', borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>Brzycki</div>
                  <div style={{ fontWeight: 700 }}>{result.brzycki} кг</div>
                </div>
              </div>

              {result.relative_strength && (
                <div style={{ marginTop: 10, background: 'rgba(0,200,240,0.08)', borderRadius: 10, padding: '10px' }}>
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>Относительная сила</div>
                  <div style={{ fontWeight: 800, color: 'var(--cyan)', fontSize: 18 }}>{result.relative_strength}x</div>
                  {relVerdict(exercise, result.relative_strength) && (
                    <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4, lineHeight: 1.45 }}>
                      {relVerdict(exercise, result.relative_strength)?.replace(' 🏆', '')}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Конкретика: рабочие веса под задачи + прогресс по этому упражнению */}
            <TrainingZones oneRm={result.one_rm} />
            <OneRmChart history={history} exercise={exercise} />

            <button className="btn btn-ghost" style={{ width: '100%', marginTop: 10 }}
              onClick={() => setResult(null)}>
              Новый расчёт
            </button>
          </>
        )}

        {/* История расчётов */}
        {historyLoading ? <p role="status">Загружаем историю...</p> : historyError ? <div className="state-error" role="alert"><p>{historyError}</p><button type="button" className="health-outline" onClick={() => setHistoryRetry(value => value + 1)}>Повторить загрузку истории</button></div> : !history.length && <p className="body-tool-empty">Пока нет расчётов</p>}
        {history.length > 0 && (
          <>
            <div style={{ fontWeight: 700, fontSize: 14, margin: '18px 2px 8px' }}> Предыдущие расчёты</div>
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden' }}>
              {history.slice(0, 10).map((h, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
                  borderBottom: i < Math.min(history.length, 10) - 1 ? '1px solid var(--border)' : 'none',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {h.exercise}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 1 }}>
                      {new Date(h.date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}
                      {h.weight != null && h.reps != null && ` · ${h.weight} кг × ${h.reps}`}
                    </div>
                  </div>
                  <div style={{ fontWeight: 800, color: 'var(--cyan)', flexShrink: 0 }}>{h.one_rm} кг</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
