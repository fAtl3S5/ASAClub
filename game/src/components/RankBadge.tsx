import { useId, type CSSProperties, type ReactNode } from 'react';

/**
 * Фирменные значки рангов ASA. Каждый ранг лестницы получает собственный
 * значок: форма и металл показывают уровень, эмблема и число делений — шаг
 * внутри уровня. Только вектор, без растровых ассетов.
 */
type Shape = 'shield' | 'hex' | 'crest' | 'burst';
type Mark = 'chevron' | 'sticks' | 'star' | 'crown' | 'medal' | 'eye' | 'flame' | 'bolt' | 'diamond';
type Metal = { light: string; mid: string; dark: string; face: string; glow: string };

const METALS: Record<string, Metal> = {
  steel: { light: '#ffffff', mid: '#58a6ff', dark: '#173d9c', face: '#071a5c', glow: '#6fd0ff' },
  bronze: { light: '#ffd2a1', mid: '#c97a3c', dark: '#5b2c10', face: '#24160f', glow: '#e09455' },
  silver: { light: '#ffffff', mid: '#d9e3f6', dark: '#5b6f9d', face: '#0d1f5a', glow: '#ffffff' },
  gold: { light: '#fff3c2', mid: '#e2b24c', dark: '#7a4e0a', face: '#1c1406', glow: '#f1d48f' },
  royal: { light: '#d7e3ff', mid: '#3f78f0', dark: '#123998', face: '#0a1740', glow: '#5b82ff' },
  obsidianIce: { light: '#e0ecff', mid: '#5b82ff', dark: '#0b1a4a', face: '#050a1c', glow: '#7f9cff' },
  obsidianRed: { light: '#ffc2c2', mid: '#ff4c6b', dark: '#2a0a12', face: '#07050a', glow: '#ff4c6b' },
  obsidianFlame: { light: '#ffe2a3', mid: '#ff7a1a', dark: '#2e1203', face: '#0a0604', glow: '#ff8a2a' },
  obsidianViolet: { light: '#e6d2ff', mid: '#a855f7', dark: '#1d0b3a', face: '#07050f', glow: '#b67cff' },
  prism: { light: '#ffffff', mid: '#8dadf1', dark: '#3b1f8f', face: '#0a0b0c', glow: '#ffe066' },
};

type Design = { shape: Shape; metal: keyof typeof METALS; mark: Mark; pips: number; laurel?: boolean; wings?: boolean };

// Порядок соответствует лестнице по возрастанию XP (0 — стартовый ранг).
const DESIGNS: Design[] = [
  { shape: 'shield', metal: 'steel', mark: 'chevron', pips: 1 },
  { shape: 'shield', metal: 'steel', mark: 'chevron', pips: 2 },
  { shape: 'shield', metal: 'steel', mark: 'chevron', pips: 3 },
  { shape: 'hex', metal: 'bronze', mark: 'sticks', pips: 1 },
  { shape: 'hex', metal: 'bronze', mark: 'sticks', pips: 2 },
  { shape: 'hex', metal: 'bronze', mark: 'sticks', pips: 3 },
  { shape: 'hex', metal: 'silver', mark: 'star', pips: 1 },
  { shape: 'hex', metal: 'silver', mark: 'star', pips: 2 },
  { shape: 'hex', metal: 'silver', mark: 'star', pips: 3 },
  { shape: 'crest', metal: 'gold', mark: 'star', pips: 1, laurel: true },
  { shape: 'crest', metal: 'gold', mark: 'star', pips: 2, laurel: true },
  { shape: 'crest', metal: 'gold', mark: 'star', pips: 3, laurel: true },
  { shape: 'crest', metal: 'royal', mark: 'crown', pips: 1, laurel: true },
  { shape: 'crest', metal: 'royal', mark: 'crown', pips: 2, laurel: true },
  { shape: 'burst', metal: 'obsidianIce', mark: 'medal', pips: 1, wings: true },
  { shape: 'burst', metal: 'obsidianRed', mark: 'eye', pips: 2, wings: true },
  { shape: 'burst', metal: 'obsidianFlame', mark: 'flame', pips: 3, wings: true },
  { shape: 'burst', metal: 'obsidianViolet', mark: 'bolt', pips: 4, wings: true },
  { shape: 'burst', metal: 'prism', mark: 'diamond', pips: 5, wings: true },
];

