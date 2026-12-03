import './achievement-mark.css';

// Distinct ASA insignias. The legacy keys keep their hand-drawn strokes; the catalogue achievements get a living
// glyph per family (flame, bolt, coin, trophy…) whose motion lives in achievement-mark.css and plays only once earned.
const MARKS: Record<string, string> = {
  streak_7: 'M19 4c4 7-6 8-2 14 2-1 3-3 3-5 8 6 7 16-4 16S3 18 10 12c-1 5 1 6 3 7-2-6 5-8 6-15Z',
  streak_30: 'm6 11 5 5 5-12 5 12 5-5-3 14H9ZM10 29h12M13 21h6',
  voice_locker: 'M12 7a4 4 0 0 1 8 0v10a4 4 0 0 1-8 0ZM8 15v2a8 8 0 0 0 16 0v-2M16 25v5M11 30h10M14 8h4M14 12h4',
  video_analyst: 'M4 7h24v18H4ZM13 12l8 4-8 4ZM8 4v3M16 4v3M24 4v3M8 25v3M16 25v3M24 25v3',
  trainer_helper: 'M5 9h9v12H5ZM18 11h9v12h-9ZM9 5v4M22 7v4M9 21v6h7M22 23v4h-6M13 17h6',
  iron_mode: 'M3 12h5v8H3ZM8 8h5v16H8ZM19 8h5v16h-5ZM24 12h5v8h-5ZM13 16h6',
  biohacker: 'M20 3 8 18h8l-4 11 13-16h-9ZM4 6h5M3 11h3M23 25h5M26 20h3',
  body_control: 'M4 26V6M4 26h25M9 21l5-7 6 3 8-11M24 6h4v4M10 29v-3M20 29v-3',
  kbzhu_maniac: 'M6 4v9M10 4v9M14 4v9M6 10h8M10 13v16M24 29V4c-7 4-6 15 0 15',
  elastico: 'M16 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM16 13v7M6 13l10 3 10-3M16 20 5 29M16 20l11 9',
  strongman: 'M4 25V14l5-6 4 3-3 6 6 2 4-7 6 1 3 12-8 4H9ZM20 12l2-5h5l-1 6',
  codeword_hunter: 'M14 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM18 16l11 11M24 22l-3 3M27 25l-3 3M12 10h3',
  week_top: 'M9 4h14v10a7 7 0 0 1-14 0ZM9 7H4v5l5 4M23 7h5v5l-5 4M16 21v5M10 29h12M13 26h6',
  battle_champ: 'M4 4l12 8-4 4ZM28 4l-12 8 4 4ZM12 16 25 29M20 16 7 29M19 27l8-8M5 19l8 8',
  workout_built_mode: 'M5 4h22v24H5ZM9 9h3v3H9ZM17 10h6M9 17l3 3 5-6M19 19h4M9 24h14',
  workout_architect: 'M4 28V12l12-8 12 8v16ZM9 28V16h14v12M16 4v24M4 12h24M9 22h14',
  workout_no_chaos: 'M5 7h22v22H5ZM10 3v8M22 3v8M5 14h22M10 19h3v3h-3ZM19 19l2 3 4-5',
  workout_gym_control: 'M6 7h20v18H6ZM3 11h3M26 11h3M3 21h3M26 21h3M12 12v8M20 12v8M12 16h8M11 29h10',
  first_match: 'M16 7C10 1 3 7 6 13c-5 4-1 12 5 11l5 5 5-5c6 1 10-7 5-11 3-6-4-12-10-6ZM16 7v22M9 10l4 4-3 4M23 10l-4 4 3 4',
  season_started: 'M10 4h17v22H10ZM6 8H3v22h17v-3M14 10l4-3 5 3-2 7h-5ZM14 22h9',
  in_protocol: 'M8 28h17M10 24h13l-3-7 3-4-2-8-5-2-1 5-7 7 3 4 6-4M15 8h5M11 24v4M23 24v4',
  keeping_season: 'M10 9h12c5 0 8 17 4 18l-6-6h-8l-6 6c-4-1-1-18 4-18ZM8 15h8M12 11v8M22 13v1M25 17v1',
  on_a_run: 'M5 29V4M5 5h21l-4 6 4 6H5M10 21l5 4 8-4M11 29h16',
  shutout_king: 'M16 3 28 8v11L16 29 4 19V8ZM9 15l5 5 10-10M11 5l5 3 5-3',
};

