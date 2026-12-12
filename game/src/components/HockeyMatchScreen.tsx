import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, CornerUpRight, FastForward, Flame, Minus, Plus, RefreshCw, Scale, Shield, Swords, Timer, Zap, type LucideIcon } from 'lucide-react';
import { arenaApi, ladderApi, type ClubCrest, type GoalieChoice, type LadderPlayed, type LadderState, type MatchPeriod, type SimEvent, type Tactic } from '../api/hockey';
import { CrestOf } from './HockeyLeague';
import { haptic } from './HockeyMotion';
import { sfx, clubGoalJingle } from './HockeySound';
import { useReducedMotion } from './HockeyUi';
import { MatchStage } from './match3d/MatchStage';
import { useGameViewport } from '../lib/gameViewport';
import { emitStoryProgress } from '../story/events';
import { recordStoryMatch, storyUidFromTelegram } from '../story/storage';
import '../hm6-match.css';
import '../hm7-play.css';
import '../hm8-match.css';

// Full-screen layers of the league are drawn on <body>: inside the page they sit in an animated (transformed) block,
// and `position: fixed` there means «the size of that block», not of the screen. The wrapper keeps the page's styles.
export function MatchPortal({ children }: { children: ReactNode }) {
  return createPortal(<div className="hk-root hut hm6-portal">{children}</div>, document.body);
}

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';

function reportCampaignMatch(match: LadderPlayed['match']) {
  const { opponent, score, won } = match;
  if (recordStoryMatch(storyUidFromTelegram(), { opponent, score, won })) emitStoryProgress('match_played');
}

// The five tactics: one plain line, one plus, one minus. They say what the engine really does (hockey_sim.TACTICS).
export const TACTICS: { id: Tactic; title: string; short: string; line: string; plus: string; minus: string; Icon: LucideIcon }[] = [
  { id: 'balanced', title: 'Баланс', short: 'Баланс', line: 'Играем ровно, без риска.', plus: 'Надёжно', minus: 'Без бонусов', Icon: Scale },
  { id: 'attack', title: 'Атака', short: 'Атака', line: 'Все идут вперёд, бросаем много.', plus: 'Больше бросков и голов', minus: 'Больше пропускаем', Icon: Swords },
  { id: 'defense', title: 'Оборона', short: 'Оборона', line: 'Закрываем свои ворота и ловим броски на себя.', plus: 'Меньше пропускаем', minus: 'Меньше забиваем', Icon: Shield },
  { id: 'press', title: 'Прессинг', short: 'Прессинг', line: 'Давим соперника на его половине.', plus: 'Больше силовых и бросков', minus: 'Удаления, игроки устают', Icon: Flame },
  { id: 'counter', title: 'Контратака', short: 'Контра', line: 'Ждём ошибку и убегаем один на один.', plus: 'Опасные выходы к воротам', minus: 'Меньше бросков', Icon: CornerUpRight },
];
const TACTIC = Object.fromEntries(TACTICS.map(t => [t.id, t])) as Record<Tactic, (typeof TACTICS)[number]>;
// rock-paper-scissors: the key's shots are more dangerous against the value (hockey_sim.EDGE)
const BEATS: Partial<Record<Tactic, Tactic>> = { counter: 'attack', attack: 'defense', defense: 'press', press: 'counter' };
const STYLE_LINE: Record<Tactic, string> = {
  balanced: 'играет ровно, слабых мест в стиле нет',
  attack: 'много бросает и открывается сзади',
  defense: 'закрывается и ждёт ошибки',
  press: 'давит по всей площадке и устаёт',
  counter: 'ждёт ошибку и убегает в контратаку',
};
const edgeOf = (mine: Tactic, theirs: Tactic): 'good' | 'bad' | null => (BEATS[mine] === theirs ? 'good' : BEATS[theirs] === mine ? 'bad' : null);

const PERIOD_NAME = (p: number) => (p <= 3 ? `${p}-й период` : p === 4 ? 'Овертайм' : 'Буллиты');
const clock = (e: SimEvent) => (e.kind === 'shootout' ? 'Б' : e.minute > 60 ? `ОТ ${e.minute - 60}'` : `${e.minute}'`);
const KIND: Record<SimEvent['kind'], string> = {
  goal: 'Гол!', save: 'Сейв', shot: 'Бросок', hit: 'Силовой', penalty: 'Удаление', period: 'Сирена', ot: 'Овертайм', shootout: 'Буллит',
  final: 'Конец матча', block: 'Блок', kill: 'Снова в полном составе', pulled: 'Без вратаря',
};

