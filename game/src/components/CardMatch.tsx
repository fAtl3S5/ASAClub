import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Crosshair, RotateCw, Shield, Swords, Trophy, Users, Zap } from 'lucide-react';
import { cardMatchApi, type MatchDifficulty, type MatchEvent, type MatchLobby, type MatchState, type MatchTactic, type MatchTempo, type TurnCommand } from '../api/cardMatch';

const TACTICS: { key: MatchTactic; name: string; effect: string }[] = [
  { key: 'balanced', name: 'Баланс', effect: 'Атака и защита без штрафов' },
  { key: 'attack', name: 'Атака', effect: 'Атака +12% · защита −10%' },
  { key: 'defense', name: 'Оборона', effect: 'Защита +12% · вратарь +5% · атака −10%' },
  { key: 'press', name: 'Прессинг', effect: 'Атака +10% · защита −8% · вратарь −5%' },
  { key: 'counter', name: 'Контратака', effect: 'Атака +6% · защита +4% · вратарь −3%' },
];
const TEMPOS: { key: MatchTempo; name: string; cost: number; effect: string }[] = [
  { key: 'recover', name: 'Экономия', cost: 6, effect: 'Атака −12% · защита +4%' },
  { key: 'steady', name: 'Ровный', cost: 18, effect: 'Без штрафов к атаке и защите' },
  { key: 'push', name: 'Рывок', cost: 34, effect: 'Атака +18% · защита −6%' },
];
const EVENT_NAMES = { goal: 'Гол', save: 'Сейв вратаря', wide: 'Бросок мимо', shootout: 'Решающий буллит' };
const tacticName = (key: MatchTactic) => TACTICS.find(tactic => tactic.key === key)?.name;
const initial = (name: string) => name.split(/\s+/).map(part => part[0]).slice(0, 2).join('');

function Rink({ match, event, tactic }: { match: MatchState | null; event: MatchEvent | null; tactic: MatchTactic }) {
  const forwards = match?.roster.filter(card => card.position === 'FW').slice(0, 3) ?? [];
  const defense = match?.roster.filter(card => card.position === 'DEF').slice(0, 2) ?? [];
  const goalie = match?.roster.find(card => card.position === 'GK');
  const players = [goalie, defense[0], defense[1], forwards[0], forwards[1], forwards[2]];
  const advance = tactic === 'attack' || tactic === 'press' ? 7 : tactic === 'defense' ? -5 : 0;
  const positions = [[8, 50], [23 + advance, 28], [23 + advance, 72], [36 + advance, 20], [38 + advance, 50], [36 + advance, 80]];
  const opponents = [[92, 50], [80, 28], [80, 72], [64, 20], [62, 50], [64, 80]];
  return <div className="cm-rink" role="img" aria-label={`Хоккейная площадка. ${event ? `${event.minute} минута: ${EVENT_NAMES[event.kind]}` : 'Команды перед вбрасыванием'}`}>
    <div className="cm-rink-center" /><div className="cm-blue-line cm-blue-line-left" /><div className="cm-blue-line cm-blue-line-right" />
    <div className="cm-goal cm-goal-home" /><div className="cm-goal cm-goal-away" />
    {[24, 76].flatMap(x => [26, 74].map(y => <i key={`${x}-${y}`} className="cm-faceoff" style={{ left: `${x}%`, top: `${y}%` }} />))}
    {positions.map(([x, y], index) => <div key={index} className="cm-player cm-home-player" title={players[index]?.name ?? 'Игрок ASA'} style={{ left: `${x}%`, top: `${y}%` }}>
      {players[index]?.photo_url ? <img src={players[index]!.photo_url!} alt="" onError={e => { e.currentTarget.style.display = 'none'; }} /> : null}
      <span>{players[index] ? initial(players[index]!.name) : index === 0 ? 'В' : index}</span>
    </div>)}
    {opponents.map(([x, y], index) => <div key={index} className="cm-player cm-away-player" style={{ left: `${x}%`, top: `${y}%` }}><span>{index === 0 ? 'В' : index}</span></div>)}
    <span className={`cm-puck ${event?.kind === 'goal' || event?.kind === 'shootout' ? 'cm-puck-goal' : ''}`} style={{ left: `${event?.x ?? 50}%`, top: `${event?.y ?? 50}%` }} />
  </div>;
}

