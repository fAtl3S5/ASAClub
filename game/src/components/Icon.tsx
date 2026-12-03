import React, { useId } from 'react';
import Icon3D, { type Icon3DName, type Icon3DProps } from './Icon3D';

export type LegacyIconName =
  | 'user' | 'trophy' | 'play' | 'cart' | 'shop' | 'shield' | 'home'
  | 'coin' | 'xp' | 'fire' | 'medal' | 'crown' | 'star' | 'gift' | 'chest'
  | 'check' | 'lock' | 'arrow' | 'chevron' | 'plus' | 'search' | 'edit' | 'camera' | 'bell' | 'close'
  | 'dumbbell' | 'hockey' | 'rehab' | 'nutrition' | 'brain' | 'mic' | 'video' | 'chat'
  | 'book' | 'film' | 'heart' | 'stretch' | 'strength' | 'calendar' | 'question' | 'drop'
  | 'wallet' | 'swords' | 'clock' | 'target' | 'freeze' | 'people' | 'chart' | 'sparkles' | 'dot'
  // v2.2 — расширенный набор кастомных иконок Академии
  | 'medalGold' | 'medalSilver' | 'medalBronze' | 'builder' | 'whistle' | 'ticket'
  | 'jersey' | 'dna' | 'quiz' | 'gamepad' | 'flag' | 'key' | 'bolt' | 'clipboard'
  | 'glove' | 'award' | 'checkin' | 'gear' | 'rocket' | 'handshake'
  | 'functions' | 'routine' | 'notes' | 'mobility';

export type IconName = LegacyIconName | Icon3DName;

export const ICON_NAME_MAP = {
  user: 'user',
  trophy: 'trophy',
  play: 'play',
  cart: 'shop',
  shop: 'shop',
  shield: 'club',
  home: 'home',
  coin: 'coin',
  xp: 'xp',
  fire: 'fire',
  medal: 'medal',
  crown: 'crown',
  star: 'star',
  gift: 'gift',
  chest: 'chest',
  check: 'check',
  lock: 'lock',
  arrow: 'arrow',
  chevron: 'chevron',
  plus: 'plus',
  search: 'search',
  edit: 'edit',
  camera: 'camera',
  bell: 'bell',
  close: 'close',
  dumbbell: 'strength',
  hockey: 'battle',
  rehab: 'rehab',
  nutrition: 'nutrition',
  brain: 'psych',
  mic: 'mic',
  video: 'video',
  chat: 'coach',
  book: 'books',
  film: 'films',
  heart: 'heart',
  stretch: 'mobility',
  strength: 'strength',
  calendar: 'program',
  question: 'quiz',
  drop: 'drop',
  wallet: 'wallet',
  swords: 'swords',
  clock: 'clock',
  target: 'target',
  freeze: 'snow',
  people: 'people',
  chart: 'chart',
  sparkles: 'spark',
  dot: 'dot',
  medalGold: 'medal',
  medalSilver: 'medal2',
  medalBronze: 'medal3',
  builder: 'constructor',
  whistle: 'whistle',
  ticket: 'ticket',
  jersey: 'jersey',
  dna: 'dna',
  quiz: 'quiz',
  gamepad: 'play',
  flag: 'flag',
  key: 'key',
  bolt: 'bolt',
  clipboard: 'routine',
  glove: 'glove',
  award: 'pass',
  checkin: 'program',
  gear: 'gear',
  rocket: 'rocket',
  handshake: 'handshake',
  functions: 'constructor',
  routine: 'routine',
  notes: 'books',
  mobility: 'mobility',
} as const satisfies Record<LegacyIconName, Icon3DName>;

export type IconProps = Omit<Icon3DProps, 'name'> & {
  name: IconName | string;
  /** Kept for existing callers; colored artwork uses its palette. */
  color?: string;
};

export default function Icon({ name, color, ...props }: IconProps) {
  void color;
  const mapped = Object.prototype.hasOwnProperty.call(ICON_NAME_MAP, name)
    ? ICON_NAME_MAP[name as LegacyIconName]
    : name;
  return <Icon3D name={mapped} {...props} />;
}

