import { useId, type CSSProperties, type ReactNode } from 'react';
import '../hm7-shell.css';
import {
  Anchor, Axe, Castle, Cat, Crown, Flame, Gem, Moon, Mountain, Rocket, Shield, Snowflake, Star, Sun, Swords, Target, TreePine,
  Trophy, Zap, type LucideIcon,
} from 'lucide-react';

// A club crest: a shape in the club's main colour, a gloss, an edge in the second colour, the symbol in the middle
// and, when asked, a band with the club's initials. Drawn in SVG, so it is sharp at every size.

export const EMBLEM_LABEL: Record<string, string> = {
  shield: 'Щит', bolt: 'Молния', star: 'Звезда', flame: 'Пламя', crown: 'Корона', target: 'Мишень', swords: 'Клинки',
  trophy: 'Кубок', bear: 'Медведь', wolf: 'Волк', eagle: 'Орёл', fox: 'Лиса', bison: 'Зубр', shark: 'Акула', lynx: 'Рысь',
  snowflake: 'Снежинка', mountain: 'Гора', anchor: 'Якорь', rocket: 'Ракета', gem: 'Кристалл', axe: 'Топор', sun: 'Солнце',
  moon: 'Луна', pine: 'Ель', castle: 'Крепость',
};
export const CREST_LABEL: Record<string, string> = {
  shield: 'Щит', round: 'Круг', hex: 'Шестиугольник', diamond: 'Ромб',
  heater: 'Рыцарский щит', pennant: 'Вымпел', banner: 'Знамя', octagon: 'Восьмиугольник', penta: 'Пятиугольник',
  arch: 'Арка', fort: 'Крепость', cog: 'Шестерня',
};
export const PATTERN_LABEL: Record<string, string> = {
  plain: 'Без узора', stripes: 'Полосы', halves: 'Половины', sash: 'Лента', chevron: 'Шеврон', hoops: 'Обручи',
  rays: 'Лучи', checker: 'Шахматка', quarter: 'Четверти',
};
// The lists the app falls back to when the server does not send them (an older backend).
export const CREST_SHAPES = Object.keys(CREST_LABEL);
export const CREST_PATTERNS = Object.keys(PATTERN_LABEL);
// A club keeps its crest as "shape" or "shape:pattern" in one field; a crest saved before round 7 is a bare shape.
// The third part contains the worn crest effect, card frame and goal song codes. The server preserves these
// when the editor changes the shape or pattern.
export const splitCrest = (crest?: string | null): [string, string, string] => {
  const [shape, pattern, looks] = (crest || 'shield').split(':');
  return [shape || 'shield', pattern || 'plain', looks || ''];
};
const FX_CLASS: Record<string, string> = {
  p: 'fx-pulse', s: 'fx-shine', a: 'fx-aura', i: 'fx-ice', n: 'fx-neon', e: 'fx-stardust',
};
export const CARD_FRAME_CLASS: Record<string, string> = {
  g: 'hm7-frame-gold', d: 'hm7-frame-diamond', t: 'hm7-frame-titanium', b: 'hm7-frame-obsidian', l: 'hm7-frame-aurora',
};
export const crestFx = (crest?: string | null) => [...splitCrest(crest)[2]].find(c => c in FX_CLASS) ?? '';
export const crestCardFrame = (crest?: string | null) => [...splitCrest(crest)[2]].find(c => c in CARD_FRAME_CLASS) ?? '';
export const crestHasGoldFrame = (crest?: string | null) => splitCrest(crest)[2].includes('g');
export const joinCrest = (shape: string, pattern: string) => (pattern && pattern !== 'plain' ? `${shape}:${pattern}` : shape);

const ICON: Record<string, LucideIcon> = {
  shield: Shield, bolt: Zap, star: Star, flame: Flame, crown: Crown, target: Target, swords: Swords, trophy: Trophy,
  lynx: Cat, snowflake: Snowflake, mountain: Mountain, anchor: Anchor, rocket: Rocket, gem: Gem, axe: Axe, sun: Sun,
  moon: Moon, pine: TreePine, castle: Castle,
};

