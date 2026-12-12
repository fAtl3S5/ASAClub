import { cardTraits } from './venue';
import { hockeyApi } from '../api/hockey';
import type { Skater } from './league';
export async function squad(): Promise<Skater[]> {
  const [team, owned] = await Promise.all([hockeyApi.squad(), hockeyApi.players({ owned: true, limit: 50 })]);
  const slots = team.slots
    .filter((t) => t.player && t.slot !== 'RES')
    .sort((a, b) => a.slot.localeCompare(b.slot, 'en', { numeric: true }));
  return [...slots.map((t) => t.player), ...owned.items].map((p) => {
    const base: Skater = {
      id: 'card:' + p.id,
      name: p.full_name_ru || p.latin_name,
      power: Math.min(99, Math.max(1, Math.round(p.ovr ?? 70))),
      role: p.position === 'D' || p.position === 'G' ? p.position : 'F',
    };
    return { ...base, traits: cardTraits(p, base) };
  });
}
