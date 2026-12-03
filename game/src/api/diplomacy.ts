import { request } from './client';

export type RelationKind = 'alliance' | 'war';
export type RelationAction = 'accept' | 'decline' | 'withdraw' | 'revoke';
export interface TeamRelation {
  id: number;
  club_low_id: number;
  club_high_id: number;
  proposer_id: number;
  kind: RelationKind;
  status: 'pending' | 'allied' | 'completed' | 'declined' | 'withdrawn' | 'revoked';
  version: number;
  match_id: number | null;
  updated_at: string;
  match?: { id: number; club_a_id: number; club_b_id: number; score_a: number; score_b: number } | null;
}
export interface DiplomacyOverview {
  club_id: number;
  is_owner: boolean;
  teams: { id: number; name: string }[];
  relations: TeamRelation[];
}

const base = '/api/team/diplomacy';
export const diplomacy = {
  overview: () => request<DiplomacyOverview>(base),
  offer: (opponent_id: number, kind: RelationKind, expected_version: number) =>
    request<TeamRelation>(`${base}/offers`, {
      method: 'POST', body: JSON.stringify({ opponent_id, kind, expected_version }),
    }),
  act: (relation: TeamRelation, action: RelationAction, confirm = false) =>
    request<TeamRelation>(`${base}/${relation.id}/actions`, {
      method: 'POST', body: JSON.stringify({ action, expected_version: relation.version, confirm }),
    }),
};