// The animals, drawn on the same 24-unit grid and line as the icon set.
const ANIMAL: Record<string, ReactNode> = {
  bear: (
    <>
      <path d="M5.2 8.6a2.6 2.6 0 1 1 3.6-3.5M15.2 5.1a2.6 2.6 0 1 1 3.6 3.5" />
      <path d="M12 5.5c-4.4 0-7.5 3.2-7.5 7.3 0 4.2 3.3 7.7 7.5 7.7s7.5-3.5 7.5-7.7c0-4.1-3.1-7.3-7.5-7.3z" />
      <ellipse cx="12" cy="15.4" rx="3" ry="2.3" />
      <path d="M11.2 14.5h1.6" />
      <circle cx="9.2" cy="11.4" r="0.7" fill="currentColor" />
      <circle cx="14.8" cy="11.4" r="0.7" fill="currentColor" />
    </>
  ),
  wolf: (
    <>
      <path d="M4 3.5l4.2 5.2h7.6L20 3.5l-.6 8.3-3.2 5.6L12 21l-4.2-3.6-3.2-5.6z" />
      <path d="M8.6 12.4l2 .9M15.4 12.4l-2 .9" />
      <path d="M10.6 16.6h2.8L12 18z" />
    </>
  ),
  eagle: (
    <>
      <path d="M12 7.5c-1.3 0-2.2 1-2.2 2.2 0 .9.5 1.6 1.2 2l-.4 7.8L12 21l1.4-1.5-.4-7.8c.7-.4 1.2-1.1 1.2-2 0-1.2-.9-2.2-2.2-2.2z" />
      <path d="M10.2 12.5C8 10 5 9.2 2 9.8c1.6 1.6 2.4 3.2 2.6 4.8 1.9-.8 3.8-.8 5.4.2" />
      <path d="M13.8 12.5c2.2-2.5 5.2-3.3 8.2-2.7-1.6 1.6-2.4 3.2-2.6 4.8-1.9-.8-3.8-.8-5.4.2" />
      <path d="M12 9.3l1.7.6" />
    </>
  ),
  fox: (
    <>
      <path d="M3.5 4l5 6.2h7L20.5 4l-.8 8.6L12 20.5 4.3 12.6z" />
      <path d="M7.6 13.6L12 17.2l4.4-3.6" />
      <circle cx="9.3" cy="12" r="0.7" fill="currentColor" />
      <circle cx="14.7" cy="12" r="0.7" fill="currentColor" />
    </>
  ),
  bison: (
    <>
      <path d="M7 9.5h10v4.2a5 5 0 0 1-10 0z" />
      <path d="M7 10.5C4.2 10.4 2.8 8.2 3.4 5.5M17 10.5c2.8-.1 4.2-2.3 3.6-5" />
      <path d="M9.5 9.5c.4-1.6 1.3-2.6 2.5-2.6s2.1 1 2.5 2.6" />
      <circle cx="12" cy="17.6" r="1.4" />
      <circle cx="9.6" cy="12.3" r="0.7" fill="currentColor" />
      <circle cx="14.4" cy="12.3" r="0.7" fill="currentColor" />
    </>
  ),
  shark: (
    <>
      <path d="M3 16.5c3.5-1.5 6.2-5.2 7.6-11 2.4 3.6 4.7 7.6 9.4 11" />
      <path d="M2 20c1.7-1.2 3.3-1.2 5 0s3.3 1.2 5 0 3.3-1.2 5 0 3.3 1.2 5 0" />
    </>
  ),
};

