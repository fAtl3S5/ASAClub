import { useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Coins,
  Handshake,
  Shield,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { describe, money, position, type State } from './league';
import {
  sponsors,
  coaches,
  events,
  decide,
  approach,
  train,
  buildings,
  draftPick,
  improve,
  release,
  renew,
  startLeague,
  windowOpen,
  wage,
  titles,
  medical,
} from './career';
import { estimate } from './economics';
import { Portrait } from './Desk';

type Props = { s: State; commit: (fn: (s: State) => void) => void };
export function OfficeView({ s, select }: { s: State; select: (n: number) => void }) {
  const c = s.career;
  return (
    <div className="zb-suite">
      <button onClick={() => select(1)}>
        <Users />
        Состав
      </button>
      <button onClick={() => select(2)}>
        <Trophy />
        Турниры
      </button>
      <button onClick={() => select(5)}>
        <Handshake />
        Переговоры
      </button>
      <button onClick={() => select(6)}>
        <Coins />
        Финансы
      </button>
      <div>
        <small>
          {c?.division || 'ВХЛ'} • Сезон {c?.year || 1} {c?.summer ? ' • Июль' : ''}
        </small>
        <h2>{s.club}</h2>
      </div>
    </div>
  );
}
export function Summer({ s, commit }: Props) {
  const c = s.career!;
  const expiring = s.crew.filter((p) => !p.id.startsWith('card:') && c.contracts[p.id].term === 0);
  return (
    <>
      <div className="zb-box">
        <div className="zb-label">Межсезонье · {c.division}</div>
        <h2>Собери команду</h2>
        <p>
          Задача совета — {titles[c.goal].toLowerCase()}. В кассе {money(s.stats.cash)} с учётом летнего
          транша. До первого матча можно сменить тренера и выбрать партнёра.
        </p>
        <div className="zb-label">Драфт • один выбор</div>
        {c.draft.length > 0 && s.crew.length < 40 ? (
          c.draft.map((p, i) => (
            <button key={p.id} className="zb-row" onClick={() => commit((v) => draftPick(v, i))}>
              <Portrait id={p.id} />
              <span>
                {p.name}
                <small>
                  {position[p.role]} · {p.age} лет · {p.pay} тыс. ₽ за игру
                </small>
                <small>
                  Уровень {p.power} → {p.potential}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))
        ) : (
          <p>
            {c.draft.length
              ? 'Заявка заполнена. Чтобы участвовать в драфте, освободи место в разделе переговоров.'
              : 'Воспитанник в резерве. Подними его в состав, когда будешь готов.'}
          </p>
        )}
      </div>
      {!!expiring.length && (
        <div className="zb-box">
          <strong>Истекающие контракты · {expiring.length}</strong>
          <p>Игроков без нового контракта заменит молодёжь. Игроки из ASA Game остаются с тобой.</p>
          {expiring.map((p) => (
            <button
              className="zb-row"
              key={p.id}
              disabled={s.stats.cash < c.contracts[p.id].pay * 6}
              onClick={() => commit((v) => renew(v, p.id))}
            >
              <span>
                {p.name}
                <small>
                  Уровень {p.power} · на 2 сезона · {money(c.contracts[p.id].pay * 6)}
                </small>
              </span>
              Продлить
            </button>
          ))}
        </div>
      )}
      <div className="zb-box">
        <strong>Главный тренер</strong>
        {coaches.map((x, i) => (
          <button
            key={i}
            className="zb-row"
            aria-pressed={c.coach === i}
            onClick={() =>
              commit((v) => {
                v.career!.coach = i;
              })
            }
          >
            <span>
              {x.name}
              <small>
                {x.about} {x.cost} тыс. ₽ за игру.
              </small>
            </span>
            {c.coach === i && <CircleCheck />}
          </button>
        ))}
      </div>
      <div className="zb-box">
        <strong>Партнёр сезона</strong>
        {sponsors.map((x, i) => (
          <button
            key={i}
            className="zb-row"
            aria-pressed={c.partner === i}
            onClick={() =>
              commit((v) => {
                v.career!.partner = i;
              })
            }
          >
            <span>
              {x.name}
              <small>{x.about}</small>
            </span>
            {c.partner === i && <CircleCheck />}
          </button>
        ))}
      </div>
      <button
        className="zb-main"
        disabled={!!c.draft.length && s.crew.length < 40}
        onClick={() => commit(startLeague)}
      >
        Начать чемпионат <ArrowRight />
      </button>
      {!!c.draft.length && s.crew.length < 40 && <small>Сначала выбери воспитанника на драфте.</small>}
    </>
  );
}
export function Dilemma({ s, commit }: Props) {
  const c = s.career!;
  if (c.decision < 0) return null;
  const [title, body, a, b] = events[c.decision];
  return (
    <div className="zb-box">
      <div className="zb-label">На подпись • {s.hero}</div>
      <h2>{title}</h2>
      <p>{body}</p>
      {([a, b] as const).map(([caption, d], i) => (
        <button className="zb-row" key={i} onClick={() => commit((v) => decide(v, i ? 1 : 0))}>
          <span>
            {caption}
            <small>{s.hints ? describe(d) : d.cash ? money(d.cash) : ''}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
      <small>Решение можно отложить до матча. После сирены предложение сгорит.</small>
    </div>
  );
}
export function Market({ s, commit }: Props) {
  const c = s.career!,
    [pending, confirm] = useState('');
  return (
    <>
      <div className="zb-box">
        <strong>Рынок · {s.crew.length} из 40</strong>
        <p>
          {windowOpen(s)
            ? 'Предложения обновляются каждые два тура. До конца 10-го тура можно подписать игрока или один раз предложить агенту скидку. Есть риск потерять сделку.'
            : 'Трансферное окно закрыто до лета.'}
        </p>
        {!c.summer && (
          <small>Подписания действуют до окончания указанного числа сезонов, включая текущий.</small>
        )}
        <b>{money(s.stats.cash)}</b>
      </div>
      {windowOpen(s) &&
        c.market.map((p) => (
          <div className="zb-box" key={p.id}>
            <div className="zb-person">
              <Portrait id={p.id} />
              <span>
                {p.name}
                <small>
                  {position[p.role]} · Возраст {p.age} · Потенциал {p.potential}
                </small>
              </span>
              <b>{p.power}</b>
            </div>
            <p>
              {money(p.fee)} за переход · {p.pay} тыс. ₽ за матч · Сезонов {p.term}
            </p>
            <div className="zb-group">
              <button
                disabled={p.asked || s.crew.length >= 40}
                onClick={() => commit((v) => approach(v, p.id, true))}
              >
                {p.asked ? 'Торг завершён' : 'Снизить на 22%'}
              </button>
              <button
                disabled={p.fee > s.stats.cash || s.crew.length >= 40}
                onClick={() => commit((v) => approach(v, p.id))}
              >
                Подписать <ArrowRight />
              </button>
            </div>
          </div>
        ))}
      <div className="zb-box">
        <strong>Контракты команды</strong>
        <p>
          Отпустить можно только игрока из резерва. Капитан и карточки ASA Game не продаются. Всегда должны
          оставаться 12 форвардов, 6 защитников и 2 вратаря.
        </p>
        {s.crew.map((p, i) => {
          const d = c.contracts[p.id];
          const canLeave = windowOpen(s) && i >= 20 && p.id !== c.captain && !p.id.startsWith('card:');
          return (
            <div key={p.id}>
              <div className="zb-person">
                <Portrait id={p.id} />
                <span>
                  {p.name}
                  <small>
                    {p.power} · {d.age} лет · {d.pay} тыс. ₽ за игру · Сезонов {d.term}
                  </small>
                </span>
                {canLeave && (
                  <button
                    onClick={() => {
                      if (pending === p.id) {
                        commit((v) => release(v, p.id));
                        confirm('');
                      } else confirm(p.id);
                    }}
                  >
                    {pending === p.id ? 'Подтвердить' : 'Отпустить'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
export function Finances({ s, commit }: Props) {
  const c = s.career!,
    win = estimate(s, true),
    loss = estimate(s, false);
  return (
    <>
      <div className="zb-box">
        <div className="zb-label">Касса клуба</div>
        <h2>{money(s.stats.cash)}</h2>
        <p>
          Поступления и расходы по матчам, контрактам и строительству. Все суммы в тысячах игровых рублей.
        </p>
        {[
          ['Зарплаты за игру', wage(s)],
          ['Штаб', coaches[c.coach].cost],
          ['Организация', 125],
          ['Билеты и ложи', win.gate],
          ['Баланс при победе', win.net],
          ['Баланс при поражении', loss.net],
        ].map(([label, n]) => (
          <div className="zb-ledger" key={label}>
            <span>{label}</span>
            <b>{n}</b>
          </div>
        ))}
        <small>Прогноз следующей игры без разовых бонусов.</small>
        <div className="zb-ledger">
          <span>Доходы сезона</span>
          <b>{c.income}</b>
        </div>
        <div className="zb-ledger">
          <span>Расходы сезона</span>
          <b>{c.outlay}</b>
        </div>
      </div>
      <div className="zb-box">
        <strong>Инфраструктура</strong>
        <p>Построенные объекты остаются у клуба между сезонами.</p>
        {buildings.map(([title, note], i) => (
          <button
            className="zb-row"
            key={i}
            disabled={(c.facilities[i] || 0) >= 3 || s.stats.cash < ((c.facilities[i] || 0) + 1) * 220}
            onClick={() => commit((v) => improve(v, i))}
          >
            <span>
              {title} · {c.facilities[i] || 0} / 3<small>{note}</small>
              <small>
                {(c.facilities[i] || 0) === 3 ? 'Построено' : money(((c.facilities[i] || 0) + 1) * 220)}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>
      <details className="zb-box">
        <summary>Журнал операций</summary>
        {c.costs.map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      </details>
    </>
  );
}
export function Training({ s, commit }: Props) {
  const c = s.career!;
  return (
    <details className="zb-box">
      <summary>Капитан и развитие игроков</summary>
      <p>
        Капитан усиливает своё звено. За 60 тыс. ₽ можно провести индивидуальную тренировку одного игрока в
        туре. Его уровень вырастет в рамках карьеры.
      </p>
      {s.crew.map((p) => {
        const d = c.contracts[p.id];
        return (
          <div className="zb-person" key={p.id}>
            <span>
              {p.name}
              <small>
                {p.power} → {d.potential} · {d.age} лет {d.out ? ' · Пропуск игр ' + d.out : ''}
              </small>
            </span>
            <button
              aria-label={'Капитан ' + p.name}
              aria-pressed={c.captain === p.id}
              onClick={() =>
                commit((v) => {
                  v.career!.captain = p.id;
                })
              }
            >
              <Shield />
            </button>
            <button
              aria-label={'Тренировать ' + p.name}
              disabled={c.summer || !!c.training || p.power >= d.potential || d.out > 0 || s.stats.cash < 60}
              onClick={() => commit((v) => train(v, p.id))}
            >
              {c.training === p.id ? <CircleCheck /> : <Star />}
            </button>
          </div>
        );
      })}
    </details>
  );
}
export function Museum({ s }: { s: State }) {
  const c = s.career;
  if (!c) return null;
  return (
    <div className="zb-box">
      <div className="zb-label">История клуба</div>
      <h2>
        {c.totalWins} побед · {c.cups} кубков
      </h2>
      <p>
        Завершённые сезоны · {c.year - 1}. Из них побед в КХЛ — {c.clubsWon}.
      </p>
      {c.archive.map((a) => (
        <details key={a.season}>
          <summary>
            Сезон {a.season} · {a.division} · {a.place} место
          </summary>
          <p>
            {a.title} · {money(a.budget)}
          </p>
          <p>Лучший бомбардир · {a.top}</p>
          {a.badges.map((b) => (
            <span key={b} className="zb-badge">
              {b}
            </span>
          ))}
          {a.records.map((r, i) => (
            <p key={i}>
              {i + 1}. {r}
            </p>
          ))}
        </details>
      ))}
      <details>
        <summary>Первый сезон · {c.firstEnding}</summary>
        {c.firstChoices.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </details>
    </div>
  );
}