// The commentary under the rink, told from our bench in words a twelve-year-old knows: who did what and what it means.
export function textOf(e: SimEvent): string {
  const ours = e.side === 'me';
  switch (e.kind) {
    case 'goal': {
      const how = e.en ? ' Ворота были пустые: соперник снял вратаря.'
        : e.pp ? (ours ? ' Забили в большинстве: нас было на одного больше.' : ' Забили в большинстве: наш игрок сидел на скамейке штрафников.')
          : e.sh ? ' Забили даже в меньшинстве!' : e.six ? ' Забили вшестером, без вратаря!' : e.breakaway ? ' Убежал один на один с вратарём.' : '';
      return `${ours ? 'Мы забили' : 'Нам забили'}: ${e.scorer}${e.assist ? `, пас отдал ${e.assist}` : ''}.${how}`;
    }
    case 'save':
      if (ours) return e.breakaway ? `${e.shooter} убежал один на один, но вратарь соперника спас.` : e.hot ? `${e.shooter} бросил, но вратарь соперника сегодня ловит всё.` : `${e.shooter} бросил, вратарь соперника поймал шайбу.`;
      return e.breakaway ? `Соперник убежал один на один, но ${e.goalie} спас!` : e.hot ? `${e.goalie} ловит всё подряд! Ещё один бросок отбит.` : `Наш вратарь ${e.goalie} отбил бросок.`;
    case 'shot':
      if (e.en) return ours ? `${e.shooter} бросил по пустым воротам и не попал.` : 'Соперник бросил по нашим пустым воротам и не попал.';
      return ours ? `${e.shooter} бросил мимо ворот.` : `${e.shooter} из команды соперника бросил мимо наших ворот.`;
    case 'block': return ours ? `${e.player} лёг под шайбу: бросок соперника не дошёл до наших ворот.` : `${e.shooter ?? 'Наш игрок'} бросил, но защитник соперника закрыл шайбу собой.`;
    case 'hit': return ours ? `${e.player} толкнул соперника у борта и забрал шайбу.` : `${e.player} из команды соперника толкнул нашего игрока у борта.`;
    case 'penalty': return ours ? `${e.player} нарушил правила и сел на 2 минуты. Играем в меньшинстве: нас на одного меньше.`
      : `У соперника удалён ${e.player} на 2 минуты. У нас большинство: нас на одного больше.`;
    case 'kill': if (e.even) return 'Удаление закончилось. Игрок вернулся на лёд.'; return ours ? 'Мы выстояли в меньшинстве. Снова играем пять на пять.' : 'Соперник выстоял в меньшинстве. Снова пять на пять.';
    case 'pulled': return ours ? 'Проигрываем один гол: убираем вратаря и идём в атаку вшестером!' : 'Соперник убрал вратаря и атакует вшестером. Его ворота пустые!';
    case 'period': return `Конец ${e.period}-го периода. Счёт ${e.score?.[0]}:${e.score?.[1]}.`;
    case 'ot': return 'Ничья. Играем овертайм: три на три, до первого гола.';
    case 'shootout': return `${ours ? 'Наш' : 'Их'} ${e.shooter}: ${e.scored ? 'забил' : 'не забил'}. Буллиты ${e.tally?.[0]}:${e.tally?.[1]}.`;
    default: return `Матч окончен. Счёт ${e.score?.[0]}:${e.score?.[1]}.`;
  }
}

const isShot = (e: SimEvent) => e.kind === 'goal' || e.kind === 'save' || e.kind === 'shot';
const STEP_MS: Record<1 | 2 | 4, number> = { 1: 900, 2: 450, 4: 200 };
// Moments the arena always plays. Of the routine ones (a save, a miss, a block, a hit) it plays every second one,
// so a match with thirty shots a team lasts on the screen as long as it did with twenty; the log shows them all.
const ROUTINE = new Set<SimEvent['kind']>(['save', 'shot', 'block', 'hit']);