const C = {
  gold:   ['#FFE48A', '#FF9D00'],
  cyan:   ['#7FE9FF', '#00A6DA'],
  blue:   ['#6AA0FF', '#1B4FC4'],
  green:  ['#74F2AD', '#00C46A'],
  red:    ['#FF9DAC', '#FF2D55'],
  purple: ['#D49BFF', '#8B2FE8'],
  steel:  ['#C7D2E6', '#6B7A99'],
  orange: ['#FFD16B', '#FF5A1F'],
  silver: ['#F2F6FF', '#9AA8BE'],
  bronze: ['#F2C18A', '#B36A28'],
  teal:   ['#7FFFE3', '#00B58F'],
  pink:   ['#FFB3E6', '#E1379B'],
};

// ════════════════════════════════════════════════════════════════════════════
//  Кастомные эмблемы рангов Академии (SVG-крест + уникальный глиф на каждый ранг)
// ════════════════════════════════════════════════════════════════════════════

const RANK_ORDER = [
  'Футболист', '«Я дома помоюсь»', '«Мы вам перезвоним»', 'На просмотровом', 'Водонос',
  'Обманул хоккей', 'Игрок основы', 'Кучем целованный', 'Лидер раздевалки', 'Надежда ПО',
  'Тройной Золотой Клуб', 'Зал Славы АСА', 'Легенда ASA', 'Атлант',
];

const RANK_TIERS: string[][] = [
  C.bronze, C.bronze, C.steel, C.steel, C.cyan, C.cyan, C.teal,
  C.green, C.blue, C.blue, C.purple, C.gold, C.gold, C.purple,
];

const AX = '#13314e'; // тёмный акцент на белом глифе

function rankIndex(raw: string | null): number {
  if (!raw) return 0;
  const clean = raw.replace(/<[^>]+>/g, '').trim();
  const i = RANK_ORDER.findIndex(n => clean.includes(n) || (clean.length > 2 && n.includes(clean)));
  return i < 0 ? 0 : i;
}

