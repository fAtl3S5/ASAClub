import { createContext, useContext, type ReactNode } from 'react';

/**
 * ASA companions, v3: twelve hand-drawn vector characters on a 120×120 board.
 * Every species keeps its own silhouette, material (fur, metal, snow, scales, stone, flame) and its own CSS motion.
 * The body colour (skin / free palette) tints the clothing and gear of each character; natural coats stay natural,
 * except the flame, the dragon and the Atlant, whose whole body follows the chosen colour.
 */
export const EyeColor = createContext<string | undefined>(undefined);

export function Eye({ x, y, rx = 5.5, ry = 5.5, iris = '#8fe4ff', slit = false, tilt = 0, dark = '#050a1c' }: { x: number; y: number; rx?: number; ry?: number; iris?: string; slit?: boolean; tilt?: number; dark?: string }) {
  const custom = useContext(EyeColor);
  if (custom) iris = custom;
  return <g transform={`rotate(${tilt} ${x} ${y})`}><g className="ca-eye">
    <ellipse cx={x} cy={y} rx={rx + 1.5} ry={ry + 1.5} fill={dark} />
    <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={iris} />
    <ellipse cx={x} cy={y + ry * .35} rx={rx * .85} ry={ry * .5} fill="#fff" opacity=".18" />
    <ellipse className="ca-pupil" cx={x} cy={y} rx={slit ? rx * .24 : rx * .56} ry={slit ? ry * .92 : ry * .56} fill="#02050f" />
    <ellipse cx={x - rx * .32} cy={y - ry * .38} rx={rx * .27} ry={ry * .3} fill="#fff" />
    <circle cx={x + rx * .42} cy={y + ry * .42} r={rx * .12} fill="#fff" opacity=".85" />
  </g></g>;
}

export interface SpeciesProps { k: string; c1: string; c2: string; g: string; accent?: string; tinted: boolean }
type P = { c1: string; c2: string; g: string; accent?: string; tinted: boolean };
const GOLD = '#d9b25f', GOLD2 = '#f1d48f';
const fur = (g: string) => ({ body: `url(#${g}b)`, light: `url(#${g}l)`, dark: `url(#${g}d)` });
/** A string of small fur tufts along a polyline, drawn as short strokes. */
const tufts = (pts: [number, number][], dx: number, dy: number, w = 1.4, o = .7) =>
  <g stroke="#9fb2dd" strokeWidth={w} strokeLinecap="round" opacity={o} fill="none">{pts.map(([x, y], i) => <path key={i} d={`M${x} ${y}l${dx} ${dy}`} />)}</g>;

