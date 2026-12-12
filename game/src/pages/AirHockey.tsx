import { useDrill } from '../games/useDrill';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import { AirHockeyGame, HockeyFx, HockeySnapshot, LEVEL_NAMES, renderState, STEP_MS, WIN_SCORE, type TopControl } from '../games/airhockey';
import { hockeyFeel } from '../games/airhockeySound';
import { playEvents, rinkPoint, usePlaySurface, useRinkLoop } from '../games/useRink';
import PvpScreen, { ModeSwitch, usePvpMode } from '../pvp/PvpScreen';
import AirHockeyPvp, { type AirHockeyPvpView } from '../pvp/AirHockeyPvp';
import '../games/airhockey.css';

const LIFT_PX = 34;   // touch: the paddle rides this far above the finger
const MODES: { id: TopControl; label: string }[] = [
  { id: 'easy', label: LEVEL_NAMES.easy }, { id: 'normal', label: LEVEL_NAMES.normal }, { id: 'hard', label: LEVEL_NAMES.hard },
  { id: 'local', label: 'Вдвоём' },
];
function savedMode(): TopControl {
  try { const v = localStorage.getItem('ah-mode'); if (v && MODES.some(m => m.id === v)) return v as TopControl; } catch { /* ok */ }
  return 'normal';
}

