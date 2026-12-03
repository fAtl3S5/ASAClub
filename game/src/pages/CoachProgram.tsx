import { useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import Icon from '../components/Icon';
import { Arrow, Chevron, HaiState } from '../components/HaiKit';
import '../asa-hut-theme.css';
import '../hut-ai.css';

type Day = { id: number; day_index: number; title: string; exercises: number; done: boolean };
type Program = { id: number; title: string; format: string; days: Day[] };

export default function CoachProgram() {
  const navigate = useNavigate();
  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [err, setErr] = useState('');

  const load = () => {
    setErr('');
    api.coachProgList().then(d => setPrograms(d.programs)).catch(e => setErr(e.message));
  };
  useEffect(load, []);

  const head = (
    <header className="ah-head">
      <button type="button" className="ah-back" onClick={() => navigate('/asa-ai')} aria-label="К ASA AI" title="К ASA AI"><Arrow dir="left" size={20} /></button>
      <div className="hai-head-copy">
        <span className="ah-kicker">ASA Coach</span>
        <h1 className="ah-title">Программа от тренера</h1>
      </div>
    </header>
  );

  if (err) return <div className="asa-hut hut-ai hai-page">{head}
    <HaiState tone="error" icon={<Icon name="close" size={48} tone="coral" detail="full" />} title="Программа не загрузилась"
      action={<button type="button" className="ah-btn sm line" onClick={load}><Arrow size={16} />Попробовать снова</button>}>{err}</HaiState></div>;
  if (!programs) return <div className="asa-hut hut-ai hai-page">{head}<HaiState tone="loading">Загружаем программы…</HaiState></div>;

  return (
    <div className="asa-hut hut-ai hai-page">
      {head}

      {programs.length === 0 && (
        <HaiState icon={<Icon name="program" size={48} />} title="Программы пока нет">
          Тренер пока не опубликовал программу тренировок. Загляни позже.
        </HaiState>
      )}

      {programs.map(p => {
        const done = p.days.filter(d => d.done).length;
        return (
          <section key={p.id} style={{ marginBottom: 18 }}>
            <div className="hai-h ah-rise" style={{ marginTop: 4 }}>
              <h2><Icon name="program" size={18} /> {p.title}</h2>
              <span className="hai-tag">{p.format === 'week' ? 'неделя' : 'месяц'}</span>
            </div>
            <div className="hai-meter ah-rise" style={{ '--i': 1 } as CSSProperties}>
              <div className="hai-bar"><i style={{ transform: `scaleX(${p.days.length ? done / p.days.length : 0})` }} /></div>
              <span>Выполнено <b>{done} / {p.days.length}</b> дней</span>
            </div>
            <div className="hai-list">
              {p.days.map((d, i) => (
                <button key={d.id} type="button" className="hai-row ah-rise" style={{ '--i': i + 2 } as CSSProperties} onClick={() => navigate(`/program/day/${d.id}`)}>
                  <span className="hai-daybox" data-done={d.done}>{d.done ? <Icon name="tick" size={20} /> : d.day_index}</span>
                  <span className="hai-row-copy">
                    <b style={{ fontSize: 14 }}>{d.title}</b>
                    <small>{d.exercises} упр.{d.done ? ' · выполнено' : ''}</small>
                  </span>
                  <Chevron size={18} className="hai-chev" />
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {/* Апселл: персональный план от экспертов */}
      <div className="ah-tile gold hai-upsell ah-rise" style={{ '--i': 6 } as CSSProperties}>
        <Icon name="crown" size={40} />
        <div>
          <span className="ah-kicker" style={{ color: 'var(--hut-gold)' }}>План от экспертов</span>
          <h2 className="hai-q" style={{ margin: '6px 0 4px', fontSize: 15 }}>Нужен персональный план?</h2>
          <p className="ah-note" style={{ marginBottom: 12, fontSize: 12.5 }}>
            Проконсультируйтесь с тренерами АСА и получите индивидуальную программу — доп. услуга «План от экспертов».
          </p>
          <button type="button" className="ah-btn sm gold" onClick={() => navigate('/shop')}>Специалисты АСА <Arrow size={16} /></button>
        </div>
      </div>
    </div>
  );
}
