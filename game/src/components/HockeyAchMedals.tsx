import { useId, type ReactNode } from 'react';
import './hockey-ach-medals.css';

// Every achievement has its own medal. The metal and the shape tell how hard it was (bronze disc, silver hexagon,
// gold star, platinum shield); the drawing in the middle tells what it is for and is never repeated: 52 achievements,
// 52 drawings, all on one 24-unit grid with one line weight. The ids are the backend's (hockey_achievements.py).

const dot = (cx: number, cy: number, r = 1.1) => <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;
const star = (cx: number, cy: number, r: number, filled = true) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    return `${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`;
  }).join(' ');
  return <polygon points={pts} fill={filled ? 'currentColor' : 'none'} strokeWidth={filled ? 0.6 : 1.5} />;
};

export const ACH_GLYPH: Record<string, ReactNode> = {
  // ---- club ----
  // a flag planted in the ice: the club is founded
  founder: <><path d="M7 21V3" /><path d="M7 4h11l-3 3.500 3 3.500H7" fill="currentColor" fillOpacity="0.25" /><ellipse cx="7" cy="21" rx="4" ry="1.300" /></>,
  // the team sheet with every line ticked: all twenty places are taken
  full_squad: <><rect x="4.500" y="4" width="15" height="17.500" rx="2" /><path d="M9 4V2.500h6V4" /><path d="M7.500 9.500l1.300 1.300 2.200-2.500M7.500 14l1.300 1.300 2.200-2.500M7.500 18.300l1.300 1.200 2.200-2.500" strokeWidth="1.300" /><path d="M13.500 10h3M13.500 14.500h3M13.500 18.500h3" /></>,
  // town hall with columns: a club the town knows
  prestige_city: <><path d="M3 20h18M4 10h16L12 4z" /><path d="M7 10v8M12 10v8M17 10v8" /><path d="M5 18h14" /></>,
  // three chevrons, as on a sleeve: professionals
  prestige_pro: <><path d="M5 9l7-5 7 5" /><path d="M5 14.500l7-5 7 5" /><path d="M5 20l7-5 7 5" /></>,
  // a laurel wreath around a star: a grand club
  prestige_grand: <><path d="M8.500 20C4 18 2.500 12 5 5" /><path d="M15.500 20c4.500-2 6-8 3.500-15" /><path d="M5 9l-2.500-.500M4.300 13l-2.500.500M5.600 16.500l-2 1.500M19 9l2.500-.500M19.700 13l2.500.500M18.400 16.500l2 1.500" />{star(12, 11.500, 4.2)}</>,
  // a crown: the club's legend
  prestige_legend: <><path d="M3 18.500 4.500 7l4.500 4.500 3-7 3 7L19.500 7 21 18.500z" fill="currentColor" fillOpacity="0.2" /><path d="M3.500 21h17" />{dot(12, 14.800, 1.3)}</>,
  // the sign of infinity: the immortal club
  prestige_immortal: <><path d="M12 12c-2-3-3.800-4.500-6-4.500a4.500 4.500 0 0 0 0 9c2.200 0 4-1.500 6-4.500s3.800-4.500 6-4.500a4.500 4.500 0 0 1 0 9c-2.200 0-4-1.500-6-4.500z" />{star(12, 4, 2)}</>,

  // ---- arena and base ----
  // a small arena under a dome with one door
  own_arena: <><path d="M3 19v-6c0-4 4-7 9-7s9 3 9 7v6z" /><path d="M3 13h18M10 19v-3.500h4V19" /></>,
  // the bowl of a big arena: two tiers of stands around the ice
  big_arena: <><ellipse cx="12" cy="9" rx="9.500" ry="4.500" /><path d="M2.500 9v5.500c0 2.500 4.300 4.500 9.500 4.500s9.500-2 9.500-4.500V9" /><ellipse cx="12" cy="9" rx="4.500" ry="1.800" fill="currentColor" fillOpacity="0.25" /><path d="M2.500 12c0 2.500 4.300 4.500 9.500 4.500s9.500-2 9.500-4.500" strokeOpacity="0.6" /></>,
  // a palace of sport: a pediment, an arched door and a flag
  palace: <><path d="M3 20.500h18M4.500 20v-9.500M19.500 20v-9.500M3.500 10.500 12 5l8.500 5.500z" /><path d="M9 20.500V16a3 3 0 0 1 6 0v4.500" /><path d="M12 5V1.500l3 1.200-3 1.200" /></>,
  // under the dome: the ribs of the roof
  stadium_8: <><path d="M2 18.500a10 10 0 0 1 20 0z" /><path d="M12 8.500v10M7.500 9.800C6.300 12.500 5.800 15.500 5.800 18.500M16.500 9.800c1.200 2.700 1.700 5.700 1.700 8.700" /><path d="M12 8.500V5" />{dot(12, 4.200, 1.2)}</>,
  // the arena that is a legend: the dome in rays of light
  arena_legend: <><path d="M5 20v-3.500c0-3 3-5.500 7-5.500s7 2.500 7 5.500V20z" fill="currentColor" fillOpacity="0.2" /><path d="M12 7.500V3M6.500 9 4 5.500M17.500 9 20 5.500M3.500 12.500 1.500 11.500M20.500 12.500l2-1" /><path d="M5 16.500h14" /></>,
  // the mega-arena from above: rings of stands around the rink
  mega_arena: <><rect x="1.500" y="4.500" width="21" height="15" rx="7.500" /><rect x="5" y="7.500" width="14" height="9" rx="4.500" /><rect x="8.500" y="10" width="7" height="4" rx="2" fill="currentColor" fillOpacity="0.3" /><path d="M12 10v4" /></>,
  // a hammer: the first three buildings are up
  builder: <><path d="M13.500 3.500 20.500 10.500 17.500 13.500 10.500 6.500z" fill="currentColor" fillOpacity="0.2" /><path d="M12.500 10 4 18.500l2 2L14.500 12" /></>,
  // three houses of the club in a row, all grown
  empire: <><path d="M2 20.500h20" /><path d="M3 20V11h5v9M9 20V5h6v15M16 20v-7h5v7" /><path d="M11 8.500h2M11 12h2M11 15.500h2M5 14h1M18 16h1" /></>,
  // a briefcase with a coin: the magnate
  tycoon: <><rect x="3" y="8" width="18" height="12" rx="2" /><path d="M9 8V5h6v3M3 13h18" /><circle cx="12" cy="13" r="2.300" fill="currentColor" fillOpacity="0.3" /></>,
  // a money bag: the oligarch
  oligarch: <><path d="M9 3.500h6L13.500 7c4 1.800 6 5 6 8.500a5 5 0 0 1-5 5h-5a5 5 0 0 1-5-5c0-3.500 2-6.700 6-8.500z" fill="currentColor" fillOpacity="0.15" /><path d="M10 7h4" /><path d="M10 17.500l2-6 2 6M9.500 15.500h5" /></>,
  // a tree and a bench: a cosy yard
  cozy_yard: <><circle cx="7.500" cy="8.500" r="4.500" fill="currentColor" fillOpacity="0.2" /><path d="M7.500 13v7.500" /><path d="M12.500 14h9M12.500 17h9M14 17v3.500M20 17v3.500" /><path d="M2 20.500h20" /></>,
  // a skyline with a spire: fifty objects make a metropolis
  metropolis: <><path d="M1.500 20.500h21" /><path d="M2.500 20v-6h3.500v6M6 20V9h4v11M10 20V5h4v15M14 20v-9h3.500v9M17.500 20v-5h4v5" /><path d="M12 5V1.500" /></>,
  // a heart inside the arena: every decor place is filled
  arena_soul: <><path d="M3 19.500v-5a9 9 0 0 1 18 0v5z" /><path d="M12 17.500 8.700 14.200a2 2 0 0 1 3.300-2.200 2 2 0 0 1 3.300 2.200z" fill="currentColor" fillOpacity="0.35" /></>,

  // ---- fans ----
  // the first three fans on the stand
  first_10k: <><circle cx="6" cy="9" r="2.300" /><circle cx="18" cy="9" r="2.300" /><circle cx="12" cy="7" r="2.800" fill="currentColor" fillOpacity="0.25" /><path d="M1.500 19c.500-3.300 2-5 4.500-5M22.500 19c-.500-3.300-2-5-4.500-5M6.500 20c.500-4.500 2.500-7 5.500-7s5 2.500 5.500 7" /></>,
  // a megaphone: a hundred thousand voices
  fans_100k: <><path d="M3.500 9.500v5h3l7 4.500V5l-7 4.500z" fill="currentColor" fillOpacity="0.2" /><path d="M16.500 9.500c1.300 1.400 1.300 3.600 0 5M19 7c2.800 2.800 2.800 7.200 0 10" /></>,
  // a heart: a million people love the club
  fans_1m: <><path d="M12 20.500S3.500 15.500 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6.500-8.500 11.500-8.500 11.500z" fill="currentColor" fillOpacity="0.2" />{star(12, 11.800, 2.6)}</>,
  // a ticket: the arena is sold out
  sellout: <><path d="M2.500 7.500h19v3a2 2 0 0 0 0 4v3h-19v-3a2 2 0 0 0 0-4z" fill="currentColor" fillOpacity="0.15" /><path d="M15 8v1.500M15 11.500v1.500M15 15v1.500" /><path d="M6 11h5M6 14h3" /></>,
  // a scarf held over the head: the whole town cheers
  city_cheers: <><path d="M2.500 8.500h19v5h-19z" fill="currentColor" fillOpacity="0.2" /><path d="M7 8.500v5M12 8.500v5M17 8.500v5" /><path d="M4 13.500v3M5.800 13.500v3M18.200 13.500v3M20 13.500v3" /><path d="M9 21v-3.500M15 21v-3.500" /></>,

  // ---- an athlete's life ----
  // a house with a door: the housewarming
  housewarming: <><path d="M2.500 11.500 12 4l9.500 7.500" /><path d="M5 10v10.500h14V10" /><path d="M10 20.500V14h4v6.500" /></>,
  // a sports car: a star's life
  star_life: <><path d="M1.500 16h21v-2.500l-3.500-1-3-4.500H8L5 12.500l-3.500 1z" fill="currentColor" fillOpacity="0.15" /><circle cx="6.500" cy="17" r="2.300" /><circle cx="17.500" cy="17" r="2.300" /><path d="M9 8.500 8.300 12h7.200" /></>,
  // a helicopter: the king lives above everyone
  king: <><path d="M2.500 5.500h15M10 5.500V9" /><path d="M5 13c0-2.200 2.300-4 5-4h2.500c3.500 0 6.500 2.200 6.500 5.500v1H9.500C7 15.500 5 14.500 5 13z" fill="currentColor" fillOpacity="0.2" /><path d="M2 9.500 5 12.500M8 19.500h11M11 15.500v4M16 15.500v4" /></>,
  // an armchair: the house is furnished
  settled: <><path d="M6.500 11V8a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v3" /><path d="M3.500 11.500a2 2 0 0 1 4 0V15h9v-3.500a2 2 0 0 1 4 0V18h-17z" fill="currentColor" fillOpacity="0.2" /><path d="M6 18v2.500M18 18v2.500" /></>,
  // a price tag with a snowflake: a thing from a seasonal collection
  first_limited: <><path d="M3 12.500V3.500h9l9.500 9.500-9 9z" fill="currentColor" fillOpacity="0.12" />{dot(7.500, 8, 1.3)}<path d="M13 10.500v6M10.400 12l5.200 3M15.600 12l-5.200 3" /></>,
  // the year in four quarters: sun, leaf, snow, flower
  all_seasons: <><circle cx="12" cy="12" r="9.500" /><path d="M12 2.500v19M2.500 12h19" />{dot(7.500, 7.500, 1.7)}<path d="M15 9.500c0-2 1.300-3.300 3.300-3.300 0 2-1.300 3.300-3.300 3.300z" fill="currentColor" /><path d="M7.500 14.300v4.400M5.600 15.400l3.800 2.200M9.400 15.400l-3.800 2.200" strokeWidth="1.200" /><path d="M16.500 14.500v4M14.500 16.500h4" strokeWidth="2.200" /></>,

  // ---- the season ----
  // the puck in the net: the first win
  first_win: <><path d="M3 18V6.500h18V18" /><path d="M3 10.500h18M3 14.500h18M7.500 6.500V16M12 6.500v8M16.500 6.500V16" strokeWidth="1" strokeOpacity="0.7" /><ellipse cx="12" cy="19" rx="4" ry="1.700" fill="currentColor" /></>,
  // a bolt: twenty-five wins
  win_run: <><path d="M13.500 2 4.500 13.500h6.500L9.500 22l10-12.500h-6.500z" fill="currentColor" fillOpacity="0.25" /></>,
  // the Cup itself: a bowl on a tall barrel of rings
  champion: <><path d="M7.500 3h9v3.500c0 2.500-2 4.500-4.500 4.500s-4.500-2-4.500-4.500z" fill="currentColor" fillOpacity="0.25" /><path d="M10 11v2h4v-2M9 13h6v3H9zM7.500 16h9v4.500h-9zM7.500 18.200h9" /><path d="M7.500 4.500H5c0 2.300 1 3.500 2.800 3.800M16.500 4.500H19c0 2.300-1 3.500-2.800 3.800" /></>,
  // three cups on a shelf: a dynasty
  dynasty: <><path d="M2 20.500h20" />{[3, 9.5, 16].map(x => <g key={x}><path d={`M${x} ${x === 9.5 ? 6 : 10}h5v${2.5}a2.500 2.500 0 0 1-5 0z`} fill="currentColor" fillOpacity="0.25" /><path d={`M${x + 2.5} ${x === 9.5 ? 11 : 15}v${x === 9.5 ? 6.5 : 2.5}M${x + 0.7} ${x === 9.5 ? 17.5 : 17.500}h3.600`} /></g>)}</>,
  // the first step up: adult hockey
  to_mhl: <><path d="M2.500 20.500h6v-5h6v-5h7" /><path d="M5 9.500 10 4.500M10 4.500H6.500M10 4.500V8" /></>,
  // a ship: over the ocean
  to_ahl: <><path d="M2.500 14.500h19l-2.500 5H5z" fill="currentColor" fillOpacity="0.2" /><path d="M12 14.500V3M12 4.500l6 7h-6M12 6.500 7.500 11.500H12" /><path d="M1.500 22c1.800-1 3.500-1 5.300 0s3.500 1 5.200 0 3.500-1 5.300 0 3.500 1 5.200 0" strokeWidth="1.200" /></>,
  // a rocket: the big league
  to_khl: <><path d="M12 2c4 3.500 5 8.500 4 13.500H8C7 10.500 8 5.500 12 2z" fill="currentColor" fillOpacity="0.2" /><circle cx="12" cy="9" r="1.800" /><path d="M8 13l-3 3.500 3.300.300M16 13l3 3.500-3.300.300M10.500 18.500 12 22l1.500-3.500" /></>,
  // a shooting star: the dream
  to_nhl: <>{star(15, 9, 6)}<path d="M2.500 21.500 9 15M2.500 16.500 6 13M7.500 21.500l2.500-2.500" /></>,
  // a calendar page with a tick: the first season is played to the end
  season_1: <><rect x="3" y="5" width="18" height="16" rx="2.500" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="M8 15.500l3 3 5.500-6" /></>,
  // a full circle of four seasons
  season_4: <><path d="M20.500 12a8.500 8.500 0 1 1-2.500-6" /><path d="M20.500 3v4.500H16" />{dot(9, 9.500, 1.4)}{dot(15, 9.500, 1.4)}{dot(9, 15, 1.4)}{dot(15, 15, 1.4)}</>,
  // crossed sticks over a puck: a season in the KHL
  season_khl: <><path d="M5 2.500l9 14.500h5.500" /><path d="M19 2.500 10 17H4.500" /><ellipse cx="12" cy="20.500" rx="3.500" ry="1.400" fill="currentColor" /></>,
  // a flag on the summit: a season in the NHL
  season_nhl: <><path d="M1.500 20.500 9 8.500l4 6 2.500-3.500 7 9.500z" fill="currentColor" fillOpacity="0.2" /><path d="M9 8.500V2.500l4.500 1.700L9 6" /><path d="M7 12l2 1.500 2-1.500" strokeWidth="1.200" /></>,

  // ---- the collection ----
  // three cards in a fan
  collector: <><rect x="3" y="7" width="8" height="12" rx="1.500" transform="rotate(-14 7 13)" /><rect x="13" y="7" width="8" height="12" rx="1.500" transform="rotate(14 17 13)" /><rect x="8" y="4.500" width="8" height="13" rx="1.500" fill="currentColor" fillOpacity="0.25" /></>,
  // a card under glass on a pedestal: a museum of hockey
  museum: <><path d="M5 14.500V8a7 7 0 0 1 14 0v6.500" /><rect x="9.500" y="6.500" width="5" height="7" rx="1" fill="currentColor" fillOpacity="0.3" /><path d="M3.500 14.500h17M6 14.500v3h12v-3M4 20.500h16M7 17.500v3M17 17.500v3" /></>,
  // one card with a cut stone on it: the rarest card
  legend: <><rect x="5.500" y="2.500" width="13" height="19" rx="2.500" /><path d="M12 7.500 15.500 11 12 16.500 8.500 11z" fill="currentColor" fillOpacity="0.3" /><path d="M8.500 11h7" /></>,
  // a line of five stars: a team of stars
  all_stars: <>{star(12, 6.500, 4)}{star(5, 14, 2.6)}{star(19, 14, 2.6)}{star(8.500, 19.500, 2)}{star(15.500, 19.500, 2)}</>,
  // a torn pack with a card coming out
  unpacker: <><path d="M5 10 7 8l2 2 2-2 2 2 2-2 2 2 2-2v12.500H5z" fill="currentColor" fillOpacity="0.15" /><rect x="9" y="2" width="6.500" height="7" rx="1" transform="rotate(10 12 5)" /><path d="M9 15.500h6M9 18h4" /></>,
  // a coach's whistle
  coach: <><circle cx="9" cy="14.500" r="5.500" fill="currentColor" fillOpacity="0.2" /><path d="M12.500 10H21v3.500h-4.500" /><path d="M9 7V4.500M5 5.500l1.200 2M13 5.500l-1.200 2" />{dot(9, 14.500, 1.5)}</>,
  // a perk's hexagon with three bars: level III
  perk_master: <><path d="M12 2.500 20.500 7.300v9.400L12 21.500 3.500 16.700V7.300z" fill="currentColor" fillOpacity="0.15" /><path d="M8.500 8.500v7M12 8.500v7M15.500 8.500v7" strokeWidth="2.200" /></>,

  // ---- the market ----
  // a card for a coin: the first deal
  first_deal: <><rect x="2.500" y="5" width="8" height="11" rx="1.500" fill="currentColor" fillOpacity="0.2" /><circle cx="17" cy="15.500" r="4.500" /><path d="M13 6.500h6.500M17.500 4l2.500 2.500-2.500 2.500" /><path d="M9 20H4M6 17.500 3.500 20 6 22.500" /></>,
  // a chart that climbs: the broker
  broker: <><path d="M3 3v18h18" /><path d="M7 17v-4M11.500 17v-7M16 17v-5" strokeWidth="2.400" /><path d="M6 9l5-4 4 3 5.500-5M20.500 3H17M20.500 3v3.500" /></>,
};
// an achievement this file does not know yet (added on the server later): a puck, so the tile is never empty
const FALLBACK = <><ellipse cx="12" cy="9" rx="8" ry="3.500" /><path d="M4 9v6c0 2 3.500 3.500 8 3.500s8-1.500 8-3.500V9" /></>;

