import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Armchair, Check, Flag, Paintbrush, Play, Shirt, Snowflake, Tv, X } from 'lucide-react';
import { baseApi } from '../api/hockey';
import type { ArenaFinish } from './ClubCampus';
import './arena-finish.css';

// «Отделка арены»: the look of the arena's bowl, free and changed on the spot. A light panel along the bottom of the
// 3D view (the arena stays visible over it): the seats' colour, what is painted in the ice, what hangs in the rafters,
// the colour of the LED ribbon; «Вбрасывание» starts the face-off and a goal with the whole show inside.
// Every choice is shown at once (onChange) and saved a moment later; a failed save puts the last saved look back.
const errText = (e: unknown) => (e as Error).message || 'Не сохранилось. Попробуйте ещё раз.';

type Opt<K extends keyof ArenaFinish> = { id: ArenaFinish[K]; name: string };
const SEATS: Opt<'seats'>[] = [{ id: 'club', name: 'Клубные' }, { id: 'red', name: 'Красные' }, { id: 'black', name: 'Чёрные' }, { id: 'white', name: 'Белые' }, { id: 'mosaic', name: 'Мозаика' }];
const ICE: Opt<'ice'>[] = [{ id: 'crest', name: 'Герб в центре' }, { id: 'name', name: 'Название клуба' }, { id: 'clean', name: 'Чистый лёд' }];
const BANNERS: Opt<'banners'>[] = [{ id: 'champions', name: 'Чемпионы' }, { id: 'legends', name: 'Номера легенд' }, { id: 'flags', name: 'Флаги' }];
const RIBBON: Opt<'ribbon'>[] = [{ id: 'cyan', name: 'Голубая' }, { id: 'gold', name: 'Золотая' }, { id: 'club', name: 'Клубная' }, { id: 'red', name: 'Красная' }];
const SEAT_HEX: Record<string, string> = { red: '#c61f2e', black: '#1c1e23', white: '#e7e9ee' };
const RIBBON_HEX: Record<string, string> = { cyan: '#38d9ff', gold: '#ffc53d', red: '#ff3a4c' };

export default function ArenaFinishSheet({ value, onChange, onShow, onClose, clubColor, name, level }: {
  value: ArenaFinish; onChange: (f: ArenaFinish) => void; onShow: () => void; onClose: () => void;
  clubColor: string; name: string; level: number;
}) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState('');
  const saved = useRef(value);
  const timer = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); window.clearTimeout(timer.current); };
  }, [onClose]);

  const pick = <K extends keyof ArenaFinish>(key: K, id: ArenaFinish[K]) => {
    if (value[key] === id) return;
    const next = { ...value, [key]: id };
    onChange(next);
    setStatus('saving'); setError('');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      baseApi.arenaFinish(next)
        .then(r => { saved.current = r.arena_finish; setStatus('saved'); })
        .catch(e => { setError(errText(e)); setStatus('error'); onChange(saved.current); });
    }, 450);
  };
  const vars = { '--afs-club': clubColor } as CSSProperties;
  // the banners hang from level 5 and the LED ribbon runs from 8 (round the cube); below that the choice waits for the arena to grow
  const later = (from: number) => (level < from ? <small className="afs-later">с {from} уровня</small> : null);

  return (
    <div ref={panel} className="afs" role="dialog" aria-modal="false" aria-labelledby="afs-title" tabIndex={-1} style={vars}>
      <header className="afs-head">
        <span className="afs-icon" aria-hidden="true"><Paintbrush size={20} /></span>
        <div>
          <span className="afs-kicker">Арена · бесплатно</span>
          <h3 id="afs-title">Отделка арены</h3>
        </div>
        <button type="button" className="afs-close" onClick={onClose} aria-label="Закрыть"><X size={20} aria-hidden="true" /></button>
      </header>

      <div className="afs-body">
        <Group icon={<Armchair size={16} aria-hidden="true" />} title="Кресла">
          {SEATS.map(o => (
            <Choice key={o.id} on={value.seats === o.id} label={o.name} onClick={() => pick('seats', o.id)}>
              <span className={`afs-seats${o.id === 'mosaic' ? ' mosaic' : ''}`} style={{ '--afs-seat': o.id === 'club' ? clubColor : SEAT_HEX[o.id] } as CSSProperties} aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => <i key={i} />)}
              </span>
            </Choice>
          ))}
        </Group>

        <Group icon={<Snowflake size={16} aria-hidden="true" />} title="Лёд">
          {ICE.map(o => (
            <Choice key={o.id} wide on={value.ice === o.id} label={o.name} onClick={() => pick('ice', o.id)}>
              <span className="afs-ice" aria-hidden="true">
                <i className="l b1" /><i className="l r" /><i className="l b2" />
                {o.id === 'crest' && <b className="crest" />}
                {o.id === 'name' && <b className="name">{(name || 'ASA').slice(0, 8)}</b>}
                {o.id === 'clean' && <b className="dot" />}
              </span>
            </Choice>
          ))}
        </Group>

        <Group icon={<Flag size={16} aria-hidden="true" />} title="Баннеры" note={later(5)}>
          {BANNERS.map(o => (
            <Choice key={o.id} wide on={value.banners === o.id} label={o.name} onClick={() => pick('banners', o.id)}>
              <span className={`afs-banners ${o.id}`} aria-hidden="true">
                {[0, 1, 2].map(i => <i key={i}>{o.id === 'legends' ? [17, 9, 99][i] : o.id === 'champions' ? '★' : ''}</i>)}
              </span>
            </Choice>
          ))}
        </Group>

        <Group icon={<Tv size={16} aria-hidden="true" />} title="Лента табло" note={later(8)}>
          {RIBBON.map(o => (
            <Choice key={o.id} on={value.ribbon === o.id} label={o.name} onClick={() => pick('ribbon', o.id)}>
              <span className="afs-ribbon" style={{ '--afs-led': o.id === 'club' ? clubColor : RIBBON_HEX[o.id] } as CSSProperties} aria-hidden="true">
                <i>ВПЕРЁД</i>
              </span>
            </Choice>
          ))}
        </Group>
      </div>

      <footer className="afs-foot">
        <p className={`afs-status ${status}`} role="status" aria-live="polite">
          {status === 'saving' ? 'Сохраняем…' : status === 'saved' ? <><Check size={14} aria-hidden="true" /> Сохранено</> : status === 'error' ? error : 'Меняется сразу, без монет'}
        </p>
        <div className="afs-actions">
          <Link to="/locker" className="afs-link"><Shirt size={17} aria-hidden="true" /> Раздевалка</Link>
          <button type="button" className="afs-go" onClick={onShow} aria-label="Вбрасывание: свет, гол и шоу на арене">
            <Play size={18} aria-hidden="true" /> Вбрасывание
          </button>
        </div>
      </footer>
    </div>
  );
}

function Group({ icon, title, note, children }: { icon: ReactNode; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="afs-group" aria-label={title}>
      <h4>{icon}{title}{note}</h4>
      <div className="afs-row" role="radiogroup" aria-label={title}>{children}</div>
    </section>
  );
}

function Choice({ on, label, onClick, children, wide }: { on: boolean; label: string; onClick: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`afs-choice${on ? ' on' : ''}${wide ? ' wide' : ''}`} onClick={onClick}>
      {children}
      <span className="afs-name">{label}</span>
      {on && <span className="afs-tick" aria-hidden="true"><Check size={12} /></span>}
    </button>
  );
}
