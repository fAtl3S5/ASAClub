import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, RotateCcw, Wifi, WifiOff } from 'lucide-react';
import { HutResult } from '../components/HutGameHead';
import { AirHockeyGame, HockeyFx, PLAYER_BOUNDS, RINK, renderState, STEP_MS, type Point, type RenderState } from '../games/airhockey';
import { hockeyFeel } from '../games/airhockeySound';
import { playEvents, rinkPoint, usePlaySurface, useRinkLoop } from '../games/useRink';
import { pvpApi } from './api';
import { resultDetail, type PvpGameProps } from './PvpScreen';
import '../games/airhockey.css';

/**
 * Online air hockey. The challenger's phone (seat 0) is the host: it runs the physics and streams 30 snapshots a
 * second through the server; the guest sends only its paddle target and draws the puck ~100 ms in the past,
 * interpolating between snapshots (its own paddle is drawn at the finger, so it never feels laggy).
 * Both players see their own goal at the bottom: the guest's view is the host's rotated 180 degrees.
 */
export interface AirHockeyPvpView { score: [number, number]; win: number; host: boolean }

type Phase = 'connecting' | 'waiting' | 'countdown' | 'playing' | 'away' | 'reconnecting' | 'ended';
type Msg = { t: string; [k: string]: any };

const W = RINK.width, H = RINK.height;
const flip = (p: Point): Point => ({ x: W - p.x, y: H - p.y });
const LIFT_PX = 34;
const INTERP_MS = 100;