export type MedalTier = 'bronze' | 'silver' | 'gold' | 'platinum';
export const MEDAL_TIER_LABEL: Record<MedalTier, string> = { bronze: 'Бронза', silver: 'Серебро', gold: 'Золото', platinum: 'Платина' };
// The metal by the size of the reward in coins (a crystal counts as 1 000): up to 299 bronze, up to 1 499 silver,
// up to 7 999 gold, from 8 000 platinum.
export const medalTier = (value: number): MedalTier => (value >= 8000 ? 'platinum' : value >= 1500 ? 'gold' : value >= 300 ? 'silver' : 'bronze');

const METAL: Record<MedalTier, [string, string, string]> = {   // light, body, shade
  bronze: ['#ffe3ba', '#d29356', '#713d27'],
  silver: ['#f6fbff', '#c1d2e5', '#586b8b'],
  gold: ['#fff8ce', '#efc45d', '#946022'],
  platinum: ['#f1ffff', '#9ee3f0', '#5077b4'],
};

type MedalFamily = 'club' | 'arena' | 'fans' | 'life' | 'season' | 'collection' | 'market';
const FAMILIES: Record<MedalFamily, readonly string[]> = {
  club: ['founder', 'full_squad', 'prestige_city', 'prestige_pro', 'prestige_grand', 'prestige_legend', 'prestige_immortal'],
  arena: ['own_arena', 'big_arena', 'palace', 'stadium_8', 'arena_legend', 'mega_arena', 'builder', 'empire', 'tycoon', 'oligarch', 'cozy_yard', 'metropolis', 'arena_soul'],
  fans: ['first_10k', 'fans_100k', 'fans_1m', 'sellout', 'city_cheers'],
  life: ['housewarming', 'star_life', 'king', 'settled', 'first_limited', 'all_seasons'],
  season: ['first_win', 'win_run', 'champion', 'dynasty', 'to_mhl', 'to_ahl', 'to_khl', 'to_nhl', 'season_1', 'season_4', 'season_khl', 'season_nhl'],
  collection: ['collector', 'museum', 'legend', 'all_stars', 'unpacker', 'coach', 'perk_master'],
  market: ['first_deal', 'broker'],
};
const FAMILY_BY_ID = Object.fromEntries(Object.entries(FAMILIES).flatMap(([family, ids]) => ids.map(id => [id, family]))) as Record<string, MedalFamily>;
// Enamel is different for each collection. The metal still identifies the reward tier.
const ENAMEL: Record<MedalFamily, [string, string, string]> = {
  club: ['#6fa8ff', '#234f94', '#102747'],
  arena: ['#6ce5dd', '#176c79', '#0c303e'],
  fans: ['#ff9ba7', '#974354', '#421f39'],
  life: ['#d2abff', '#694a92', '#302244'],
  season: ['#ffcc7a', '#98662b', '#432b22'],
  collection: ['#9aa8ff', '#4e5098', '#252b53'],
  market: ['#88e8b0', '#2e775c', '#163c36'],
};
// the body of the medal on a 64-unit field, centre (32, 37)
const burst = (n: number, r1: number, r2: number) => Array.from({ length: n * 2 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r2 : r1;
  return `${(32 + Math.cos(a) * r).toFixed(1)},${(37 + Math.sin(a) * r).toFixed(1)}`;
}).join(' ');
const BODY: Record<MedalTier, (p: Record<string, unknown>) => ReactNode> = {
  bronze: p => <circle cx="32" cy="37" r="23" {...p} />,
  silver: p => <polygon points="32,12.500 53.500,24.800 53.500,49.200 32,61.500 10.500,49.200 10.500,24.800" strokeLinejoin="round" {...p} />,
  gold: p => <polygon points={burst(12, 25.5, 21.5)} strokeLinejoin="round" {...p} />,
  platinum: p => <path d="M32 12 54 19v19c0 12-9 19.500-22 24.500C19 57.500 10 50 10 38V19z" strokeLinejoin="round" {...p} />,
};

