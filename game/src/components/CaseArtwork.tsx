import { useId } from 'react';
import './case-artwork.css';

export type CaseArtworkVariant = 'ice' | 'power' | 'legend';
export interface CaseArtworkProps {
  variant: CaseArtworkVariant;
  className?: string;
  opened?: boolean;
}

/* Three hard-shell cases that escalate like card rarities:
   ICE is brushed steel-blue, POWER is violet with live energy seams, LEGEND is black lacquer with gold. */
const FINISH = {
  ice: {
    bodyTop: '#7595dc', bodyMid: '#2a53aa', bodyBot: '#27282d', lidTop: '#e4e8f1', lidMid: '#809edf', lidFront: '#416ecf',
    trim: ['#ffffff', '#dee2ed', '#979ba5', '#f1f3f8'], seam: '#17181a', accent: '#5a88eb', accent2: '#d5dbe9', deep: '#1a1b1e', glow: '#c1c9dd',
  },
  power: {
    bodyTop: '#6f53ff', bodyMid: '#3a22b0', bodyBot: '#130a46', lidTop: '#c8bcff', lidMid: '#7b62ff', lidFront: '#4a30d0',
    trim: ['#f0ecff', '#a9a1e6', '#4b4490', '#d4ceff'], seam: '#0b0630', accent: '#5a88eb', accent2: '#c8a6ff', deep: '#0c0628', glow: '#b9a2ff',
  },
  legend: {
    bodyTop: '#3d362b', bodyMid: '#1b1813', bodyBot: '#070605', lidTop: '#5a5040', lidMid: '#2c271f', lidFront: '#1f1b15',
    trim: ['#fff6d2', '#f3cd78', '#a8742a', '#ffe7a8'], seam: '#050403', accent: '#f3cd78', accent2: '#fff1c2', deep: '#0a0806', glow: '#ffd98a',
  },
} as const;

function AsaMark({ fill }: { fill: string }) {
  return <g fill={fill} fillRule="evenodd">
    <path d="M-39 10-30-10h8l9 20h-7l-1.6-4h-9L-32 10Zm11-9h4l-2-5Z" />
    <path d="M-9-10H11v6H-3v2h9l5 4v8H-10V4H4V2H-5l-5-4v-4Z" />
    <path d="m14 10 9-20h8l9 20h-7l-1.6-4h-9L21 10Zm11-9h4l-2-5Z" />
  </g>;
}

function Emblem({ variant, fill, stroke }: { variant: CaseArtworkVariant; fill: string; stroke: string }) {
  if (variant === 'legend') return <g>
    <path d="M-17 9-20-11l10 8 10-14 10 14 10-8-3 20Z" fill={fill} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M-17 12h34v5h-34Z" fill={fill} stroke={stroke} strokeWidth="1.2" />
    <circle cx="0" cy="-17" r="2.6" fill={stroke} /><circle cx="-20" cy="-11" r="2.2" fill={stroke} /><circle cx="20" cy="-11" r="2.2" fill={stroke} />
    <path d="m0-4 3 5-3 5-3-5Z" fill={stroke} />
  </g>;
  if (variant === 'power') return <path d="M4-21-14 3h11l-5 19L16-4H4l8-17Z" fill={fill} stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />;
  return <g fill="none" stroke={fill} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M0-18v36M-15.6-9l31.2 18M-15.6 9l31.2-18" />
    <path d="m-5-14 5 5 5-5M-5 14l5-5 5 5M-16-1l7-3-1-7M16 1l-7 3 1 7M-11 11l1-7-7-3M11-11l-1 7 7 3" strokeWidth="2.4" />
  </g>;
}

