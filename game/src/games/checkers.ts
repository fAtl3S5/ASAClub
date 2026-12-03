import { request } from '../api/client';

export interface CheckerPiece { square: number; color: 'white' | 'black'; king: boolean }
export interface CheckerMove { steps: number[]; captures: number[] }
export interface CheckersState {
  variant: 'russian'; history: number[][]; pieces: CheckerPiece[];
  turn: 'white' | 'black'; result: 'white' | 'black' | 'draw' | null;
  reason: 'training_limit' | 'rules' | null; legal: CheckerMove[];
}

export function squareName(square: number): string {
  const rank = Math.floor((square - 1) / 4);
  return `${String.fromCharCode(97 + ((square - 1) % 4) * 2 + rank % 2)}${rank + 1}`;
}

export function atCell(row: number, col: number): number | null {
  return (row + col) % 2 ? (7 - row) * 4 + Math.floor(col / 2) + 1 : null;
}

export function matchingMoves(moves: CheckerMove[], prefix: number[]): CheckerMove[] {
  return moves.filter(move => prefix.every((square, i) => move.steps[i] === square));
}

export function previewPieces(state: CheckersState, prefix: number[]): CheckerPiece[] {
  if (prefix.length < 2) return state.pieces;
  const move = matchingMoves(state.legal, prefix)[0];
  if (!move) return state.pieces;
  const captured = new Set(move.captures.slice(0, prefix.length - 1));
  return state.pieces.filter(piece => !captured.has(piece.square)).map(piece =>
    piece.square === prefix[0] ? { ...piece, square: prefix[prefix.length - 1],
      king: piece.king || prefix.some(square => square >= 29) } : piece);
}

export function fetchTraining(history: number[][], signal: AbortSignal): Promise<CheckersState> {
  return request('/api/checkers/training', { method: 'POST', body: JSON.stringify({ history }), signal });
}
