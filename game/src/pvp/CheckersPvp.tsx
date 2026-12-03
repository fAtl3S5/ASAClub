import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { HutResult } from '../components/HutGameHead';
import { matchingMoves, type CheckerMove, type CheckerPiece } from '../games/checkers';
import CheckersBoard3D, { CheckersTray } from '../components/CheckersBoard3D';
import { PvpBar, resultDetail, type PvpGameProps } from './PvpScreen';
import './checkers-pvp.css';

export interface CheckersPvpView {
  color: 'white' | 'black'; turn: 'white' | 'black'; pieces: CheckerPiece[]; last: number[] | null;
  plies: number; max_plies: number; legal: CheckerMove[];
}

function preview(view: CheckersPvpView, prefix: number[]): CheckerPiece[] {
  if (prefix.length < 2) return view.pieces;
  const move = matchingMoves(view.legal, prefix)[0];
  if (!move) return view.pieces;
  const captured = new Set(move.captures.slice(0, prefix.length - 1));
  const crowned = (square: number) => view.color === 'white' ? square >= 29 : square <= 4;
  return view.pieces.filter(p => !captured.has(p.square)).map(p => p.square === prefix[0]
    ? { ...p, square: prefix[prefix.length - 1], king: p.king || prefix.some(crowned) } : p);
}

/**
 * Russian draughts against another athlete. Every move goes to the server; the board is turned to your side.
 * Uses the shared 2.5D board (components/CheckersBoard3D) — same pieces, captures and crowning as training.
 */
export default function CheckersPvp({ state, act, resign, busy, receivedAt }: PvpGameProps<CheckersPvpView>) {
  const view = state.view!;
  const [prefix, setPrefix] = useState<number[]>([]);
  const [seen, setSeen] = useState(state.version);
  if (seen !== state.version) { setSeen(state.version); setPrefix([]); }
  const flip = view.color === 'black';
  const myTurn = state.status === 'active' && state.my_turn && !busy;
  const candidates = matchingMoves(view.legal, prefix);
  const nextSquares = new Set(prefix.length ? candidates.map(m => m.steps[prefix.length]) : []);
  const selectable = new Set(view.legal.map(m => m.steps[0]));
  const shown = preview(view, prefix);
  const last = new Set(!prefix.length && view.last ? view.last : []);
  const mine = shown.filter(p => p.color === view.color).length;
  const theirs = shown.length - mine;
  const capture = view.legal.some(m => m.captures.length);

  function pick(square: number) {
    if (!myTurn) return;
    if (nextSquares.has(square)) {
      const next = [...prefix, square];
      setPrefix(next);
      const complete = matchingMoves(view.legal, next).find(m => m.steps.length === next.length);
      if (complete) void act({ steps: complete.steps }).then(ok => { if (!ok) setPrefix([]); });
    } else if (prefix.length < 2 && selectable.has(square)) {
      setPrefix(prefix[0] === square ? [] : [square]);
    }
  }

  const tone = state.outcome ?? undefined;
  const status = state.status === 'finished' ? (tone === 'win' ? 'Вы победили' : tone === 'loss' ? 'Победил соперник' : 'Ничья')
    : busy ? 'Отправляем ход…' : !state.my_turn ? 'Ход соперника — ждём' : prefix.length > 1 ? 'Продолжите взятие'
      : capture ? 'Ваш ход: обязательное взятие' : 'Ваш ход';
  const colorName = (c: 'white' | 'black') => c === 'white' ? 'белые' : 'чёрные';

  return <div className="pvpck">
    <PvpBar state={state} receivedAt={receivedAt} busy={busy} onResign={() => void resign()}
      mySub={`${colorName(view.color)} · ${mine}`} theirSub={`${colorName(view.color === 'white' ? 'black' : 'white')} · ${theirs}`} />
    <p className="hg-status pvpck-status" role="status" data-tone={tone} data-mine={state.status === 'active' && state.my_turn}>{status}</p>
    <CheckersTray color={view.color} count={12 - mine} label={`Соперник взял ваших шашек: ${12 - mine}`} />
    <CheckersBoard3D pieces={shown} myColor={view.color} flip={flip} prefix={prefix} targets={nextSquares} last={last} busy={busy}
      coords="edges" onPick={pick} movable={new Set(myTurn && !prefix.length ? selectable : [])}
      enabled={square => myTurn && (nextSquares.has(square) || (prefix.length < 2 && selectable.has(square)))} />
    <CheckersTray color={view.color === 'white' ? 'black' : 'white'} count={12 - theirs} label={`Вы взяли шашек: ${12 - theirs}`} />
    {tone && <HutResult tone={tone} title={tone === 'win' ? 'Победа' : tone === 'loss' ? 'Поражение' : 'Ничья'}
      detail={resultDetail(state) || `На доске: ваших шашек ${mine}, у соперника ${theirs}.`}>
      <Link className={`ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} to={{ search: '?mode=pvp' }}><RotateCcw size={18} /> Новый вызов</Link>
    </HutResult>}
    <p className="hg-note">Партия с атлетом · без ставок, XP и монет · лимит {view.max_plies / 2} ходов</p>
  </div>;
}