// The families of the catalogue: a glyph drawn in parts so each part can move.
type Family = 'xp' | 'streak' | 'coins' | 'buy' | 'checkin' | 'recovery' | 'strength' | 'habits' | 'food' | 'workout' | 'quiz' | 'chess' | 'minigame' | 'cards' | 'hm_win' | 'hm_cup' | 'hm_roster' | 'hm_base' | 'duel' | 'friend' | 'gift' | 'referral' | 'pet' | 'pet_lvl';
const FAMILY_PREFIX: [string, Family][] = [
  ['xp_', 'xp'], ['streak_', 'streak'], ['coins_', 'coins'], ['buy_', 'buy'], ['checkin_', 'checkin'], ['recovery_', 'recovery'], ['strength_', 'strength'],
  ['habits_', 'habits'], ['food_', 'food'], ['workout_', 'workout'], ['quiz_', 'quiz'], ['chess_', 'chess'], ['minigame_', 'minigame'], ['cards_', 'cards'],
  ['hm_win_', 'hm_win'], ['hm_cup', 'hm_cup'], ['hm_roster_', 'hm_roster'], ['hm_base_', 'hm_base'], ['duel_', 'duel'], ['friend_', 'friend'], ['gift_', 'gift'],
  ['referral_', 'referral'], ['pet_lvl_', 'pet_lvl'], ['pet_', 'pet'],
];
export function familyOf(name: string): Family | null {
  if (MARKS[name]) return null;
  for (const [prefix, fam] of FAMILY_PREFIX) if (name.startsWith(prefix)) return fam;
  return null;
}

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
function FamilyGlyph({ fam }: { fam: Family }) {
  switch (fam) {
    case 'xp': return <g {...S}><path className="am-bolt" d="M18 3 7 18h7l-3 11 12-16h-8l3-10Z" fill="currentColor" fillOpacity=".18" /><path className="am-spark" d="M4 8h3M26 6h3M27 24h3M3 24h3" /></g>;
    case 'streak': return <g {...S}><path className="am-flame" d="M16 3c3 6-5 8-2 13 2-1 3-3 3-5 6 5 6 14-3 15-9-1-10-10-4-15 0 4 1 5 3 6-2-5 2-9 3-14Z" fill="currentColor" fillOpacity=".2" /><path className="am-flame-in" d="M16 18c2 3 1 6-1 7-3-1-3-4-1-6" /></g>;
    case 'coins': return <g {...S}><ellipse className="am-coin" cx="16" cy="16" rx="10" ry="10" fill="currentColor" fillOpacity=".15" /><path className="am-coin" d="M16 10v12M13 13h5a2 2 0 0 1 0 4h-4a2 2 0 0 0 0 4h5" /><path className="am-spark" d="M5 5l1 2M27 5l-1 2M6 27l1-2M26 27l-1-2" /></g>;
    case 'buy': return <g {...S}><path d="M6 10h20l-2 17H8Z" fill="currentColor" fillOpacity=".15" /><path className="am-handle" d="M11 10V8a5 5 0 0 1 10 0v2" /><path className="am-spark" d="M13 18l2 2 4-5" /></g>;
    case 'checkin': return <g {...S}><circle cx="16" cy="16" r="11" fill="currentColor" fillOpacity=".12" /><path className="am-check" d="M9 16l5 5 9-10" strokeWidth="2.4" /></g>;
    case 'recovery': return <g {...S}><path className="am-wave" d="M3 16c3-6 6-6 9 0s6 6 9 0 6-6 9 0" /><path className="am-wave2" d="M3 23c3-6 6-6 9 0s6 6 9 0 6-6 9 0" opacity=".6" /><circle className="am-sun" cx="16" cy="7" r="3" fill="currentColor" fillOpacity=".3" /></g>;
    case 'strength': return <g {...S}><g className="am-bar"><path d="M4 12h4v8H4ZM8 9h4v14H8ZM20 9h4v14h-4ZM24 12h4v8h-4ZM12 16h8" fill="currentColor" fillOpacity=".15" /></g></g>;
    case 'habits': return <g {...S}><path d="M6 5h20v22H6Z" fill="currentColor" fillOpacity=".1" /><path className="am-tick am-t1" d="M10 11l2 2 4-4" /><path className="am-tick am-t2" d="M10 18l2 2 4-4" /><path className="am-tick am-t3" d="M10 25l2 2 4-4" /><path d="M19 11h4M19 18h4M19 25h4" /></g>;
    case 'food': return <g {...S}><path className="am-fork" d="M8 3v8a3 3 0 0 0 6 0V3M11 3v26M11 11v18" /><path className="am-spoon" d="M22 29V3c-5 4-5 13 0 13" /></g>;
    case 'workout': return <g {...S}><path className="am-run" d="M18 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM10 12l6 3-2 6 5 4 1 4M14 15l-4 6M16 21l-5 4M18 14l4 3 4-2" /><path className="am-speed" d="M3 10h5M2 15h4M3 20h4" opacity=".6" /></g>;
    case 'quiz': return <g {...S}><path className="am-brain" d="M14 5a5 5 0 0 0-5 5c-3 1-3 6 0 7-1 4 3 7 6 5V5ZM18 5a5 5 0 0 1 5 5c3 1 3 6 0 7 1 4-3 7-6 5V5Z" fill="currentColor" fillOpacity=".15" /><path className="am-spark" d="M16 24v5M12 29h8" /></g>;
    case 'chess': return <g {...S}><path className="am-knight" d="M10 28h12v-3c0-5-2-8-4-10l3-3-2-5-4 2-2-4-2 4c-4 2-6 7-6 11v8Z" fill="currentColor" fillOpacity=".15" /><path d="M8 28h16" /></g>;
    case 'minigame': return <g {...S}><path d="M5 12h22l2 12-6 2-4-4h-6l-4 4-6-2Z" fill="currentColor" fillOpacity=".15" /><path className="am-btn" d="M10 16v4M8 18h4" /><circle className="am-btn2" cx="22" cy="17" r="1.2" fill="currentColor" /><circle className="am-btn2" cx="24" cy="20" r="1.2" fill="currentColor" /></g>;
    case 'cards': return <g {...S}><rect className="am-card am-c1" x="6" y="7" width="12" height="17" rx="2" fill="currentColor" fillOpacity=".12" /><rect className="am-card am-c2" x="13" y="9" width="12" height="17" rx="2" fill="currentColor" fillOpacity=".2" /><path d="M19 15l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L16.5 17.3l2-.3Z" fill="currentColor" /></g>;
    case 'hm_win': return <g {...S}><path className="am-stick" d="M22 3 9 22c-2 3 1 6 4 4l2-2" /><ellipse className="am-puck" cx="23" cy="25" rx="5" ry="2.2" fill="currentColor" fillOpacity=".4" /><path className="am-net" d="M4 6v22M4 6h7v22" opacity=".5" /></g>;
    case 'hm_cup': return <g {...S}><path className="am-cup" d="M9 4h14v10a7 7 0 0 1-14 0ZM9 7H4v5l5 4M23 7h5v5l-5 4M16 21v5M10 29h12" fill="currentColor" fillOpacity=".15" /><path className="am-spark" d="M14 9l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3Z" fill="currentColor" stroke="none" /></g>;
    case 'hm_roster': return <g {...S}><circle className="am-p1" cx="10" cy="10" r="3.5" fill="currentColor" fillOpacity=".2" /><circle className="am-p2" cx="22" cy="10" r="3.5" fill="currentColor" fillOpacity=".2" /><path className="am-p1" d="M3 26c0-5 3-9 7-9s7 4 7 9" /><path className="am-p2" d="M15 26c0-5 3-9 7-9s7 4 7 9" /></g>;
    case 'hm_base': return <g {...S}><path className="am-roof" d="M4 14 16 4l12 10" /><path d="M7 13v15h18V13" fill="currentColor" fillOpacity=".12" /><rect className="am-door" x="13" y="19" width="6" height="9" fill="currentColor" fillOpacity=".35" /><path className="am-smoke" d="M22 9V5h3v4" /></g>;
    case 'duel': return <g {...S}><path className="am-sw1" d="M5 5l14 14M19 19l3 3M4 28l6-6" /><path className="am-sw2" d="M27 5 13 19M13 19l-3 3M28 28l-6-6" /></g>;
    case 'friend': return <g {...S}><path className="am-shake" d="M3 14l6-6 6 2 5-2 7 6-6 6-3-3-4 4-4-4-3 3Z" fill="currentColor" fillOpacity=".15" /><path d="M11 18l3 3M14 15l3 3M17 12l3 3" /></g>;
    case 'gift': return <g {...S}><path d="M5 13h22v4H5ZM7 17h18v11H7Z" fill="currentColor" fillOpacity=".12" /><path d="M16 13v15" /><path className="am-bow" d="M16 13c-6 0-8-6-4-7s4 7 4 7Zm0 0c6 0 8-6 4-7s-4 7-4 7Z" /></g>;
    case 'referral': return <g {...S}><circle className="am-p1" cx="10" cy="12" r="4" fill="currentColor" fillOpacity=".2" /><path className="am-p1" d="M3 28c0-6 3-10 7-10s7 4 7 10" /><path className="am-plus" d="M23 8v8M19 12h8" strokeWidth="2.4" /></g>;
    case 'pet': return <g {...S}><circle className="am-paw" cx="16" cy="20" r="6" fill="currentColor" fillOpacity=".25" /><circle className="am-toe" cx="7" cy="14" r="2.5" fill="currentColor" fillOpacity=".4" /><circle className="am-toe" cx="12" cy="8" r="2.5" fill="currentColor" fillOpacity=".4" /><circle className="am-toe" cx="20" cy="8" r="2.5" fill="currentColor" fillOpacity=".4" /><circle className="am-toe" cx="25" cy="14" r="2.5" fill="currentColor" fillOpacity=".4" /></g>;
    case 'pet_lvl': return <g {...S}><path className="am-heart" d="M16 27C8 21 3 16 5 10c2-5 8-5 11-1 3-4 9-4 11 1 2 6-3 11-11 17Z" fill="currentColor" fillOpacity=".25" /><path className="am-spark" d="M26 4l1 2M5 4l-1 2" /></g>;
  }
}

export default function AchievementMark({ name, size }: { name: string; size: number }) {
  const fam = familyOf(name);
  return <svg className="asa-achievement-mark" data-fam={fam ?? undefined} width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {fam ? <FamilyGlyph fam={fam} /> : <path d={MARKS[name] || 'm16 3 4 9 10 1-8 7 3 10-9-5-9 5 3-10-8-7 10-1Z'} />}
  </svg>;
}
