import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import { api, ChessState } from '../src/api/client';
import Cases from '../src/pages/Cases';
import WheelOfFortune from '../src/components/WheelOfFortune';
import ChessBoard from '../src/components/ChessBoard';
import ChessBot from '../src/pages/ChessBot';
import ChessGame from '../src/pages/ChessGame';
import ChessLobby from '../src/pages/ChessLobby';
import '../src/app.css';

const params = new URLSearchParams(location.search);
const calls = { caseStatus: 0, open: 0, wheelStatus: 0, spin: 0, coins: 0, botReports: 0, moves: [] as string[],
  matches: [] as number[], writes: [] as { id: number; action: string; uci?: string; expected_ply?: number }[],
  activeWrites: 0, maxWrites: 0, heldPolls: 0, heldWrites: 0 };
const flags = { failOpen: false, failStatus: false, failSpin: false, mismatch: false, failMove: false, index: 2,
  failMatch: false, failAction: false, holdPoll: false, holdWrite: false, loseWriteResponse: false };
const chessClient = { move: api.chessMove, claim: api.chessDrawClaim };
const delay = () => new Promise(resolve => setTimeout(resolve, 80));
const prize = { ok: true, prize_key: 'test-server-prize', prize_tier: 'rare', prize_label: 'Серверный приз: 75 монет', prize_emoji: '💎', coins_gained: 75, xp_gained: 0, coins_total: 1075 };
if (params.get('prize') === 'xp') Object.assign(prize, { prize_key: 'xp_20', prize_label: '+20 XP', xp_gained: 20, coins_gained: 0 });
if (params.get('prize') === 'card') Object.assign(prize, { prize_key: 'card_42', prize_label: 'Карта игрока: Александр', xp_gained: 0, coins_gained: 0 });
if (params.get('prize') === 'unknown') Object.assign(prize, { prize_key: 'unlisted_reward', prize_label: 'Особая награда сервера', xp_gained: 0, coins_gained: 0 });
api.caseStatus = async () => {
  calls.caseStatus++; await delay();
  if (flags.failStatus) throw new Error('offline');
  return { can_open_daily: true, daily_opened: false, case_extra_spin: false, gift_case_available: true,
    streak_case_7_available: false, streak_case_14_available: false, streak_case_30_available: false,
    pity_counter: 2, checkin_done: true, question_done: true, routine_blocks_done: 3, routine_total_blocks: 3 };
};
api.openDaily = api.openGift = async () => { calls.open++; await delay(); if (flags.failOpen) throw new Error('offline'); return prize; };
const prizes = ['25 ₳', 'Карта игрока', '75 ₳', 'Джекпот', '50 ₳', '100 ₳', 'Редкая карта', '150 ₳'].map((label, index) => ({
  key: `p${index}`, label, glyph: index === 1 || index === 6 ? 'card' : index === 3 ? 'gem' : 'coin', type: 'coins',
  color: ['#20547b', '#6b4c95', '#1d6977', '#96721e', '#246247', '#2b547e', '#6c4276', '#335e7c'][index],
}));
api.wheelStatus = async () => { calls.wheelStatus++; await delay(); if (flags.failStatus) throw new Error('offline'); return {
  prizes, free_available: true, next_free_at: null, spin_cost: 150, coins: 1000,
}; };
api.wheelSpin = async () => { calls.spin++; await delay(); if (flags.failSpin) throw new Error('offline'); return {
  ok: true, prize_index: flags.index, prize: { ...prizes[flags.index], key: flags.mismatch ? 'unknown' : prizes[flags.index].key },
  reward_text: 'Приз подтверждён сервером', reward_coins: 75, card_drop: null, was_paid: false,
  coins: 1075, free_available: true, next_free_at: null, spin_cost: 150,
}; };
api.chessBotResult = async () => { calls.botReports++; return { ok: true }; };
const pvpGames = new Map<number, { board: Chess; patch: Partial<ChessState> }>();
const heldPolls: (() => void)[] = [], heldWrites: (() => void)[] = [];
function fixture(id: number) {
  if (!pvpGames.has(id)) pvpGames.set(id, { board: new Chess(params.get('fen') || undefined), patch: { status: params.get('status') || 'active' } });
  return pvpGames.get(id)!;
}
function state(id = 1): ChessState {
  const { board: pvp, patch } = fixture(id);
  const myColor = patch.my_color || 'w';
  const moves = pvp.history({ verbose: true }).map(move => move.from + move.to + (move.promotion || ''));
  return { id, fen: pvp.fen(), moves, ply: moves.length, draw_claims: { current: [], moves: {} }, status: 'active',
    my_color: myColor, turn: pvp.turn(), is_my_turn: pvp.turn() === myColor, white_id: 1, black_id: 2, white_name: 'Александр', black_name: 'Михаил',
    challenger_id: 1, opponent_id: 2, challenger_name: 'Александр', opponent_name: 'Михаил', stake_coins: 0,
    has_clock: true, white_ms: 300000, black_ms: 300000, result: null, winner_id: null, draw_offer_by: null, i_am_challenger: true, expires_at: null, ...patch };
}
api.chessMatch = async (id) => {
  calls.matches.push(id);
  const snapshot = structuredClone(state(id));
  if (flags.holdPoll) {
    calls.heldPolls++;
    await new Promise<void>(resolve => heldPolls.push(() => { calls.heldPolls--; resolve(); }));
  } else await delay();
  if (flags.failMatch) throw new Error('Нет связи с партией');
  return snapshot;
};
function moveFixture(uci: string, id = 1) {
  fixture(id).board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
  fixture(id).patch.draw_claims = { current: [], moves: {} };
}
async function write(id: number, action: string, expected_ply?: number, uci?: string) {
  calls.writes.push({ id, action, expected_ply, uci });
  calls.activeWrites++; calls.maxWrites = Math.max(calls.maxWrites, calls.activeWrites);
  try {
    if (flags.holdWrite) {
      calls.heldWrites++;
      await new Promise<void>(resolve => heldWrites.push(() => { calls.heldWrites--; resolve(); }));
    } else await delay();
    if ((flags.failMove && action === 'move') || flags.failAction) throw new Error('Ход не подтверждён');
    const before = state(id);
    if (expected_ply !== undefined && before.ply !== expected_ply) throw new Error('Позиция изменилась');
    if (action === 'move') moveFixture(uci!, id);
    else if (action === 'claim') {
      if (!(uci ? before.draw_claims.moves[uci]?.length : before.draw_claims.current.length)) throw new Error('Ничья недоступна');
      Object.assign(fixture(id).patch, { status: 'finished', result: 'draw', winner_id: null, is_my_turn: false, draw_claims: { current: [], moves: {} } });
    } else if (action === 'resign' || action === 'accept') {
      Object.assign(fixture(id).patch, { status: 'finished', result: action === 'resign' ? 'resign' : 'draw', winner_id: action === 'resign' ? 2 : null, is_my_turn: false });
    } else fixture(id).patch.draw_offer_by = action === 'offer' ? 1 : null;
    if (flags.loseWriteResponse) throw new Error('Ответ потерян');
    return state(id);
  } finally { calls.activeWrites--; }
}
api.chessMove = async (id, uci, expected_ply) => { calls.moves.push(uci); return write(id, 'move', expected_ply, uci); };
api.chessDrawClaim = (id, expected_ply, uci) => write(id, 'claim', expected_ply, uci);
api.chessResign = id => write(id, 'resign');
api.chessDrawAccept = id => write(id, 'accept');
api.chessDrawOffer = async id => { await write(id, 'offer'); return { ok: true }; };
api.chessDrawDecline = async id => { await write(id, 'decline'); return { ok: true }; };
api.chessMatches = async () => [state()];
api.chessStats = async () => ({ period: 'week', since: '', rows: [], me: { tg_id: 1, name: 'Ты', pve_wins: 0, pvp_wins: 0, total: 0, pvp_games: 0, pve_games: 0 } });
Object.assign(window, { prizeChessTest: { calls, flags, chessClient, state,
  setState: (patch: Partial<ChessState>, id = 1) => Object.assign(fixture(id).patch, patch), move: moveFixture,
  releasePolls: () => heldPolls.splice(0).forEach(resolve => resolve()),
  releaseWrites: () => heldWrites.splice(0).forEach(resolve => resolve()),
} });

