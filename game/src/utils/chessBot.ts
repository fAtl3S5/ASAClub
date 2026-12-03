/**
 * Простой, но играющий разумно шахматный ИИ: негамакс с alpha-beta,
 * материал + таблицы позиций фигур. Уровень задаёт глубину поиска.
 * game — экземпляр chess.js (типизируем как any, чтобы не зависеть от версии типов).
 */

const VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Piece-square tables (с точки зрения белых; для чёрных отражаем по вертикали).
const PST: Record<string, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

const MATE = 100000;

/** Оценка позиции: + хорошо для белых. */
function evaluate(game: any): number {
  const board = game.board(); // board[0] = 8-я горизонталь
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const base = VAL[sq.type];
      const idx = r * 8 + c;                 // индекс с точки зрения белых
      const pst = PST[sq.type][sq.color === 'w' ? idx : (63 - idx)];
      score += (sq.color === 'w' ? 1 : -1) * (base + pst);
    }
  }
  return score;
}

function orderMoves(moves: any[]): any[] {
  // Взятия и превращения — первыми (лучше режется alpha-beta).
  return [...moves].sort((a, b) => {
    const sa = (a.captured ? VAL[a.captured] : 0) + (a.promotion ? 800 : 0);
    const sb = (b.captured ? VAL[b.captured] : 0) + (b.promotion ? 800 : 0);
    return sb - sa;
  });
}

function negamax(game: any, depth: number, alpha: number, beta: number, ply: number): number {
  if (game.isGameOver()) {
    if (game.isCheckmate()) return -MATE + ply;   // мат ходящей стороне
    return 0;                                      // пат/ничья
  }
  if (depth === 0) {
    const sign = game.turn() === 'w' ? 1 : -1;
    return sign * evaluate(game);
  }
  let best = -Infinity;
  for (const m of orderMoves(game.moves({ verbose: true }))) {
    game.move(m);
    const v = -negamax(game, depth - 1, -beta, -alpha, ply + 1);
    game.undo();
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

const DEPTH: Record<number, number> = { 1: 1, 2: 2, 3: 3 };

/** Лучший ход в формате UCI (from+to+promotion) или null. */
export function bestMove(game: any, level: number): string | null {
  const moves = game.moves({ verbose: true });
  if (!moves.length) return null;
  const depth = DEPTH[level] ?? 2;

  // Лёгкий уровень иногда играет случайно — чтобы был проходимым для новичков.
  if (level <= 1 && Math.random() < 0.35) {
    const rnd = moves[Math.floor(Math.random() * moves.length)];
    return rnd.from + rnd.to + (rnd.promotion || '');
  }

  let bestScore = -Infinity;
  let chosen: any[] = [];
  for (const m of orderMoves(moves)) {
    game.move(m);
    // небольшой шум на лёгком уровне для разнообразия
    const noise = level <= 1 ? (Math.random() * 40 - 20) : 0;
    const v = -negamax(game, depth - 1, -Infinity, Infinity, 1) + noise;
    game.undo();
    if (v > bestScore + 1e-6) { bestScore = v; chosen = [m]; }
    else if (Math.abs(v - bestScore) <= 1e-6) chosen.push(m);
  }
  const pick = chosen[Math.floor(Math.random() * chosen.length)] || moves[0];
  return pick.from + pick.to + (pick.promotion || '');
}
