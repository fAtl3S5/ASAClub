import { createContext, useContext } from 'react';
import type { ClubSettings } from '../api/hockey';

export const HockeyClubContext = createContext<{
  club: ClubSettings;
  refreshClub: () => Promise<void>;
} | null>(null);

/** Available only after the server has confirmed the player's own club. */
export function useHockeyClub() {
  const value = useContext(HockeyClubContext);
  if (!value) throw new Error('Hockey manager requires a confirmed club');
  return value;
}