type Look = { name: string; crest: ClubCrest };
type Stats3 = { shots: number; hits: number; pens: number };
const count = (seen: SimEvent[], side: 'me' | 'opp'): Stats3 => ({
  shots: seen.filter(e => e.side === side && isShot(e)).length,
  hits: seen.filter(e => e.side === side && e.kind === 'hit').length,
  pens: seen.filter(e => e.side === side && e.kind === 'penalty').length,
});

// ── the playback of events on the 3D arena, shared by the league match and by a match against an athlete ──
function usePlayback(events: SimEvent[], running: boolean, home: boolean, me: Look, opp: Look) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);                 // how many events the viewer has seen
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [flat, setFlat] = useState(false);               // no WebGL: a timer shows the events instead
  const [attendance, setAttendance] = useState<number>();
  const [arenaLevel, setArenaLevel] = useState<number | null>(null);
  const [base, setBase] = useState(0);                   // the arena plays events[base:], see skip()
  const slotRef = useRef<HTMLDivElement>(null);
  const eventsRef = useRef(events);
  eventsRef.current = events;
  useEffect(() => { arenaApi.get().then(a => {
    const crowd = a.economy?.forecast?.attendance ?? a.economy?.last?.attendance;
    if (crowd != null && a.capacity > 0) setAttendance(Math.max(0,Math.min(1,crowd/a.capacity)));
    setArenaLevel(a.level || 1);
  }).catch(() => setArenaLevel(1)); }, []);
  const playing = running && shown < events.length;
  useEffect(() => {
    if (!running || arenaLevel == null) return undefined;
    const t = window.setTimeout(() => { if (!slotRef.current?.querySelector('canvas')) setFlat(true); }, 1500);
    return () => window.clearTimeout(t);
  }, [running, arenaLevel, base]);
  // what the arena is given: every key moment and every second routine one, with the place of each in the full list
  const feed = useMemo(() => {
    const list: SimEvent[] = [], at: number[] = [];
    let routine = 0;
    for (let i = base; i < events.length; i++) {
      const e = events[i];
      if (ROUTINE.has(e.kind) && routine++ % 2 === 1) continue;
      list.push(e); at.push(i);
    }
    return { list, at };
  }, [events, base]);
  const feedRef = useRef(feed);
  feedRef.current = feed;
  const lookRef = useRef({ home, crest: me.crest?.crest });
  lookRef.current = { home, crest: me.crest?.crest };
  // our goal at home plays the club's own goal song when the club bought one; otherwise the usual horn
  const cheer = (e?: SimEvent) => {
    if (e?.kind !== 'goal') return;
    const mine = e.side === 'me';
    try { if (!(mine && lookRef.current.home && clubGoalJingle(lookRef.current.crest))) sfx.goal(mine); } catch { /* no audio */ }
    haptic(mine ? 'medium' : 'light');
  };
  const onShown = useCallback((j: number) => {
    const i = feedRef.current.at[j];
    if (i == null) return;
    setShown(n => Math.max(n, i + 1));
    cheer(eventsRef.current[i]);
  }, []);
  useEffect(() => {
    if (!playing || !flat) return undefined;
    const e = events[shown];
    // a goal stays on the screen longer than a shot before the next event replaces it
    const wait = reduced ? 60 : (events[shown - 1]?.kind === 'goal' ? STEP_MS[speed] * 2.4 : ROUTINE.has(e.kind) ? STEP_MS[speed] * 0.6 : STEP_MS[speed]);
    const t = window.setTimeout(() => { setShown(n => n + 1); cheer(e); }, wait);
    return () => window.clearTimeout(t);
  }, [playing, shown, events, speed, reduced, flat]);
  // «К перерыву»: everything is shown at once, and the arena starts anew from the next event (it cannot jump)
  const skip = useCallback(() => { setShown(eventsRef.current.length); setBase(eventsRef.current.length); }, []);
  const showAll = useCallback((n: number) => { setShown(n); setBase(n); }, []);
  const looks = useMemo(() => {
    const mine = { name: me.name, color1: me.crest.color1_hex, color2: me.crest.color2_hex };
    const theirs = { name: opp.name, color1: opp.crest.color1_hex, color2: opp.crest.color2_hex };
    return home ? { home: mine, away: theirs } : { home: theirs, away: mine };
  }, [me, opp, home]);
  const seen = useMemo(() => events.slice(0, shown), [events, shown]);
  const now = seen[seen.length - 1] ?? null;
  const score = useMemo<[number, number]>(() => [...seen].reverse().find(e => e.score)?.score ?? [0, 0], [seen]);
  // where the arena starts when it starts anew after «К перерыву»: the score so far and the next period
  const from = useMemo(() => {
    if (base === 0) return undefined;
    const before = events.slice(0, base), last = before[before.length - 1];
    const sc = ([...before].reverse().find(e => e.score)?.score ?? [0, 0]) as [number, number];
    return { score: sc, period: last ? (last.kind === 'period' ? (last.period ?? 1) + 1 : last.period ?? 1) : 1 };
  }, [events, base]);
  const stage = (
    <div className={`hm6m-stage${now?.kind === 'goal' && running ? ` goal ${now.side}` : ''}`}>
      <div className="hm6-stage-slot" ref={slotRef}>
        {!flat && arenaLevel != null && (
          <MatchStage key={base} home={looks.home} away={looks.away} mine={home ? 'home' : 'away'} from={from} arenaLevel={arenaLevel} attendance={home ? attendance : undefined} events={feed.list as never} playing={playing} speed={speed} onEventShown={onShown} />
        )}
      </div>
      {now?.kind === 'goal' && running && <span className="hm6m-flash" key={shown}>ГОЛ!<small>{now.scorer}</small></span>}
    </div>
  );
  return { shown, seen, now, score, speed, setSpeed, playing, skip, showAll, stage };
}