export const RANK_BADGE_COUNT = DESIGNS.length;
export const rankMetal = (index: number) => METALS[DESIGNS[Math.max(0, Math.min(DESIGNS.length - 1, index))].metal];

const OUTLINE: Record<Shape, string> = {
  shield: 'M50 6 92 20v34c0 26-19 43-42 52C27 97 8 80 8 54V20Z',
  hex: 'M50 4 93 28v52L50 106 7 80V28Z',
  crest: 'M50 3 64 14l28-3v45c0 27-19 43-42 52C27 99 8 83 8 56V11l28 3Z',
  burst: 'M50 2 61 16 79 9 80 28 98 34 87 50 98 66 80 72 79 91 61 84 50 98 39 84 21 91 20 72 2 66 13 50 2 34 20 28 21 9 39 16Z',
};

const STUDS: Record<Shape, [number, number][]> = {
  shield: [[19, 27], [81, 27], [50, 15]],
  hex: [[50, 12], [86, 32], [86, 76], [50, 98], [14, 76], [14, 32]],
  crest: [[19, 24], [81, 24]],
  burst: [],
};

const VERTS: Record<Shape, [number, number][]> = {
  shield: [[50, 6], [92, 20], [92, 54], [74, 88], [50, 106], [26, 88], [8, 54], [8, 20]],
  hex: [[50, 4], [93, 28], [93, 80], [50, 106], [7, 80], [7, 28]],
  crest: [[50, 3], [64, 14], [92, 11], [92, 56], [70, 90], [50, 108], [30, 90], [8, 56], [8, 11], [36, 14]],
  burst: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5; return [50 + Math.cos(a) * 50, 50 + Math.sin(a) * 48] as [number, number]; }),
};
const inner = ([x, y]: [number, number]): [number, number] => [9 + x * 0.82, 9.5 + y * 0.82];