// Shapes on a 100 x 116 field. Drawn for this game: plain heraldic outlines, not any real club's logo.
const COG = Array.from({ length: 24 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 12, r = i % 2 ? 43 : 50;
  return `${(50 + Math.cos(a) * r).toFixed(1)},${(58 + Math.sin(a) * r).toFixed(1)}`;
}).join(' ');
const SHAPE: Record<string, (props: Record<string, unknown>) => ReactNode> = {
  shield: p => <path d="M50 4 L92 16 V58 C92 84 74 102 50 112 C26 102 8 84 8 58 V16 Z" {...p} />,
  round: p => <circle cx="50" cy="58" r="46" {...p} />,
  hex: p => <polygon points="50,6 93,31 93,85 50,110 7,85 7,31" {...p} />,
  diamond: p => <polygon points="50,4 96,58 50,112 4,58" {...p} />,
  // round 7
  heater: p => <path d="M8 8 H92 V52 C92 82 72 102 50 112 C28 102 8 82 8 52 Z" {...p} />,
  pennant: p => <path d="M10 6 H90 V68 L50 112 L10 68 Z" {...p} />,
  banner: p => <path d="M10 6 H90 V110 L50 90 L10 110 Z" {...p} />,
  octagon: p => <polygon points="30,6 70,6 94,30 94,86 70,110 30,110 6,86 6,30" {...p} />,
  penta: p => <polygon points="50,4 95,40 78,110 22,110 5,40" {...p} />,
  arch: p => <path d="M10 110 V46 A40 40 0 0 1 90 46 V110 Z" {...p} />,
  fort: p => <path d="M8 6 H26 V17 H40 V6 H60 V17 H74 V6 H92 V60 C92 86 72 102 50 112 C28 102 8 86 8 60 Z" {...p} />,
  cog: p => <polygon points={COG} {...p} />,
};

// Patterns: painted in the second colour, half-transparent, under the symbol and cut to the crest's shape.
const PATTERN: Record<string, ReactNode> = {
  stripes: <>{[14, 38, 62, 86].map(x => <rect key={x} x={x} y="0" width="12" height="116" />)}</>,
  halves: <rect x="50" y="0" width="50" height="116" />,
  sash: <polygon points="-6,30 22,2 106,86 78,114" />,
  chevron: <><polygon points="0,52 50,84 100,52 100,70 50,102 0,70" /><polygon points="0,84 50,116 100,84 100,96 50,128 0,96" /></>,
  hoops: <>{[20, 48, 76, 104].map(y => <rect key={y} x="0" y={y} width="100" height="13" />)}</>,
  rays: <>{[-60, -36, -12, 12, 36, 60].map(a => <polygon key={a} points="50,116 44,-20 56,-20" transform={`rotate(${a} 50 116)`} />)}</>,
  checker: <>{Array.from({ length: 30 }, (_, i) => ({ c: i % 5, r: Math.floor(i / 5) })).filter(({ c, r }) => (c + r) % 2 === 0)
    .map(({ c, r }) => <rect key={`${c}-${r}`} x={c * 20} y={r * 20} width="20" height="20" />)}</>,
  quarter: <><rect x="0" y="0" width="50" height="58" /><rect x="50" y="58" width="50" height="58" /></>,
};

