// Round 6, «compete»: the play-offs and the Cup, the academy tournament, live duels with a friend.
// (Stakes on rating duels ride on duelApi in api/hockey.ts.)
import { request } from './client';
import type { ClubCrest } from './hockey';

const post = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
type Strength = { attack: number; defense: number; goalie: number };

// ── play-offs ──
export type PoSide = { seed: number; name: string; crest: ClubCrest; me: boolean; strength: Strength };
export type PoGame = { home: 'a' | 'b'; score: [number, number]; ot: boolean };
export type PoSeries = { a: PoSide; b: PoSide; wins: [number, number]; winner: 'a' | 'b' | null; mine: boolean; games: PoGame[] };
export type PoRound = { name: string; best_of: number; need: number; series: PoSeries[] };
export type PoMatch = {
  round: number; round_name: string; game_no: number; best_of: number; opponent: string; opp_crest: ClubCrest; home: boolean;
  score: [number, number]; ot: boolean; so: boolean; won: boolean; series: [number, number]; series_over: boolean; series_won: boolean;
  earned: number; bonus: number; xp: number; league: number; outcome: 'won' | 'out' | null;
  goals: { minute: number; side: 'me' | 'opp'; scorer: string; assist?: string | null }[];
};
export type PoRun = {
  status: 'active' | 'won' | 'out' | 'closed'; league: number; league_title: string; league_short: string;
  reached: number; reached_name: string; reward: number; last: PoMatch | null;
  rounds: PoRound[]; round: number; champion: PoSide | null; my_seed: number;
  next: { opponent: PoSide; home: boolean; game_no: number; best_of: number; round: number; round_name: string; series: [number, number] } | null;
};
export type Trophy = { season: string; season_title: string; league: number; league_title: string; league_short: string; won_at: string };
export type PlayoffState = {
  season: string; season_title: string; has_club: boolean;
  window: { open: boolean; opens_on: string; days_to_open: number; days_left: number; days: number };
  qualify: { need: number; games: number; ok: boolean };
  league: { id: number; title: string; short: string };
  can_enter: boolean; playoff: PoRun | null;
  prizes: { stage: string; coins: number }[]; format: { name: string; best_of: number }[];
  energy: number; energy_cost: number; energy_max: number;
  me: { name: string; crest: ClubCrest };
  trophies: Trophy[];
  previous: { season_title: string; status: string; league_title: string; reached_name: string; reward: number } | null;
};
export const playoffApi = {
  get: () => request<PlayoffState>('/api/hockey/playoff'),
  enter: () => post<PlayoffState>('/api/hockey/playoff/enter'),
  play: () => post<PlayoffState & { match: PoMatch; coins: number }>('/api/hockey/playoff/play'),
  trophies: () => request<{ trophies: Trophy[] }>('/api/hockey/playoff/trophies'),
};

// ── the academy tournament ──
export type CupSide = { name: string; crest: ClubCrest; me: boolean };
export type CupMatch = { a: CupSide | null; b: CupSide | null; bye: boolean; score: [number, number] | null; ot: boolean; so: boolean;
  winner: 'a' | 'b' | null; mine: boolean; goals: { minute: number; side: 'a' | 'b'; scorer: string }[] };
export type CupRound = { round: number; name: string; play_at: string | null; played: boolean; matches: CupMatch[] };
export type Tournament = {
  id: number; week: string; status: 'entry' | 'running' | 'done' | 'cancelled'; closes_at: string; entrants: number; min_entrants: number;
  entered: boolean; clubs: CupSide[]; rounds: CupRound[]; schedule: string[]; champion: CupSide | null;
  my: { place: number | null; prize: number; alive: boolean; next_at: string | null } | null;
};
export type CupState = {
  now: string; has_club: boolean; tournament: Tournament | null; previous: Tournament | null; next_opens: string;
  prizes: { place: string; coins: number }[]; pool: number; rules: { min: number; max: number };
};
export const cupApi = {
  get: () => request<CupState>('/api/hockey/cup'),
  enter: () => post<CupState>('/api/hockey/cup/enter'),
  leave: () => post<CupState>('/api/hockey/cup/leave'),
};