function Board({ me, opp, score, label, sub }: { me: Look; opp: Look; score: [number, number]; label: string; sub?: string }) {
  return (
    <header className="hm6m-board p7m-board">
      <div className="hm6m-board-team"><CrestOf c={me.crest} size={32} /><strong>{me.name}</strong></div>
      <div className="hm6m-board-mid">
        <div className="hm6m-score" aria-live="polite" aria-label={`Счёт ${score[0]}:${score[1]}`}>
          <b key={`a${score[0]}`} className="hk-num">{score[0]}</b><i>:</i><b key={`b${score[1]}`} className="hk-num">{score[1]}</b>
        </div>
        <span className="p7m-stage-name">{label}</span>
        {sub && <span className="hm6m-tacticnow">{sub}</span>}
      </div>
      <div className="hm6m-board-team"><CrestOf c={opp.crest} size={32} /><strong>{opp.name}</strong></div>
    </header>
  );
}

function Strip({ me, opp }: { me: Stats3; opp: Stats3 }) {
  return (
    <ul className="hm6m-strip p7m-strip" aria-label="Статистика матча">
      <li><b className="hk-num">{me.shots}</b><span>Броски</span><b className="hk-num">{opp.shots}</b></li>
      <li><b className="hk-num">{me.hits}</b><span>Силовые</span><b className="hk-num">{opp.hits}</b></li>
      <li><b className="hk-num">{me.pens}</b><span>Удаления</span><b className="hk-num">{opp.pens}</b></li>
    </ul>
  );
}

function Log({ seen, short, first }: { seen: SimEvent[]; short?: boolean; first?: string }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: 0 }); }, [seen.length]);
  return (
    <ol className={`hm6m-log p7m-log${short ? ' short' : ''}`} ref={ref} aria-label="Ход матча">
      {seen.length === 0 && <li className="note"><span /><p>{first ?? 'Вбрасывание в центре площадки.'}</p></li>}
      {[...seen].reverse().map((e, i) => (
        <li key={seen.length - i} className={`${e.kind}${e.side ? ` ${e.side}` : ''}${e.kind === 'shootout' && e.scored ? ' scored' : ''}`}>
          <span className="hk-num">{clock(e)}</span>
          <p><b>{KIND[e.kind]}{e.kind === 'goal' && e.score ? ` ${e.score[0]}:${e.score[1]}` : ''}</b> {textOf(e)}</p>
        </li>
      ))}
    </ol>
  );
}

