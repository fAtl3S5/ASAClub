import { Fieldwork } from './Fieldwork';
import { still } from './footage';
import { follow, when } from './cuts';
import {
  Backpack,
  NotebookPen,
  ReceiptText,
  Map as PaperMap,
  Usb,
  Disc3,
  Timer,
  BriefcaseBusiness,
} from 'lucide-react';
import { assignment, duties, episodes, episode, gear, packed, serial, assessment } from './serial';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Check,
  ScanEye,
  X,
  PhoneIncoming,
  AudioLines,
  RotateCw,
  MailOpen,
  Smartphone,
} from 'lucide-react';
import { sfx } from '../components/HockeySound';
import { advance, choose, current, people } from './story';
import { mark, describe, has, dates, type State } from './league';
import { direction, cue, keyFrames } from './direction';
import { atmosphere } from './atmosphere';
import { answerNight, continueNight, moment } from './after';

type Commit = (fn: (v: State) => void) => void;
export const discoveries = (s: State) => keyFrames.filter((n) => has(s, 'detail' + n)).length;
function color(id: number) {
  return [
    0, 2, 4, 5, 9, 11, 12, 16, 24, 25, 31, 34, 36, 39, 40, 43, 44, 54, 55, 57, 60, 61, 67, 70, 72, 73, 74, 75,
    76, 80, 82, 84, 85, 87, 90, 91, 92, 93,
  ].includes(id)
    ? 'warm'
    : 'cold';
}

