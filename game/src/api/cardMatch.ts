import { request, type CardInfo } from './client';

export type MatchTactic = 'balanced' | 'attack' | 'defense' | 'press' | 'counter';
export type MatchTempo = 'steady' | 'push' | 'recover';
export type MatchDifficulty = 'easy' | 'medium' | 'hard';
export type MatchEvent = { minute: number; side: 'home' | 'away'; kind: 'goal' | 'save' | 'wide' | 'shootout'; x: number; y: number };
export type MatchPeriod = {
  period: number; tactic: MatchTactic; opponent_tactic: MatchTactic; tempo: MatchTempo;
  goals: number[]; shots: number[]; xg: number[]; stamina: number; events: MatchEvent[];
};
export type MatchState = {
  id: string; difficulty: MatchDifficulty; period: number; status: 'active' | 'completed';
  my: { ovr: number; attack: number; defense: number; goalie: number };
  opp: { name: string; ovr: number }; roster: (CardInfo & { slot: string })[];
  score: number[]; shots: number[]; stamina: number; periods: MatchPeriod[];
  opponent_tactic: MatchTactic; initial_tactic: MatchTactic; athletic_boost_pct: number;
  reward: null | { result: 'win' | 'loss'; reward_coins: number; coin_capped: boolean; card_drop: CardInfo | null };
  energy: number; energy_max: number; next_energy_at: string | null; coins: number;
};
export type MatchLobby = {
  match: MatchState | null; ready: boolean; energy: number; energy_max: number;
  next_energy_at: string | null; coins: number;
};
export type TurnCommand = { request_id: string; period: number; tactic: MatchTactic; tempo: MatchTempo };

export const cardMatchApi = {
  current: () => request<MatchLobby>('/api/cardgame/matches/current'),
  get: (id: string) => request<MatchState>(`/api/cardgame/matches/${encodeURIComponent(id)}`),
  start: (body: { request_id: string; difficulty: MatchDifficulty }) => request<MatchState>('/api/cardgame/matches', { method: 'POST', body: JSON.stringify(body) }),
  advance: (id: string, body: TurnCommand) => request<MatchState>(`/api/cardgame/matches/${encodeURIComponent(id)}/period`, { method: 'POST', body: JSON.stringify(body) }),
};
