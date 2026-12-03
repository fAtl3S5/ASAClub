import { request, getInitData, BASE, type BattleInfo } from './client';

/** A real team in the weekly battle's table (there are no ready-made squads any more). */
export interface BattleTeam {
  key: string; place: number; label: string; color: string | null; emblem: string | null; tag: string | null;
  is_mine: boolean; count: number; score: number; xp_score: number; bonus_points: number; avg_score: number; base_boost: number;
}
export interface AutoBattle extends Omit<BattleInfo, 'factions'> {
  factions: BattleTeam[];
  winner_label?: string | null;
  archived_member?: boolean;
  my_payouts?: { kind: 'win' | 'mvp' | 'goal'; xp: number; coins: number; crystals: number }[];
  reward_crystals?: number; mvp_xp?: number; mvp_coins?: number;
}
export interface BattleNow {
  battle: AutoBattle | null;
  teams_count: number; need_teams: number; needs_team: boolean; next_battle_at: string | null; auto: boolean;
}

export interface BaseBuilding { key: string; name: string; emoji: string; desc: string; bonus: string; level: number; max: number; next_cost: number | null }
export interface BasePerson { tg_id: number; name: string; can_build: boolean; is_head: boolean; is_me: boolean }
export interface BaseEvent { id: number; user_id: number; name: string; building: string; building_name: string; level: number; version: number; is_me: boolean }
export interface BaseState {
  treasury: number; can_upgrade: boolean; is_head: boolean; club_name?: string; club_color?: string | null;
  battle_boost_pct?: number; battle_boost_max_pct?: number; buildings: BaseBuilding[];
  version: number; poll_seconds: number; people: BasePerson[]; events: BaseEvent[];
}
export type BaseLive = ({ changed: true } & BaseState) | { changed: false; version: number; can_upgrade: boolean; people: BasePerson[] };
export interface BuilderRow { tg_id: number; name: string; role_label: string; is_head: boolean; can_build: boolean; is_me: boolean }

/** The build was lost to another builder: the server's message and its fresh state. */
export class BaseConflict extends Error {
  state: BaseState;
  constructor(message: string, state: BaseState) { super(message); this.state = state; }
}

export const team7 = {
  battleNow: () => request<BattleNow>('/api/battles/current'),
  createClub: (name: string, color: string, emblem: string) =>
    request<{ ok: boolean; club_id: number; name: string; coins: number }>('/api/team/create', { method: 'POST', body: JSON.stringify({ name, color, emblem }) }),
  base: () => request<BaseState>('/api/team/base'),
  baseLive: (since: number, signal?: AbortSignal) => request<BaseLive>(`/api/team/base/live?since=${since}`, { signal }),
  baseLeave: () => { try { void fetch(`${BASE}/api/team/base/leave`, { method: 'POST', keepalive: true, headers: { 'X-Init-Data': getInitData() } }); } catch { /* closing anyway */ } },
  builders: () => request<{ is_head: boolean; members: BuilderRow[] }>('/api/team/base/builders'),
  setBuilder: (tgId: number, can_build: boolean) =>
    request<{ ok: boolean; tg_id: number; can_build: boolean }>(`/api/team/base/builders/${tgId}`, { method: 'POST', body: JSON.stringify({ can_build }) }),
  /** Build or upgrade with the level the player saw. A 409 means somebody was first: BaseConflict carries the server's state. */
  async upgrade(building: string, expect_level: number): Promise<{ ok: boolean; level: number; treasury: number; version: number }> {
    const res = await fetch(`${BASE}/api/team/base/upgrade`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': getInitData() },
      body: JSON.stringify({ building, expect_level }),
    }).catch(() => { throw new Error('Нет связи с сервером. Проверь интернет и попробуй снова.'); });
    const data = await res.json().catch(() => null);
    if (res.status === 409 && data?.state) throw new BaseConflict(String(data.detail ?? 'Это здание уже построили'), data.state as BaseState);
    if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Не получилось. Попробуй ещё раз.');
    return data;
  },
};

/** Colours and crests a new team can take (the same lists as the server's CLUB_COLORS / CLUB_EMBLEMS). */
export const TEAM_COLORS = ['#00c8f0', '#f4c542', '#a855f7', '#ff4c6b', '#00e676', '#ff9a3c', '#7EB3FF'];
export const TEAM_EMBLEMS = ['🏒', '🦅', '🐺', '🦁', '⚡', '🔥', '❄️', '💀', '🛡', '👑', '⭐', '🐉', '🦈', '🐻', '🏆', '💎'];

export function timeLeft(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return 'подводим итоги';
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return d > 0 ? `${d} д ${h} ч` : h > 0 ? `${h} ч ${m} мин` : `${Math.max(1, m)} мин`;
}
