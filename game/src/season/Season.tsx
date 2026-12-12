import { instruction } from './brief';
import { nextStop, whistle, breakfast } from './cuts';
import { episode, episodes } from './serial';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Headphones,
  Info,
  LoaderCircle,
  TriangleAlert,
  VolumeX,
  X,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { sfx } from '../components/HockeySound';
import {
  blank,
  clubs,
  dates,
  fixture,
  has,
  mark,
  money,
  place,
  rank,
  roster,
  roundName,
  shift,
  won,
  type Skater,
  type State,
} from './league';
import { startSummer, finale, coaches, division, year } from './career';
import { Museum } from './Clubhouse';
import { choose } from './story';
import { Chapter, Picture, Notebook, FileCard } from './Film';
import { direction } from './direction';
import { beginNight, moment } from './after';
import { validState } from './schema.mjs';
import { nextWeek, read, save } from './office';
import { Live, Replay, Report } from './Rink';
import Phone from './Phone';
import Desk, { Academy, Dossier, Table, TrophyRoom } from './Desk';
import './season.css';
import './film.css';

export type Host = {
  venue?: () => Promise<import('./venue').Venue>;
  uid: string;
  initial?: State | null;
  enqueue?: (s: State) => void;
  syncStatus?: 'ready' | 'saved' | 'local' | 'conflict' | 'saving';

  name?: string;
  city?: string;
  onExit?: () => void;
  toGames?: () => void;
  clubLink?: () => void;
  register?: (onReady: (n: string, c: string) => void) => ReactNode;
  squad?: () => Promise<Skater[]>;
};
function Roster({ get, start }: { get?: Host['squad']; start: (r: Skater[]) => void }) {
  const [cards, set] = useState<Skater[] | null>(get ? null : []);
  const [fail, error] = useState(false),
    [tries, retry] = useState(0);
  useEffect(() => {
    let on = true;
    if (get)
      get()
        .then((c) => {
          if (on) set(c);
        })
        .catch(() => {
          if (on) error(true);
        });
    return () => {
      on = false;
    };
  }, [get, tries]);
  return (
    <>
      <h1>Первая заявка</h1>
      {fail ? (
        <>
          <p role="alert">Не удалось получить состав ASA Game. Существующая коллекция в безопасности.</p>
          <button
            className="zb-main"
            onClick={() => {
              error(false);
              retry(tries + 1);
            }}
          >
            Повторить
          </button>
        </>
      ) : cards === null ? (
        <p role="status">
          <LoaderCircle className="zb-spin" /> Загружаем состав…
        </p>
      ) : (
        <p>
          {cards.length
            ? 'Можно играть только за воспитанников или добавить в сюжет копии игроков из твоей коллекции.'
            : 'Для первого сезона наберём команду из воспитанников местной школы.'}{' '}
          Состав и деньги истории остаются в сюжете. Карточки ASA Game не изменятся.
        </p>
      )}
      {!!cards?.length && (
        <button className="zb-main" onClick={() => start([])}>
          Только воспитанники <ArrowRight />
        </button>
      )}
      {(fail || cards) && (
        <button className={cards?.length ? 'zb-row' : 'zb-main'} onClick={() => start(cards || [])}>
          {cards?.length ? 'Добавить игроков из коллекции' : 'Вызвать воспитанников'} <ArrowRight />
        </button>
      )}
    </>
  );
}
export default function Season({
  initial,
  venue,
  enqueue,
  syncStatus,
  uid,
  name,
  city,
  onExit,
  toGames,
  register,
  squad,
  clubLink,
}: Host) {
  const [state, setState] = useState<State | null>(() => (initial === undefined ? read(uid) : initial));
  const latest = useRef(state);
  const [backup, offer] = useState<State | null>(null);
  const [backupError, failBackup] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const exportSave = () => {
    const a = document.createElement('a');
    a.download = 'ASA-Season-' + (state?.career?.year || 1) + '-' + Date.now() + '.json';
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
  };
  const loadSave = async (f?: File) => {
    if (!f) return;
    offer(null);
    failBackup('');
    try {
      if (f.size > 384 * 1024) throw Error();
      const v = JSON.parse(await f.text());
      if (!validState(v)) throw Error();
      offer(v);
    } catch {
      failBackup('Этот файл не подходит. Выбери сохранение «За бортом» в формате JSON.');
    }
  };

  const [storage, status] = useState<'ok' | 'stale' | 'blocked'>('ok');
  const [hero, setHero] = useState(state?.hero || ''),
    [team, setTeam] = useState('Северный лёд');
  const [hints, setHints] = useState(true),
    [timers, setTimers] = useState(true),
    [difficulty, level] = useState(0);
  const [motion, setMotion] = useState(() => {
    try {
      return (
        localStorage.getItem('asa.motion') !== 'off' &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    } catch {
      return true;
    }
  });
  const [sound, mute] = useState(() => {
      try {
        return localStorage.getItem('asa.season.audio') !== 'off';
      } catch {
        return true;
      }
    }),
    [paused, pause] = useState(state?.phase === 'live');
  const [speed, accelerate] = useState(() => {
      try {
        const n = Number(localStorage.getItem('asa.season.tempo'));
        return [1, 2, 4, 8].includes(n) ? n : 1;
      } catch {
        return 1;
      }
    }),
    [panel, open] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem('asa.season.tempo', String(speed));
      localStorage.setItem('asa.season.audio', sound ? 'on' : 'off');
    } catch {
      /* Respect privacy mode. */
    }
  }, [sound, speed]);
  const [clock, setClock] = useState(Date.now),
    [restart, again] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const s = restart ? null : state;
  const update = useCallback(
    (v: State) => {
      const result = save(uid, v);
      status(result);
      if (result === 'stale') return;
      enqueue?.(v);
      latest.current = v;
      setState(v);
    },
    [uid, enqueue],
  );
  const commit = useCallback(
    (fn: (v: State) => void) => {
      if (!latest.current) return;
      const next = JSON.parse(JSON.stringify(latest.current)) as State;
      fn(next);
      update(next);
    },
    [update],
  );
  const begin = () => {
    const run = blank(
      hero.trim() || 'Алексей',
      hints,
      crypto.getRandomValues(new Uint32Array(1))[0],
      difficulty,
      timers,
    );
    run.stamp = latest.current?.stamp || 0;
    update(run);
    again(false);
    pause(false);
  };
  const registerTeam = (n: string, c: string) =>
    commit((v) => {
      if (v.origin && register && !name) mark(v, 'debutClub');
      v.club = n;
      v.city = c;
      v.phase = 'team';
    });
  const firstSeason = !!(s && toGames && has(s, 'debutClub') && !s.career && s.phase !== 'end');
  const leave = () => {
    if (firstSeason) {
      toGames?.();
      return;
    }
    if (s && s.phase !== 'end')
      commit((v) => {
        v.resume = false;
      });
    onExit?.();
  };
  useEffect(() => {
    const layer = root.current?.querySelector<HTMLElement>('.zb-wrap');
    const shell = document.getElementById('root');
    const prior = shell?.inert;
    if (layer) layer.inert = panel || storage === 'stale';
    if (shell) shell.inert = true;
    return () => {
      if (shell) shell.inert = !!prior;
    };
  }, [panel, storage]);
  useEffect(() => {
    const v = latest.current;
    if (v && !v.resume && v.phase !== 'end')
      commit((next) => {
        next.resume = true;
      });
  }, [commit]);
  const phase = s?.phase,
    gate = s?.match?.gate,
    deadline = s?.deadline;
  useEffect(() => {
    if (!deadline || storage === 'stale') return;
    const refresh = () => {
      const now = Date.now();
      setClock(now);
      if (latest.current?.deadline === deadline && deadline <= now) commit((v) => choose(v, 0, now));
    };
    refresh();
    const t = setInterval(refresh, 250);
    return () => clearInterval(t);
  }, [deadline, commit, storage]);
  useEffect(() => {
    if (phase !== 'live' || gate || paused || panel || storage === 'stale') return;
    const t = setInterval(() => {
      if (document.hidden || latest.current?.match?.gate) return;
      commit(shift);
      const m = latest.current?.match,
        p = m?.events[m.events.length - 1];
      if (sound && p && !p.goal) sfx.arena(m?.gate ? 'whistle' : p.shot ? 'save' : p.hit ? 'hit' : 'puck');
    }, 3000 / speed);
    return () => clearInterval(t);
  }, [phase, gate, paused, panel, commit, speed, sound, storage]);
  const goalTick = s?.match?.events[s.match.events.length - 1]?.goal ? s.match.tick : 0;
  useEffect(() => {
    if (!sound || phase !== 'live' || !goalTick || paused || panel) return;
    const timer = setTimeout(() => {
      if (!document.hidden) sfx.arena('horn');
    }, 2483 / speed);
    return () => clearTimeout(timer);
  }, [phase, goalTick, speed, paused, panel, sound]);
  useEffect(() => {
    if (phase === 'live' && gate === 'over' && sound) sfx.arena('crowd');
  }, [phase, gate, sound]);
  useLayoutEffect(() => {
    if (phase === 'live' && gate === 'over') pause(false);
    const el = root.current;
    if (!el || panel) return;
    const reply = el.querySelector<HTMLElement>('.zb-reaction');
    if (reply && s?.receipt) {
      // Only reveal the new paragraph. Keep the speaker in view, especially
      // when reading on a short Telegram viewport or with large type.
      const rect = reply.getBoundingClientRect(),
        bounds = el.getBoundingClientRect();
      const by = Math.min(rect.top - bounds.top - 16, rect.bottom - bounds.bottom + 32);
      if (by > 0) el.scrollBy({ top: by, behavior: motion ? 'smooth' : 'auto' });
    } else el.scrollTo({ top: 0, behavior: 'instant' });
  }, [phase, s?.week, s?.beat, s?.after?.index, !!s?.receipt, gate, panel]);
  useEffect(() => {
    function hide() {
      if (document.hidden && latest.current?.phase === 'live') pause(true);
    }
    function back(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('.lk-dialog-body')) open((v) => !v);
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', back);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', back);
    };
  }, []);
  const scene = s && (phase === 'scene' || phase === 'intro' || phase === 'after');
  const title =
    phase === 'intro'
      ? s?.origin
        ? '0' + (episode(s.beat) + 1) + ' · ' + episodes[episode(s.beat)].title
        : 'Пролог · Август'
      : phase === 'after'
        ? 'После сирены'
        : phase === 'end'
          ? s?.career
            ? 'Итоги сезона'
            : 'Эпилог'
          : phase === 'team' || phase === 'club'
            ? 'Предсезонка'
            : s
              ? s.career?.summer
                ? 'Межсезонье'
                : phase === 'scene'
                  ? dates[s.week]
                  : roundName(s)
              : 'Хоккейный менеджер';
  const visual = !s
    ? 53
    : phase === 'after'
      ? moment(s).frame
      : scene
        ? direction(s)[0]
        : phase === 'end'
          ? place(s) === 1
            ? 52
            : 44
          : phase === 'team'
            ? 48
            : phase === 'club'
              ? 2
              : null;
  const sceneKey = [phase, s?.week, s?.beat, phase === 'after' ? s?.after?.index : ''].join('-');
  const standalone = !register;
  const syncText =
    syncStatus === 'saved'
      ? 'Карьера сохранена в ASA Club.'
      : syncStatus === 'saving'
        ? 'Сохраняем в ASA Club…'
        : syncStatus === 'conflict'
          ? 'На другом устройстве есть изменения. Здесь прогресс сохранён отдельно. Открой карьеру заново, чтобы выбрать версию.'
          : syncStatus === 'local'
            ? 'Сервер недоступен. Игра сохраняется на устройстве. Открой мини-приложение заново для синхронизации.'
            : standalone
              ? 'Карьера хранится в этом браузере. Скачай копию для переноса на другое устройство.'
              : 'Синхронизация с ASA Club включена.';

  const result = s?.history[s.week];
  return createPortal(
    <div
      className={'zb' + (!motion ? ' zb-still' : '')}
      ref={root}
      onClickCapture={(e) => {
        if (sound && (e.target as Element).closest('button')) {
          sfx.prepare();
          sfx.ui('tap');
        }
      }}
    >
      <div className={'zb-wrap ' + (visual !== null ? 'zb-cinema' : '') + (!s ? ' zb-title' : '')}>
        <header className="zb-head">
          <button aria-label="Меню сезона" onClick={() => open(true)}>
            {onExit ? <ArrowLeft /> : <Info />}
          </button>
          <div>
            <b>
              ASA <em>GAME</em>
            </b>
            <small>{title}</small>
          </div>
          <button
            aria-label={sound ? 'Выключить звук' : 'Включить звук'}
            onClick={() => {
              if (!sound) sfx.prepare();
              mute(!sound);
            }}
          >
            {sound ? <Headphones /> : <VolumeX />}
          </button>
        </header>
        {visual !== null && (
          <Picture
            id={visual}
            s={s}
            commit={commit}
            motion={motion}
            audio={sound}
            stop={panel || storage === 'stale'}
          />
        )}
        <main className="zb-content" key={sceneKey}>
          {syncStatus === 'conflict' && (
            <div className="zb-flash" role="alert">
              {syncText}
            </div>
          )}
          {storage === 'blocked' && (
            <div className="zb-flash" role="alert">
              <TriangleAlert size={18} /> Браузер блокирует запись. Скачай копию в меню перед выходом.
            </div>
          )}
          {!s ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                begin();
              }}
            >
              <div className="zb-label zb-opening">Сезон 01 &nbsp; / &nbsp; Россия</div>
              <h1>
                <span>ЗА</span> <em>БОРТОМ</em>
              </h1>
              <p>
                Три года назад тебя вычеркнули из заявки. Сегодня ночью у тебя будет сорок минут, чтобы в ней
                остался другой парень.
              </p>
              <input
                aria-label="Имя героя"
                maxLength={24}
                placeholder="Твоё имя"
                value={hero}
                onChange={(e) => setHero(e.target.value)}
              />
              <div className="zb-group">
                {['Дебют', 'Профи', 'Легенда'].map((x, i) => (
                  <button
                    type="button"
                    key={x}
                    aria-pressed={difficulty === i * 5}
                    onClick={() => level(i * 5)}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <label>
                <input type="checkbox" checked={hints} onChange={(e) => setHints(e.target.checked)} />
                Подсказки о последствиях
              </label>
              <label>
                <input type="checkbox" checked={timers} onChange={(e) => setTimers(e.target.checked)} />
                Решения на время
              </label>
              <button className="zb-main">
                {restart ? 'Начать заново' : 'Начать сезон'} <ArrowRight />
              </button>
              {restart && (
                <button className="zb-row" type="button" onClick={() => again(false)}>
                  Оставить прошлый сезон
                </button>
              )}
              <small>
                {restart ? 'Заменится вся карьера, включая прошлые сезоны. ' : ''}
                {standalone ? 'Автономная игра · ' : ''}Автосохранение на этом устройстве
              </small>
            </form>
          ) : scene ? (
            <Chapter s={s} commit={commit} clock={clock} audio={sound} />
          ) : phase === 'club' ? (
            <>
              <div className="zb-label">Михаил Черкасов · основатель ASA</div>
              <h1>{name || 'Имя на табло'}</h1>
              {s.origin && (
                <p className="zb-room">
                  Миша выключает микрофон. «В кассе уже ждут. А это вам с ребятами». В ладонь ложатся два
                  билета. Один маме, второй Паше. На обоих пока пустая строчка вместо названия.
                </p>
              )}
              {name ? (
                <>
                  <p>
                    Сезон пройдёт под гербом твоей команды из ASA Game. Коллекция, валюта и прогресс останутся
                    на месте.
                  </p>
                  <button className="zb-main" onClick={() => registerTeam(name, city || '')}>
                    Принять клуб <ArrowRight />
                  </button>
                </>
              ) : register ? (
                <>
                  <p>
                    Дай команде имя. Клуб сохранится в ASA Game. После сюжета откроется «Моя команда» с твоим
                    названием и гербом.
                  </p>
                  {register(registerTeam)}
                </>
              ) : (
                <>
                  <p>Придумай название для команды из Новосибирска.</p>
                  <input
                    aria-label="Название команды"
                    maxLength={24}
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                  />
                  <button
                    disabled={!team.trim()}
                    className="zb-main"
                    onClick={() => registerTeam(team.trim(), 'Новосибирск')}
                  >
                    Заявить клуб <ArrowRight />
                  </button>
                </>
              )}
            </>
          ) : phase === 'team' ? (
            <>
              {s.origin && (
                <p className="zb-room">
                  На табло по буквам загорается «{s.club}». Костя первым просит снять для брата. Саня стучит
                  по стеклу с той стороны и показывает на пустые строки на экране. До закрытия заявки
                  девятнадцать минут.
                </p>
              )}
              <Roster get={squad} start={(r) => commit((v) => roster(v, r))} />
            </>
          ) : phase === 'office' ? (
            <Desk venue={venue} s={s} commit={commit} clubLink={clubLink} />
          ) : phase === 'live' ? (
            <Live
              s={s}
              commit={commit}
              blocked={!!panel || storage === 'stale'}
              paused={paused}
              pause={() => pause(!paused)}
              speed={speed}
              accelerate={() => accelerate(speed === 8 ? 1 : speed * 2)}
            />
          ) : phase === 'result' && result ? (
            <>
              <div className="zb-label">
                {dates[s.week]} · {won(result) ? 'Победа' : 'Поражение'} {result.ot ? '· ОТ' : ''}
              </div>
              <div className="zb-score">
                <span>{s.club}</span>
                <b>
                  {result.us} : {result.them}
                </b>
                <span>{fixture(s)}</span>
              </div>
              <p>
                Броски {result.shots} : {result.against} · {rank(s)} место в регулярке
                <br />
                {s.news[0]}
              </p>
              {result.order !== undefined && (
                <div className="zb-flash">
                  <strong>
                    {result.order ? 'Установка выполнена · Связки +2' : 'Установка не выполнена'}
                  </strong>
                  <small>{instruction(s).task}</small>
                </div>
              )}
              {!s.career ? (
                <>
                  {s.origin && <p className="zb-whistle">{whistle(s)}</p>}
                  <Phone s={s} commit={commit} />
                </>
              ) : (
                <div className="zb-flash">
                  {coaches[s.career.coach].name} ·{' '}
                  {result.us > result.them
                    ? result.them === 0
                      ? 'Сыграли на ноль. Шайба вратарю.'
                      : result.against > result.shots
                        ? 'Выручил вратарь. На разборе посмотрим выход из зоны.'
                        : 'Хороший темп. Теперь бы его удержать.'
                    : result.shots > result.against
                      ? 'Выиграли по броскам, а перед воротами никого. Пора перекрыть обзор.'
                      : 'На следующей тренировке начнём с первого паса.'}
                </div>
              )}
              {!s.career && has(s, 'promise') && s.week === 5 && (
                <p>Контракт Громова · {rank(s) <= 4 ? 'премия 300 тыс. ₽' : 'возврат 200 тыс. ₽'}</p>
              )}
              <button
                className="zb-main zb-next-game"
                onClick={() => {
                  pause(false);
                  commit((v) => nextWeek(v, Date.now()));
                }}
              >
                {s.week === 15
                  ? s.career
                    ? 'Решение совета'
                    : 'После сирены'
                  : s.career
                    ? 'Следующий тур'
                    : s.origin
                      ? nextStop(s)
                      : 'Следующая глава'}{' '}
                <ArrowRight />
              </button>
              <Report s={s} />
              <Replay
                s={s}
                away={(s.career?.names || clubs)[result.vs]}
                venue={result.venue}
                goals={result.clips}
                events={s.match?.events}
              />
              <Dossier s={s} />
              <Academy s={s} clubLink={clubLink} />
            </>
          ) : phase === 'end' ? (
            <>
              <div className="zb-label">
                Итоги · {place(s)} место · Победы · {s.history.filter(won).length}
              </div>
              <h1>{finale(s)[0]}</h1>
              <p>{finale(s)[1]}</p>
              {!s.career && breakfast(s) && <p className="zb-whistle">{breakfast(s)}</p>}
              <p>
                {s.club} · {money(s.stats.cash)}
                <br />
                {s.career
                  ? division(s) + ' · Сезон ' + year(s)
                  : s.after
                    ? s.after.answers[7] === 0
                      ? 'Усатый ждёт тебя на сборах.'
                      : has(s, 'firedCoach')
                        ? 'Усатый ждёт реванша.'
                        : 'Усатый берёт младшую группу.'
                    : has(s, 'firedCoach')
                      ? has(s, 'call')
                        ? 'Усатый зовёт на рыбалку.'
                        : 'Усатый теперь по другую сторону борта.'
                      : 'Усатый уже назначил сбор на шесть утра.'}
              </p>
              {!s.after && !s.career && (
                <button className="zb-main" onClick={() => commit(beginNight)}>
                  Сыграть главу «После сирены»
                  <ArrowRight />
                </button>
              )}
              {onExit && (
                <>
                  <button className="zb-main" onClick={leave}>
                    В хоккейный менеджер <ArrowRight />
                  </button>
                  <small>
                    Твой клуб «{s.club}» уже в ASA Game. Чтобы строить город и улучшать арену, открой «База и
                    раздевалка» → «Раскрой город» → «Управление городом». Коллекция, рынок и магазин работают
                    с твоими карточками. Воспитанники и бюджет сюжета остаются здесь.
                  </small>
                </>
              )}
              <button className={onExit ? 'zb-row' : 'zb-main'} onClick={() => commit(startSummer)}>
                {onExit ? 'Продолжить отдельно в «За бортом»' : 'Продолжить карьеру'} <ChevronRight />
              </button>
              <small>
                Сезон {year(s) + 1} в «За бортом» начнётся с летнего драфта. Здесь сохранятся состав и решения
                этой истории.
              </small>
              <TrophyRoom s={s} />
              <Museum s={s} />
              <details className="zb-box">
                <summary>Архив сезона</summary>
                <Table s={s} />
                {s.log.map((l, i) => (
                  <p key={i}>{l}</p>
                ))}
              </details>
              <Academy s={s} clubLink={clubLink} />
              <button className="zb-row" onClick={() => again(true)}>
                Пройти заново <ChevronRight />
              </button>
              {standalone && (
                <small>Это автономная версия. Карьера и межсезонье доступны без входа в ASA Game.</small>
              )}
            </>
          ) : null}
        </main>
      </div>
      {(panel || storage === 'stale') && (
        <div className="zb-overlay" onClick={() => open(false)}>
          <div role="dialog" aria-modal="true" aria-label="Меню сезона" onClick={(e) => e.stopPropagation()}>
            {storage === 'stale' ? (
              <>
                <h2>Сезон открыт в другом окне</h2>
                <p>Здесь сохранена более ранняя версия.</p>
                <button className="zb-main" onClick={() => location.reload()}>
                  Загрузить последнюю
                </button>
              </>
            ) : (
              <>
                <div className="zb-between">
                  <h2>За бортом</h2>
                  <button autoFocus aria-label="Закрыть" onClick={() => open(false)}>
                    <X />
                  </button>
                </div>
                <p>
                  {s?.origin || !s ? 'Пять серий до первой игры. ' : ''}14 туров, затем два матча за итоговое
                  место. Сюжет и формат турнира вымышлены. Выбор сохраняется сразу, отменить его нельзя. Время
                  на ответ идёт и в меню.
                </p>
                <button className="zb-main" onClick={() => open(false)}>
                  Вернуться <ArrowRight />
                </button>
                {s && <FileCard s={s} />}
                {onExit && (
                  <button className="zb-row" onClick={leave}>
                    {!firstSeason && (name || s?.club) ? 'К команде' : 'К списку игр'} <ChevronRight />
                  </button>
                )}
                {state && (
                  <button className="zb-row" onClick={exportSave}>
                    Скачать сохранение
                  </button>
                )}
                {standalone && (
                  <>
                    <input
                      hidden
                      ref={file}
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => {
                        void loadSave(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <button className="zb-row" onClick={() => file.current?.click()}>
                      Загрузить из файла
                    </button>
                    {!!backupError && <p role="alert">{backupError}</p>}
                    {backup && (
                      <div className="zb-box">
                        <p>
                          {backup.club || backup.hero} · Сезон {year(backup)} · Сыграно матчей{' '}
                          {backup.history.length}
                        </p>
                        <p>Заменить текущую карьеру этой копией?</p>
                        <button
                          className="zb-main"
                          onClick={() => {
                            backup.stamp = latest.current?.stamp || 0;
                            update(backup);
                            pause(backup.phase === 'live');
                            again(false);
                            offer(null);
                            open(false);
                          }}
                        >
                          Восстановить карьеру
                        </button>
                        <button className="zb-row" onClick={() => offer(null)}>
                          Отмена
                        </button>
                      </div>
                    )}
                  </>
                )}
                <button
                  className="zb-row"
                  aria-pressed={motion}
                  onClick={() => {
                    setMotion(!motion);
                    try {
                      localStorage.setItem('asa.motion', motion ? 'off' : 'on');
                    } catch {}
                  }}
                >
                  Движение и эффекты <b>{motion ? 'Вкл' : 'Выкл'}</b>
                </button>
                {s && !s.career && <Notebook s={s} />}
                {s && <Dossier s={s} />}
                <small>{syncText} Бюджет карьеры не влияет на валюту ASA Game.</small>
              </>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
