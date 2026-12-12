import { useState } from 'react';
import { ArrowRight, RotateCw } from 'lucide-react';
import { drawRush, freeLane, respond, routes, type Lane, type State } from './league';
import './rink-play.css';

export function Rush({ s, commit }: { s: State; commit: (fn: (v: State) => void) => void }) {
  const m = s.match!;
  const [target, set] = useState<Lane | null>(null);
  const open = freeLane(m),
    coach = s.flags.includes('firedCoach') && !s.career ? 'Никита' : s.career?.coach ? 'Штаб' : 'Усатый';
  const names = s.crew.slice(0, 3).map((p) => p.name.split(' ').pop());
  const lanes: Lane[] = [0, 1, 2];
  const path = (n: Lane) =>
    'M 67 110 Q 137 ' + (110 + (n - 1) * 74) + ' ' + (n === 1 ? 311 : 269) + ' ' + (110 + (n - 1) * 73);
  return (
    <section className="zb-rush">
      <div className="zb-rush-label">
        <b>3 на 2</b>
        <span>{m.tick}′ · Перехват</span>
        <span>Пауза</span>
      </div>
      <div className="zb-slate">
        <svg aria-hidden="true" viewBox="0 0 410 220">
          <defs>
            <pattern id="rushGrid" width="13" height="13" patternUnits="userSpaceOnUse">
              <path d="M13 0H0V13" stroke="#81d9fa" fill="none" strokeOpacity=".105" />
            </pattern>
          </defs>
          <rect width="410" height="220" fill="url(#rushGrid)" />
          <g fill="none" stroke="#6389a0" strokeWidth="1.2" opacity=".85">
            <path d="M0 6H345Q404 6 404 65V155Q404 214 345 214H0M378 16V204M378 93a17 17 0 0 0 0 34M378 99h9v22h-9" />
            <path d="M115 6V214" strokeWidth="3.5" stroke="#2198cc" />
            <path d="M0 79A32 32 0 0 1 0 141" />
            {[52, 168].map((y) => (
              <circle key={y} cx="295" cy={y} r="35" />
            ))}
          </g>
          {lanes.map((i) => (
            <path
              key={i}
              className={target === i ? 'pass-on' : ''}
              d={path(i)}
              stroke={target === i ? '#62f9ff' : '#5f9cae'}
              strokeDasharray="5 5"
              strokeWidth={target === i ? 3 : 1.25}
              fill="none"
            />
          ))}
          <circle cx="52" cy="110" r="13" fill="#0283ae" stroke="#5ae8fc" strokeWidth="2" />
          <path d="M48 104l6 6-6 6" stroke="white" strokeWidth="2" fill="none" />
          <circle cx="68" cy="112" r="5" fill="#041322" stroke="white" strokeWidth="1.6" />
          {lanes
            .filter((n) => n !== open)
            .map((n) => (
              <g key={n} transform={'translate(187 ' + (110 + (n - 1) * 60) + ')'}>
                <circle r="15" fill="#861c42" stroke="#ff7594" strokeWidth="2" />
                <path d="M-5 -5L5 5M5 -5L-5 5" stroke="#fff" strokeWidth="2.5" />
              </g>
            ))}
          <path d="M365 98v24M371 102v16" stroke="#f86480" strokeWidth="5" strokeLinecap="round" />
        </svg>
        {lanes.map((i) => (
          <button
            type="button"
            className="zb-target"
            key={i}
            aria-label={routes[i]}
            aria-pressed={target === i}
            style={{ left: i === 1 ? '76%' : '65.6%', top: 50 + (i - 1) * 33.18 + '%' }}
            onClick={() => set(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="zb-rush-copy">
        <strong>{coach}</strong>{' '}
        {m.tick === 12
          ? '«Видишь двух красных? Решай, куда отдаём».'
          : '«Они сместились. Смотри, какая клюшка перекрывает пас». '}
      </div>
      <div className="zb-targets">
        {lanes.map((i) => (
          <button key={i} type="button" aria-pressed={target === i} onClick={() => set(i)}>
            <b>0{i + 1}</b>
            {names[i]}
          </button>
        ))}
      </div>
      <div role="status" className="zb-pass-advice">
        {target === null
          ? 'Выбери адресата на схеме или по фамилии.'
          : routes[target] +
            (s.hints
              ? ' · ' +
                (open === target ? 'Линия открыта, можно бросить с ходу' : 'Защитник может перехватить')
              : '')}
      </div>
      <button
        type="button"
        className="zb-main"
        disabled={target === null}
        onClick={() => target !== null && commit((v) => drawRush(v, target))}
      >
        Отдать пас <ArrowRight />
      </button>
      <button type="button" className="zb-row" onClick={() => commit((v) => respond(v, 2))}>
        <RotateCw size={17} /> Сменить звено {s.hints && <small>+7 сил</small>}
      </button>
    </section>
  );
}