export default function CardMatch({ onCoins, onSquad, onActiveChange }: {
  onCoins: (coins: number) => void; onSquad: () => void; onActiveChange: (active: boolean) => void;
}) {
  const [lobby, setLobby] = useState<MatchLobby | null>(null);
  const [match, setMatch] = useState<MatchState | null>(null);
  const [difficulty, setDifficulty] = useState<MatchDifficulty>('medium');
  const [tactic, setTactic] = useState<MatchTactic>('balanced');
  const [tempo, setTempo] = useState<MatchTempo>('steady');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [event, setEvent] = useState<MatchEvent | null>(null);
  const [newMatch, setNewMatch] = useState(false);
  const gate = useRef(false);
  const startRequest = useRef<{ request_id: string; difficulty: MatchDifficulty } | null>(null);
  const turnRequest = useRef<{ id: string; body: TurnCommand } | null>(null);
  const mounted = useRef(true);
  const callbacks = useRef({ onCoins, onActiveChange });
  callbacks.current = { onCoins, onActiveChange };

  function accept(next: MatchState) {
    if (!mounted.current) return;
    if (turnRequest.current && (turnRequest.current.id !== next.id || next.period >= turnRequest.current.body.period)) turnRequest.current = null;
    setMatch(next); setNewMatch(false);
    callbacks.current.onCoins(next.coins);
    callbacks.current.onActiveChange(next.status === 'active');
    const last = next.periods[next.periods.length - 1];
    setEvent(last?.events[last.events.length - 1] ?? null);
    if (next.period === 0) setTactic(next.initial_tactic);
  }

  async function load() {
    if (gate.current) return;
    gate.current = true; setBusy(true); setError('');
    try {
      const data = await cardMatchApi.current();
      if (!mounted.current) return;
      setLobby(data);
      callbacks.current.onCoins(data.coins);
      if (data.match) accept(data.match);
      else { setMatch(null); callbacks.current.onActiveChange(false); }
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : 'Не удалось загрузить матч'); }
    finally { gate.current = false; if (mounted.current) setBusy(false); }
  }
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; };
  }, []);

  async function act() {
    if (gate.current) return;
    gate.current = true; setBusy(true); setError('');
    try {
      if (match?.status === 'active') {
        const pending = turnRequest.current ?? { id: match.id, body: {
          request_id: crypto.randomUUID(), period: match.period + 1, tactic, tempo,
        } };
        turnRequest.current = pending;
        const next = await cardMatchApi.advance(pending.id, pending.body);
        turnRequest.current = null;
        accept(next);
      } else {
        startRequest.current ??= { request_id: crypto.randomUUID(), difficulty };
        const next = await cardMatchApi.start(startRequest.current);
        startRequest.current = null;
        accept(next);
      }
    } catch (e) {
      // Recover after a lost response or a turn played in another tab. Keep the
      // original command until we can prove it committed or was rejected.
      let recovered = false;
      try {
        const data = await cardMatchApi.current();
        if (mounted.current) setLobby(data);
        if (data.match) {
          const pending = turnRequest.current;
          recovered = pending ? data.match.id === pending.id && data.match.period >= pending.body.period : data.match.status === 'active';
          if (pending && (data.match.id !== pending.id || data.match.period >= pending.body.period)) turnRequest.current = null;
          if (data.match.status === 'active') startRequest.current = null;
          accept(data.match);
        }
      } catch { /* The retry button retains the same request key. */ }
      if (mounted.current) setError(recovered ? '' : e instanceof Error ? e.message : 'Связь прервалась. Повтори запрос');
    } finally {
      gate.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function nextOpponent() {
    if (gate.current) return;
    gate.current = true; setBusy(true); setError('');
    try {
      const data = await cardMatchApi.current();
      if (!mounted.current) return;
      setLobby(data); setMatch(data.match);
      startRequest.current = null; turnRequest.current = null;
      if (data.match?.status === 'active') accept(data.match);
      else { setNewMatch(true); setEvent(null); }
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : 'Не удалось обновить соперника'); }
    finally { gate.current = false; if (mounted.current) setBusy(false); }
  }

  const active = match?.status === 'active';
  const displayed = newMatch ? null : match;
  const energy = match?.energy ?? lobby?.energy ?? 0;
  const ready = lobby?.ready ?? false;
  const pending = !!turnRequest.current || !!startRequest.current;
  const stamina = displayed?.stamina ?? 100;
  const currentTempo = TEMPOS.find(item => item.key === tempo)!;
  const latest = displayed?.periods[displayed.periods.length - 1];

  return <section className="card-match" aria-label="Матч PVE">
    <div className="cm-heading"><div><span className="cg-kicker">PVE · ХОККЕЙ</span><h2>{active ? 'На тренерском мостике' : 'Выйти на лёд'}</h2></div>
      <span className="cm-energy"><Zap size={16} /> {energy}/{match?.energy_max ?? lobby?.energy_max ?? 10}</span></div>
    {displayed ? <>
      <div className="cm-match-phase">{active ? displayed.period === 0 ? 'Перед первым вбрасыванием' : `Перерыв · впереди ${displayed.period + 1}-й период` : 'Матч завершён'}</div>
      <div className="cm-scoreboard" aria-live="polite">
        <div><img src="/brand/atlant-plate.svg" alt="ASA" /><strong>Твоя команда</strong><small>Рейтинг {displayed.my.ovr}</small></div>
        <b>{displayed.score[0]}<span>:</span>{displayed.score[1]}</b>
        <div><Shield size={30} /><strong>{displayed.opp.name}</strong><small>Рейтинг {displayed.opp.ovr}</small></div>
      </div>
      <div className="cm-period-strip">{[1, 2, 3].map(number => <span key={number} className={number === displayed.period + 1 && active ? 'is-next' : ''}>
        {number}-й <b>{displayed.periods[number - 1]?.goals.join(' : ') ?? '—'}</b></span>)}</div>
    </> : <div className="cm-prematch"><img src="/brand/atlant-plate.svg" alt="ASA" /><div><strong>Твоя команда против ИИ</strong><span>3 периода · 1 энергия</span></div></div>}
    <Rink match={displayed} event={newMatch ? null : event} tactic={tactic} />
    {displayed && <div className="cm-rink-caption"><span>{event ? `${event.minute}′ · ${EVENT_NAMES[event.kind]} · ${event.side === 'home' ? 'ASA' : displayed.opp.name}` : 'Вбрасывание в центре'}</span><span>Броски {displayed.shots.join(' : ')}</span></div>}

    {error && <div className="cm-error" role="alert"><span>{error}</span><button type="button" className="cm-icon-btn" onClick={() => { if (!gate.current) void load(); }} aria-label="Обновить матч" title="Обновить матч"><RotateCw size={18} /></button></div>}
    {!lobby && !error && <p className="cm-loading" role="status">Загружаем состав и матч…</p>}
    {active && displayed && <>
      <div className="cm-coach-status"><div><Swords size={17} /><span>План соперника: <b>{tacticName(displayed.opponent_tactic)}</b></span></div>
        <div><span>Силы команды</span><b>{stamina}%</b></div><meter min={0} max={100} value={stamina} aria-label="Силы команды" /></div>
      <fieldset disabled={busy || pending} className="cm-decisions"><legend>Тактика на {displayed.period + 1}-й период</legend>
        <div className="cm-tactics" role="group" aria-label="Тактика">{TACTICS.map(item => <button key={item.key} type="button" aria-pressed={tactic === item.key} onClick={() => setTactic(item.key)}>{item.name}</button>)}</div>
        <p>{TACTICS.find(item => item.key === tactic)?.effect}</p>
        <label htmlFor="cm-tempo">Темп</label><div className="cm-tempos" id="cm-tempo" role="group" aria-label="Темп">{TEMPOS.map(item => <button key={item.key} type="button" aria-pressed={tempo === item.key} onClick={() => setTempo(item.key)}><strong>{item.name}</strong><small>−{item.cost} сил</small></button>)}</div>
        <p>{currentTempo.effect} · после периода {Math.max(0, stamina - currentTempo.cost)}% сил</p>
      </fieldset>
      <button className="cm-primary" disabled={busy} onClick={() => void act()}><ArrowRight size={19} />{busy ? 'Идёт расчёт периода…' : pending ? 'Повторить запрос' : `Сыграть ${displayed.period + 1}-й период`}</button>
    </>}
    {!active && (!displayed || newMatch) && lobby && <>
      <fieldset className="cm-decisions" disabled={busy || pending}><legend>Соперник</legend><div className="cm-tempos" role="group" aria-label="Сложность">
        {([['easy', 'Разминка', 15], ['medium', 'Равный', 28], ['hard', 'Вызов', 50]] as const).map(([key, name, reward]) => <button type="button" key={key} aria-pressed={difficulty === key} onClick={() => setDifficulty(key)}><strong>{name}</strong><small>Победа +{reward} ₳</small></button>)}
      </div></fieldset>
      {!ready ? <button className="cm-primary" onClick={onSquad}><Users size={19} />Собрать команду</button> : <button className="cm-primary" disabled={busy || (energy < 1 && !pending)} onClick={() => void act()}><Swords size={19} />{busy ? 'Выходим на лёд…' : pending ? 'Повторить запрос' : energy < 1 ? 'Энергия восстанавливается' : 'Начать матч · 1 энергия'}</button>}
      {energy < 1 && lobby.next_energy_at && <p className="cm-loading">Следующая энергия в {new Date(lobby.next_energy_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} <button className="cm-text-btn" onClick={() => void load()}>Обновить</button></p>}
    </>}
    {displayed?.reward && !newMatch && <div className="cm-result" aria-live="polite"><Trophy size={24} /><div><h3>{displayed.reward.result === 'win' ? 'Победа твоей команды' : 'Матч за соперником'}</h3><p>+{displayed.reward.reward_coins} ₳{displayed.reward.coin_capped ? ' · дневной лимит монет' : ''}</p>{displayed.reward.card_drop && <p>Новая карта: {displayed.reward.card_drop.name}</p>}</div><button className="cm-primary" disabled={busy} onClick={() => void nextOpponent()}>Следующий соперник <ArrowRight size={18} /></button></div>}
    {latest && !newMatch && <details className="cm-events"><summary><Crosshair size={16} />События {latest.period}-го периода<span>{latest.goals.join(' : ')}</span></summary>
      <ol>{latest.events.map((item, index) => <li key={index}><button className={event === item ? 'is-selected' : ''} onClick={() => setEvent(item)}><time>{item.minute}′</time><span>{item.side === 'home' ? 'ASA' : 'Соперник'}</span><b>{EVENT_NAMES[item.kind]}</b></button></li>)}</ol>
    </details>}
  </section>;
}
