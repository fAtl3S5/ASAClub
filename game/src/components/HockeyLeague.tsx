import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { perkApi, seasonApi, type PerkPackInfo, type ClubCrest, type HockeyPlayer, type LeagueGame, type LeagueState, type LeagueStrength, type Listing, type PackInfo } from '../api/hockey';
import { Crest } from './HockeyCrest';
import { flyCoins, haptic } from './HockeyMotion';
import { sfx } from './HockeySound';
import { POSITION_LABEL, SortPicker, displayName, money, useReducedMotion } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { PackFace, PackOpening } from './PackOpening';
import { usePerkCatalog } from './HockeyPerks';

const RU_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
// "2026-10-28" → "28 окт". Parsed by hand so the date does not shift with the time zone.
export const dayLabel = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(d)} ${RU_MONTHS[Number(m) - 1]}`;
};
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const errText = (e: unknown) => (e as Error).message || 'Что-то пошло не так. Попробуйте ещё раз.';
const TIER_LABEL: Record<string, string> = { common: 'Обычная', rare: 'Редкая', epic: 'Эпическая', legend: 'Легендарная' };
const TIER_ORDER = ['common', 'rare', 'epic', 'legend'];
const STAGE_LABEL: Record<string, string> = { regular: 'Регулярный чемпионат', playoffs: 'Плей-офф', finished: 'Сезон завершён' };

export function CrestOf({ c, size }: { c?: ClubCrest; size: number }) {
  const [failed, setFailed] = useState(false);
  if (!c) return <span className="hut-crest-blank" style={{ width: size, height: size }} />;
  if (c.logo && !failed) {
    return <img className="hut-crest-logo" src={c.logo} alt="" width={Math.round(size * 1.16)} height={Math.round(size * 1.16)} decoding="async" onError={() => setFailed(true)} />;
  }
  return <Crest emblem={c.emblem} crest={c.crest} color1={c.color1_hex} color2={c.color2_hex} size={size} initials={c.initials} />;
}
const LEAGUE_TAG: Record<string, string> = { KHL: 'КХЛ', NHL: 'НХЛ' };

// one played game: the opponent's crest, the score, win or loss
function ResultChip({ g }: { g: LeagueGame }) {
  const [me, them] = g.score ?? [0, 0];
  return (
    <li className={`hut-result ${g.won ? 'w' : 'l'}`} aria-label={`${g.won ? 'Победа' : 'Поражение'} ${me}:${them}${g.ot ? ' в овертайме или по буллитам' : ''}, ${g.home ? 'дома' : 'в гостях'} против ${g.opponent}`}>
      <CrestOf c={g.opp_crest} size={34} />
      <b className="hk-num">{me}:{them}</b>
      <span>{g.won ? 'В' : 'П'}{g.ot ? ' ОТ' : ''}</span>
    </li>
  );
}

// The game just played, shown like the end of a broadcast: the crests come in, the goals go up one by one on the
// board, then the result and the coins. A tap anywhere skips to the end; «Дальше» closes it.
export type RevealGoal = { side: 'me' | 'them'; minute?: number; scorer?: string; assist?: string | null };
export type RevealReward = { label: string; value: string; tone?: 'gold' | 'green' | 'violet' };

export function MatchReveal({ g, crest, name, earned, onClose, extra, goalsDetail, rewards, instant }: {
  g: LeagueGame; crest?: ClubCrest; name: string; earned: number; onClose: () => void; extra?: string;
  goalsDetail?: RevealGoal[];   // who scored, in order; without it the goals alternate and have no names
  rewards?: RevealReward[];     // shown one by one at the end (coins, XP, rating)
  instant?: boolean;            // the match was just watched period by period: the result at once, no replay of the goals
}) {
  const reduced = useReducedMotion();
  const coinsRef = useRef<HTMLParagraphElement>(null);
  const [me, them] = g.score ?? [0, 0];
  const goals = useMemo<RevealGoal[]>(() => {
    const given = goalsDetail?.filter(x => x.side === 'me').length === me && goalsDetail?.filter(x => x.side === 'them').length === them ? goalsDetail : null;
    if (given) return given;
    const out: RevealGoal[] = [];
    let a = 0, b = 0;
    while (a < me || b < them) {
      if (a < me && (b >= them || (a + b) % 2 === 0)) { out.push({ side: 'me' }); a += 1; } else { out.push({ side: 'them' }); b += 1; }
    }
    return out;
  }, [me, them, goalsDetail]);
  const [step, setStep] = useState(reduced || instant ? goals.length : 0);
  useEffect(() => {
    if (step >= goals.length) return undefined;
    const t = window.setTimeout(() => { setStep(n => n + 1); sfx.goal(goals[step].side === 'me'); haptic(goals[step].side === 'me' ? 'medium' : 'light'); }, step === 0 ? 1400 : 1500);
    return () => window.clearTimeout(t);
  }, [step, goals.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const shown = goals.slice(0, step);
  const a = shown.filter(x => x.side === 'me').length, b = shown.length - a;
  const done = step >= goals.length;
  const lastGoal = step > 0 ? goals[step - 1] : null;
  const last = lastGoal?.side ?? null;
  const next = !done ? goals[step] : null;   // the puck heads for the net that is about to be scored on
  const style = { '--home': crest?.color1_hex ?? '#2f69e5', '--away': g.opp_crest?.color1_hex ?? '#d8343f' } as CSSProperties;
  return (
    <div className={`hut-reveal${done ? ' done' : ''}${done ? (g.won ? ' won' : ' lost') : ''}`} role="dialog" aria-modal="true" aria-label="Итог матча"
      style={style} onClick={() => setStep(goals.length)}>
      <div className="hut-reveal-light" aria-hidden="true" />
      <p className="hut-reveal-round">{g.round}. {g.home ? 'Дома' : 'В гостях'}</p>
      <div className={`hut-reveal-rink${done ? ' done' : ''}`} aria-hidden="true" data-to={next?.side ?? ''} key={`rink${step}`}>
        <i className="c" /><i className="l" /><i className="r" /><i className="net l" /><i className="net r" />
        <span className="stick me" /><span className="stick them" /><span className="puck" />
      </div>
      <div className="hut-reveal-board">
        <div className="hut-reveal-side me"><CrestOf c={crest} size={84} /><strong>{name}</strong></div>
        <div className="hut-reveal-score" aria-live="polite" aria-label={`Счёт ${a}:${b}`}>
          <b key={`a${a}`} className={`hk-num${last === 'me' ? ' pop' : ''}`}>{a}</b>
          <span>:</span>
          <b key={`b${b}`} className={`hk-num${last === 'them' ? ' pop' : ''}`}>{b}</b>
        </div>
        <div className="hut-reveal-side them"><CrestOf c={g.opp_crest} size={84} /><strong>{g.opponent}</strong></div>
      </div>
      {last && !done && (
        <div key={step} className={`hut-reveal-goal ${last}`} aria-hidden="true">
          <p>Гол!{lastGoal?.scorer ? ` ${lastGoal.scorer}` : ''}</p>
          {lastGoal?.assist && <small>передача: {lastGoal.assist}</small>}
        </div>
      )}
      {done && goals.some(x => x.scorer) && (
        <ul className="hut-reveal-goals" aria-label="Авторы голов">
          {goals.map((x, i) => <li key={i} className={x.side}><span>{x.minute != null ? (x.minute > 60 ? 'ОТ' : `${x.minute}'`) : ''}</span><b>{x.scorer}</b></li>)}
        </ul>
      )}
      {done && (
        <div className="hut-reveal-end">
          <p className="hut-reveal-result">{g.won ? 'Победа' : 'Поражение'}</p>
          {g.ot && <p className="hut-reveal-ot">в овертайме или по буллитам</p>}
          {extra && <p className="hut-reveal-ot">{extra}</p>}
          {earned > 0 && <p className="hut-reveal-coins" ref={coinsRef}>+<span className="hk-num">{money(earned)}</span> ₳</p>}
          {rewards && rewards.length > 0 && (
            <ul className="hut-reveal-rewards">
              {rewards.map((r, i) => <li key={r.label} className={r.tone ?? 'gold'} style={{ animationDelay: `${0.25 + i * 0.18}s` }}><b className="hk-num">{r.value}</b><span>{r.label}</span></li>)}
            </ul>
          )}
          <button type="button" className="hk-btn primary" onClick={e => { e.stopPropagation(); flyCoins(coinsRef.current, Math.round(earned / 15) + 4); onClose(); }}>Дальше</button>
        </div>
      )}
    </div>
  );
}