function star(cx: number, cy: number, r: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? r * .45 : r;
    return `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
  });
  return <polygon points={pts.join(' ')} />;
}

/** Лавровая ветвь: листья вдоль дуги, зеркалится для правой стороны. */
function laurelLeaves() {
  const P0 = [14, 30], P1 = [-3, 70], P2 = [34, 103];
  const out: ReactNode[] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7, u = 1 - t;
    const x = u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0];
    const y = u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1];
    const dx = 2 * u * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
    const dy = 2 * u * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
    const a = Math.atan2(dy, dx) * 180 / Math.PI;
    const k = 1 - t * 0.35;
    out.push(<ellipse key={'o' + i} cx={x - 3.5} cy={y} rx={6.2 * k} ry={2.5 * k} transform={`rotate(${a + 52} ${x - 3.5} ${y})`} />);
    out.push(<ellipse key={'i' + i} cx={x + 3} cy={y} rx={5.2 * k} ry={2.1 * k} transform={`rotate(${a - 48} ${x + 3} ${y})`} />);
  }
  return out;
}

const FEATHERS = [
  'M11 46C-1 40-8 28-6 12 2 21 10 30 15 40Z',
  'M10 56C-4 53-12 44-12 30-3 37 6 44 13 50Z',
  'M10 66C-3 66-10 60-12 48-4 53 4 58 12 60Z',
  'M12 76C3 77-3 72-6 63 0 66 7 68 13 70Z',
];
const FEATHERS_BACK = [
  'M13 40C4 31 0 18 4 4 11 13 16 24 18 36Z',
  'M12 52C0 47-6 36-4 22 4 30 11 38 16 46Z',
  'M12 62C0 60-6 52-6 40 1 46 9 51 15 55Z',
  'M13 72C3 72-3 65-3 55 3 59 9 63 15 66Z',
];

function Emblem({ mark, pips, fill, accent }: { mark: Mark; pips: number; fill: string; accent: string }): ReactNode {
  const stroke = { fill: 'none', stroke: fill, strokeWidth: 6.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (mark) {
    case 'chevron':
      return <g className="rb-chev" {...stroke}>{Array.from({ length: pips }, (_, i) => <path key={i} d={`M33 ${44 + i * 11 - (pips - 1) * 5.5}l17 10 17-10`} />)}</g>;
    case 'sticks':
      return <g className="rb-sticks" transform="translate(0 -4)">
        <g fill={fill}><path d="M33 34l4-3 24 30-3 3z" /><path d="M58 62l10-2 1 5.5-12 1z" /><path d="M67 34l-4-3-24 30 3 3z" /><path d="M42 62l-10-2-1 5.5 12 1z" /></g>
        <ellipse cx="50" cy="75" rx="10" ry="4" fill={accent} /><ellipse cx="50" cy="73.4" rx="10" ry="4" fill={fill} />
      </g>;
    case 'star':
      return <g className="rb-stars" fill={fill}>{pips === 1 ? <g>{star(50, 54, 19)}</g> : pips === 2 ? <><g>{star(38, 54, 13)}</g><g>{star(62, 54, 13)}</g></> : <><g>{star(50, 44, 13)}</g><g>{star(35, 64, 11)}</g><g>{star(65, 64, 11)}</g></>}</g>;
    case 'crown':
      return <g className="rb-crown" transform="translate(0 -5)">
        <path d="M26 66 29 36l12 13 9-18 9 18 12-13 3 30Z" fill={fill} />
        <rect x="26" y="69" width="48" height="7" rx="2.5" fill={fill} />
        <g className="rb-gems" fill={accent}><circle cx="29" cy="35" r="3" /><circle cx="50" cy="29" r="3.4" /><circle cx="71" cy="35" r="3" /><circle cx="38" cy="72.5" r="1.8" /><circle cx="50" cy="72.5" r="1.8" /><circle cx="62" cy="72.5" r="1.8" /></g>
      </g>;
    case 'medal':
      return <g className="rb-medal">
        <path d="M36 28h9l5 16 5-16h9l-8 24H44Z" fill={fill} opacity=".8" />
        <circle cx="50" cy="63" r="19" fill={accent} /><circle cx="50" cy="63" r="16" fill={fill} />
        <g fill={accent}>{star(50, 63, 11)}</g>
      </g>;
    case 'eye':
      return <g className="rb-eye">
        <path className="rb-lid" d="M22 55c8-13 17-18 28-18s20 5 28 18c-8 13-17 18-28 18S30 68 22 55Z" fill="none" stroke={fill} strokeWidth="5" strokeLinejoin="round" />
        <circle className="rb-iris" cx="50" cy="55" r="10.5" fill={fill} /><circle className="rb-pupil" cx="50" cy="55" r="4.6" fill={accent} /><circle cx="54" cy="51" r="3" fill="#fff" />
      </g>;
    case 'flame':
      return <g className="rb-flame"><path d="M50 24c5 11 17 16 17 32a17 17 0 0 1-34 0c0-8 3-13 8-17-1 7 2 11 6 11-3-11 0-19 3-26Z" fill={fill} /><path className="rb-flame-in" d="M50 50c3 6 9 9 9 17a9 9 0 0 1-18 0c0-4 2-7 5-9 0 3 1 5 3 5-1-5-1-9 1-13Z" fill={accent} /></g>;
    case 'bolt':
      return <g className="rb-bolt"><path d="M58 24 32 59h14l-6 27 28-38H54Z" fill={fill} /><path d="M58 24 32 59h14Z" fill="#fff" opacity=".35" /></g>;
    case 'diamond':
      return <g className="rb-diamond"><path d="M28 46 38 32h24l10 14-22 30Z" fill={fill} /><path d="M28 46h44M38 32l12 14 12-14M50 46v30" fill="none" stroke={accent} strokeWidth="2" opacity=".6" /><path className="rb-facet" d="M38 32l12 14-22 0Z" fill="#fff" opacity=".45" /></g>;
  }
}

export default function RankBadge({ index, size = 56, locked = false, className, style, title }: {
  index: number; size?: number; locked?: boolean; className?: string; style?: CSSProperties; title?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const safe = Math.max(0, Math.min(DESIGNS.length - 1, index));
  const design = DESIGNS[safe];
  const m = METALS[design.metal];
  const outline = OUTLINE[design.shape];
  const prism = design.metal === 'prism';
  const tier = safe < 3 ? 'steel' : safe < 6 ? 'bronze' : safe < 9 ? 'silver' : safe < 12 ? 'gold' : safe < 14 ? 'royal' : 'elite';
  const emblemFill = prism ? '#ffffff' : 'url(#' + uid + 'e)';
  const accent = prism ? '#7b4dff' : m.dark;
  const url = (k: string) => `url(#${uid}${k})`;
  const about = (k: number) => `translate(50 55) scale(${k}) translate(-50 -55)`;
  const gemY = design.shape === 'burst' ? 7 : 9;
  return <svg className={'rank-badge' + (locked ? ' is-locked' : '') + (className ? ' ' + className : '')}
    style={{ '--rb-d': `${-((safe * 0.83) % 4).toFixed(2)}s`, '--rb-glow': m.glow, ...style } as CSSProperties}
    data-tier={tier} data-mark={design.mark} data-rank={safe}
    width={size} height={size * 0.985} viewBox="-18 -10 136 134" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <defs>
      {/* кованый металл: светлая кромка, тёмный залом, вторичный отблеск */}
      <linearGradient id={uid + 'm'} x1="0" y1="0" x2="1" y2="1">
        {prism ? <><stop offset="0" stopColor="#fff6c2" /><stop offset=".3" stopColor="#8dadf1" /><stop offset=".65" stopColor="#b67cff" /><stop offset="1" stopColor="#ffb800" /></>
          : <><stop offset="0" stopColor={m.light} /><stop offset=".22" stopColor={m.mid} /><stop offset=".46" stopColor={m.dark} /><stop offset=".56" stopColor={m.mid} /><stop offset=".82" stopColor={m.light} /><stop offset="1" stopColor={m.mid} /></>}
      </linearGradient>
      <linearGradient id={uid + 'r'} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".5" stopColor={m.light} stopOpacity=".15" /><stop offset="1" stopColor="#fff" stopOpacity=".6" />
      </linearGradient>
      <linearGradient id={uid + 'e'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor={m.light} /><stop offset="1" stopColor={m.mid} /></linearGradient>
      <radialGradient id={uid + 'f'} cx="50%" cy="28%" r="85%">
        <stop offset="0" stopColor={prism ? '#2a1d6b' : m.dark} stopOpacity=".95" /><stop offset=".62" stopColor={m.face} /><stop offset="1" stopColor="#02040c" />
      </radialGradient>
      <radialGradient id={uid + 'h'} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor={m.glow} stopOpacity=".5" /><stop offset="1" stopColor={m.glow} stopOpacity="0" /></radialGradient>
      <linearGradient id={uid + 's'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <clipPath id={uid + 'c'}><path d={outline} /></clipPath>
    </defs>
    {safe >= 9 && <circle className="rb-halo" cx="50" cy="54" r="62" fill={url('h')} />}
    <g className="rb-all">
      {design.wings && <g fill={url('m')} stroke={m.dark} strokeOpacity=".6" strokeWidth=".8">
        <g className="rb-wing rb-wing-l" opacity=".72">{FEATHERS_BACK.map((d, i) => <path key={'b' + i} d={d} />)}</g>
        <g transform="translate(100 0) scale(-1 1)"><g className="rb-wing rb-wing-l" opacity=".72">{FEATHERS_BACK.map((d, i) => <path key={'b' + i} d={d} />)}</g></g>
        <g className="rb-wing rb-wing-l">{FEATHERS.map((d, i) => <g key={i}><path d={d} /><path d={d} fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth=".6" transform="translate(1.4 1.2) scale(.9)" /></g>)}</g>
        <g transform="translate(100 0) scale(-1 1)"><g className="rb-wing rb-wing-l">{FEATHERS.map((d, i) => <g key={i}><path d={d} /><path d={d} fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth=".6" transform="translate(1.4 1.2) scale(.9)" /></g>)}</g></g>
      </g>}
      {design.laurel && <g className="rb-laurel" fill={url('m')} stroke={m.dark} strokeOpacity=".55" strokeWidth=".6">
        <g>{laurelLeaves()}</g><g transform="translate(100 0) scale(-1 1)">{laurelLeaves()}</g>
      </g>}
      <ellipse cx="50" cy="112" rx="32" ry="3.4" fill="#000" opacity=".3" />
      <path d={outline} fill="#000" opacity=".4" transform="translate(0 3.2)" />
      <path d={outline} fill={url('m')} stroke={m.dark} strokeWidth="1.8" strokeLinejoin="round" />
      <path d={outline} fill="none" stroke={url('r')} strokeWidth="1.1" strokeLinejoin="round" transform={about(.965)} />
      <path d={outline} fill="none" stroke={m.dark} strokeOpacity=".55" strokeWidth="1" transform={about(.9)} />
      <g transform={about(.83)}>
        <path d={outline} fill={url('f')} stroke={m.dark} strokeWidth="1.6" strokeLinejoin="round" />
        <path d={outline} fill="none" stroke={m.light} strokeOpacity=".55" strokeWidth=".9" strokeLinejoin="round" transform="translate(.7 .9)" clipPath={`url(#${uid}c)`} />
      </g>
      <g clipPath={`url(#${uid}c)`} pointerEvents="none">
        <path d="M-10 -10H62L-6 74H-10Z" fill="#fff" opacity=".13" />
        <rect className="rb-shine" x="-40" y="-10" width="22" height="130" fill={url('s')} transform="skewX(-18)" />
      </g>
      {design.shape === 'burst' && <g className="rb-spark" fill="#fff"><path d="M12 14l1.4 3.6L17 19l-3.6 1.4L12 24l-1.4-3.6L7 19l3.6-1.4z" /><path d="M90 78l1.1 2.9 2.9 1.1-2.9 1.1L90 86l-1.1-2.9L86 82l2.9-1.1z" /><path d="M88 14l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" /></g>}
      <g className="rb-medallion" pointerEvents="none">
        <circle cx="50" cy="54" r="31" fill={url('h')} />
        <circle cx="50" cy="54" r="27.5" fill="#000" opacity=".22" />
        <circle cx="50" cy="54" r="27.5" fill="none" stroke={url('m')} strokeWidth="2.2" />
        <circle cx="50" cy="54" r="24.6" fill="none" stroke={m.dark} strokeOpacity=".9" strokeWidth="1" />
        <g stroke={m.light} strokeOpacity=".4" strokeWidth=".8" strokeLinecap="round">{Array.from({ length: 36 }, (_, i) => { const a = i * Math.PI / 18, r1 = 29.2, r2 = i % 3 ? 30.4 : 31.6; return <path key={i} d={`M${(50 + Math.cos(a) * r1).toFixed(1)} ${(54 + Math.sin(a) * r1).toFixed(1)}L${(50 + Math.cos(a) * r2).toFixed(1)} ${(54 + Math.sin(a) * r2).toFixed(1)}`} />; })}</g>
      </g>
      <g className="rb-emblem" style={{ filter: `drop-shadow(0 0 5px ${m.glow})` }}>
        <g opacity=".55" transform="translate(0 1.6)"><Emblem mark={design.mark} pips={design.pips} fill="#000" accent="#000" /></g>
        <Emblem mark={design.mark} pips={design.pips} fill={emblemFill} accent={accent} />
      </g>
      {safe >= 6 && <g className="rb-gem">
        <path d={`M50 ${gemY - 6.5}l5.2 6.5-5.2 6.5-5.2-6.5Z`} fill={m.dark} stroke={url('m')} strokeWidth="1.4" strokeLinejoin="round" />
        <path d={`M50 ${gemY - 4}l3.2 4-3.2 4-3.2-4Z`} fill={prism ? '#b67cff' : m.glow} /><path d={`M50 ${gemY - 4}l-3.2 4h3.2Z`} fill="#fff" opacity=".7" />
      </g>}
      <g className="rb-ribbon">
        <path d="M18 96.5h64l7 7.5-7 7.5H18l-7-7.5Z" fill="#000" opacity=".35" transform="translate(0 1.6)" />
        <path d="M18 96.5h64l7 7.5-7 7.5H18l-7-7.5Z" fill={url('m')} stroke={m.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M23 99.2h54l4.6 4.8-4.6 4.8H23L18.4 104Z" fill={m.face} stroke={m.light} strokeOpacity=".55" strokeWidth=".7" strokeLinejoin="round" />
        <g className="rb-pips">{Array.from({ length: design.pips }, (_, i) => { const cx = 50 + (i - (design.pips - 1) / 2) * 10, cy = 104; return <path key={i} d={`M${cx} ${cy - 3.8}l3.2 3.8-3.2 3.8-3.2-3.8Z`} fill={prism ? '#fff' : m.light} stroke={m.dark} strokeWidth=".5" />; })}</g>
      </g>
    </g>
    {locked && <g><circle cx="82" cy="92" r="14" fill="#0a1a5c" stroke="#7ea8ff" strokeWidth="2.2" /><path d="M76.5 92h11v8.5h-11Zm2.2 0v-3.2a3.3 3.3 0 0 1 6.6 0V92" fill="none" stroke="#dbe8ff" strokeWidth="2.2" strokeLinejoin="round" /></g>}
  </svg>;
}
