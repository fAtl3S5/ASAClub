import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Chess, Square } from 'chess.js';
import { useReducedMotion } from './PrizeExperience';
import ChessPiece from './ChessPiece';
import Board3DArt from './Board3DArt';
import { cellBox, pieceSpot, useBoardGeo } from './board3d';
import './chess-experience.css';

type Color = 'w' | 'b';
type Piece = { id: number; type: string; color: Color; square: string };

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PIECE_NAME: Record<string, string> = { k: 'Король', q: 'Ферзь', r: 'Ладья', b: 'Слон', n: 'Конь', p: 'Пешка' };
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const START: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const TRAY_ORDER = ['q', 'r', 'b', 'n', 'p'];

interface Props {
  fen: string;
  orientation?: Color;
  canMove?: boolean;
  myColor?: Color;
  lastMove?: { from: string; to: string } | null;
  onMove?: (uci: string) => void;
  statusLabel?: string;
}

/** Display cell (col, row) of a square for the given orientation. */
function squareXY(square: string, o: Color): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1], 10);
  return o === 'w' ? { x: file, y: 8 - rank } : { x: 7 - file, y: rank - 1 };
}

function displaySquare(x: number, y: number, o: Color): string {
  return o === 'w' ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1);
}

/** Pieces of `color` that are no longer on the board (promotions are not counted as captured pawns). */
function capturedOf(game: Chess | null, color: Color): string[] {
  if (!game) return [];
  const count: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  for (const row of game.board()) for (const p of row) if (p && p.color === color) count[p.type]++;
  let promoted = 0;
  const out: string[] = [];
  for (const t of ['n', 'b', 'r', 'q']) {
    promoted += Math.max(0, count[t] - START[t]);
    for (let i = count[t]; i < START[t]; i++) out.push(t);
  }
  for (let i = count.p + promoted; i < 8; i++) out.push('p');
  return out.sort((a, b) => TRAY_ORDER.indexOf(a) - TRAY_ORDER.indexOf(b));
}

function Tray({ pieces, color, lead, label }: { pieces: string[]; color: Color; lead: number; label: string }) {
  return <div className="chess-tray" aria-label={label} data-empty={!pieces.length}>
    {pieces.map((t, i) => <span key={i} className="chess-tray-piece" data-gap={i > 0 && pieces[i - 1] !== t}>
      <ChessPiece type={t} color={color} className="chess-tray-art" shadow={false} />
    </span>)}
    {lead > 0 && <b className="chess-tray-lead">+{lead}</b>}
  </div>;
}