// Under the arena: the speed (one button: ×1 → ×2 → ×4) and the bright yellow skip, always in sight, that jumps to
// the intermission or to the end of the match (board Match of round 8).
function Controls({ speed, setSpeed, playing, onSkip, skipText }: { speed: 1 | 2 | 4; setSpeed: (s: 1 | 2 | 4) => void; playing: boolean; onSkip: () => void; skipText: string }) {
  const next = speed === 1 ? 2 : speed === 2 ? 4 : 1;
  return (
    <footer className="x8m-ctl">
      <button type="button" className="x8m-speed" onClick={() => { setSpeed(next); haptic('light'); }}
        aria-label={`Скорость показа ×${speed}. Нажмите, чтобы смотреть в ×${next}`}>Скорость <b className="hk-num">×{speed}</b></button>
      <button type="button" className="x8m-skip" disabled={!playing} onClick={onSkip}
        aria-label={`${skipText}: пропустить показ, все события будут в ленте`}>
        <span>{skipText}</span>
        <svg className="x8m-arrow" aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5l6 6-6 6M11 5l6 6-6 6" /></svg>
      </button>
    </footer>
  );
}

// The tactic picker of the board: five small tiles in one row, then one line that explains the chosen one with a plus
// and a minus. The same panel before the match and in every intermission.
function TacticPanel({ title, note, value, onPick, rival, children }: {
  title: string; note: string; value: Tactic; onPick: (t: Tactic) => void; rival: Tactic; children?: ReactNode;
}) {
  const t = TACTIC[value];
  const edge = edgeOf(value, rival);
  return (
    <section className="p7m-panel" aria-label={title}>
      <div className="p7m-panel-head"><b role="heading" aria-level={2}>{title}</b><span>{note}</span></div>
      <div className="p7m-tiles" role="radiogroup" aria-label="Тактика">
        {TACTICS.map(x => {
          const e = edgeOf(x.id, rival);
          return (
            <button key={x.id} type="button" role="radio" aria-checked={value === x.id} aria-label={`${x.title}${e === 'good' ? ', сильнее против соперника' : e === 'bad' ? ', слабее против соперника' : ''}`}
              className={`p7m-tile${value === x.id ? ' on' : ''}${e ? ` ${e}` : ''}`} onClick={() => { onPick(x.id); haptic('light'); }}>
              <x.Icon size={24} aria-hidden="true" /><span>{x.short}</span>
            </button>
          );
        })}
      </div>
      <div className="p7m-tip" aria-live="polite">
        <span>{t.line}{edge === 'good' ? ' Хорошо против этого соперника.' : edge === 'bad' ? ' Против этого соперника хуже.' : ''}</span>
        <div><span className="plus"><Plus size={12} strokeWidth={3.5} aria-hidden="true" />{t.plus}</span><span className="minus"><Minus size={12} strokeWidth={3.5} aria-hidden="true" />{t.minus}</span></div>
      </div>
      {children}
    </section>
  );
}

type Props = {
  data: LadderState;
  onClose: () => void;                                           // left before the face-off: nothing was played
  onFinished: (r: LadderPlayed, watched: boolean) => void;       // the match is over and paid; `watched`: seen period by period
};

