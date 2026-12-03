import { request } from './client';

// The squad as a real team (backend hockey_roster): mode, freshness, form, injuries, suspensions, contracts.
export type RosterMode = 'simple' | 'real';
export type FormArrowKind = 'up2' | 'up' | 'flat' | 'down' | 'down2';
export type RosterPlayer = {
  player_id: string; name: string; position: string; ovr: number | null; tier: string; place: string | null;
  condition: number; form: number; form_arrow: FormArrowKind; ovr_delta: number;
  available: boolean; unavailable: 'injury' | 'suspension' | 'contract' | null; note: string | null;
  injury: { matches: number; title: string } | null;
  suspension: { matches: number; reason: string } | null;
  contract: { left: number; signed: boolean; expiring: boolean; can_renew: boolean; fees: Record<string, number> | null };
  salary: number; games: number;
};
export type RosterSwapSide = { player_id: string; name: string; position: string; ovr: number | null; condition: number; form_arrow: FormArrowKind; eff: number };
export type RosterSwap = {
  place: string; reason: 'tired' | 'injury' | 'suspension' | 'contract';
  out: RosterSwapSide & { note: string | null }; in: RosterSwapSide & { place: string | null };
};
export type RosterCap = { cap: number; payroll: number; over: number; league: number; league_title: string; grace_left: number; grace_max: number; fine: number; fine_after_grace: number };
export type RosterView = {
  mode: RosterMode; pending_mode: RosterMode | null; next_mode: RosterMode;
  modes: { id: RosterMode; title: string; line: string; points: string[] }[];
  matches: number; players: RosterPlayer[];
  payroll: { due: number; full: number; factor: number; limit_share: number };
  cap: RosterCap | null;
  facilities: { med: number; recovery: number; regen_per_hour: number; injury_risk_cut: number; injury_length_cut: number; max_level: number };
  rotation: RosterSwap[];
  rules: { tired_below: number; fresh_from: number; renew_window: number; renew_lengths: number[]; contract_length: number; cap_grace: number; caps: number[] };
  coins: number;
  last_report: { injured: { name: string; matches: number; title: string }[]; suspended: { name: string; matches: number; reason: string }[]; salaries: number; notes: string[] } | null;
};
const post = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });

export const rosterApi = {
  get: () => request<RosterView>('/api/hockey/roster'),
  setMode: (mode: RosterMode) => post<RosterView>('/api/hockey/roster/mode', { mode }),
  rotate: (playerId?: string) => post<RosterView & { swapped: number; swaps: RosterSwap[] }>('/api/hockey/roster/rotate', playerId ? { player_id: playerId } : {}),
  renew: (playerIds: string[], length: number) =>
    post<RosterView & { renewed: { paid: number; coins: number; signed: number; length: number } }>('/api/hockey/roster/renew', { player_ids: playerIds, length }),
};

export const matchesWord = (n: number) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? 'матч' : a >= 2 && a <= 4 && !(b >= 12 && b <= 14) ? 'матча' : 'матчей';
};
