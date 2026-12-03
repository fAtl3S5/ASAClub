import { useEffect, useRef, useState } from 'react';
import { Crown } from 'lucide-react';
import Board3DArt from './Board3DArt';
import { cellBox, pieceSpot, useBoardGeo } from './board3d';
import { useReducedMotion } from './PrizeExperience';
import { atCell, squareName, type CheckerPiece } from '../games/checkers';
import './checkers-board3d.css';

/**
 * The 2.5D Russian-draughts board shared by the training page and PvP: projected squares as clipped buttons,
 * turned checkers that glide between squares, captured checkers falling off, a crowning flash, cyan targets.
 * Rules stay with the caller: it passes the pieces to show, the move state and `onPick`.
 */
type Token = CheckerPiece & { id: number };
const playable = (col: number, row: number) => (row + col) % 2 === 1;

/** Display cell of a playable square; `flip` turns the board for black. */
function cellOf(square: number, flip = false) {
  const rank = Math.floor((square - 1) / 4);
  const col = ((square - 1) % 4) * 2 + rank % 2, row = 7 - rank;
  return flip ? { col: 7 - col, row: 7 - row } : { col, row };
}

/** Keep a stable id per checker between positions so moves glide, captured checkers fall and crowned ones flash. */
function useTokens(shown: CheckerPiece[], reduced: boolean) {
  const [state, setState] = useState<{ tokens: Token[]; ghosts: Token[]; moved: number | null; crowned: number | null; hit: number | null }>(
    { tokens: [], ghosts: [], moved: null, crowned: null, hit: null });
  const prevRef = useRef<Token[]>([]);
  const seq = useRef(1);
  const timers = useRef<number[]>([]);
  const key = shown.map(p => `${p.square}${p.color[0]}${p.king ? 'k' : ''}`).sort().join(',');
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const prev = prevRef.current, used = new Set<number>(), out: Token[] = [];
    const rest: CheckerPiece[] = [];
    for (const p of shown) {
      const same = prev.find(q => !used.has(q.id) && q.square === p.square && q.color === p.color);
      if (same) { used.add(same.id); out.push({ ...p, id: same.id }); } else rest.push(p);
    }
    let moved: number | null = null, crowned: number | null = null;
    for (const p of rest) {
      const a = cellOf(p.square);
      const near = prev.filter(q => !used.has(q.id) && q.color === p.color)
        .sort((x, y) => { const bx = cellOf(x.square), by = cellOf(y.square);
          return Math.hypot(bx.col - a.col, bx.row - a.row) - Math.hypot(by.col - a.col, by.row - a.row); })[0];
      const id = near ? near.id : seq.current++;
      if (near) { used.add(near.id); moved = id; if (!near.king && p.king) crowned = id; }
      out.push({ ...p, id });
    }
    for (const t of out) { const old = prev.find(q => q.id === t.id); if (old && !old.king && t.king) crowned = t.id; }
    const gone = prev.filter(q => !used.has(q.id));
    prevRef.current = out;
    const real = prev.length > 0 && out.length > 0 && gone.length <= 4 && !reduced;
    setState(s => ({ tokens: out, ghosts: real ? [...s.ghosts, ...gone] : s.ghosts, moved: real ? moved : null, crowned: real ? crowned : null,
      hit: real && gone.length ? gone[gone.length - 1].square : null }));
    if (real) {
      if (gone.length) timers.current.push(window.setTimeout(() => setState(s => ({ ...s, ghosts: s.ghosts.filter(g => !gone.includes(g)) })), 650));
      timers.current.push(window.setTimeout(() => setState(s => (s.moved === moved && s.crowned === crowned ? { ...s, moved: null, crowned: null, hit: null } : s)), crowned ? 1100 : 450));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export interface CheckersBoard3DProps {
  pieces: CheckerPiece[];
  /** Your colour: only its selected checker lifts. */
  myColor?: 'white' | 'black';
  flip?: boolean;
  prefix: number[];
  targets: Set<number>;
  /** Squares whose checker can start a move now (shows the cyan base ring). */
  movable: Set<number>;
  last: Set<number>;
  enabled: (square: number) => boolean;
  onPick: (square: number) => void;
  busy?: boolean;
  /** Show the square name on every playable square (training) or only on the edges (PvP). */
  coords?: 'all' | 'edges';
}

export default function CheckersBoard3D({ pieces, myColor = 'white', flip = false, prefix, targets, movable, last, enabled, onPick, busy, coords = 'all' }: CheckersBoard3DProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const geo = useBoardGeo(boardRef);
  const reduced = useReducedMotion();
  const fx = useTokens(pieces, reduced);
  const spotOf = (square: number, base = 0.62) => { const c = cellOf(square, flip); return { ...pieceSpot(geo, c.col, c.row, base), row: c.row }; };

  return <div className="ck3d checkers-frame">
    <div ref={boardRef} className="checkers-board" role="group" aria-label="Шашечная доска" aria-busy={busy}
      style={{ marginBottom: `${((geo.height - 1) * geo.C).toFixed(1)}px`, ['--b3-cos' as string]: geo.cos.toFixed(3) }}>
      <Board3DArt geo={geo} playable={playable} />
      {Array.from({ length: 64 }, (_, index) => {
        const row = Math.floor(index / 8), col = index % 8;
        const square = flip ? atCell(7 - row, 7 - col) : atCell(row, col);
        if (square === null) return null;
        const piece = pieces.find(p => p.square === square);
        const selected = prefix[prefix.length - 1] === square;
        const target = targets.has(square);
        const box = cellBox(geo, col, row);
        return <button key={index} type="button" className={`checkers-cell${selected ? ' selected' : ''}${target ? ' target' : ''}`} style={box.style}
          disabled={!enabled(square)} aria-pressed={selected} data-last={last.has(square)}
          aria-label={`${squareName(square)}${piece ? `, ${piece.color === 'white' ? 'белая' : 'чёрная'} ${piece.king ? 'дамка' : 'шашка'}` : ', пусто'}${target ? ', доступный ход' : ''}`}
          onClick={() => onPick(square)}>
          {(coords === 'all' || row === 7 || col === 0) && <span className="checkers-coordinate" aria-hidden="true">{squareName(square)}</span>}
          {target && <span className="checkers-target" aria-hidden="true" style={{ left: `${box.centre.x}%`, top: `${box.centre.y}%` }} />}
        </button>;
      })}
      <div className="checkers-pieces" aria-hidden="true">
        {[...fx.tokens.map(t => ({ t, ghost: false })), ...fx.ghosts.map(t => ({ t, ghost: true }))].map(({ t, ghost }) => {
          const spot = spotOf(t.square);
          const w = spot.cell * 0.86;
          const lifted = !ghost && prefix[prefix.length - 1] === t.square && t.color === myColor;
          const canGo = !ghost && movable.has(t.square);
          return <span key={(ghost ? 'g' : '') + t.id} className={`checkers-piece${ghost ? ' is-captured' : ''}`} data-selected={lifted} data-king={t.king} data-movable={canGo}
            data-moved={fx.moved === t.id} data-crowned={fx.crowned === t.id} style={{
              width: w, height: w, fontSize: w,
              transform: `translate3d(${(spot.x - w / 2).toFixed(1)}px, ${(spot.y - w).toFixed(1)}px, 0) scale(${spot.s.toFixed(3)})`,
              transition: reduced ? 'none' : undefined, zIndex: ghost ? 60 : fx.moved === t.id ? 40 : 10 + spot.row * 2 + (lifted ? 1 : 0),
            }}>
            <span className="checkers-shadow" />
            <span className={`checkers-token ${t.color}${t.king ? ' king' : ''}${canGo ? ' movable' : ''}`}>
              {t.king && <Crown size={22} strokeWidth={2.6} />}</span>
          </span>;
        })}
      </div>
      {fx.hit && (() => { const h = spotOf(fx.hit, 0.5); return <span key={`hit${fx.hit}${fx.moved}`} className="checkers-burst" data-kind="hit" aria-hidden="true"
        style={{ left: h.x, top: h.y, width: h.cell * h.s * 1.2, height: h.cell * h.s * 1.2 * geo.cos }} />; })()}
      {fx.crowned && (() => { const t = fx.tokens.find(x => x.id === fx.crowned); if (!t) return null; const h = spotOf(t.square, 0.5);
        return <><span key={`crown${t.id}`} className="checkers-burst" data-kind="crown" aria-hidden="true"
          style={{ left: h.x, top: h.y, width: h.cell * h.s * 1.8, height: h.cell * h.s * 1.8 * geo.cos }} />
          <span className="checkers-toast" aria-hidden="true">Дамка!</span></>; })()}
    </div>
  </div>;
}

/** Captured checkers of one colour as a little stack. */
export function CheckersTray({ color, count, label }: { color: 'white' | 'black'; count: number; label: string }) {
  return <div className="checkers-tray" data-empty={count <= 0} aria-label={label}>
    {Array.from({ length: Math.max(0, count) }, (_, i) => <i key={i} className={`checkers-mini ${color}`} />)}</div>;
}
