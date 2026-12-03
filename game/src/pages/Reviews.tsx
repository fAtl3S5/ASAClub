import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clapperboard, Dumbbell, Send, Target, Upload, X } from 'lucide-react';
import SportHeader from '../components/SportHeader';
import { api, type VideoReview } from '../api/client';
import { analyzeBarbell, analyzeShot, extractPoses, keyFrameImage, type BarbellResult, type ReviewKind, type ShotResult } from '../lib/videoReview';
import '../asa-hut-theme.css';
import '../hut-rewards.css';
import './reviews.css';

// «Разборы»: a video of a shot or a lift, analysed on the phone. The athlete picks a video, the pose model reads it
// frame by frame, the page shows the key frames with the skeleton, the numbers and the tips, and can send the video
// to the trainers for a comment.

type Result = BarbellResult | ShotResult;
type Stage = 'pick' | 'loading' | 'result';
const KIND_META: Record<ReviewKind, { title: string; lead: string; icon: typeof Target; how: string[] }> = {
  shot: { title: 'Разбор броска', lead: 'Скорость кисти, разворот плеч, перенос веса, колени и сопровождение', icon: Target,
    how: ['Сними бросок сбоку или под 45°, целиком в кадре', '3–10 секунд: замах, выпуск, сопровождение', 'Хороший свет, телефон неподвижен'] },
  barbell: { title: 'Разбор штанги', lead: 'Скорость грифа по повторам, темп, углы коленей и корпуса, траектория', icon: Dumbbell,
    how: ['Сними подход сбоку, атлет целиком в кадре', 'До 40 секунд, 1–10 повторов', 'Гриф в обеих руках, без лишних людей в кадре'] },
};
const fmt1 = (v: number | null | undefined, unit = '') => v == null ? '—' : `${v.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}${unit}`;
const dateOf = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '';

function Score({ value }: { value: number }) {
  const tone = value >= 80 ? 'good' : value >= 55 ? 'mid' : 'low';
  return <div className={`rv-score ${tone}`} role="img" aria-label={`Оценка ${value} из 100`}>
    <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" /><circle cx="18" cy="18" r="15.5" className="rv-score-arc" style={{ strokeDasharray: `${value * 0.974} 100` }} /></svg>
    <b className="ah-num">{value}</b>
  </div>;
}

function RepBars({ reps }: { reps: BarbellResult['reps'] }) {
  const max = Math.max(0.1, ...reps.map(r => r.mean_v));
  return <div className="rv-bars" role="img" aria-label="Средняя скорость по повторам">
    {reps.map(r => <div key={r.n} className="rv-bar"><i style={{ height: `${Math.round(r.mean_v / max * 100)}%` }} /><b className="ah-num">{r.mean_v.toFixed(2)}</b><small>{r.n}</small></div>)}
  </div>;
}

function SpeedLine({ speed, releaseT }: { speed: ShotResult['speed']; releaseT: number }) {
  if (speed.length < 3) return null;
  const max = Math.max(0.1, ...speed.map(s => s.v)), t1 = speed[speed.length - 1].t || 1;
  const d = speed.map((s, i) => `${i ? 'L' : 'M'}${(s.t / t1 * 236 + 2).toFixed(1)} ${(54 - s.v / max * 48).toFixed(1)}`).join(' ');
  return <svg className="rv-line" viewBox="0 0 240 60" preserveAspectRatio="none" aria-label="Скорость кисти по времени" role="img">
    <path d={d} fill="none" stroke="#f3c969" strokeWidth="2" /><line x1={releaseT / t1 * 236 + 2} x2={releaseT / t1 * 236 + 2} y1="2" y2="58" stroke="#5a88eb" strokeDasharray="3 3" />
  </svg>;
}

