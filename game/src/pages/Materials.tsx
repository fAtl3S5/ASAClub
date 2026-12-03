import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Play, Plus, Trash2, X } from 'lucide-react';
import { materialsApi, type Material } from '../api/client';
import SportHeader from '../components/SportHeader';
import '../asa-hut-theme.css';
import '../hut-rewards.css';
import './materials.css';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Не удалось выполнить запрос');
const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** The player lives inside the app: a YouTube embed without cookies, no related videos, inline on phones. */
function Player({ item, onClose }: { item: Material; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  return <div className="mat-overlay" role="dialog" aria-modal="true" aria-label={item.title} onClick={onClose}>
    <div className="mat-player" onClick={e => e.stopPropagation()}>
      <header><h2>{item.title}</h2><button type="button" className="mat-x" aria-label="Закрыть" onClick={onClose}><X size={20} /></button></header>
      {item.video_id && <div className="mat-frame"><iframe title={item.title} allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
        src={`https://www.youtube-nocookie.com/embed/${item.video_id}?playsinline=1&rel=0&modestbranding=1&autoplay=1`} /></div>}
      {item.description && <p className="mat-desc">{item.description}</p>}
    </div>
  </div>;
}

export default function Materials() {
  const [items, setItems] = useState<Material[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Material | null>(null);
  const [form, setForm] = useState<{ title: string; description: string; url: string; category: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState('Все');

  const load = useCallback(async () => {
    try { const r = await materialsApi.list(); setItems(r.items); setCanEdit(r.can_edit); setError(''); }
    catch (e) { setError(errText(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const categories = ['Все', ...Array.from(new Set((items ?? []).map(m => m.category)))];
  const shown = (items ?? []).filter(m => category === 'Все' || m.category === category);

  async function save() {
    if (!form) return;
    setBusy(true); setError('');
    try { await materialsApi.add(form); setForm(null); await load(); }
    catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  }
  async function remove(m: Material) {
    setBusy(true);
    try { await materialsApi.remove(m.id); await load(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  return <div className="store-page asa-hut hr-page hr-shop mat-page"><SportHeader />
    <header className="hr-shop-head">
      <Link className="ah-back" to="/shop" aria-label="В магазин" title="В магазин"><ArrowLeft size={20} /></Link>
      <div className="hr-head-copy"><h1 className="ah-title">Материалы</h1></div>
      {canEdit && <button type="button" className="mat-add" onClick={() => setForm({ title: '', description: '', url: '', category: 'Разное' })}><Plus size={16} />Добавить</button>}
    </header>
    <p className="mat-lead">Разборы техники, конспекты и подкасты от тренеров. Видео открываются прямо здесь.</p>
    {error && <p className="ah-error" role="alert">{error}</p>}
    {items === null && !error && <p className="hr-loading" role="status">Загружаем материалы…</p>}
    {items && items.length === 0 && <p className="ah-note">Пока нет материалов. Тренеры добавят их скоро.</p>}
    {categories.length > 2 && <div className="mat-cats" role="tablist" aria-label="Категории">{categories.map(c =>
      <button key={c} type="button" role="tab" aria-selected={category === c} onClick={() => setCategory(c)}>{c}</button>)}</div>}
    <div className="mat-list">{shown.map(m => <article className="mat-card" key={m.id}>
      <button type="button" className="mat-cover" onClick={() => m.video_id ? setOpen(m) : window.open(m.url, '_blank', 'noopener,noreferrer')} aria-label={m.video_id ? `Смотреть: ${m.title}` : `Открыть: ${m.title}`}>
        {m.video_id ? <img src={thumb(m.video_id)} alt="" loading="lazy" /> : <span className="mat-nocover"><ExternalLink size={28} /></span>}
        {m.video_id && <i className="mat-play"><b><Play size={20} fill="currentColor" /></b></i>}
      </button>
      <div className="mat-copy"><span className="mat-cat">{m.category}</span><h3>{m.title}</h3>{m.description && <p>{m.description}</p>}</div>
      {canEdit && <button type="button" className="mat-del" disabled={busy} aria-label={`Убрать: ${m.title}`} onClick={() => void remove(m)}><Trash2 size={16} /></button>}
    </article>)}</div>
    {open && <Player item={open} onClose={() => setOpen(null)} />}
    {form && <div className="mat-overlay" role="dialog" aria-modal="true" aria-label="Новый материал" onClick={() => setForm(null)}>
      <div className="mat-player mat-form" onClick={e => e.stopPropagation()}>
        <header><h2>Новый материал</h2><button type="button" className="mat-x" aria-label="Закрыть" onClick={() => setForm(null)}><X size={20} /></button></header>
        <label>Название<input value={form.title} maxLength={120} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
        <label>Ссылка (YouTube откроется в плеере)<input value={form.url} inputMode="url" placeholder="https://" onChange={e => setForm({ ...form, url: e.target.value })} /></label>
        <label>Описание<textarea value={form.description} rows={3} maxLength={2000} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
        <label>Категория<input value={form.category} maxLength={40} onChange={e => setForm({ ...form, category: e.target.value })} /></label>
        {error && <p className="ah-error" role="alert">{error}</p>}
        <button type="button" className="ah-btn gold wide" disabled={busy || form.title.trim().length < 2 || !form.url.trim()} onClick={() => void save()}>Опубликовать</button>
      </div>
    </div>}
  </div>;
}
