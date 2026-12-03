import { useEffect, useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import Icon from '../components/Icon';
import { Arrow, HaiState, Spin } from '../components/HaiKit';
import '../asa-hut-theme.css';
import '../hut-ai.css';

type Ex = {
  id: number; name: string; description: string; video_url: string;
  last_weight: number | null; last_reps: number | null;
  my_status: string | null; my_weight: number | null; my_reps: number | null; my_comment: string | null;
};

// YouTube-ссылку превращаем в embed без рекламы поверх плеера.
function ytEmbed(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}?rel=0&modestbranding=1` : null;
}

export default function CoachDay() {
  const navigate = useNavigate();
  const { dayId } = useParams();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.coachProgDay>> | null>(null);
  const [err, setErr] = useState('');
  const [idx, setIdx] = useState(0);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState<false | 'done' | 'skipped'>(false);
  const [cert, setCert] = useState<{ xp: number; coins: number; done: number; total: number; title: string; already: boolean } | null>(null);

  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!dayId) return;
    api.coachProgDay(Number(dayId))
      .then(d => {
        setData(d);
        // Возобновляем с первого неотмеченного упражнения.
        const first = d.exercises.findIndex(e => !e.my_status);
        setIdx(first < 0 ? 0 : first);
      })
      .catch(e => setErr(e.message));
  }, [dayId, reload]);

  // Префилл полей при смене упражнения.
  useEffect(() => {
    if (!data) return;
    const e = data.exercises[idx];
    if (!e) return;
    setWeight(e.my_weight != null ? String(e.my_weight) : (e.last_weight != null ? String(e.last_weight) : ''));
    setReps(e.my_reps != null ? String(e.my_reps) : (e.last_reps != null ? String(e.last_reps) : ''));
    setComment(e.my_comment || '');
  }, [idx, data]);

  const head = (title: string, sub?: string) => (
    <header className="ah-head">
      <button type="button" className="ah-back" onClick={() => navigate('/program')} aria-label="К программе" title="К программе"><Arrow dir="left" size={20} /></button>
      <div className="hai-head-copy">
        <span className="ah-kicker">{data?.program_title || 'ASA Coach'}</span>
        <h1 className="ah-title">{title}</h1>
        {sub && <p className="ah-sub">{sub}</p>}
      </div>
    </header>
  );
  const shell = (body: JSX.Element) => <div className="asa-hut hut-ai hai-page">{body}</div>;

  if (err) return shell(<>{head('Тренировка')}<HaiState tone="error" icon={<Icon name="close" size={48} tone="coral" detail="full" />} title="Что-то пошло не так"
    action={<button type="button" className="ah-btn sm line" onClick={() => { setErr(''); setReload(n => n + 1); }}><Arrow size={16} />Попробовать снова</button>}>{err}</HaiState></>);
  if (!data) return shell(<>{head('Тренировка')}<HaiState tone="loading">Загружаем тренировку…</HaiState></>);
  if (data.exercises.length === 0) return shell(<>{head(data.title)}<HaiState icon={<Icon name="routine" size={48} />} title="День пустой"
    action={<button type="button" className="ah-btn sm line" onClick={() => navigate('/program')}><Arrow dir="left" size={16} />К программе</button>}>В этом дне нет упражнений.</HaiState></>);

  const total = data.exercises.length;
  const ex = data.exercises[idx];
  const isLast = idx >= total - 1;
  const pct = Math.round((idx / total) * 100);
  const embed = ex.video_url ? ytEmbed(ex.video_url) : null;

  async function mark(status: 'done' | 'skipped') {
    if (busy) return;
    setBusy(status);
    try {
      const w = parseFloat(weight);
      await api.coachProgLog(Number(dayId), {
        exercise_id: ex.id, status,
        weight: status === 'done' && w > 0 ? w : undefined,
        reps: status === 'done' && reps ? Number(reps) : undefined,
        comment: comment.trim() || undefined,
      });
      // отражаем в локальном состоянии
      if (data) {
        const copy = { ...data, exercises: data.exercises.map((e, i) => i === idx
          ? { ...e, my_status: status, my_weight: w > 0 ? w : null, my_reps: reps ? Number(reps) : null, my_comment: comment.trim() || null }
          : e) };
        setData(copy);
      }
      if (isLast) {
        const res = await api.coachProgComplete(Number(dayId));
        setCert({ xp: res.xp_gained, coins: res.coins_gained, done: res.done_count, total: res.total_count, title: res.title, already: res.already });
      } else {
        setIdx(i => i + 1);
      }
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  // ── Сертификат ──
  if (cert) {
    return shell(
      <>
        <div className="hai-result" role="status">
          <Icon name="medal" size={64} />
          <span className="ah-kicker">Сертификат выполнения</span>
          <h2>{cert.title || data.title}</h2>
          <span className="hai-result-rule" />
          <p>{data.program_title} · {new Date().toLocaleDateString('ru-RU')}</p>
          <span className="hai-stat">Выполнено {cert.done} из {cert.total} <Icon name="fire" size={18} /></span>
          {cert.already ? (
            <p>Награда за этот день уже получена ранее</p>
          ) : (
            <span className="hai-reward">+{Math.round(cert.xp)} XP · +{Math.round(cert.coins)} ₳</span>
          )}
        </div>
        <div className="hai-stack">
          <button type="button" className="ah-btn primary wide" onClick={() => navigate('/program')}>
            <Icon name="program" size={18} /> К программе
          </button>
          <button type="button" className="ah-btn line wide" style={{ '--i': 1 } as CSSProperties} onClick={() => navigate('/profile')}>
            <Icon name="user" size={18} /> В профиль
          </button>
        </div>
      </>
    );
  }

  return shell(
    <>
      {head(data.title, `Упражнение ${idx + 1} из ${total}`)}
      <div className="hai-segs" role="progressbar" aria-label="Прогресс дня" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        {data.exercises.map((e, i) => <i key={e.id} data-state={i === idx ? 'now' : e.my_status === 'done' ? 'done' : e.my_status ? 'skip' : undefined} />)}
      </div>

      <div key={ex.id} className="hai-panel hai-step" data-dir="fwd">
        <h2 className="hai-ex-name">{ex.name}</h2>

        {embed ? (
          <div className="hai-video">
            <iframe src={embed} title="Техника" allow="encrypted-media; picture-in-picture" allowFullScreen />
          </div>
        ) : ex.video_url ? (
          <div className="hai-video"><video src={ex.video_url} controls playsInline /></div>
        ) : null}

        {ex.video_url && (
          <a className="hai-link" href={ex.video_url} target="_blank" rel="noopener noreferrer">
            <Icon name="video" size={18} /> Открыть видео на YouTube
          </a>
        )}

        {ex.description && (
          <div className="hai-deep" style={{ color: 'var(--hut-text)', marginBottom: 4 }}>
            <Icon name="routine" size={16} /><span>{ex.description}</span>
          </div>
        )}

        <span className="hai-label"><Icon name="target" size={16} />Результат</span>
        {ex.last_weight != null && (
          <p className="hai-last">
            Прошлый раз — <b>{ex.last_weight} кг</b>{ex.last_reps ? ` × ${ex.last_reps}` : ''}
          </p>
        )}
        <div className="hai-fields">
          <input className="hai-input" type="number" inputMode="decimal" placeholder="Вес, кг" aria-label="Вес, кг"
            value={weight} onChange={e => setWeight(e.target.value)} />
          <input className="hai-input" type="number" inputMode="numeric" placeholder="Повт." aria-label="Повторения"
            value={reps} onChange={e => setReps(e.target.value)} />
        </div>
        <textarea className="hai-input" placeholder="Комментарий (необязательно)" aria-label="Комментарий"
          value={comment} onChange={e => setComment(e.target.value)} rows={2} />
      </div>

      <div className="hai-actions split" style={{ marginTop: 12 }}>
        <button type="button" className="ah-btn line" disabled={!!busy} data-loading={busy === 'skipped' || undefined} onClick={() => mark('skipped')}>
          {busy === 'skipped' && <Spin size={16} />}Пропустить
        </button>
        <button type="button" className="ah-btn primary grow" disabled={!!busy} data-loading={busy === 'done' || undefined} onClick={() => mark('done')}>
          {busy === 'done' ? <Spin size={18} /> : <Icon name={isLast ? 'flag' : 'tick'} size={18} />}{isLast ? 'Завершить' : 'Сделал'}
        </button>
      </div>
    </>
  );
}