function ChessNavigation() {
  const navigate = useNavigate();
  Object.assign(window, { navigateChess: (id: number) => navigate(`/chess/${id}`) });
  return null;
}

function BoardFixture() {
  const [game] = useState(() => new Chess(params.get('fen') || undefined));
  const [fen, setFen] = useState(game.fen());
  const [canMove, setCanMove] = useState(true);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  Object.assign(window, { setBoardCanMove: setCanMove });
  return <div className="chess-page"><ChessBoard fen={fen} myColor={game.turn()} orientation={params.get('black') ? 'b' : 'w'} canMove={canMove} lastMove={lastMove} onMove={uci => {
    calls.moves.push(uci); game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
    setFen(game.fen()); setLastMove({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
  }} /></div>;
}

function Harness() {
  const [open, setOpen] = useState(true);
  const mode = params.get('mode') || 'cases';
  return <main style={{ maxWidth: 580, margin: '0 auto', padding: '16px 10px 90px' }}>
    {mode === 'cases' ? <MemoryRouter><Cases /></MemoryRouter> : mode === 'wheel' ? <><button className="btn" onClick={() => setOpen(true)}>Открыть колесо</button>
      <WheelOfFortune open={open} onClose={() => setOpen(false)} onCoins={() => { calls.coins++; }} /></> : mode === 'board' ? <BoardFixture />
      : <MemoryRouter initialEntries={[mode === 'bot' ? '/chess/bot/1' : mode === 'game' ? '/chess/1' : '/chess']}><ChessNavigation /><Routes>
        <Route path="/chess" element={<ChessLobby />} /><Route path="/chess/bot/:level" element={<ChessBot />} /><Route path="/chess/:id" element={<ChessGame />} />
      </Routes></MemoryRouter>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><Harness /></React.StrictMode>);
