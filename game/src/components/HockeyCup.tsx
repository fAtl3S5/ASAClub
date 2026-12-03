import { useEffect, useState } from 'react';
import { CalendarDays, Check, Medal, Trophy, Users } from 'lucide-react';
import { cupApi, type CupMatch, type CupState, type Tournament } from '../api/hockeyCompete';
import { Bracket, type BracketRound } from './HockeyBracket';
import { CrestOf } from './HockeyLeague';
import { haptic } from './HockeyMotion';
import HutSheet from './HutSheet';
import { money } from './HockeyUi';
import '../hm6-compete.css';

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const MSK = 'Europe/Moscow';
const when = (iso: string) => new Date(iso).toLocaleString('ru-RU', { timeZone: MSK, weekday: 'short', hour: '2-digit', minute: '2-digit' });
const dayOf = (iso: string) => new Date(iso).toLocaleString('ru-RU', { timeZone: MSK, weekday: 'long', day: 'numeric', month: 'long' });
function left(toIso: string, nowIso: string): string {
  const min = Math.max(0, Math.floor((new Date(toIso).getTime() - new Date(nowIso).getTime()) / 60000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  return d ? `${d} д ${h} ч` : h ? `${h} ч ${m} мин` : `${m} мин`;
}
const placeText = (p: number | null) => (p === 1 ? 'Вы чемпион недели' : p === 2 ? 'Вы в финале: 2 место' : p === 3 ? 'Вы дошли до полуфинала' : p === 5 ? 'Вы дошли до 1/4 финала' : p ? `Ваше место: ${p}–${(p - 1) * 2}` : '');

function MatchSheet({ m, round, onClose }: { m: CupMatch; round: string; onClose: () => void }) {
  return (
    <HutSheet title={round} onClose={onClose}>
      <div className="hm6c-series">
        <div className="hm6c-series-top">
          <span><CrestOf c={m.a?.crest} size={40} /><b>{m.a?.name ?? 'Ждёт соперника'}</b></span>
          <b className="hk-num hm6c-series-score">{m.score ? `${m.score[0]}:${m.score[1]}` : '–:–'}</b>
          <span><CrestOf c={m.b?.crest} size={40} /><b>{m.b?.name ?? (m.bye ? 'Без соперника' : 'Ждёт соперника')}</b></span>
        </div>
        {m.bye && <p className="hm6c-note">Клубу не хватило соперника по жребию: он проходит дальше без игры.</p>}
        {m.score && <p className="hm6c-note">{m.so ? 'Победа по буллитам.' : m.ot ? 'Победа в овертайме.' : 'Основное время.'}</p>}
        {m.goals.length > 0 && (
          <ol className="hm6c-series-games">
            {m.goals.map((g, i) => <li key={i}><span className="hk-num">{g.minute}′</span><small>{g.side === 'a' ? m.a?.name : m.b?.name}</small><b>{g.scorer}</b></li>)}
          </ol>
        )}
        {!m.score && !m.bye && <p className="hm6c-note">Матч сыграет сервер в назначенный час: составы берутся такими, какие они будут в эту минуту.</p>}
      </div>
    </HutSheet>
  );
}

function TournamentBracket({ t }: { t: Tournament }) {
  const [open, setOpen] = useState<{ m: CupMatch; round: string } | null>(null);
  const rounds: BracketRound[] = t.rounds.map(r => ({
    name: r.name, sub: r.play_at ? when(r.play_at) : undefined,
    ties: r.matches.map(m => ({ a: m.a, b: m.b, score: m.score, winner: m.winner, mine: m.mine, note: m.bye ? 'без игры' : undefined,
      onOpen: () => setOpen({ m, round: r.name }) })),
  }));
  return (
    <>
      {open && <MatchSheet m={open.m} round={open.round} onClose={() => setOpen(null)} />}
      <Bracket rounds={rounds} label="Сетка турнира"
        champion={t.champion ? <span><small>Чемпион недели</small><b>{t.champion.name}</b></span> : undefined} />
      {t.rounds.length > 3 && <p className="hm6c-note">Сетка шире экрана: листайте её вбок.</p>}
    </>
  );
}

// The weekly academy tournament: sign up from Monday to Thursday evening, then the bracket and the results, which
// everybody can see. The matches are played by the server at the hours shown.
export function CupBlock({ onChanged }: { onChanged?: () => void }) {
  const [data, setData] = useState<CupState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => cupApi.get().then(d => { setData(d); setError(''); }).catch(e => setError(errText(e)));
  useEffect(() => {
    void load();
    const id = window.setInterval(() => { if (!document.hidden) void load(); }, 30000);   // a round may be played while the page is open
    return () => window.clearInterval(id);
  }, []);

  if (!data) {
    return (
      <section className="hk-section hm6c-card" aria-label="Турнир академии">
        <h2 className="hm6c-title">Турнир академии</h2>
        {error ? <p className="hk-error" role="alert">{error} <button type="button" className="hm5-retry" onClick={() => void load()}>Повторить</button></p>
          : <p className="hm6c-note">Загружаем турнир…</p>}
      </section>
    );
  }
  const t = data.tournament;
  const act = async (fn: () => Promise<CupState>) => {
    setBusy(true); setError(''); haptic('medium');
    try { setData(await fn()); onChanged?.(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  const step = !t ? 0 : t.status === 'entry' ? 1 : t.status === 'running' ? 2 : t.status === 'done' ? 3 : 0;

  return (
    <section className="hk-section hm6c-card hm6c-cupblock" aria-label="Турнир академии">
      <header className="hm6c-head">
        <span className="hm5-ico shield" aria-hidden="true"><Medal size={24} /></span>
        <div>
          <span className="hm6c-kicker">Каждую неделю · клубы атлетов</span>
          <h2 className="hm6c-title">Турнир академии</h2>
        </div>
      </header>
      <ol className="hm6c-steps" aria-label="Неделя турнира">
        <li className={step === 1 ? 'now' : step > 1 ? 'done' : undefined}><b>Запись</b><small>пн – чт 21:00</small></li>
        <li className={step === 2 && t && t.rounds.every(r => !r.played) ? 'now' : step >= 2 ? 'done' : undefined}><b>Жребий</b><small>чт вечером</small></li>
        <li className={step === 2 && t && t.rounds.some(r => r.played) ? 'now' : step > 2 ? 'done' : undefined}><b>Матчи</b><small>пт – вс</small></li>
      </ol>
      {error && <p className="hk-error" role="alert">{error}</p>}

      {!t && (
        <div className="hm6c-gate">
          <CalendarDays size={22} aria-hidden="true" />
          <p><b>Запись на этой неделе закрыта</b><span>Новый турнир откроется: {dayOf(data.next_opens)}, через {left(data.next_opens, data.now)}</span></p>
        </div>
      )}

      {t?.status === 'cancelled' && (
        <div className="hm6c-gate cancelled" role="status">
          <Users size={22} aria-hidden="true" />
          <p><b>Турнир недели не состоялся</b><span>Записалось {t.entrants} из {t.min_entrants} нужных клубов. Новый откроется: {dayOf(data.next_opens)}.</span></p>
        </div>
      )}

      {t?.status === 'entry' && (
        <>
          <div className="hm6c-gate open">
            <CalendarDays size={22} aria-hidden="true" />
            <p><b>Запись открыта</b><span>До четверга, 21:00 по Москве. Осталось {left(t.closes_at, data.now)}</span></p>
          </div>
          <div className="hm6c-entry">
            <div className="hm6c-entry-count">
              <b className="hk-num">{t.entrants}</b>
              <span>{t.entrants >= t.min_entrants ? 'клубов записалось: турнир состоится' : `из ${t.min_entrants} клубов, нужных для турнира`}</span>
              <span className="hm6c-bar"><i style={{ width: `${Math.min(100, (t.entrants / t.min_entrants) * 100)}%` }} /></span>
            </div>
            {t.clubs.length > 0 && (
              <ul className="hm6c-clubs" aria-label="Кто записался">
                {t.clubs.map((c, i) => c && <li key={i} className={c.me ? 'me' : undefined}><CrestOf c={c.crest} size={22} /><span>{c.name}</span></li>)}
              </ul>
            )}
            {!data.has_club ? <p className="hm6c-note">Чтобы записаться, нужен свой клуб.</p> : t.entered ? (
              <>
                <p className="hm6c-in"><Check size={16} aria-hidden="true" /> Ваш клуб в турнире. Быть в сети не нужно: матчи сыграет сервер.</p>
                <button type="button" className="hk-btn line wide hm6c-btn" disabled={busy} onClick={() => void act(cupApi.leave)}>Сняться с турнира</button>
              </>
            ) : (
              <button type="button" className="hm6c-go" disabled={busy} onClick={() => void act(cupApi.enter)}>{busy ? 'Записываем…' : <>Записаться <small>бесплатно</small></>}</button>
            )}
          </div>
        </>
      )}

      {t && (t.status === 'running' || t.status === 'done') && (
        <>
          {t.status === 'done' && t.champion && (
            <p className="hm6c-banner won"><Trophy size={20} aria-hidden="true" /><span><b>{t.champion.me ? 'Вы чемпион недели' : `Чемпион: ${t.champion.name}`}</b>{t.champion.me && t.my?.prize ? `Приз +${money(t.my.prize)} ₳` : 'Турнир завершён'}</span></p>
          )}
          {t.my && !(t.status === 'done' && t.champion?.me) && (
            <p className={`hm6c-banner ${t.my.alive ? 'live' : t.my.prize ? 'won' : 'out'}`}>
              <span>{t.my.alive
                ? <><b>Вы в турнире</b>Следующий матч: {t.my.next_at ? when(t.my.next_at) : 'ждёт соперника'} по Москве</>
                : t.status === 'done' || t.my.place
                  ? <><b>{placeText(t.my.place) || 'Турнир для вас окончен'}</b>{t.my.prize ? `Приз +${money(t.my.prize)} ₳` : 'Без приза в этот раз'}</>
                  : <><b>Вы выбыли</b>Призы выдаются, когда закончится финал</>}</span>
            </p>
          )}
          {!t.my && <p className="hm6c-note">Ваш клуб в этом турнире не участвует. Сетку и результаты видят все.</p>}
          <TournamentBracket t={t} />
          <p className="hm6c-legend"><i className="mine" />ваш матч<i className="won" />прошёл дальше<i className="lost" />выбыл</p>
        </>
      )}

      <div className="hm6c-prizes">
        <h3 className="hm6c-kicker">Призы недели · фонд {money(data.pool)} ₳</h3>
        <ul>{data.prizes.map(p => <li key={p.place}><span>{p.place}</span><b className="hk-num">{money(p.coins)}</b></li>)}</ul>
        <p className="hm6c-note">Участие бесплатное. Нужно не меньше {data.rules.min} клубов. Каждая пара играет один матч: победитель идёт дальше, ничьих нет. Если клубов не хватает до полной сетки, часть проходит первый круг без игры по жребию.</p>
      </div>

      {data.previous && (
        <div className="hm6c-prevcup">
          <h3 className="hm6c-kicker">Прошлая неделя</h3>
          {data.previous.status === 'cancelled'
            ? <p className="hm6c-note">Турнир не состоялся: записалось {data.previous.entrants} из {data.previous.min_entrants}.</p>
            : <p className="hm6c-prevline"><CrestOf c={data.previous.champion?.crest} size={26} /><span><b>{data.previous.champion?.name}</b><small>чемпион · участников: {data.previous.entrants}</small></span>
              {data.previous.my?.place && <em>{placeText(data.previous.my.place)}{data.previous.my.prize ? ` · +${money(data.previous.my.prize)}` : ''}</em>}</p>}
        </div>
      )}
    </section>
  );
}