function NightProp({ id, s, audio }: { id: number; s: State; audio: boolean }) {
  const [turned, turn] = useState(false);
  const fired = has(s, 'firedCoach');
  if (id === 30) {
    const last = s.history[15];
    return (
      <aside aria-hidden="true" className="zb-siren">
        <span>Матч окончен</span>
        <strong>
          {last.us} <em>:</em> {last.them}
        </strong>
        <time>00:00</time>
      </aside>
    );
  }
  if (id !== 34 && id !== 36 && id !== 39) return null;
  const [verb, Icon] =
    id === 34
      ? (['Перевернуть снимок', RotateCw] as const)
      : id === 36
        ? (['Открыть конверт', MailOpen] as const)
        : (['Проверить телефон', Smartphone] as const);
  return (
    <>
      <button
        className="zb-look"
        aria-expanded={turned}
        onClick={() => {
          if (audio) sfx.location(id === 39 ? 'turn' : 'paper');
          turn(!turned);
        }}
      >
        {turned ? <X /> : <Icon />}
        {turned ? 'Убрать' : verb}
      </button>
      {turned && (
        <div role="status" className="zb-prop">
          {id === 34 ? (
            <div className="zb-photo-back">
              <i>Август • первый сбор</i>
              <b>Д &nbsp; / &nbsp; ряд 18 &nbsp; / &nbsp; место 17</b>
              <i>Пашка, принеси ещё один стул.</i>
            </div>
          ) : id === 36 ? (
            <div className="zb-stub">
              <small>{fired ? 'Ледовый дворец' : 'Пригородный билет'}</small>
              <b>{fired ? 'Зал № 2 · 07:00' : 'Платформа «Речная»'}</b>
              <span>{fired ? 'Детская группа • Оплачено' : '05:00 • Два взрослых'}</span>
              <i aria-hidden="true" />
            </div>
          ) : (
            <div className="zb-missed">
              <small>Сегодня · Мама</small>
              <b>00:43 &nbsp; Пропущенный вызов</b>
              <b>01:05 &nbsp; Пропущенный вызов</b>
              <span>Опять всё самое интересное вырезали. Ты там? Я ещё не сплю.</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

const itemIcons = [NotebookPen, ReceiptText, PaperMap, Usb, Disc3, Timer];
function ItemIcon({ id }: { id: number }) {
  const Icon = itemIcons[id];
  return <Icon size={22} aria-hidden="true" />;
}
export function FileCard({ s }: { s: State }) {
  const list = packed(s);
  if (!list.length) return null;
  const interviewed = s.origin!.length >= 38;
  return (
    <details className="zb-box zb-file">
      <summary>{interviewed ? 'Личное дело · ' + s.hero : 'Сумка · ' + list.length + ' из 2'}</summary>
      {list.map((i) => (
        <div key={i} className="zb-evidence">
          <ItemIcon id={i} />
          <div>
            <b>{gear[i][0]}</b>
            <small>{gear[i][2]}</small>
          </div>
        </div>
      ))}
      {interviewed && (
        <>
          <div className="zb-label">Заметки Михаила</div>
          <p>{assessment(s)}</p>
          <div className="zb-evidence">
            <BriefcaseBusiness />
            <b>{duties[assignment(s)]}</b>
          </div>
        </>
      )}
    </details>
  );
}
// Decode the incoming strip first. Keep the last frame on screen until the new
// one is painted, including on a slow mobile connection.
function Camera({ id }: { id: number }) {
  const [plates, setPlates] = useState<number[]>([]);
  const plate = plates[plates.length - 1] ?? null;
  const [failure, setFailure] = useState<number | null>(null);
  const [attempt, retry] = useState(0);
  const pending = plate !== id;
  const cache = useRef(new Map<string, HTMLImageElement>());
  useEffect(() => {
    const url = still(id).url;
    let cancelled = false;
    const files = cache.current;
    const img = files.get(url) ?? new Image();
    if (!files.has(url)) {
      img.src = url;
      if (files.size >= 3) files.delete(files.keys().next().value!);
      files.set(url, img);
    }
    const ready = () => {
      if (!cancelled) {
        setPlates((old) => (old[old.length - 1] === id ? old : [...old.slice(-1), id]));
        setFailure(null);
      }
    };
    const error = () => {
      if (cancelled) return;
      if (img.naturalWidth) ready();
      else {
        files.delete(url);
        setFailure(id);
      }
    };
    if (img.complete && img.naturalWidth) ready();
    else if (img.decode) void img.decode().then(ready, error);
    else {
      img.onload = ready;
      img.onerror = error;
    }
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  return (
    <>
      {plates.map((index) => {
        const data = still(index);
        return (
          <div key={index} className="zb-print" data-print={index} aria-hidden="true">
            <div className="zb-film-stock" style={{ '--ratio': data.ratio } as CSSProperties}>
              <img
                alt=""
                draggable={false}
                src={data.url}
                style={{ transform: 'translateY(' + data.offset + '%)' }}
              />
            </div>
          </div>
        );
      })}
      {failure === id ? (
        <button
          className="zb-photo-retry"
          onClick={() => {
            setFailure(null);
            retry((n) => n + 1);
          }}
        >
          Загрузить кадр ещё раз
        </button>
      ) : (
        pending && <i aria-hidden="true" className="zb-loading-strip" />
      )}
    </>
  );
}

export function Picture({
  id,
  motion,
  audio,
  stop,
  s,
  commit,
}: {
  id: number;
  motion: boolean;
  audio: boolean;
  stop: boolean;
  s: State | null;
  commit: Commit;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [inspect, show] = useState(false);
  const info = s && (s.phase === 'scene' || s.phase === 'intro') ? direction(s) : null;
  const ep = s?.phase === 'intro' && s.origin ? episode(s.beat) : -1;
  useEffect(() => {
    show(false);
  }, [id]);
  // While the reply is being read, fetch just the next strip, never the full season.
  useEffect(() => {
    if (!s?.receipt || stop) return;
    let next: number | undefined;
    if ((s.phase === 'intro' && s.beat < (s.origin ? 47 : 2)) || (s.phase === 'scene' && !s.beat)) {
      next = direction({ ...s, beat: s.beat + 1 })[0];
    } else if (s.phase === 'after' && s.after && s.after.index < 12) {
      next = moment({ ...s, after: { ...s.after, index: s.after.index + 1 } }).frame;
    }
    if (next !== undefined && still(next).url !== still(id).url && !still(next).url.startsWith('data:')) {
      const img = new Image();
      img.src = still(next).url;
    }
  }, [id, s, stop]);
  const inspectable = info && !s?.receipt && !s?.deadline;
  const isCall = (id === 0 || id === 42 || id === 22 || id === 71) && !s?.receipt;
  useEffect(() => {
    if (!ref.current || !motion || stop) return;
    return atmosphere(ref.current, id);
  }, [motion, id, stop]);
  useEffect(() => {
    if (!audio || stop || id === 53) return;
    sfx.location(
      id === 0
        ? 'shop'
        : id === 31
          ? 'walk'
          : id === 32
            ? 'tin'
            : id === 42 || id === 71
              ? 'ring'
              : id === 25 || id === 40
                ? 'paper'
                : cue(id),
    );
  }, [id, audio, stop]);
  return (
    <div className={'zb-pic zb-frame ' + (id === 53 ? 'zb-cover ' : '') + color(id)} data-frame={id}>
      <Camera id={id} />
      <div className="zb-air" aria-hidden="true">
        {motion && <canvas ref={ref} />}
      </div>
      {ep >= 0 && s?.beat === episodes[ep].start && !s?.receipt && !inspect && (
        <aside key={id} aria-hidden="true" className="zb-serial-title">
          <span>
            Серия 0{ep + 1}　/　{episodes[ep].date}
          </span>
          <b>{episodes[ep].title}</b>
        </aside>
      )}
      {s?.phase === 'after' && !s.receipt && <NightProp key={id} id={id} s={s} audio={audio} />}
      {isCall && !inspect && (
        <aside aria-hidden="true" className="zb-ring">
          {id === 22 ? <AudioLines /> : <PhoneIncoming />}
          <span>
            {id === 22 ? 'Саня · 0:14' : id === 0 || id === 71 ? 'Михаил Черкасов' : 'Служба доставки'}
          </span>
          <b>
            {Array.from({ length: 11 }, (_, i) => (
              <i key={i} style={{ animationDelay: -i * 0.18 + 's' }} />
            ))}
          </b>
        </aside>
      )}
      {inspectable && (
        <button
          type="button"
          className="zb-look"
          aria-label={inspect ? 'Скрыть деталь' : 'Осмотреться'}
          aria-expanded={inspect}
          onClick={() => {
            if (!inspect && keyFrames.includes(id) && s && !has(s, 'detail' + id))
              commit((v) => mark(v, 'detail' + id));
            show(!inspect);
          }}
        >
          {inspect ? <X /> : <ScanEye />}
          {!inspect && (id === 0 || id === 54) && <span>Осмотреться</span>}
        </button>
      )}
      {inspect && inspectable && (
        <aside role="status" className="zb-detail" onClick={() => show(false)}>
          {info[4]}
          {keyFrames.includes(id) && <small>В блокноте · {discoveries(s!)} из 6</small>}
        </aside>
      )}
    </div>
  );
}

export function Chapter({
  s,
  commit,
  clock,
  audio,
}: {
  s: State;
  commit: Commit;
  clock: number;
  audio: boolean;
}) {
  const night = s.phase === 'after' ? moment(s) : null;
  const scene = night ? null : current(s);
  const setup = night ? null : direction(s);
  const ep = s.phase === 'intro' && s.origin ? episodes[episode(s.beat)] : undefined;
  const packing = ep && (s.beat === 22 || s.beat === 23);
  const speaker =
    night?.speaker ||
    (s.phase === 'scene' && s.week === 9 && s.beat === 0 ? 'Агент Лунёва' : null) ||
    (ep && serial(s).speaker) ||
    (scene && scene.art !== 'ice' && scene.art !== 'locker' && scene.art !== 'cup'
      ? people[scene.art]
      : undefined);
  const options = night
    ? night.choices.map(([title]) => ({ title, hint: '' }))
    : scene!.options.map((o) => ({ title: o.title, hint: s.hints ? describe(o.delta) : '' }));
  const day = when(s);
  const order = night ? s.after!.index : s.beat - (ep?.start ?? 0);
  const tx = night?.line || scene!.text;
  const answer = !!s.receipt;
  const reveal = () =>
    commit((v) => {
      if (night) continueNight(v);
      else advance(v, Date.now());
    });
  const pick = (i: number) => {
    if (audio) sfx.location('turn');
    commit((v) => {
      if (night) answerNight(v, i);
      else choose(v, i, Date.now());
    });
  };
  return (
    <article className={'zb-chapter ' + (night ? 'zb-night ' : '') + (answer ? 'zb-answered' : '')}>
      <div className="zb-slugs">
        <time>{night?.time || setup![1]}</time>
        <span>{night?.where || setup![2]}</span>
        {day && <b>{day}</b>}
      </div>
      <h1>{night?.title || scene!.title}</h1>
      {ep && s.beat >= 22 && s.beat <= 38 && (
        <div className="zb-bag">
          <Backpack size={17} aria-label="Сумка" />
          {[0, 1].map((k) => {
            const item = packed(s)[k];
            return item === undefined ? (
              <small key={k}>Свободно</small>
            ) : (
              <b className={s.beat === 32 + k ? 'active' : ''} key={k}>
                <ItemIcon id={item} />
                {gear[item][0]}
              </b>
            );
          })}
        </div>
      )}
      <p className="zb-room">{night?.room || setup![3]}</p>
      <section className={'zb-line ' + (speaker ? 'spoken' : '')}>
        {speaker && <small>{speaker}</small>}
        <p>{tx}</p>
      </section>
      {answer ? (
        <div className="zb-reaction" role="status" aria-live="polite">
          <small>
            <Check size={16} />{' '}
            {night
              ? night.choices[s.after!.answers[order]][0]
              : s.log[0]?.slice(s.log[0].indexOf(' · ') + 3).split(' — ')[0]}
          </small>
          <p>{s.receipt}</p>
          <button className="zb-main" onClick={reveal}>
            {follow(s)}
            <ArrowRight />
          </button>
        </div>
      ) : (
        <>
          <Fieldwork s={s} commit={commit} audio={audio} />
          {!!s.deadline && scene && (
            <div className="zb-time">
              <progress
                max={scene.seconds}
                value={Math.max(0, Math.min(scene.seconds, (s.deadline - clock) / 1000))}
              />
              <b>{Math.max(0, Math.ceil((s.deadline - clock) / 1000))} с</b>
            </div>
          )}
          <div className={'zb-takes' + (packing ? ' zb-gear' : '')}>
            {options.map((o, i) => (
              <button
                key={i}
                className="zb-choice"
                style={{ '--n': i } as CSSProperties}
                onClick={() => pick(i)}
              >
                <i>{packing ? <ItemIcon id={i + (s.beat === 23 ? 3 : 0)} /> : <>0{i + 1}</>}</i>
                <span>
                  {o.title}
                  {packing && <small>{gear[i + (s.beat === 23 ? 3 : 0)][2].split('. ')[0]}</small>}
                  {!!o.hint && <small>{o.hint}</small>}
                  {!!s.deadline && !i && <small>Если время закончится</small>}
                </span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        </>
      )}
    </article>
  );
}

export function Notebook({ s }: { s: State }) {
  const clues = keyFrames.filter((id) => has(s, 'detail' + id));
  return (
    <details className="zb-box">
      <summary>Блокнот · {clues.length} из 6</summary>
      {!clues.length && (
        <p>
          Нажми на значок глаза в кадре. Шесть находок откроют ещё один вариант разговора с Лерой после
          последней игры.
        </p>
      )}
      {clues.length > 0 && (
        <p>
          {clues.length === 6
            ? 'Блокнот заполнен. После сезона покажи его Лере на лестнице для прессы.'
            : 'Собери все шесть находок к разговору с Лерой после сезона.'}
        </p>
      )}
      {clues.map((id) => {
        for (let i = 0; i < 35; i++) {
          const intro = i < 3,
            beat = intro ? i : (i - 3) % 2,
            week = intro ? 0 : Math.floor((i - 3) / 2);
          const f = direction({ ...s, origin: undefined, phase: intro ? 'intro' : 'scene', beat, week });
          if (f[0] === id)
            return (
              <p key={id}>
                <small>
                  {intro ? 'Август' : dates[week]} · {f[2]}
                </small>
                {f[4]}
              </p>
            );
        }
        return null;
      })}
    </details>
  );
}
