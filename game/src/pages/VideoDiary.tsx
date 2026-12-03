import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Columns2, Pause, Play, Plus, Trash2, Video, X } from 'lucide-react';
import { api, type TechniqueClip } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import { clipPreview, clipStore, newClipKey } from '../health/clipStore';
import './video-diary.css';

// «Видео-дневник техники»: short clips by month with a label and a note, and a side-by-side comparison
// of any two. The clip lives on this phone (IndexedDB), the server keeps the entry and a thumbnail —
// the same arrangement as «Разборы». A clip added on another phone shows its thumbnail only.

const CATS: { id: TechniqueClip['category']; label: string }[] = [{ id: 'shot', label: 'Бросок' }, { id: 'skating', label: 'Катание' }, { id: 'pass', label: 'Передача' }, { id: 'other', label: 'Другое' }];
const MAX_BYTES = 60 * 1024 * 1024;
const monthTitle = (m: string) => new Date(m + '-01T12:00:00').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
const when = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '';
const secs = (s: number | null) => s == null ? '' : `${Math.round(s)} с`;

function useClipUrl(ref: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let alive = true, obj: string | null = null;
    setUrl(null); setMissing(false);
    if (!ref) return;
    clipStore.get(ref).then(blob => { if (!alive) return; if (blob) { obj = URL.createObjectURL(blob); setUrl(obj); } else setMissing(true); });
    return () => { alive = false; if (obj) URL.revokeObjectURL(obj); };
  }, [ref]);
  return { url, missing };
}

function ClipPlayer({ clip, onClose }: { clip: TechniqueClip; onClose: () => void }) {
  const { url, missing } = useClipUrl(clip.file_ref);
  return createPortal(<div className="vd-page vd-player" role="dialog" aria-label={clip.category_title}>
    <header><b>{clip.category_title}</b><span>{when(clip.created_at)}</span><button type="button" aria-label="Закрыть" onClick={onClose}><X size={18} /></button></header>
    {url ? <video src={url} controls playsInline autoPlay loop /> : missing ? <div className="vd-missing">{clip.thumb_ref && <img src={clip.thumb_ref} alt="" />}<p>Видео есть только на том телефоне, где его добавили.</p></div> : <p className="vd-loading">Открываем…</p>}
    {clip.note && <p className="vd-note">{clip.note}</p>}
  </div>, document.body);
}

function Compare({ a, b, onClose }: { a: TechniqueClip; b: TechniqueClip; onClose: () => void }) {
  const left = useClipUrl(a.file_ref), right = useClipUrl(b.file_ref);
  const la = useRef<HTMLVideoElement>(null), lb = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const both = (fn: (v: HTMLVideoElement) => void) => [la.current, lb.current].forEach(v => v && fn(v));
  const toggle = () => { if (playing) { both(v => v.pause()); setPlaying(false); } else { both(v => { v.currentTime = 0; void v.play().catch(() => undefined); }); setPlaying(true); } };
  return createPortal(<div className="vd-page vd-compare" role="dialog" aria-label="Сравнение">
    <header><b>Сравнение</b><span>{when(a.created_at)} → {when(b.created_at)}</span><button type="button" aria-label="Закрыть" onClick={onClose}><X size={18} /></button></header>
    <div className="vd-compare-grid">
      {[{ c: a, u: left, r: la }, { c: b, u: right, r: lb }].map(({ c, u, r }, i) => <figure key={i}>
        {u.url ? <video ref={r} src={u.url} playsInline muted loop onEnded={() => setPlaying(false)} /> : <div className="vd-missing">{c.thumb_ref && <img src={c.thumb_ref} alt="" />}<p>{u.missing ? 'Нет на этом телефоне' : 'Открываем…'}</p></div>}
        <figcaption>{c.category_title} · {when(c.created_at)}</figcaption>
      </figure>)}
    </div>
    <button type="button" className="state-primary vd-sync" disabled={!left.url || !right.url} onClick={toggle}>{playing ? <><Pause size={18} /> Пауза</> : <><Play size={18} /> Запустить оба</>}</button>
  </div>, document.body);
}