export default function ChessBoard({ fen, orientation = 'w', canMove = false, myColor, lastMove, onMove, statusLabel }: Props) {
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [ghosts, setGhosts] = useState<Piece[]>([]);
  const [fx, setFx] = useState<{ moved: number | null; crowned: string | null; hit: string | null }>({ moved: null, crowned: null, hit: null });
  const [selected, setSelected] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [flipped, setFlipped] = useState(false);
  const idRef = useRef(1);
  const prevRef = useRef<Piece[]>([]);
  const timers = useRef<number[]>([]);
  const reduced = useReducedMotion();
  const [focusSquare, setFocusSquare] = useState('e2');
  const boardRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const sent = useRef(false);
  const geo = useBoardGeo(surfaceRef);
  const o: Color = flipped ? (orientation === 'w' ? 'b' : 'w') : orientation;

  const game = useMemo(() => { try { return new Chess(fen); } catch { return null; } }, [fen]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  // Реконсиляция фигур: сохраняем id сдвинутой фигуры (для плавной анимации), снятые фигуры падают с доски.
  useEffect(() => {
    const target = game?.board().flatMap(row => row.flatMap(piece => piece ? [piece] : [])) ?? [];
    const prev = prevRef.current;
    const usedPrev = new Set<number>();
    const result: Piece[] = [];
    const takeAt = (sq: string, type: string, color: Color): number | null => {
      const p = prev.find(pp => pp.square === sq && pp.type === type && pp.color === color && !usedPrev.has(pp.id));
      if (p) { usedPrev.add(p.id); return p.id; }
      return null;
    };
    const takeAny = (type: string, color: Color): number | null => {
      const p = prev.find(pp => pp.type === type && pp.color === color && !usedPrev.has(pp.id));
      if (p) { usedPrev.add(p.id); return p.id; }
      return null;
    };
    // 1) переносим id сходившей фигуры from → to
    const movedTo = lastMove?.to;
    const assigned = new Map<string, number>();
    let crowned: string | null = null;
    if (movedTo) {
      const t = target.find(p => p.square === movedTo);
      if (t) {
        // id ищем на исходной клетке (по цвету) — тип мог смениться при превращении
        const fp = prev.find(pp => pp.square === lastMove!.from && pp.color === t.color && !usedPrev.has(pp.id));
        if (fp) { usedPrev.add(fp.id); assigned.set(movedTo, fp.id); if (fp.type !== t.type) crowned = movedTo; }
      }
    }
    for (const t of target) {
      let id = assigned.get(t.square) ?? null;
      if (id == null) id = takeAt(t.square, t.type, t.color);   // не двигавшаяся фигура
      if (id == null) id = takeAny(t.type, t.color);            // запасной матч
      if (id == null) id = idRef.current++;
      result.push({ id, type: t.type, color: t.color, square: t.square });
    }
    const gone = prev.filter(p => !usedPrev.has(p.id) && !result.some(r => r.id === p.id));
    prevRef.current = result;
    setPieces(result);
    if (!movedTo || !prev.length) return;
    const real = gone.length <= 1 && !reduced;
    const moved = assigned.get(movedTo) ?? null;
    setFx({ moved, crowned, hit: real && gone.length ? gone[0].square : null });
    if (real && gone.length) {
      setGhosts(g => [...g, ...gone]);
      later(() => setGhosts(g => g.filter(x => !gone.some(y => y.id === x.id))), 650);
    }
    later(() => setFx(f => (f.moved === moved ? { moved: null, crowned: null, hit: null } : f)), crowned ? 1100 : 450);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, lastMove?.from, lastMove?.to]);

  useEffect(() => { setSelected(null); setPromo(null); sent.current = false; }, [fen, canMove, myColor]);

  const myTurn = !!game && canMove && game.turn() === myColor;
  const movable = useMemo(() => new Set(game && myTurn
    ? game.moves({ verbose: true }).map(move => move.from) : []), [game, myTurn]);

  const legalTargets = useMemo(() => {
    if (!game || !selected || !myTurn) return new Set<string>();
    try {
      const ms = game.moves({ square: selected as Square, verbose: true });
      return new Set(ms.map(m => m.to));
    } catch { return new Set<string>(); }
  }, [game, selected, myTurn]);

  function tapSquare(square: string) {
    if (!game || !canMove || game.turn() !== myColor || sent.current || promo) return;
    // завершение хода на легальную клетку
    if (selected && legalTargets.has(square)) {
      const ms = game.moves({ square: selected as Square, verbose: true });
      const promoMove = ms.find(m => m.to === square && m.promotion);
      if (promoMove) { setPromo({ from: selected, to: square }); setSelected(null); return; }
      sent.current = true;
      onMove?.(selected + square);
      setSelected(null);
      return;
    }
    // выбор своей фигуры
    const p = pieces.find(pp => pp.square === square);
    if (p && movable.has(square as Square)) {
      setSelected(square === selected ? null : square);
      return;
    }
    setSelected(null);
  }

  /** Фигуры стоят и заходят головой на клетку позади: тап по голове фигуры выбирает её, а не пустую клетку. */
  function clickSquare(square: string, event: MouseEvent) {
    if (event.detail > 0 && !(selected && legalTargets.has(square)) && !movable.has(square as Square)) {
      const sprites = boardRef.current?.querySelectorAll<HTMLElement>('.chess-piece[data-movable="true"]') ?? [];
      for (const el of Array.from(sprites)) {
        const r = el.querySelector('.cp-sprite')?.getBoundingClientRect();
        if (r && event.clientX > r.left + r.width * 0.24 && event.clientX < r.right - r.width * 0.24
          && event.clientY > r.top + r.height * 0.12 && event.clientY < r.bottom) { tapSquare(el.dataset.on!); return; }
      }
    }
    tapSquare(square);
  }

  function pickPromo(piece: string) {
    if (promo && canMove && game?.turn() === myColor && !sent.current) {
      sent.current = true; onMove?.(promo.from + promo.to + piece); setPromo(null);
    }
  }

  const check = !!game && game.isCheck();
  const mate = !!game && game.isCheckmate();
  const checkSquare = check && game ? game.board().flat().find(p => p?.type === 'k' && p.color === game.turn())?.square : undefined;

  const squares = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const sq = displaySquare(x, y, o);
      const light = (x + y) % 2 === 0;
      const isSel = selected === sq;
      const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
      const piece = game?.get(sq as Square);
      const inCheck = sq === checkSquare;
      const movableHere = movable.has(sq as Square);
      const target = legalTargets.has(sq) ? (pieces.some(p => p.square === sq) || (piece == null && game?.get(selected as Square)?.type === 'p' && sq[0] !== selected?.[0]) ? 'capture' : 'move') : undefined;
      const box = cellBox(geo, x, y);
      squares.push(
        <button type="button" key={sq} data-square={sq} data-tone={light ? 'light' : 'dark'} data-last={!!isLast} data-check={!!inCheck} className="chess-square" onClick={event => clickSquare(sq, event)}
          tabIndex={focusSquare === sq ? 0 : -1} aria-pressed={isSel}
          aria-label={`${sq}${piece ? `, ${PIECE_NAME[piece.type]}, ${piece.color === 'w' ? 'белые' : 'чёрные'}` : ', пусто'}${movableHere ? ', доступен ход' : ''}${legalTargets.has(sq) ? ', возможный ход' : ''}${inCheck ? ', шах' : ''}`}
          onFocus={() => setFocusSquare(sq)}
          onKeyDown={event => {
            if (event.key === 'Escape') { setSelected(null); return; }
            const offsets: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            const delta = offsets[event.key];
            if (!delta) return;
            event.preventDefault();
            const next = displaySquare(Math.max(0, Math.min(7, x + delta[0])), Math.max(0, Math.min(7, y + delta[1])), o);
            setFocusSquare(next); boardRef.current?.querySelector<HTMLButtonElement>(`[data-square="${next}"]`)?.focus();
          }}
          data-target={target}
          style={{ ...box.style, cursor: canMove && (movableHere || legalTargets.has(sq)) ? 'pointer' : 'default' }}>
          {x === 0 && <span className="chess-rank">{sq[1]}</span>}
          {y === 7 && <span className="chess-file">{sq[0]}</span>}
          {target && <span className="chess-target" aria-hidden="true" style={{ left: `${box.centre.x}%`, top: `${box.centre.y}%` }} />}
        </button>
      );
    }
  }

  const renderPiece = (p: Piece, ghost = false) => {
    const { x, y } = squareXY(p.square, o);
    const spot = pieceSpot(geo, x, y);
    const w = spot.cell * 1.2, h = w * 1.25;
    const lifted = !ghost && selected === p.square;
    const isCheck = !ghost && p.square === checkSquare;
    return (
      <div key={(ghost ? 'g' : '') + p.id} className={`chess-piece${ghost ? ' is-captured' : ''}`} data-color={p.color} data-on={p.square}
        data-selected={lifted} data-movable={!ghost && movable.has(p.square as Square) && !selected}
        data-check={isCheck ? (mate ? 'mate' : 'check') : undefined}
        data-moved={!ghost && fx.moved === p.id && !reduced} data-crowned={!ghost && fx.crowned === p.square && !reduced} style={{
          position: 'absolute', left: 0, top: 0, width: w, height: h, pointerEvents: 'none',
          transform: `translate3d(${(spot.x - w / 2).toFixed(1)}px, ${(spot.y - h).toFixed(1)}px, 0) scale(${spot.s.toFixed(3)})`,
          transformOrigin: '50% 100%',
          transition: reduced ? 'none' : 'transform 0.3s cubic-bezier(.3, .7, .2, 1)',
          zIndex: ghost ? 60 : fx.moved === p.id ? 40 : 10 + y * 2 + (lifted ? 1 : 0),
        }}>
        <span className="cp-shadow" />
        <span className="cp-sprite"><ChessPiece type={p.type} color={p.color} shadow={false} /></span>
      </div>
    );
  };

  const hitSpot = fx.hit ? (() => { const { x, y } = squareXY(fx.hit!, o); return pieceSpot(geo, x, y, 0.5); })() : null;
  const crownSpot = fx.crowned ? (() => { const { x, y } = squareXY(fx.crowned!, o); return pieceSpot(geo, x, y, 0.5); })() : null;

  const turn = game?.turn();
  const status = statusLabel ?? (!game ? 'Позиция недоступна' : mate ? 'Мат' : check && myTurn ? 'Шах! Защити короля' : check ? 'Шах'
    : selected ? `${PIECE_NAME[game.get(selected as Square)?.type ?? 'p']} · ${selected}` : canMove ? 'Твой ход'
    : myColor && turn !== myColor ? 'Ход соперника' : turn === 'w' ? 'Ход белых' : 'Ход чёрных');
  const tone = statusLabel ? 'neutral' : check || mate ? 'alert' : canMove ? 'mine' : myColor && turn !== myColor ? 'theirs' : 'neutral';

  const topColor: Color = o === 'w' ? 'b' : 'w';
  const lostTop = capturedOf(game, topColor), lostBottom = capturedOf(game, o);
  const score = (list: string[]) => list.reduce((s, t) => s + VALUE[t], 0);
  const diff = score(lostTop) - score(lostBottom);

  return (
    <div className="chess-board-wrap" ref={boardRef}>
      <div className="chess-board-bar">
        <div className="chess-board-status" role="status" data-tone={tone} data-alert={!!game && (check || mate)}>{status}</div>
        <button type="button" className="chess-flip" onClick={() => setFlipped(f => !f)} aria-pressed={flipped}
          aria-label="Перевернуть доску" title="Перевернуть доску">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 4v14M7 4 4 7M7 4l3 3M17 20V6M17 20l-3-3M17 20l3-3" /></svg>
        </button>
      </div>
      <Tray pieces={lostBottom} color={o} lead={-diff} label={`Взято ${topColor === 'w' ? 'белыми' : 'чёрными'}`} />
      <div ref={surfaceRef} className="chess-board-surface" role="group" aria-label="Шахматная доска"
        data-tilt={geo.theta > 0} style={{ marginBottom: `${((geo.height - 1) * geo.C).toFixed(1)}px`, ['--b3-cos' as string]: geo.cos.toFixed(3) }}>
        <Board3DArt geo={geo} />
        <div className="chess-board-squares">{squares}</div>
        <div className="chess-pieces">
          {pieces.map(p => renderPiece(p))}
          {ghosts.map(p => renderPiece(p, true))}
        </div>
        {hitSpot && <span key={'hit' + fx.hit + fx.moved} className="chess-burst" data-kind="hit" aria-hidden="true"
          style={{ left: hitSpot.x, top: hitSpot.y, width: hitSpot.cell * hitSpot.s * 1.3, height: hitSpot.cell * hitSpot.s * 1.3 * geo.cos }} />}
        {crownSpot && <span key={'crown' + fx.crowned + fx.moved} className="chess-burst" data-kind="crown" aria-hidden="true"
          style={{ left: crownSpot.x, top: crownSpot.y, width: crownSpot.cell * crownSpot.s * 1.8, height: crownSpot.cell * crownSpot.s * 1.8 * geo.cos }} />}
        {fx.crowned && <span className="chess-crown-toast" aria-hidden="true">Превращение!</span>}
      </div>
      <Tray pieces={lostTop} color={topColor} lead={diff} label={`Взято ${o === 'w' ? 'белыми' : 'чёрными'}`} />

      {promo && (
        <div className="chess-promo" role="dialog" aria-label="Превращение пешки" onKeyDown={event => { if (event.key === 'Escape') setPromo(null); }}>
          <span className="chess-promo-title">Превращение пешки</span>
          <div className="chess-promo-row">
            {['q', 'r', 'b', 'n'].map(pc => (
              <button key={pc} className="chess-promo-btn" autoFocus={pc === 'q'} aria-label={PIECE_NAME[pc]} title={PIECE_NAME[pc]} onClick={() => pickPromo(pc)}>
                <ChessPiece type={pc} color={myColor === 'b' ? 'b' : 'w'} />
                <small>{PIECE_NAME[pc]}</small>
              </button>
            ))}
          </div>
          <button className="chess-promotion-cancel" onClick={() => setPromo(null)}>Отмена</button>
        </div>
      )}
    </div>
  );
}
