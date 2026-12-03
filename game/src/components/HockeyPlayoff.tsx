import { useEffect, useState } from 'react';
import { CalendarClock, Check, Lock, Trophy, Zap } from 'lucide-react';
import { playoffApi, type PlayoffState, type PoMatch, type PoSeries, type Trophy as CupTrophy } from '../api/hockeyCompete';
import { Bracket, type BracketRound } from './HockeyBracket';
import { CrestOf, MatchReveal } from './HockeyLeague';
import { LevelUp, haptic } from './HockeyMotion';
import { flyCoins } from './CoinFlight';
import HutSheet from './HutSheet';
import { money } from './HockeyUi';
import '../hm6-compete.css';

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const plural = (n: number, one: string, few: string, many: string) =>
  `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`;
const dayMonth = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

// The Cups a club has won: one plate per season and league. Shown on the play-off screen and among the achievements.
export function CupShelf({ trophies, title = 'Кубки клуба' }: { trophies?: CupTrophy[]; title?: string }) {
  const [own, setOwn] = useState<CupTrophy[] | null>(trophies ?? null);
  useEffect(() => {
    if (trophies) { setOwn(trophies); return; }
    let alive = true;
    playoffApi.trophies().then(r => { if (alive) setOwn(r.trophies); }).catch(() => undefined);
    return () => { alive = false; };
  }, [trophies]);
  if (!own || own.length === 0) return null;
  return (
    <section className="hm6c-shelf" aria-label={title}>
      <h3 className="hm6c-kicker"><Trophy size={14} aria-hidden="true" /> {title}</h3>
      <ul>
        {own.map(t => (
          <li key={`${t.season}-${t.league}`}>
            <span className="hm6c-cup" aria-hidden="true"><Trophy size={22} /></span>
            <b>Кубок {t.league_short}</b>
            <small>{t.season_title}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SeriesSheet({ s, round, onClose }: { s: PoSeries; round: string; onClose: () => void }) {
  return (
    <HutSheet title={round} onClose={onClose}>
      <div className="hm6c-series">
        <div className="hm6c-series-top">
          <span><CrestOf c={s.a.crest} size={40} /><b>{s.a.name}</b><small>посев {s.a.seed}</small></span>
          <b className="hk-num hm6c-series-score">{s.wins[0]}:{s.wins[1]}</b>
          <span><CrestOf c={s.b.crest} size={40} /><b>{s.b.name}</b><small>посев {s.b.seed}</small></span>
        </div>
        {s.games.length === 0 ? <p className="hm6c-note">Серия ещё не началась.</p> : (
          <ol className="hm6c-series-games">
            {s.games.map((g, i) => (
              <li key={i}>
                <span>Матч {i + 1}</span>
                <small>дома {g.home === 'a' ? s.a.name : s.b.name}</small>
                <b className="hk-num">{g.score[0]}:{g.score[1]}{g.ot ? ' ОТ' : ''}</b>
              </li>
            ))}
          </ol>
        )}
      </div>
    </HutSheet>
  );
}

// The play-offs of the league the club stands in: when they open and what it takes to get in, then the bracket of
// eight, the next game of the club's series and what the run has brought.
export function PlayoffBlock({ onChanged, onLadder }: { onChanged?: () => void; onLadder?: () => void }) {
  const [data, setData] = useState<PlayoffState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<PoMatch | null>(null);
  const [party, setParty] = useState<{ title: string; level: string; line: string } | null>(null);
  const [open, setOpen] = useState<{ s: PoSeries; round: string } | null>(null);

  const load = () => playoffApi.get().then(setData).catch(e => setError(errText(e)));
  useEffect(() => { void load(); }, []);

  if (!data) {
    return (
      <section className="hk-section hm6c-card" aria-label="Плей-офф">
        <h2 className="hm6c-title">Плей-офф</h2>
        {error ? <p className="hk-error" role="alert">{error} <button type="button" className="hm5-retry" onClick={() => { setError(''); void load(); }}>Повторить</button></p>
          : <p className="hm6c-note">Загружаем сетку…</p>}
      </section>
    );
  }

  const run = data.playoff;
  const act = async (fn: () => Promise<PlayoffState & { match?: PoMatch }>) => {
    if (busy) return;
    setBusy(true); setError(''); haptic('medium');
    try {
      const r = await fn();
      setData(r);
      if (r.match) setReveal(r.match);
      onChanged?.();
    } catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };
  const closeReveal = () => {
    const m = reveal;
    setReveal(null);
    if (!m) return;
    if (m.earned) flyCoins(m.earned);
    if (m.outcome === 'won') setParty({ title: 'Кубок', level: `Кубок ${run?.league_short ?? ''}`, line: m.bonus ? `+${money(m.bonus)} ₳` : 'Чемпион плей-офф' });
    else if (m.series_over && m.series_won) setParty({ title: 'Серия взята', level: run?.next?.round_name ?? 'Дальше', line: 'Клуб идёт дальше по сетке' });
  };

  const rounds: BracketRound[] = run ? run.rounds.map(r => ({
    name: r.name, sub: `до ${r.need} побед`,
    ties: r.series.map(s => ({ a: s.a, b: s.b, score: s.wins, winner: s.winner, mine: s.mine, live: s.winner === null && s.games.length > 0,
      onOpen: () => setOpen({ s, round: r.name }) })),
  })) : [];
  const canPlay = !!run?.next && data.energy >= data.energy_cost && !busy;

  return (
    <section className="hk-section hm6c-card hm6c-playoff" aria-label="Плей-офф">
      {reveal && run && (
        <MatchReveal
          g={{ round: `${reveal.round_name} · матч ${reveal.game_no}`, play_on: '', home: reveal.home, opponent: reveal.opponent, played: true,
            score: reveal.score, won: reveal.won, ot: reveal.ot, opp_crest: reveal.opp_crest }}
          crest={data.me.crest} name={data.me.name} earned={reveal.earned}
          goalsDetail={reveal.goals.map(g => ({ side: g.side === 'me' ? 'me' : 'them', minute: g.minute, scorer: g.scorer, assist: g.assist }))}
          rewards={[{ label: 'серия', value: `${reveal.series[0]}:${reveal.series[1]}`, tone: 'green' },
            ...(reveal.bonus ? [{ label: 'приз', value: `+${money(reveal.bonus)}`, tone: 'gold' as const }] : []),
            ...(reveal.xp ? [{ label: 'XP', value: `+${reveal.xp}`, tone: 'violet' as const }] : [])]}
          extra={reveal.so ? 'По буллитам' : reveal.ot ? 'В овертайме' : undefined} onClose={closeReveal} />
      )}
      {party && <LevelUp title={party.title} level={party.level} line={party.line} metal="gold" onDone={() => setParty(null)} />}
      {open && <SeriesSheet s={open.s} round={open.round} onClose={() => setOpen(null)} />}

      <header className="hm6c-head">
        <span className="hm5-ico shield" aria-hidden="true"><Trophy size={24} /></span>
        <div>
          <span className="hm6c-kicker">{data.season_title}</span>
          <h2 className="hm6c-title">Плей-офф {run ? run.league_title : data.league.title}</h2>
        </div>
      </header>
      {error && <p className="hk-error" role="alert">{error}</p>}

      {!run && (
        <>
          <div className={`hm6c-gate${data.window.open ? ' open' : ''}`}>
            <CalendarClock size={22} aria-hidden="true" />
            {data.window.open
              ? <p><b>Плей-офф открыт</b><span>До конца сезона {plural(data.window.days_left, 'день', 'дня', 'дней')}</span></p>
              : <p><b>Откроется {dayMonth(data.window.opens_on)}</b><span>Через {plural(data.window.days_to_open, 'день', 'дня', 'дней')}: в последние {data.window.days} дней сезона</span></p>}
          </div>
          <ul className="hm6c-needs" aria-label="Что нужно, чтобы попасть в плей-офф">
            <li className={data.has_club ? 'ok' : undefined}>
              <i aria-hidden="true">{data.has_club ? <Check size={14} /> : <Lock size={12} />}</i>
              <span>Свой клуб</span><b>{data.has_club ? 'есть' : 'нет'}</b>
            </li>
            <li className={data.qualify.ok ? 'ok' : undefined}>
              <i aria-hidden="true">{data.qualify.ok ? <Check size={14} /> : <Lock size={12} />}</i>
              <span>Матчи лиги в этом сезоне</span><b className="hk-num">{Math.min(data.qualify.games, data.qualify.need)} / {data.qualify.need}</b>
              <span className="hm6c-bar" role="progressbar" aria-valuemin={0} aria-valuemax={data.qualify.need} aria-valuenow={Math.min(data.qualify.games, data.qualify.need)}>
                <i style={{ width: `${Math.min(100, (data.qualify.games / data.qualify.need) * 100)}%` }} /></span>
            </li>
            <li className={data.window.open ? 'ok' : undefined}>
              <i aria-hidden="true">{data.window.open ? <Check size={14} /> : <Lock size={12} />}</i>
              <span>Последние {data.window.days} дней сезона</span><b>{data.window.open ? 'идут' : `с ${dayMonth(data.window.opens_on)}`}</b>
            </li>
          </ul>
          {data.can_enter ? (
            <>
              <button type="button" className="hm6c-go" disabled={busy} onClick={() => void act(playoffApi.enter)}>
                {busy ? 'Составляем сетку…' : <>Выйти в плей-офф <small>{data.league.title}</small></>}
              </button>
              <p className="hm6c-note">Сетка составляется в лиге, где клуб стоит сейчас, один раз за сезон. Хотите Кубок лиги выше: сначала поднимитесь по лестнице.</p>
            </>
          ) : !data.qualify.ok && onLadder ? (
            <button type="button" className="hk-btn line wide hm6c-btn" onClick={onLadder}>Играть матчи лиги</button>
          ) : null}
          <div className="hm6c-how">
            <h3 className="hm6c-kicker">Как проходит</h3>
            <p className="hm6c-note">Восемь клубов: ваш и семь сильнейших клубов лиги, посев по силе состава. Каждый матч серии стоит {data.energy_cost} энергии, как обычный матч лиги. Дома начинает тот, кто посеян выше, дальше площадки чередуются.</p>
            <ol className="hm6c-format">
              {data.format.map(f => <li key={f.name}><b>{f.name === 'Четвертьфинал' ? '1/4 финала' : f.name}</b><span>до {Math.floor(f.best_of / 2) + 1} побед</span></li>)}
            </ol>
          </div>
        </>
      )}

      {run && (
        <>
          {run.status === 'won' && <p className="hm6c-banner won"><Trophy size={20} aria-hidden="true" /><span><b>Кубок {run.league_short} ваш</b>Приз +{money(run.reward)} ₳</span></p>}
          {run.status === 'out' && <p className="hm6c-banner out"><span><b>Сезон в плей-офф окончен</b>Стадия: {run.reached_name.toLowerCase()}{run.reward ? ` · приз +${money(run.reward)} ₳` : ''}</span></p>}
          <Bracket rounds={rounds} label="Сетка плей-офф"
            champion={run.champion ? <span><small>Обладатель Кубка</small><b>{run.champion.name}</b></span> : undefined} />
          <p className="hm6c-legend"><i className="mine" />ваша серия<i className="won" />прошёл дальше<i className="lost" />выбыл</p>

          {run.next && (
            <div className="hm6c-next">
              <span className="hm6c-kicker">{run.next.round_name} · матч {run.next.game_no} из {run.next.best_of} · {run.next.home ? 'дома' : 'в гостях'}</span>
              <div className="hm6c-next-row">
                <CrestOf c={data.me.crest} size={40} />
                <b className="hk-num hm6c-next-score" aria-label={`Счёт в серии ${run.next.series[0]}:${run.next.series[1]}`}>{run.next.series[0]}:{run.next.series[1]}</b>
                <CrestOf c={run.next.opponent.crest} size={40} />
              </div>
              <p className="hm6c-next-opp"><b>{run.next.opponent.name}</b><span>посев {run.next.opponent.seed} · атака {run.next.opponent.strength.attack} · защита {run.next.opponent.strength.defense} · вратарь {run.next.opponent.strength.goalie}</span></p>
              <span className="hut-ladder-energy" aria-label={`Энергия ${data.energy} из ${data.energy_max}`}>
                <Zap size={16} aria-hidden="true" />
                <span className="hut-ladder-energy-bar"><i style={{ width: `${(data.energy / data.energy_max) * 100}%` }} /></span>
                <b className="hk-num">{data.energy}</b>
              </span>
              <button type="button" className="hm6c-go" disabled={!canPlay} onClick={() => void act(playoffApi.play)}>
                {busy ? 'Матч идёт…' : data.energy < data.energy_cost ? 'Команда отдыхает' : <>Играть матч <small>−{data.energy_cost} энергии</small></>}
              </button>
              {data.energy < data.energy_cost && <p className="hm6c-note">Энергия восстанавливается каждый час. Серия подождёт до конца сезона.</p>}
            </div>
          )}
        </>
      )}

      <div className="hm6c-prizes">
        <h3 className="hm6c-kicker">Призы плей-офф · {run ? run.league_short : data.league.short}</h3>
        <ul>
          {data.prizes.map((p, i) => (
            <li key={p.stage} className={run && run.status !== 'active' && run.reached === i ? 'got' : undefined}>
              <span>{i === 0 ? 'Вылет в 1/4' : i === 1 ? 'Вышли в 1/2' : i === 2 ? 'Вышли в финал' : 'Кубок'}</span><b className="hk-num">{p.coins ? money(p.coins) : '—'}</b>
            </li>
          ))}
        </ul>
        <p className="hm6c-note">Приз один, за самую дальнюю стадию. Если сезон закончится раньше серии, приз придёт за стадию, до которой дошли.</p>
      </div>

      {data.previous && <p className="hm6c-note hm6c-prev">Прошлый плей-офф ({data.previous.season_title}, {data.previous.league_title}): {data.previous.status === 'won' ? 'Кубок' : data.previous.reached_name.toLowerCase()}
        {data.previous.status === 'closed' ? ', сезон закончился раньше серии' : ''}{data.previous.reward ? ` · +${money(data.previous.reward)} ₳` : ''}.</p>}
      <CupShelf trophies={data.trophies} />
    </section>
  );
}
