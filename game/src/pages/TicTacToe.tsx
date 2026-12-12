import { useDrill } from '../games/useDrill';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RotateCcw } from 'lucide-react';
import HutGameHead from '../components/HutGameHead';
import '../puzzle-games.css';

// «Крестики-нолики»: classic 3×3 on an ice board — sticks (X) against pucks (O). Alone against the computer
// (three levels: the top one plays perfect minimax, the others sometimes pick a random move) or two players on
// one phone. The first move alternates; the series score is kept for the session.

type Mark = 'X' | 'O';
type Cell = Mark | null;
type Mode = 'duo' | 'easy' | 'normal' | 'hard';
type Result = { winner: Mark | 'draw'; line: number[] | null };
const MODES: { id: Mode; label: string; blunder: number }[] = [
  { id: 'duo', label: 'Вдвоём', blunder: 0 }, { id: 'easy', label: 'ИИ юниор', blunder: .6 }, { id: 'normal', label: 'ИИ профи', blunder: .25 }, { id: 'hard', label: 'ИИ НХЛ', blunder: 0 },
];
const MODE_KEY = 'asa.ttt.mode';
const AI_DELAY = 520;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const EMPTY: Cell[] = Array(9).fill(null);
const winner = (b: Cell[]): { who: Mark; line: number[] } | null => {
  for (const l of LINES) { const v = b[l[0]]; if (v && v === b[l[1]] && v === b[l[2]]) return { who: v, line: l }; }
  return null;
};
const check = (b: Cell[]): Result | null => { const w = winner(b); return w ? { winner: w.who, line: w.line } : b.every(Boolean) ? { winner: 'draw', line: null } : null; };
const empties = (b: Cell[]) => b.map((c, i) => c ? -1 : i).filter(i => i >= 0);
/** Perfect play; shorter wins and longer losses score better. */
function minimax(b: Cell[], me: Mark, turn: Mark, depth = 0): { score: number; move: number } {
  const w = winner(b);
  if (w) return { score: w.who === me ? 10 - depth : depth - 10, move: -1 };
  const free = empties(b);
  if (!free.length) return { score: 0, move: -1 };
  let best = { score: turn === me ? -99 : 99, move: free[0] };
  for (const i of free) {
    b[i] = turn;
    const { score } = minimax(b, me, turn === 'X' ? 'O' : 'X', depth + 1);
    b[i] = null;
    if (turn === me ? score > best.score : score < best.score) best = { score, move: i };
  }
  return best;
}
const haptic = (kind: 'success' | 'error' | 'warning') => { try { (window as any).Telegram?.WebApp?.HapticFeedback?.notificationOccurred(kind); } catch { /* no haptics */ } };
const isMode = (v: unknown): v is Mode => MODES.some(m => m.id === v);

/** Cell centre in % of the 3×3 grid area. */
const centre = (i: number) => ({ x: ((i % 3) + .5) * 100 / 3, y: (Math.floor(i / 3) + .5) * 100 / 3 });
const EXT = 34 / 310 * 100;   // the gold line runs a little past the outer marks

function StickX({ size }: { size?: number }) {
  return <svg className="pzg-tt-x" viewBox="0 0 72 72" width={size} height={size} aria-hidden="true" fill="none">
    <path className={size ? undefined : 'stroke-a'} d="M12 10L56 54Q60 58 66 56" /><path className={size ? undefined : 'stroke-b'} d="M60 10L16 54Q12 58 6 56" />
  </svg>;
}
function PuckO({ size }: { size?: number }) {
  return <svg className="pzg-tt-o" viewBox="0 0 72 72" width={size} height={size} aria-hidden="true">
    <circle cx="36" cy="36" r="22" className="fill" /><circle className={size ? 'ring' : 'ring stroke-o'} cx="36" cy="36" r="22" />
  </svg>;
}