// ── a live duel with a friend ──
export type LiveSide = { tg_id: number; name: string; owner: string; crest: ClubCrest; ready: boolean; strength: Strength };
export type LiveEvent = { t: number; minute: number; kind: string; side: 'me' | 'opp' | null; scorer?: string; assist?: string | null;
  shooter?: string; goalie?: string; player?: string; score?: [number, number]; tally?: [number, number]; scored?: boolean; period?: number };
export type LiveStake = { amount: number; state: 'none' | 'offered' | 'held' | 'declined' | 'paid'; fee: number; prize: number; fee_percent: number };
export type LiveResult = { score: [number, number]; ot: boolean; so: boolean; won: boolean; rating: number;
  stake: { amount: number; fee: number; coins: number } | null;
  stats: Record<'me' | 'opp', { shots: number; saves: number; hits: number; penalties: number }> };
export type LiveRoom = {
  code: string; status: 'waiting' | 'lobby' | 'countdown' | 'live' | 'done' | 'cancelled' | 'expired'; role: 'host' | 'guest';
  me: LiveSide; opp: LiveSide | null; invited: LiveSide | null; stake: LiveStake; coins: number | null;
  now: string; start_at: string | null; duration: number; elapsed: number; expires_at: string; emotes: string[];
  reactions: { id: number; mine: boolean; emote: string }[];
  events?: LiveEvent[]; score?: [number, number]; home?: boolean; result?: LiveResult;
};
export type LiveLobby = {
  room: LiveRoom | null; has_club: boolean; coins: number; fee_percent: number; ttl_minutes: number;
  invites: { code: string; from: LiveSide; stake: number }[];
  friends: { tg_id: number; name: string; club: string | null; crest: ClubCrest; has_club: boolean }[];
  recent: { code: string; opp: { name: string; crest: ClubCrest } | null; score: [number, number]; won: boolean; stake: number }[];
};
const room = (code: string) => `/api/hockey/live/${encodeURIComponent(code)}`;
export const liveApi = {
  lobby: () => request<LiveLobby>('/api/hockey/live'),
  create: (stake: number, friend?: number) => post<LiveRoom>('/api/hockey/live', { stake, friend: friend ?? null }),
  join: (code: string) => post<LiveRoom>('/api/hockey/live/join', { code }),
  get: (code: string, after = 0) => request<LiveRoom>(`${room(code)}?after=${after}`),
  ready: (code: string, ready: boolean) => post<LiveRoom>(`${room(code)}/ready`, { ready }),
  offer: (code: string, amount: number) => post<LiveRoom>(`${room(code)}/stake`, { amount }),
  accept: (code: string, amount: number) => post<LiveRoom>(`${room(code)}/stake/accept`, { amount }),
  decline: (code: string) => post<LiveRoom>(`${room(code)}/stake/decline`),
  cancelStake: (code: string) => post<LiveRoom>(`${room(code)}/stake/cancel`),
  leave: (code: string) => post<{ ok: boolean; status: string }>(`${room(code)}/leave`),
  react: (code: string, emote: string) => post<{ ok: boolean; id: number }>(`${room(code)}/react`, { emote }),
};

// ── stakes on rating duels: what the duel list and a staked duel add ──
export type DuelStakeInfo = { coins: number; stake_fee: number; settings: { stake_max: number };
  stake_log: { id: number; club: string; mine: boolean; amount: number; won: boolean; coins: number; at: string }[] };
export type DuelStakeResult = { stake: { amount: number; fee: number; coins: number } | null; coins: number };
export const duelStakeApi = {
  save: (stake_max: number) => request<{ stake_max: number }>('/api/hockey/duel/settings', { method: 'PUT', body: JSON.stringify({ stake_max }) }),
  play: <T,>(opponent: number, stake: number) => post<T>('/api/hockey/duel', { opponent, stake }),
};
