import { useId } from 'react';

/** One drawn emblem per companion: a small glossy badge used next to the name instead of a stock emoji. */
const BADGE: Record<string, { a: string; b: string; title: string }> = {
  hockey_robot: { a: '#4f8dff', b: '#123998', title: 'Молния' }, polar_bear: { a: '#9fe0ff', b: '#2a78b8', title: 'Снежинка' },
  goalie_penguin: { a: '#dfe8ff', b: '#4a62a8', title: 'Щит' }, white_wolf: { a: '#4fe3ff', b: '#0f6fa8', title: 'Лапа' },
  horse: { a: '#8fb4ff', b: '#2a4db0', title: 'Подкова' }, snowman: { a: '#b8e8ff', b: '#3a7fb8', title: 'Снежок' },
  bison: { a: '#c8905a', b: '#6a3a14', title: 'Рога' }, mammoth: { a: '#e8c488', b: '#8a5a24', title: 'Бивень' },
  snow_leopard: { a: '#a78bff', b: '#4a2fb5', title: 'Пятна' }, ember: { a: '#ff9a5c', b: '#c2491b', title: 'Пламя' },
  dragon: { a: '#5ee3c2', b: '#0f7a78', title: 'Крыло' }, atlant: { a: '#f5c451', b: '#a8660a', title: 'Корона' },
};
export const emblemTitle = (key?: string | null) => BADGE[key || '']?.title || BADGE.hockey_robot.title;

export default function CompanionEmblem({ petKey, size = 22, className }: { petKey?: string | null; size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  const key = petKey && BADGE[petKey] ? petKey : 'hockey_robot';
  const { a, b } = BADGE[key];
  const glyph = (() => {
    switch (key) {
      case 'polar_bear': return <g stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none"><path d="M16 6v20M7.3 11l17.4 10M7.3 21l17.4-10" /><path d="M13 7.5l3 2.5 3-2.5M13 24.5l3-2.5 3 2.5" strokeWidth="1.4" /></g>;
      case 'white_wolf': return <g fill="#fff"><ellipse cx="16" cy="20.5" rx="5.2" ry="4.4" /><ellipse cx="9" cy="14" rx="2.2" ry="2.9" /><ellipse cx="14" cy="9.6" rx="2.2" ry="3" /><ellipse cx="19.4" cy="9.6" rx="2.2" ry="3" /><ellipse cx="24.2" cy="14" rx="2.2" ry="2.9" /></g>;
      case 'goalie_penguin': return <g><path d="M16 5l9 3.200v7.600c0 5-3.800 8.300-9 10.200-5.200-1.900-9-5.200-9-10.200V8.200z" fill="#fff" /><path d="M16 5l9 3.200v7.600c0 5-3.800 8.300-9 10.200z" fill="#b8c7ee" opacity=".7" /><path d="M11 14h10M16 9.500v10" stroke={b} strokeWidth="2" strokeLinecap="round" /></g>;
      case 'horse': return <path d="M9 24V13a7 7 0 0 1 14 0v11h-4.200V13a2.800 2.800 0 0 0-5.600 0v11z" fill="#fff" />;
      case 'snowman': return <g fill="#fff"><circle cx="16" cy="21" r="6.500" /><circle cx="16" cy="11.500" r="4.600" /><circle cx="14.500" cy="11" r=".9" fill={b} /><circle cx="17.500" cy="11" r=".9" fill={b} /></g>;
      case 'bison': return <g fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round"><path d="M5 10c1 6 5 8 11 8s10-2 11-8" /><path d="M11 22l5 4 5-4" strokeWidth="2" /></g>;
      case 'mammoth': return <g fill="#fff"><path d="M8 8c-1 8 2 15 9 18 1-1 1-2 0-3-4-2-6-7-5-15z" /><path d="M24 8c1 8-2 15-9 18-1-1-1-2 0-3 4-2 6-7 5-15z" opacity=".8" /></g>;
      case 'snow_leopard': return <g fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round"><circle cx="11" cy="11" r="3.200" /><circle cx="21" cy="12.500" r="3.200" /><circle cx="15" cy="21.500" r="3.200" /></g>;
      case 'ember': return <g><path d="M16 5c1 5 7 8 7 14a7 7 0 0 1-14 0c0-3 1.600-5 3.400-6.600.2 2 1 3.200 2.200 3.600C14 12 14.500 8.500 16 5z" fill="#fff" /><path d="M16 17c.8 2 2.800 3 2.800 5a2.800 2.800 0 0 1-5.600 0c0-2 2-3 2.800-5z" fill="#ffd2a8" /></g>;
      case 'dragon': return <path d="M5 10c4 0 7 3 8 8 1-3 3-5 6-5-1 3-1 5 0 7 2-1 5-1 8 0-4 2-8 4-14 4C8 24 4 18 5 10z" fill="#fff" />;
      case 'atlant': return <g><path d="M6 21l2-11 5 5 3-8 3 8 5-5 2 11z" fill="#fff" /><rect x="6" y="23" width="20" height="3" rx="1.500" fill="#ffe08a" /></g>;
      default: return <g><path d="M18.500 4 9 18h6l-2 10 10-15h-6.500z" fill="#fff" /><path d="M18.500 4 9 18h6z" fill="#d8e6ff" /></g>;
    }
  })();
  return <svg className={'ca-emblem' + (className ? ' ' + className : '')} width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={BADGE[key].title} data-emblem={key}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
    <path d="M16 1.500 28.500 8.500v15L16 30.500 3.500 23.500v-15z" fill={`url(#${id})`} stroke="#fff" strokeOpacity=".55" strokeWidth="1" strokeLinejoin="round" />
    <path d="M16 1.500 28.500 8.500 16 15 3.500 8.500z" fill="#fff" opacity=".18" />
    {glyph}
  </svg>;
}