export default function VideoDiary() {
  const navigate = useNavigate();
  const [items, setItems] = useState<TechniqueClip[]>([]);
  const [limit, setLimit] = useState(30);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [retry, setRetry] = useState(0);
  const [adding, setAdding] = useState<File | null>(null);
  const [cat, setCat] = useState<TechniqueClip['category']>('shot');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false), [formError, setFormError] = useState('');
  const [open, setOpen] = useState<TechniqueClip | null>(null);
  const [pick, setPick] = useState<number[]>([]);
  const [comparing, setComparing] = useState(false);
  const [local, setLocal] = useState<Set<string>>(new Set());
  const lock = useRef(false);

  useEffect(() => {
    let alive = true; setLoading(true); setError('');
    Promise.all([api.techniqueClips(), clipStore.keys()]).then(([r, keys]) => { if (!alive) return; setItems(r.items); setLimit(r.limit); setLocal(new Set(keys)); })
      .catch(e => { if (alive) setError((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [retry]);

  const months = useMemo(() => {
    const map = new Map<string, TechniqueClip[]>();
    for (const c of items) map.set(c.month, [...(map.get(c.month) ?? []), c]);
    return [...map.entries()].sort((x, y) => y[0].localeCompare(x[0]));
  }, [items]);

  async function save() {
    if (!adding || lock.current) return;
    lock.current = true; setBusy(true); setFormError('');
    const key = newClipKey();
    try {
      await clipStore.put(key, adding);
      const { thumb, duration } = await clipPreview(adding);
      const row = await api.addTechniqueClip({ category: cat, note: note.trim(), file_ref: key, thumb_ref: thumb, duration_s: duration });
      setItems(x => [row, ...x]); setLocal(s => new Set(s).add(key)); setAdding(null); setNote('');
      try { (window as any).Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success'); } catch { /* no haptics */ }
    } catch (e) { await clipStore.remove(key); setFormError((e as Error).message); } finally { lock.current = false; setBusy(false); }
  }
  async function remove(c: TechniqueClip) {
    if (!window.confirm('Удалить клип из дневника?')) return;
    try { await api.deleteTechniqueClip(c.id); await clipStore.remove(c.file_ref); setItems(x => x.filter(i => i.id !== c.id)); setPick(p => p.filter(i => i !== c.id)); if (open?.id === c.id) setOpen(null); }
    catch (e) { setError((e as Error).message); }
  }
  const togglePick = (id: number) => setPick(p => p.includes(id) ? p.filter(i => i !== id) : p.length >= 2 ? [p[1], id] : [...p, id]);
  const picked = pick.map(id => items.find(i => i.id === id)).filter((c): c is TechniqueClip => !!c);
  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_BYTES) { setFormError('Клип больше 60 МБ — обрежь его до 10–15 секунд'); return; }
    setFormError(''); setAdding(f);
  };

  return <div className="sport-page health-page function-measurement athlete-state-page vd-page asa-hut hf hf-tool" data-kind="video-diary">
    <FunctionToolHeader id="video_diary" compact />
    <section className="sport-section">
      <div className="state-section-heading"><h2>Клипы</h2><span>{items.length} / {limit}</span></div>
      {!adding ? <label className="vd-add" data-full={items.length >= limit}>
        <input type="file" accept="video/*" disabled={items.length >= limit} onChange={e => { onFile(e.target.files?.[0]); e.currentTarget.value = ''; }} />
        <Plus size={18} /><span>{items.length >= limit ? `Лимит ${limit} клипов — удали старый` : 'Добавить клип'}</span><small>10–15 секунд, до 60 МБ · остаётся на этом телефоне</small>
      </label> : <form className="health-form vd-form" onSubmit={e => { e.preventDefault(); void save(); }}>
        <p className="vd-file"><Video size={16} /> {adding.name} · {(adding.size / 1048576).toFixed(1)} МБ</p>
        <div className="vd-cats" role="group" aria-label="Что на видео">{CATS.map(c => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>)}</div>
        <label className="state-field"><span>Заметка</span><input maxLength={300} placeholder="кистевой с трёх метров, после тренировки" value={note} onChange={e => setNote(e.target.value)} /></label>
        {formError && <p role="alert" className="state-error">{formError}</p>}
        <div className="health-actions"><button className="state-primary" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить в дневник'}</button><button type="button" className="state-return" disabled={busy} onClick={() => { setAdding(null); setFormError(''); }}>Отмена</button></div>
      </form>}
      {formError && !adding && <p role="alert" className="state-error">{formError}</p>}

      {loading ? <p role="status">Загружаем дневник…</p> : error ? <div className="state-error" role="alert"><p>{error}</p><button onClick={() => setRetry(n => n + 1)}>Повторить загрузку</button></div>
        : !items.length ? <div className="state-empty"><h2>Дневник пуст</h2><p>Сними один и тот же элемент раз в месяц — через полгода сравнишь «до» и «после».</p></div>
        : <>
          <p className="vd-pick-hint">{picked.length === 2 ? 'Выбраны два клипа' : picked.length === 1 ? 'Выбери второй клип для сравнения' : 'Отметь два клипа, чтобы сравнить бок о бок'}</p>
          {months.map(([m, list]) => <div className="vd-month" key={m}>
            <h3>{monthTitle(m)}<span>{list.length}</span></h3>
            <div className="vd-grid">{list.map(c => <article className="vd-clip" key={c.id} data-picked={pick.includes(c.id)} data-local={local.has(c.file_ref)}>
              <button type="button" className="vd-thumb" onClick={() => setOpen(c)} aria-label={`Открыть: ${c.category_title}, ${when(c.created_at)}`}>
                {c.thumb_ref ? <img src={c.thumb_ref} alt="" /> : <span className="vd-thumb-empty"><Video size={22} /></span>}
                <i>{c.category_title}</i>{c.duration_s != null && <em>{secs(c.duration_s)}</em>}
              </button>
              <footer>
                <span>{when(c.created_at)}{!local.has(c.file_ref) && <small> · другой телефон</small>}</span>
                <label className="vd-check"><input type="checkbox" checked={pick.includes(c.id)} onChange={() => togglePick(c.id)} aria-label="Для сравнения" /><Columns2 size={14} /></label>
                <button type="button" aria-label="Удалить" onClick={() => void remove(c)}><Trash2 size={14} /></button>
              </footer>
              {c.note && <p>{c.note}</p>}
            </article>)}</div>
          </div>)}
        </>}
    </section>
    {picked.length === 2 && !comparing && <button type="button" className="state-primary vd-compare-btn" onClick={() => setComparing(true)}><Columns2 size={18} /> Сравнить</button>}
    {open && <ClipPlayer clip={open} onClose={() => setOpen(null)} />}
    {comparing && picked.length === 2 && <Compare a={picked[0]} b={picked[1]} onClose={() => setComparing(false)} />}
    <button className="state-return" onClick={() => navigate('/functions/review')}>Разборы</button>
  </div>;
}