const STRENGTH: [keyof LeagueStrength, string][] = [['attack', 'Атака'], ['defense', 'Защита'], ['goalie', 'Вратарь']];
// The next game as a broadcast card: the two crests face each other in their colours, the lines compare the squads.
export function MatchCard({ g, me, crest, name, strength, place, when, sideLine }: {
  g: LeagueGame; me: string; crest?: ClubCrest; name?: string; strength: LeagueStrength; place: number; when?: string; sideLine?: string;
}) {
  const opp = g.opp_strength;
  const style = {
    '--home': crest?.color1_hex ?? '#2f69e5', '--away': g.opp_crest?.color1_hex ?? '#d8343f',
  } as CSSProperties;
  return (
    <article className="hut-match" style={style} aria-label={`${when ?? `Следующий матч: ${dayLabel(g.play_on)}`}, ${g.home ? 'дома' : 'в гостях'} против ${g.opponent}`}>
      <header className="hut-match-top">
        <span>{g.round}</span>
        <strong>{when ?? dayLabel(g.play_on)}</strong>
        <span className={`hut-match-where ${g.home ? 'home' : 'away'}`}>{g.home ? 'Дома' : 'В гостях'}</span>
      </header>
      <div className="hut-match-face">
        <div className="hut-match-side">
          <CrestOf c={crest} size={88} />
          <strong>{name ?? me}</strong>
          <span>{sideLine ?? `${place}-е место`}</span>
        </div>
        <span className="hut-match-vs" aria-hidden="true">VS</span>
        <div className="hut-match-side">
          <CrestOf c={g.opp_crest} size={88} />
          <strong>{g.opponent}</strong>
          {g.opp_place ? <span>{g.opp_place}-е место</span> : null}
        </div>
      </div>
      {opp && (
        <ul className="hut-match-lines" aria-label="Сила составов">
          {STRENGTH.map(([k, label]) => {
            const a = strength[k], b = opp[k], sum = Math.max(1, a + b);
            return (
              <li key={k}>
                <b className={`hk-num${a >= b ? ' lead' : ''}`}>{a}</b>
                <span className="hut-match-bar"><i className="h" style={{ width: `${(a / sum) * 100}%` }} /><i className="a" style={{ width: `${(b / sum) * 100}%` }} /></span>
                <b className={`hk-num${b > a ? ' lead' : ''}`}>{b}</b>
                <small>{label}</small>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

// ---- season: the division table, next game, results, playoff bracket ----
export function LeagueBlock({ onChanged, onNavigate }: {
  onChanged?: () => void; onNavigate?: (tab: 'squad' | 'club') => void;
}) {
  const [data, setData] = useState<LeagueState | null>(null);
  const [error, setError] = useState('');
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    let alive = true;
    seasonApi.league()
      .then(d => { if (!alive) return; setData(d); setError(''); if (d.earned > 0) { onChanged?.(); setReveal(true); } })
      .catch(e => { if (alive) setError(errText(e)); });
    return () => { alive = false; };
    // loads once each time the section opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data) {
    return (
      <section className="hk-section" aria-label="Сезон">
        <h2 className="hk-h2">Сезон</h2>
        {error ? <p className="hk-error" role="alert">{error}</p> : <p className="hk-meta">Загружаем таблицу…</p>}
      </section>
    );
  }

  if (data.status === 'no_club') {
    return (
      <section className="hk-section" aria-label="Сезон">
        <h2 className="hk-h2">Сезон ещё не начался</h2>
        <p className="hk-meta">Сначала создайте клуб. Клубы игроков делят на дивизионы, и каждый играет за свой клуб.</p>
        {onNavigate && <button className="hk-btn primary wide" style={{ marginTop: 12 }} onClick={() => onNavigate('club')}>Создать клуб</button>}
      </section>
    );
  }

  if (data.status === 'waiting') {
    return (
      <section className="hk-section" aria-label="Сезон">
        <h2 className="hk-h2">Ждём соперников</h2>
        <p className="hk-meta">Сезон начнётся, когда зарегистрируется хотя бы {data.need} клуба. Сейчас клубов: {data.clubs}.</p>
      </section>
    );
  }

  if (data.status === 'not_in_season') {
    return (
      <section className="hk-section" aria-label="Сезон">
        <h2 className="hk-h2">Сезон {data.season.no}</h2>
        <p className="hk-meta">{data.message}</p>
      </section>
    );
  }

  const { season, division, my } = data;
  const fresh = my.games.filter(g => g.played);
  const mine = division.table.find(r => r.is_me);
  const champion = division.champion;
  const headline = division.status === 'regular'
    ? `Тур ${division.regular_played} из ${division.regular_total}`
    : division.status === 'playoffs' ? 'Плей-офф'
      : champion && mine && champion === mine.name ? 'Вы чемпионы!' : champion ? `Чемпион: ${champion}` : 'Сезон завершён';
  const recent = my.games.filter(g => g.played).slice(-5).reverse();
  const spots = division.status === 'regular' ? division.playoff_spots ?? 0 : 0;
  const next = my.next_game;

  return (
    <section className="hk-section" aria-label="Сезон">
      {reveal && fresh.length > 0 && (
        <MatchReveal g={fresh[fresh.length - 1]} crest={my.crest} name={my.name ?? mine?.name ?? ''} earned={data.earned}
          onClose={() => setReveal(false)} />
      )}
      <div className="hk-league-head">
        <div className="hk-league-title">
          <span className="hut-season-kicker">Сезон {season.no}. {STAGE_LABEL[division.status]}</span>
          <h2 className="hk-h2">{division.name}</h2>
          <p className="hk-meta">{headline}. Одна игра в день, результаты появляются при открытии.</p>
        </div>
        <span className="hk-place"><b className="hk-num">{my.place}</b><small>место</small></span>
        {division.status === 'regular' && division.regular_total > 0 && (
          <span className="hut-season-progress" role="progressbar" aria-label="Пройдено туров"
            aria-valuemin={0} aria-valuemax={division.regular_total} aria-valuenow={division.regular_played}>
            <i style={{ width: `${Math.round((division.regular_played / division.regular_total) * 100)}%` }} />
          </span>
        )}
      </div>

      {data.earned > 0 && <p className="hk-status ok" role="status">+{data.earned} ₳ за результаты</p>}

      {next
        ? <MatchCard g={next} me={mine?.name ?? ''} crest={my.crest} name={my.name} strength={data.strength} place={my.place} />
        : (
          <div className="hk-league-next">
            <p>{division.status === 'playoffs' ? 'Серии плей-офф продолжаются, по одной игре в день.' : 'Все игры регулярного чемпионата сыграны.'}</p>
          </div>
        )}
      {recent.length > 0 && (
        <div className="hut-results-wrap">
          <h3 className="hut-obj-sub">Результаты</h3>
          <ol className="hut-results" aria-label="Последние результаты">
            {recent.map((g, i) => <ResultChip key={i} g={g} />)}
          </ol>
        </div>
      )}

      <div className="hk-table-wrap">
        <table className="hk-table">
          <caption className="hk-sr">Турнирная таблица дивизиона</caption>
          <thead>
            <tr><th scope="col">#</th><th scope="col" className="name">Клуб</th><th scope="col">И</th><th scope="col">В</th><th scope="col">П</th><th scope="col">Очки</th></tr>
          </thead>
          <tbody>
            {division.table.map(r => (
              <tr key={r.idx} className={`${r.is_me ? 'me' : ''}${spots && r.place === spots ? ' cut' : ''}`}>
                <td className={r.place <= 3 ? `top top${r.place}` : undefined}>{r.place}</td>
                <td className="name">
                  <span className="hut-row-club">
                    <CrestOf c={r.crest} size={34} />
                    <span>
                      <span className="hut-row-name">{r.name}{r.real && r.crest?.league && <small className="hut-league-tag">{LEAGUE_TAG[r.crest.league] ?? r.crest.league}</small>}</span>
                      {r.form && r.form.length > 0 && (
                        <span className="hut-form" aria-label={`Последние игры: ${r.form.map(x => (x === 'w' ? 'победа' : 'поражение')).join(', ')}`}>
                          {r.form.map((x, i) => <i key={i} className={x} />)}
                        </span>
                      )}
                    </span>
                  </span>
                </td>
                <td>{r.played}</td>
                <td>{r.wins}</td>
                <td>{r.losses + r.otl}</td>
                <td className="pts">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {spots > 0 && <p className="hut-table-legend"><i aria-hidden="true" /> Первые {spots} выходят в плей-офф</p>}
      </div>

      {division.playoff.length > 0 && (
        <div className="hk-bracket" aria-label="Плей-офф">
          <h3 className="hk-h3">Плей-офф, серии до трёх побед</h3>
          {division.playoff.map(round => (
            <div key={round.round} className="hk-bracket-round">
              <p className="hk-meta">{round.name}</p>
              {round.series.map((s, i) => (
                <div key={i} className={`hk-series ${s.a.me || s.b.me ? 'me' : ''}`}>
                  <span className={`hut-series-side${s.winner === s.a.name ? ' win' : ''}`}><CrestOf c={s.a.crest} size={30} />{s.a.name}</span>
                  <span className="hk-num">{s.a.wins}:{s.b.wins}</span>
                  <span className={`hut-series-side b${s.winner === s.b.name ? ' win' : ''}`}>{s.b.name}<CrestOf c={s.b.crest} size={30} /></span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---- packs: buy and open with the animation ----
export function PacksBlock({ onChanged }: { onChanged?: () => void }) {
  const [packs, setPacks] = useState<PackInfo[]>([]);
  const [perkPacks, setPerkPacks] = useState<PerkPackInfo[]>([]);
  const [opening, setOpening] = useState<PackInfo | null>(null);
  const [openingPerks, setOpeningPerks] = useState<PerkPackInfo | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    seasonApi.packs().then(setPacks).catch(e => setError(errText(e)));
    perkApi.packs().then(setPerkPacks).catch(() => setPerkPacks([]));  // the player packs still show without it
  }, []);

  return (
    <section className="hk-section" aria-label="Паки игроков">
      <h2 className="hk-h2">Паки</h2>
      <p className="hk-meta">Повтор игрока превращается в монеты: 15% его цены. Повтор перка остаётся в запасе.</p>
      {error && <p className="hk-error" role="alert">{error}</p>}

      <div className="hk-pack-grid">
        {packs.map(p => (
          <article key={p.id} className={`hk-pack-card hut-pack${p.first_card_odds ? ' premium' : ''}`}>
            <div className="hut-pack-mini" aria-hidden="true">
              <span className={`po-pack mini${p.first_card_odds ? ' premium' : ''}`}><PackFace name={p.name} premium={!!p.first_card_odds} cards={p.cards} /></span>
            </div>
            <div className="hut-pack-info">
              <h3 className="hk-h3">{p.name}</h3>
              <ul className="hut-odds" aria-label={`Шансы: ${p.name}`}>
                {TIER_ORDER.filter(t => p.odds[t]).map(t => (
                  <li key={t} className={`odds-${t}`}><span>{TIER_LABEL[t]}</span><b className="hk-num">{pct(p.odds[t])}</b></li>
                ))}
              </ul>
              {p.first_card_odds && <p className="hut-pack-note">Первая карта эпическая или легендарная</p>}
              <button className="hk-btn primary hut-pack-buy" onClick={() => setOpening(p)}>
                Открыть <small>{money(p.price)} ₳</small>
              </button>
            </div>
          </article>
        ))}
        {perkPacks.map(p => (
          <article key={`perk-${p.id}`} className="hk-pack-card hut-pack perk">
            <div className="hut-pack-mini" aria-hidden="true">
              <span className="po-pack mini perk"><PackFace name={p.name} premium={false} cards={p.perks} perks /></span>
            </div>
            <div className="hut-pack-info">
              <h3 className="hk-h3">{p.name}</h3>
              <ul className="hut-odds" aria-label={`Шансы: ${p.name}`}>
                <li className="odds-perk-standard"><span>Обычный</span><b className="hk-num">{pct(p.odds.standard)}</b></li>
                <li className="odds-perk-elite"><span>Элитный</span><b className="hk-num">{pct(p.odds.elite)}</b></li>
              </ul>
              <p className="hut-pack-note perk">Только перки, I уровень. Повтор остаётся в запасе</p>
              <button className="hk-btn primary hut-pack-buy" onClick={() => setOpeningPerks(p)}>
                Открыть <small>{money(p.price)} ₳</small>
              </button>
            </div>
          </article>
        ))}
      </div>

      {openingPerks && (
        <PackOpening packId={openingPerks.id} packName={openingPerks.name} premium={false} cards={openingPerks.perks} perks price={openingPerks.price}
          onResult={onChanged} onClose={() => { setOpeningPerks(null); onChanged?.(); }} />
      )}
      {opening && (
        <PackOpening packId={opening.id} packName={opening.name} premium={opening.id !== 'basic'} cards={opening.cards} price={opening.price}
          onResult={onChanged} onClose={() => { setOpening(null); onChanged?.(); }} />
      )}
    </section>
  );
}

// ---- market: list your players, buy from other users ----
// time left on an auction, in words that fit a tile
const timeLeft = (ends?: string | null) => {
  if (!ends) return '';
  const ms = new Date(ends).getTime() - Date.now();
  if (ms <= 0) return 'завершается';
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m} мин`;
};
const BUY_SORTS = [['price', 'дешёвые'], ['ovr', 'сильные'], ['new', 'новые']] as const;
const AUCTION_SORTS = [['ending', 'скоро конец'], ['price', 'дешёвые'], ['ovr', 'сильные'], ['new', 'новые']] as const;
type MarketSort = 'price' | 'ovr' | 'new' | 'ending';

export function MarketBlock({ owned, coins, onChanged }: {
  owned: HockeyPlayer[]; coins: number; onChanged?: () => void;
}) {
  const [tab, setTab] = useState<'buy' | 'auction' | 'sell'>('buy');
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick(n => n + 1), 30000); return () => window.clearInterval(t); }, []);
  const [myBids, setMyBids] = useState<Listing[]>([]);
  const [sellKind, setSellKind] = useState<'fixed' | 'auction'>('fixed');
  const [hours, setHours] = useState(12);
  const perkCatalog = usePerkCatalog();
  const perkLine = (p: HockeyPlayer) => (p.perks?.length
    ? `Перки: ${p.perks.map(x => `${perkCatalog[x.perk_id]?.name ?? x.perk_id} ${['', 'I', 'II', 'III'][x.level]}`).join(', ')}`
    : '');
  const [items, setItems] = useState<Listing[]>([]);
  const [position, setPosition] = useState<'' | 'F' | 'D' | 'G'>('');
  const [sort, setSort] = useState<MarketSort>('price');
  const [total, setTotal] = useState(0);
  const [mine, setMine] = useState<Listing[]>([]);
  const [pick, setPick] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadMarket = async (append = false) => {
    try {
      const r = await seasonApi.market({ offset: append ? items.length : 0, position, sort, kind: tab === 'auction' ? 'auction' : 'fixed' });
      setItems(prev => (append ? [...prev, ...r.items] : r.items));
      setTotal(r.total);
    } catch (e) { setError(errText(e)); }
  };
  const loadMine = async () => {
    try {
      const [m, b] = await Promise.all([seasonApi.market({ mine: true, limit: 100 }), seasonApi.market({ bids: true, limit: 100 })]);
      setMine(m.items); setMyBids(b.items);
    } catch (e) { setError(errText(e)); }
  };

  useEffect(() => { void loadMine(); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== 'sell') void loadMarket(); }, [position, sort, tab]);
  const pickTab = (t: 'buy' | 'auction' | 'sell') => {
    setTab(t); setItems([]); setMsg(''); setError('');
    if (t === 'auction') setSort('ending'); else if (sort === 'ending') setSort('price');
  };

  const run = async (fn: () => Promise<string>) => {
    if (busy) return;
    setBusy(true); setError(''); setMsg('');
    try {
      setMsg(await fn());
      await Promise.all([loadMarket(), loadMine()]);
      onChanged?.();
    } catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };

  const selected = owned.find(p => p.id === pick) ?? owned[0];
  // the server only takes prices inside the card's own range (a share of its catalogue price); older servers send none
  const bounds = (selected as (HockeyPlayer & { market?: { min?: number; max?: number; hint?: number } }) | undefined)?.market;
  const minPrice = bounds?.min ?? 5, maxPrice = bounds?.max ?? 50000;
  const suggested = selected ? Math.min(maxPrice, Math.max(minPrice, bounds?.hint ?? selected.price ?? 10)) : 0;
  const priceNum = Number(price || suggested);
  const fee = Math.round(priceNum * 0.08);

  const buy = (l: Listing) => run(async () => {
    const r = await seasonApi.buyListing(l.id);
    return `Куплен ${displayName(l.player)} за ${money(r.price)} ₳.`;
  });
  const cancel = (l: Listing) => run(async () => {
    await seasonApi.cancelListing(l.id);
    return `Лот снят: ${displayName(l.player)}.`;
  });
  const list = () => {
    if (!selected) return;
    void run(async () => {
      await seasonApi.list(selected.id, priceNum, sellKind, hours);
      setPrice('');
      return sellKind === 'auction'
        ? `${displayName(selected)} на аукционе: старт ${priceNum} ₳, ${hours} ч.`
        : `${displayName(selected)} выставлен за ${priceNum} ₳.`;
    });
  };
  const bid = (l: Listing) => run(async () => {
    const amount = l.min_bid ?? l.price;
    await seasonApi.bid(l.id, amount);
    haptic('medium');
    return `Ставка ${money(amount)} ₳ на ${displayName(l.player)}. Монеты вернутся, если вас перебьют.`;
  });
  const lotTile = (l: Listing) => {
    const auction = l.kind === 'auction';
    const top = auction ? (l.bid ?? l.price) : l.price;
    return (
      <li key={l.id} className={`hut-lot-tile${auction ? ' auction' : ''}${l.leader_is_me ? ' leading' : ''}`}>
        <PlayerCard p={{ ...l.player, owned: true }} size="md" />
        {perkLine(l.player) && <span className="hut-lot-perks">{perkLine(l.player)}</span>}
        {auction && (
          <span className="hut-lot-auction">
            <span className="hut-lot-timer">{timeLeft(l.ends_at)}</span>
            <span>{l.bids ? `${l.bids} ${l.bids === 1 ? 'ставка' : l.bids < 5 ? 'ставки' : 'ставок'}` : 'без ставок'}</span>
            {l.leader_is_me && <b className="hut-lot-lead">Вы лидируете</b>}
          </span>
        )}
        <span className="hk-num hut-lot-price">{auction && !l.bid && <small>старт </small>}{money(top)} ₳</span>
        {l.seller_is_me
          ? <button className="hk-btn line" disabled={busy || (auction && !!l.bids)} onClick={() => void cancel(l)}>{auction && l.bids ? 'Идут торги' : 'Снять'}</button>
          : auction
            ? <button className="hk-btn primary" disabled={busy || l.leader_is_me || coins < (l.min_bid ?? l.price)} onClick={() => void bid(l)}
                aria-label={`Ставка ${money(l.min_bid ?? l.price)} ₳ на ${displayName(l.player)}`}>
                {l.leader_is_me ? 'Ваша ставка' : <>Ставка <small>{money(l.min_bid ?? l.price)} ₳</small></>}
              </button>
            : <button className="hk-btn primary" disabled={busy || coins < l.price} onClick={() => void buy(l)}
                aria-label={`Купить ${displayName(l.player)} за ${money(l.price)} ₳`}>Купить</button>}
      </li>
    );
  };

  return (
    <section className="hk-section" aria-label="Рынок игроков">
      <h2 className="hk-h2">Рынок игроков</h2>
      <p className="hk-meta">Покупайте карточки у других атлетов, торгуйтесь на аукционах и продавайте своих. Уровень и перки карточки переходят к покупателю. Комиссия 8%. Монеты: <span className="hk-num">{money(coins)}</span> ₳</p>
      {error && <p className="hk-error" role="alert">{error}</p>}
      {msg && <p className="hk-status ok" role="status">{msg}</p>}

      <div className="hk-choices hut-segment" role="group" aria-label="Рынок">
        <button type="button" className="hk-choice" aria-pressed={tab === 'buy'} onClick={() => pickTab('buy')}>Купить</button>
        <button type="button" className="hk-choice" aria-pressed={tab === 'auction'} onClick={() => pickTab('auction')}>Аукцион</button>
        <button type="button" className="hk-choice" aria-pressed={tab === 'sell'} onClick={() => pickTab('sell')}>Продать</button>
      </div>

      {tab === 'auction' && myBids.length > 0 && (
        <div className="hut-mybids">
          <h3 className="hk-h3">Мои ставки</h3>
          <ul className="hut-lots" aria-label="Мои ставки">{myBids.map(lotTile)}</ul>
        </div>
      )}

      {tab !== 'sell' && (
        <div className="hut-market">
          <div className="hut-market-bar">
            <div className="hut-slot-chips" role="group" aria-label="Позиция">
              {([['', 'Все'], ['F', 'Нападающие'], ['D', 'Защитники'], ['G', 'Вратари']] as const).map(([id, label]) => (
                <button key={id || 'all'} type="button" aria-pressed={position === id} onClick={() => setPosition(id)}>{label}</button>
              ))}
            </div>
            <SortPicker label="Сначала" value={sort} options={tab === 'auction' ? AUCTION_SORTS : BUY_SORTS} onChange={v => setSort(v as MarketSort)} />
          </div>
          {items.length === 0 && <p className="hk-empty">{tab === 'auction'
            ? 'Сейчас нет аукционов. Выставьте свою карточку — пусть атлеты поторгуются.'
            : position ? 'На эту позицию сейчас нет предложений.' : 'Пока нет предложений. Выставьте своего игрока.'}</p>}
          <ul className="hut-lots" aria-label={tab === 'auction' ? 'Аукционы' : 'Предложения'}>
            {items.map(lotTile)}
          </ul>
          {items.length < total && (
            <button className="hk-btn line wide" style={{ marginTop: 10 }} disabled={busy} onClick={() => void loadMarket(true)}>
              Показать ещё
            </button>
          )}
        </div>
      )}

      {tab === 'sell' && (
        <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
          {owned.length === 0
            ? <p className="hk-empty">Нет игроков для продажи. Игроки из состава сначала уберите в резерв или со льда.</p>
            : (
              <div className="hk-sell-form">
                {selected && (
                  <div className="hut-sell-preview">
                    <span className="hut-lot-card"><PlayerCard p={selected} size="xs" /></span>
                    <div>
                      <strong>{displayName(selected)}</strong>
                      <span className="hk-meta">Цена в каталоге: {money(selected.price ?? 0)} ₳</span>
                    </div>
                  </div>
                )}
                <label className="hk-meta" htmlFor="hk-sell-player">Игрок</label>
                <select id="hk-sell-player" className="hk-search" value={selected?.id ?? ''} onChange={e => setPick(e.target.value)}>
                  {owned.map(p => <option key={p.id} value={p.id}>{displayName(p)} · {p.ovr ?? '—'} OVR</option>)}
                </select>
                <div className="hut-slot-chips" role="group" aria-label="Как продать">
                  <button type="button" aria-pressed={sellKind === 'fixed'} onClick={() => setSellKind('fixed')}>За фиксированную цену</button>
                  <button type="button" aria-pressed={sellKind === 'auction'} onClick={() => setSellKind('auction')}>Аукцион</button>
                </div>
                {sellKind === 'auction' && (
                  <div className="hut-slot-chips" role="group" aria-label="Длительность аукциона">
                    {[6, 12, 24].map(h => <button key={h} type="button" aria-pressed={hours === h} onClick={() => setHours(h)}>{h} ч</button>)}
                  </div>
                )}
                <label className="hk-meta" htmlFor="hk-sell-price">{sellKind === 'auction' ? 'Стартовая цена' : 'Цена'}, ₳ (от {money(minPrice)} до {money(maxPrice)}). Подсказка: {suggested} ₳</label>
                <input id="hk-sell-price" className="hk-search" type="number" inputMode="numeric" min={minPrice} max={maxPrice}
                  placeholder={String(suggested)} value={price} onChange={e => setPrice(e.target.value)} />
                <p className="hut-sell-sum">{sellKind === 'auction' ? 'Минимум получите' : 'Вы получите'} <b className="hk-num">{money(priceNum - fee)} ₳</b><span className="hk-meta">комиссия {money(fee)} ₳</span></p>
                <button className="hk-btn primary wide" disabled={busy || !selected || priceNum < minPrice || priceNum > maxPrice} onClick={list}>
                  {sellKind === 'auction' ? 'Начать аукцион' : 'Выставить на продажу'}
                </button>
              </div>
            )}

          {mine.length > 0 && (
            <div>
              <h3 className="hk-h3">Ваши лоты</h3>
              {mine.map(l => (
                <div key={l.id} className="hk-market-row hut-lot">
                  <span className="hut-lot-card"><PlayerCard p={l.player} size="xs" /></span>
                  <div className="hk-market-who">
                    <strong>{displayName(l.player)}</strong>
                    <span className="hk-meta">{l.kind === 'auction'
                      ? `Аукцион · ${timeLeft(l.ends_at)} · ${l.bids ? `ставка ${money(l.bid ?? 0)} ₳` : 'без ставок'}`
                      : `Вы получите ${money(l.net)} ₳`}</span>
                    <span className="hk-num hut-lot-price">{money(l.bid ?? l.price)} ₳</span>
                  </div>
                  <button className="hk-btn line" disabled={busy || (l.kind === 'auction' && !!l.bids)} onClick={() => void cancel(l)}>
                    {l.kind === 'auction' && l.bids ? 'Торги' : 'Снять'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
