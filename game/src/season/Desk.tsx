import { LocalReport, useVenue } from './IceReport';
import { traits, type Venue } from './venue';
import { instruction } from './brief';
import { Dilemma, Market, Finances, Training, Museum, Summer, OfficeView } from './Clubhouse';
import { division, medical, titles, coaches } from './career';
import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Goal,
  MessageCircle,
  Users,
} from 'lucide-react';
import {
  clubs,
  counter,
  dates,
  describe,
  faceoff,
  simulate,
  fixture,
  has,
  honours,
  labels,
  money,
  plan,
  position,
  rank,
  skill,
  tactics,
  type State,
  type Strategy,
} from './league';
import { perks, points, swap, tasks, work } from './office';
import { Crest, Replay, Schemes } from './Rink';

type Props = {
  s: State;
  venue?: () => Promise<Venue>;
  commit: (fn: (v: State) => void) => void;
  clubLink?: () => void;
};
export function Dossier({ s }: { s: State }) {
  return (
    <div className="zb-box">
      <strong>{s.career ? 'Совет клуба · ' + titles[s.career.goal] : 'Заявка в КХЛ'}</strong>
      {s.career ? (
        <p>
          Тренер · {coaches[s.career.coach].name}.{' '}
          {division(s) === 'ВХЛ'
            ? 'Совет лиги рассматривает заявки финалистов при арене от 60, поддержке от 55 и бюджете без долгов.'
            : 'Первые четыре места дают право сыграть за Кубок Гагарина.'}
        </p>
      ) : (
        <>
          <p>
            По сюжету совет рассматривает финалистов. Сначала нужно попасть в четвёрку по итогам 14 туров. На
            каждый матч уходит 240 тыс. ₽. Доход зависит от арены, трибун, спонсоров и результата.
          </p>
        </>
      )}
      <div className="zb-meters">
        {Object.entries(s.stats).map(([k, v]) =>
          k === 'cash' ? null : (
            <div key={k}>
              <small>
                {k === 'coach' && s.career ? 'Штаб' : labels[k as keyof typeof labels]}{' '}
                <b>
                  {v}
                  {k === 'rink' ? ' / 60' : k === 'fans' ? ' / 55' : ''}
                </b>
              </small>
              <i>
                <em style={{ width: v + '%' }} />
              </i>
            </div>
          ),
        )}
      </div>
      <p>
        {money(s.stats.cash)} · {s.history.length ? rank(s) + ' место' : 'До первой игры'}{' '}
        {!s.career && has(s, 'dismissed') ? '· Есть приказ об увольнении' : ''}
      </p>
    </div>
  );
}
export function TrophyRoom({ s }: { s: State }) {
  const badges = honours(s);
  const top = s.crew.slice().sort((a, b) => b.goals + b.assists - a.goals - a.assists)[0];
  return (
    <div className="zb-box">
      <strong>Награды сезона</strong>
      <p>
        {top && top.goals + top.assists > 0
          ? 'Бомбардир · ' + top.name + ' · ' + top.goals + ' + ' + top.assists
          : 'Первую награду можно получить за матч без пропущенных шайб.'}
      </p>
      {badges.map((b) => (
        <span className="zb-badge" key={b}>
          {b}
        </span>
      ))}
      <small>Знаки отличия остаются в этой истории.</small>
    </div>
  );
}
export function Portrait({ id }: { id: string }) {
  if (id.startsWith('card:')) return null;
  if (id === 'youth-captain' || id === 'youth-31')
    return (
      <i aria-hidden="true" className={'zb-portrait ' + (id === 'youth-31' ? 'zb-kostya' : 'zb-sanya')} />
    );
  const scout = id.startsWith('academy-');
  const side = scout ? 4 : 5;
  const index = id.startsWith('signed-')
    ? id.endsWith('draftD')
      ? 20
      : id.endsWith('draftF')
        ? 21
        : 22
    : Number(id.split('-')[1]);
  return (
    <i
      className={'zb-portrait ' + (scout ? 'zb-scout' : '')}
      aria-hidden="true"
      style={{
        backgroundPosition:
          ((index % side) * 100) / (side - 1) + '% ' + (Math.floor(index / side) * 100) / (side - 1) + '%',
      }}
    />
  );
}
function Lineup({ s, commit }: Props) {
  const [pick, setPick] = useState(-1);
  return (
    <div className="zb-box">
      <strong>Заявка на матч</strong>
      <p>
        Выбери игрока, затем второго той же позиции для обмена.{' '}
        {s.career
          ? 'На лёд выходят четыре тройки, три пары защитников и основной вратарь. Во время матча можно сократить ротацию.'
          : 'Начинают две пятёрки и первый вратарь. В матче открой «Скамейку», чтобы подключить третье и четвёртое звенья.'}
      </p>
      {s.crew.map((p, i) => (
        <div key={p.id}>
          {[0, 6, 11, 12, 17, 20].includes(i) && (
            <div className="zb-label">
              {
                {
                  0: 'Старт',
                  6: 'Вторая пятёрка',
                  11: 'Второй вратарь',
                  12: 'Третья пятёрка',
                  17: 'Четвёртая тройка',
                  20: 'Резерв',
                }[i]
              }
            </div>
          )}
          <button
            className="zb-row"
            disabled={!!medical(s, p) || (pick !== -1 && s.crew[pick].role !== p.role)}
            aria-pressed={pick === i}
            onClick={() => {
              if (pick === -1) setPick(i);
              else {
                commit((v) => swap(v, pick, i));
                setPick(-1);
              }
            }}
          >
            <Portrait id={p.id} />
            <b>{p.power}</b>
            <span>
              {p.name}
              {s.career?.captain === p.id ? ' ©' : ''}
              {!!medical(s, p) && <small>Лазарет · матчей {medical(s, p)}</small>}
              <small>
                {position[p.role]} ·{' '}
                {p.id.startsWith('card:')
                  ? 'ASA Game'
                  : p.id === 'youth-31'
                    ? 'Костя · №31'
                    : p.id === 'youth-captain'
                      ? 'Саня'
                      : 'Сезон'}
              </small>
            </span>
            <small>
              {p.role === 'G' ? p.saves + ' сейв.' : p.goals + ' + ' + p.assists + ' · ± ' + p.plus}
            </small>
          </button>
          {pick === i && (
            <div className="ice-attributes">
              {Object.entries({
                speed: 'Скорость',
                skating: 'Катание',
                strength: 'Сила',
                shot: 'Бросок',
                vision: 'Чтение игры',
                reflex: 'Реакция',
                stamina: 'Выносливость',
                discipline: 'Дисциплина',
                nerve: 'Хладнокровие',
                bond: 'Химия',
              }).map(([k, v]) => (
                <span key={k}>
                  {v}
                  <b>{traits(p)[k as keyof ReturnType<typeof traits>]}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
export function Table({ s }: { s: State }) {
  return (
    <>
      <div className="zb-box">
        <strong>{division(s)} · регулярный сезон</strong>
        <div className="zb-table">
          <span>Клуб</span>
          <span>В</span>
          <span>+/−</span>
          <span>Очки</span>
        </div>
        {s.table.map(({ id, wins, diff, pts }, i) => (
          <div key={id} className={'zb-table ' + (!id ? 'zb-mine' : '') + (i === 3 ? ' zb-cut' : '')}>
            <span>
              {i + 1}. {id ? (s.career?.names || clubs)[id] : s.club}
            </span>
            <span>{wins}</span>
            <span>{diff}</span>
            <b>{pts}</b>
          </div>
        ))}
        <small>
          Победа даёт два очка, поражение в овертайме или по буллитам — одно. При равенстве учитываются победы
          и разница шайб.
        </small>
      </div>
      <div className="zb-box">
        <strong>Календарь</strong>
        {dates.map((d, i) => {
          const g = s.history[i];
          return g ? (
            <details key={i}>
              <summary>
                {d} · {(s.career?.names || clubs)[g.vs]} · {g.us} : {g.them} {g.ot ? 'ОТ' : ''}
              </summary>
              {g.order !== undefined && (
                <p>
                  {g.order ? 'Выполнено' : 'Не выполнено'} · {instruction(s, i).task}
                </p>
              )}
              <Replay s={s} away={(s.career?.names || clubs)[g.vs]} venue={g.venue} goals={g.clips} />
            </details>
          ) : (
            <p key={i} className={i === s.week ? 'zb-mine' : ''}>
              {d} · {fixture(s, i)}
            </p>
          );
        })}
      </div>
    </>
  );
}
export function Academy({ clubLink, s }: { clubLink?: () => void; s: State }) {
  if (!clubLink) return null;
  return (
    <details className="zb-box">
      <summary>ASA Club · разбор тренировки</summary>
      <p>
        {s.match
          ? 'В конце матча у команды осталось ' +
            Math.round(s.match.energy) +
            '% сил. ' +
            (s.match.energy < 30
              ? 'Попробуй дать звеньям больше отдыха в перерыве. '
              : 'Сравни расход сил при разных схемах игры. ')
          : 'На следующий матч у команды ' + Math.round(s.stats.legs) + '% сил. '}
        В дневнике ASA Club можно отмечать своё самочувствие после настоящих тренировок. Менеджер бесплатный.
        Подписка не меняет счёт и состав.
      </p>
      <button className="zb-row" onClick={clubLink}>
        Узнать об ASA Club <ArrowRight size={18} />
      </button>
    </details>
  );
}
export default function Desk({ s, commit, clubLink, venue }: Props) {
  const info = useVenue(venue);
  const [tab, setTab] = useState(0),
    [tactic, setTactic] = useState<Strategy>('even');
  const [confirm, setConfirm] = useState(false);
  const [auto, askAuto] = useState(false);
  const c = s.career;
  function select(i: number) {
    setTab(i);
    askAuto(false);
    setConfirm(false);
  }
  const reveal = skill(s, 'video') || s.keys.includes('video');
  const brief = s.origin && !s.career ? instruction(s) : null;
  const title = ['Штаб', 'Состав', 'Турниры', 'Навыки', 'Лента'];
  return (
    <>
      {c && <OfficeView s={s} select={select} />}
      {c ? (
        <div className="zb-clubline">
          <span>{c.summer ? 'Летнее окно' : dates[s.week] + ' · ' + fixture(s)}</span>
          <b>{money(s.stats.cash)}</b>
        </div>
      ) : (
        <section className="zb-fixture">
          <div className="zb-label">
            {dates[s.week]} · {s.history.length ? rank(s) + ' место' : 'Старт сезона'}
          </div>
          <h2 className="zb-duel">
            <b>
              <Crest own name={s.club} />
              {s.club}
            </b>
            <span>×</span>
            <b>
              <Crest name={fixture(s)} />
              {fixture(s)}
            </b>
          </h2>
          <small>
            {money(s.stats.cash)} · Силы {s.stats.legs}% · Дух {s.stats.spirit}%
          </small>
        </section>
      )}
      <nav>
        {[Building2, Users, CalendarDays, Activity, MessageCircle].map((Icon, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
            <Icon size={18} />
            {title[i]}
            {i === 3 && points(s) > 0 && <i />}
          </button>
        ))}
      </nav>
      {c && s.news[0] && (
        <div role="status" className="zb-flash">
          {s.news[0]}
        </div>
      )}
      {c && tab === 5 && <Market s={s} commit={commit} />}
      {c && tab === 6 && <Finances s={s} commit={commit} />}
      {tab === 0 && c?.summer && <Summer s={s} commit={commit} />}
      {tab === 0 && !c?.summer && (
        <>
          <LocalReport s={s} info={info} />
          {c && <Dilemma s={s} commit={commit} />}
          {brief && (
            <section className="zb-instruction">
              <div>
                <span>{brief.who} · Перед матчем</span>
                <small>{s.history.filter((r) => r.order).length} / 16</small>
              </div>
              <p>«{brief.line}»</p>
              <b>
                <Goal size={16} />
                {brief.task}
              </b>
            </section>
          )}
          {!c && s.news[0] && <div className="zb-flash">{s.news[0]}</div>}
          <div className="zb-box">
            <div className="zb-label">План на матч</div>
            {c && (
              <>
                <h2>
                  {s.club} × {fixture(s)}
                </h2>
                <small>
                  {rank(s)} место · Силы {s.stats.legs}% · Дух {s.stats.spirit}%
                </small>
              </>
            )}
            <p>
              {reveal
                ? 'Их схема — ' + tactics[plan(s)] + '. Подойдёт «' + tactics[counter[plan(s)]] + '».'
                : 'Изучи соперника в видеозале или выбери схему сам.'}
            </p>
            <Schemes active={tactic} onChange={setTactic} />
            <p>
              {tactic === 'press'
                ? 'Больше бросков и расхода сил. Хорош против баланса.'
                : tactic === 'even'
                  ? 'Ровный темп. Помогает вскрывать откат.'
                  : 'Бережём силы и ловим на контратаках. Хорош против прессинга.'}
            </p>
            {confirm ? (
              <>
                <p>
                  Осталось действий в штабе — {2 - s.keys.length}. После выхода на лёд вернуться сюда можно
                  только в следующем туре.
                </p>
                <div className="zb-group">
                  <button onClick={() => setConfirm(false)}>В штаб</button>
                  <button
                    disabled={info.status === 'reading'}
                    className="zb-main"
                    onClick={() => commit((v) => faceoff(v, tactic, info.snapshot))}
                  >
                    Играть
                  </button>
                </div>
              </>
            ) : (
              <button
                className="zb-main"
                disabled={info.status === 'reading'}
                onClick={() => {
                  askAuto(false);
                  if (s.keys.length < 2) setConfirm(true);
                  else commit((v) => faceoff(v, tactic, info.snapshot));
                }}
              >
                Выйти на лёд <Goal size={20} />
              </button>
            )}
            {auto ? (
              <>
                <p>Штаб сам выберет решения на льду. Результат сразу войдёт в таблицу.</p>
                <div className="zb-group">
                  <button onClick={() => askAuto(false)}>Назад</button>
                  <button
                    disabled={info.status === 'reading'}
                    onClick={() => commit((v) => simulate(v, tactic, info.snapshot))}
                  >
                    Рассчитать матч
                  </button>
                </div>
              </>
            ) : (
              <button
                className="zb-row"
                onClick={() => {
                  setConfirm(false);
                  askAuto(true);
                }}
              >
                Доверить игру штабу <ChevronRight />
              </button>
            )}
          </div>
          <div className="zb-box">
            <div className="zb-between">
              <strong>До матча</strong>
              <b>{s.keys.length} / 2</b>
            </div>
            <p>Выбери до двух дел. Каждый выбор сразу сохраняется.</p>
            {tasks(s).map((t) => (
              <button
                key={t.id}
                className="zb-row"
                disabled={
                  (t.id === 'scout' && s.crew.length >= 40) ||
                  s.keys.includes(t.id) ||
                  s.keys.length === 2 ||
                  (!!t.d.cash && t.d.cash < 0 && s.stats.cash + t.d.cash < 0)
                }
                onClick={() => {
                  commit((v) => work(v, t.id));
                  setConfirm(false);
                }}
              >
                <span>
                  {t.title}
                  <small>{t.text}</small>
                  <small className="zb-mine">
                    {s.hints ? describe(t.d) : t.d.cash ? money(t.d.cash) : ''}
                  </small>
                </span>
                {s.keys.includes(t.id) ? <Check size={18} /> : <ChevronRight size={16} />}
              </button>
            ))}
          </div>
          <Dossier s={s} />
          <Academy s={s} clubLink={clubLink} />
        </>
      )}
      {tab === 1 && (
        <>
          {c && <Training s={s} commit={commit} />}
          <Lineup s={s} commit={commit} />
        </>
      )}
      {tab === 2 && (
        <>
          {!c?.summer && <Table s={s} />}
          <Museum s={s} />
        </>
      )}
      {tab === 3 && (
        <>
          <div className="zb-box">
            <strong>Карьера · {s.hero}</strong>
            <p>
              Доступно навыков — {points(s)}.{' '}
              {s.career ? 'Все специализации доступны.' : 'Новый выбор после каждых четырёх матчей.'}
            </p>
            {perks.map(([id, name, desc]) => (
              <button
                key={id}
                className="zb-row"
                disabled={skill(s, id) || !points(s)}
                onClick={() =>
                  commit((v) => {
                    if (points(v) > 0 && !skill(v, id)) v.skills.push(id);
                  })
                }
              >
                <span>
                  {name}
                  <small>{desc}</small>
                </span>
                {skill(s, id) ? <Check /> : <ChevronRight />}
              </button>
            ))}
          </div>
          <TrophyRoom s={s} />
          <Dossier s={s} />
        </>
      )}
      {tab === 4 && (
        <>
          <div className="zb-box">
            <strong>Лента клуба</strong>
            {s.news.length ? (
              s.news.map((x, i) => <p key={i}>{x}</p>)
            ) : (
              <p>Здесь появятся результаты и новости команды.</p>
            )}
          </div>
          <div className="zb-box">
            <strong>Мои решения</strong>
            {s.log.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
        </>
      )}
    </>
  );
}
