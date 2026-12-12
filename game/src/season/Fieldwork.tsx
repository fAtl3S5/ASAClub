import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  BusFront,
  Check,
  ChevronDown,
  Film,
  MapPinned,
  Minus,
  Plus,
  ScanLine,
  Undo2,
} from 'lucide-react';
import { describe, type State } from './league';
import {
  completed,
  deliveries,
  entries,
  jobAt,
  jobs,
  perform,
  routeTimes,
  solved,
  type Job,
} from './activities';
import { sfx } from '../components/HockeySound';
import './fieldwork.css';

const icons = { route: MapPinned, sync: Film, bus: BusFront, tickets: ScanLine, sound: AudioLines };
const pick = (values: number[], i: number) =>
  values.includes(i) ? values.filter((x) => x !== i) : [...values, i];
type Inputs = { v: number[]; set: (x: number[]) => void };
function Route({ v, set }: Inputs) {
  const times = routeTimes(v);
  const points = [[27, 96], ...v.map((i) => [deliveries[i].x, deliveries[i].y])];
  const clock = (n: number) => '07:' + String(n + 18).padStart(2, '0');
  return (
    <>
      <div className="zb-route">
        <svg viewBox="0 0 288 146" aria-hidden="true">
          <defs>
            <pattern
              id="block-city"
              x="0"
              y="0"
              width="68"
              height="38"
              patternTransform="rotate(-15)"
              patternUnits="userSpaceOnUse"
            >
              <rect x="2" y="2" width="39" height="34" rx="2" fill="#19334a" />
              <rect x="44" y="2" width="22" height="34" rx="2" fill="#183045" />
              <path d="M0 0H68V38" stroke="#36576c" fill="none" strokeWidth="1.6" />
            </pattern>
          </defs>
          <rect width="288" height="146" fill="url(#block-city)" />
          <path d="M-4 21Q76 93 154 41T302 85" stroke="#092038" strokeWidth="23" fill="none" />
          <path d="M96 50l8 32 M184 2l14 35" stroke="#4b6d83" strokeWidth="6" />
          <circle cx="27" cy="96" r="7" fill="#f7bf83" stroke="white" strokeWidth="2" />
          <text x="9" y="119" fill="#ffe2ad" fontSize="11">
            Кафе
          </text>
          <polyline
            key={v.join()}
            points={points.join(' ')}
            fill="none"
            stroke="#27edee"
            strokeWidth="3"
            strokeLinejoin="round"
            className="zb-route-ink"
            pathLength="1"
          />
        </svg>
        {deliveries.map((p, i) => (
          <button
            type="button"
            aria-label={p.name}
            className="zb-pin"
            key={p.name}
            aria-pressed={v.includes(i)}
            onClick={() => set(pick(v, i))}
            style={{ left: p.x / 2.88 + '%', top: (100 * p.y) / 146 + '%' }}
          >
            {v.includes(i) ? 1 + v.indexOf(i) : ['А', 'Б', 'В'][i]}
          </button>
        ))}
      </div>
      <div className="zb-order">
        {deliveries.map((p, i) => {
          const pos = v.indexOf(i);
          return (
            <button key={i} onClick={() => set(pick(v, i))}>
              <span>
                {['А', 'Б', 'В'][i]} · {p.name}
              </span>
              {pos >= 0 && <b className={times[pos] > p.due ? 'late' : ''}>{clock(times[pos])}</b>}
              <small>до {clock(p.due)}</small>
            </button>
          );
        })}
      </div>
      <div className="zb-work-note">
        Старт в 07:18. Нажимай на адреса по порядку. Повторное нажатие убирает остановку.
      </div>
    </>
  );
}
function Tracks({ v, set }: Inputs) {
  const shift = v[0] || 0;
  return (
    <>
      <div className="zb-tracks">
        {[0, 1].map((row) => (
          <div key={row}>
            <div className="zb-track-top">
              {row ? 'Камера Паши' : 'Твоя камера'}
              <b>{row ? (shift > 0 ? '+' : '') + shift + ' с' : '00:44:08'}</b>
            </div>
            <svg viewBox="0 0 280 44" aria-hidden="true">
              <path d="M0 22H280" stroke="#82c1e7" opacity=".3" />
              <g style={{ transform: 'translateX(' + (row ? shift * 16 : 0) + 'px)' }}>
                {Array.from({ length: 87 }, (_, i) => {
                  const x = (i - 8) * 4,
                    y = Math.abs(x - (row ? 188 : 140));
                  const amp =
                    y < 12
                      ? 20 - y * 1.25
                      : 2 + Math.abs(Math.sin((i + row * 7) * 4) * Math.cos(i * 0.16) * 7);
                  return (
                    <path
                      key={i}
                      d={'M' + x + ' ' + (22 - amp) + 'v' + 2 * amp}
                      stroke={y < 12 ? '#f8bd76' : row ? '#87a5dd' : '#33deef'}
                      strokeWidth="2.2"
                    />
                  );
                })}
              </g>
              <path d="M140 0V44" stroke="#fff" strokeWidth="1.25" />
            </svg>
          </div>
        ))}
      </div>
      <div className="zb-shuttle">
        <button aria-label="На секунду раньше" disabled={shift <= -6} onClick={() => set([shift - 1])}>
          <Minus />
        </button>
        <input
          type="range"
          aria-label="Сдвиг второй записи"
          min={-6}
          max={6}
          step={1}
          value={shift}
          onChange={(e) => set([+e.target.value])}
        />
        <button aria-label="На секунду позже" disabled={shift >= 6} onClick={() => set([shift + 1])}>
          <Plus />
        </button>
      </div>
      <div className="zb-work-note">Совмести два оранжевых пика по белой линии. Один шаг равен секунде.</div>
    </>
  );
}
function Seats({ v, set }: Inputs) {
  const names = ['Ты', 'Усатый', 'Врач', 'Костя'];
  const total = 24 - v.length;
  return (
    <>
      <div className="zb-bus">
        <div className="zb-bus-shell">
          <b>М</b>
          {Array.from({ length: 21 }, (_, i) => (
            <i key={i} className={i < total - 1 ? 'taken' : ''} />
          ))}
        </div>
        <div className="zb-capacity">
          <span className={total > 22 ? 'late' : ''}>
            Автобус <b>{total} / 22</b>
          </span>
          <span>
            Такси <b>{v.length} / 2</b>
          </span>
        </div>
      </div>
      <div className="zb-work-note">
        Усадить всех двадцать игроков и врача в автобус. Кого отправишь на такси?
      </div>
      <div className="zb-grid">
        {names.map((name, i) => (
          <button key={i} aria-pressed={v.includes(i)} onClick={() => set(pick(v, i).slice(-2))}>
            {name}
            <small>{v.includes(i) ? 'Такси' : 'Автобус'}</small>
          </button>
        ))}
      </div>
    </>
  );
}
function Tickets({ v, set }: Inputs) {
  return (
    <>
      <div className="zb-grid zb-stubs">
        {entries.map(([section, row, seat, number], i) => (
          <button key={i} aria-pressed={v.includes(i)} onClick={() => set(pick(v, i).slice(-2))}>
            <small>Карта •• {number}</small>
            <span>
              {section} / {row} / {seat}
            </span>
            <i />
          </button>
        ))}
      </div>
      <div className="zb-work-note">
        Слева направо идут сектор, ряд и место. Отметь два корешка с одинаковым адресом.
      </div>
    </>
  );
}
function Mixer({ v, set }: Inputs) {
  const tracks = ['Холодильник', 'Разговор', 'Заливка'];
  return (
    <>
      <div className="zb-mixer">
        {tracks.map((name, i) => (
          <button
            key={i}
            aria-pressed={!!v[i]}
            onClick={() => set(tracks.map((_, j) => +(j === i ? !v[j] : !!v[j])))}
          >
            {name}
            <i>
              {Array.from({ length: 10 }, (_, n) => (
                <b
                  key={n}
                  style={{
                    height: 7 + 15 * Math.abs(Math.sin(i + n * 0.87)) + 'px',
                    animationDelay: -n * 0.2 + 's',
                  }}
                />
              ))}
            </i>
            <small>{v[i] ? 'Убран' : 'Слышно'}</small>
          </button>
        ))}
      </div>
      <div className="zb-work-note">
        {v[1]
          ? 'Из динамика больше не слышно голоса.'
          : v[0] && v[2]
            ? '«Семёныч, отойди от кассы. Никому не пробивай. Слышишь меня?»'
            : v[0] || v[2]
              ? '«Сем… отойди… кассы… слышишь меня?»'
              : '«…кас…» Гул и скрежет заглушают слова. Убери два посторонних звука.'}
      </div>
    </>
  );
}
const inputs = { route: Route, sync: Tracks, bus: Seats, tickets: Tickets, sound: Mixer };
const verbs = {
  route: 'Передать Паше',
  sync: 'Склеить по звуку',
  bus: 'Проверить места',
  tickets: 'Сопоставить',
  sound: 'Сохранить отрывок',
};
const wrong = {
  route: 'Проверь, где нарушен срок доставки. Начни с адреса, на который осталось меньше всего времени.',
  sync: 'Калитка хлопает дважды. Подвинь нижнюю дорожку.',
  bus: 'Пересчитай пассажиров вместе с водителем. Игроки и врач едут в одном автобусе.',
  tickets: 'Разные места. У одного сектора могут быть одинаковые номера в разных рядах.',
  sound: 'Оставь только голос и попробуй ещё раз.',
};
export function Fieldwork({
  s,
  commit,
  audio,
}: {
  s: State;
  commit: (fn: (v: State) => void) => void;
  audio: boolean;
}) {
  const id = jobAt(s);
  if (!id) return null;
  return <Action key={id} id={id} s={s} commit={commit} audio={audio} />;
}
function Action({
  id,
  s,
  commit,
  audio,
}: {
  id: Job;
  s: State;
  commit: (fn: (v: State) => void) => void;
  audio: boolean;
}) {
  const [open, toggle] = useState(false),
    [values, update] = useState<number[]>([]),
    [err, error] = useState(false);
  const block = useRef<HTMLElement>(null);
  const done = completed(s, id),
    data = jobs[id],
    Icon = done ? Check : icons[id],
    Game = inputs[id];
  const set = (v: number[]) => {
    error(false);
    update(v);
  };
  useEffect(() => {
    if (!open) return;
    const el = block.current;
    if (el && el.getBoundingClientRect().bottom > window.innerHeight - 12)
      el.scrollIntoView({ block: 'nearest', behavior: el.closest('.zb-still') ? 'instant' : 'smooth' });
  }, [open, done, err]);
  return (
    <aside className={'zb-work' + (done ? ' complete' : '')} ref={block}>
      <button className="zb-work-open" onClick={() => toggle(!open)} aria-expanded={open}>
        <Icon />
        <span>
          {data.title}
          {done && s.hints && <small>{describe(data.effect)}</small>}
        </span>
        <ChevronDown />
      </button>
      {open && (
        <div className="zb-work-body">
          {done ? (
            <div className="zb-work-success" role="status">
              {data.result}
            </div>
          ) : (
            <>
              <div className="zb-work-caption">{data.caption}</div>
              <Game v={values} set={set} />
              {err && (
                <div className="zb-work-error" role="status">
                  {wrong[id]}
                </div>
              )}
              <div className="zb-check">
                <button aria-label="Сбросить попытку" onClick={() => set([])}>
                  <Undo2 />
                </button>
                <button
                  onClick={() => {
                    if (!solved(id, values)) {
                      error(true);
                      if (audio) sfx.ui('error');
                      return;
                    }
                    if (audio) sfx.ui('reward');
                    commit((v) => perform(v, id, values));
                  }}
                >
                  {verbs[id]}
                  <Check />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
