import { useEffect, useState } from 'react';
import { matchApi } from '../api/hockey';
import { ArenaBlock } from './HockeyArena';

// «База»: the club's grounds in 3D. Build and upgrade the arena and buildings, buy the house, the car and the decor.
export default function HockeyBaseSection({ onChanged }: { onChanged?: () => void }) {
  const [coins, setCoins] = useState(0);
  const load = () => { matchApi.state().then(s => setCoins(s.coins)).catch(() => undefined); };
  useEffect(() => { load(); }, []);
  return <ArenaBlock coins={coins} onChanged={() => { load(); onChanged?.(); }} />;
}
