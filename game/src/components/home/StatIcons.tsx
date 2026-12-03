import { useId } from 'react';

/**
 * Hand-drawn animated icons for the Home tiles, the routine banner and the stats screens.
 * Pure SVG + CSS (see home-polish.css): no filters or clip paths, so they render the same in every WebView.
 */
type IconProps = { size?: number; className?: string };

/** Faceted sapphire with a twinkling star. This is the crystal: the premium currency. */
export function XpGem({ size = 48, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-gem ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'a'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9fc2ff" /><stop offset="1" stopColor="#3a6ff0" /></linearGradient>
      <linearGradient id={g + 'b'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b8cff" /><stop offset="1" stopColor="#1a3fb8" /></linearGradient>
      <linearGradient id={g + 'c'} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c55d6" /><stop offset="1" stopColor="#0f2a86" /></linearGradient>
      <radialGradient id={g + 'h'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#7fa6ff" stopOpacity=".55" /><stop offset="1" stopColor="#7fa6ff" stopOpacity="0" /></radialGradient>
    </defs>
    <circle className="si-halo" cx="32" cy="34" r="30" fill={`url(#${g}h)`} />
    <g className="si-float">
      <path d="M32 6L56 24L32 60L8 24Z" fill={`url(#${g}b)`} />
      <path d="M32 6L8 24H56Z" fill={`url(#${g}a)`} />
      <path d="M8 24L32 60L24 24Z" fill={`url(#${g}c)`} opacity=".85" />
      <path d="M56 24L32 60L40 24Z" fill="#1b3aa8" opacity=".9" />
      <path d="M24 24L32 6L40 24Z" fill="#cfe0ff" opacity=".55" />
      <path d="M32 6L56 24L32 60L8 24Z" fill="none" stroke="#dfe9ff" strokeWidth="1.600" strokeLinejoin="round" opacity=".75" />
      <path d="M8 24H56M24 24L32 60L40 24M24 24L32 6L40 24" fill="none" stroke="#e9f0ff" strokeWidth="1" opacity=".45" strokeLinejoin="round" />
      <path className="si-glint" d="M32 17l2.200 5.800 5.800 2.200-5.800 2.200L32 33l-2.200-5.800L24 25l5.800-2.200z" fill="#fff" />
    </g>
    <path className="si-twinkle si-twinkle-a" d="M50 8l1.200 3.200 3.200 1.200-3.200 1.200L50 17l-1.200-3.400-3.200-1.200 3.200-1.200z" fill="#fff" />
    <path className="si-twinkle si-twinkle-b" d="M12 40l1 2.600 2.600 1-2.600 1-1 2.600-1-2.600-2.600-1 2.600-1z" fill="#cfe0ff" />
  </svg>;
}

/** Violet disc with a lightning bolt: experience, which only grows and sets the rank. */
export function XpBolt({ size = 48, className = '' }: IconProps) {
  // a cobalt plate with a gold lightning bolt: the brand's XP mark, no emoji-like ball
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-xp ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'p'} x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stopColor="#3f7cf5" /><stop offset="1" stopColor="#123998" /></linearGradient>
      <linearGradient id={g + 'b'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1b8" /><stop offset=".5" stopColor="#f3c969" /><stop offset="1" stopColor="#d9992a" /></linearGradient>
      <radialGradient id={g + 'h'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#6f9cff" stopOpacity=".55" /><stop offset="1" stopColor="#6f9cff" stopOpacity="0" /></radialGradient>
    </defs>
    <circle className="si-halo" cx="32" cy="32" r="31" fill={`url(#${g}h)`} />
    <g className="si-float">
      <path d="M32 5L54 17.500V46.500L32 59L10 46.500V17.500Z" fill={`url(#${g}p)`} />
      <path d="M32 5L54 17.500V46.500L32 59L10 46.500V17.500Z" fill="none" stroke="#bcd0ff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 11L48 20V44L32 53L16 44V20Z" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.400" strokeLinejoin="round" />
      <path d="M36.500 14L22 35H31L27.500 50L43 28H34L36.500 14Z" fill={`url(#${g}b)`} stroke="#8a5a10" strokeWidth=".8" strokeLinejoin="round" />
      <path className="si-glint" d="M26 18l1.200 3 3 1.200-3 1.200-1.200 3-1.200-3-3-1.200 3-1.200z" fill="#fff" />
    </g>
  </svg>;
}

/** Embossed gold coin with the Academy "A" that turns on its edge now and then. */
export function CoinA({ size = 48, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-coin ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'r'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset=".45" stopColor="#e8b948" /><stop offset="1" stopColor="#9a6410" /></linearGradient>
      <linearGradient id={g + 'f'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f7d977" /><stop offset=".6" stopColor="#d9a231" /><stop offset="1" stopColor="#b77a14" /></linearGradient>
      <radialGradient id={g + 'h'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd45a" stopOpacity=".5" /><stop offset="1" stopColor="#ffd45a" stopOpacity="0" /></radialGradient>
    </defs>
    <circle className="si-halo" cx="32" cy="32" r="30" fill={`url(#${g}h)`} />
    <g className="si-spin">
      <circle cx="32" cy="32" r="26" fill={`url(#${g}r)`} />
      <circle cx="32" cy="32" r="26" fill="none" stroke="#7a4c08" strokeWidth="1.400" opacity=".7" />
      <circle cx="32" cy="32" r="20.500" fill={`url(#${g}f)`} />
      <circle cx="32" cy="32" r="20.500" fill="none" stroke="#fff3c2" strokeWidth="1.200" opacity=".7" strokeDasharray="1.600 3.200" />
      <circle cx="32" cy="32" r="17" fill="none" stroke="#8a560c" strokeWidth="1.200" opacity=".55" />
      <path d="M32 17.500L43.500 47H38.200L36 41H28L25.800 47H20.500Z M32 26.500L29.500 36.500H34.500Z" fill="#7a4c08" fillRule="evenodd" transform="translate(0 1.200)" opacity=".5" />
      <path d="M32 17.500L43.500 47H38.200L36 41H28L25.800 47H20.500Z M32 26.500L29.500 36.500H34.500Z" fill="#fff0b8" fillRule="evenodd" />
      <path d="M14 22A20 20 0 0 1 26 12" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" opacity=".75" />
      <path className="si-shine" d="M23 41L41 23" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0" />
    </g>
    <path className="si-twinkle si-twinkle-a" d="M54 12l1.200 3.200 3.200 1.200-3.200 1.200L54 21l-1.200-3.400-3.200-1.200 3.200-1.200z" fill="#fff6cf" />
  </svg>;
}

/** Layered flame with a flickering core and sparks. */
export function Flame({ size = 48, className = '', lit = true }: IconProps & { lit?: boolean }) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-flame ' + (lit ? '' : 'is-cold ') + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'o'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={lit ? '#ff7a2a' : '#8c93a8'} /><stop offset=".5" stopColor={lit ? '#ff2d1f' : '#5d6478'} /><stop offset="1" stopColor={lit ? '#8f0d12' : '#3b4152'} /></linearGradient>
      <linearGradient id={g + 'm'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={lit ? '#ffd45a' : '#a9afc0'} /><stop offset="1" stopColor={lit ? '#ff8a2a' : '#6a7186'} /></linearGradient>
      <radialGradient id={g + 'h'} cx=".5" cy=".6" r=".5"><stop offset="0" stopColor={lit ? '#ff7a3a' : '#8c93a8'} stopOpacity={lit ? '.55' : '.2'} /><stop offset="1" stopColor={lit ? '#ff7a3a' : '#8c93a8'} stopOpacity="0" /></radialGradient>
    </defs>
    <circle className="si-halo" cx="32" cy="38" r="30" fill={`url(#${g}h)`} />
    {lit && <g className="si-flame-tongues" fill={`url(#${g}o)`}><path className="si-tongue si-tongue-l" d="M17 30C13 36 11 42 14 48C16 42 19 38 21 36C19 34 18 32 17 30Z" /><path className="si-tongue si-tongue-r" d="M49 24C54 31 56 39 53 46C51 40 48 36 45 33C47 30 48 27 49 24Z" /></g>}
    <g className="si-flame-body">
      <path d="M33 4C35 15 47 22 49 38C51 51 43 60 32 60C21 60 13 52 15 39C16 31 21 28 23 20C26 25 28 27 30 26C31 20 31 12 33 4Z" fill={`url(#${g}o)`} />
      <path className="si-core" d="M32 22C34 30 42 34 42 45C42 53 37 57 32 57C27 57 22 53 22 46C22 40 26 38 27 33C29 36 30 37 31 36C31 31 31 27 32 22Z" fill={`url(#${g}m)`} />
      <path className="si-core si-core-in" d="M32 38C33.500 42 37 44 37 49C37 53 34.500 55 32 55C29.500 55 27 53 27 49.500C27 46 30.500 44.500 32 38Z" fill={lit ? '#fff7d6' : '#d7dbe6'} />
      <path d="M39 14C44 20 47 25 47 31" fill="none" stroke="#fff" strokeWidth="1.600" strokeLinecap="round" opacity=".35" />
    </g>
    {lit && <g className="si-sparks" fill="#ffd45a"><circle cx="18" cy="22" r="1.800" /><circle cx="48" cy="18" r="1.500" /><circle cx="52" cy="34" r="1.200" /><circle cx="24" cy="12" r="1.300" /><circle cx="40" cy="8" r="1.100" /></g>}
  </svg>;
}

/** Clipboard whose checklist ticks itself off in a loop. */
export function RoutineBoard({ size = 48, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-board ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'p'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f8ff" /><stop offset="1" stopColor="#b9cdf7" /></linearGradient>
      <linearGradient id={g + 'c'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fb4ff" /><stop offset="1" stopColor="#3c6fe8" /></linearGradient>
    </defs>
    <g className="si-float">
      <rect x="11" y="9" width="42" height="50" rx="8" fill="#16296b" stroke="#8fb4ff" strokeWidth="1.600" />
      <rect x="15" y="14" width="34" height="41" rx="5" fill={`url(#${g}p)`} />
      <rect x="22" y="4" width="20" height="11" rx="4" fill={`url(#${g}c)`} stroke="#dfe9ff" strokeWidth="1.400" />
      <circle cx="32" cy="9.500" r="2" fill="#0f2a86" />
      <g fill="none" stroke="#2c55d6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path className="si-tick si-tick-1" d="M20 25l3 3 5-6" pathLength="1" />
        <path className="si-tick si-tick-2" d="M20 37l3 3 5-6" pathLength="1" />
        <path className="si-tick si-tick-3" d="M20 49l3 3 5-6" pathLength="1" />
      </g>
      <g stroke="#7f98d8" strokeWidth="3" strokeLinecap="round"><path d="M33 25h11M33 37h11M33 49h8" /></g>
    </g>
  </svg>;
}

/** Ring that draws itself to `pct`. */
export function ProgressRing({ pct, size = 56, stroke = 5, className = '' }: { pct: number; size?: number; stroke?: number; className?: string }) {
  const g = useId().replace(/:/g, '');
  const r = 24 - stroke / 2 - 0.5;
  const clamped = Math.max(0, Math.min(100, pct));
  return <svg className={'si-ring ' + className} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <defs><linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#bfe2ff" /><stop offset="1" stopColor="#ffffff" /></linearGradient></defs>
    <circle cx="24" cy="24" r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth={stroke} />
    <circle className="si-ring-arc" cx="24" cy="24" r={r} fill="none" stroke={`url(#${g})`} strokeWidth={stroke} strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - clamped} transform="rotate(-90 24 24)" />
  </svg>;
}

/** Food bowl; kibble drops in and the bowl bounces. */
export function FeedBowl({ size = 40, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-bowl ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'b'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9e6ff" /><stop offset=".5" stopColor="#7fa6ff" /><stop offset="1" stopColor="#2c55d6" /></linearGradient>
      <linearGradient id={g + 'k'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd98a" /><stop offset="1" stopColor="#e0902f" /></linearGradient>
    </defs>
    <g className="si-kibble si-kibble-1"><circle cx="21" cy="12" r="4" fill={`url(#${g}k)`} /></g>
    <g className="si-kibble si-kibble-2"><circle cx="30" cy="8" r="4.800" fill={`url(#${g}k)`} /></g>
    <g className="si-kibble si-kibble-3"><circle cx="39" cy="12" r="3.800" fill={`url(#${g}k)`} /></g>
    <g className="si-kibble si-kibble-4"><circle cx="46" cy="7" r="3.200" fill={`url(#${g}k)`} /></g>
    <g className="si-kibble si-kibble-5"><circle cx="16" cy="6" r="3" fill={`url(#${g}k)`} /></g>
    <g className="si-bowl-body">
      <ellipse cx="32" cy="32" rx="22" ry="6.500" fill="#1b3aa8" />
      <circle cx="22" cy="31" r="3.600" fill={`url(#${g}k)`} /><circle cx="31" cy="29.500" r="4" fill={`url(#${g}k)`} /><circle cx="40" cy="31" r="3.400" fill={`url(#${g}k)`} />
      <path d="M10 34C10 34 12 53 22 55H42C52 53 54 34 54 34C48 38 16 38 10 34Z" fill={`url(#${g}b)`} />
      <path d="M10 34C16 38 48 38 54 34" fill="none" stroke="#e9f0ff" strokeWidth="1.600" strokeLinecap="round" opacity=".8" />
      <path d="M17 42C18 47 20 50 23 52" fill="none" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" opacity=".55" />
      <rect x="24" y="55" width="16" height="3" rx="1.500" fill="#14297a" />
    </g>
  </svg>;
}

/** Medal on a ribbon with a travelling shine. */
export function MedalIcon({ size = 48, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-medal ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'm'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9c6ff" /><stop offset=".5" stopColor="#9a75ff" /><stop offset="1" stopColor="#5a34d6" /></linearGradient>
      <linearGradient id={g + 'r'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d8dff" /><stop offset="1" stopColor="#2c4fd0" /></linearGradient>
      <radialGradient id={g + 'h'} cx=".5" cy=".6" r=".5"><stop offset="0" stopColor="#a98aff" stopOpacity=".5" /><stop offset="1" stopColor="#a98aff" stopOpacity="0" /></radialGradient>
    </defs>
    <circle className="si-halo" cx="32" cy="38" r="30" fill={`url(#${g}h)`} />
    <g className="si-float">
      <path d="M16 4H29L36 24H24Z" fill={`url(#${g}r)`} /><path d="M48 4H35L28 24H40Z" fill="#1f3aa6" />
      <path d="M22 4H29L33 14L27 14Z" fill="#fff" opacity=".18" />
      <circle cx="32" cy="40" r="19" fill={`url(#${g}m)`} />
      <circle cx="32" cy="40" r="19" fill="none" stroke="#efe6ff" strokeWidth="1.600" opacity=".8" />
      <circle cx="32" cy="40" r="14" fill="none" stroke="#3a1d9c" strokeWidth="1.200" opacity=".45" />
      <path d="M32 29.500l3 6.200 6.800.9-5 4.700 1.300 6.700L32 44.600l-6.100 3.400 1.300-6.700-5-4.700 6.800-.9z" fill="#fff6d6" />
      <path className="si-sweep" d="M20 52L44 28" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0" />
    </g>
    <path className="si-twinkle si-twinkle-a" d="M52 22l1.200 3.200 3.200 1.200-3.200 1.200L52 31l-1.200-3.400-3.200-1.200 3.200-1.200z" fill="#fff" />
  </svg>;
}

/** Golden cup that catches the light. */
export function TrophyIcon({ size = 48, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-trophy ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={g + 'c'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset=".5" stopColor="#f0bd4b" /><stop offset="1" stopColor="#b77a14" /></linearGradient>
      <linearGradient id={g + 'p'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a63c9" /><stop offset="1" stopColor="#1a2a78" /></linearGradient>
      <radialGradient id={g + 'h'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd45a" stopOpacity=".5" /><stop offset="1" stopColor="#ffd45a" stopOpacity="0" /></radialGradient>
    </defs>
    <circle className="si-halo" cx="32" cy="30" r="30" fill={`url(#${g}h)`} />
    <g className="si-float">
      <path d="M17 14H8C8 26 13 32 21 33" fill="none" stroke="#d9a231" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M47 14H56C56 26 51 32 43 33" fill="none" stroke="#d9a231" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 8H49C49 28 44 38 32 40C20 38 15 28 15 8Z" fill={`url(#${g}c)`} />
      <path d="M15 8H49" stroke="#fff6cf" strokeWidth="2" strokeLinecap="round" opacity=".8" />
      <path d="M21 12C21 24 24 31 29 35" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".5" />
      <path d="M32 15l2.600 5.400 5.900.8-4.300 4.100 1 5.800L32 28.300l-5.200 2.800 1-5.800-4.300-4.100 5.900-.8z" fill="#9a6410" opacity=".55" />
      <rect x="28" y="40" width="8" height="8" fill="#c98f21" />
      <rect x="20" y="48" width="24" height="9" rx="3" fill={`url(#${g}p)`} stroke="#8fa6ff" strokeWidth="1.200" />
      <path className="si-sweep" d="M18 36L46 10" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0" />
    </g>
    <path className="si-twinkle si-twinkle-b" d="M54 40l1 2.600 2.600 1-2.600 1-1 2.600-1-2.600-2.600-1 2.600-1z" fill="#fff6cf" />
  </svg>;
}

/** Pulse line inside a rounded dial for the "My form" header. */
export function FormPulse({ size = 40, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-pulse ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs><linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a71e7" /><stop offset="1" stopColor="#14297a" /></linearGradient></defs>
    <rect x="6" y="6" width="52" height="52" rx="16" fill={`url(#${g})`} />
    <rect x="6.500" y="6.500" width="51" height="51" rx="15.500" fill="none" stroke="#bcd0ff" strokeOpacity=".5" />
    <path className="si-pulse-line" d="M12 34H22L26 22L33 46L38 28L41 34H52" fill="none" stroke="#fff" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round" pathLength="100" />
  </svg>;
}

/** ASA AI orb: glowing sphere, orbit ring and a twinkling spark. */
export function AiOrb({ size = 40, className = '' }: IconProps) {
  const g = useId().replace(/:/g, '');
  return <svg className={'si si-orb ' + className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={g + 's'} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#d9c8ff" /><stop offset=".45" stopColor="#7b8cff" /><stop offset="1" stopColor="#1d2a9c" /></radialGradient>
      <radialGradient id={g + 'h'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#8f7bff" stopOpacity=".55" /><stop offset="1" stopColor="#8f7bff" stopOpacity="0" /></radialGradient>
    </defs>
    <circle className="si-halo" cx="32" cy="32" r="31" fill={`url(#${g}h)`} />
    <g className="si-float">
      <circle cx="32" cy="32" r="19" fill={`url(#${g}s)`} />
      <circle cx="32" cy="32" r="19" fill="none" stroke="#e6ddff" strokeWidth="1.200" opacity=".6" />
      <path d="M22 24C25 19 31 17 36 18" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" opacity=".6" />
      <path className="si-glint" d="M32 22l2.400 6.200 6.200 2.400-6.200 2.400L32 39.200l-2.400-6.200-6.200-2.400 6.200-2.400z" fill="#fff" />
    </g>
    <g className="si-orbit"><ellipse cx="32" cy="32" rx="28" ry="9" fill="none" stroke="#bfb0ff" strokeWidth="2" opacity=".85" transform="rotate(-24 32 32)" /><circle cx="56" cy="22" r="3" fill="#fff" /></g>
    <path className="si-twinkle si-twinkle-a" d="M10 12l1.200 3.200 3.200 1.200-3.200 1.200L10 21l-1.200-3.400-3.200-1.200 3.200-1.200z" fill="#fff" />
  </svg>;
}
