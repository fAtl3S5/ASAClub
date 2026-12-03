import HockeyPlayRoute from './HockeyPlayRoute';
import type { NavigateFn } from './HockeyUi';

// Kept for the manager home, which still writes it; the play route (round 7) always starts with the choice PvE / PvP.
export const LEAGUE_MODE = 'asa.hm.leagueMode';
export const LEAGUE_SUB = 'asa.hm.leagueSub';

// What opens after «Играть»: the whole route lives in HockeyPlayRoute (contract C4 of round 7).
export default function HockeySeasonSection(props: { onChanged?: () => void; onNavigate?: NavigateFn }) {
  return <HockeyPlayRoute {...props} />;
}
