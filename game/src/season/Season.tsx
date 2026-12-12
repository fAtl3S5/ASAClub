import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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
  dates,
  describe,
  fixture,
  has,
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
import { advance, choose, current, ending, people, type Art } from './story';
import { nextWeek, read, save } from './office';
import { Live, Replay } from './Rink';
import Phone from './Phone';
import Desk, { Academy, Dossier, Table, TrophyRoom } from './Desk';
import './season.css';

export type Host = {
  uid: string;
  name?: string;
  city?: string;
  onExit?: () => void;
  clubLink?: () => void;
  register?: (onReady: (n: string, c: string) => void) => ReactNode;
  squad?: () => Promise<Skater[]>;
};
function Picture({ art }: { art: Art | 'cover' }) {
  return (
    <div className={'zb-pic zb-' + art} aria-hidden="true">
      <div />
    </div>
  );
}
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
            ? 'Сначала берём игроков из заявки и коллекции ASA Game. Пустые позиции закроют воспитанники.'
            : 'Для первого сезона наберём команду из воспитанников местной школы.'}{' '}
          Перестановки и трансферы останутся в этой истории. Карточки ASA Game не изменятся.
        </p>
      )}
      {(fail || cards) && (
        <button className="zb-main" onClick={() => start(cards || [])}>
          {cards?.length ? 'Собрать команду' : 'Вызвать воспитанников'} <ArrowRight />
        </button>
      )}
    </>
  );
}
export default function Season({ uid, name, city, onExit, register, squad, clubLink }: Host) {
  const [state, setState] = useState<State | null>(() => read(uid));
  const latest = useRef(state);
  const [storage, status] = useState<'ok' | 'stale' | 'blocked'>('ok');
  const [hero, setHero] = useState(state?.hero || ''),
    [team, setTeam] = useState('Северный лёд');
  const [hints, setHints] = useState(true),
    [timers, setTimers] = useState(true),
    [difficulty, level] = useState(0);
  const [sound, mute] = useState(true),
    [paused, pause] = useState(state?.phase === 'live');
  const [speed, accelerate] = useState(1),
    [panel, open] = useState(false);
  const [clock, setClock] = useState(Date.now),
    [restart, again] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const s = restart ? null : state;
  const update = useCallback(
    (v: State) => {
      const result = save(uid, v);
      status(result);
      if (result === 'stale') return;
      latest.current = v;
      setState(v);
    },
    [uid],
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
    if (sound) sfx.story('phone');
  };
  const registerTeam = (n: string, c: string) =>
    commit((v) => {
      v.club = n;
      v.city = c;
      v.phase = 'team';
    });
  const leave = () => {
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
      if (sound && p)
        sfx.arena(p.goal ? 'horn' : m?.gate ? 'whistle' : p.shot ? 'save' : p.hit ? 'hit' : 'puck');
    }, 3000 / speed);
    return () => clearInterval(t);
  }, [phase, gate, paused, panel, commit, speed, sound, storage]);
  useEffect(() => {
    if (phase === 'live' && gate === 'over' && sound) sfx.arena('crowd');
  }, [phase, gate, sound]);
  useEffect(() => {
    if (phase === 'live' && gate === 'over') pause(false);
    root.current?.scrollTo(0, 0);
  }, [phase, s?.week, s?.beat, gate, panel]);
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
  const scene = s && (phase === 'intro' || phase === 'scene') ? current(s) : null;
  const title =
    phase === 'intro'
      ? 'Пролог'
      : phase === 'end'
        ? 'Эпилог'
        : phase === 'team' || phase === 'club'
          ? 'Предсезонка'
          : s
            ? roundName(s)
            : 'Хоккейный менеджер';
  const visual: Art | 'cover' | undefined = !s
    ? 'cover'
    : scene?.art ||
      (phase === 'end'
        ? place(s) === 1
          ? 'cup'
          : 'ice'
        : phase === 'team'
          ? 'locker'
          : phase === 'club'
            ? 'founder'
            : undefined);
  const standalone = !register;
  const result = s?.history[s.week];
  return createPortal(
    <div
      className="zb"
      ref={root}
      onClickCapture={(e) => {
        if (sound && (e.target as Element).closest('button')) {
          sfx.prepare();
          sfx.ui('tap');
        }
      }}
    >
      <div className={'zb-wrap ' + (visual ? 'zb-cinema' : '') + (!s ? ' zb-title' : '')}>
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
        {visual && <Picture art={visual} />}
        <main className="zb-content" key={phase + '-' + s?.week + '-' + s?.beat}>
          {storage === 'blocked' && (
            <div className="zb-flash" role="alert">
              <TriangleAlert size={18} /> Сохранение недоступно. При закрытии прогресс потеряется.
            </div>
          )}
          {!s ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                begin();
              }}
            >
              <div className="zb-label">Россия &nbsp; / &nbsp; Сезон 01</div>
              <h1>
                ЗА <em>БОРТОМ</em>
              </h1>
              <p>Вчера ты точил коньки. Сегодня у тебя один сезон, чтобы вывести безвестный клуб в КХЛ.</p>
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
                {restart ? 'Заменится только история этого сезона. ' : ''}
                {standalone ? 'Автономная игра · ' : ''}Автосохранение на этом устройстве
              </small>
            </form>
          ) : scene ? (
            <article>
              <div className="zb-label">
                {phase === 'intro' ? 'Август' : dates[s.week]} &nbsp; / &nbsp; {people[scene.art]}
              </div>
              <h1>{scene.title}</h1>
              <p aria-live="polite">{s.receipt || scene.text}</p>
              {s.receipt ? (
                <button className="zb-main" onClick={() => commit((v) => advance(v, Date.now()))}>
                  Дальше <ArrowRight />
                </button>
              ) : (
                <>
                  {!!deadline && (
                    <div className="zb-time">
                      <progress
                        max={scene.seconds}
                        value={Math.min(scene.seconds, (deadline - clock) / 1000)}
                      />
                      <b>{Math.max(0, Math.min(scene.seconds, Math.ceil((deadline - clock) / 1000)))} с</b>
                    </div>
                  )}
                  {scene.options.map((o, i) => (
                    <button
                      className="zb-choice"
                      key={o.id}
                      onClick={() => commit((v) => choose(v, i, Date.now()))}
                    >
                      <i>{i + 1}</i>
                      <span>
                        {o.title}
                        {s.hints && <small>{describe(o.delta)}</small>}
                        {!!deadline && !i && <small>Если время закончится</small>}
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                </>
              )}
            </article>
          ) : phase === 'club' ? (
            <>
              <div className="zb-label">Михаил Черкасов · основатель ASA</div>
              <h1>{name || 'Твой клуб'}</h1>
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
                  <p>Дай команде имя. Клуб сохранится в ASA Game и останется с тобой после финала.</p>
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
            <Roster get={squad} start={(r) => commit((v) => roster(v, r))} />
          ) : phase === 'office' ? (
            <Desk s={s} commit={commit} clubLink={clubLink} />
          ) : phase === 'live' ? (
            <Live
              s={s}
              commit={commit}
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
              <Phone s={s} commit={commit} />
              {has(s, 'promise') && s.week === 5 && (
                <p>Контракт Громова · {rank(s) <= 4 ? 'премия 300 тыс. ₽' : 'возврат 200 тыс. ₽'}</p>
              )}
              <button
                className="zb-main"
                onClick={() => {
                  pause(false);
                  commit((v) => nextWeek(v, Date.now()));
                }}
              >
                {s.week === 15 ? 'Решение совета' : 'Следующая глава'} <ArrowRight />
              </button>
              <Replay goals={result.clips} />
              <Dossier s={s} />
              <Academy clubLink={clubLink} />
            </>
          ) : phase === 'end' ? (
            <>
              <div className="zb-label">
                Итоги · {place(s)} место · Победы · {s.history.filter(won).length}
              </div>
              <h1>{ending(s)[0]}</h1>
              <p>{ending(s)[1]}</p>
              <p>
                {s.club} · {money(s.stats.cash)}
                <br />
                {has(s, 'firedCoach')
                  ? has(s, 'call')
                    ? 'Усатый зовёт на рыбалку.'
                    : 'Усатый теперь по другую сторону борта.'
                  : 'Усатый уже назначил сбор на шесть утра.'}
              </p>
              {onExit && (
                <button className="zb-main" onClick={leave}>
                  В свободный менеджер <ArrowRight />
                </button>
              )}
              <TrophyRoom s={s} />
              <details className="zb-box">
                <summary>Архив сезона</summary>
                <Table s={s} />
                {s.log.map((l, i) => (
                  <p key={i}>{l}</p>
                ))}
              </details>
              <Academy clubLink={clubLink} />
              <button className="zb-row" onClick={() => again(true)}>
                Пройти заново <ChevronRight />
              </button>
              {standalone && <small>Это автономная версия. Свободный менеджер доступен в ASA Game.</small>}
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
                  14 туров, затем два матча за итоговое место. Сюжет и формат турнира вымышлены. Выбор
                  сохраняется сразу, отменить его нельзя. Время на ответ идёт и в меню.
                </p>
                <button className="zb-main" onClick={() => open(false)}>
                  Вернуться <ArrowRight />
                </button>
                {onExit && (
                  <button className="zb-row" onClick={leave}>
                    {name || s?.club ? 'К команде' : 'К списку игр'} <ChevronRight />
                  </button>
                )}
                {s && <Dossier s={s} />}
                <small>
                  Сезон хранится на этом устройстве. Сюжетный бюджет и результаты действуют только здесь.
                </small>
              </>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