// The league match: a tactic before the face-off, then period by period; after EVERY period (and before overtime) the
// coach may change the tactic, the goalie, or take the one time-out. The server plays; this screen only shows and asks.
export default function HockeyMatchScreen({ data, onClose, onFinished }: Props) {
  const reduced = useReducedMotion();
  const viewport = useGameViewport();
  const content = useRef<HTMLDivElement>(null);
  const rival = data.next!;
  const me: Look = data.me, opp: Look = rival;
  const [stage, setStage] = useState<'pick' | 'live' | 'break'>('pick');
  useEffect(() => { content.current?.scrollTo({ top: 0 }); }, [stage]);
  const [tactic, setTactic] = useState<Tactic>('balanced');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [m, setM] = useState<MatchPeriod | null>(null);          // the last answer of the server
  const [events, setEvents] = useState<SimEvent[]>([]);          // every event of the match so far
  const [final, setFinal] = useState<LadderPlayed | null>(null);
  // the decisions of the intermission that is open
  const [nextTactic, setNextTactic] = useState<Tactic>('balanced');
  const [nextGoalie, setNextGoalie] = useState<GoalieChoice>('start');
  const [timeout, setTimeoutOn] = useState(false);
  const [applied, setApplied] = useState('');                    // what the coach changed in the last intermission
  const pb = usePlayback(events, stage === 'live', rival.home, me, opp);

  const take = useCallback((r: MatchPeriod & Partial<LadderPlayed>, all: boolean) => {
    setM(r);
    setEvents(prev => (all ? r.events : [...prev, ...r.events]));
    setNextTactic(r.tactic); setNextGoalie(r.goalie); setTimeoutOn(false);
    if (r.done && r.match) {
      reportCampaignMatch(r.match);
      setFinal(r as LadderPlayed);
    }
  }, []);

  const start = async () => {
    if (busy) return;
    setBusy(true); setError(''); haptic('medium');
    try {
      const r = await ladderApi.matchStart(tactic);
      take(r, !!r.resumed);
      if (r.resumed) pb.showAll(r.events.length);                // a match left in an intermission: straight to it
      setStage(r.resumed && !r.done ? 'break' : 'live');
    } catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };
  const quick = async () => {
    if (busy) return;
    setBusy(true); setError(''); haptic('medium');
    try {
      const result = await ladderApi.play(tactic);
      reportCampaignMatch(result.match);
      onFinished(result, false);
    }
    catch (e) { setError(errText(e)); setBusy(false); }
  };
  const resume = async () => {
    if (busy || !m || m.next_period == null) return;
    setBusy(true); setError(''); haptic('light');
    try {
      const said: string[] = [];
      if (nextTactic !== m.tactic) said.push(`тактика «${TACTIC[nextTactic].title}»`);
      if (nextGoalie !== m.goalie) said.push(`в воротах ${m.goalies[nextGoalie].name}`);
      if (timeout && !m.timeout_used) said.push('тайм-аут');
      const r = await ladderApi.matchNext(m.match_id, m.next_period, {
        ...(nextTactic !== m.tactic ? { tactic: nextTactic } : {}), ...(nextGoalie !== m.goalie ? { goalie: nextGoalie } : {}),
        ...(timeout && !m.timeout_used ? { timeout: true } : {}) });
      if (r.repeat && !r.done) { setStage('break'); return; }       // the period was already played by an earlier press
      setApplied(said.join(', '));
      take(r, false);
      setStage('live');
    } catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };

  // the period has been shown to its end: the intermission, or the result
  useEffect(() => {
    if (stage !== 'live' || !m || pb.shown < events.length || events.length === 0) return undefined;
    const t = window.setTimeout(() => { if (final) onFinished(final, true); else setStage('break'); }, reduced ? 0 : final ? 1100 : 700);
    return () => window.clearTimeout(t);
  }, [stage, m, pb.shown, events.length, final, onFinished, reduced]);

  const live = useMemo(() => ({ me: count(pb.seen, 'me'), opp: count(pb.seen, 'opp') }), [pb.seen]);
  // after «К перерыву» the last event seen is the siren of the period before: the label names the one being played
  const between = pb.now?.kind === 'period' && !!m && m.period > (pb.now.period ?? 0);
  const period = between ? m!.period : pb.now?.period ?? m?.period ?? 1;
  const style = { ...viewport, right: 'auto', bottom: 'auto', '--match-height': `${viewport.height}px`,
    '--home': data.me.crest.color1_hex ?? '#2f69e5', '--away': rival.crest.color1_hex ?? '#d8343f' } as CSSProperties;
  const oppStyle: Tactic = m?.opponent.style ?? rival.style ?? 'balanced';

  if (stage === 'pick') {
    const rows = ([['attack', 'Атака'], ['defense', 'Защита'], ['goalie', 'Вратарь']] as const).map(([k, t]) => ({ k, t, a: data.me.strength[k], b: rival.strength[k] }));
    const weak = [...rows].sort((x, y) => (x.b - x.a) - (y.b - y.a))[0], strong = [...rows].sort((x, y) => (y.b - y.a) - (x.b - x.a))[0];
    const scout = strong.b - strong.a > 0 && weak.b - weak.a < 0
      ? `Соперник сильнее нас там, где «${strong.t.toLowerCase()}», и слабее там, где «${weak.t.toLowerCase()}».`
      : strong.b - strong.a > 0 ? `Соперник сильнее нас по всем линиям. Самая опасная: «${strong.t.toLowerCase()}».` : 'Мы сильнее соперника по всем линиям.';
    return (
      <div className="hm6m p7m" role="dialog" aria-modal="true" aria-label="Перед матчем" style={style}>
        <div className="p7m-top">
          <button type="button" className="p7-back" onClick={onClose} aria-label="Назад"><ArrowLeft size={20} aria-hidden="true" /></button>
          <span>{data.leagues[data.league].title} · {rival.home ? 'играем дома' : 'играем в гостях'}</span>
        </div>
        <Board me={me} opp={opp} score={[0, 0]} label="Перед матчем" />
        <section className="p7m-compare" aria-label="Сравнение команд">
          {rows.map(r => (
            <div key={r.k} className="p7m-compare-row">
              <b className={`hk-num${r.a > r.b ? ' up' : ''}`}>{r.a}</b>
              <span className="p7m-compare-bar" aria-hidden="true"><i style={{ width: `${Math.round(r.a / (r.a + r.b || 1) * 100)}%` }} /></span>
              <span className="p7m-compare-name">{r.t}</span>
              <b className={`hk-num${r.b > r.a ? ' up' : ''}`}>{r.b}</b>
            </div>
          ))}
        </section>
        <ol className="hm6m-log p7m-log short" aria-label="Что известно о сопернике">
          <li className="note"><span /><p>{scout}</p></li>
          <li className="note"><span /><p>Его стиль «{TACTIC[oppStyle].title.toLowerCase()}»: {STYLE_LINE[oppStyle]}.</p></li>
        </ol>
        <TacticPanel title="Тактика на матч" note="Можно менять в перерывах" value={tactic} onPick={setTactic} rival={oppStyle} />
        <div className="p7m-actions">
          {error && <p className="hk-error" role="alert">{error}</p>}
          <button type="button" className="p7-cta" disabled={busy} onClick={() => void start()}>
            {busy ? 'Команды выходят на лёд…' : <>Начать матч <small><Zap size={13} aria-hidden="true" />{data.energy_cost}</small></>}
          </button>
          <button type="button" className="p7-quiet" disabled={busy} onClick={() => void quick()}>
            <FastForward size={16} aria-hidden="true" /> Быстрый матч: сразу итог, без перерывов
          </button>
        </div>
      </div>
    );
  }

  const breakFor = m?.next_period ?? null;
  const onBreak = stage === 'break' && !!m && breakFor != null;
  const diff = m ? m.score[0] - m.score[1] : 0;
  const goalsWord = (n: number) => (n === 1 ? 'один гол' : n === 2 ? 'два гола' : n === 3 ? 'три гола' : n === 4 ? 'четыре гола' : `${n} голов`);
  const breakNote = diff === 0 ? 'Счёт равный' : diff > 0 ? `Ведём ${goalsWord(diff)}` : `Проигрываем ${goalsWord(-diff)}`;
  const label = onBreak ? (breakFor! > 3 ? 'Ничья, впереди овертайм' : `Перерыв после ${m!.period}-го периода`) : `${PERIOD_NAME(period)}${pb.now && period < 5 && !between ? ` · ${clock(pb.now)}` : ''}`;
  const other: GoalieChoice = nextGoalie === 'start' ? 'backup' : 'start';
  return (
    <div className={`hm6m is-live p7m${onBreak ? ' on-break' : ''}`} role="dialog" aria-modal="true" aria-label="Матч" style={style}>
      <Board me={me} opp={opp} score={pb.score} label={label} sub={m && !onBreak ? `${TACTIC[m.tactic].title}${m.timeout_active ? ' · тайм-аут' : ''}` : undefined} />
      <div className="p7m-scroll" ref={content} role="region" aria-label={onBreak ? 'Настройки в перерыве' : 'Трансляция и события матча'} tabIndex={0}>
        {pb.stage}
        {!onBreak && <Strip me={live.me} opp={live.opp} />}
        <Log seen={pb.seen} short={onBreak} />
        {onBreak && m && <>
          <TacticPanel title="Что меняем?" note={breakNote} value={nextTactic} onPick={setNextTactic} rival={oppStyle}>
            <div className="p7m-two">
              <button type="button" className={`p7m-opt${nextGoalie !== m.goalie ? ' on' : ''}`} aria-pressed={nextGoalie !== m.goalie}
                aria-label={`Вратарь: ${m.goalies[nextGoalie].name}. Нажмите, чтобы поставить: ${m.goalies[other].name}`}
                onClick={() => { setNextGoalie(other); haptic('light'); }}>
                <RefreshCw size={16} aria-hidden="true" />
                <span><b>{nextGoalie !== m.goalie ? `Выйдет ${m.goalies[nextGoalie].name}` : 'Сменить вратаря'}</b>
                  <small>{nextGoalie !== m.goalie ? '' : `${m.goalies[nextGoalie].name} `}{m.goalies[nextGoalie].rating - m.goalies[nextGoalie].penalty}: {goalieNote(m.goalies[nextGoalie], nextGoalie)}</small></span>
              </button>
              <button type="button" className={`p7m-opt${timeout ? ' on' : ''}`} aria-pressed={timeout} disabled={m.timeout_used}
                onClick={() => { setTimeoutOn(v => !v); haptic('light'); }}>
                {timeout ? <Check size={16} aria-hidden="true" /> : <Timer size={16} aria-hidden="true" />}
                <span><b>{m.timeout_used ? 'Тайм-аут уже был' : timeout ? 'Берём тайм-аут' : 'Тайм-аут, 1 раз'}</b>
                  <small>{m.timeout_used ? 'Он один на матч' : '+3% сил на 6 минут'}</small></span>
              </button>
            </div>
          </TacticPanel>
          {applied && <p className="p7m-applied"><Check size={14} aria-hidden="true" /> В прошлый раз поменяли: {applied}</p>}
          {m.tired > 0 && <p className="p7m-applied warn">Игроки устали от прессинга: играют на {m.tired}% слабее. Тайм-аут снимает половину.</p>}
        </>}
      </div>
      {!onBreak && <Controls speed={pb.speed} setSpeed={pb.setSpeed} playing={pb.playing} onSkip={pb.skip} skipText={final ? 'К концу матча' : 'К перерыву'} />}
      {onBreak && m && (
          <footer className="p7m-actions p7m-continue">
            {error && <p className="hk-error" role="alert">{error}</p>}
            <button type="button" className="p7-cta" disabled={busy} onClick={() => void resume()}>
              {busy ? 'Команды выходят на лёд…' : breakFor! > 3 ? 'Играть овертайм' : `Играть ${breakFor}-й период`}
            </button>
          </footer>
      )}
    </div>
  );
}

