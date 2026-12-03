import { request } from './client';
import type { ClubCrest, SimEvent } from './hockey';

// Round 7, the play route: «Играть на рейтинг» and «Вызвать атлета» (backend routers/hockey_duel), the extra fields
// of the league's next match, the one-time choice of the club's mode.
export type Rival = {
  tg_id: number; name: string; owner: string; rating: number; league: number; league_name: string; crest: ClubCrest;
  friend: boolean; left: number; challenge_left: number; stake_max: number;
};
export type Incoming = { id: string; club: string; crest: ClubCrest; score: [number, number]; ot: boolean; won: boolean; rated: boolean; at: string };
export type StakeLog = { id: number; club: string; mine: boolean; amount: number; won: boolean; coins: number; at: string };
export type PvpState = {
  rating: number; place: number; left: number; daily: number; win: number; loss: number; per_opp: number;
  challenge_left: number; challenges: number; rivals: number; has_club: boolean;
  players: Rival[]; incoming: Incoming[]; coins: number; stake_fee: number; settings: { stake_max: number }; stake_log: StakeLog[];
};
export type SideStats = { shots: number; saves: number; hits: number; penalties: number; pp_goals: number; pp_chances?: number; blocks?: number };
export type PvpResult = {
  score: [number, number]; ot: boolean; so: boolean; won: boolean; delta: number; rating: number; place: number; left: number; rated: boolean;
  coins: number; stake: { amount: number; fee: number; coins: number } | null;
  opponent: { tg_id: number; name: string; owner: string; crest: ClubCrest }; me: { name: string; crest: ClubCrest };
  events: SimEvent[]; stats: { me?: SideStats; opp?: SideStats };
};
const post = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const pvpApi = {
  get: () => request<PvpState>('/api/hockey/duel'),
  rating: () => post<PvpResult>('/api/hockey/duel/rating'),
  // rated: false — the rating does not move; a stake is possible only up to what the rival's owner allowed
  challenge: (opponent: number, stake = 0) => post<PvpResult>('/api/hockey/duel', { opponent, stake, rated: false }),
  saveStake: (stake_max: number) => request<{ stake_max: number }>('/api/hockey/duel/settings', { method: 'PUT', body: JSON.stringify({ stake_max }) }),
};

// what the ladder's «next» carries since round 7
export type NextExtra = { win_chance?: number; prize?: number };
