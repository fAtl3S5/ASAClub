import { useEffect, useRef, useState } from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import { homeIce, type Venue } from './venue';
import type { State } from './league';
import './ice.css';
export function useVenue(loader?: () => Promise<Venue>) {
  const ref = useRef(loader);
  ref.current = loader;
  const [snapshot, put] = useState<Venue>();
  const [status, update] = useState(loader ? 'reading' : 'local');
  const [rev, reload] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    let active = true;
    update('reading');
    const track = window.setTimeout(() => {
      if (active) update('offline');
    }, 3500);
    ref
      .current()
      .then((v) => {
        if (active) {
          put(v);
          update('online');
        }
      })
      .catch(() => {
        if (active) update('offline');
      })
      .finally(() => clearTimeout(track));
    const refresh = () => {
      if (document.visibilityState === 'visible' || navigator.onLine) reload((r) => r + 1);
    };
    const awake = () => {
      if (!document.hidden) refresh();
    };
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', awake);
    return () => {
      active = false;
      clearTimeout(track);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', awake);
    };
  }, [rev]);
  return { snapshot, status, retry: () => reload((n) => n + 1) };
}
export function IceReport({ v, status, retry }: { v: Venue; status?: string; retry?: () => void }) {
  const values = [
    ['Атака', v.attack],
    ['Защита', v.defense],
    ['Вратарь', v.goalie],
    ['Силы', v.fresh],
  ];
  return (
    <details className="ice-report">
      <summary>
        <Building2 size={18} />
        <span>
          <b>{v.name}</b>
          <small>
            {status === 'reading'
              ? 'Обновляем город…'
              : status === 'offline'
                ? 'Город недоступен'
                : v.connected
                  ? 'Город ASA Game'
                  : 'Инфраструктура карьеры'}{' '}
            · Ур. {v.level} · {v.seats.toLocaleString('ru-RU')} мест
          </small>
        </span>
        <ChevronDown size={16} />
      </summary>
      <div className="ice-meters">
        {values.map(([name, n]) => (
          <div key={name}>
            <strong>+{n}</strong>
            {name}
          </div>
        ))}
      </div>
      <div className="ice-fill">
        <i style={{ width: (v.crowd / v.seats) * 100 + '%' }} />
      </div>
      <p>
        Ожидаем {v.crowd.toLocaleString('ru-RU')} зрителей.{' '}
        {v.connected
          ? 'Влияние построек на атаку, защиту и вратаря учтено автоматически. База даёт запас сил перед матчем.'
          : 'После первого сезона развивай бросковую зону, видеозал и центр вратарей в финансах клуба.'}
      </p>
      {status === 'offline' && (
        <p>
          {v.connected ? 'Используем последний снимок города.' : 'Сыграем с базой карьеры.'}{' '}
          <button type="button" onClick={retry}>
            Обновить
          </button>
        </p>
      )}
    </details>
  );
}
export function LocalReport({ s, info }: { s: State; info: ReturnType<typeof useVenue> }) {
  return <IceReport v={homeIce(s, info.snapshot)} status={info.status} retry={info.retry} />;
}
