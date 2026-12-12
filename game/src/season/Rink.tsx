import { IceStage } from './IceStage';
import type { Venue } from './venue';
import { instruction } from './brief';
import { Rush } from './Rush';
import { blade, glide, layout, puckEnd, slot, translate } from './iceMotion';
import { useState, useRef, useEffect, useLayoutEffect, type CSSProperties } from 'react';
import {
  Gem,
  MountainSnow,
  Hammer,
  Feather,
  Flame,
  Droplet,
  Wind,
  Clock3,
  Goal,
  Pause,
  Play as Run,
  RotateCcw,
  TimerReset,
} from 'lucide-react';
import {
  type Play,
  type State,
  type Strategy,
  clubs,
  counter,
  respond,
  benchPlan,
  coachShift,
  extraSlots,
  extraAttacker,
  nominate,
  tactics,
  timeout,
  settle,
} from './league';

// Original match graphics, independent of the ASA Game collection.
export function Crest({ name, own = false }: { name: string; own?: boolean }) {
  const n = clubs.indexOf(name);
  const Icon = [Wind, Gem, Droplet, MountainSnow, Flame, Feather, Hammer, Wind][n];
  return (
    <i className={'zb-crest' + (own ? ' zb-home' : '')} aria-hidden="true">
      {!own && Icon ? (
        <Icon />
      ) : (
        <strong>
          {name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => Array.from(w)[0])
            .join('')
            .toUpperCase()}
        </strong>
      )}
    </i>
  );
}

