import { useEffect, useState, useRef, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import Icon from '../components/Icon';
import { Arrow, HaiState, Spin } from '../components/HaiKit';
import '../asa-hut-theme.css';
import '../hut-ai.css';

type Ex = {
  key: string; name: string; category: string; sets_default: number; reps_default: string;
  rest_seconds: number; technique_tip: string; muscles: string[]; video_url: string;
  last_weight: number | null; last_reps: number | null;
};

const EFFORTS: { key: string; icon: string; label: string }[] = [
  { key: 'easy', icon: 'check', label: 'Легко' },
  { key: 'normal', icon: 'heart', label: 'Нормально' },
  { key: 'hard', icon: 'bolt', label: 'Тяжело' },
];

// YouTube-ссылку превращаем в embed (без перехода и рекламы поверх плеера).
function ytEmbed(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}?rel=0&modestbranding=1` : null;
}

export default function Coach() {
  const navigate = useNavigate();
  const { sessionId } = useParams();
  const [exs, setExs] = useState<Ex[] | null>(null);
  const [error, setError] = useState('');
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'exercise' | 'rest'>('exercise');
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [effort, setEffort] = useState<string | null>(null);
  const [rest, setRest] = useState(0);
  const [restTotal, setRestTotal] = useState(0);
  const [reload, setReload] = useState(0);
  const [reward, setReward] = useState<{ xp: number; coins: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (!sessionId) return;
    api.coachSession(Number(sessionId))
      .then(d => { setExs(d.exercises as Ex[]); })
      .catch(e => setError(e.message));
  }, [sessionId, reload]);

  // Таймер отдыха
  useEffect(() => {
    if (phase !== 'rest') return;
    if (rest <= 0) return;
    timerRef.current = setTimeout(() => setRest(r => r - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [phase, rest]);

  const head = (sub?: string) => (
    <header className="ah-head">
      <button type="button" className="ah-back" onClick={() => navigate('/constructor')} aria-label="К конструктору" title="К конструктору"><Arrow dir="left" size={20} /></button>
      <div className="hai-head-copy">
        <span className="ah-kicker">ASA AI · тренировка</span>
        <h1 className="ah-title">ASA Coach</h1>
        {sub && <p className="ah-sub">{sub}</p>}
      </div>
    </header>
  );
  const shell = (body: JSX.Element) => <div className="asa-hut hut-ai hai-page">{body}</div>;

  if (error) return shell(<>{head()}<HaiState tone="error" icon={<Icon name="close" size={48} tone="coral" detail="full" />} title="Что-то пошло не так"
    action={<button type="button" className="ah-btn sm line" onClick={() => { setError(''); if (!exs) setReload(n => n + 1); }}><Arrow size={16} />{exs ? 'Вернуться к тренировке' : 'Попробовать снова'}</button>}>{error}</HaiState></>);
  if (!exs) return shell(<>{head()}<HaiState tone="loading">Загружаем тренировку...</HaiState></>);
  if (exs.length === 0) return shell(<>{head()}<HaiState icon={<Icon name="routine" size={48} />} title="Пустая тренировка"
    action={<button type="button" className="ah-btn sm line" onClick={() => navigate('/constructor')}><Arrow dir="left" size={16} />К конструктору</button>}>В этой тренировке нет упражнений.</HaiState></>);

  const total = exs.length;
  const ex = exs[idx];
  const isLast = idx >= total - 1;
  const pct = Math.round((idx / total) * 100);

  async function done() {
    if (busy) return;
    setBusy(true);
    try {
      const w = parseFloat(weight);
      if ((w && w > 0) || effort) {
        await api.coachLog({
          exercise: ex.name,
          weight: w > 0 ? w : undefined,
          reps: reps ? Number(reps) : undefined,
          effort: effort || undefined,
        });
      }
      if (isLast) {
        const res = await api.constructorComplete(Number(sessionId), 'full');
        setReward({ xp: res.xp_gained, coins: res.coins_gained });
      } else {
        setRest(ex.rest_seconds || 0);
        setRestTotal(ex.rest_seconds || 0);
        setPhase('rest');
      }
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  function nextExercise() {
    setIdx(i => i + 1);
    setPhase('exercise');
    setWeight(''); setReps(''); setEffort(''); setRest(0);
    setEffort(null);
  }

  // ── Финальный экран ──
  if (reward) {
    return shell(
      <>
        <div className="hai-result" role="status">
          <Icon name="medal" size={64} />
          <span className="ah-kicker">ASA Coach</span>
          <h2>Тренировка завершена!</h2>
          <span className="hai-result-rule" />
          <span className="hai-stat">Все {total} упражнений выполнены <Icon name="fire" size={18} /></span>
          <span className="hai-reward">+{Math.round(reward.xp)} XP · +{Math.round(reward.coins)} ₳</span>
        </div>
        <div className="hai-stack">
          <button type="button" className="ah-btn primary wide" onClick={() => navigate('/constructor')}>
            <Icon name="constructor" size={18} /> К конструктору
          </button>
          <button type="button" className="ah-btn line wide" style={{ '--i': 1 } as CSSProperties} onClick={() => navigate('/profile')}>
            <Icon name="user" size={18} /> В профиль
          </button>
        </div>
      </>
    );
  }

  const embed = ex.video_url ? ytEmbed(ex.video_url) : null;
  const doneCount = idx + (phase === 'rest' ? 1 : 0);
  // Кольцо отдыха: дуга = оставшаяся доля, рисуется двумя половинами (только transform).
  const arc = restTotal > 0 ? Math.max(0, Math.min(1, rest / restTotal)) * 360 : 0;

  return shell(
    <>
      {head(`${doneCount} из ${total} упражнений`)}
      <div className="hai-segs" role="progressbar" aria-label="Прогресс тренировки" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        {exs.map((e, i) => <i key={e.key + i} data-state={i < doneCount ? 'done' : i === idx && phase === 'exercise' ? 'now' : undefined} />)}
      </div>

      {phase === 'rest' ? (
        // ── Экран отдыха ──
        <div className="hai-panel hai-rest hai-step" data-dir="fwd">
          <span className="ah-kicker"><Icon name="clock" size={16} /> Отдых</span>
          <div className="hai-ring" data-ready={rest <= 0}>
            <span className="hai-ring-half r" aria-hidden="true"><i style={{ transform: `rotate(${Math.min(arc, 180)}deg)` }} /></span>
            <span className="hai-ring-half l" aria-hidden="true"><i style={{ transform: `rotate(${Math.max(0, arc - 180)}deg)` }} /></span>
            <div className="hai-ring-core">
              <div key={rest <= 0 ? 'ready' : 'run'} className="hai-rest-time" data-ready={rest <= 0} aria-live="polite">
                {rest > 0 ? `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}` : 'Готов!'}
              </div>
              {rest > 0 && <small>до подхода</small>}
            </div>
          </div>
          <p>Дальше: <b>{exs[idx + 1]?.name}</b></p>
          <button type="button" className={`ah-btn wide ${rest > 0 ? 'line' : 'primary'}`} onClick={nextExercise}>
            {rest > 0 ? 'Пропустить отдых' : 'Следующее упражнение'}<Arrow size={18} />
          </button>
        </div>
      ) : (
        // ── Экран упражнения ──
        <>
          <div key={ex.key + idx} className="hai-panel hai-step" data-dir="fwd">
            <h2 className="hai-ex-name">{ex.name}</h2>
            <div className="hai-ex-meta">
              <b>{ex.sets_default} × {ex.reps_default}</b>
              {ex.muscles?.length ? <span>{ex.muscles.join(', ')}</span> : null}
            </div>

            {/* Видео техники */}
            {embed ? (
              <div className="hai-video">
                <iframe src={embed} title="Техника" allow="encrypted-media; picture-in-picture" allowFullScreen />
              </div>
            ) : ex.video_url ? (
              <div className="hai-video"><video src={ex.video_url} controls playsInline /></div>
            ) : null}

            {ex.technique_tip && (
              <div className="hai-deep">
                <Icon name="bolt" size={16} /><span>{ex.technique_tip}</span>
              </div>
            )}

            {/* Рабочий вес */}
            {(ex.category === 'strength' || ex.category === 'power') && (
              <>
                <span className="hai-label"><Icon name="strength" size={16} />Рабочий вес</span>
                {ex.last_weight != null && (
                  <p className="hai-last">
                    Прошлая тренировка — <b>{ex.last_weight} кг</b>
                    {ex.last_reps ? ` × ${ex.last_reps}` : ''}
                  </p>
                )}
                <div className="hai-fields">
                  <input className="hai-input" type="number" inputMode="decimal" placeholder="Вес, кг" aria-label="Вес, кг"
                    value={weight} onChange={e => setWeight(e.target.value)} />
                  <input className="hai-input" type="number" inputMode="numeric" placeholder="Повт." aria-label="Повторения"
                    value={reps} onChange={e => setReps(e.target.value)} />
                </div>
              </>
            )}

            {/* Оценка нагрузки */}
            <span className="hai-label"><Icon name="heart" size={16} />Как ощущения?</span>
            <div className="hai-efforts">
              {EFFORTS.map(e => (
                <button key={e.key} type="button" className="hai-effort" aria-pressed={effort === e.key} onClick={() => setEffort(e.key)}>
                  <Icon name={e.icon} size={22} />{e.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hai-stack">
            <button type="button" className="ah-btn primary wide" disabled={busy} data-loading={busy || undefined} onClick={done}>
              {busy ? <Spin size={18} /> : <Icon name={isLast ? 'flag' : 'tick'} size={18} />}{isLast ? 'Завершить тренировку' : 'Выполнил · дальше'}
            </button>
          </div>
        </>
      )}
    </>
  );
}
