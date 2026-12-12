import { useDrill } from '../games/useDrill';
import { useEffect, useRef, useState } from 'react';
import { Crown, RotateCcw, RefreshCw } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import CheckersBoard3D, { CheckersTray } from '../components/CheckersBoard3D';
import { CheckersState, fetchTraining, matchingMoves, previewPieces } from '../games/checkers';
import '../games/checkers.css';
import type { ReactNode } from 'react';
import PvpScreen, { ModeSwitch, usePvpMode } from '../pvp/PvpScreen';
import CheckersPvp, { type CheckersPvpView } from '../pvp/CheckersPvp';

function CheckersTraining({ modeSwitch }: { modeSwitch: ReactNode }) {
  const [state, setState] = useState<CheckersState | null>(null);
  const [prefix, setPrefix] = useState<number[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const pending = useRef<number[][]>([]);
  const active = useRef<AbortController | null>(null);
  const locked = useRef(false);

  async function load(history: number[][]) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    pending.current = history;
    locked.current = true;
    setBusy(true); setError('');
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const next = await fetchTraining(history, controller.signal);
      if (active.current !== controller) return;
      setState(next); setPrefix([]);
    } catch (err) {
      if (active.current !== controller) return;
      setError(controller.signal.aborted ? 'Ответ не получен. Повторите ход.' :
        err instanceof Error ? err.message : 'Не удалось загрузить партию.');
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) { locked.current = false; setBusy(false); }
    }
  }

  useEffect(() => {
    void load([]);
    return () => { const old = active.current; active.current = null; old?.abort(); };
  }, []);

  const candidates = state ? matchingMoves(state.legal, prefix) : [];
  const nextSquares = new Set(prefix.length ? candidates.map(m => m.steps[prefix.length]) : []);
  const selectable = new Set(state?.legal.map(m => m.steps[0]));
  const shown = state ? previewPieces(state, prefix) : [];
  const capture = Boolean(state?.legal.some(m => m.captures.length));
  const status = error ? 'Партия приостановлена' : busy ? (state ? 'Ход соперника: компьютер думает…' : 'Подготовка партии...') :
    state?.result === 'white' ? 'Вы победили' : state?.result === 'black' ? 'Победил компьютер' :
    state?.result === 'draw' ? 'Ничья' : prefix.length > 1 ? 'Продолжите взятие' :
    capture ? 'Ваш ход: обязательное взятие' : 'Ваш ход';

  function pick(square: number) {
    if (!state || locked.current || error || state.result || state.turn !== 'white') return;
    if (nextSquares.has(square)) {
      const next = [...prefix, square];
      setPrefix(next);
      const complete = matchingMoves(state.legal, next).find(m => m.steps.length === next.length);
      if (complete) void load([...state.history, complete.steps]);
    } else if (prefix.length < 2 && selectable.has(square)) {
      setPrefix(prefix[0] === square ? [] : [square]);
    }
  }

  const lastSteps = new Set(!prefix.length && state?.history.length ? state.history[state.history.length - 1] : []);
  const whiteCount = state?.pieces.filter(p => p.color === 'white').length ?? 12;
  const blackCount = state?.pieces.filter(p => p.color === 'black').length ?? 12;
  const thinking = busy && !!state && !error;
  const tone = state?.result === 'white' ? 'win' : state?.result === 'black' ? 'loss' : state?.result === 'draw' ? 'draw' : undefined;
  useDrill('checkers', !!tone);
  const myTurn = !!state && !busy && !error && !state.result && state.turn === 'white';
  const turnTone = tone ?? (error ? 'alert' : myTurn ? (capture || prefix.length > 1 ? 'capture' : 'mine') : 'theirs');
  function restart() { setState(null); setPrefix([]); void load([]); }

  return <section className="checkers-page asa-hut hut-game hg-checkers">
    <HutGameHead kicker="Русские шашки · тренировка" title="Шашки">
      <button className="hg-icon checkers-icon" onClick={restart}
        aria-label="Новая партия" title="Новая партия"><RotateCcw size={20} /></button>
    </HutGameHead>
    {modeSwitch}
    <div className="hg-score" aria-label={`На доске: ваших шашек ${whiteCount}, у компьютера ${blackCount}`}>
      <div className="hg-side" data-side="home" data-active={!state?.result && !busy && !error}>
        <span className="hg-side-copy"><span className="hg-side-name">Вы</span><span className="hg-side-sub"><i className="hg-dot white" aria-hidden="true" />белые</span></span>
        <b className="hg-side-val">{whiteCount}</b>
      </div>
      <div className="hg-mid" aria-hidden="true"><small>шашки</small><b>VS</b></div>
      <div className="hg-side" data-side="away" data-active={thinking}>
        <span className="hg-side-copy"><span className="hg-side-name">Компьютер</span><span className="hg-side-sub"><i className="hg-dot black" aria-hidden="true" />{thinking ? 'думает…' : 'чёрные'}</span></span>
        <b className="hg-side-val">{blackCount}</b>
      </div>
    </div>
    <p className="checkers-status hg-status" role="status" data-result={Boolean(state?.result)} data-tone={tone} data-turn={turnTone}>{status}</p>
    <CheckersTray color="white" count={12 - whiteCount} label={`Компьютер взял ваших шашек: ${12 - whiteCount}`} />
    <CheckersBoard3D pieces={shown} prefix={prefix} targets={nextSquares} last={lastSteps} busy={busy} onPick={pick}
      movable={new Set(!prefix.length && !busy && !error && !state?.result ? selectable : [])}
      enabled={square => !busy && !error && !state?.result && (nextSquares.has(square) || (prefix.length < 2 && selectable.has(square)))} />
    <CheckersTray color="black" count={12 - blackCount} label={`Вы взяли шашек: ${12 - blackCount}`} />
    {error && <div className="checkers-error" role="alert"><p className="ah-error">{error}</p><button className="ah-btn line wide" onClick={() => void load(pending.current)}><RefreshCw size={16} /> Повторить</button></div>}
    {tone && <HutResult tone={tone} title={tone === 'win' ? 'Победа' : tone === 'loss' ? 'Поражение' : 'Ничья'}
      detail={state?.reason === 'training_limit' ? 'Достигнут лимит тренировки: 80 ходов каждой стороны.'
        : `На доске: ваших шашек ${whiteCount}, у компьютера ${blackCount}.`}>
      <button className={`ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} onClick={restart}><RotateCcw size={18} /> Новая партия</button>
    </HutResult>}
    {state?.reason === 'training_limit' && !tone && <p className="checkers-note hg-note">Достигнут лимит тренировки: 80 ходов каждой стороны.</p>}
    <p className="checkers-note hg-note">Тренировка без ставок, XP и монет</p>
    <details className="checkers-rules hg-rules"><summary>Правила партии</summary>
      <p>Простая шашка ходит вперёд по диагонали на одну клетку, бьёт вперёд и назад. Взятие обязательно, начатую серию нужно закончить. При выборе серий можно взять любую, не обязательно самую длинную.</p>
      <p>Дамка ходит и бьёт на любое расстояние по диагонали. На последнем ряду шашка сразу становится дамкой, в том числе внутри серии. Взятые фигуры блокируют диагональ до конца серии и повторно не бьются.</p>
      <p>Победа: у соперника нет фигур или допустимого хода. Ничьи определяются движком русских шашек; дополнительно тренировка ограничена 160 полуходами. Вы играете белыми.</p>
    </details>
  </section>;
}

/** «Против ИИ» — the training above; «С атлетом» — lobby and server-judged games without rewards (src/pvp). */
export default function Checkers() {
  const { pvp } = usePvpMode();
  if (pvp) return <PvpScreen<CheckersPvpView> game="checkers" kicker="Русские шашки · с атлетом">{props => <CheckersPvp {...props} />}</PvpScreen>;
  return <CheckersTraining modeSwitch={<ModeSwitch pvp={false} />} />;
}
