import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { ArrowLeft, Megaphone, Plus, X } from 'lucide-react';

type ExForm = { name: string; description: string; video_url: string };
type DayForm = { title: string; exercises: ExForm[] };

const WEEK = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

const emptyEx = (): ExForm => ({ name: '', description: '', video_url: '' });

function seedDays(format: 'week' | 'month'): DayForm[] {
  if (format === 'week') return WEEK.map(t => ({ title: t, exercises: [emptyEx()] }));
  return [{ title: 'День 1', exercises: [emptyEx()] }];
}

export default function CoachAdmin() {
  const navigate = useNavigate();
  const [format, setFormat] = useState<'week' | 'month'>('week');
  const [title, setTitle] = useState('');
  const [days, setDays] = useState<DayForm[]>(() => seedDays('week'));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [programs, setPrograms] = useState<{ id: number; title: string; format: string; is_active: boolean; days: number }[]>([]);

  const loadPrograms = () => api.coachProgAdminList().then(d => setPrograms(d.programs)).catch(() => {});
  useEffect(() => { loadPrograms(); }, []);

  const changeFormat = (f: 'week' | 'month') => { setFormat(f); setDays(seedDays(f)); };

  const setDay = (di: number, patch: Partial<DayForm>) =>
    setDays(ds => ds.map((d, i) => i === di ? { ...d, ...patch } : d));
  const setEx = (di: number, ei: number, patch: Partial<ExForm>) =>
    setDays(ds => ds.map((d, i) => i !== di ? d : {
      ...d, exercises: d.exercises.map((e, j) => j === ei ? { ...e, ...patch } : e),
    }));
  const addEx = (di: number) => setDay(di, { exercises: [...days[di].exercises, emptyEx()] });
  const removeEx = (di: number, ei: number) =>
    setDays(ds => ds.map((d, i) => i !== di ? d : { ...d, exercises: d.exercises.filter((_, j) => j !== ei) }));
  const addDay = () => setDays(ds => [...ds, { title: `День ${ds.length + 1}`, exercises: [emptyEx()] }]);
  const removeDay = (di: number) => setDays(ds => ds.filter((_, i) => i !== di));

  async function publish() {
    setErr(''); setMsg('');
    const cleanDays = days
      .map(d => ({ title: d.title.trim(), exercises: d.exercises.filter(e => e.name.trim()) }))
      .filter(d => d.exercises.length > 0);
    if (cleanDays.length === 0) { setErr('Добавьте хотя бы один день с упражнением'); return; }
    setBusy(true);
    try {
      await api.coachProgCreate({ title: title.trim(), program_format: format, days: cleanDays });
      setMsg('Программа опубликована. Атлеты уже видят её в разделе «Программа тренировок».');
      setTitle(''); setDays(seedDays(format));
      loadPrograms();
    } catch (e: any) { setErr(e.message || 'Ошибка публикации'); }
    finally { setBusy(false); }
  }

  async function toggle(id: number, active: boolean) {
    try { await api.coachProgSetActive(id, active); loadPrograms(); } catch { /* ignore */ }
  }
  async function del(id: number) {
    if (!window.confirm('Удалить программу? Действие необратимо.')) return;
    try { await api.coachProgDelete(id); loadPrograms(); } catch { /* ignore */ }
  }

  return (
    <div className="fade-in" style={{ paddingBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 14px 4px' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/profile')} style={{ borderRadius: 10 }} aria-label="В профиль" title="В профиль"><ArrowLeft size={20} /></button>
        <div style={{ fontWeight: 800, fontSize: 18 }}>Программа тренировок</div>
      </div>

      <div style={{ padding: '0 14px' }}>
        {/* Формат */}
        <div className="card" style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8 }}>Формат программы</div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            {(['week', 'month'] as const).map(f => (
              <button key={f} onClick={() => changeFormat(f)}
                style={{
                  flex: 1, padding: '10px', borderRadius: 12, cursor: 'pointer', fontWeight: 700, fontSize: 14,
                  border: `1.5px solid ${format === f ? 'var(--cyan)' : 'var(--border)'}`,
                  background: format === f ? 'rgba(0,200,240,0.12)' : 'var(--surface2)',
                  color: format === f ? 'var(--cyan)' : 'var(--text)',
                }}>
                {f === 'week' ? 'Неделя (Пн–Вс)' : 'Месяц'}
              </button>
            ))}
          </div>
          <input className="input-field" placeholder="Название программы (необязательно)"
            value={title} onChange={e => setTitle(e.target.value)} style={{ width: '100%' }} />
        </div>

        {/* Дни */}
        {days.map((d, di) => (
          <div key={di} className="card" style={{ padding: 14, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--cyan)', minWidth: 44 }}>День {di + 1}</span>
              <input className="input-field" placeholder="Название дня" value={d.title}
                onChange={e => setDay(di, { title: e.target.value })} style={{ flex: 1 }} />
              {format === 'month' && days.length > 1 && (
                <button onClick={() => removeDay(di)} className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--red)' }} aria-label="Удалить день" title="Удалить день"><X size={18} /></button>
              )}
            </div>

            {d.exercises.map((e, ei) => (
              <div key={ei} style={{ background: 'var(--surface2)', borderRadius: 12, padding: 10, marginBottom: 8 }}>
                <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                  <input className="input-field" placeholder="Название упражнения" value={e.name}
                    onChange={ev => setEx(di, ei, { name: ev.target.value })} style={{ flex: 1 }} />
                  {d.exercises.length > 1 && (
                    <button onClick={() => removeEx(di, ei)} className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--red)', padding: '0 10px' }} aria-label="Удалить упражнение" title="Удалить упражнение"><X size={18} /></button>
                  )}
                </div>
                <textarea className="input-field" placeholder="Описание: подходы, повторы, RPE, вес…"
                  value={e.description} onChange={ev => setEx(di, ei, { description: ev.target.value })}
                  rows={2} style={{ width: '100%', marginBottom: 6, resize: 'vertical' }} />
                <input className="input-field" placeholder="Ссылка на видео (YouTube)" value={e.video_url}
                  onChange={ev => setEx(di, ei, { video_url: ev.target.value })} style={{ width: '100%' }} />
              </div>
            ))}
            <button className="btn btn-ghost btn-sm" onClick={() => addEx(di)} style={{ width: '100%' }}>
              <Plus size={18} /> Упражнение
            </button>
          </div>
        ))}

        {format === 'month' && (
          <button className="btn btn-ghost" onClick={addDay} style={{ width: '100%', marginBottom: 12 }}>
            <Plus size={18} /> Добавить день
          </button>
        )}

        {err && <div className="error-box" style={{ marginBottom: 10 }}>{err}</div>}
        {msg && <div style={{ background: 'rgba(0,200,120,0.12)', color: 'var(--green)', borderRadius: 12, padding: '12px 14px', marginBottom: 10, fontSize: 14, fontWeight: 600 }}>{msg}</div>}

        <button className="btn btn-cyan" style={{ width: '100%', fontWeight: 800 }} disabled={busy} onClick={publish}>
          {!busy && <Megaphone size={20} />}{busy ? 'Публикую…' : 'Опубликовать программу'}
        </button>

        {/* Существующие программы */}
        {programs.length > 0 && (
          <>
            <div className="section-title" style={{ marginTop: 22 }}>Мои программы</div>
            {programs.map(p => (
              <div key={p.id} className="card" style={{ padding: 12, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{p.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                    {p.format === 'week' ? 'Неделя' : 'Месяц'} · {p.days} дн. · {p.is_active ? 'активна' : 'скрыта'}
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => toggle(p.id, !p.is_active)}>
                  {p.is_active ? 'Скрыть' : 'Показать'}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => del(p.id)} style={{ color: 'var(--red)' }}>✕</button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