export default function Reviews() {
  const [params, setParams] = useSearchParams();
  const kind = (params.get('kind') === 'shot' ? 'shot' : params.get('kind') === 'barbell' ? 'barbell' : null) as ReviewKind | null;
  const [stage, setStage] = useState<Stage>('pick');
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [height, setHeight] = useState<number>(() => Number(localStorage.getItem('asa.rv.height')) || 175);
  const [weight, setWeight] = useState<number>(() => Number(localStorage.getItem('asa.rv.weight')) || 60);
  const [result, setResult] = useState<Result | null>(null);
  const [frames, setFrames] = useState<{ label: string; src: string }[]>([]);
  const [frameI, setFrameI] = useState(0);
  const [saved, setSaved] = useState<VideoReview | null>(null);
  const [savedXp, setSavedXp] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const [history, setHistory] = useState<VideoReview[]>([]);
  const [open, setOpen] = useState<VideoReview | null>(null);
  const [staff, setStaff] = useState(false);
  const stopRef = useRef({ stop: false });
  const urlRef = useRef<string | null>(null);
  const saveLock = useRef(false);

  useEffect(() => { api.me().then(m => { if (m.height) setHeight(m.height); setStaff(!!(m.is_trainer || m.is_admin || m.is_owner)); }).catch(() => undefined); loadHistory(); }, []);
  // dev only: ?demo=1 shows the result screen on synthetic poses, without a video
  useEffect(() => {
    if (!import.meta.env.DEV || !params.get('demo') || !kind) return;
    import('../lib/videoReviewDemo').then(d => { const r = kind === 'barbell' ? analyzeBarbell(d.demoPoses('barbell'), 180) : analyzeShot(d.demoPoses('shot'), 180); setResult(r); setFrames(d.demoFrames(r.key_times)); setFrameI(1); setStage('result'); });
  }, [kind, params]);
  const loadHistory = () => api.reviews().then(r => setHistory(r.items)).catch(() => undefined);
  useEffect(() => () => { stopRef.current.stop = true; if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const reset = () => { setStage('pick'); setResult(null); setFrames([]); setFrameI(0); setSaved(null); setSent(null); setError(''); setFile(null); if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null; } };
  const pickKind = (k: ReviewKind) => { reset(); setParams({ kind: k }); };

  async function run(f: File) {
    if (!kind) return;
    setError(''); setFile(f); setStage('loading'); setProgress(0); setStatus('Загружаем модель…');
    stopRef.current = { stop: false };
    try {
      localStorage.setItem('asa.rv.height', String(height)); localStorage.setItem('asa.rv.weight', String(weight));
      const poses = await extractPoses(f, { fps: 12, maxSec: kind === 'shot' ? 15 : 40, signal: stopRef.current, onProgress: p => { setProgress(p); setStatus(`Читаем движение… ${Math.round(p * 100)}%`); } });
      urlRef.current = poses.url;
      const r: Result = kind === 'barbell' ? analyzeBarbell(poses, height) : analyzeShot(poses, height);
      setStatus('Рисуем кадры…');
      const imgs: { label: string; src: string }[] = [];
      for (const k of r.key_times) imgs.push({ label: k.label, src: await keyFrameImage(poses.url, poses, k.t, { path: r.kind === 'barbell' ? r.path : undefined }) });
      setFrames(imgs); setFrameI(Math.min(1, imgs.length - 1));
      setResult(r); setStage('result');
      try { (window as any).Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success'); } catch { /* no haptics */ }
    } catch (e) { setError(e instanceof Error ? e.message : 'Не получилось разобрать видео'); setStage('pick'); }
  }

  async function save() {
    // One review per analysis: a second tap while the first request is in flight would create a duplicate journal row.
    if (!result || saved || saveLock.current) return;
    saveLock.current = true;
    try {
      const metrics: Record<string, unknown> = { ...(result as unknown as Record<string, unknown>) };
      delete metrics.key_times; delete metrics.path; delete metrics.speed;
      const r = await api.reviewSave({ kind: result.kind, score: result.score, metrics, tips: result.tips, frame: frames[frameI]?.src ?? frames[0]?.src ?? null, weight_kg: result.kind === 'barbell' ? weight : null });
      setSaved(r.review); setSavedXp(r.xp); loadHistory();
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить'); }
    finally { saveLock.current = false; }
  }
  async function send() {
    if (!file || sending) return;
    setSending(true); setError('');
    try {
      let id = saved?.id;
      if (!id) { await save(); id = (await api.reviews()).items[0]?.id; }
      if (!id) throw new Error('Сначала сохрани разбор');
      const r = await api.reviewSend(id, file); setSent(r.sent); loadHistory();
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось отправить'); }
    finally { setSending(false); }
  }

  const meta = kind ? KIND_META[kind] : null;
  return <div className="store-page asa-hut hr-page hr-shop rv-page"><SportHeader />
    <header className="hr-shop-head">
      {kind && stage !== 'loading'
        ? <button type="button" className="ah-back" onClick={() => { reset(); setParams({}); }} aria-label="К выбору разбора"><ArrowLeft size={20} /></button>
        : <Link className="ah-back" to="/functions" aria-label="Назад" title="Назад"><ArrowLeft size={20} /></Link>}
      <div className="hr-head-copy"><h1 className="ah-title">{meta ? meta.title : 'Разборы'}</h1><p className="ah-sub">{meta ? meta.lead : 'Техника по видео: бросок и штанга'}</p></div>
    </header>
    {error && <p className="ah-error" role="alert" onClick={() => setError('')}>{error}</p>}

    {!kind && <>
      <div className="rv-kinds">
        {(Object.keys(KIND_META) as ReviewKind[]).map(k => { const m = KIND_META[k]; const I = m.icon; return (
          <button key={k} type="button" className={`rv-kind rv-kind--${k}`} onClick={() => pickKind(k)}>
            <span className="rv-kind-icon"><I size={28} aria-hidden="true" /></span>
            <strong>{m.title}</strong><small>{m.lead}</small>
            <em>Загрузить видео ›</em>
          </button>); })}
      </div>
      <p className="rv-note">Видео разбирается прямо на телефоне: модель находит суставы на каждом кадре и считает скорость и углы. За сохранённый разбор +10 XP и +10 ₳ раз в день на каждый вид. Тренер может прокомментировать разбор, если отправить ему видео.</p>
      <History items={history} onOpen={setOpen} />
      {staff && <TrainerQueue />}
    </>}

    {kind && meta && stage === 'pick' && <>
      <section className="rv-how">
        <h2>Как снять</h2>
        <ol>{meta.how.map(h => <li key={h}>{h}</li>)}</ol>
      </section>
      <section className="rv-params">
        <label><span>Рост, см</span><input type="number" inputMode="numeric" min={100} max={230} value={height} onChange={e => setHeight(Number(e.target.value) || 175)} /></label>
        {kind === 'barbell' && <label><span>Вес на грифе, кг</span><input type="number" inputMode="decimal" min={0} max={500} value={weight} onChange={e => setWeight(Number(e.target.value) || 0)} /></label>}
      </section>
      <label className="rv-upload">
        <input type="file" accept="video/*" onChange={e => { const f = e.target.files?.[0]; if (f) void run(f); e.currentTarget.value = ''; }} />
        <Upload size={22} aria-hidden="true" /><span>Выбрать видео</span><small>mp4 / mov из галереи · до 50 МБ</small>
      </label>
      <History items={history.filter(h => h.kind === kind)} onOpen={setOpen} />
    </>}

    {stage === 'loading' && <section className="rv-loading" aria-live="polite">
      <Clapperboard size={28} aria-hidden="true" />
      <strong>{status}</strong>
      <span className="rv-progress"><i style={{ width: `${Math.round(progress * 100)}%` }} /></span>
      <button type="button" className="ah-btn line" onClick={() => { stopRef.current.stop = true; reset(); }}>Отмена</button>
    </section>}

    {stage === 'result' && result && <>
      <section className="rv-hero">
        {frames[frameI] && <img src={frames[frameI].src} alt={frames[frameI].label} className="rv-frame" />}
        <div className="rv-frame-tabs" role="tablist">
          {frames.map((f, i) => <button key={f.label} type="button" role="tab" aria-selected={i === frameI} className={i === frameI ? 'on' : undefined} onClick={() => setFrameI(i)}>{f.label}</button>)}
        </div>
        <div className="rv-hero-score"><Score value={result.score} /><span>техника</span></div>
      </section>

      {result.kind === 'barbell' && <>
        <div className="rv-metrics">
          <div><span>Повторов</span><b className="ah-num">{result.reps.length}</b></div>
          <div><span>Средняя скорость</span><b className="ah-num">{fmt1(result.mean_v)}<small> м/с</small></b></div>
          <div><span>Лучший повтор</span><b className="ah-num">{fmt1(result.best_v)}<small> м/с</small></b></div>
          <div><span>Потеря скорости</span><b className="ah-num">{result.velocity_loss_pct}<small>%</small></b></div>
          <div><span>Колено внизу</span><b className="ah-num">{fmt1(result.knee_min, '°')}</b></div>
          <div><span>Наклон корпуса</span><b className="ah-num">{fmt1(result.lean_max, '°')}</b></div>
          <div><span>Смещение грифа</span><b className="ah-num">{result.drift_max_cm}<small> см</small></b></div>
          <div><span>Темп</span><b className="rv-small">{result.tempo}</b></div>
        </div>
        {result.reps.length > 0 && <section className="rv-block"><h2>Скорость по повторам, м/с</h2><RepBars reps={result.reps} />
          <table className="rv-table"><thead><tr><th>#</th><th>Вниз</th><th>Вверх</th><th>Ход</th><th>Ср.</th><th>Пик</th><th>Колено</th></tr></thead>
            <tbody>{result.reps.map(r => <tr key={r.n}><td>{r.n}</td><td>{r.ecc_s} с</td><td>{r.con_s} с</td><td>{r.rom_cm} см</td><td>{r.mean_v}</td><td>{r.peak_v}</td><td>{r.knee ?? '—'}°</td></tr>)}</tbody></table>
        </section>}
      </>}

      {result.kind === 'shot' && <>
        <div className="rv-metrics">
          <div><span>Скорость кисти</span><b className="ah-num">{fmt1(result.peak_wrist_v)}<small> м/с</small></b></div>
          <div><span>Разворот плеч</span><b className="ah-num">{result.rotation_deg}<small>°</small></b></div>
          <div><span>Перенос веса</span><b className="ah-num">{result.shift_cm}<small> см</small></b></div>
          <div><span>Колено при выпуске</span><b className="ah-num">{fmt1(result.knee_release, '°')}</b></div>
          <div><span>Замах</span><b className="ah-num">{result.load_s}<small> с</small></b></div>
          <div><span>Сопровождение</span><b className="ah-num">{result.follow_s}<small> с</small></b></div>
          <div><span>Руки на клюшке</span><b className="ah-num">{result.hands_apart == null ? '—' : `${Math.round(result.hands_apart * 100)}`}<small>% корпуса</small></b></div>
          <div><span>Рабочая рука</span><b className="rv-small">{result.hand === 'left' ? 'левая' : 'правая'}</b></div>
        </div>
        <section className="rv-block"><h2>Скорость кисти по времени</h2><SpeedLine speed={result.speed} releaseT={result.release_t} /><p className="rv-caption">Пунктир — момент выпуска ({result.release_t} с)</p></section>
      </>}

      <section className="rv-block rv-tips"><h2>Что подтянуть</h2><ul>{result.tips.map(t => <li key={t}>{t}</li>)}</ul></section>

      <div className="rv-actions">
        <button type="button" className="ah-btn gold" disabled={!!saved} onClick={() => void save()}>{saved ? (savedXp ? `Сохранено · +${savedXp} XP` : 'Сохранено') : 'Сохранить в журнал'}</button>
        <button type="button" className="ah-btn" disabled={sending || sent != null} onClick={() => void send()}><Send size={16} aria-hidden="true" /> {sent != null ? (sent ? `Отправлено тренерам: ${sent}` : 'Отправлено') : sending ? 'Отправляем…' : 'Отправить тренеру'}</button>
        <button type="button" className="ah-btn line" onClick={reset}>Новый разбор</button>
      </div>
      <p className="rv-note">Цифры считаются по положению суставов в кадре и зависят от ракурса и света. Для точной скорости грифа укажи свой рост — по нему идёт масштаб.</p>
    </>}

    {open && <ReviewSheet r={open} onClose={() => setOpen(null)} />}
  </div>;
}

function History({ items, onOpen }: { items: VideoReview[]; onOpen: (r: VideoReview) => void }) {
  if (!items.length) return null;
  return <section className="rv-block rv-history"><h2>Мои разборы</h2>
    <ul>{items.slice(0, 12).map(r => <li key={r.id}><button type="button" onClick={() => onOpen(r)}>
      {r.frame ? <img src={r.frame} alt="" /> : <span className="rv-thumb" />}
      <span className="rv-hist-copy"><strong>{r.kind_title}</strong><small>{dateOf(r.created_at)}{r.weight_kg ? ` · ${r.weight_kg} кг` : ''}{r.trainer_comment ? ' · комментарий тренера' : r.sent_to_trainer ? ' · у тренера' : ''}</small></span>
      <b className="ah-num">{r.score}</b>
    </button></li>)}</ul>
  </section>;
}

function ReviewSheet({ r, onClose }: { r: VideoReview; onClose: () => void }) {
  const m = r.metrics || {};
  return <div className="rv-sheet-back" onClick={onClose}><div className="rv-sheet" role="dialog" aria-label={r.kind_title} onClick={e => e.stopPropagation()}>
    <button type="button" className="rv-sheet-x" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
    <h2>{r.kind_title} · {dateOf(r.created_at)}</h2>
    {r.frame && <img src={r.frame} alt="" className="rv-frame" />}
    <div className="rv-metrics compact">
      {r.kind === 'barbell' ? <>
        <div><span>Повторов</span><b className="ah-num">{(m.reps || []).length}</b></div>
        <div><span>Средняя</span><b className="ah-num">{fmt1(m.mean_v)}<small> м/с</small></b></div>
        <div><span>Потеря</span><b className="ah-num">{m.velocity_loss_pct ?? 0}<small>%</small></b></div>
        <div><span>Колено</span><b className="ah-num">{fmt1(m.knee_min, '°')}</b></div>
      </> : <>
        <div><span>Кисть</span><b className="ah-num">{fmt1(m.peak_wrist_v)}<small> м/с</small></b></div>
        <div><span>Разворот</span><b className="ah-num">{m.rotation_deg ?? 0}<small>°</small></b></div>
        <div><span>Перенос</span><b className="ah-num">{m.shift_cm ?? 0}<small> см</small></b></div>
        <div><span>Колено</span><b className="ah-num">{fmt1(m.knee_release, '°')}</b></div>
      </>}
    </div>
    <ul className="rv-tips-list">{r.tips.map(t => <li key={t}>{t}</li>)}</ul>
    {r.trainer_comment && <div className="rv-trainer"><span>Комментарий тренера</span><p>{r.trainer_comment}</p></div>}
  </div></div>;
}

function TrainerQueue() {
  const [items, setItems] = useState<(VideoReview & { athlete: string })[]>([]);
  const [text, setText] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const load = () => api.reviewQueue().then(r => setItems(r.items)).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  const send = async (id: number) => {
    const t = (text[id] || '').trim(); if (!t) return;
    setBusy(id); setErr('');
    try { await api.reviewComment(id, t); setText(x => ({ ...x, [id]: '' })); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Не удалось отправить'); }
    finally { setBusy(null); }
  };
  return <section className="rv-block rv-queue"><h2>Очередь разборов · тренер</h2>
    {err && <p className="ah-error">{err}</p>}
    {!items.length && <p className="rv-note" style={{ margin: 0 }}>Пока никто не присылал видео на разбор.</p>}
    <ul>{items.map(r => <li key={r.id} className={r.trainer_comment ? 'done' : undefined}>
      <div className="rv-q-head">{r.frame ? <img src={r.frame} alt="" /> : <span className="rv-thumb" />}
        <span className="rv-hist-copy"><strong>{r.athlete} · {r.kind_title}</strong><small>#{r.id} · {dateOf(r.created_at)} · оценка {r.score}{r.weight_kg ? ` · ${r.weight_kg} кг` : ''}</small></span></div>
      <ul className="rv-tips-list small">{r.tips.slice(0, 2).map(t => <li key={t}>{t}</li>)}</ul>
      {r.trainer_comment
        ? <div className="rv-trainer"><span>Твой комментарий</span><p>{r.trainer_comment}</p></div>
        : <div className="rv-q-form"><textarea rows={2} placeholder="Комментарий атлету…" value={text[r.id] || ''} onChange={e => setText(x => ({ ...x, [r.id]: e.target.value }))} />
          <button type="button" className="ah-btn gold" disabled={busy === r.id || !(text[r.id] || '').trim()} onClick={() => void send(r.id)}>{busy === r.id ? '…' : 'Отправить'}</button></div>}
    </li>)}</ul>
  </section>;
}