function wsUrl(path: string, ticket: string): string {
  const base = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';
  const origin = base.startsWith('http') ? base.replace(/^http/, 'ws') : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${base}`;
  return `${origin}${path}?ticket=${encodeURIComponent(ticket)}`;
}

export default function AirHockeyPvp({ state, receivedAt: _receivedAt }: PvpGameProps<AirHockeyPvpView>) {
  void _receivedAt;
  const seat = state.my_seat ?? 0;
  const host = seat === 0;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>(state.status === 'active' ? 'connecting' : 'ended');
  const [score, setScore] = useState<[number, number]>(() => (state.view?.score ?? [0, 0]) as [number, number]); // [me, them]
  const [count, setCount] = useState(0);
  const [rtt, setRtt] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [end, setEnd] = useState<{ winner: number | null; result: string } | null>(null);
  const [goalFlash, setGoalFlash] = useState<{ mine: boolean; n: number } | null>(null);
  const [awayLeft, setAwayLeft] = useState(0);
  const fx = useMemo(() => new HockeyFx(), []);
  const game = useMemo(() => host ? new AirHockeyGame(() => {}, 'remote') : null, [host]);
  const ws = useRef<WebSocket | null>(null);
  const running = useRef(false);
  const ended = useRef(false);
  const acc = useRef(0);
  const seq = useRef(0);
  const pendingFx = useRef<number[]>([0, 0, 0, 0]);
  // guest side
  const snaps = useRef<{ at: number; d: number[] }[]>([]);
  const mine = useRef<Point>({ x: W / 2, y: H - 95 });
  const lastInput = useRef({ at: 0, x: 0, y: 0 });
  usePlaySurface();

  // No destroy() on unmount: StrictMode re-runs effects on the same memoized game; the engine is plain garbage.
  if (game) game.winScore = Infinity;

  function send(msg: Msg) {
    const sock = ws.current;
    if (sock && sock.readyState === WebSocket.OPEN) sock.send(JSON.stringify(msg));
  }

  // ── connection with automatic reconnects ──
  useEffect(() => {
    if (state.status !== 'active') return undefined;
    let stop = false, retry = 0, timer = 0;
    const ping = window.setInterval(() => send({ t: 'ping', c: Math.round(performance.now()) }), 2000);
    async function connect() {
      if (stop || ended.current) return;
      try {
        const { ticket, path } = await pvpApi.ticket(state.id);
        if (stop) return;
        const sock = new WebSocket(wsUrl(path, ticket));
        ws.current = sock;
        sock.onopen = () => { retry = 0; setError(''); };
        sock.onmessage = event => { try { handle(JSON.parse(event.data)); } catch { /* ignore */ } };
        sock.onclose = () => {
          if (ws.current === sock) ws.current = null;
          running.current = false;
          if (stop || ended.current) return;
          setPhase('reconnecting');
          retry += 1;
          timer = window.setTimeout(connect, Math.min(5000, 800 * retry));
        };
      } catch (err) {
        if (stop) return;
        const text = err instanceof Error ? err.message : '';
        if (/не активен|не найден/i.test(text)) { setPhase('ended'); return; }
        setError(text || 'Нет связи. Переподключаемся…'); setPhase('reconnecting');
        retry += 1; timer = window.setTimeout(connect, Math.min(5000, 800 * retry));
      }
    }
    void connect();
    return () => { stop = true; window.clearInterval(ping); window.clearTimeout(timer); ws.current?.close(); ws.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, state.status === 'active']);

  function adopt(server: number[]) {
    const me = server[seat] ?? 0, them = server[1 - seat] ?? 0;
    setScore([me, them]);
    if (game) game.setScore(server[0] ?? 0, server[1] ?? 0);
  }

  function handle(msg: Msg) {
    if (msg.t === 'hello') {
      adopt(msg.score);
      setPhase('waiting'); // the server sends «start» as soon as both players are connected
    } else if (msg.t === 'peer') {
      if (!msg.online) { running.current = false; setPhase('away'); setAwayLeft(Math.round(msg.grace ?? 20)); }
      else setPhase(p => p === 'away' ? 'waiting' : p);
    } else if (msg.t === 'start') {
      adopt(msg.score);
      running.current = false; setPhase('countdown'); setCount(msg.resumed ? 2 : 3);
    } else if (msg.t === 'pong') {
      setRtt(Math.max(1, Math.round(performance.now() - Number(msg.c))));
    } else if (msg.t === 's' && !host) {
      snaps.current.push({ at: performance.now(), d: msg.d });
      if (snaps.current.length > 30) snaps.current.shift();
      const mask = msg.d[10] | 0;
      if (mask) {
        const at = flip({ x: msg.d[11], y: msg.d[12] }), power = msg.d[13] ?? 0.5;
        if (mask & 1) { fx.burst(at.x, at.y, power, 196); hockeyFeel.paddle(power, at.y > H / 2); }
        if (mask & 2) hockeyFeel.wall(power);
      }
    } else if (msg.t === 'i' && host && game) {
      const [x, y] = msg.d as number[];
      game.setTopTarget(x, y);
    } else if (msg.t === 'goal') {
      adopt(msg.score);
      const mineGoal = msg.by === seat;
      setGoalFlash(g => ({ mine: mineGoal, n: (g?.n ?? 0) + 1 }));
      if (!host) { fx.goal(mineGoal ? 'bottom' : 'top'); hockeyFeel.goal(mineGoal); }
    } else if (msg.t === 'end') {
      ended.current = true; running.current = false;
      adopt(msg.score); setEnd({ winner: msg.winner, result: msg.result }); setPhase('ended');
    } else if (msg.t === 'error') {
      setError(msg.message || 'Ошибка матча');
    }
  }

  // countdown before the puck drops
  useEffect(() => {
    if (phase !== 'countdown') return undefined;
    if (count <= 0) { running.current = true; acc.current = 0; setPhase('playing'); return undefined; }
    const timer = window.setTimeout(() => setCount(c => c - 1), 700);
    return () => window.clearTimeout(timer);
  }, [phase, count]);
  useEffect(() => {
    if (phase !== 'away') return undefined;
    const timer = window.setInterval(() => setAwayLeft(n => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    if (!goalFlash) return undefined;
    const timer = window.setTimeout(() => setGoalFlash(null), 1400);
    return () => window.clearTimeout(timer);
  }, [goalFlash]);

  // ── frames ──
  const frame = (elapsed: number): RenderState | null => {
    if (host && game) {
      if (running.current) {
        acc.current += elapsed;
        let steps = 0;
        while (acc.current >= STEP_MS && steps < 8) {
          game.step(); acc.current -= STEP_MS; steps += 1; seq.current += 1;
          for (const e of game.events) {
            if (e.kind === 'paddle') pendingFx.current = [pendingFx.current[0] | 1, e.x, e.y, Math.round(e.power * 100) / 100];
            else if (e.kind === 'wall') pendingFx.current = [pendingFx.current[0] | 2, e.x, e.y, Math.round(e.power * 100) / 100];
            else if (e.kind === 'goal') send({ t: 'goal', by: e.side === 'bottom' ? 0 : 1 });
          }
          playEvents(game.events, fx, 'bottom');
          if (seq.current % 4 === 0) { send({ t: 's', d: game.packet(seq.current, pendingFx.current) }); pendingFx.current = [0, 0, 0, 0]; }
        }
        if (steps === 8) acc.current = 0;
      }
      return renderState(game, Math.min(1, acc.current / STEP_MS));
    }
    // guest: interpolate the host's stream ~100 ms behind real time
    const now = performance.now();
    if (running.current && (now - lastInput.current.at > 33) && (mine.current.x !== lastInput.current.x || mine.current.y !== lastInput.current.y)) {
      const h = flip(mine.current);
      send({ t: 'i', d: [Math.round(h.x * 10) / 10, Math.round(h.y * 10) / 10] });
      lastInput.current = { at: now, x: mine.current.x, y: mine.current.y };
    }
    const list = snaps.current;
    if (!list.length) return { puck: { x: W / 2, y: H / 2 }, bottom: mine.current, top: { x: W / 2, y: 95 }, goalSide: null };
    const t = now - INTERP_MS;
    let a = list[0], b = list[list.length - 1];
    for (let i = list.length - 1; i > 0; i -= 1) if (list[i - 1].at <= t) { a = list[i - 1]; b = list[i]; break; }
    let puck: Point, top: Point;
    if (t >= b.at) {
      const ahead = Math.min(60, t - b.at) / STEP_MS; // brief extrapolation if a packet is late
      puck = { x: b.d[1] + b.d[3] * ahead, y: b.d[2] + b.d[4] * ahead }; top = { x: b.d[5], y: b.d[6] };
    } else {
      const k = b.at > a.at ? (t - a.at) / (b.at - a.at) : 1;
      const lerp = (i: number) => a.d[i] + (b.d[i] - a.d[i]) * Math.max(0, Math.min(1, k));
      puck = { x: lerp(1), y: lerp(2) }; top = { x: lerp(5), y: lerp(6) };
    }
    return { puck: flip(puck), top: flip(top), bottom: mine.current, goalSide: null, speed: Math.hypot(b.d[3], b.d[4]) * 120 };
  };
  useRinkLoop(canvas, frame, fx, setError);

  function pointer(event: React.PointerEvent<HTMLCanvasElement>) {
    if (event.pointerType === 'mouse' && event.buttons !== 1) return;
    const p = rinkPoint(event, event.currentTarget, LIFT_PX);
    if (host && game) game.setTarget(p.x, p.y - p.lift);
    else mine.current = {
      x: Math.max(PLAYER_BOUNDS.minX, Math.min(PLAYER_BOUNDS.maxX, p.x)),
      y: Math.max(PLAYER_BOUNDS.minY, Math.min(PLAYER_BOUNDS.maxY, p.y - p.lift)),
    };
  }

  const finished = phase === 'ended' || state.status === 'finished';
  const outcome = end ? (end.winner === null ? 'draw' : end.winner === seat ? 'win' : 'loss') : state.outcome;
  const opponent = (host ? state.opponent_name : state.challenger_name) || 'Соперник';
  const finalScore = end || state.status !== 'finished' ? score : ((state.view?.score ?? score) as [number, number]);
  const banner = phase === 'connecting' ? 'Подключаемся к матчу…' : phase === 'waiting' ? `Ждём, пока ${opponent} откроет матч…`
    : phase === 'countdown' ? 'Приготовились!' : phase === 'away' ? `Соперник отключился · победа через ${awayLeft} с, если не вернётся`
      : phase === 'reconnecting' ? 'Связь потеряна — переподключаемся…' : phase === 'playing' ? `Матч до ${state.view?.win ?? 7} голов` : 'Матч окончен';
  const detail = end ? (end.result === 'disconnect' ? (outcome === 'win' ? 'Соперник не вернулся в игру.' : 'Вы не вернулись в игру вовремя.')
    : end.result === 'resign' ? (outcome === 'win' ? 'Соперник сдался.' : 'Вы сдались.') : end.result === 'abandoned' ? 'Оба игрока покинули матч.' : '')
    : resultDetail(state);

  return <div className="airhockey-online">
    <div className="hg-score airhockey-score" aria-label={`Счёт: вы ${finalScore[0]}, ${opponent} ${finalScore[1]}`}>
      <div className="hg-side" data-side="home" data-active={goalFlash?.mine === true}>
        <span className="hg-side-copy"><span className="hg-side-name">Вы</span><span className="hg-side-sub">синие · {host ? 'хост' : 'гость'}</span></span>
        <b className="hg-side-val" data-pop={goalFlash?.mine === true} key={`m${finalScore[0]}`}>{finalScore[0]}</b>
      </div>
      <div className="hg-mid" aria-hidden="true"><small>{rtt !== null && !finished ? `${rtt} мс` : `до ${state.view?.win ?? 7}`}</small><b>:</b></div>
      <div className="hg-side" data-side="away" data-active={goalFlash?.mine === false}>
        <span className="hg-side-copy"><span className="hg-side-name">{opponent}</span><span className="hg-side-sub">красные</span></span>
        <b className="hg-side-val" data-pop={goalFlash?.mine === false} key={`t${finalScore[1]}`}>{finalScore[1]}</b>
      </div>
    </div>
    <p className="airhockey-status" role="status" data-tone={finished ? (outcome === 'win' ? 'win' : 'loss') : undefined}>
      {phase === 'playing' ? <Wifi size={13} aria-hidden="true" /> : phase === 'away' || phase === 'reconnecting' ? <WifiOff size={13} aria-hidden="true" /> : null} {banner}
    </p>
    <div className="airhockey-rink">
      <canvas ref={canvas} tabIndex={0} aria-label="Онлайн-аэрохоккей. Ваша синяя бита внизу, ведите её пальцем."
        onPointerDown={event => { hockeyFeel.unlock(); event.currentTarget.setPointerCapture(event.pointerId); pointer(event); }}
        onPointerMove={pointer}
        onPointerUp={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} />
      {goalFlash && !finished && <div className="airhockey-goal" data-side={goalFlash.mine ? 'player' : 'bot'} key={goalFlash.n} aria-hidden="true">
        <span>Гол!</span><small>{goalFlash.mine ? 'забили вы' : `забил ${opponent}`}</small></div>}
      {!finished && phase !== 'playing' && <div className="airhockey-overlay hg-overlay airhockey-wait">
        <div className="airhockey-pause">
          {phase === 'countdown' ? <b className="airhockey-count" key={count}>{count || 'Старт'}</b> : <WifiOff size={28} aria-hidden="true" />}
          <h2>{phase === 'countdown' ? 'Приготовились' : phase === 'waiting' ? 'Ждём соперника' : phase === 'away' ? 'Соперник пропал' : 'Подключение'}</h2>
          <p>{banner}</p>
        </div>
      </div>}
      {finished && <div className="airhockey-overlay hg-overlay">
        <HutResult tone={(outcome ?? 'draw') as 'win' | 'loss' | 'draw'} title={outcome === 'win' ? 'Победа' : outcome === 'loss' ? 'Поражение' : 'Матч окончен'}
          detail={<>{detail ? `${detail} ` : ''}Счёт <b className="ah-num">{finalScore[0]} : {finalScore[1]}</b></>}>
          <Link className={`ah-btn ${outcome === 'win' ? 'gold' : 'primary'}`} to={{ search: '?mode=pvp' }}><RotateCcw size={20} />Новый вызов</Link>
        </HutResult>
      </div>}
    </div>
    {error && <p className="ah-error" role="alert">{error}</p>}
    {!finished && <div className="pvp-resign"><button className="ah-btn line" onClick={() => { if (window.confirm('Сдаться? Победа уйдёт сопернику.')) send({ t: 'resign' }); }}>
      <Flag size={16} />Сдаться</button></div>}
    <p className="airhockey-note hg-note">Онлайн-матч с атлетом · без ставок, XP и монет · пропал больше 20 с — техническое поражение</p>
  </div>;
}
