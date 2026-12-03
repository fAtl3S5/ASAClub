import { useEffect, useState } from 'react';
import { Check, Gem, ListOrdered, Lock, Trophy, Zap } from 'lucide-react';
import { ladderApi, type LadderMatch, type LadderPlayed, type LadderState } from '../api/hockey';
import type { NextExtra } from '../api/hockeyPlay';
import type { RevealGoal } from './HockeyLeague';
import { CrestOf, MatchReveal } from './HockeyLeague';
import { LevelUp, haptic } from './HockeyMotion';
import HockeyBroadcast from './HockeyBroadcast';
import HockeyMatchScreen, { MatchPortal } from './HockeyMatchScreen';
import { flyCoins } from './CoinFlight';
import { money, type NavigateFn } from './HockeyUi';
import { MatchAnalysis } from './HockeyNext';
import '../hm7-play.css';

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const days = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дня' : 'дней'}`;
const RESULT: Record<LadderMatch['result'], string> = { win: 'Победа', ot_win: 'Победа в ОТ', ot_loss: 'Поражение в ОТ', loss: 'Поражение' };
const overall = (s: { attack: number; defense: number; goalie: number }) => Math.round((s.attack + s.defense + s.goalie) / 3);

// The season against the league's teams (PvE). The main view is one card: the next rival, the chance to win, the prize
// and ONE blue button. Under it the way to promotion and two quiet buttons. `view` is owned by the play route, so its
// «Назад» works: "main" is that card, "table" is everything else about the league (path, best clubs, rewards, last match).
export function LadderBlock({ view, onView, onChanged, onNavigate, onNoClub }: {
  view: 'main' | 'table'; onView: (v: 'table' | 'playoff') => void;
  onChanged?: () => void; onNavigate?: NavigateFn; onNoClub?: () => void;
}) {
  const [data, setData] = useState<LadderState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<LadderMatch | null>(null);
  const [revealGoals, setRevealGoals] = useState<RevealGoal[] | undefined>(undefined);
  const [watch, setWatch] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);     // the match screen: tactic, periods, intermissions
  const [watched, setWatched] = useState(false);         // the match was seen period by period: the result opens at once
  const [lastAnalysis, setLastAnalysis] = useState<{ me: LadderState['me']['strength']; opp: LadderState['me']['strength']; won: boolean } | null>(null);
  const [party, setParty] = useState<{ title: string; level: string; line: string } | null>(null);

  // the backend's own «no club» answer is passed up: the play route shows its gate
  const load = () => ladderApi.get().then(d => { setData(d); setError(''); if (!d.has_club) onNoClub?.(); }).catch(e => setError(errText(e)));
  useEffect(() => { void load(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) {
    return error
      ? <p className="p7-note bad" role="alert">{error} <button type="button" className="p7-link" onClick={() => void load()}>Повторить</button></p>
      : <p className="p7-note">Загружаем лигу…</p>;
  }
  if (!data.has_club) return null;

  const league = data.leagues[data.league];
  const rival = data.next as (LadderState['next'] & NextExtra) | null;
  const rested = data.energy >= data.energy_cost;
  const canPlay = rested && !!rival && !busy;
  // «Играть матч» opens the match screen; the match itself is played there (in periods or at once) and comes back paid
  const play = () => {
    if (!canPlay) return;
    setError('');
    haptic('medium');
    setMatchOpen(true);
  };
  const played = (r: LadderPlayed, seen: boolean) => {
    const before = data.next ? { me: data.me.strength, opp: data.next.strength } : null;
    if (before) setLastAnalysis({ ...before, won: r.match.won });
    setMatchOpen(false);
    setData(r);
    setWatched(seen);
    // the scorers of this very match, in order
    setRevealGoals(r.match.goals?.map(g => ({ side: g.side === 'me' ? 'me' as const : 'them' as const, minute: g.minute, scorer: g.scorer, assist: g.assist ?? undefined })));
    setReveal(r.match);
    onChanged?.();
  };
  const crystalCost = 2;
  const refill = async () => {
    setBusy(true); setError('');
    try { await ladderApi.refill(); setData(await ladderApi.get()); window.dispatchEvent(new Event('asa:crystals-changed')); }
    catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };
  const closeReveal = () => {
    const m = reveal;
    setReveal(null);
    if (m?.earned) flyCoins(m.earned);
    if (m?.promoted) setParty({ title: 'Новая лига', level: data.leagues[data.league].title, line: `+${money(m.bonus)} ₳ за выход` });
    else if (m?.cup) setParty({ title: 'Кубок', level: 'Чемпион', line: m.bonus ? `+${money(m.bonus)} ₳` : 'НХЛ пройдена ещё раз' });
  };
  const nextLeague = data.league < data.leagues.length - 1 ? data.leagues[data.league + 1].title : 'Кубка';
  const chance = rival?.win_chance ?? null;

  const layers = (
    <>
      {reveal && (<MatchPortal>
        <MatchReveal
          g={{ round: data.leagues[reveal.league].title, play_on: '', home: reveal.home, opponent: reveal.opponent, played: true,
            score: reveal.score, won: reveal.won, ot: reveal.ot, opp_crest: reveal.opp_crest }}
          crest={data.me.crest} name={data.me.name} earned={reveal.earned} goalsDetail={revealGoals}
          rewards={[{ label: 'в лиге', value: `+${reveal.points}`, tone: 'green' }, { label: 'рейтинг', value: `+${reveal.rating_gain}`, tone: 'violet' },
            ...(reveal.xp ? [{ label: 'XP', value: `+${reveal.xp}`, tone: 'gold' as const }] : [])]}
          extra={reveal.ot ? RESULT[reveal.result] : undefined} instant={watched} onClose={closeReveal} />
      </MatchPortal>)}
      {matchOpen && data.next && <MatchPortal><HockeyMatchScreen data={data} onClose={() => setMatchOpen(false)} onFinished={played} /></MatchPortal>}
      {watch && <MatchPortal><HockeyBroadcast myCrest={data.me.crest} onClose={() => setWatch(false)} /></MatchPortal>}
      {party && <LevelUp title={party.title} level={party.level} line={party.line} metal="gold" onDone={() => setParty(null)} />}
    </>
  );

  if (view === 'table') {
    return (
      <div className="p7-stack" aria-label="Таблица лиги">
        {layers}
        <section className="p7-card">
          <b className="p7-h">{league.title}</b>
          <span className="p7-dim">{data.season_title} · ещё {days(data.days_left)}</span>
          <ol className="hut-ladder-path" aria-label="Путь до НХЛ">
            {data.leagues.map(l => (
              <li key={l.id} className={l.id < data.league ? 'done' : l.id === data.league ? 'now' : undefined}>
                <span className="hut-ladder-node">{l.id < data.league ? <Check size={14} aria-hidden="true" /> : l.id > data.league ? <Lock size={12} aria-hidden="true" /> : l.short}</span>
                <small>{l.short}</small>
              </li>
            ))}
          </ol>
          <p className="p7-dim">Победа +{data.points.win} очка, победа в овертайме +{data.points.ot_win}, поражение в овертайме +{data.points.ot_loss}{data.loss_penalty ? ', поражение −1' : ''}. Набрал {data.need}: переходишь в лигу выше.</p>
        </section>

        {data.top.length > 0 && (
          <section className="p7-card">
            <div className="p7-row-between"><b className="p7-h">Лучшие клубы сезона</b><span className="p7-dim">Ты на {data.place}-м месте</span></div>
            <ol className="p7-table">
              {data.top.map((t, i) => (
                <li key={i} className={t.is_me ? 'me' : undefined}>
                  <span className="hk-num">{i + 1}</span>
                  <CrestOf c={t.crest} size={28} />
                  <strong>{t.name}</strong>
                  <small>{data.leagues[t.league]?.short}</small>
                  <b className="hk-num">{money(t.rating)}</b>
                </li>
              ))}
            </ol>
          </section>
        )}

        {data.last && (
          <section className="p7-card">
            <b className="p7-h">Последний матч</b>
            <div className="p7-last">
              <CrestOf c={data.last.opp_crest} size={36} />
              <strong>{data.last.opponent}</strong>
              <b className={`hk-num ${data.last.won ? 'w' : 'l'}`}>{data.last.score[0]}:{data.last.score[1]}{data.last.ot ? ' ОТ' : ''}</b>
            </div>
            <span className="hut-form" aria-label="Форма">{data.last.form.map((x, i) => <i key={i} className={x} />)}</span>
            <button type="button" className="p7-quiet" onClick={() => setWatch(true)}>Смотреть трансляцию</button>
            {lastAnalysis && <MatchAnalysis me={lastAnalysis.me} opp={lastAnalysis.opp} won={lastAnalysis.won} onSquad={onNavigate ? () => onNavigate('squad') : undefined} />}
          </section>
        )}

        <section className="p7-card">
          <b className="p7-h">Награды в конце сезона</b>
          <ul className="p7-rewards">
            {data.leagues.map(l => (
              <li key={l.id} className={l.id <= data.best_league ? 'got' : undefined}><span>{l.short}</span><b className="hk-num">{money(data.rewards.season[l.id])}</b></li>
            ))}
            <li className={data.cup_this_season ? 'got' : undefined}><span>Кубок</span><b className="hk-num">{money(data.rewards.champion)}</b></li>
          </ul>
          <p className="p7-dim">Сезон длится три месяца. Награду дают за самую высокую лигу, до которой ты дошёл. Потом лига и рейтинг начинаются заново, а карточки и база остаются.</p>
        </section>

        {data.history.length > 0 && (
          <section className="p7-card">
            <b className="p7-h">Прошлые сезоны</b>
            <ol className="p7-table plain">
              {data.history.map(h => <li key={h.season}><strong>{h.title}</strong><small>{h.league}</small><b className="hk-num">+{money(h.reward)}</b></li>)}
            </ol>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="p7-stack" aria-label="Сезон">
      {layers}
      {data.reward_note && <p className="p7-note ok" role="status">{data.reward_note}</p>}

      {rival ? (
        <section className="p7-card p7-next" aria-label="Следующий матч">
          <div className="p7-row-between p7-kick"><span>Следующий матч, {rival.home ? 'дома' : 'в гостях'}</span><span>{league.title}, матч {data.games + 1}</span></div>
          <div className="p7-vs">
            <div className="p7-vs-team">
              <span className="p7-vs-crest"><CrestOf c={data.me.crest} size={56} /></span>
              <b>{data.me.name}</b>
              <span className="p7-vs-ovr hk-num" aria-label={`Сила состава ${overall(data.me.strength)}`}>{overall(data.me.strength)}</span>
            </div>
            <span className="p7-vs-mid" aria-hidden="true">VS</span>
            <div className="p7-vs-team">
              <span className="p7-vs-crest away"><CrestOf c={rival.crest} size={56} /></span>
              <b>{rival.name}</b>
              <span className="p7-vs-ovr hk-num" aria-label={`Сила соперника ${overall(rival.strength)}`}>{overall(rival.strength)}</span>
            </div>
          </div>
          <div className="p7-chance">
            {chance != null && <div className="p7-chance-bar" role="img" aria-label={`Шанс победить около ${chance}%`}><i style={{ width: `${chance}%` }} /></div>}
            <div className="p7-row-between"><span>{chance != null ? `Шанс победить ${chance}%` : 'Силы команд выше'}</span><span className="p7-prize">Приз {money(rival.prize ?? 0)} ₳</span></div>
          </div>
          <button type="button" className="p7-cta" disabled={!canPlay} onClick={play}>
            {busy ? 'Минуту…' : rested ? <>Играть матч, {data.energy_cost} энергии</> : 'Команда отдыхает'}
          </button>
          <div className="p7-energy" aria-label={`Энергия ${data.energy} из ${data.energy_max}`}>
            <Zap size={14} aria-hidden="true" />
            <span className="p7-energy-bar"><i style={{ width: `${(data.energy / data.energy_max) * 100}%` }} /></span>
            <span>Энергия {data.energy} из {data.energy_max}</span>
          </div>
          {!rested && (
            <>
              <p className="p7-dim">Энергия сама прибавляется каждый час. Не хочешь ждать: отдохни сразу.</p>
              <button type="button" className="p7-quiet" disabled={busy} onClick={() => void refill()}><Gem size={15} aria-hidden="true" /> Отдохнуть сразу за {crystalCost} кристалла</button>
            </>
          )}
          {error && <p className="p7-note bad" role="alert">{error}</p>}
        </section>
      ) : (
        <section className="p7-card"><p className="p7-dim">В этой лиге пока нет соперников. Загляни позже.</p></section>
      )}

      <section className="p7-card p7-progress" aria-label="Путь в следующую лигу">
        <div className="p7-row-between"><b>До {nextLeague}</b><span className="hk-num">{data.progress} из {data.need} очков</span></div>
        <div className="p7-bar" role="progressbar" aria-valuemin={0} aria-valuemax={data.need} aria-valuenow={data.progress}><i style={{ width: `${Math.min(100, data.progress / data.need * 100)}%` }} /></div>
      </section>

      <div className="p7-two">
        <button type="button" className="p7-tilebtn" onClick={() => onView('table')}><ListOrdered size={18} aria-hidden="true" />Таблица лиги</button>
        <button type="button" className="p7-tilebtn" onClick={() => onView('playoff')}><Trophy size={18} aria-hidden="true" />Плей-офф</button>
      </div>
    </div>
  );
}
