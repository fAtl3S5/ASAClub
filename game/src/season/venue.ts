import type { ArenaView, ClubSettings, HockeyPlayer } from '../api/hockey';
import type { State, Skater, Member } from './league';

export type Venue = {
  name: string;
  level: number;
  seats: number;
  crowd: number;
  color: string;
  trim: string;
  connected: boolean;
  attack: number;
  defense: number;
  goalie: number;
  fresh: number;
};
export type Traits = {
  speed: number;
  skating: number;
  strength: number;
  shot: number;
  vision: number;
  reflex: number;
  stamina: number;
  discipline: number;
  nerve: number;
  bond: number;
  height: number;
  weight: number;
  number: number;
};
const clamp = (n: number, low: number, high: number) =>
  Math.max(low, Math.min(high, Number.isFinite(n) ? n : low));
const grade = (n: number) => Math.round(clamp(n, 1, 99));
const paint = (value: string | undefined, backup: string) =>
  value && /^#[a-f0-9]{6}$/i.test(value) ? value : backup;
const seats = [
  1000, 2000, 3000, 4000, 5000, 6500, 8500, 11000, 14000, 18000, 22000, 26000, 30000, 35000, 40000,
];
export function citySnapshot(a: ArenaView, club?: ClubSettings): Venue {
  const total = a.bonuses?.total;
  const training = a.buildings?.find((b) => b.kind === 'training' && !b.stored)?.level || 0;
  const regen = a.economy?.grounds?.regen ?? a.bonuses?.perks?.find((p) => p.id === 'regen')?.value ?? 0;
  const level = Math.round(clamp(a.level, 1, 15)),
    capacity = Math.round(clamp(a.capacity || seats[level - 1], 1, 100000));
  return {
    name: (a.name || 'Домашняя арена').slice(0, 90),
    level,
    seats: capacity,
    connected: true,
    crowd: Math.round(
      clamp(a.economy?.forecast?.attendance ?? a.economy?.last?.attendance ?? capacity * 0.7, 0, capacity),
    ),
    color: paint(club?.color1_hex, '#0075a7'),
    trim: paint(club?.color2_hex, '#36e0f4'),
    attack: clamp(total?.attack || 0, 0, 6),
    defense: clamp(total?.defense || 0, 0, 6),
    goalie: clamp(total?.goalie || 0, 0, 6),
    fresh: clamp(Math.round(training + regen), 0, 8),
  };
}
// A snapshot belongs to the fixture. Re-entering a saved game never re-applies a bonus.
export function homeIce(s: State, city?: Venue): Venue {
  const f = s.career?.facilities || [],
    level = Math.round(clamp(s.stats.rink / 10 + (f[2] || 0) * 1.5, 1, 15));
  const local = city || {
    level,
    name: 'Ледовый дворец · ' + s.city,
    seats: seats[level - 1],
    crowd: Math.round(seats[level - 1] * clamp(0.18 + s.stats.fans * 0.009, 0.2, 1)),
    color: '#005b9a',
    trim: '#31e5ff',
    connected: false,
    attack: 0,
    defense: 0,
    goalie: 0,
    fresh: 0,
  };
  return {
    ...local,
    attack: local.attack + (f[3] || 0),
    defense: local.defense + (f[4] || 0),
    goalie: local.goalie + (f[5] || 0),
  };
}
export const rinkRoles = [
  [0, 1, 2, 3, 4],
  [6, 7, 8, 9, 10],
  [12, 13, 14, 15, 16],
  [17, 18, 19, 3, 4],
];
function seed(id: string) {
  let h = 8951;
  for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return h;
}
export function traits(p: Skater): Traits {
  if (p.traits) return p.traits;
  const h = seed(p.id),
    pick = (i: number) => grade(p.power + ((h >>> i) % 19) - 9);
  return {
    speed: pick(0),
    skating: pick(3),
    strength: pick(5),
    shot: pick(9),
    vision: pick(7),
    reflex: pick(12),
    stamina: pick(16),
    discipline: pick(20),
    nerve: pick(14),
    bond: pick(18),
    height: 174 + (h % 24),
    weight: 76 + ((h >>> 5) % 30),
    number: p.id === 'youth-31' ? 31 : (h % 97) + 2,
  };
}
export function cardTraits(p: HockeyPlayer, base: Skater): Traits {
  const a = p.attrs || {},
    t = traits(base);
  const stat = (x: number | null | undefined, def: number) =>
    typeof x === 'number' && x > 0 ? grade(x) : def;
  return {
    ...t,
    speed: stat(a.speed, t.speed),
    skating: stat(a.skating, t.skating),
    strength: stat(a.strength, t.strength),
    stamina: stat(a.stamina, t.stamina),
    vision: stat(a.passing, t.vision),
    bond: stat(a.passing, t.bond),
    reflex: stat(a.goalie_reflex, stat(a.defense, t.reflex)),
    discipline: stat(a.defense, t.discipline),
    nerve: stat(a.goalie_defense, stat(a.shot_accuracy, t.nerve)),
    shot: Math.round((stat(a.shot_power, t.shot) + stat(a.shot_accuracy, t.shot)) / 2),
    height: clamp(p.height_cm || t.height, 150, 220),
    weight: clamp(p.weight_kg || t.weight, 50, 145),
    number: stat(p.number, t.number),
  };
}
export function lineForm(line: Member[], late: boolean) {
  let rush = 0,
    grit = 0,
    legs = 0,
    control = 0,
    finish = 0;
  for (const p of line) {
    const t = traits(p);
    rush += (t.speed + t.skating + t.vision + t.bond) * 0.25 - p.power;
    grit += (t.reflex + t.strength) * 0.5 - p.power;
    legs += t.stamina - 70;
    control += t.discipline - 70;
    finish += (late ? (t.nerve + t.shot) * 0.5 : t.shot) - p.power;
  }
  const n = line.length;
  return {
    possession: clamp(((rush + grit) * 0.1) / n, -3, 3),
    fatigue: clamp((legs * 0.004) / n, -0.1, 0.1),
    discipline: clamp((control * 0.003) / n, -0.09, 0.09),
    finish: clamp((finish * 0.0006) / n, -0.015, 0.015),
  };
}