export default function TicTacToe() {
  const [mode, setMode] = useState<Mode>(() => { try { const v = localStorage.getItem(MODE_KEY); return isMode(v) ? v : 'normal'; } catch { return 'normal'; } });
  const ai = mode !== 'duo';
  const [board, setBoard] = useState<Cell[]>(EMPTY);
  const [turn, setTurn] = useState<Mark>('X');
  const [first, setFirst] = useState<Mark>('X');   // who opened this game; alternates
  const [score, setScore] = useState({ X: 0, O: 0, draw: 0 });
  const [result, setResult] = useState<Result | null>(null);
  useDrill('tictactoe', !!result);
  const [thinking, setThinking] = useState(false);
  const [round, setRound] = useState(0);
  const timer = useRef<number>(0);

  useEffect(() => { try { localStorage.setItem(MODE_KEY, mode); } catch { /* ok */ } }, [mode]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function place(i: number, mark: Mark) {
    if (board[i] || result) return;
    const b = [...board]; b[i] = mark;
    const r = check(b);
    setBoard(b);
    if (r) {
      setResult(r); setThinking(false);
      setScore(s => r.winner === 'draw' ? { ...s, draw: s.draw + 1 } : { ...s, [r.winner]: s[r.winner] + 1 });
      haptic(r.winner === 'draw' ? 'warning' : r.winner === 'X' || !ai ? 'success' : 'error');
      return;
    }
    setTurn(mark === 'X' ? 'O' : 'X');
  }

  // the computer plays O
  useEffect(() => {
    if (!ai || result || turn !== 'O') return;
    setThinking(true);
    timer.current = window.setTimeout(() => {
      const blunder = MODES.find(m => m.id === mode)?.blunder ?? 0;
      const free = empties(board);
      const move = Math.random() < blunder ? free[Math.floor(Math.random() * free.length)] : minimax([...board], 'O', 'O').move;
      setThinking(false);
      place(move, 'O');
    }, AI_DELAY);
    return () => window.clearTimeout(timer.current);
  }, [turn, board, ai, result, mode]);   // eslint-disable-line react-hooks/exhaustive-deps

  function tap(i: number) {
    if (result || board[i] || thinking) return;
    if (ai && turn !== 'X') return;
    place(i, turn);
  }
  /** Next game: the other side opens. With `resetScore` (mode change, reset) the series starts over and X opens. */
  function next(resetScore = false, nextMode: Mode = mode) {
    window.clearTimeout(timer.current); setThinking(false);
    const f: Mark = resetScore ? 'X' : first === 'X' ? 'O' : 'X';
    setMode(nextMode); setFirst(f); setTurn(f); setBoard(EMPTY); setResult(null); setRound(r => r + 1);
    if (resetScore) setScore({ X: 0, O: 0, draw: 0 });
  }

  const modeLabel = MODES.find(m => m.id === mode)?.label ?? '';
  const xName = ai ? 'Ты' : 'Игрок 1', oName = ai ? modeLabel : 'Игрок 2';
  let status = turn === 'X' ? 'Ход: клюшки' : ai ? 'ИИ думает' : 'Ход: шайбы';
  let tone: 'x' | 'o' | 'end' = turn === 'X' ? 'x' : 'o';
  if (result) {
    tone = 'end';
    status = result.winner === 'draw' ? 'Ничья' : result.winner === 'X' ? (ai ? 'Ты победил' : 'Победили клюшки') : (ai ? 'Победил ИИ' : 'Победили шайбы');
  }
  let line: CSSProperties | null = null;
  if (result?.line) {
    const a = centre(result.line[0]), b = centre(result.line[2]);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    line = {
      left: `${a.x - Math.cos(ang) * EXT}%`, top: `${a.y - Math.sin(ang) * EXT}%`,
      width: `${Math.hypot(b.x - a.x, b.y - a.y) + EXT * 2}%`, transform: `rotate(${ang}rad)`,
    };
  }

  return <section className="asa-hut hut-game pzg pzg-ttt">
    <HutGameHead kicker="Клюшки против шайб, три в ряд" title="Крестики-нолики">
      <button className="hg-icon" onClick={() => next(true)} aria-label="Сбросить серию" title="Сбросить серию"><RotateCcw size={20} /></button>
    </HutGameHead>

    <div className="pzg-body">
      <div className="pzg-seg tight" role="group" aria-label="Режим" style={{ '--n': MODES.length } as CSSProperties}>
        {MODES.map(m => <button key={m.id} type="button" className="pzg-chip" aria-pressed={mode === m.id} onClick={() => next(true, m.id)}>{m.label}</button>)}
      </div>
      <div className="pzg-tt-score" aria-label={`Счёт серии: ${xName} ${score.X}, ${oName} ${score.O}, ничьих ${score.draw}`}>
        <div className={`pzg-stat row${!result && turn === 'X' ? ' turn-glow' : ''}`}>
          <StickX size={30} />
          <span className="pzg-tt-side"><span>{xName}</span><b>{score.X}</b></span>
        </div>
        <div className="pzg-stat center"><span>Ничьи</span><b>{score.draw}</b></div>
        <div className={`pzg-stat row end${!result && turn === 'O' ? ' turn-glow' : ''}`}>
          <span className="pzg-tt-side end"><span>{oName}</span><b>{score.O}</b></span>
          <PuckO size={30} />
        </div>
      </div>

      <div className="pzg-tt-frame">
        <div className="pzg-tt-ice">
          <div className="pzg-tt-area">
            <span className="pzg-tt-face" aria-hidden="true" /><span className="pzg-tt-dot" aria-hidden="true" />
            <span className="pzg-tt-line v" style={{ left: '33.333%' }} aria-hidden="true" /><span className="pzg-tt-line v" style={{ left: '66.667%' }} aria-hidden="true" />
            <span className="pzg-tt-line h" style={{ top: '33.333%' }} aria-hidden="true" /><span className="pzg-tt-line h" style={{ top: '66.667%' }} aria-hidden="true" />
            <div className="pzg-tt-grid" role="grid" aria-label="Поле 3 на 3">
              {[0, 1, 2].map(r => <div key={r} role="row" className="pzg-tt-row">
                {board.slice(r * 3, r * 3 + 3).map((v, k) => {
                  const i = r * 3 + k;
                  const inLine = !!result?.line?.includes(i);
                  return <button key={`${round}-${i}`} type="button" role="gridcell" className="pzg-tt-cell" data-dim={!!result?.line && !inLine}
                    aria-label={v ? `Клетка ${i + 1}: ${v === 'X' ? 'клюшки' : 'шайба'}` : `Клетка ${i + 1}, свободна`}
                    disabled={!!v || !!result || thinking || (ai && turn === 'O')} onClick={() => tap(i)}>
                    <span className={`pzg-tt-mark${inLine ? ' win-cell' : ''}`}>{v === 'X' && <StickX />}{v === 'O' && <PuckO />}</span>
                  </button>;
                })}
              </div>)}
            </div>
            {line && <span className="pzg-tt-win" style={line} aria-hidden="true"><span className="winline" /></span>}
          </div>
        </div>
      </div>

      <div className="pzg-foot center">
        <div className={`pzg-tt-status${result ? ' pzg-rise' : ''}`} data-tone={tone} aria-live="polite">
          <span>{status}</span>
          {thinking && <span className="pzg-dots" aria-hidden="true"><i /><i /><i /></span>}
        </div>
        <button type="button" className={`pzg-cta${result ? ' gold' : ''}`} onClick={() => next()}>{result ? 'Следующая партия' : 'Начать заново'}</button>
      </div>
      <p className="hg-note pzg-note">Первый ход чередуется. Уровень «НХЛ» не ошибается — лучшее против него ничья. Тренировка без XP и монет.</p>
    </div>
  </section>;
}
