import { request } from '../api/client';

/** Athlete-vs-athlete games. Server-authoritative, no stakes, no XP, no coins. */
export type PvpGameKind = 'checkers' | 'durak' | 'seabattle' | 'airhockey';
export type PvpStatus = 'pending' | 'active' | 'finished' | 'declined' | 'cancelled' | 'expired';

export interface PvpSummary {
  id: number; game: PvpGameKind; status: PvpStatus; result: string | null;
  outcome: 'win' | 'loss' | 'draw' | null; version: number; my_seat: 0 | 1 | null;
  i_am_challenger: boolean; is_open: boolean;
  challenger_id: number; challenger_name: string | null;
  opponent_id: number | null; opponent_name: string | null;
  my_turn: boolean; opponent_turn: boolean; deadline: string | null;
  created_at: string | null; finished_at: string | null; server_now: string;
}
export interface PvpState<V = unknown> extends PvpSummary { view: V | null }
export interface PvpLobbyData { games: PvpSummary[]; open: PvpSummary[]; turn_timeout_sec: number }
export interface PvpAthlete { tg_id: number; profile_name: string; username: string | null }

const base = (game: PvpGameKind) => `/api/pvp/${game}`;

export const pvpApi = {
  lobby: (game: PvpGameKind) => request<PvpLobbyData>(base(game)),
  challenge: (game: PvpGameKind, opponent: number | null) =>
    request<{ ok: boolean; game_id: number; message: string }>(`${base(game)}/challenge`, {
      method: 'POST', body: JSON.stringify(opponent === null ? {} : { opponent_tg_id: opponent }),
    }),
  accept: (game: PvpGameKind, id: number) => request<{ ok: boolean; game_id: number }>(`${base(game)}/${id}/accept`, { method: 'POST' }),
  decline: (game: PvpGameKind, id: number) => request<{ ok: boolean }>(`${base(game)}/${id}/decline`, { method: 'POST' }),
  cancel: (game: PvpGameKind, id: number) => request<{ ok: boolean }>(`${base(game)}/${id}/cancel`, { method: 'POST' }),
  state: <V>(game: PvpGameKind, id: number, wait?: number, signal?: AbortSignal) =>
    request<PvpState<V>>(`${base(game)}/${id}${wait === undefined ? '' : `?wait=${wait}`}`, { signal }),
  move: <V>(game: PvpGameKind, id: number, expectedVersion: number, action: unknown) =>
    request<PvpState<V>>(`${base(game)}/${id}/move`, {
      method: 'POST', body: JSON.stringify({ expected_version: expectedVersion, action }),
    }),
  resign: <V>(game: PvpGameKind, id: number) => request<PvpState<V>>(`${base(game)}/${id}/resign`, { method: 'POST' }),
  ticket: (id: number) => request<{ ticket: string; seat: 0 | 1; path: string }>(`/api/pvp/airhockey/${id}/ticket`, { method: 'POST' }),
};

export const GAME_TITLES: Record<PvpGameKind, string> = {
  checkers: 'Шашки', durak: 'Дурак', seabattle: 'Морской бой', airhockey: 'Аэрохоккей',
};

export function opponentName(s: PvpSummary): string {
  const name = s.i_am_challenger ? s.opponent_name : s.challenger_name;
  return name || (s.is_open ? 'любой атлет' : 'соперник');
}

/** Seconds left until an ISO deadline, corrected for the server/client clock offset. */
export function secondsLeft(deadline: string | null, serverNow: string | null, receivedAt: number): number | null {
  if (!deadline) return null;
  const offset = serverNow ? new Date(serverNow).getTime() - receivedAt : 0;
  return Math.max(0, Math.round((new Date(deadline).getTime() - (Date.now() + offset)) / 1000));
}

export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