/* ───────────── 1. Робот ───────────── */
function Robot({ c1, c2, g }: P) {
  const { body } = fur(g);
  return <>
    <defs>
      <linearGradient id={g + 'rc'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#d9e4fb" /><stop offset="1" stopColor="#8196c8" /></linearGradient>
      <linearGradient id={g + 'rg'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a2a66" /><stop offset="1" stopColor="#040918" /></linearGradient>
      <linearGradient id={g + 'rs'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e9f1ff" /><stop offset="1" stopColor="#7388bb" /></linearGradient>
      <clipPath id={g + 'rv'}><rect x="37" y="33" width="46" height="23" rx="11" /></clipPath>
    </defs>
    <g className="ca-stick">
      <path d="M99 46 98 106" stroke="#202c50" strokeWidth="4" strokeLinecap="round" /><path d="M99 46 98 106" stroke="#fff" strokeOpacity=".28" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M98 106Q96 111 84 111" stroke="#202c50" strokeWidth="5.2" strokeLinecap="round" fill="none" /><path d="M98 106Q96 110 86 110.200" stroke="#fff" strokeOpacity=".22" strokeWidth="1.2" fill="none" />
      <path d="M97 54h4M97.500 62h4" stroke={c1} strokeWidth="3" strokeLinecap="round" />
    </g>
    <g className="ca-fx ca-trail" stroke="#9fd6ff" strokeLinecap="round" fill="none"><path d="M70 109h30" strokeWidth="2.600" /><path d="M66 105h22" strokeWidth="1.600" opacity=".7" /><path d="M72 113h18" strokeWidth="1.400" opacity=".5" /></g>
    {/* legs and skates */}
    <g><path d="M45 96h12v10H45z" fill={`url(#${g}rs)`} /><path d="M63 96h12v10H63z" fill={`url(#${g}rs)`} />
      <path d="M40 104q0-5 7-5h10v8H40z" fill={`url(#${g}rg)`} /><path d="M62 104q0-5 7-5h10v8H62z" fill={`url(#${g}rg)`} />
      <path d="M37 110h24l3-2H40z" fill="#cdd9f3" /><path d="M59 110h24l3-2H62z" fill="#cdd9f3" /><path d="M42 104h10M64 104h10" stroke={c1} strokeWidth="2" strokeLinecap="round" opacity=".9" /></g>
    <g className="ca-puck"><ellipse cx="76" cy="111" rx="5.600" ry="2.300" fill="#02050f" /><ellipse cx="76" cy="109.800" rx="5.600" ry="2.300" fill="#2a3a78" /><ellipse cx="75" cy="109.300" rx="3" ry=".9" fill="#fff" opacity=".4" /></g>
    {/* torso: jersey */}
    <g className="ca-torso">
      <path d="M36 74q0-6 8-6h32q8 0 8 6l2 26q0 5-6 5H40q-6 0-6-5z" fill={body} />
      <path d="M76 68q8 0 8 6l2 26q0 5-6 5h-8l4-34z" fill="#000" opacity=".16" />
      <path d="M36 92h48M35.500 98h49" stroke="#fff" strokeWidth="2.600" opacity=".8" /><path d="M44 68q16 10 32 0" fill="none" stroke="#fff" strokeWidth="2" opacity=".6" />
      <rect x="49" y="76" width="22" height="12" rx="3" fill="#0a1330" opacity=".85" /><text x="60" y="85.200" fontSize="8.400" fontWeight="900" textAnchor="middle" fill="#fff" fontFamily="Oswald, sans-serif" letterSpacing=".6">ASA</text>
      <circle cx="42" cy="73" r="1.200" fill="#fff" opacity=".7" /><circle cx="78" cy="73" r="1.200" fill="#fff" opacity=".7" />
    </g>
    {/* arms */}
    <g className="ca-arm-l"><rect x="22" y="72" width="13" height="26" rx="6.500" fill={`url(#${g}rc)`} /><rect x="22" y="73" width="13" height="7" rx="3.500" fill={body} /><circle cx="28.500" cy="102" r="8" fill={`url(#${g}rg)`} /><path d="M23 98q5 6 11 0" stroke="#7fe6ff" strokeWidth="1.200" fill="none" opacity=".8" /></g>
    <g className="ca-arm-r"><rect x="85" y="72" width="13" height="26" rx="6.500" fill={`url(#${g}rc)`} /><rect x="85" y="73" width="13" height="7" rx="3.500" fill={body} /><circle cx="98" cy="96" r="8" fill={`url(#${g}rg)`} /><path d="M93 92q5 6 11 0" stroke="#7fe6ff" strokeWidth="1.200" fill="none" opacity=".8" /></g>
    <rect x="52" y="63" width="16" height="8" rx="3" fill="#7388bb" />
    {/* head */}
    <g className="ca-head">
      <line x1="60" y1="21" x2="60" y2="11" stroke="#8196c8" strokeWidth="2.200" strokeLinecap="round" />
      <circle className="ca-bulb" cx="60" cy="9" r="4.200" fill="#ffb347" /><circle cx="58.800" cy="7.800" r="1.400" fill="#fff" opacity=".9" />
      <rect x="23" y="38" width="9" height="20" rx="4.500" fill={body} /><rect x="88" y="38" width="9" height="20" rx="4.500" fill={body} />
      <rect x="25" y="42" width="4" height="12" rx="2" fill="#fff" opacity=".35" /><rect x="91" y="42" width="4" height="12" rx="2" fill="#fff" opacity=".35" />
      <rect x="30" y="20" width="60" height="46" rx="17" fill={`url(#${g}rc)`} />
      <path d="M30 40q0-20 30-20t30 20q-6-10-30-10t-30 10z" fill={body} /><path d="M52 20h16v9H52z" fill="#fff" opacity=".35" /><path d="M72 22q14 6 16 18-8-8-16-12z" fill="#000" opacity=".14" />
      <rect x="35" y="31" width="50" height="27" rx="13" fill={`url(#${g}rg)`} stroke="#9fb4e6" strokeWidth="1.200" />
      <g clipPath={`url(#${g}rv)`}>
        <rect className="ca-scan" x="30" y="30" width="7" height="30" fill="#7fe6ff" opacity=".35" transform="skewX(-14)" />
        <path d="M37 36q20-6 46 0v6q-23-6-46 0z" fill="#fff" opacity=".12" />
      </g>
      <g className="ca-eye"><ellipse cx="48" cy="44" rx="6.400" ry="7" fill="#7fe6ff" /><ellipse cx="72" cy="44" rx="6.400" ry="7" fill="#7fe6ff" />
        <ellipse cx="48" cy="44" rx="3.400" ry="4" fill="#e9fcff" /><ellipse cx="72" cy="44" rx="3.400" ry="4" fill="#e9fcff" /><circle cx="46.500" cy="41.500" r="1.500" fill="#fff" /><circle cx="70.500" cy="41.500" r="1.500" fill="#fff" /></g>
      <path d="M52 62q8 5 16 0" fill="none" stroke="#7fe6ff" strokeWidth="2.200" strokeLinecap="round" />
      <circle cx="35" cy="62" r="1.500" fill="#6e82b5" /><circle cx="85" cy="62" r="1.500" fill="#6e82b5" />
    </g>
  </>;
}

/* ───────────── 2. Белый медведь ───────────── */
function PolarBear({ c1, c2, g }: P) {
  const { body, light } = fur(g);
  return <>
    <defs>
      <linearGradient id={g + 'bf'} x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#e6eefc" /><stop offset="1" stopColor="#b4c4e6" /></linearGradient>
      <radialGradient id={g + 'bn'} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#4a5a8a" /><stop offset="1" stopColor="#0a1330" /></radialGradient>
    </defs>
    <g className="ca-torso">
      <path d="M24 112Q16 78 40 68H80Q104 78 96 112Z" fill={`url(#${g}bf)`} />
      <path d="M96 112Q104 78 80 68Q96 84 88 112Z" fill="#8ea3d6" opacity=".35" />
      <ellipse cx="60" cy="96" rx="20" ry="16" fill="#fff" opacity=".85" />
      {tufts([[26, 98], [24, 90], [28, 82], [94, 98], [96, 90], [92, 82]], -3, 3, 1.800, .6)}
      {tufts([[48, 92], [54, 98], [62, 94], [68, 100], [73, 92]], 0, 4, 1.200, .5)}
    </g>
    <g className="ca-fx ca-cracks" stroke="#9fd6ff" strokeWidth="1.400" strokeLinecap="round" fill="none"><path d="M30 114l-8 3M28 115l-4 5M90 114l8 3M92 115l4 5M60 116l-5 3M62 116l6 2" /></g>
    <g className="ca-fx ca-pow" fill="#fff3b0"><path d="M18 56l2.200 5.400 5.400 2.200-5.400 2.200L18 71.200l-2.200-5.400-5.400-2.200 5.400-2.200z" /><path d="M102 56l2.200 5.400 5.400 2.200-5.400 2.200-2.200 5.400-2.200-5.400-5.400-2.200 5.400-2.200z" /><circle cx="30" cy="50" r="2" /><circle cx="90" cy="50" r="2" /></g>
    <g className="ca-arm-l"><path d="M32 76Q14 82 14 102Q14 114 28 112L38 94Z" fill={`url(#${g}bf)`} /><path d="M20 112q8 2 16-2" stroke="#8ea3d6" strokeWidth="1.400" fill="none" opacity=".7" /><path d="M17 108v4M22 110v4M27 110.500v4" stroke="#0a1330" strokeWidth="2" strokeLinecap="round" /></g>
    <g className="ca-arm-r"><path d="M88 76Q106 82 106 102Q106 114 92 112L82 94Z" fill={`url(#${g}bf)`} /><path d="M100 112q-8 2-16-2" stroke="#8ea3d6" strokeWidth="1.400" fill="none" opacity=".7" /><path d="M103 108v4M98 110v4M93 110.500v4" stroke="#0a1330" strokeWidth="2" strokeLinecap="round" /></g>
    {/* feet with pads */}
    <g><ellipse cx="42" cy="109" rx="14" ry="7" fill={`url(#${g}bf)`} /><ellipse cx="78" cy="109" rx="14" ry="7" fill={`url(#${g}bf)`} />
      <ellipse cx="42" cy="110" rx="6.500" ry="4" fill="#0a1330" opacity=".78" /><ellipse cx="78" cy="110" rx="6.500" ry="4" fill="#0a1330" opacity=".78" /></g>
    {/* scarf */}
    <g className="ca-scarf"><path d="M32 70Q60 86 88 70V80Q60 96 32 80Z" fill={body} /><path d="M32 70Q60 86 88 70V73Q60 89 32 73Z" fill="#fff" opacity=".32" />
      <path d="M40 76v9M50 79v9M60 80v9M70 79v9M80 76v9" stroke="#fff" strokeWidth="2" opacity=".7" /><path d="M74 84l10 20q4 2 8-2l-8-20z" fill={body} /><path d="M78 92l8 12M81 88l9 13" stroke="#fff" strokeWidth="1.800" opacity=".7" /></g>
    <g className="ca-head">
      <g className="ca-ear-l"><circle cx="31" cy="30" r="12.500" fill={`url(#${g}bf)`} /><circle cx="31" cy="31" r="7" fill="#cdd8f2" /><circle cx="31" cy="32" r="4.500" fill="#7f94c8" opacity=".7" /></g>
      <g className="ca-ear-r"><circle cx="89" cy="30" r="12.500" fill={`url(#${g}bf)`} /><circle cx="89" cy="31" r="7" fill="#cdd8f2" /><circle cx="89" cy="32" r="4.500" fill="#7f94c8" opacity=".7" /></g>
      <path d="M26 48Q26 22 60 22Q94 22 94 48Q98 54 92 62Q84 72 60 72Q36 72 28 62Q22 54 26 48Z" fill={`url(#${g}bf)`} />
      <path d="M94 48Q98 54 92 62Q84 72 60 72Q82 66 86 40Z" fill="#8ea3d6" opacity=".3" />
      {tufts([[28, 56], [30, 62], [92, 56], [90, 62]], -2, 2, 1.600, .6)}
      <path d="M44 28q16-8 32 0" fill="none" stroke="#fff" strokeWidth="3" opacity=".6" strokeLinecap="round" />
      <ellipse cx="60" cy="58" rx="17" ry="12.500" fill="#fff" /><ellipse cx="60" cy="61" rx="15" ry="9" fill="#e8effd" />
      <ellipse cx="38" cy="55" rx="5" ry="3.200" fill="#ff9fb4" opacity=".4" /><ellipse cx="82" cy="55" rx="5" ry="3.200" fill="#ff9fb4" opacity=".4" />
      <g className="ca-eye"><ellipse cx="46" cy="44" rx="5.500" ry="6.200" fill="#050a1c" /><ellipse cx="74" cy="44" rx="5.500" ry="6.200" fill="#050a1c" />
        <ellipse cx="44.400" cy="41.800" rx="2" ry="2.300" fill="#fff" /><ellipse cx="72.400" cy="41.800" rx="2" ry="2.300" fill="#fff" /><circle cx="47.600" cy="46.600" r="1" fill="#fff" opacity=".8" /><circle cx="75.600" cy="46.600" r="1" fill="#fff" opacity=".8" /></g>
      <path d="M39 36q7-4 13 0M68 36q7-4 13 0" stroke="#b9c8ea" strokeWidth="2" fill="none" strokeLinecap="round" />
      <g className="ca-nose"><path d="M52 52q8-4 16 0q0 7-8 9q-8-2-8-9z" fill={`url(#${g}bn)`} /><ellipse cx="57" cy="52.500" rx="3" ry="1.200" fill="#fff" opacity=".55" /></g>
      <path d="M60 61v5M52 66q8 6 16 0" fill="none" stroke="#0a1330" strokeWidth="2" strokeLinecap="round" /><path d="M56 68q4 5 8 0q-4-1-8 0z" fill="#ff8aa2" />
    </g>
  </>;
}

/* ───────────── 3. Пингвин-вратарь ───────────── */
function Penguin({ c1, c2, g }: P) {
  const { body } = fur(g);
  return <>
    <defs>
      <linearGradient id={g + 'pd'} x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stopColor="#33488a" /><stop offset=".6" stopColor="#16255a" /><stop offset="1" stopColor="#070d28" /></linearGradient>
      <linearGradient id={g + 'pb'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#c6d3f0" /></linearGradient>
      <linearGradient id={g + 'po'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffcf5a" /><stop offset="1" stopColor="#ef8a1e" /></linearGradient>
      <linearGradient id={g + 'py'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#ffb52e" stopOpacity="0" /></linearGradient>
    </defs>
    <g className="ca-puck"><ellipse cx="22" cy="40" rx="6" ry="2.400" fill="#02050f" /><ellipse cx="22" cy="38.800" rx="6" ry="2.400" fill="#2a3a78" /><ellipse cx="21" cy="38.300" rx="3.400" ry="1" fill="#fff" opacity=".4" /></g>
    <g className="ca-torso">
      <path d="M28 108Q18 70 42 48Q60 36 78 48Q102 70 92 108Z" fill={`url(#${g}pd)`} />
      <path d="M40 108Q32 76 60 58Q88 76 80 108Z" fill={`url(#${g}pb)`} />
      <path d="M44 66Q60 54 76 66Q60 76 44 66Z" fill={`url(#${g}py)`} />
      <path d="M80 108Q88 76 60 58Q84 82 74 108Z" fill="#8ea3d6" opacity=".3" />
      <path d="M50 84q10 5 20 0M48 94q12 6 24 0" stroke="#b4c4e6" strokeWidth="1.400" fill="none" opacity=".7" strokeLinecap="round" />
    </g>
    {/* goalie pads and feet */}
    <g><ellipse cx="45" cy="112" rx="13" ry="4.500" fill={`url(#${g}po)`} /><ellipse cx="75" cy="112" rx="13" ry="4.500" fill={`url(#${g}po)`} />
      <rect x="35" y="92" width="20" height="17" rx="5" fill={body} /><rect x="65" y="92" width="20" height="17" rx="5" fill={body} />
      <path d="M35 98h20M35 103h20M65 98h20M65 103h20" stroke="#fff" strokeWidth="1.800" opacity=".8" /><rect x="37" y="93.500" width="5" height="14" rx="2.500" fill="#fff" opacity=".3" /><rect x="67" y="93.500" width="5" height="14" rx="2.500" fill="#fff" opacity=".3" />
      <path d="M35 95h20M65 95h20" stroke="#0a1330" strokeWidth="1.600" opacity=".5" /></g>
    <g className="ca-wing-l"><path d="M34 62Q12 72 14 100Q18 104 24 98Q34 86 40 72Z" fill={`url(#${g}pd)`} /><path d="M16 96q8-4 14-18" stroke="#6f86c8" strokeWidth="1.600" fill="none" opacity=".7" /><rect x="6" y="90" width="18" height="16" rx="5" fill={body} transform="rotate(-14 15 98)" /><rect x="8" y="92" width="14" height="4" rx="2" fill="#fff" opacity=".5" transform="rotate(-14 15 98)" /></g>
    <g className="ca-glove-r"><path d="M86 62Q108 72 106 98Q102 102 96 96Q86 84 80 72Z" fill={`url(#${g}pd)`} /><ellipse cx="102" cy="92" rx="13" ry="12" fill={body} /><ellipse cx="102" cy="92" rx="9" ry="8.400" fill="#fff" opacity=".2" /><path d="M94 88q8 6 16 0M94 94q8 6 16 0" stroke="#fff" strokeWidth="1.800" fill="none" opacity=".75" /><path d="M96 82q6-4 12 0" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" /></g>
    <g className="ca-fx ca-flash"><circle cx="96" cy="66" r="14" fill="#fff" opacity=".9" /><circle cx="96" cy="66" r="22" fill="#9fd6ff" opacity=".35" /></g>
    <g className="ca-fx ca-stars" fill="#fff3b0"><path d="M80 50l1.400 3.400 3.400 1.400-3.400 1.400L80 60l-1.400-3.800-3.400-1.400 3.400-1.400z" /><path d="M110 56l1.200 3 3 1.200-3 1.200-1.200 3-1.200-3-3-1.200 3-1.200z" /><path d="M104 40l1 2.600 2.600 1-2.600 1-1 2.600-1-2.600-2.600-1 2.600-1z" /></g>
    <g className="ca-head">
      <ellipse cx="60" cy="38" rx="25" ry="23" fill={`url(#${g}pd)`} />
      <path d="M36 40Q38 56 60 58Q82 56 84 40Q74 52 60 52Q46 52 36 40Z" fill={`url(#${g}pb)`} />
      <ellipse cx="45" cy="42" rx="9" ry="10" fill="#fff" /><ellipse cx="75" cy="42" rx="9" ry="10" fill="#fff" />
      <path d="M33 36Q36 14 60 14Q84 14 87 36Q74 26 60 26Q46 26 33 36Z" fill="#f3f7ff" /><path d="M33 36Q36 14 60 14Q84 14 87 36" fill="none" stroke="#b9c8ea" strokeWidth="1.600" />
      <path d="M56 14h8v12h-8z" fill={body} /><path d="M45 16h4v9h-4zM71 16h4v9h-4z" fill={body} opacity=".7" />
      <Eye x={46} y={42} rx={5} ry={5.600} iris="#3d63c8" /><Eye x={74} y={42} rx={5} ry={5.600} iris="#3d63c8" />
      <path d="M38 34q8-5 14 0M68 34q6-5 14 0" stroke="#16255a" strokeWidth="2.200" fill="none" strokeLinecap="round" />
      <path d="M52 47Q60 42 68 47Q66 56 60 60Q54 56 52 47Z" fill={`url(#${g}po)`} /><path d="M52 47Q60 42 68 47Q60 50 52 47Z" fill="#fff" opacity=".45" /><path d="M54 52q6 2 12 0" stroke="#b2560e" strokeWidth="1.200" fill="none" />
      <ellipse cx="38" cy="50" rx="4" ry="2.600" fill="#ff9fb4" opacity=".4" /><ellipse cx="82" cy="50" rx="4" ry="2.600" fill="#ff9fb4" opacity=".4" />
    </g>
  </>;
}

/* ───────────── 4. Белый волк ───────────── */
function Wolf({ c1, c2, g }: P) {
  const { body } = fur(g);
  return <>
    <defs>
      <linearGradient id={g + 'wf'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#e3ebfa" /><stop offset="1" stopColor="#a9bbe0" /></linearGradient>
      <linearGradient id={g + 'wg'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9d4ee" /><stop offset="1" stopColor="#7f92c4" /></linearGradient>
    </defs>
    <g className="ca-fx ca-moon"><circle cx="96" cy="18" r="22" fill="#9fd6ff" opacity=".18" /><circle cx="96" cy="18" r="13" fill="#eaf3ff" /><circle cx="91" cy="15" r="2.400" fill="#c4d1ee" opacity=".7" /><circle cx="100" cy="22" r="1.600" fill="#c4d1ee" opacity=".6" /></g>
    <g className="ca-fx ca-snow" fill="#eaf3ff"><circle cx="18" cy="30" r="1.600" /><circle cx="30" cy="12" r="1.200" /><circle cx="12" cy="60" r="1.400" /><circle cx="108" cy="50" r="1.200" /><circle cx="86" cy="4" r="1.400" /><circle cx="22" cy="86" r="1.200" /></g>
    <g className="ca-fx ca-breath" fill="#fff"><circle cx="40" cy="48" r="3.200" /><circle cx="34" cy="43" r="2.200" /><circle cx="30" cy="37" r="1.400" /></g>
    <g className="ca-tail"><path d="M82 108Q112 106 112 78Q112 64 102 58Q108 74 98 88Q92 96 78 98Z" fill={`url(#${g}wf)`} /><path d="M112 78Q112 64 102 58Q108 74 98 88Q104 90 112 78Z" fill="#8ea3d6" opacity=".35" /><path d="M110 72q-4-6-8-12" stroke="#fff" strokeWidth="2" opacity=".7" fill="none" strokeLinecap="round" /><path d="M96 96q10-2 14-14" stroke="#9fb2dd" strokeWidth="1.400" fill="none" opacity=".7" /></g>
    <g className="ca-torso">
      <path d="M26 112Q20 80 42 68H78Q100 80 94 112Z" fill={`url(#${g}wf)`} />
      <path d="M94 112Q100 80 78 68Q94 84 88 112Z" fill="#8ea3d6" opacity=".35" />
      <path d="M36 74l6 12 5-9 7 14 6-13 6 13 7-14 5 9 6-12-8-4H44z" fill="#fff" /><path d="M42 86l5-9 7 14 6-13" fill="none" stroke="#b4c4e6" strokeWidth="1.200" opacity=".8" />
    </g>
    <g><path d="M38 90h16v22H36Q34 100 38 90Z" fill={`url(#${g}wf)`} /><path d="M66 90h16q4 10 2 22H66Z" fill={`url(#${g}wf)`} />
      <path d="M40 112v-7M45 112v-8M50 112v-7M70 112v-7M75 112v-8M80 112v-7" stroke="#9fb2dd" strokeWidth="1.500" strokeLinecap="round" /><path d="M54 90v22M66 90v22" stroke="#b4c4e6" strokeWidth="1" opacity=".6" /></g>
    {/* collar */}
    <g><path d="M38 72Q60 84 82 72V79Q60 91 38 79Z" fill={body} /><path d="M38 72Q60 84 82 72V74.500Q60 86.500 38 74.500Z" fill="#fff" opacity=".35" /><circle cx="60" cy="88" r="4.600" fill={GOLD} stroke={GOLD2} strokeWidth="1.200" /><path d="M58 87.200l2 -2 2 2-2 3.600z" fill="#7a5412" /></g>
    <g className="ca-waves" fill="none" stroke="#9fd6ff" strokeLinecap="round"><path d="M42 12q18-10 36 0" strokeWidth="2.400" /><path d="M34 6q26-16 52 0" strokeWidth="2" opacity=".7" /><path d="M26 0q34-22 68 0" strokeWidth="1.600" opacity=".45" /></g>
    <g className="ca-head">
      <g className="ca-ear-l"><path d="M34 40L28 8Q42 10 54 28Z" fill={`url(#${g}wf)`} /><path d="M36 34L33 14Q42 17 49 29Z" fill="#b4c4e6" /><path d="M38 30L36 20Q41 23 45 29Z" fill="#7f92c4" opacity=".7" /></g>
      <g className="ca-ear-r"><path d="M86 40L92 8Q78 10 66 28Z" fill={`url(#${g}wf)`} /><path d="M84 34L87 14Q78 17 71 29Z" fill="#b4c4e6" /><path d="M82 30L84 20Q79 23 75 29Z" fill="#7f92c4" opacity=".7" /></g>
      <path d="M60 22Q34 22 28 46L22 56L32 56L26 66L38 62L40 72L50 66Q60 72 70 66L80 72L82 62L94 66L88 56L98 56L92 46Q86 22 60 22Z" fill={`url(#${g}wf)`} />
      <path d="M92 46Q86 22 60 22Q82 30 86 54L88 56L98 56Z" fill="#8ea3d6" opacity=".25" />
      <path d="M60 24v14M52 26l3 11M68 26l-3 11M44 30l5 9M76 30l-5 9" stroke="#b4c4e6" strokeWidth="1.600" strokeLinecap="round" opacity=".9" />
      <path d="M44 36Q60 26 76 36" fill="none" stroke="#9fb2dd" strokeWidth="1.400" opacity=".6" />
      <path d="M50 52Q60 46 70 52L66 72Q60 76 54 72Z" fill="#fff" /><path d="M56 70Q60 74 64 70" fill="none" stroke="#b4c4e6" strokeWidth="1.200" />
      <Eye x={44} y={46} rx={6.200} ry={5} iris="#8fe4ff" tilt={14} /><Eye x={76} y={46} rx={6.200} ry={5} iris="#8fe4ff" tilt={-14} />
      <path d="M36 40Q44 34 52 41M84 40Q76 34 68 41" stroke="#7f92c4" strokeWidth="2.600" fill="none" strokeLinecap="round" />
      <path d="M53 58Q60 53 67 58Q66 66 60 68Q54 66 53 58Z" fill="#0a1330" /><ellipse cx="57.500" cy="57.600" rx="3" ry="1.200" fill="#fff" opacity=".6" />
      <path d="M60 68v4M54 74q6 4 12 0" stroke="#0a1330" strokeWidth="1.800" fill="none" strokeLinecap="round" />
      <g className="ca-whiskers" stroke="#c4d1ee" strokeWidth="1" strokeLinecap="round" opacity=".9"><path d="M48 62l-12-2M48 65l-12 3M72 62l12-2M72 65l12 3" /></g>
    </g>
  </>;
}

/* ───────────── 5. Конь ───────────── */
function Horse({ g }: P) {
  const { body } = fur(g);
  return <>
    <defs>
      <linearGradient id={g + 'hf'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#e8eefb" /><stop offset="1" stopColor="#b3c2e4" /></linearGradient>
      <linearGradient id={g + 'hm'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6fa0ff" /><stop offset=".5" stopColor="#2f69e5" /><stop offset="1" stopColor="#123998" /></linearGradient>
      <linearGradient id={g + 'hh'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b4668" /><stop offset="1" stopColor="#0d1430" /></linearGradient>
    </defs>
    <g className="ca-fx ca-dust" fill="#dfe8fb"><circle cx="34" cy="112" r="4" opacity=".8" /><circle cx="26" cy="108" r="3" opacity=".7" /><circle cx="42" cy="115" r="2.600" opacity=".6" /><circle cx="88" cy="113" r="3.400" opacity=".7" /><circle cx="96" cy="109" r="2.400" opacity=".6" /></g>
    <g className="ca-tail"><path d="M86 90Q112 92 108 114Q100 104 96 110Q98 96 80 98Z" fill={`url(#${g}hm)`} /><path d="M92 96Q104 98 104 110M96 94Q108 100 106 108" stroke="#cfe0ff" strokeWidth="1.200" fill="none" opacity=".75" strokeLinecap="round" /></g>
    <g className="ca-torso">
      <path d="M26 112Q20 84 40 72H80Q100 84 94 112Z" fill={`url(#${g}hf)`} />
      <path d="M94 112Q100 84 80 72Q96 88 88 112Z" fill="#8ea3d6" opacity=".35" />
      <path d="M30 88Q60 100 90 88V99Q60 112 30 99Z" fill={body} /><path d="M30 88Q60 100 90 88V91Q60 103 30 91Z" fill="#fff" opacity=".35" />
      <path d="M36 94v11M46 98v11M56 100v11M66 100v11M76 98v11M85 94v10" stroke="#fff" strokeWidth="2" opacity=".6" /><circle cx="60" cy="95" r="5" fill={GOLD} stroke={GOLD2} strokeWidth="1.200" /><text x="60" y="97.600" fontSize="6.400" fontWeight="900" textAnchor="middle" fill="#4a3200" fontFamily="Oswald, sans-serif">A</text>
    </g>
    <g><path d="M38 96h14v13H38z" fill={`url(#${g}hf)`} /><path d="M68 96h14v13H68z" fill={`url(#${g}hf)`} /><path d="M38 100h14M68 100h14" stroke="#b4c4e6" strokeWidth="1.200" opacity=".8" />
      <g className="ca-hoof-l"><path d="M37 107h16l1.500 5h-19z" fill={`url(#${g}hh)`} /><path d="M39 108h6" stroke="#fff" strokeWidth="1.200" opacity=".4" strokeLinecap="round" /></g>
      <g className="ca-hoof-r"><path d="M67 107h16l1.500 5h-19z" fill={`url(#${g}hh)`} /><path d="M69 108h6" stroke="#fff" strokeWidth="1.200" opacity=".4" strokeLinecap="round" /></g></g>
    <path d="M44 56h32l6 22H38z" fill={`url(#${g}hf)`} />
    <g className="ca-mane"><path d="M36 22Q22 38 24 62Q26 76 36 84Q32 68 38 54Q30 50 34 36Z" fill={`url(#${g}hm)`} /><path d="M30 38Q26 52 30 70M34 46Q32 60 36 76" stroke="#cfe0ff" strokeWidth="1.200" fill="none" opacity=".7" strokeLinecap="round" />
      <path d="M84 22Q98 38 96 62Q94 76 84 84Q88 68 82 54Q90 50 86 36Z" fill={`url(#${g}hm)`} /><path d="M90 38Q94 52 90 70M86 46Q88 60 84 76" stroke="#cfe0ff" strokeWidth="1.200" fill="none" opacity=".7" strokeLinecap="round" /></g>
    <g className="ca-head"><g transform="translate(60 10) scale(.9 1.16) translate(-60 -10)">
      <g className="ca-ear-l"><path d="M42 24L38 4Q50 8 56 22Z" fill={`url(#${g}hf)`} /><path d="M43 21L41 10Q48 13 52 21Z" fill="#ffb4c6" opacity=".75" /></g>
      <g className="ca-ear-r"><path d="M78 24L82 4Q70 8 64 22Z" fill={`url(#${g}hf)`} /><path d="M77 21L79 10Q72 13 68 21Z" fill="#ffb4c6" opacity=".75" /></g>
      <path d="M40 24Q60 12 80 24Q84 42 78 54Q82 66 72 72Q60 78 48 72Q38 66 42 54Q36 42 40 24Z" fill={`url(#${g}hf)`} />
      <path d="M80 24Q84 42 78 54Q82 66 72 72Q60 78 66 70Q80 52 74 30Z" fill="#8ea3d6" opacity=".28" />
      <path d="M52 20Q60 10 68 20Q64 30 60 42Q56 30 52 20Z" fill={`url(#${g}hm)`} /><path d="M56 22Q60 16 64 22M58 28Q60 24 62 28" stroke="#cfe0ff" strokeWidth="1.200" fill="none" opacity=".8" />
      <path d="M56 28Q60 52 56 62M64 28Q60 52 64 62" stroke="#c4d1ee" strokeWidth="1" opacity=".5" fill="none" />
      <Eye x={46} y={42} rx={5} ry={5.800} iris="#9a6a3c" /><Eye x={74} y={42} rx={5} ry={5.800} iris="#9a6a3c" />
      <path d="M39 35Q46 30 53 36M81 35Q74 30 67 36" stroke="#b4c4e6" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="64" rx="13" ry="9" fill="#efe9f4" /><ellipse cx="60" cy="66" rx="11" ry="6.600" fill="#dcd2e4" />
      <ellipse cx="54.600" cy="65" rx="2.400" ry="3.200" fill="#2b2140" transform="rotate(-14 54.600 65)" /><ellipse cx="65.400" cy="65" rx="2.400" ry="3.200" fill="#2b2140" transform="rotate(14 65.400 65)" />
      <path d="M54 72q6 3 12 0" stroke="#8a7a9a" strokeWidth="1.400" fill="none" strokeLinecap="round" />
      <path d="M44 56Q60 62 76 56" fill="none" stroke={GOLD} strokeWidth="2.600" strokeLinecap="round" /><circle cx="44" cy="56" r="2.400" fill={GOLD2} /><circle cx="76" cy="56" r="2.400" fill={GOLD2} />
      <path d="M44 56Q40 44 46 30M76 56Q80 44 74 30" fill="none" stroke={GOLD} strokeWidth="1.600" opacity=".85" /><path d="M44 30Q60 25 76 30" fill="none" stroke={GOLD} strokeWidth="1.800" opacity=".85" />
      <g className="ca-breath" fill="#fff" opacity="0"><circle cx="50" cy="76" r="3" /><circle cx="46" cy="80" r="2" /><circle cx="70" cy="76" r="3" /><circle cx="74" cy="80" r="2" /></g></g>
    </g>
  </>;
}

/* ───────────── 6. Снеговик ───────────── */
function Snowman({ g }: P) {
  const { body } = fur(g);
  return <>
    <defs>
      <radialGradient id={g + 'sn'} cx=".35" cy=".28" r=".85"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#e9f1ff" /><stop offset="1" stopColor="#a9bde6" /></radialGradient>
      <linearGradient id={g + 'sc'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb457" /><stop offset="1" stopColor="#e9631a" /></linearGradient>
      <linearGradient id={g + 'sw'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8a5a30" /><stop offset="1" stopColor="#4d2f16" /></linearGradient>
    </defs>
    <g className="ca-arm-l"><path d="M46 62Q30 58 14 44" stroke={`url(#${g}sw)`} strokeWidth="3.600" fill="none" strokeLinecap="round" /><path d="M26 54l-9 1M20 48l-1-8M16 45l-7-4" stroke="#4d2f16" strokeWidth="2" strokeLinecap="round" /><path d="M46 62Q30 58 14 44" stroke="#c99a68" strokeWidth="1" fill="none" opacity=".6" strokeLinecap="round" /></g>
    <g className="ca-arm-r"><path d="M74 62Q90 58 106 44" stroke={`url(#${g}sw)`} strokeWidth="3.600" fill="none" strokeLinecap="round" /><path d="M94 54l9 1M100 48l1-8M104 45l7-4" stroke="#4d2f16" strokeWidth="2" strokeLinecap="round" /><path d="M74 62Q90 58 106 44" stroke="#c99a68" strokeWidth="1" fill="none" opacity=".6" strokeLinecap="round" /></g>
    <g className="ca-torso">
      <ellipse cx="60" cy="90" rx="25" ry="22" fill={`url(#${g}sn)`} /><ellipse cx="60" cy="62" rx="19" ry="17" fill={`url(#${g}sn)`} />
      <path d="M78 66Q84 80 76 92Q70 108 52 110Q80 108 84 90Q88 74 78 66Z" fill="#8ea3d6" opacity=".3" />
      <path d="M34 106q6 5 14 3M72 109q8 1 14-4" stroke="#c4d1ee" strokeWidth="1.600" fill="none" strokeLinecap="round" opacity=".8" />
      <g fill="#0f1530"><circle cx="60" cy="74" r="3.200" /><circle cx="60" cy="88" r="3.600" /><circle cx="60" cy="102" r="4" /></g><g fill="#fff" opacity=".6"><circle cx="59" cy="73" r="1" /><circle cx="59" cy="87" r="1.100" /><circle cx="59" cy="101" r="1.200" /></g>
    </g>
    <g className="ca-scarf"><path d="M42 50Q60 62 78 50V58Q60 70 42 58Z" fill={body} /><path d="M42 50Q60 62 78 50V52.500Q60 64.500 42 52.500Z" fill="#fff" opacity=".35" /><path d="M48 55v8M56 58v8M64 58v8M72 55v8" stroke="#fff" strokeWidth="2" opacity=".65" />
      <path d="M70 58l8 22q4 2 8-1l-6-22z" fill={body} /><path d="M73 66l7 12M77 62l7 12" stroke="#fff" strokeWidth="1.800" opacity=".65" /><path d="M78 80l-1 5M82 80.500l-1 5M86 79l-1 5" stroke="#fff" strokeWidth="1.600" strokeLinecap="round" opacity=".8" /></g>
    <g className="ca-head">
      <circle cx="60" cy="36" r="17" fill={`url(#${g}sn)`} /><path d="M72 26Q80 36 72 48Q66 54 56 52Q74 50 76 36Z" fill="#8ea3d6" opacity=".3" />
      <g className="ca-eye"><circle cx="53" cy="33" r="3.600" fill="#0b1026" /><circle cx="67" cy="33" r="3.600" fill="#0b1026" /><circle cx="51.800" cy="31.800" r="1.200" fill="#fff" /><circle cx="65.800" cy="31.800" r="1.200" fill="#fff" /></g>
      <path d="M48 28q4-3 8-1M64 27q4-2 8 1" stroke="#8ea3d6" strokeWidth="1.600" fill="none" strokeLinecap="round" />
      <g className="ca-nose"><path d="M58 36Q74 34 82 41Q70 45 58 41Z" fill={`url(#${g}sc)`} /><path d="M58 36Q74 34 82 41Q70 38 58 38Z" fill="#fff" opacity=".4" /><path d="M64 38l1 4M70 38l.8 4" stroke="#b44010" strokeWidth="1" opacity=".6" /></g>
      <g fill="#0b1026"><circle cx="49" cy="43" r="1.400" /><circle cx="53" cy="46" r="1.400" /><circle cx="58" cy="47.400" r="1.400" /><circle cx="63" cy="46.600" r="1.400" /><circle cx="67" cy="44" r="1.400" /></g>
      <ellipse cx="45" cy="41" rx="3.600" ry="2.400" fill="#ff9fb4" opacity=".5" /><ellipse cx="75" cy="41" rx="3.600" ry="2.400" fill="#ff9fb4" opacity=".5" />
      <g className="ca-hat"><ellipse cx="60" cy="22" rx="22" ry="4.600" fill="#0a1330" /><ellipse cx="60" cy="21" rx="22" ry="4.200" fill={`url(#${g}d)`} />
        <path d="M44 21L46 4Q60 0 74 4L76 21Q60 26 44 21Z" fill={`url(#${g}d)`} /><path d="M44.500 17Q60 22 75.500 17L76 21Q60 26 44 21Z" fill={body} /><path d="M45 18.500Q60 23.500 75 18.500" stroke="#fff" strokeWidth="1" opacity=".5" fill="none" />
        <rect x="56.500" y="18.500" width="7" height="5" rx="1.200" fill={GOLD} /><path d="M50 6Q60 3 70 6" stroke="#fff" strokeWidth="1.400" opacity=".35" fill="none" strokeLinecap="round" /></g>
    </g>
    <g className="ca-fx ca-flakes" fill="#eaf3ff"><circle cx="60" cy="14" r="1.800" /><circle cx="60" cy="14" r="1.400" /><circle cx="60" cy="14" r="1.600" /><circle cx="60" cy="14" r="1.200" /><circle cx="60" cy="14" r="1.500" /><circle cx="60" cy="14" r="1.300" /></g>
    <g className="ca-snowfall" fill="#eaf3ff"><circle cx="20" cy="20" r="1.600" /><circle cx="100" cy="24" r="1.400" /><circle cx="12" cy="64" r="1.200" /><circle cx="108" cy="70" r="1.600" /><circle cx="30" cy="8" r="1.200" /><circle cx="92" cy="10" r="1.400" /></g>
  </>;
}

/* ───────────── 7. Зубр ───────────── */
function Bison({ g }: P) {
  const { body } = fur(g);
  return <>
    <defs>
      <linearGradient id={g + 'xf'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#8a5a34" /><stop offset=".55" stopColor="#5a3820" /><stop offset="1" stopColor="#2c1a0e" /></linearGradient>
      <linearGradient id={g + 'xl'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#c89864" /><stop offset="1" stopColor="#8a5c34" /></linearGradient>
      <linearGradient id={g + 'xh'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2e6cc" /><stop offset=".7" stopColor="#bfa87c" /><stop offset="1" stopColor="#1c1410" /></linearGradient>
    </defs>
    <g className="ca-fx ca-speed" stroke="#e0c8a8" strokeLinecap="round" fill="none"><path d="M2 70h26" strokeWidth="2.600" /><path d="M-2 84h22" strokeWidth="2" opacity=".7" /><path d="M6 98h20" strokeWidth="1.600" opacity=".5" /></g>
    <g className="ca-fx ca-dust" fill="#dfd2c0"><circle cx="34" cy="112" r="4" opacity=".8" /><circle cx="26" cy="108" r="3" opacity=".7" /><circle cx="44" cy="115" r="2.600" opacity=".6" /></g>
    <g className="ca-fx ca-cracks" stroke="#9fd6ff" strokeWidth="1.400" strokeLinecap="round" fill="none"><path d="M40 115l-8 3M38 116l-4 5M86 115l8 3M88 116l4 5" /></g>
    <g className="ca-tail"><path d="M100 96Q112 100 110 112Q106 108 104 112Q102 104 96 102Z" fill={`url(#${g}xf)`} /><path d="M108 108l2 8-5-4z" fill="#2c1a0e" /></g>
    <g className="ca-torso">
      <path d="M12 112Q4 70 32 50Q60 36 88 50Q116 70 108 112Z" fill={`url(#${g}xf)`} />
      <path d="M12 112L8 104L14 100L8 92L16 90L10 80L20 80L16 70L26 72L24 62L34 66L34 56L44 62L48 52L56 60L64 50L70 60L78 52L82 62L90 56L88 66L98 62L96 72L106 70L100 80L110 82L104 90L112 94L106 102L110 112Z" fill={`url(#${g}xf)`} />
      <path d="M88 50Q116 70 108 112Q112 80 96 62Z" fill="#000" opacity=".22" />
      <path d="M22 98l5 8M30 94l4 10M92 98l-5 8M84 94l-4 10M40 84q4 6 2 12M80 84q-4 6-2 12" stroke="#a87a50" strokeWidth="1.600" strokeLinecap="round" fill="none" opacity=".55" />
      <path d="M30 78Q60 94 90 78V90Q60 106 30 90Z" fill={body} /><path d="M30 78Q60 94 90 78V81Q60 97 30 81Z" fill="#fff" opacity=".3" />
      <path d="M38 84v10M48 89v10M58 91v10M68 89v10M78 85v10" stroke="#fff" strokeWidth="2" opacity=".6" /><circle cx="60" cy="96" r="5.400" fill={GOLD} stroke={GOLD2} strokeWidth="1.200" /><text x="60" y="98.800" fontSize="7" fontWeight="900" textAnchor="middle" fill="#4a3200" fontFamily="Oswald, sans-serif">A</text>
    </g>
    <g><rect x="35" y="94" width="16" height="17" rx="6" fill={`url(#${g}xf)`} /><rect x="69" y="94" width="16" height="17" rx="6" fill={`url(#${g}xf)`} /><path d="M39 98v10M44 97v12M47 99v9M73 98v10M78 97v12M81 99v9" stroke="#a87a50" strokeWidth="1.400" strokeLinecap="round" opacity=".5" /><path d="M33 108q4 6 19 4v-4zM68 108q4 6 19 4v-4z" fill={`url(#${g}xf)`} />
      <path d="M36 110h16l1 3H35zM70 110h16l1 3H69z" fill="#1c1410" /></g>
    <g className="ca-head">
      <g className="ca-horn-l"><path d="M38 34Q16 32 10 8Q20 12 28 20Q36 26 44 28Z" fill={`url(#${g}xh)`} /><path d="M12 12Q22 16 30 24" stroke="#fff" strokeWidth="1.200" opacity=".5" fill="none" /></g>
      <g className="ca-horn-r"><path d="M82 34Q104 32 110 8Q100 12 92 20Q84 26 76 28Z" fill={`url(#${g}xh)`} /><path d="M108 12Q98 16 90 24" stroke="#fff" strokeWidth="1.200" opacity=".5" fill="none" /></g>
      <g className="ca-ear-l"><ellipse cx="29" cy="42" rx="9" ry="5" fill={`url(#${g}xf)`} transform="rotate(24 29 42)" /><ellipse cx="29" cy="42" rx="5" ry="2.600" fill="#c68a74" transform="rotate(24 29 42)" opacity=".7" /></g>
      <g className="ca-ear-r"><ellipse cx="91" cy="42" rx="9" ry="5" fill={`url(#${g}xf)`} transform="rotate(-24 91 42)" /><ellipse cx="91" cy="42" rx="5" ry="2.600" fill="#c68a74" transform="rotate(-24 91 42)" opacity=".7" /></g>
      <path d="M32 40Q32 16 60 16Q88 16 88 40Q92 58 80 72Q70 84 60 84Q50 84 40 72Q28 58 32 40Z" fill={`url(#${g}xf)`} />
      <path d="M88 40Q92 58 80 72Q70 84 60 84Q78 74 84 52Z" fill="#000" opacity=".22" />
      <path d="M44 74l-2 14 6-8 2 12 6-10 4 12 4-12 6 10 2-12 6 8-2-14Z" fill={`url(#${g}xf)`} />
      <path d="M42 18Q50 6 60 14Q70 6 78 18Q70 22 60 24Q50 22 42 18Z" fill="#2c1a0e" /><path d="M46 16Q52 10 58 16M62 16Q68 10 74 16" stroke="#7a5030" strokeWidth="1.600" fill="none" strokeLinecap="round" />
      <path d="M42 28q4 10 2 20M50 26q2 8 0 16M70 26q-2 8 0 16M78 28q-4 10-2 20" stroke="#a87a50" strokeWidth="1.400" strokeLinecap="round" fill="none" opacity=".5" />
      <ellipse cx="60" cy="66" rx="17" ry="12" fill={`url(#${g}xl)`} /><ellipse cx="60" cy="68" rx="14" ry="8" fill="#a8764a" />
      <Eye x={45} y={44} rx={4.200} ry={4.600} iris="#d98a2a" dark="#1c1410" /><Eye x={75} y={44} rx={4.200} ry={4.600} iris="#d98a2a" dark="#1c1410" />
      <path d="M37 38Q45 33 53 40M83 38Q75 33 67 40" stroke="#1c1410" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="53" cy="66" rx="3" ry="3.800" fill="#2a1a22" /><ellipse cx="67" cy="66" rx="3" ry="3.800" fill="#2a1a22" /><ellipse cx="52" cy="64.600" rx="1" ry="1.200" fill="#fff" opacity=".4" />
      <path d="M60 70v3M54 76q6 3 12 0" stroke="#3a2214" strokeWidth="1.600" fill="none" strokeLinecap="round" />
      <path d="M56 74a4 4 0 1 0 8 0" fill="none" stroke={GOLD} strokeWidth="2" opacity="0" />
      <g className="ca-steam" fill="#fff" opacity="0"><circle cx="48" cy="72" r="3" /><circle cx="44" cy="76" r="2.200" /><circle cx="72" cy="72" r="3" /><circle cx="76" cy="76" r="2.200" /></g>
    </g>
  </>;
}

/* ───────────── 8. Мамонт ───────────── */
function Mammoth({ g }: P) {
  const { body } = fur(g);
  return <>
    <defs>
      <linearGradient id={g + 'mf'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#c07c46" /><stop offset=".55" stopColor="#8a5028" /><stop offset="1" stopColor="#4a2a14" /></linearGradient>
      <linearGradient id={g + 'ml'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#e0a468" /><stop offset="1" stopColor="#a8683a" /></linearGradient>
      <linearGradient id={g + 'mt'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fffbea" /><stop offset=".6" stopColor="#ecdcae" /><stop offset="1" stopColor="#b79c68" /></linearGradient>
    </defs>
    <g className="ca-tail"><path d="M100 98Q112 102 110 114Q106 110 104 114Q102 106 96 104Z" fill={`url(#${g}mf)`} /></g>
    <g className="ca-fx ca-snowshake" fill="#eaf3ff"><circle cx="20" cy="70" r="1.600" /><circle cx="30" cy="60" r="1.300" /><circle cx="100" cy="70" r="1.600" /><circle cx="90" cy="60" r="1.300" /><circle cx="60" cy="20" r="1.400" /><circle cx="44" cy="26" r="1.200" /><circle cx="76" cy="26" r="1.200" /></g>
    <g className="ca-fx ca-glint" fill="#fff"><path d="M24 84l1.400 3.400 3.400 1.400-3.400 1.400L24 94l-1.400-3.800-3.400-1.400 3.400-1.400z" /><path d="M96 84l1.400 3.400 3.400 1.400-3.400 1.400L96 94l-1.400-3.800-3.400-1.400 3.400-1.400z" /></g>
    <g className="ca-torso">
      <path d="M14 112Q8 72 38 56H82Q112 72 106 112Z" fill={`url(#${g}mf)`} />
      <path d="M14 112L10 104L16 100L12 92L19 90L16 80L24 82L24 70L32 74L36 62L44 68L52 58H68L76 68L84 62L88 74L96 70L96 82L104 80L101 90L108 92L104 100L110 104L106 112Z" fill={`url(#${g}mf)`} />
      <path d="M82 56Q112 72 106 112Q112 80 94 64Z" fill="#000" opacity=".22" />
      <path d="M24 100l4 8M32 96l3 10M96 100l-4 8M88 96l-3 10M42 86q4 8 2 16M78 86q-4 8-2 16" stroke="#e0a468" strokeWidth="1.600" fill="none" strokeLinecap="round" opacity=".5" />
      <path d="M40 82Q60 92 80 82V96Q60 108 40 96Z" fill={body} /><path d="M40 82Q60 92 80 82V85Q60 95 40 85Z" fill="#fff" opacity=".32" /><path d="M46 88v8M54 91v8M62 92v8M70 91v8M76 88v8" stroke="#fff" strokeWidth="1.800" opacity=".6" /><circle cx="60" cy="96" r="4.800" fill={GOLD} stroke={GOLD2} strokeWidth="1.200" />
    </g>
    <g><path d="M34 98h16v12H34z" fill={`url(#${g}ml)`} /><path d="M70 98h16v12H70z" fill={`url(#${g}ml)`} /><path d="M32 108q4 5 20 4v-4zM68 108q4 5 20 4v-4z" fill={`url(#${g}mf)`} />
      <path d="M36 110v3M41 110v3.500M46 110v3M74 110v3M79 110v3.500M84 110v3" stroke="#fffbea" strokeWidth="2.400" strokeLinecap="round" /></g>
    <g className="ca-head">
      <g className="ca-ear-l"><path d="M30 34Q10 34 10 54Q12 70 28 66Q36 60 36 44Z" fill={`url(#${g}mf)`} /><path d="M29 40Q16 41 16 54Q18 62 28 60Q32 54 32 46Z" fill="#c9806a" opacity=".6" /></g>
      <g className="ca-ear-r"><path d="M90 34Q110 34 110 54Q108 70 92 66Q84 60 84 44Z" fill={`url(#${g}mf)`} /><path d="M91 40Q104 41 104 54Q102 62 92 60Q88 54 88 46Z" fill="#c9806a" opacity=".6" /></g>
      <path d="M26 52Q22 12 60 10Q98 12 94 52Q96 70 80 76H40Q24 70 26 52Z" fill={`url(#${g}mf)`} />
      <path d="M94 52Q98 30 86 18Q96 40 90 66Q94 70 80 76Q92 66 94 52Z" fill="#000" opacity=".2" />
      <path d="M32 18Q40 -2 52 8Q56 -2 66 8Q78 -2 86 18Q74 12 60 14Q46 12 32 18Z" fill={`url(#${g}mf)`} /><path d="M40 12q6-6 12 0M60 10q6-6 12 0" stroke="#e0a468" strokeWidth="1.400" fill="none" opacity=".7" strokeLinecap="round" />
      <path d="M34 28q6 10 4 22M44 22q4 10 2 22M76 22q-4 10-2 22M86 28q-6 10-4 22" stroke="#e0a468" strokeWidth="1.400" fill="none" opacity=".55" strokeLinecap="round" />
      <Eye x={45} y={42} rx={4.200} ry={4.600} iris="#e0a030" dark="#241208" /><Eye x={75} y={42} rx={4.200} ry={4.600} iris="#e0a030" dark="#241208" />
      <path d="M36 36Q45 29 54 38M84 36Q75 29 66 38" stroke="#4a2a14" strokeWidth="3.200" fill="none" strokeLinecap="round" />
      <g className="ca-tusk-l"><path d="M46 62Q24 64 18 88Q16 102 30 106Q22 92 32 80Q38 72 52 70Z" fill={`url(#${g}mt)`} /><path d="M28 70q-6 6-8 14M32 76q-6 6-7 12" stroke="#b79c68" strokeWidth="1" fill="none" opacity=".8" /><path d="M24 80q-3 8 0 14" stroke="#fff" strokeWidth="1.600" opacity=".7" fill="none" strokeLinecap="round" /></g>
      <g className="ca-tusk-r"><path d="M74 62Q96 64 102 88Q104 102 90 106Q98 92 88 80Q82 72 68 70Z" fill={`url(#${g}mt)`} /><path d="M92 70q6 6 8 14M88 76q6 6 7 12" stroke="#b79c68" strokeWidth="1" fill="none" opacity=".8" /><path d="M96 80q3 8 0 14" stroke="#fff" strokeWidth="1.600" opacity=".7" fill="none" strokeLinecap="round" /></g>
      <g className="ca-trunk"><path d="M52 50Q48 70 56 86Q62 98 76 94Q86 90 82 80Q78 90 70 88Q62 82 66 66L68 50Z" fill={`url(#${g}mf)`} />
        <path d="M54 58q6 3 13 0M53 66q7 3 14 0M54 74q6 3 12 0M58 82q5 3 10 0" stroke="#4a2a14" strokeWidth="1.400" fill="none" opacity=".6" strokeLinecap="round" /><path d="M54 52Q52 70 58 84" stroke="#e0a468" strokeWidth="1.600" fill="none" opacity=".6" strokeLinecap="round" />
        <path d="M76 94q6-2 8-8" stroke="#e0a468" strokeWidth="1.200" fill="none" opacity=".5" strokeLinecap="round" /></g>
      <g className="ca-waves" fill="none" stroke="#f5d9a0" strokeLinecap="round"><path d="M88 74q10-4 14 6" strokeWidth="2.200" /><path d="M92 66q16-6 22 10" strokeWidth="1.800" opacity=".7" /></g>
    </g>
  </>;
}

/* ───────────── 9. Барс ───────────── */
function Leopard({ g }: P) {
  const { body } = fur(g);
  const ros = (x: number, y: number, r = 3.600) => <g key={x + '-' + y}><circle cx={x} cy={y} r={r} fill="#7d8aa6" opacity=".55" /><circle cx={x} cy={y} r={r} fill="none" stroke="#3b4663" strokeWidth="1.600" strokeDasharray="5 2.600" strokeLinecap="round" /></g>;
  return <>
    <defs>
      <linearGradient id={g + 'lf'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#fbfcff" /><stop offset=".55" stopColor="#dfe5f2" /><stop offset="1" stopColor="#a3b0cb" /></linearGradient>
    </defs>
    <g className="ca-fx ca-splash" fill="#eaf3ff"><circle cx="30" cy="112" r="3" /><circle cx="22" cy="106" r="2" /><circle cx="36" cy="116" r="2.200" /><circle cx="90" cy="112" r="3" /><circle cx="98" cy="106" r="2" /><circle cx="84" cy="116" r="2.200" /></g>
    <g className="ca-tail"><path d="M82 108Q114 110 112 78Q110 60 98 54Q104 70 98 84Q94 98 76 98Z" fill={`url(#${g}lf)`} /><path d="M112 78Q110 60 98 54Q104 70 98 84Q108 90 112 78Z" fill="#8ea3d6" opacity=".3" />
      <path d="M104 64q8 2 8 12M98 78q8 2 9 10M92 90q6 2 10 4" stroke="#3b4663" strokeWidth="3.200" fill="none" strokeLinecap="round" opacity=".8" /><path d="M98 54q4 4 6 10" stroke="#1b2238" strokeWidth="4" fill="none" strokeLinecap="round" /></g>
    <g className="ca-torso">
      <path d="M26 112Q20 82 42 70H78Q100 82 94 112Z" fill={`url(#${g}lf)`} />
      <path d="M94 112Q100 82 78 70Q94 86 88 112Z" fill="#8ea3d6" opacity=".35" />
      {[ros(34, 90), ros(44, 80), ros(82, 82), ros(88, 96, 3), ros(30, 102, 3)]}
      <path d="M40 76l6 10 5-8 7 12 6-12 6 8 6-10z" fill="#fff" />
    </g>
    <g><path d="M38 90h15l2 22H36Q34 100 38 90Z" fill={`url(#${g}lf)`} /><path d="M67 90h15q4 10 2 22H65Z" fill={`url(#${g}lf)`} />
      <path d="M41 112v-6M46 112v-7M51 112v-6M69 112v-6M74 112v-7M79 112v-6" stroke="#a3b0cb" strokeWidth="1.500" strokeLinecap="round" /><circle cx="44" cy="97" r="2.600" fill="#7d8aa6" opacity=".55" /><circle cx="76" cy="97" r="2.600" fill="#7d8aa6" opacity=".55" /></g>
    <g><path d="M38 72Q60 84 82 72V79Q60 91 38 79Z" fill={body} /><path d="M38 72Q60 84 82 72V74.500Q60 86.500 38 74.500Z" fill="#fff" opacity=".35" /><path d="M46 78v6M54 81v6M62 82v6M70 81v6M77 78v6" stroke="#fff" strokeWidth="1.600" opacity=".6" /><path d="M56 88l4 6 4-6z" fill={GOLD} stroke={GOLD2} strokeWidth="1" strokeLinejoin="round" /></g>
    <g className="ca-head">
      <g className="ca-ear-l"><circle cx="35" cy="28" r="11" fill="#1b2238" /><circle cx="35" cy="29" r="10" fill={`url(#${g}lf)`} /><circle cx="35" cy="30" r="5.600" fill="#ffb4c6" opacity=".6" /><path d="M28 24q4-5 10-4" stroke="#1b2238" strokeWidth="2.400" fill="none" strokeLinecap="round" /></g>
      <g className="ca-ear-r"><circle cx="85" cy="28" r="11" fill="#1b2238" /><circle cx="85" cy="29" r="10" fill={`url(#${g}lf)`} /><circle cx="85" cy="30" r="5.600" fill="#ffb4c6" opacity=".6" /><path d="M92 24q-4-5-10-4" stroke="#1b2238" strokeWidth="2.400" fill="none" strokeLinecap="round" /></g>
      <path d="M28 48Q26 22 60 22Q94 22 92 48L98 58L90 60L92 68L82 66Q74 76 60 76Q46 76 38 66L28 68L30 60L22 58Z" fill={`url(#${g}lf)`} />
      <path d="M92 48Q94 28 76 24Q88 34 88 52L98 58Z" fill="#8ea3d6" opacity=".25" />
      <g fill="#3b4663" opacity=".75"><circle cx="52" cy="30" r="1.800" /><circle cx="60" cy="27" r="1.800" /><circle cx="68" cy="30" r="1.800" /><circle cx="56" cy="35" r="1.600" /><circle cx="64" cy="35" r="1.600" /><circle cx="36" cy="46" r="1.800" /><circle cx="84" cy="46" r="1.800" /><circle cx="33" cy="54" r="1.600" /><circle cx="87" cy="54" r="1.600" /></g>
      <path d="M32 46q6 6 14 3M88 46q-6 6-14 3" stroke="#3b4663" strokeWidth="2.200" fill="none" strokeLinecap="round" opacity=".8" />
      <path d="M50 54Q60 48 70 54L66 74Q60 78 54 74Z" fill="#fff" />
      <path d="M46 40Q40 40 36 44M74 40Q80 40 84 44" stroke="#1b2238" strokeWidth="2.600" fill="none" strokeLinecap="round" />
      <Eye x={46} y={46} rx={6.400} ry={6.400} iris="#9ae8c8" tilt={6} /><Eye x={74} y={46} rx={6.400} ry={6.400} iris="#9ae8c8" tilt={-6} />
      <path d="M38 38Q46 32 54 39M82 38Q74 32 66 39" stroke="#8ea3d6" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M54 58Q60 54 66 58Q64 65 60 66Q56 65 54 58Z" fill="#ff8aa6" /><ellipse cx="58" cy="57.600" rx="2.200" ry=".9" fill="#fff" opacity=".6" />
      <path d="M60 66v3M54 71q6 4 12 0" stroke="#3b4663" strokeWidth="1.600" fill="none" strokeLinecap="round" />
      <g className="ca-whiskers" stroke="#fff" strokeWidth="1.100" strokeLinecap="round" opacity=".95"><path d="M50 64l-18-3M50 67l-18 3M70 64l18-3M70 67l18 3" /></g>
    </g>
  </>;
}

/* ───────────── 10. Огонёк ───────────── */
function Ember({ c1, c2, g, tinted }: P) {
  const out = tinted ? `url(#${g}b)` : `url(#${g}eo)`;
  return <>
    <defs>
      <linearGradient id={g + 'eo'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9a2e" /><stop offset=".6" stopColor="#f2551c" /><stop offset="1" stopColor="#b81e12" /></linearGradient>
      <linearGradient id={g + 'em'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe27a" /><stop offset="1" stopColor="#ff9a2e" /></linearGradient>
      <radialGradient id={g + 'ec'} cx=".5" cy=".6" r=".6"><stop offset="0" stopColor="#fffbe0" /><stop offset="1" stopColor="#ffd45a" /></radialGradient>
      <radialGradient id={g + 'eg'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor={tinted ? c1 : '#ff8a2e'} stopOpacity=".6" /><stop offset="1" stopColor={tinted ? c1 : '#ff8a2e'} stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse className="ca-glow" cx="60" cy="108" rx="34" ry="9" fill={`url(#${g}eg)`} />
    <ellipse className="ca-fx ca-heatring" cx="60" cy="108" rx="30" ry="8" fill="none" stroke="#ffd45a" strokeWidth="2.400" />
    <g className="ca-fx ca-burst" fill="#ffe27a"><circle cx="40" cy="34" r="2" /><circle cx="50" cy="26" r="1.600" /><circle cx="60" cy="18" r="2.200" /><circle cx="70" cy="26" r="1.600" /><circle cx="80" cy="34" r="2" /><circle cx="34" cy="48" r="1.400" /><circle cx="86" cy="48" r="1.400" /></g>
    <g className="ca-coals"><ellipse cx="60" cy="109" rx="24" ry="6" fill="#2a0f0a" /><ellipse cx="60" cy="108" rx="20" ry="4.400" fill="#5a1d0e" />
      <ellipse cx="50" cy="108" rx="5" ry="2.200" fill="#ff8a2e" /><ellipse cx="62" cy="109" rx="6" ry="2.400" fill="#ffb02e" /><ellipse cx="72" cy="108" rx="4" ry="2" fill="#ff6a1e" /></g>
    <g className="ca-flame">
      <g className="ca-arm-l"><path d="M34 70Q16 66 10 50Q22 52 28 58Q30 52 28 44Q40 54 40 70Z" fill={out} /><path d="M32 66Q22 62 16 54Q24 56 30 60Z" fill={`url(#${g}em)`} opacity=".9" /></g>
      <g className="ca-arm-r"><path d="M86 70Q104 66 110 50Q98 52 92 58Q90 52 92 44Q80 54 80 70Z" fill={out} /><path d="M88 66Q98 62 104 54Q96 56 90 60Z" fill={`url(#${g}em)`} opacity=".9" /></g>
      <g className="ca-body">
        <path d="M60 4Q68 26 86 44Q108 64 98 90Q88 110 60 110Q32 110 22 90Q12 64 34 44Q42 36 44 22Q52 32 56 24Q58 14 60 4Z" fill={out} />
        <path className="ca-tongue-a" d="M30 48Q22 40 24 28Q34 34 36 44Z" fill={out} /><path className="ca-tongue-b" d="M90 48Q98 40 96 28Q86 34 84 44Z" fill={out} />
        <path d="M60 22Q66 40 80 54Q94 70 86 88Q78 104 60 104Q42 104 34 88Q26 70 40 54Q50 44 52 34Q56 40 58 32Q59 28 60 22Z" fill={`url(#${g}em)`} />
        <path d="M60 52Q66 62 74 72Q82 86 72 96Q66 102 60 102Q54 102 48 96Q38 86 46 72Q54 62 60 52Z" fill={`url(#${g}ec)`} />
        <path d="M76 44Q94 60 90 84Q86 98 70 104Q92 92 88 66Q86 54 76 44Z" fill="#000" opacity=".12" />

      </g>
      <g className="ca-eye"><ellipse cx="48" cy="72" rx="7.200" ry="8.600" fill="#2a0f0a" /><ellipse cx="72" cy="72" rx="7.200" ry="8.600" fill="#2a0f0a" />
        <ellipse cx="48" cy="73" rx="5.200" ry="6.600" fill="#4a1a0a" /><ellipse cx="72" cy="73" rx="5.200" ry="6.600" fill="#4a1a0a" />
        <ellipse cx="45.800" cy="69.600" rx="2.600" ry="3" fill="#fff" /><ellipse cx="69.800" cy="69.600" rx="2.600" ry="3" fill="#fff" /><circle cx="50.600" cy="76" r="1.200" fill="#fff" opacity=".8" /><circle cx="74.600" cy="76" r="1.200" fill="#fff" opacity=".8" /></g>
      <path d="M40 62q6-5 12-1M68 61q6-4 12 1" stroke="#a8300e" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".8" />
      <ellipse cx="38" cy="82" rx="5" ry="3.200" fill="#ff5a3a" opacity=".55" /><ellipse cx="82" cy="82" rx="5" ry="3.200" fill="#ff5a3a" opacity=".55" />
      <g className="ca-mouth"><path d="M52 86Q60 98 68 86Z" fill="#5a1208" /><path d="M55 92Q60 97 65 92Q60 90 55 92Z" fill="#ff7a6a" /></g>
    </g>
    <g className="ca-sparks" fill="#ffd45a"><path d="M24 30l1.400 3.400 3.400 1.400-3.400 1.400L24 40l-1.400-3.800-3.400-1.400 3.400-1.400z" /><path d="M98 22l1.200 3 3 1.200-3 1.200-1.200 3-1.200-3-3-1.200 3-1.200z" /><path d="M14 74l1 2.600 2.600 1-2.600 1-1 2.600-1-2.600-2.600-1 2.600-1z" /><path d="M106 78l1 2.600 2.600 1-2.600 1-1 2.600-1-2.600-2.600-1 2.600-1z" /><circle cx="70" cy="12" r="1.800" /><circle cx="44" cy="10" r="1.500" /></g>
  </>;
}

/* ───────────── 11. Дракон ───────────── */
function Dragon({ g }: P) {
  return <>
    <defs>
      <linearGradient id={g + 'dw'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2f69e5" stopOpacity=".95" /><stop offset="1" stopColor="#0a1a5a" /></linearGradient>
      <linearGradient id={g + 'db'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f6efd2" /><stop offset="1" stopColor="#d2bf86" /></linearGradient>
      <linearGradient id={g + 'dh'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c2" /><stop offset=".6" stopColor="#e0b052" /><stop offset="1" stopColor="#7a4e0a" /></linearGradient>
    </defs>
    <g className="ca-wing-l"><path d="M42 66Q12 56 4 8Q18 20 24 14Q26 30 34 32Q32 44 46 52Z" fill={`url(#${g}dw)`} /><path d="M42 66Q18 42 4 8M42 66Q28 38 24 14M42 66Q36 44 34 32" stroke={`url(#${g}b)`} strokeWidth="2.200" fill="none" strokeLinecap="round" /><path d="M4 8l4 9M24 14l1 8M34 32l-3 7" stroke="#f1d48f" strokeWidth="1.800" strokeLinecap="round" /><path d="M14 36q8 4 20-2" stroke="#fff" strokeWidth="1" opacity=".3" fill="none" /></g>
    <g className="ca-wing-r"><path d="M78 66Q108 56 116 8Q102 20 96 14Q94 30 86 32Q88 44 74 52Z" fill={`url(#${g}dw)`} /><path d="M78 66Q102 42 116 8M78 66Q92 38 96 14M78 66Q84 44 86 32" stroke={`url(#${g}b)`} strokeWidth="2.200" fill="none" strokeLinecap="round" /><path d="M116 8l-4 9M96 14l-1 8M86 32l3 7" stroke="#f1d48f" strokeWidth="1.800" strokeLinecap="round" /><path d="M106 36q-8 4-20-2" stroke="#fff" strokeWidth="1" opacity=".3" fill="none" /></g>
    <g className="ca-tail"><path d="M82 108Q116 110 112 76Q110 62 102 60Q104 72 98 84Q92 98 76 98Z" fill={`url(#${g}b)`} /><path d="M84 106Q106 106 108 86M90 98Q104 94 106 80" stroke="#fff" strokeWidth="1.200" opacity=".35" fill="none" /><path d="M96 60l6-8 6 10-6 2z" fill={`url(#${g}dh)`} /><path d="M108 96l8-2-4 8zM104 106l8 2-6 5z" fill="#f1d48f" opacity="0" /></g>
    <g className="ca-torso">
      <path d="M28 112Q22 80 44 68H76Q98 80 92 112Z" fill={`url(#${g}b)`} />
      <path d="M92 112Q98 80 76 68Q92 84 86 112Z" fill="#000" opacity=".2" />
      <path d="M40 112Q36 84 60 78Q84 84 80 112Z" fill={`url(#${g}db)`} /><path d="M42 90q18 6 36 0M41 98q19 6 38 0M41 106q19 6 38 0" stroke="#a58a4c" strokeWidth="1.400" fill="none" opacity=".7" strokeLinecap="round" />
      <path d="M50 70l3-6 3 6zM58 68l3-7 3 7zM66 70l3-6 3 6z" fill={`url(#${g}dh)`} opacity="0" />
      <g fill="#f1d48f"><path d="M34 76l-3-7 7 3z" /><path d="M86 76l3-7-7 3z" /></g>
    </g>
    <g className="ca-arm-l"><path d="M34 80Q22 88 26 104Q30 108 36 104Q36 94 42 86Z" fill={`url(#${g}b)`} /><path d="M24 104l-2 6M28 105.500l-1 6M32 105l0 6" stroke="#f6efd2" strokeWidth="2.400" strokeLinecap="round" /></g>
    <g className="ca-arm-r"><path d="M86 80Q98 88 94 104Q90 108 84 104Q84 94 78 86Z" fill={`url(#${g}b)`} /><path d="M96 104l2 6M92 105.500l1 6M88 105l0 6" stroke="#f6efd2" strokeWidth="2.400" strokeLinecap="round" /></g>
    <g><ellipse cx="44" cy="109" rx="12" ry="5" fill={`url(#${g}b)`} /><ellipse cx="76" cy="109" rx="12" ry="5" fill={`url(#${g}b)`} /><path d="M35 111l-1 3M40 112l0 3M46 112l0 3M74 112l0 3M80 112l0 3M85 111l1 3" stroke="#f6efd2" strokeWidth="2.400" strokeLinecap="round" /></g>
    <g className="ca-fx ca-embers" fill="#ffb14a"><circle cx="84" cy="78" r="1.800" /><circle cx="94" cy="84" r="1.400" /><circle cx="104" cy="88" r="1.600" /><circle cx="90" cy="92" r="1.200" /><circle cx="110" cy="80" r="1.300" /></g>
    <g className="ca-fire" opacity="0"><path d="M60 72Q74 84 100 92Q82 100 60 82Q70 84 60 72Z" fill="#ff7a1a" /><path d="M62 76Q76 84 94 90Q80 94 62 82Z" fill="#ffd45a" /><path d="M64 79Q74 84 86 88Q76 90 64 83Z" fill="#fffbe0" /></g>
    <g className="ca-head">
      <g className="ca-horn-l"><path d="M44 30Q33 18 28 3Q41 8 52 22Z" fill={`url(#${g}dh)`} /><path d="M32 7q6 7 12 12" stroke="#fff" strokeWidth="1.200" opacity=".55" fill="none" /></g>
      <g className="ca-horn-r"><path d="M76 30Q87 18 92 3Q79 8 68 22Z" fill={`url(#${g}dh)`} /><path d="M88 7q-6 7-12 12" stroke="#fff" strokeWidth="1.200" opacity=".55" fill="none" /></g>
      <g className="ca-ear-l"><path d="M34 46L20 40L24 50L16 56L28 56L26 66L38 58Z" fill={`url(#${g}dw)`} stroke={`url(#${g}b)`} strokeWidth="1.600" strokeLinejoin="round" /></g>
      <g className="ca-ear-r"><path d="M86 46L100 40L96 50L104 56L92 56L94 66L82 58Z" fill={`url(#${g}dw)`} stroke={`url(#${g}b)`} strokeWidth="1.600" strokeLinejoin="round" /></g>
      <path d="M34 44Q34 20 60 20Q86 20 86 44Q92 56 82 66Q72 74 60 74Q48 74 38 66Q28 56 34 44Z" fill={`url(#${g}b)`} />
      <path d="M86 44Q92 56 82 66Q72 74 60 74Q78 66 80 40Z" fill="#000" opacity=".22" />
      <path d="M54 20l3-9 3 8 3-8 3 9z" fill={`url(#${g}dh)`} />
      <path d="M50 28q10-5 20 0" stroke="#fff" strokeWidth="2" opacity=".35" fill="none" strokeLinecap="round" />
      <path d="M40 38Q46 32 54 38M80 38Q74 32 66 38" stroke="#0a1a5a" strokeWidth="3.200" fill="none" strokeLinecap="round" />
      <Eye x={46} y={46} rx={6.400} ry={6.600} iris="#ffc247" slit tilt={8} /><Eye x={74} y={46} rx={6.400} ry={6.600} iris="#ffc247" slit tilt={-8} />
      <ellipse cx="60" cy="62" rx="19" ry="12.500" fill={`url(#${g}db)`} /><path d="M41 62Q42 72 60 74Q78 72 79 62Q70 70 60 70Q50 70 41 62Z" fill="#a58a4c" opacity=".25" />
      <ellipse cx="53" cy="58" rx="2.600" ry="3.200" fill="#5a3a12" transform="rotate(-14 53 58)" /><ellipse cx="67" cy="58" rx="2.600" ry="3.200" fill="#5a3a12" transform="rotate(14 67 58)" />
      <path d="M46 66Q60 74 74 66" fill="none" stroke="#7a5a22" strokeWidth="1.600" strokeLinecap="round" /><path d="M54 69l1.600 4 1.600-3.600M63 69.400l1.600 3.600 1.600-4" fill="#fff" stroke="#7a5a22" strokeWidth=".8" strokeLinejoin="round" />
      <g className="ca-smoke" fill="#cfd8f0" opacity="0"><circle cx="52" cy="52" r="2.800" /><circle cx="48" cy="46" r="2" /><circle cx="68" cy="52" r="2.800" /><circle cx="72" cy="46" r="2" /></g>
    </g>
  </>;
}

/* ───────────── 12. Атлант: в стиле портрета ASA (угловатая резьба, чёрное и белое, синий) ───────────── */
function Atlant({ g }: P) {
  const K = '#05060c', S = { stroke: K, strokeWidth: 3, strokeLinejoin: 'miter' as const, strokeMiterlimit: 3 };
  const W2 = '#ffffff', SH = '#a9bff0';
  return <>
    <defs>
      <radialGradient id={g + 'ao'} cx=".4" cy=".35" r=".75"><stop offset="0" stopColor="#ffffff" /><stop offset=".4" stopColor="#bfe2ff" /><stop offset="1" stopColor="#3f78f0" /></radialGradient>
      <radialGradient id={g + 'ag'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#8fb4ff" stopOpacity=".8" /><stop offset="1" stopColor="#8fb4ff" stopOpacity="0" /></radialGradient>
    </defs>
    <g className="ca-fx ca-flashring"><circle cx="60" cy="60" r="40" fill="none" stroke="#9fd6ff" strokeWidth="2" /></g>
    <g className="ca-prop">
      <circle className="ca-orbglow" cx="60" cy="13" r="22" fill={`url(#${g}ag)`} />
      <circle cx="60" cy="13" r="10" fill={`url(#${g}ao)`} stroke={K} strokeWidth="2.400" /><path d="M54 9l4-3 3 3.600-4.600 2.400z" fill="#fff" opacity=".85" />
      <g className="ca-ring"><ellipse cx="60" cy="13" rx="17" ry="4.600" fill="none" stroke="#dff3ff" strokeWidth="1.500" transform="rotate(-18 60 13)" /><circle cx="76" cy="9" r="2" fill="#fff" stroke={K} strokeWidth=".8" /></g>
      <g className="ca-bolt" fill="none" stroke="#e8f6ff" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round"><path d="M60 1L55 8L62 11L56 22" /><path d="M71 10L80 12L76 19" /><path d="M49 12L40 10L44 18" /></g>
    </g>
    <g className="ca-torso">
      <path d="M10 112L14 94L30 84L48 88L60 91L72 88L90 84L106 94L110 112Z" fill={W2} {...S} />
      <path d="M90 84L106 94L110 112L92 112L96 96Z" fill={SH} opacity=".55" />
      <path d="M30 84L38 100L22 98Z" fill={K} /><path d="M90 84L82 100L98 98Z" fill={K} />
      <path d="M12 102L44 107L76 107L108 102L110 112L10 112Z" fill={`url(#${g}b)`} {...S} />
      <path d="M18 105L48 109M102 105L72 109" stroke="#fff" strokeWidth="1.400" opacity=".5" />
    </g>
    <g className="ca-arm-l"><path d="M10 96L12 82L26 74L40 80L34 92L18 98Z" fill={W2} {...S} /><path d="M18 80L24 88L16 92Z" fill={K} /></g>
    <g className="ca-arm-r"><path d="M110 96L108 82L94 74L80 80L86 92L102 98Z" fill={W2} {...S} /><path d="M102 80L96 88L104 92Z" fill={K} /></g>
    <g className="ca-head">
      <g transform="translate(60 104) scale(.9) translate(-60 -104)">
        <path d="M28 50L24 42L30 36L26 28L34 24L36 16L46 18L50 10L60 14L68 8L76 16L86 14L88 24L96 28L92 36L98 44L92 52L96 60L90 68L92 78L84 84L80 94L70 92L64 100L56 94L48 98L40 90L32 84L34 74L28 68L32 60Z" fill={W2} {...S} />
        <path d="M96 28L98 44L92 52L96 60L90 68L92 78L84 84L80 94L70 92L76 70L82 56L84 40L90 30Z" fill={SH} opacity=".55" />
        <path d="M40 24L50 27L45 34Z M68 21L80 26L73 31Z M31 58L37 68L39 60Z M89 58L84 68L82 60Z M44 85L51 92L53 85Z M68 85L75 92L77 83Z" fill={K} />
        <path d="M36 42L46 35L52 41L60 34L68 41L74 35L84 42L85 58L78 71L68 79L60 81L52 79L42 71L35 58Z" fill={W2} {...S} />
        <path d="M84 42L85 58L78 71L68 79L75 58Z" fill={SH} opacity=".55" />
        <path d="M33 42L57 53L60 50L63 53L87 42L86 52L64 60L60 57L56 60L34 52Z" fill={K} />
        <g className="ca-eye">
          <path d="M40 54L56 58L53 62L42 60Z" fill="#6f95ff" opacity=".55" /><path d="M41 55L55 58.500L53 60.600L42.500 59Z" fill="#cfe0ff" />
          <path d="M80 54L64 58L67 62L78 60Z" fill="#6f95ff" opacity=".55" /><path d="M79 55L65 58.500L67 60.600L77.500 59Z" fill="#cfe0ff" />
        </g>
        <path d="M59 58L55 68L60 70L65 68L61 58Z" fill={K} />
        <path d="M45 73L60 68L75 73L67 77L60 74L53 77Z" fill={K} />
        <path d="M50 83L56 92L60 85L64 92L70 83" fill="none" stroke={K} strokeWidth="2.600" strokeLinejoin="miter" />
      </g>
    </g>
    <g className="ca-fx ca-strike" fill="none" strokeLinecap="round" strokeLinejoin="round"><g stroke="#7fb4ff" strokeWidth="6" opacity=".45"><path d="M50 16L30 50L40 54L18 104" /><path d="M70 16L92 48L82 54L104 104" /></g><g stroke="#ffffff" strokeWidth="2.600"><path d="M50 16L30 50L40 54L18 104" /><path d="M70 16L92 48L82 54L104 104" /></g><g fill="#dff3ff"><ellipse cx="18" cy="106" rx="9" ry="3" /><ellipse cx="104" cy="106" rx="9" ry="3" /></g></g>
  </>;
}

export default function PetSpecies({ k, c1, c2, g, accent, tinted }: SpeciesProps): ReactNode {
  const p = { c1, c2, g, accent, tinted };
  switch (k) {
    case 'polar_bear': return <PolarBear {...p} />;
    case 'goalie_penguin': return <Penguin {...p} />;
    case 'white_wolf': return <Wolf {...p} />;
    case 'horse': return <Horse {...p} />;
    case 'snowman': return <Snowman {...p} />;
    case 'bison': return <Bison {...p} />;
    case 'mammoth': return <Mammoth {...p} />;
    case 'snow_leopard': return <Leopard {...p} />;
    case 'ember': return <Ember {...p} />;
    case 'dragon': return <Dragon {...p} />;
    case 'atlant': return <Atlant {...p} />;
    default: return <Robot {...p} />;
  }
}
