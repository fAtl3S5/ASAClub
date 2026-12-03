import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { api, type EconomyOverview } from '../api/client';
import { crystalApi } from '../api/hockey';
import useLivePlayer from '../hooks/useLivePlayer';

type ShellState = ReturnType<typeof useLivePlayer> & { economy: EconomyOverview | null; crystals: number | null };
const ShellPlayer = createContext<ShellState | null>(null);

export function ShellPlayerProvider({ children }: { children: ReactNode }) {
  const player = useLivePlayer();
  const { pathname } = useLocation();
  const [economy, setEconomy] = useState<EconomyOverview | null>(null);
  const [crystals, setCrystals] = useState<number | null>(null);
  const lastPath = useRef(pathname);
  useEffect(() => {
    let alive = true;
    api.economy().then(value => { if (alive) setEconomy(value); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    let alive = true;
    const load = () => { crystalApi.get().then(v => { if (alive) setCrystals(v.balance); }).catch(() => {}); };
    load();
    window.addEventListener('asa:crystals-changed', load);
    return () => { alive = false; window.removeEventListener('asa:crystals-changed', load); };
  }, []);
  useEffect(() => {
    if (lastPath.current !== pathname) { lastPath.current = pathname; void player.refresh(); }
  }, [pathname, player.refresh]);
  useEffect(() => {
    const changed = () => { void player.refresh(); };
    window.addEventListener('asa:player-changed', changed);
    return () => window.removeEventListener('asa:player-changed', changed);
  }, [player.refresh]);
  return <ShellPlayer.Provider value={{ ...player, economy, crystals }}>{children}</ShellPlayer.Provider>;
}

export function useShellPlayer() {
  return useContext(ShellPlayer);
}
