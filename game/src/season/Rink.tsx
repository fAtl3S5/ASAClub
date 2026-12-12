import { useState } from 'react';
import { Clock3, Goal, Pause, Play as Run, RotateCcw, TimerReset } from 'lucide-react';
import {
  type Play,
  type State,
  type Strategy,
  clubs,
  counter,
  respond,
  tactics,
  timeout,
  settle,
} from './league';

function Ice({
  p,
  duration,
  pulled = false,
  shots,
}: {
  p?: Play;
  duration: number;
  pulled?: boolean;
  shots?: Play[];
}) {
  const dir = p?.home ? 1 : -1,
    t = p?.tick || 0,
    mid = 300 + dir * (p?.shot ? 132 : 45);
  function coords(team: number, i: number) {
    if (p?.shot && team === dir && p.to === i && p.x != null && p.y != null)
      return [300 + p.x * 2.7, 145 + p.y * 2.45];
    const sign = team === 1 ? 1 : -1;
    if (i === 5) return [300 + sign * -245, 145 + Math.sin(t * 0.71) * 13];
    const front = i < 3;
    return [
      mid + sign * (front ? 32 : -90) + 21 * Math.sin(t * 0.44 + i * 1.34 + team),
      145 + (front ? (i - 1) * 72 : i === 3 ? -56 : 56) + Math.cos(t * 0.62 + team * 2 + i) * 28,
    ];
  }
  const from = coords(dir, p?.from ?? 0),
    to = coords(dir, p?.to ?? 1);
  const tx = p?.shot ? 300 + dir * (p.goal ? 264 : 245) : to[0] + dir * 13,
    ty = p?.shot ? 145 + Math.sin(t * 0.71) * 13 : to[1] + 7;
  return (
    <svg
      className="zb-ice"
      viewBox="0 0 600 290"
      role="img"
      aria-label="Схема атаки. Твоя команда играет слева направо"
    >
      <defs>
        <linearGradient id="ice-light" x2="0" y2="1">
          <stop stopColor="#a7c9e3" />
          <stop offset=".4" stopColor="#f1fbff" />
          <stop offset="1" stopColor="#c0d9eb" />
        </linearGradient>
        <pattern
          id="ice-scratch"
          width="45"
          height="25"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(34)"
        >
          <path d="M0 10h38 M25 16h7" stroke="#ffffff" opacity=".42" />
        </pattern>
      </defs>
      <rect
        x="3"
        y="3"
        rx="73"
        width="594"
        height="284"
        fill="url(#ice-light)"
        stroke="#7292ab"
        strokeWidth="5"
      />
      <rect x="6" y="6" rx="70" width="588" height="278" fill="url(#ice-scratch)" />
      <path d="M300 6V284" stroke="#d94355" strokeWidth="5" strokeDasharray="14 3" opacity=".55" />
      <circle cx="300" cy="145" r="45" fill="none" stroke="#2568bc" strokeWidth="3" opacity=".6" />
      <text
        x="300"
        y="159"
        fontSize="36"
        textAnchor="middle"
        fontFamily="Oswald"
        fontWeight="700"
        fill="#0d3681"
        opacity=".3"
      >
        ASA
      </text>
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(600 0) scale(-1 1)' : ''}>
          <path d="M193 6V284" stroke="#2967b0" strokeWidth="6" opacity=".7" />
          <path d="M44 15V275" stroke="#d5616f" strokeWidth="2" />
          <path d="M45 115a30 30 0 1 1 0 60Z" fill="#83c6ee" stroke="#c35a60" strokeWidth="2" />
          <path d="M44 124H29v42h15" fill="#eefcff" stroke="#d73147" strokeWidth="4" />
          {[77, 213].map((y) => (
            <g key={y} fill="none" stroke="#c74b53" opacity=".65">
              <circle cx="116" cy={y} r="41" strokeWidth="2" />
              <circle cx="116" cy={y} r="5" fill="#c74b53" />
              <circle cx="211" cy={y} r="4" fill="#c74b53" />
            </g>
          ))}
        </g>
      ))}
      {shots
        ? shots.map((e) => (
            <circle
              key={e.tick}
              cx={300 + (e.x ?? 0) * 2.7}
              cy={145 + (e.y ?? 0) * 2.45}
              r={e.goal ? 11 : 6}
              fill={e.home ? '#00578e' : '#ae1232'}
              stroke={e.goal ? '#ffcb34' : '#fff'}
              strokeWidth={e.goal ? 4 : 1.5}
            >
              <title>
                {e.tick}′ · {e.note}
              </title>
            </circle>
          ))
        : [1, -1].map((team) =>
            Array.from({ length: 6 }, (_, i) => {
              if (i === 4 && p?.advantage && p.advantage === -team) return null;
              const [x, y] = coords(team, i);
              return (
                <g
                  key={team + '-' + i}
                  style={{
                    transform: 'translate(' + x + 'px,' + y + 'px)',
                    transition: 'transform ' + duration * 0.58 + 'ms ease',
                  }}
                >
                  {!(i === 5 && team === 1 && pulled) && (
                    <>
                      <path
                        d={'M0 4l' + team * 14 + ' 10h' + team * 9}
                        stroke="#133149"
                        strokeWidth="3"
                        fill="none"
                      />
                      <circle cy="3" r="12" fill="#102b43" opacity=".16" />
                      <circle
                        r="11"
                        stroke="white"
                        strokeWidth="2"
                        fill={team === 1 ? '#00649e' : '#cc274c'}
                      />
                      <circle r="5" fill={team === 1 ? '#2ffaff' : '#ffb299'} />
                    </>
                  )}
                </g>
              );
            }),
          )}
      {p && (
        <g key={t}>
          <path
            d={'M' + from + ' L' + to + ' L' + tx + ',' + ty}
            stroke={p.goal ? '#df6717' : '#21324e'}
            strokeWidth="2"
            strokeDasharray="4 5"
            opacity=".6"
            fill="none"
          />
          <circle r="5.2" fill="#01002a" stroke="white" strokeWidth="1.4">
            <animateMotion
              dur={duration * 0.76 + 'ms'}
              path={'M' + from + ' L' + to + ' L' + tx + ',' + ty}
              fill="freeze"
            />
          </circle>
        </g>
      )}
    </svg>
  );
}
export function Report({ s }: { s: State }) {
  const [period, setPeriod] = useState(0);
  const m = s.match!;
  const events = m.events.filter((e) => !period || Math.ceil(e.tick / 20) === period);
  const shots = events.filter((e) => e.shot);
  const stats = (list: Play[]) =>
    list.filter((e) => e.home).length + ' : ' + list.filter((e) => !e.home).length;
  const lines = [1, 2, 3, 4].map((i) => events.filter((e) => e.unit === i));
  const close = shots.filter((e) => Math.abs(e.x || 0) > 75 && Math.abs(e.y || 0) < 23);
  return (
    <details className="zb-box">
      <summary>Карта бросков и разбор звеньев</summary>
      <div className="zb-group">
        {['Матч', 'I', 'II', 'III', 'ОТ'].slice(0, m.tick > 60 ? 5 : 4).map((x, i) => (
          <button key={x} aria-pressed={i === period} onClick={() => setPeriod(i)}>
            {x}
          </button>
        ))}
      </div>
      {shots.every((e) => e.x !== undefined) && (
        <>
          <Ice shots={shots.slice().sort((a, b) => Number(a.goal) - Number(b.goal))} duration={0} />
          <small>Синие — твои броски, красные — соперника. Золотая обводка отмечает голы.</small>
          <div className="zb-ledger">
            Из-под ворот<b>{stats(close)}</b>
          </div>
        </>
      )}
      <div className="zb-ledger">
        Броски в створ<b>{stats(shots)}</b>
      </div>
      <div className="zb-ledger">
        Голы<b>{stats(shots.filter((e) => e.goal))}</b>
      </div>
      {s.career && (
        <div className="zb-ledger">
          Голы в большинстве<b>{stats(shots.filter((e) => e.goal && e.advantage === (e.home ? 1 : -1)))}</b>
        </div>
      )}
      {lines.map(
        (line, i) =>
          line.length > 0 && (
            <div key={i} className="zb-ledger">
              <span>
                Звено {i + 1}
                <small>
                  Смены · {line.length} / Броски · {stats(line.filter((e) => e.shot))}
                </small>
              </span>
              <b>{stats(line.filter((e) => e.goal))}</b>
            </div>
          ),
      )}
      <p>
        {m.energy < 25
          ? 'К сирене силы почти закончились. В следующем матче попробуй сменить прессинг на откат и дать звеньям отдохнуть в перерыве.'
          : m.against > m.shots
            ? 'Соперник чаще бросал в створ. Посмотри, в каком периоде просели по броскам, и перед следующей встречей загляни в видеозал.'
            : 'Сравни звенья по броскам и голам. Для усиления пятёрки можно поменять местами игроков одной позиции.'}
      </p>
      <small>
        Силы к финальной сирене · {Math.round(m.energy)}%
        {m.penalties && s.career ? ' / Штрафные минуты · ' + m.penalties.join(' : ') : ''}
      </small>
    </details>
  );
}
export function Replay({ goals }: { goals: Play[] }) {
  const [clip, setClip] = useState<Play>();
  const [count, setCount] = useState(0);
  return (
    <div className="zb-box">
      <strong>Голы и повторы</strong>
      {clip && <Ice key={count} p={clip} duration={2800} />}
      {goals.map((g) => (
        <button
          key={g.tick}
          className="zb-row"
          onClick={() => {
            setClip(g);
            setCount(count + 1);
          }}
        >
          <RotateCcw size={16} />
          <span>
            {g.tick}′ · {g.name}
            {g.helper && <small>Передача · {g.helper}</small>}
          </span>
          <small>{g.home ? 'Наш гол' : 'Соперник'}</small>
        </button>
      ))}
    </div>
  );
}
export function Schemes({ active, onChange }: { active: Strategy; onChange: (k: Strategy) => void }) {
  return (
    <div className="zb-group">
      {(Object.keys(tactics) as Strategy[]).map((k) => (
        <button key={k} aria-pressed={active === k} onClick={() => onChange(k)}>
          {tactics[k]}
        </button>
      ))}
    </div>
  );
}
export function Live({
  s,
  commit,
  paused,
  pause,
  speed,
  accelerate,
}: {
  s: State;
  commit: (fn: (v: State) => void) => void;
  paused: boolean;
  pause: () => void;
  speed: number;
  accelerate: () => void;
}) {
  const m = s.match!,
    p = m.events[m.events.length - 1],
    phase = m.gate;
  const prompt =
    phase === 'rush'
      ? ['Перехват в средней зоне', 'Пойти вдвоём', 'Всем звеном в атаку', 'Смениться']
      : phase === 'last'
        ? ['Три минуты до сирены', 'Держать схему', 'Снять вратаря', 'Удвоить первую тройку']
        : [
            'Перерыв · соперник выбирает ' + tactics[m.rival].toLowerCase(),
            'Дать пятёркам отдых',
            'Укоротить скамейку',
            'Ответить схемой «' + tactics[counter[m.rival]] + '»',
          ];
  return (
    <div className="zb-live">
      <div className="zb-score">
        <span>
          {s.club}
          <small>{m.shots} броск.</small>
        </span>
        <b>
          {m.us} : {m.them}
        </b>
        <span>
          {(s.career?.names || clubs)[m.face]}
          <small>{m.against} броск.</small>
        </span>
      </div>
      <div className="zb-strip">
        <span>
          {m.tick === 66
            ? 'Буллиты'
            : (m.tick >= 60 && m.gate !== 'over') || m.tick > 60
              ? 'ОТ'
              : 'Период ' + Math.min(3, Math.floor(Math.max(0, m.tick - 1) / 20) + 1)}{' '}
          · {m.tick}′
        </span>
        <span>{m.pulled ? 'Пустые ворота' : 'Силы ' + Math.round(m.energy) + '%'}</span>
        <span>Их схема · {tactics[m.rival]}</span>
      </div>
      {!!m.penalty && (
        <div className="zb-penalty">
          {m.penalty > 0 ? 'Большинство 5 × 4' : 'Меньшинство 4 × 5'} · {Math.abs(m.penalty)} мин
        </div>
      )}
      <Ice p={p} duration={3000 / speed} pulled={m.pulled} />
      <div className={'zb-call ' + (p?.goal ? 'is-goal' : '')} key={m.tick}>
        {p?.note || 'Вбрасывание · твои слева'}
      </div>
      {phase === 'over' ? (
        <button className="zb-main" onClick={() => commit(settle)}>
          К итогам матча <Goal />
        </button>
      ) : phase ? (
        <div className="zb-box">
          <strong>{prompt[0]}</strong>
          {prompt.slice(1).map((x, i) => (
            <button className="zb-row" key={i} onClick={() => commit((v) => respond(v, i))}>
              {x}
              <small>
                {s.hints
                  ? phase === 'break'
                    ? ['+14 сил', 'Усилить натиск', 'Смена тактики'][i]
                    : phase === 'rush'
                      ? ['Низкий риск', '−9 сил', '+7 сил'][i]
                      : ['Без риска', 'Пустые ворота', '−8 сил'][i]
                  : ''}
              </small>
            </button>
          ))}
        </div>
      ) : (
        <div className="zb-controls">
          <Schemes
            active={m.tactic}
            onChange={(k) =>
              commit((v) => {
                v.match!.tactic = k;
              })
            }
          />
          <div className="zb-group">
            <button onClick={pause}>
              {paused ? <Run size={16} /> : <Pause size={16} />}
              {paused ? 'Играть' : 'Пауза'}
            </button>
            <button onClick={accelerate}>
              <Clock3 size={16} />
              {speed}×
            </button>
            <button disabled={m.timeout} onClick={() => commit((v) => timeout(v.match!))}>
              <TimerReset size={16} />
              Тайм-аут
            </button>
          </div>
          {m.tick >= 55 && m.tick < 60 && (
            <button
              className="zb-row"
              onClick={() =>
                commit((v) => {
                  v.match!.pulled = !v.match!.pulled;
                })
              }
            >
              {m.pulled ? 'Вернуть вратаря' : 'Снять вратаря'}
            </button>
          )}
        </div>
      )}
      {s.career && !phase && (
        <details className="zb-box">
          <summary>Скамейка · звено {m.line || 1}</summary>
          <p>Чем короче скамейка, тем больше смен у лидеров и выше расход сил.</p>
          <div className="zb-group">
            {(['short', 'rotate', 'deep'] as const).map((x, i) => (
              <button
                key={x}
                aria-pressed={m.mode === x}
                onClick={() =>
                  commit((v) => {
                    v.match!.mode = x;
                    v.match!.wave = 0;
                  })
                }
              >
                {['Лидеры', 'Две пятёрки', 'Все звенья'][i]}
              </button>
            ))}
          </div>
          <p>Под воротами меньше бросков, но выше шанс добивания. От синей можно чаще бросать.</p>
          <div className="zb-group">
            {(['quick', 'screen', 'point'] as const).map((x, i) => (
              <button
                key={x}
                aria-pressed={m.plan === x}
                onClick={() =>
                  commit((v) => {
                    v.match!.plan = x;
                  })
                }
              >
                {['С ходу', 'На пятак', 'От синей'][i]}
              </button>
            ))}
          </div>
        </details>
      )}
      <details className="zb-box">
        <summary>Хроника встречи · {m.events.length}</summary>
        {m.events
          .slice()
          .reverse()
          .map((g) => (
            <p key={g.tick}>
              {g.tick}′ · {g.note}
            </p>
          ))}
      </details>
    </div>
  );
}