function Pressure({ events }: { events: Play[] }) {
  const recent = events.slice(-10);
  const home = recent.filter((p) => p.home).length;
  return (
    <div className="zb-pressure">
      <div>
        <span>Наши · {home}</span>Последние атаки<span>{recent.length - home} · Их</span>
      </div>
      <div className="zb-pulses" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => {
          const play = recent[i];
          return (
            <span key={play?.tick || -i} className={!play ? '' : play.home ? 'zb-for' : 'zb-against'}>
              {play && <i style={{ height: play.goal ? '100%' : play.shot ? '69%' : '32%' }} />}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// Overhead view. The runner sits under a fixed boot, inside the hips' footprint.
// The compact silhouette stays readable when a player is only 13 CSS pixels tall.
function Skater({ side, index, shooter }: { side: number; index: number; shooter: boolean }) {
  const home = side === 1,
    goalie = index === 5;
  const shirt = home ? '#006393' : '#db2240',
    trim = home ? '#44efff' : '#fff4d8',
    ink = '#0b1b31';
  return (
    <g transform={side < 0 ? 'rotate(180)' : undefined} className={goalie ? 'zb-goalie' : 'zb-player'}>
      <ellipse cx="-1" cy={side * 1.6} rx="12.2" ry={goalie ? 16 : 11.5} fill="#071b32" opacity=".19" />
      {shooter && <circle r="16.5" stroke={shirt} strokeWidth="1.8" fill="none" opacity=".7" />}
      <rect x="-10" y="-7.6" width="12" height="15.2" rx="5" fill={ink} />
      {[-1, 1].map((leg) => (
        <g key={leg} transform={'scale(1 ' + leg + ')'}>
          {goalie ? (
            <g>
              <rect
                x="-3.5"
                y="1"
                width="9"
                height="16"
                rx="2.4"
                fill="#ecf7ff"
                stroke={ink}
                strokeWidth="1.7"
              />
              <path d="M-2 7h6m-6 3h6m-6 3h6" stroke="#8aa7bb" strokeWidth="1.1" />
            </g>
          ) : (
            <g className="zb-skate">
              <path d="M-4 4 L-8 7" stroke={ink} strokeWidth="5.6" strokeLinecap="round" />
              <rect
                x="-11.7"
                y="5.7"
                width="8.2"
                height="4.3"
                rx="2.1"
                fill="#0b1628"
                stroke="#031025"
                strokeWidth=".7"
              />
              <path d="M-10.2 9h5.3" stroke="#b1d0dd" strokeWidth=".85" strokeLinecap="round" />
              <path d="M-6.7 5.6v2" stroke={trim} strokeWidth="1.5" />
            </g>
          )}
        </g>
      ))}
      <path
        d="M-6.8 -7.3Q3 -13 7 -8L7 8Q3 13 -6.8 7.3Q-9 0 -6.8 -7.3Z"
        fill={shirt}
        stroke={ink}
        strokeWidth="1.3"
      />
      <path d="M-5.3 -7Q-7 0 -5.3 7" stroke={trim} strokeWidth="2" fill="none" />
      <path d="M-2 -6L-2 6" stroke="#fff" opacity=".25" strokeWidth="2.3" />
      <g className={shooter ? 'zb-wrist' : ''}>
        <path
          d={goalie ? 'M9 -11L13 14h6' : 'M5 -10L17 12l8 -1'}
          fill="none"
          stroke="#132336"
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {[-1, 1].map((arm) => (
          <g key={arm} transform={'scale(1 ' + arm + ')'}>
            <path
              d={'M0 8Q4 11 ' + (arm === 1 ? 10 : 6) + ' 8'}
              stroke={shirt}
              strokeWidth="6.3"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M4 7l1.5 4.7" stroke={trim} strokeWidth="2.3" />
            <circle
              cx={arm === 1 ? 11 : 6}
              cy="8"
              r={goalie ? 5 : 3.3}
              fill={goalie ? '#f4fcff' : ink}
              stroke="#1b3045"
              strokeWidth="1"
            />
          </g>
        ))}
      </g>
      <ellipse
        cx="4.5"
        cy="0"
        rx="7.4"
        ry="6.8"
        fill={home ? '#072b4c' : '#fff9f0'}
        stroke="#10253c"
        strokeWidth="1.5"
      />
      <path d="M8 -4.7Q12.7 0 8 4.7" fill="none" stroke={home ? '#67edff' : '#b32340'} strokeWidth="2.2" />
      <path d="M1 -3L5 -3.5" stroke={home ? '#6cadd0' : '#edafa5'} strokeLinecap="round" strokeWidth="1.8" />
    </g>
  );
}
function Ice({
  p,
  duration,
  pulled,
  previous,
  shots,
}: {
  p?: Play;
  duration: number;
  pulled?: boolean;
  previous?: Play;
  shots?: Play[];
}) {
  const dir = !p || p.home ? 1 : -1,
    t = p?.tick || 0;
  const spots = layout(p),
    prior = layout(previous),
    start = puckEnd(previous);
  const [tx, ty] = puckEnd(p),
    origin = blade(spots, dir, p ? slot(p, 'from') : 0),
    target = blade(spots, dir, p ? slot(p, 'to') : 1);
  const empty = pulled ?? p?.empty ?? (p && !p.home && p.note.includes('пустые ворота'));
  const segments = [
    { path: 'M' + origin + ' L' + target, start: 0.29, duration: 0.36 },
    { path: 'M' + target + ' L' + tx + ',' + ty, start: 0.65, duration: 0.22 },
  ];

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
        : [1, -1].map((team, side) =>
            Array.from({ length: team === 1 && empty ? 7 : 6 }, (_, i) => {
              if ((i === 4 && p?.advantage === -team) || (i === 5 && team === 1 && empty)) return null;
              const dest = spots[side][i] ?? ([340, 145] as [number, number]);
              const startAt = prior[side][i] ?? ([264, 18] as [number, number]);
              return (
                <g
                  key={team + '-' + i + '-' + t}
                  className="zb-glide"
                  data-side={team}
                  style={glide(startAt, dest, (i % 2 ? 1 : -1) * team, duration) as CSSProperties}
                >
                  <Skater side={team} index={i} shooter={!!p && team === dir && i === slot(p, 'to')} />
                </g>
              );
            }),
          )}
      {!p && !shots && <circle cx="300" cy="145" r="5.6" stroke="white" fill="#030820" />}
      {p && (
        <g key={t}>
          {segments.map((segment) => (
            <path
              key={segment.start}
              className="zb-puckline"
              style={{
                animationDuration: duration * segment.duration + 'ms',
                animationDelay: duration * segment.start + 'ms',
              }}
              d={segment.path}
              pathLength="1"
              stroke={p.goal ? '#ed750a' : '#093862'}
              strokeWidth={p.shot ? 4 : 2}
              strokeLinecap="round"
              fill="none"
              opacity=".57"
            />
          ))}
          {p.goal && (
            <g transform={'translate(' + tx + ' ' + ty + ')'}>
              <circle
                className="zb-goal-light"
                r="26"
                fill="#ff3727"
                style={{ animationDelay: duration * 0.86 + 'ms' }}
              />
              <circle
                className="zb-goal-light"
                r="35"
                fill="none"
                stroke="#ed451f"
                strokeWidth="3"
                style={{ animationDelay: duration * 0.86 + 'ms' }}
              />
            </g>
          )}
          <circle
            className="zb-flying"
            r="6.4"
            fill="#050824"
            stroke="white"
            strokeWidth="1.8"
            style={
              {
                '--last-puck': translate(start),
                '--pickup': translate(origin),
                '--receive': translate(target),
                '--finish': translate([tx, ty]),
                animationDuration: duration + 'ms',
              } as CSSProperties
            }
          />
          <circle
            className="zb-resting"
            cx={tx}
            cy={ty}
            r="5.6"
            fill="#050824"
            stroke="white"
            strokeWidth="1.6"
          />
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
// Keep every layer on the same clock. A replay is a view of the stored
// play and never re-runs the match or changes a player's stats.
type TapeProps = { s: State; away: string; venue?: Venue };
function Review({
  clip,
  previous,
  s,
  away,
  venue,
  us,
  them,
}: TapeProps & { clip: Play; previous?: Play; us: number; them: number }) {
  const sync = useRef<{ position: number; seek?: () => void }>({ position: 0 });
  const surface = useRef<HTMLDivElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const tape = useRef<Animation[]>([]);
  const [rate, setRate] = useState(1);
  const [rolling, setRolling] = useState(true);
  const [motion, canMove] = useState(true);
  const [moment, stage] = useState(0);
  const duration = 3200;
  const seek = (ms: number) => {
    sync.current.position = ms / duration;
    sync.current.seek?.();
    for (const a of tape.current) a.currentTime = ms;
    if (scrub.current) scrub.current.value = String(ms);
    stage(ms < duration * 0.29 ? 0 : ms < duration * 0.65 ? 1 : ms < duration * 0.87 ? 2 : 3);
  };
  useLayoutEffect(() => {
    const elem = surface.current!;
    if (
      !elem.getAnimations ||
      elem.closest('.zb-still') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      canMove(false);
      setRolling(false);
      stage(3);
      return;
    }
    tape.current = elem.getAnimations({ subtree: true });
    if (!tape.current.length) {
      canMove(false);
      setRolling(false);
      stage(3);
      return;
    }
    for (const a of tape.current) a.pause();
    seek(0);
    return () => {
      tape.current = [];
    };
  }, []);
  useEffect(() => {
    if (!rolling || !motion) return;
    let last = performance.now(),
      id = 0,
      ms = Number(scrub.current?.value) || 0;
    const update = (now: number) => {
      if (!document.hidden && !surface.current?.closest('[inert]')) {
        ms = Math.min(duration, ms + Math.max(0, now - last) * rate);
        seek(ms);
      }
      last = now;
      if (ms < duration) id = requestAnimationFrame(update);
      else setRolling(false);
    };
    id = requestAnimationFrame(update);
    return () => cancelAnimationFrame(id);
  }, [rate, rolling, motion]);
  return (
    <div className="zb-review">
      <div className="zb-reel-info">
        <b>
          {clip.tick}′ · {clip.name}
        </b>
        <span>{['Вход в зону', 'Передача', 'Бросок', 'Гол'][moment]}</span>
      </div>
      <IceStage
        s={s}
        away={away}
        venue={venue}
        us={us}
        them={them}
        p={clip}
        pulled={!!clip.empty}
        speed={rate}
        paused={!rolling}
        replay={sync}
      >
        <div ref={surface}>
          <Ice p={clip} previous={previous} duration={duration} />
        </div>
      </IceStage>
      {motion && (
        <>
          <input
            aria-label="Момент повтора"
            type="range"
            min="0"
            max={duration}
            step="1"
            defaultValue="0"
            ref={scrub}
            onInput={(e) => {
              setRolling(false);
              seek(e.currentTarget.valueAsNumber);
            }}
          />
          <div className="zb-group">
            <button
              onClick={() => {
                if (Number(scrub.current?.value) >= duration) seek(0);
                setRolling(!rolling);
              }}
            >
              {rolling ? <Pause size={15} /> : <Run size={15} />}
              {rolling ? 'Пауза' : Number(scrub.current?.value) >= duration ? 'Заново' : 'Пуск'}
            </button>
            {[0.25, 0.5, 1].map((r) => (
              <button key={r} aria-pressed={rate === r} onClick={() => setRate(r)}>
                {String(r).replace('.', ',')}×
              </button>
            ))}
          </div>
        </>
      )}
      <small>
        {clip.helper ? 'Передача · ' + clip.helper + ' · ' : ''}
        {clip.empty
          ? 'Без вратаря' + (clip.extraName ? ' · На льду ' + clip.extraName : '')
          : clip.opened
            ? 'Выход три в два'
            : clip.tick === 66
              ? 'Решающий буллит'
              : clip.tick > 60
                ? 'Овертайм'
                : 'Период ' + Math.ceil(clip.tick / 20)}
      </small>
    </div>
  );
}
export function Replay({ goals, events, ...props }: TapeProps & { goals: Play[]; events?: Play[] }) {
  const [clip, setClip] = useState<Play>();
  const [count, setCount] = useState(0);
  const until = clip ? goals.filter((x) => x.tick <= clip.tick) : [];
  const us = until.filter((x) => x.home).length;
  const player = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (count && player.current) {
      const r = player.current.getBoundingClientRect();
      if (r.top < 80 || r.bottom > innerHeight)
        player.current.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }, [count]);
  return (
    <div className="zb-box zb-cinema">
      <strong>Голы и повторы</strong>
      <div ref={player}>
        {clip && (
          <Review
            key={count}
            {...props}
            us={us}
            them={until.length - us}
            clip={clip}
            previous={events?.[clip.tick - 2]}
          />
        )}
      </div>
      {goals.map((g, i) => {
        const us = goals.slice(0, i + 1).filter((x) => x.home).length;
        return (
          <button
            key={g.tick}
            className="zb-row"
            aria-pressed={clip === g}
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
            <small>
              {g.home ? 'Наш гол' : 'Соперник'} · {us}–{i + 1 - us}
            </small>
          </button>
        );
      })}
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
  blocked,
  friendly = false,
}: {
  s: State;
  commit: (fn: (v: State) => void) => void;
  paused: boolean;
  pause: () => void;
  speed: number;
  accelerate: () => void;
  blocked: boolean;
  friendly?: boolean;
}) {
  const m = s.match!,
    p = m.events[m.events.length - 1],
    phase = m.gate;
  const [auto, enable] = useState(() => {
    try {
      return friendly || localStorage.getItem('asa.ice.auto') === '1';
    } catch {
      return false;
    }
  });
  // Keep the broadcast score behind the play until the shot reaches the net.
  const [announced, announce] = useState(-1);
  const pending = p?.goal && announced !== m.tick && !phase;
  useEffect(() => {
    if (!pending || blocked) return;
    if (paused) {
      announce(m.tick);
      return;
    }
    const timer = setTimeout(() => announce(m.tick), 2483 / speed);
    return () => clearTimeout(timer);
  }, [pending, m.tick, speed, blocked, paused]);
  const us = m.us - Number(!!pending && p.home),
    them = m.them - Number(!!pending && !p.home);
  const thinking = auto && !!phase && phase !== 'over';
  useEffect(() => {
    if (!thinking || blocked || paused) return;
    const timer = setInterval(
      () => {
        if (document.hidden) return;
        commit((v) => {
          if (v.match?.tick === m.tick && v.match?.gate === phase) coachShift(v);
        });
      },
      Math.max(1050, 3000 / speed),
    );
    return () => clearInterval(timer);
  }, [thinking, phase, blocked, paused, m.tick, speed, commit]);
  const away = (s.career?.names || clubs)[m.face];
  const line = [
    [0, 1, 2],
    [6, 7, 8],
    [12, 13, 14],
    [17, 18, 19],
  ][(m.line || 1) - 1];
  const prompt =
    phase === 'last'
      ? ['Три минуты до сирены', 'Держать схему', 'Снять вратаря', 'Удвоить первую тройку']
      : [
          'Перерыв · соперник выбирает ' + tactics[m.rival].toLowerCase(),
          'Дать пятёркам отдых',
          'Укоротить скамейку',
          'Ответить схемой «' + tactics[counter[m.rival]] + '»',
        ];
  return (
    <div
      className={'zb-live' + (paused || phase ? ' zb-whistle' : '') + (paused && !phase ? ' zb-frozen' : '')}
    >
      <div className="zb-score">
        <span>
          <Crest name={s.club} own />
          {s.club}
          <small>{m.shots} броск.</small>
        </span>
        <b key={us + '-' + them}>
          {us} : {them}
        </b>
        <span>
          <Crest name={away} />
          {away}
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
          {m.penalty > 0
            ? m.pulled
              ? 'Большинство 6 × 4'
              : 'Большинство 5 × 4'
            : m.pulled
              ? 'Без вратаря 5 × 5'
              : 'Меньшинство 4 × 5'}{' '}
          · {Math.abs(m.penalty)} мин
        </div>
      )}
      {phase !== 'over' && (
        <div className="ice-coach">
          <button
            aria-pressed={auto}
            onClick={() => {
              const next = !auto;
              enable(next);
              if (next && paused) pause();
              try {
                if (!friendly) localStorage.setItem('asa.ice.auto', next ? '1' : '0');
              } catch {}
            }}
          >
            Автотренер <i />
          </button>
          <span aria-live="polite">
            {thinking ? benchPlan(m).caption : auto ? 'Штаб ведёт матч' : 'Ты ведёшь матч'}
          </span>
        </div>
      )}
      {phase === 'rush' && !auto ? (
        <Rush key={m.tick} s={s} commit={commit} />
      ) : (
        <>
          <div className="zb-rink">
            <IceStage
              s={s}
              away={away}
              us={m.us}
              them={m.them}
              p={p}
              paused={paused || blocked}
              speed={speed}
              pulled={m.pulled || !!(p?.empty && p.goal)}
            >
              <Ice
                p={p}
                previous={m.events[m.events.length - 2]}
                duration={3000 / speed}
                pulled={m.pulled || !!(p?.empty && p.goal)}
              />
            </IceStage>
            {p?.goal && (
              <div
                key={m.tick}
                aria-hidden="true"
                className={'zb-goal-banner' + (p.home ? '' : ' road')}
                style={{
                  animationDelay: 2580 / speed + 'ms',
                  animationDuration: Math.min(980, 1800 / speed) + 'ms',
                }}
              >
                {p.home ? 'ГОЛ!' : 'ПРОПУСТИЛИ'}
              </div>
            )}
            {!p && (
              <div className="zb-faceoff" aria-hidden="true">
                <div>
                  <b>ASA</b>
                  {Array.from({ length: 24 }, (_, i) => (
                    <i
                      key={i}
                      style={{ transform: 'rotateZ(' + i * 15 + 'deg) translateY(-53px) rotateX(90deg)' }}
                    />
                  ))}
                  <b>ASA</b>
                </div>
              </div>
            )}
          </div>
          {m.pulled && (
            <div className="zb-extra" role="status">
              На пятачке · {extraAttacker(s).name}
            </div>
          )}
          <div className="zb-shift">
            <b>{m.line || 1}-е звено</b>
            <span>{line.map((i) => s.crew[i].name.split(' ').pop()).join(' · ')}</span>
            <em>
              <i style={{ width: m.energy + '%', backgroundColor: m.energy < 25 ? '#ff7a79' : undefined }} />
            </em>
          </div>
          <div className={'zb-call ' + (!pending && p?.goal ? 'is-goal' : '')} key={m.tick}>
            {pending ? 'Выход на бросок…' : p?.note || 'Вбрасывание · твои слева'}
          </div>
          {!phase && <Pressure events={m.events} />}
          {phase === 'over' ? (
            <button
              className="zb-main"
              onClick={() =>
                commit(
                  friendly
                    ? (v) => {
                        if (v.match?.gate === 'over') v.phase = 'result';
                      }
                    : settle,
                )
              }
            >
              К итогам матча <Goal />
            </button>
          ) : phase && !thinking ? (
            <div className="zb-box">
              <strong>{prompt[0]}</strong>
              {phase === 'last' && (
                <label className="zb-sixth">
                  <b>Кто выйдет вместо вратаря?</b>
                  <select
                    value={s.crew.indexOf(extraAttacker(s))}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      commit((v) => nominate(v, idx));
                    }}
                  >
                    {extraSlots.map((i) => (
                      <option key={i} value={i}>
                        {s.crew[i].name} · Сила {s.crew[i].power}
                      </option>
                    ))}
                  </select>
                  <small>
                    Если снимешь вратаря, этот нападающий выйдет с первой пятёркой. При голе вратарь вернётся.
                  </small>
                </label>
              )}
              {phase === 'break' && (
                <p>
                  {m.energy < 35
                    ? 'Пятёрки тяжело возвращаются в оборону. Игроки просят передышку.'
                    : m.us > m.them
                      ? 'Они пойдут выше. При потере шайбы страхуем защитников.'
                      : m.us < m.them
                        ? 'Они садятся глубже. Освободим синюю под бросок.'
                        : 'Они прочитали нашу схему. Пора поменять рисунок игры.'}
                </p>
              )}
              {prompt.slice(1).map((x, i) => (
                <button className="zb-row" key={i} onClick={() => commit((v) => respond(v, i))}>
                  {x}
                  <small>
                    {s.hints
                      ? phase === 'break'
                        ? ['+14 сил', 'Усилить натиск', 'Смена тактики'][i]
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
              {m.tick >= 57 && m.tick < 60 && (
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
        </>
      )}
      {!phase && (
        <details className="zb-box">
          <summary>Скамейка · звено {m.line || 1}</summary>
          {!friendly && !s.career && s.origin && <p>Установка · {instruction(s).task}</p>}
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