function RankGlyph({ idx }: { idx: number }) {
  switch (idx) {
    case 0: return (<g><circle cx="12" cy="10.4" r="3.3" fill="#fff" /><path d="M12 8.6l1.4 1-.55 1.65h-1.7L10.6 9.6 12 8.6Z" fill={AX} /><circle cx="10" cy="12.3" r="0.5" fill={AX} /><circle cx="14" cy="12.3" r="0.5" fill={AX} /></g>);
    case 1: return (<path d="M12 6.7c1.9 2.3 3 3.7 3 5.1a3 3 0 0 1-6 0c0-1.4 1.1-2.8 3-5.1Z" fill="#fff" />);
    case 2: return (<g><rect x="9.6" y="6.4" width="4.8" height="8" rx="1.2" fill="#fff" /><circle cx="12" cy="12.7" r="0.7" fill={AX} /><rect x="10.8" y="7.4" width="2.4" height="0.7" rx="0.35" fill={AX} /></g>);
    case 3: return (<g><path d="M6.6 10.5C8.1 8.5 10 7.6 12 7.6s3.9.9 5.4 2.9C15.9 12.4 14 13.4 12 13.4s-3.9-1-5.4-2.9Z" fill="#fff" /><circle cx="12" cy="10.5" r="1.5" fill={AX} /></g>);
    case 4: return (<g><rect x="10.2" y="7.7" width="3.6" height="7" rx="1.3" fill="#fff" /><rect x="10.8" y="6.3" width="2.4" height="1.6" rx="0.5" fill="#fff" /><rect x="10.2" y="10" width="3.6" height="1.2" fill={AX} fillOpacity="0.4" /></g>);
    case 5: return (<g><path d="M8.4 13.8 13 7.7l1.4 1L9.9 14.7H8.4v-.9Z" fill="#fff" /><rect x="13.4" y="13.4" width="2.6" height="1.4" rx="0.7" fill="#fff" /></g>);
    case 6: return (<path d="M9.6 7.2 12 8.2l2.4-1 2.1 1.3-1 2-1-.5v4.7H9.5V9.8l-1 .5-1-2 2.1-1.1Z" fill="#fff" />);
    case 7: return (<path d="M12 6.8l1.1 2.25 2.5.34-1.8 1.74.43 2.47L12 12.5l-2.23 1.16.43-2.47-1.8-1.74 2.5-.34L12 6.8Z" fill="#fff" />);
    case 8: return (<g><rect x="7.8" y="8.4" width="8.4" height="4.3" rx="1.3" fill="#fff" /><path d="M13.4 9.8a1.9 1.9 0 1 0 0 1.9" fill="none" stroke={AX} strokeWidth="1.2" strokeLinecap="round" /></g>);
    case 9: return (<g fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 13.2l2.6-2.6 2 2 3.4-4.2" /><path d="M14 8h2v2" /></g>);
    case 10: return (<g fill="#fff"><path d="M12 6.6l.7 1.45 1.6.22-1.15 1.1.27 1.58L12 10.2l-1.42.74.27-1.58-1.15-1.1 1.6-.22L12 6.6Z" /><path d="M8.2 11.2l.5 1 1.1.16-.8.76.19 1.1-.99-.52-.99.52.19-1.1-.8-.76 1.1-.16.5-1Z" /><path d="M15.8 11.2l.5 1 1.1.16-.8.76.19 1.1-.99-.52-.99.52.19-1.1-.8-.76 1.1-.16.5-1Z" /></g>);
    case 11: return (<g fill="#fff"><path d="M9 7h6v1.8a3 3 0 0 1-6 0V7Z" /><path d="M8.4 7.2H7v.8a1.6 1.6 0 0 0 1.7.8V7.2Zm7.2 0H17v.8a1.6 1.6 0 0 1-1.7.8V7.2Z" /><rect x="11.2" y="11.3" width="1.6" height="1.7" /><rect x="9.4" y="12.8" width="5.2" height="1.5" rx="0.5" /></g>);
    case 12: return (<g><path d="M12 6.6l.8 1.6 1.75.25-1.27 1.2.3 1.74L12 10.8l-1.58.84.3-1.74-1.27-1.2 1.75-.25L12 6.6Z" fill="#fff" /><path d="M8.7 13.4c-1.5-.3-2.3-1.5-2.3-3M15.3 13.4c1.5-.3 2.3-1.5 2.3-3" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" /></g>);
    default: return (<g fill="none" stroke="#fff" strokeWidth="1.5"><circle cx="12" cy="10.4" r="3.4" /><path d="M8.6 10.4h6.8M12 7v6.8" strokeWidth="1.1" /><path d="M9.5 8.4c1.5.9 3.5.9 5 0M9.5 12.4c1.5-.9 3.5-.9 5 0" strokeWidth="1.1" /></g>);
  }
}

/** Кастомная эмблема ранга — крест Академии с уникальным глифом. */
export function RankBadge({ raw, size = 22, style }: { raw: string | null; size?: number; style?: React.CSSProperties }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const idx = rankIndex(raw);
  const c = RANK_TIERS[idx] ?? C.bronze;
  const gid = `rk-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))', ...style }} aria-hidden="true">
      <defs><linearGradient id={gid} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={c[0]} /><stop offset="1" stopColor={c[1]} /></linearGradient></defs>
      <path d="M12 2.2 20 5.2v6.2c0 5-3.4 8.8-8 10.6C7.4 20.2 4 16.4 4 11.4V5.2L12 2.2Z" fill={`url(#${gid})`} />
      <path d="M12 4 6 6.4v5c0 4 2.7 7.1 6 8.6 3.3-1.5 6-4.6 6-8.6v-5L12 4Z" fill="#fff" fillOpacity="0.12" />
      <RankGlyph idx={idx} />
    </svg>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  Кастомные эмблемы клубов (вместо стандартных эмодзи)
// ════════════════════════════════════════════════════════════════════════════

type EmblemDef = { c: string[]; glyph: React.ReactNode };

const EMBLEMS: Record<string, EmblemDef> = {
  '🏒': { c: C.teal, glyph: (<g><path d="M8.4 14.2 13 8.1l1.4 1L9.9 15.1H8.4v-.9Z" fill="#fff" /><rect x="13.4" y="13.8" width="2.8" height="1.5" rx="0.7" fill="#fff" /></g>) },
  '🦅': { c: C.blue, glyph: (<path d="M12 7.6l3.2 1.6-1.3 1 1.8.7-2.3 1.1.45 1.4L12 13.2l-1.85 1.2.45-1.4-2.3-1.1 1.8-.7-1.3-1L12 7.6Z" fill="#fff" />) },
  '🐺': { c: C.steel, glyph: (<g><path d="M8.4 7.6 10 9.2h4l1.6-1.6.35 3.6L12 14.2 8.05 11.2 8.4 7.6Z" fill="#fff" /><circle cx="10.5" cy="10.7" r="0.55" fill={AX} /><circle cx="13.5" cy="10.7" r="0.55" fill={AX} /></g>) },
  '🦁': { c: C.gold, glyph: (<g><circle cx="12" cy="10.6" r="2.4" fill="#fff" /><g stroke="#fff" strokeWidth="1.4" strokeLinecap="round"><path d="M12 6.4v1.4M12 13.4v1.4M8.2 10.6h1.4M14.4 10.6h1.4M9.3 7.9l1 1M14.7 7.9l-1 1M9.3 13.3l1-1M14.7 13.3l-1-1" /></g></g>) },
  '⚡': { c: C.gold, glyph: (<path d="M12.7 6.6 8.4 12.7h2.4l-.8 4.7 4.6-6.5h-2.5l.6-4.3Z" fill="#fff" />) },
  '🔥': { c: C.orange, glyph: (<path d="M12 6.5c2 1.9 3.2 3.5 3.2 5.3a3.2 3.2 0 0 1-6.4 0c0-1.1.4-2 1.3-2.9.5.6.5 1.4.3 2.2 1-.4 1.7-1.3 1.5-2.7 0-.7-.3-1.4-.2-1.9Z" fill="#fff" />) },
  '❄️': { c: C.cyan, glyph: (<g stroke="#fff" strokeWidth="1.4" strokeLinecap="round"><path d="M12 6.6v7.6M8.7 8.5l6.6 3.8M15.3 8.5l-6.6 3.8" /></g>) },
  '💀': { c: C.steel, glyph: (<g><path d="M12 7a4 4 0 0 0-4 4c0 1.4.7 2.3 1.5 2.8V15h5v-1.2c.8-.5 1.5-1.4 1.5-2.8a4 4 0 0 0-4-4Z" fill="#fff" /><circle cx="10.4" cy="11" r="0.9" fill={AX} /><circle cx="13.6" cy="11" r="0.9" fill={AX} /></g>) },
  '🛡': { c: C.blue, glyph: (<g><path d="M12 7l3 1.1v2c0 2-1.3 3.4-3 4.1-1.7-.7-3-2.1-3-4.1v-2L12 7Z" fill="#fff" /><path d="M12 9v3.2M10.5 10.6h3" stroke={AX} strokeWidth="1" /></g>) },
  '👑': { c: C.gold, glyph: (<path d="M8 13.4l-.7-4.2 2.5 1.8L12 7.4l2.2 3.6 2.5-1.8-.7 4.2H8Z" fill="#fff" />) },
  '⭐': { c: C.gold, glyph: (<path d="M12 6.6l1.5 3.05 3.4.5-2.45 2.4.58 3.35L12 14.7l-3.03 1.6.58-3.35L7.1 10.55l3.4-.5L12 6.6Z" fill="#fff" />) },
  '🐉': { c: C.green, glyph: (<g><path d="M7.5 8.2c2 .3 3.2 1.2 4.5 1.2s2.5-.9 4.5-1.2c-.6 2-1.8 2.8-2.6 3l1.1 3.4-3-1.6-3 1.6 1.1-3.4c-.8-.2-2-1-2.6-3Z" fill="#fff" /><circle cx="9.4" cy="9.4" r="0.5" fill={AX} /><circle cx="14.6" cy="9.4" r="0.5" fill={AX} /></g>) },
  '🦈': { c: C.cyan, glyph: (<path d="M6.5 9c2.5-.4 4-.2 5.5 1.2C13.5 8.8 15 8.6 17.5 9c-1 1.6-2.2 2.2-2.2 2.2l.7 3.4-4-2-4 2 .7-3.4S7.5 10.6 6.5 9Z" fill="#fff" />) },
  '🐻': { c: C.bronze, glyph: (<g><circle cx="9" cy="8.4" r="1.5" fill="#fff" /><circle cx="15" cy="8.4" r="1.5" fill="#fff" /><circle cx="12" cy="11.4" r="3.1" fill="#fff" /><circle cx="10.8" cy="10.9" r="0.5" fill={AX} /><circle cx="13.2" cy="10.9" r="0.5" fill={AX} /><circle cx="12" cy="12.2" r="0.7" fill={AX} /></g>) },
  '🏆': { c: C.gold, glyph: (<g fill="#fff"><path d="M8 7h8v2.5a4 4 0 0 1-8 0V7Z" /><rect x="11.2" y="13" width="1.6" height="2" /><rect x="9.4" y="14.6" width="5.2" height="1.6" rx="0.6" /></g>) },
  '💎': { c: C.teal, glyph: (<path d="M9 7.5h6l2 2.5-5 6.5-5-6.5 2-2.5Z" fill="#fff" />) },
};

/** Кастомная эмблема клуба. value — сохранённое эмодзи-«ключ» либо null. */
export function ClubEmblem({ value, size = 26, style }: { value?: string | null; size?: number; style?: React.CSSProperties }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const def = (value && EMBLEMS[value]) || { c: C.blue, glyph: (<path d="M12 7.2l1.2 2.45 2.7.36-1.95 1.9.46 2.69L12 15.8l-2.41 1.26.46-2.69-1.95-1.9 2.7-.36L12 7.2Z" fill="#fff" />) };
  const gid = `em-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))', ...style }} aria-hidden="true">
      <defs><linearGradient id={gid} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={def.c[0]} /><stop offset="1" stopColor={def.c[1]} /></linearGradient></defs>
      <path d="M12 2.4 20 5.4v5.8c0 4.9-3.4 8.6-8 10.4-4.6-1.8-8-5.5-8-10.4V5.4L12 2.4Z" fill={`url(#${gid})`} />
      <path d="M12 4 6 6.5v4.7c0 3.9 2.7 6.9 6 8.4 3.3-1.5 6-4.5 6-8.4V6.5L12 4Z" fill="#fff" fillOpacity="0.1" />
      {def.glyph}
    </svg>
  );
}

/** Все доступные ключи эмблем (для палитры выбора в клубном магазине). */
export const EMBLEM_KEYS = Object.keys(EMBLEMS);

// ════════════════════════════════════════════════════════════════════════════
//  Кастомные иконки достижений
// ════════════════════════════════════════════════════════════════════════════

const ACH_ICON: Record<string, IconName> = {
  streak_7: 'fire', streak_30: 'trophy', voice_locker: 'mic', video_analyst: 'video',
  trainer_helper: 'people', iron_mode: 'strength', biohacker: 'bolt', body_control: 'chart',
  kbzhu_maniac: 'nutrition', elastico: 'stretch', strongman: 'strength', codeword_hunter: 'key',
  week_top: 'medalGold', battle_champ: 'swords', workout_built_mode: 'dumbbell',
  workout_architect: 'builder', workout_no_chaos: 'calendar', workout_gym_control: 'builder',
  first_match: 'hockey', season_started: 'clipboard', in_protocol: 'check', keeping_season: 'checkin',
  on_a_run: 'fire', shutout_king: 'glove', multi_athlete: 'medalGold',
};

/** Кастомная иконка достижения. Маппит ключ → иконку Академии, иначе fallback. */
export function AchievementIcon({ keyName, size = 30 }: { keyName?: string; emoji?: string; size?: number }) {
  return <Icon name={achievementGlyph(keyName)} size={size} />;
}

export const achievementGlyph = (keyName?: string): IconName =>
  keyName && Object.prototype.hasOwnProperty.call(ACH_ICON, keyName) ? ACH_ICON[keyName] : 'award';