/** Collectible case artwork. Classes `__lid`, `__latch`, `__interior`, `__glint` are animation hooks. */
export default function CaseArtwork({ variant, className, opened = false }: CaseArtworkProps) {
  const id = `asa-case-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const paint = (name: string) => `url(#${id}-${name})`;
  const c = FINISH[variant];
  const legend = variant === 'legend', power = variant === 'power';

  return <svg xmlns="http://www.w3.org/2000/svg"
    className={`asa-case-artwork asa-case-artwork--${variant}${className ? ` ${className}` : ''}`}
    data-variant={variant} data-opened={opened ? 'true' : 'false'}
    viewBox="0 0 320 256" width="320" height="256" preserveAspectRatio="xMidYMid meet"
    aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={c.bodyTop} /><stop offset=".45" stopColor={c.bodyMid} /><stop offset="1" stopColor={c.bodyBot} />
      </linearGradient>
      <linearGradient id={`${id}-face`} x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#000" stopOpacity=".28" /><stop offset=".18" stopColor="#fff" stopOpacity=".08" />
        <stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset=".82" stopColor="#fff" stopOpacity=".06" /><stop offset="1" stopColor="#000" stopOpacity=".32" />
      </linearGradient>
      <linearGradient id={`${id}-lidtop`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={c.lidTop} /><stop offset="1" stopColor={c.lidMid} />
      </linearGradient>
      <linearGradient id={`${id}-lidfront`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={c.lidMid} /><stop offset=".5" stopColor={c.lidFront} /><stop offset="1" stopColor={c.bodyBot} />
      </linearGradient>
      <linearGradient id={`${id}-trim`} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor={c.trim[0]} /><stop offset=".3" stopColor={c.trim[1]} /><stop offset=".7" stopColor={c.trim[2]} /><stop offset="1" stopColor={c.trim[3]} />
      </linearGradient>
      <linearGradient id={`${id}-trimv`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={c.trim[0]} /><stop offset=".45" stopColor={c.trim[1]} /><stop offset="1" stopColor={c.trim[2]} />
      </linearGradient>
      <linearGradient id={`${id}-glint`}>
        <stop stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".42" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${id}-interior`} x1="0" y1="1" x2="0" y2="0">
        <stop stopColor={c.accent2} stopOpacity=".95" /><stop offset=".35" stopColor={c.glow} stopOpacity=".45" /><stop offset="1" stopColor={c.glow} stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${id}-shadow`}>
        <stop stopColor="#000" stopOpacity=".7" /><stop offset="1" stopColor="#000" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-core`}>
        <stop stopColor={c.accent2} stopOpacity=".9" /><stop offset=".55" stopColor={c.accent} stopOpacity=".25" /><stop offset="1" stopColor={c.accent} stopOpacity="0" />
      </radialGradient>
      <clipPath id={`${id}-front`}><path d="M52 88h216v122l-10 10H62l-10-10Z" /></clipPath>
    </defs>

    <ellipse cx="160" cy="232" rx="126" ry="13" fill={paint('shadow')} />

    {/* light pouring out of the open seam */}
    <g className="asa-case-artwork__interior">
      <path d="M66 122h188l52-122H14Z" fill={paint('interior')} />
      <path d="M60 121h200" stroke={c.accent2} strokeWidth="4" strokeLinecap="round" />
    </g>

    {/* body */}
    <path d="M52 122h216v88l-10 10H62l-10-10Z" fill={paint('body')} />
    <path d="M52 122h216v88l-10 10H62l-10-10Z" fill={paint('face')} />
    <path d="M52 198h216v12l-10 10H62l-10-10Z" fill={c.deep} opacity=".55" />
    <path d="M62 216h196" stroke={c.trim[1]} strokeWidth="1.5" opacity=".35" />

    {variant === 'ice' && <g>
      <g stroke={c.trim[1]} strokeLinecap="round" opacity=".55">
        <path d="M68 140h52M68 150h40M200 140h52M212 150h40" strokeWidth="3" />
        <path d="M68 186h40M212 186h40" strokeWidth="3" opacity=".6" />
      </g>
      <g fill={c.accent2} opacity=".65"><circle cx="82" cy="170" r="1.6" /><circle cx="236" cy="166" r="1.4" /><circle cx="248" cy="178" r="1" /><circle cx="74" cy="160" r="1" /></g>
    </g>}
    {power && <g>
      <path d="M66 168h58M196 168h58" stroke={c.accent} strokeWidth="8" opacity=".18" strokeLinecap="round" />
      <path d="M66 168h58M196 168h58" stroke={c.accent2} strokeWidth="2" strokeLinecap="round" className="asa-case-artwork__seam" />
      <path d="m70 140 10 8-10 8M250 140l-10 8 10 8M70 182l10 8-10 8M250 182l-10 8 10 8" fill="none" stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity=".7" />
      <path d="M52 130h6v68h-6ZM262 130h6v68h-6Z" fill={c.accent} opacity=".35" />
    </g>}
    {legend && <g>
      <path d="M62 132h196v72H62Z" fill="none" stroke={paint('trim')} strokeWidth="1.6" />
      <path d="M68 138h184v60H68Z" fill="none" stroke={c.trim[2]} strokeWidth=".8" opacity=".7" />
      <g fill={paint('trim')}>
        <path d="m62 132 14 0-14 14Zm196 0-14 0 14 14Zm-196 72 14 0-14-14Zm196 0-14 0 14-14Z" />
        <path d="m96 168 6-6 6 6-6 6Zm116 0 6-6 6 6-6 6Z" />
      </g>
      <path d="M80 168h12M228 168h12" stroke={c.trim[1]} strokeWidth="1.5" />
    </g>}

    {/* corner guards */}
    <g fill={paint('trim')}>
      <path d="M52 192v18l10 10h20v-7H66l-7-7v-14Z" />
      <path d="M268 192v18l-10 10h-20v-7h16l7-7v-14Z" />
      <path d="M52 122v16h7v-9h17v-7Z" opacity={legend ? 1 : .85} />
      <path d="M268 122v16h-7v-9h-17v-7Z" opacity={legend ? 1 : .85} />
    </g>
    {(power || legend) && <g fill={c.seam} opacity=".7"><circle cx="62" cy="208" r="1.8" /><circle cx="258" cy="208" r="1.8" /></g>}

    {/* emblem badge */}
    <g className="asa-case-artwork__badge" transform="translate(160 168)">
      <circle r="40" fill={paint('core')} opacity={legend ? .55 : power ? .7 : .45} />
      <path d="M0-31 27-15.5v31L0 31l-27-15.5v-31Z" fill={c.seam} opacity=".6" transform="translate(0 3)" />
      <path d="M0-31 27-15.5v31L0 31l-27-15.5v-31Z" fill={paint('trim')} />
      <path d="M0-26 22.5-13v26L0 26l-22.5-13v-26Z" fill={c.deep} />
      <path d="M0-26 22.5-13v6L-22.5 13v-26Z" fill="#fff" opacity=".07" />
      <g transform={legend ? 'scale(.82) translate(0 2)' : 'scale(.86)'}>
        <Emblem variant={variant} fill={legend ? paint('trim') : variant === 'ice' ? c.accent2 : c.accent2} stroke={legend ? c.trim[0] : c.accent} />
      </g>
    </g>

    {/* sweeping glint across the front */}
    <g clipPath={paint('front')}>
      <path className="asa-case-artwork__glint" d="M-90 88h34l-60 140h-34Z" fill={paint('glint')} />
    </g>

    {/* lid */}
    <g className="asa-case-artwork__lid">
      <path d="M72 60h176l20 28H52Z" fill={paint('lidtop')} />
      <path d="M72 60h176l20 28H52Z" fill="none" stroke={legend ? c.trim[1] : c.trim[0]} strokeWidth="1.4" strokeLinejoin="round" opacity={legend ? .9 : .55} />
      <path d="M96 66h128l8 12H88Z" fill="#fff" opacity={legend ? .06 : .14} />
      <path d="M52 88h216v34H52Z" fill={paint('lidfront')} />
      <path d="M52 88h216v34H52Z" fill={paint('face')} />
      <path d="M52 88h216" stroke={legend ? c.trim[1] : c.accent2} strokeWidth="2" opacity=".9" />
      <path d="M52 114h216v8H52Z" fill={paint('trimv')} opacity={legend ? 1 : .9} />
      <path d="M52 114h216" stroke="#fff" strokeWidth="1" opacity=".55" />
      <g transform="translate(160 101) scale(.5)"><AsaMark fill={legend ? paint('trim') : '#ffffff'} /></g>
      {power && <path d="M66 101h52M202 101h52" stroke={c.accent} strokeWidth="2" strokeLinecap="round" opacity=".8" />}
      {legend && <g>
        <path d="M66 101h56M198 101h56" stroke={c.trim[2]} strokeWidth="1.4" />
        <path d="m78 101 4-4 4 4-4 4Zm156 0 4-4 4 4-4 4Z" fill={paint('trim')} />
      </g>}
      {/* handle */}
      <path d="M134 68v-12q0-8 8-8h36q8 0 8 8v12h-8v-10q0-3-3-3h-30q-3 0-3 3v10Z" fill={c.seam} opacity=".5" transform="translate(0 2)" />
      <path d="M134 68v-12q0-8 8-8h36q8 0 8 8v12h-8v-10q0-3-3-3h-30q-3 0-3 3v10Z" fill={paint('trim')} />
      <path d="M140 52h40" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
    </g>

    {/* latches */}
    {[100, 220].map(x => <g className="asa-case-artwork__latch" key={x}>
      <path d={`M${x - 10} 108h20v24l-4 4h-12l-4-4Z`} fill={c.seam} opacity=".55" transform="translate(0 2)" />
      <path d={`M${x - 10} 108h20v24l-4 4h-12l-4-4Z`} fill={paint('trim')} />
      <path d={`M${x - 5} 114h10v13h-10Z`} fill={legend ? '#2a2216' : c.deep} />
      <path d={`M${x - 3} 118h6v5h-6Z`} fill={c.accent} opacity={legend ? 1 : .9} />
    </g>)}
  </svg>;
}
