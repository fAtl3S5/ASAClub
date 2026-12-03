export type TeamLook = { name: string; color1: string; color2: string };
export type MatchEvent = {
  minute: number; period?: number; kind: string; side: 'me' | 'opp' | null;
  scorer?: string; assist?: string; shooter?: string; goalie?: string; player?: string;
};