function AirHockeyTraining({ modeSwitch }: { modeSwitch: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<TopControl>(savedMode);
  const local = mode === 'local';
  const [score, setScore] = useState<HockeySnapshot>({ player: 0, bot: 0, winner: null, serving: true });
  useDrill('airhockey', !!score.winner);
  const game = useMemo(() => new AirHockeyGame(setScore, mode), []); // eslint-disable-line react-hooks/exhaustive-deps
  const fx = useMemo(() => new HockeyFx(), []);
  const stats=useRef({hits:0,peak:0,banks:0,wall:false,side:''});
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const keys = useRef(new Set<string>());
  const pointers = useRef(new Map<number, 'bottom' | 'top'>());
  const acc = useRef(0);
  usePlaySurface();

  function pause(value: boolean) { pausedRef.current = value; setPaused(value); keys.current.clear(); }

  // No destroy() on unmount: StrictMode re-runs effects on the same memoized game; the engine is plain garbage.
  useEffect(() => {
    const visibility = () => { if (document.hidden) pause(true); };
    const blur = () => pause(true);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', blur);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('blur', blur); };
  }, []);

  useRinkLoop(canvas, elapsed => {
    if (!pausedRef.current && !document.hidden) {
      acc.current += elapsed;
      let steps = 0;
      while (acc.current >= STEP_MS && steps < 8) {
        const held = keys.current;
        const dx = Number(held.has('ArrowRight') || held.has('KeyD')) - Number(held.has('ArrowLeft') || held.has('KeyA'));
        const dy = Number(held.has('ArrowDown') || held.has('KeyS')) - Number(held.has('ArrowUp') || held.has('KeyW'));
        if (dx || dy) { const l = Math.hypot(dx, dy); game.setTarget(game.player.position.x + dx / l * 18, game.player.position.y + dy / l * 18); }
        game.step(); acc.current -= STEP_MS; steps += 1;
      }
      if (steps === 8) acc.current = 0; // a long hitch: drop time instead of fast-forwarding
    } else { acc.current = 0; return null; } // paused: the last frame stays exactly as it was
    for(const event of game.events){
      const x=stats.current;
      if(event.kind==='paddle'){
        x.peak=Math.max(x.peak,++x.hits); x.wall=false; x.side=event.side||'';
      }else if(event.kind==='wall')x.wall=true;
      else if(event.kind==='goal'){
        if(x.wall&&x.side===event.side)x.banks++;
        x.hits=0; x.side=''; x.wall=false;
      }
    }
    playEvents(game.events, fx, 'bottom');
    return renderState(game, Math.min(1, acc.current / STEP_MS));
  }, fx, setError);

  // The scorer's goal glows and the number pops once; purely visual.
  const goals = useRef({ player: 0, bot: 0 });
  const [goal, setGoal] = useState<{ side: 'player' | 'bot'; n: number } | null>(null);
  useEffect(() => {
    const before = goals.current; goals.current = { player: score.player, bot: score.bot };
    const side = score.player > before.player ? 'player' : score.bot > before.bot ? 'bot' : null;
    if (!side) { if (!score.player && !score.bot) setGoal(null); return; }
    setGoal(value => ({ side, n: (value?.n ?? 0) + 1 }));
    const timer = window.setTimeout(() => setGoal(null), 1400);
    return () => window.clearTimeout(timer);
  }, [score.player, score.bot]);

  const them = local ? 'Игрок 2' : 'Компьютер';
  const winner = score.winner === 'player' ? (local ? 'Победили синие' : 'Вы победили!') : score.winner === 'bot' ? (local ? 'Победили красные' : 'Победил компьютер') : '';
  const status = winner || (paused ? 'Пауза' : score.serving ? 'Подача' : `Матч до ${WIN_SCORE} голов`);
  const keyCodes = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
  function reset() { stats.current={hits:0,peak:0,banks:0,wall:false,side:''}; game.reset(); fx.flash = null; pause(false); canvas.current?.focus(); }
  function chooseMode(next: TopControl) {
    setMode(next); game.control = next;
    try { localStorage.setItem('ah-mode', next); } catch { /* ok */ }
    reset();
  }
  function pointer(event: React.PointerEvent<HTMLCanvasElement>) {
    if (pausedRef.current || score.winner || (event.pointerType === 'mouse' && event.buttons !== 1)) return;
    const p = rinkPoint(event, event.currentTarget, LIFT_PX);
    const side = pointers.current.get(event.pointerId) ?? 'bottom';
    if (side === 'top') game.setTopTarget(p.x, p.y + p.lift);
    else game.setTarget(p.x, p.y - p.lift);
  }

  return <section className="airhockey-page asa-hut hut-game hg-airhockey">
    <HutGameHead kicker={local ? 'Вдвоём на одном телефоне' : `Против компьютера · ${LEVEL_NAMES[mode as keyof typeof LEVEL_NAMES] ?? ''}`} title="Аэрохоккей">
      <button className="hg-icon airhockey-icon" onClick={() => { pause(!paused); canvas.current?.focus(); }} disabled={Boolean(winner)}
        aria-label={paused ? 'Продолжить' : 'Пауза'} title={paused ? 'Продолжить' : 'Пауза'}>{paused ? <Play size={20} /> : <Pause size={20} />}</button>
      <button className="hg-icon airhockey-icon" onClick={reset} aria-label="Новый матч" title="Новый матч"><RotateCcw size={20} /></button>
    </HutGameHead>
    {modeSwitch}
    <div className="ah-chips airhockey-levels" role="group" aria-label="Соперник">
      {MODES.map(m => <button key={m.id} className="ah-chip" aria-pressed={mode === m.id} onClick={() => chooseMode(m.id)}>{m.label}</button>)}
    </div>
    <div className="hg-score airhockey-score" aria-label={`Счёт: ${local ? 'синие' : 'вы'} ${score.player}, ${local ? 'красные' : 'компьютер'} ${score.bot}`}>
      <div className="hg-side" data-side="home" data-active={goal?.side === 'player'}>
        <span className="hg-side-copy"><span className="hg-side-name">{local ? 'Игрок 1' : 'Вы'}</span><span className="hg-side-sub">синие</span></span>
        <b className="hg-side-val" data-pop={goal?.side === 'player'} key={`p${score.player}`}>{score.player}</b>
      </div>
      <div className="hg-mid" aria-hidden="true"><small>до {WIN_SCORE}</small><b>:</b></div>
      <div className="hg-side" data-side="away" data-active={goal?.side === 'bot'}>
        <span className="hg-side-copy"><span className="hg-side-name">{them}</span><span className="hg-side-sub">красные</span></span>
        <b className="hg-side-val" data-pop={goal?.side === 'bot'} key={`b${score.bot}`}>{score.bot}</b>
      </div>
    </div>
    <p className="airhockey-status" role="status" data-tone={score.winner ? (score.winner === 'player' ? 'win' : 'loss') : undefined}>{status}</p>
    <div className="airhockey-rink" data-local={local}>
      <canvas ref={canvas} tabIndex={0}
        aria-label={local ? 'Аэрохоккей вдвоём: синий игрок ведёт биту в нижней половине, красный — в верхней.' : 'Аэрохоккей. Ваша синяя бита внизу. Управление перетаскиванием, стрелками или WASD. Пробел: пауза.'}
        onPointerDown={event => {
          hockeyFeel.unlock();
          event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId);
          const p = rinkPoint(event, event.currentTarget, 0);
          pointers.current.set(event.pointerId, local && p.y < 330 ? 'top' : 'bottom');
          pointer(event);
        }}
        onPointerMove={pointer}
        onPointerUp={event => { pointers.current.delete(event.pointerId); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
        onPointerCancel={event => { pointers.current.delete(event.pointerId); if (!local) pause(true); }}
        onKeyDown={event => {
          if (keyCodes.includes(event.code)) { event.preventDefault(); keys.current.add(event.code); }
          if ((event.code === 'Space' || event.code === 'Escape') && !event.repeat) { event.preventDefault(); pause(!pausedRef.current); }
        }}
        onKeyUp={event => { if (keyCodes.includes(event.code)) { event.preventDefault(); keys.current.delete(event.code); } }}
        onBlur={() => keys.current.clear()} />
      {goal && !winner && <div className="airhockey-goal" data-side={goal.side} key={goal.n} aria-hidden="true">
        <span>Гол!</span><small>{local ? (goal.side === 'player' ? 'забили синие' : 'забили красные') : goal.side === 'player' ? 'забили вы' : 'забил компьютер'}</small>
      </div>}
      {(paused || winner) && <div className="airhockey-overlay hg-overlay">
        {winner ? <HutResult tone={local ? 'win' : score.winner === 'player' ? 'win' : 'loss'} title={local ? winner : score.winner === 'player' ? 'Победа' : 'Поражение'}
          detail={<><Trophy size={14} aria-hidden="true" /> Итоговый счёт <b className="ah-num">{score.player} : {score.bot}</b> · от борта {stats.current.banks} · длиннейший розыгрыш {stats.current.peak} уд.</>}>
          <button className={`ah-btn ${score.winner === 'player' ? 'gold' : 'primary'}`} onClick={reset}><RotateCcw size={20} />Новый матч</button>
        </HutResult> : <div className="airhockey-pause">
          <Pause size={30} aria-hidden="true" />
          <h2>Пауза</h2>
          <button className="ah-btn primary" onClick={() => { pause(false); canvas.current?.focus(); }}><Play size={20} />Продолжить</button>
        </div>}
      </div>}
    </div>
    {error && <p className="ah-error" role="alert">{error}</p>}
    <p className="airhockey-note hg-note">{local ? 'Каждый ведёт биту в своей половине · без XP и монет' : 'Тренировка без ставок, XP и монет · бита идёт чуть выше пальца'}</p>
  </section>;
}

/** «Против ИИ» (три уровня или вдвоём на одном телефоне) и «С атлетом» — онлайн-матч без наград. */
export default function AirHockey() {
  const { pvp } = usePvpMode();
  if (pvp) return <PvpScreen<AirHockeyPvpView> game="airhockey" className="hg-airhockey" kicker="Онлайн · без наград">{props => <AirHockeyPvp {...props} />}</PvpScreen>;
  return <AirHockeyTraining modeSwitch={<ModeSwitch pvp={false} />} />;
}