type GoalieView = MatchPeriod['goalies'][GoalieChoice] & { mood?: { confidence: number; hot: number; tired: number }; faced?: number };
function goalieNote(g: GoalieView, which: GoalieChoice): string {
  const mood = g.mood;
  if (mood?.hot) return 'в ударе';
  if (mood?.confidence) return `пропустил ${g.conceded}, не уверен`;
  if (mood?.tired) return 'устал';
  if (g.conceded > 0) return `пропустил ${g.conceded}`;
  return which === 'start' ? 'основной' : 'запасной, свежий';
}

// A match that is already played to the end (a match against another athlete's saved line-up): the same arena and
// the same commentary, no decisions. «К концу матча» jumps to the result.
export function MatchReplay({ me, opp, events, kicker, onClose }: { me: Look; opp: Look; events: SimEvent[]; kicker: string; onClose: () => void }) {
  const reduced = useReducedMotion();
  const viewport = useGameViewport();
  const pb = usePlayback(events, true, true, me, opp);
  const done = pb.shown >= events.length;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!done) return undefined;
    const t = window.setTimeout(() => closeRef.current(), reduced ? 0 : 1100);
    return () => window.clearTimeout(t);
  }, [done, reduced]);
  const live = useMemo(() => ({ me: count(pb.seen, 'me'), opp: count(pb.seen, 'opp') }), [pb.seen]);
  const period = pb.now?.period ?? 1;
  const style = { ...viewport, right: 'auto', bottom: 'auto', '--match-height': `${viewport.height}px`,
    '--home': me.crest.color1_hex ?? '#2f69e5', '--away': opp.crest.color1_hex ?? '#d8343f' } as CSSProperties;
  return (
    <div className="hm6m is-live p7m" role="dialog" aria-modal="true" aria-label="Матч" style={style}>
      <Board me={me} opp={opp} score={pb.score} label={`${PERIOD_NAME(period)}${pb.now && period < 5 ? ` · ${clock(pb.now)}` : ''}`} sub={kicker} />
      <div className="p7m-scroll" role="region" aria-label="Трансляция и события матча" tabIndex={0}>
        {pb.stage}
        <Strip me={live.me} opp={live.opp} />
        <Log seen={pb.seen} first="Команды вышли на лёд. Играют сохранённые составы." />
      </div>
      <Controls speed={pb.speed} setSpeed={pb.setSpeed} playing={pb.playing} onSkip={pb.skip} skipText="К концу матча" />
    </div>
  );
}