// Engraved edges and shallow relief are SVG geometry, avoiding a filter/compositor for every card.
const EDGE_MARKS = Array.from({ length: 24 }, (_, i) => {
  const a = i * Math.PI / 12;
  return <path key={i} d={`M${32 + Math.cos(a) * 21.7} ${37 + Math.sin(a) * 21.7}l${-Math.cos(a) * 1.2} ${-Math.sin(a) * 1.2}`} />;
});
const INSET = 'translate(32 37) scale(0.79) translate(-32 -37)';

/** One medal. `state`: earned is in full metal, progress is dimmed with a ring that fills, locked is grey. */
export function AchMedal({ id, tier, state, share = 0, size = 64 }: {
  id: string; tier: MedalTier; state: 'earned' | 'progress' | 'locked'; share?: number; size?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const on = state === 'earned';
  const inProgress = state === 'progress';
  const family = FAMILY_BY_ID[id] ?? 'club';
  const [light, body, shade] = on ? METAL[tier] : inProgress ? ['#c4d6e8', '#6b86a7', '#304664'] : ['#8eabc5', '#425c78', '#24354d'];
  const [accent, enamel, deep] = state === 'locked' ? ['#7894b1', '#263e58', '#14263c'] : ENAMEL[family];
  const glyph = on ? light : inProgress ? '#e0ebf7' : '#92abc4';
  const shape = BODY[tier];
  const rim = `url(#metal-${uid})`;
  return (
    <svg className={`hm7-medal hm7-medal-detailed ${state} tier-${tier}`} data-family={family} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`metal-${uid}`} x1="0.12" y1="0" x2="0.88" y2="1">
          <stop offset="0" stopColor={light} /><stop offset="0.24" stopColor={body} /><stop offset="0.42" stopColor={light} />
          <stop offset="0.58" stopColor={body} /><stop offset="0.86" stopColor={shade} /><stop offset="1" stopColor={body} />
        </linearGradient>
        <radialGradient id={`enamel-${uid}`} cx="0.34" cy="0.2" r="0.86">
          <stop offset="0" stopColor={enamel} /><stop offset="0.62" stopColor={deep} /><stop offset="1" stopColor="#0c172a" />
        </radialGradient>
        <linearGradient id={`ribbon-${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor={deep} /><stop offset="0.28" stopColor={accent} /><stop offset="0.58" stopColor={enamel} /><stop offset="1" stopColor={deep} />
        </linearGradient>
        <linearGradient id={`glint-${uid}`}>
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.5" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`face-${uid}`}>{shape({})}</clipPath>
        <g id={`glyph-${uid}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{ACH_GLYPH[id] ?? FALLBACK}</g>
      </defs>
      <g className="hm7-medal-core">
        {/* Folded fabric, gold stitching and a real metal suspension loop. */}
        <path d="M18 2h12l5 16-9 5zM46 2H34l-5 16 9 5z" fill={`url(#ribbon-${uid})`} stroke={deep} strokeWidth="0.7" />
        <path d="m21 3 8 17M27 3l5 14M43 3l-8 17M37 3l-5 14" stroke={on ? light : body} strokeWidth="0.55" strokeOpacity="0.55" />
        <path d="M19 3h10M35 3h10" stroke={accent} strokeWidth="1" opacity="0.7" />
        <ellipse cx="32" cy="14" rx="4.5" ry="4" fill={deep} stroke={rim} strokeWidth="2" />
        <g transform="translate(0 1.3)">{shape({ fill: '#081322', stroke: '#081322', strokeWidth: 1.2 })}</g>
        {shape({ fill: rim, stroke: light, strokeWidth: 0.5 })}
        <g clipPath={`url(#face-${uid})`}>
          <g stroke={shade} strokeWidth="0.55" opacity="0.8">{EDGE_MARKS}</g>
          <g transform="translate(32 37) scale(0.91) translate(-32 -37)">{shape({ fill: 'none', stroke: light, strokeWidth: 0.55, opacity: 0.68 })}</g>
          <g transform={INSET}>{shape({ fill: `url(#enamel-${uid})`, stroke: shade, strokeWidth: 2.4 })}</g>
          <g transform={INSET}>{shape({ fill: 'none', stroke: light, strokeWidth: 0.65, opacity: 0.6 })}</g>
          {/* Enamel facets catch the same light as the outer metal bevel. */}
          <path d="M16 25 32 18 48 25 35 30 32 48 29 30z" fill={accent} opacity={on ? 0.14 : 0.07} />
          <path d="M17 43a16 16 0 0 0 30 0" fill="none" stroke={accent} strokeOpacity="0.25" strokeWidth="0.7" />
          <g stroke={light} strokeWidth="0.65" fill="none" opacity="0.34">
            <path d="M20 46c-3-3-4-7-3-11m-1 4 2 2m-1 3 3 1M44 46c3-3 4-7 3-11m1 4-2 2m1 3-3 1" />
          </g>
          {/* One defined drawing, reused for its cast shadow and raised face. */}
          <g transform="translate(18 23.8) scale(1.1667)" style={{ color: '#050c18' }} opacity="0.9"><use href={`#glyph-${uid}`} strokeWidth="1.9" /></g>
          <g className="hm7-medal-symbol" transform="translate(18 22.8) scale(1.1667)" style={{ color: glyph }}><use href={`#glyph-${uid}`} /></g>
          <path d="M28 55h8" stroke={body} strokeWidth="0.6" opacity="0.85" />
          <circle cx="26" cy="55" r="0.6" fill={light} /><circle cx="38" cy="55" r="0.6" fill={light} />
          {on && <rect className="hm7-medal-glint" x="-38" y="4" width="22" height="72" fill={`url(#glint-${uid})`} transform="rotate(-23 32 37)" />}
        </g>
        {tier === 'platinum' && <g fill={rim} stroke={light} strokeWidth="0.5"><path d="m25 14 2 2 5-5 5 5 2-2-1 6H26z" /><path d="M28 18h8" stroke={shade} strokeWidth="0.6" /></g>}
      </g>
      {inProgress && (
        <g className="hm7-medal-progress" fill="none" strokeWidth="1.8">
          <circle cx="32" cy="37" r="26.5" stroke="#8aa8ce" opacity="0.12" />
          <circle cx="32" cy="37" r="26.5" stroke={accent} strokeLinecap="round" pathLength={100}
            strokeDasharray={`${Math.max(0, Math.min(100, (Number.isFinite(share) ? share : 0) * 100))} 100`} transform="rotate(-90 32 37)" />
        </g>
      )}
    </svg>
  );
}
