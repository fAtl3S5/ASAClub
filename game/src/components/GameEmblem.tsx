import { useId, type CSSProperties } from 'react';
import Icon, { type IconName } from './Icon';
import AchievementMark from './AchievementMark';

/**
 * Фирменные игровые эмблемы ASA: гранёный «ледяной» шеврон для рангов и
 * щит-гекс для достижений. Только векторная графика: цвет задаётся уровнем,
 * текст и цифры остаются в настоящем интерфейсе.
 */
export type EmblemTier = 0 | 1 | 2 | 3 | 4;

const TIER_COLORS: Record<EmblemTier, [string, string, string]> = {
  0: ['#cfe3f2', '#6f8ea8', '#22384d'], // лёд
  1: ['#8ff3ff', '#22b8ff', '#0b3d63'], // кибер-циан
  2: ['#8fd0ff', '#2f6bff', '#121f6b'], // королевский синий
  3: ['#d9b8ff', '#8a5cff', '#2a1663'], // элита
  4: ['#fff3a6', '#ffbf1f', '#5a3500'], // легенда
};

export const TIER_LABELS = ['Лёд', 'Импульс', 'Основа', 'Элита', 'Легенда'] as const;

export function tierFromPosition(position: number, total: number): EmblemTier {
  if (total <= 1 || position < 0) return 0;
  return Math.max(0, Math.min(4, Math.floor(position / total * 5))) as EmblemTier;
}

export function RankEmblem({ tier, level, size = 64, className, style }: {
  tier: EmblemTier; level?: number | null; size?: number; className?: string; style?: CSSProperties;
}) {
  const id = useId().replace(/:/g, '');
  const [light, mid, deep] = TIER_COLORS[tier];
  return <svg className={'rank-emblem' + (className ? ' ' + className : '')} width={size} height={size * 1.12}
    viewBox="0 0 100 112" aria-hidden="true" style={style}>
    <defs>
      <linearGradient id={id + 'r'} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={light} /><stop offset=".55" stopColor={mid} /><stop offset="1" stopColor={deep} />
      </linearGradient>
      <linearGradient id={id + 'f'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={deep} /><stop offset="1" stopColor="#040b16" />
      </linearGradient>
    </defs>
    <path d="M50 3 93 26v44c0 13-20 30-43 39C27 100 7 83 7 70V26Z" fill={'url(#' + id + 'r)'} />
    <path d="M50 12 85 31v37c0 9-15 23-35 31-20-8-35-22-35-31V31Z" fill={'url(#' + id + 'f)'} />
    <path d="M50 12 85 31v8L50 20 15 39v-8Z" fill={light} opacity=".28" />
    {tier >= 3 && <path d="m29 8 7 11 14-12 14 12 7-11 4 17H25Z" fill={light} stroke={deep} strokeWidth="2" strokeLinejoin="round" />}
    {[0, 1, 2].map(index => <path key={index} d={`M30 ${74 + index * 8}l20 9 20-9`} fill="none"
      stroke={index < Math.min(3, tier + 1) ? light : '#ffffff26'} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />)}
    {level != null && <text x="50" y="62" textAnchor="middle" fill="#ffffff" fontSize="30" fontFamily="inherit" fontWeight="800">{level}</text>}
  </svg>;
}

const BADGE_TONES = [
  ['#50dfff', '#0a3350'], ['#ffd523', '#4b3a00'], ['#4ee6a5', '#063d2c'], ['#ff6a5f', '#4a1210'], ['#b694ff', '#2a1663'],
] as const;

const ACHIEVEMENT_SHAPES = [
  'M50 4 92 28v54L50 106 8 82V28Z',
  'M50 3 87 18l8 39-18 40-27 10-27-10L5 57l8-39Z',
  'M50 3 91 22l-4 59-37 26L13 81 9 22Z',
  'M50 3 82 14l15 32-7 42-40 19L10 88 3 46l15-32Z',
] as const;

function achievementSeed(key: string) {
  return [...key].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 7);
}

export function AchievementEmblem({ icon, tone = 0, size = 72, locked = false, achievementKey = '', level = 1 }: {
  icon: IconName; tone?: number; size?: number; locked?: boolean; achievementKey?: string; level?: number;
}) {
  const id = useId().replace(/:/g, '');
  const seed = achievementSeed(achievementKey || String(tone));
  const paletteIndex = Math.max(0, Math.min(BADGE_TONES.length - 1, level + seed % 2));
  const [color, deep] = locked ? ['#60788d', '#101b26'] : BADGE_TONES[paletteIndex];
  const shape = ACHIEVEMENT_SHAPES[seed % ACHIEVEMENT_SHAPES.length];
  const ticks = 3 + seed % 5;
  return <span className={'achievement-emblem' + (locked ? ' is-locked' : '')} data-level={level}
    style={{ width: size, height: size * 1.1, '--badge': color, '--badge-tilt': `${seed % 16 - 8}deg` } as CSSProperties}>
    <svg viewBox="0 0 100 110" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={color} /><stop offset=".32" stopColor={deep} /><stop offset="1" stopColor="#040a12" /></linearGradient>
      </defs>
      <path d={shape} fill={'url(#' + id + ')'} stroke={color} strokeWidth={level >= 3 ? 4.5 : 3.5} strokeLinejoin="round" />
      <path d="M50 15 80 31v43L50 94 20 74V31Z" fill="#02081288" stroke={color} strokeOpacity=".42" strokeWidth="1.5" />
      <path d="M50 5 88 25 50 15 12 25Z" fill={color} opacity=".42" />
      {Array.from({ length: ticks }, (_, index) => {
        const angle = (index / ticks) * Math.PI * 2 + (seed % 10) / 10;
        const x = 50 + Math.cos(angle) * 36, y = 55 + Math.sin(angle) * 43;
        return <circle key={index} cx={x} cy={y} r={level >= 3 ? 2.2 : 1.6} fill={color} opacity={locked ? .35 : .9} />;
      })}
      {level >= 2 && <path d="M29 84 50 96 71 84" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity=".72" />}
      {level >= 3 && <path d="m31 13 7 8 12-12 12 12 7-8 3 14H28Z" fill={color} stroke={deep} strokeWidth="1.5" strokeLinejoin="round" />}
    </svg>
    {achievementKey ? <AchievementMark name={achievementKey} size={Math.round(size * .48)} /> : <Icon name={icon} size={Math.round(size * .38)} />}
  </span>;
}