export function Crest({ emblem, crest = 'shield', color1, color2, size = 48, initials, title }: {
  emblem: string; crest?: string; color1: string; color2: string; size?: number; initials?: string; title?: string;
}) {
  const id = useId().replace(/:/g, '');
  const [shapeId, patternId] = splitCrest(crest);
  const fx = FX_CLASS[crestFx(crest)] ?? '';
  const shape = SHAPE[shapeId] ?? SHAPE.shield;
  const pattern = PATTERN[patternId];
  const Icon = ICON[emblem];
  const symbolSize = initials ? 44 : 50;
  const symbolY = initials ? 24 : 32;
  const symbolProps = { x: 50 - symbolSize / 2, y: symbolY, width: symbolSize, height: symbolSize };
  return (
    <svg className={`hk-crest-svg${fx ? ` hm7-crest ${fx}` : ''}`} width={size} height={(size * 116) / 100} viewBox="0 0 100 116" role={title ? 'img' : undefined}
      aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        {fx === 'fx-neon' && <linearGradient id={`n${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#82fff0" /><stop offset=".5" stopColor="#829bff" /><stop offset="1" stopColor="#f6adff" />
        </linearGradient>}
      </defs>
      {shape({ fill: color1, stroke: color2, strokeWidth: 6, strokeLinejoin: 'round' })}
      {pattern && (
        <>
          <clipPath id={`c${id}`}>{shape({})}</clipPath>
          <g clipPath={`url(#c${id})`} fill={color2} fillOpacity="0.3">{pattern}</g>
        </>
      )}
      {shape({ fill: `url(#g${id})` })}
      {fx === 'fx-shine' && (
        <>
          <clipPath id={`s${id}`}>{shape({})}</clipPath>
          <g clipPath={`url(#s${id})`}><polygon className="hm7-crest-glint" points="-30,0 -8,0 -38,116 -60,116" fill="#fff" fillOpacity="0.55" /></g>
        </>
      )}
      <g transform="translate(50 58) scale(0.84) translate(-50 -58)">
        {shape({ fill: 'none', stroke: color2, strokeOpacity: 0.55, strokeWidth: 1.6 })}
      </g>
      {Icon
        ? <Icon {...symbolProps} color={color2} strokeWidth={2.1} />
        : (
          <svg {...symbolProps} viewBox="0 0 24 24" fill="none" stroke={color2} strokeWidth={1.9} strokeLinecap="round"
            strokeLinejoin="round" style={{ color: color2 }}>
            {ANIMAL[emblem] ?? ANIMAL.bear}
          </svg>
        )}
      {initials && (
        <>
          <rect x="22" y="76" width="56" height="17" rx="2" fill={color2} />
          <text x="50" y="89" textAnchor="middle" fontFamily="Oswald, sans-serif" fontWeight="700" fontSize="13"
            letterSpacing="1" fill={color1}>{initials}</text>
        </>
      )}
      {fx === 'fx-neon' && <g className="hm7-crest-neon" fill="none" stroke={`url(#n${id})`} strokeLinejoin="round">
        {shape({ strokeWidth: 8, opacity: .2 })}
        {shape({ strokeWidth: 2.4 })}
        <g transform="translate(50 58) scale(.9) translate(-50 -58)">{shape({ strokeWidth: .9, opacity: .7 })}</g>
        {shape({ className: 'hm7-crest-neon-trace', pathLength: 100, strokeDasharray: '12 88', stroke: '#edfff9', strokeWidth: 2.8, strokeLinecap: 'round' })}
      </g>}
      {fx === 'fx-ice' && <g fill="none" stroke="#c7f5ff" strokeLinecap="round">
        {shape({ strokeWidth: 2, strokeOpacity: .8 })}
        {[{ x: 15, y: 25, s: 1 }, { x: 83, y: 42, s: .8 }, { x: 24, y: 88, s: .7 }, { x: 72, y: 93, s: .65 }].map(({ x, y, s }, index) =>
          <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
            <g className="hm7-crest-ice-star" style={{ '--spark-delay': `${index * -.85}s` } as CSSProperties}>
              <path d="M0-8V8M-7-4 7 4M-7 4 7-4M0-8-2-5M0-8 2-5M7 4 3 4M7 4 5 1M-7 4-3 4M-7 4-5 1" strokeWidth="1.4" />
              <circle r="2" fill="#f0fdff" stroke="none" />
            </g>
          </g>)}
      </g>}
      {fx === 'fx-stardust' && <g fill="#ffe6a2">
        {[{ x: 17, y: 29, s: 1 }, { x: 77, y: 18, s: .65 }, { x: 87, y: 68, s: .85 }, { x: 22, y: 91, s: .8 }, { x: 60, y: 104, s: .6 }].map(({ x, y, s }, index) =>
          <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
            <path className="hm7-crest-star" style={{ '--spark-delay': `${index * -.7}s` } as CSSProperties}
              d="m0-7 1.8 5.2L7 0 1.8 1.8 0 7-1.8 1.8-7 0l5.2-1.8Z" />
          </g>)}
        <circle cx="29" cy="19" r="1.5" /><circle cx="81" cy="86" r="1.3" /><circle cx="13" cy="60" r="1" />
      </g>}
    </svg>
  );
}
