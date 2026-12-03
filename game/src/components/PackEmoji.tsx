import type { ReactNode } from 'react';

// ASA's own emoji: every sticker of the shop packs is drawn here, flat colour with a thin dark outline, instead of the phone's system emoji.
const O = { stroke: '#0b1428', strokeOpacity: 0.6, strokeWidth: 1.3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const Spark = ({ x, y, s = 4 }: { x: number; y: number; s?: number }) => <path d={`M${x} ${y - s}l${s * 0.28} ${s * 0.72} ${s * 0.72} ${s * 0.28}-${s * 0.72} ${s * 0.28}-${s * 0.28} ${s * 0.72}-${s * 0.28}-${s * 0.72}-${s * 0.72}-${s * 0.28} ${s * 0.72}-${s * 0.28}z`} fill="#fff" />;

function Face({ mood }: { mood: 'cool' | 'hot' | 'sigh' | 'party' }) {
  const hot = mood === 'hot';
  return <>
    <defs>
      <radialGradient id={'pe-face-' + mood} cx="0.38" cy="0.3" r="0.8"><stop offset="0" stopColor={hot ? '#ffb199' : '#fff0a0'} /><stop offset="0.55" stopColor={hot ? '#ff6a4a' : '#ffd24a'} /><stop offset="1" stopColor={hot ? '#c2321c' : '#e8981c'} /></radialGradient>
    </defs>
    <circle cx="24" cy="25" r="18" fill={'url(#pe-face-' + mood + ')'} {...O} />
    <path d="M10 18a15 15 0 0 1 9-9" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    {mood === 'cool' && <>
      <path d="M9.500 21h29v3.500c0 3-2.500 5-5.500 5s-5-2-5.500-4.500h-7C20 27.500 18 29.500 15 29.500S9.500 27.500 9.500 24.500z" fill="#101827" {...O} />
      <path d="M12 23.500l5-1M27 23.500l5-1" stroke="#7fa0ff" strokeWidth="1.300" strokeLinecap="round" />
      <path d="M17 34q7 5 14 0" stroke="#7a3a08" strokeWidth="1.800" fill="none" strokeLinecap="round" />
    </>}
    {hot && <>
      <path d="M13 21q3-3 6 0M29 21q3-3 6 0" stroke="#3a0d05" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M16 32q8 -4 16 0q-1 8 -8 8t-8-8z" fill="#5a0d0d" {...O} />
      <path d="M21 36q3 5 6 0v4q-3 3-6 0z" fill="#ff7a9a" {...O} />
      <path d="M38 8q4 6 0 9q-4-3 0-9z" fill="#7fd6ff" {...O} />
    </>}
    {mood === 'sigh' && <>
      <path d="M12 23q3 2.500 6 0M28 23q3 2.500 6 0" stroke="#4a2a05" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="18" cy="34" rx="3.500" ry="2.600" fill="#7a3a08" />
      <circle cx="32" cy="35" r="4" fill="#e9f4ff" {...O} /><circle cx="38" cy="31" r="3" fill="#e9f4ff" {...O} /><circle cx="39" cy="38" r="2.400" fill="#e9f4ff" {...O} />
    </>}
    {mood === 'party' && <>
      <circle cx="17" cy="25" r="2.600" fill="#3a2200" /><circle cx="31" cy="25" r="2.600" fill="#3a2200" />
      <circle cx="17.800" cy="24.200" r="0.9" fill="#fff" /><circle cx="31.800" cy="24.200" r="0.9" fill="#fff" />
      <path d="M15 31q9 9 18 0z" fill="#5a1a0d" {...O} />
      <path d="M31 2 38 19 21 15z" fill="#3a62d6" {...O} />
      <path d="M26 8.500 33 11M24 12.500 35 15.500" stroke="#ffd65a" strokeWidth="2" strokeLinecap="round" />
      <circle cx="31" cy="2.500" r="2.800" fill="#ffd65a" {...O} />
      <circle cx="40" cy="14" r="1.800" fill="#ff5470" /><circle cx="8" cy="30" r="1.600" fill="#6fffc8" /><circle cx="41" cy="30" r="1.500" fill="#6f9bff" />
    </>}
  </>;
}

const ART: Record<string, ReactNode> = {
  '🏒': <>
    <path d="M34 5 21 32" stroke="#d9a25a" strokeWidth="5" strokeLinecap="round" />
    <path d="M22 28c1 7-3 11-13 11l-1-5c5 0 7-1 7-5z" fill="#2f69e5" {...O} />
    <path d="M30 12 25 22" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.400" strokeLinecap="round" />
    <ellipse cx="35" cy="40" rx="9" ry="3.800" fill="#0f1830" {...O} /><ellipse cx="35" cy="38" rx="9" ry="3.800" fill="#25325a" {...O} /><path d="M28 37.200a8 3 0 0 1 6-1.600" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.200" fill="none" strokeLinecap="round" />
    <Spark x={9} y={11} s={4} />
  </>,
  '🥅': <>
    <path d="M7 40V15q0-5 5-5h24q5 0 5 5v25" stroke="#e03a3a" strokeWidth="4" fill="rgba(160,190,255,0.16)" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7 40V15q0-5 5-5h24q5 0 5 5v25" stroke="#0b1428" strokeOpacity="0.45" strokeWidth="0.9" fill="none" />
    <path d="M13 12v28M19 12v28M25 12v28M31 12v28M37 12v28M9 18h30M9 25h30M9 32h30" stroke="#dfe9ff" strokeOpacity="0.55" strokeWidth="0.9" />
    <ellipse cx="25" cy="38" rx="6" ry="2.400" fill="#0f1830" {...O} />
  </>,
  '🥇': <>
    <path d="M13 4l8 15h6L19 4z" fill="#2f69e5" {...O} /><path d="M35 4l-8 15h-6l8-15z" fill="#eef3ff" {...O} />
    <circle cx="24" cy="30" r="14" fill="#c98a1a" {...O} /><circle cx="24" cy="29" r="13" fill="#ffd65a" {...O} />
    <circle cx="24" cy="29" r="9.500" fill="none" stroke="#fff3b0" strokeWidth="1.200" /><circle cx="24" cy="29" r="9.500" fill="none" stroke="#a8680f" strokeOpacity="0.6" strokeWidth="0.6" strokeDasharray="1 1.500" />
    <path d="M21 24.500l3-2v13" stroke="#7a4a0a" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M21 24.500l3-2v13" stroke="#fff8d0" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M14 22a11 11 0 0 1 6-6" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.500" fill="none" strokeLinecap="round" />
  </>,
  '🧊': <>
    <path d="M9 15 24 7l15 8v18l-15 8-15-8z" fill="#7fdcf2" {...O} />
    <path d="M9 15 24 23l15-8-15-8z" fill="#e9fcff" {...O} /><path d="M24 23v18l-15-8V15z" fill="#4eb8e0" {...O} /><path d="M24 23v18l15-8V15z" fill="#2b86c0" {...O} />
    <path d="M13 17.500l7 3.700M14 24v6" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.400" strokeLinecap="round" />
    <Spark x={39} y={9} s={4} />
  </>,
  '🔥': <>
    <path d="M24 4c2 8 12 12 12 24a12 12 0 0 1-24 0c0-5 3-8 5-10 0 4 2 6 4 6-2-7 0-14 3-20z" fill="#ff6a1a" {...O} />
    <path d="M24 17c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 3 4-1-5-1-9 1-12z" fill="#ffb02e" {...O} />
    <path d="M24 29c1 3 4 4 4 8a4 4 0 0 1-8 0c0-3 3-4 4-8z" fill="#fff1a8" />
  </>,
  '🏆': <>
    <path d="M13 8h22v9c0 8-5 13-11 13S13 25 13 17z" fill="#ffd65a" {...O} />
    <path d="M13 11H7c0 7 3 11 8 12M35 11h6c0 7-3 11-8 12" stroke="#e0a020" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M17 11v7c0 4 2 7 4 8" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.800" fill="none" strokeLinecap="round" />
    <path d="M21 30h6v6h-6z" fill="#c98a1a" {...O} /><rect x="14" y="36" width="20" height="6" rx="1.500" fill="#2f69e5" {...O} /><path d="M18 39h12" stroke="#ffd65a" strokeWidth="1.600" strokeLinecap="round" />
  </>,
  '💪': <>
    <g stroke="#0b1428" strokeOpacity="0.6" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" fill="#0b1428" fillOpacity="0.6">
      <rect x="14" y="28" width="30" height="13" rx="6.500" /><ellipse cx="30" cy="25" rx="11" ry="8" /><rect x="8" y="12" width="12" height="26" rx="6" /><rect x="6" y="4" width="15" height="13" rx="4.500" />
    </g>
    <rect x="14" y="28" width="30" height="13" rx="6.500" fill="#f2b583" /><ellipse cx="30" cy="25" rx="11" ry="8" fill="#f5c196" /><rect x="8" y="12" width="12" height="26" rx="6" fill="#f2b583" /><rect x="6" y="4" width="15" height="13" rx="4.500" fill="#f7c9a0" />
    <path d="M10 10h9M10.500 13.500h8" stroke="#c98a5a" strokeWidth="1.200" strokeLinecap="round" />
    <path d="M23 21q7-4 12 1" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.600" fill="none" strokeLinecap="round" />
    <path d="M30 31q4 2 9 0" stroke="#d98e5a" strokeWidth="1.400" fill="none" strokeLinecap="round" />
    <path d="M36 12l3-3.500M41 17l3.500-1" stroke="#ffd65a" strokeWidth="2" strokeLinecap="round" />
  </>,
  '🏋️': <>
    <rect x="3" y="19" width="5" height="12" rx="1.500" fill="#1b3a8f" {...O} /><rect x="8" y="14" width="6" height="22" rx="2" fill="#2f69e5" {...O} />
    <rect x="40" y="19" width="5" height="12" rx="1.500" fill="#1b3a8f" {...O} /><rect x="34" y="14" width="6" height="22" rx="2" fill="#2f69e5" {...O} />
    <rect x="14" y="23" width="20" height="4" rx="1.500" fill="#c9d3ea" {...O} /><path d="M16 24.200h16" stroke="#fff" strokeOpacity="0.8" strokeWidth="1" />
    <path d="M10 18v14" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.200" strokeLinecap="round" /><path d="M37 18v14" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.200" strokeLinecap="round" />
    <Spark x={24} y={9} s={4} />
  </>,
  '⚡': <>
    <path d="M28 3 9 27h12l-3 18 21-26H26z" fill="#ffd65a" {...O} /><path d="M28 3 9 27h12z" fill="#fff3b0" opacity="0.7" />
    <path d="M26 9 17 22" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.600" strokeLinecap="round" />
  </>,
  '🥵': <Face mood="hot" />,
  '🍗': <>
    <path d="M14 36l-7 3c-2 1-4-1-3-3 .5-1.500 2-1.500 2.500-3 .5-2 3-3 5-1.500z" fill="#f5ecd8" {...O} /><circle cx="6" cy="39" r="2.800" fill="#f5ecd8" {...O} />
    <path d="M17 14c8-8 22-4 24 6 1 8-5 15-13 17-6 2-11-1-13-6-1-5-1-12 2-17z" fill="#c8641c" {...O} />
    <path d="M22 16c5-4 12-3 15 2" stroke="#ffb35c" strokeWidth="2.400" fill="none" strokeLinecap="round" /><path d="M20 24c-1 4 0 8 3 10" stroke="#7a3a08" strokeOpacity="0.55" strokeWidth="1.500" fill="none" strokeLinecap="round" />
  </>,
  '😎': <Face mood="cool" />,
  '🌊': <>
    <path d="M3 34c4-12 14-22 26-20 8 1 14 7 16 15v13H3z" fill="#2f69e5" {...O} />
    <path d="M12 30c3-7 9-11 16-10 5 1 8 4 9 8-5-3-9-3-13-1-4 2-8 3-12 3z" fill="#7fb4ff" />
    <path d="M24 18c4-1 8 1 9 4" stroke="#fff" strokeWidth="1.800" fill="none" strokeLinecap="round" />
    <path d="M7 40q5-3 10 0t10 0t10 0" stroke="#e9f4ff" strokeOpacity="0.8" strokeWidth="1.500" fill="none" strokeLinecap="round" />
    <circle cx="38" cy="14" r="1.800" fill="#e9f4ff" />
  </>,
  '😮‍💨': <Face mood="sigh" />,
  '✨': <>
    <path d="M20 6l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" fill="#ffd65a" {...O} /><path d="M20 6l4 12-4 4z" fill="#fff3b0" />
    <path d="M37 24l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#6fffc8" {...O} /><path d="M38 4l1.500 4 4 1.500-4 1.500L38 15l-1.500-4-4-1.500 4-1.500z" fill="#fff" {...O} />
  </>,
  '🎧': <>
    <path d="M8 28V24a16 16 0 0 1 32 0v4" stroke="#0b1428" strokeOpacity="0.55" strokeWidth="6" fill="none" strokeLinecap="round" /><path d="M8 28V24a16 16 0 0 1 32 0v4" stroke="#2f69e5" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M13 17a13 13 0 0 1 8-5" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.400" fill="none" strokeLinecap="round" />
    <rect x="5" y="25" width="11" height="17" rx="5" fill="#101827" {...O} /><rect x="32" y="25" width="11" height="17" rx="5" fill="#101827" {...O} />
    <rect x="8" y="28" width="5" height="11" rx="2.500" fill="#ffd65a" /><rect x="35" y="28" width="5" height="11" rx="2.500" fill="#ffd65a" />
  </>,
  '🎉': <>
    <path d="M6 42 16 15l17 17z" fill="#ffd65a" {...O} /><path d="M6 42 11 28l9 9z" fill="#ff9a3a" /><path d="M16 15l6 6M12 25l12 12" stroke="#c98a1a" strokeWidth="1.200" strokeLinecap="round" />
    <circle cx="34" cy="10" r="2.200" fill="#ff5470" /><circle cx="42" cy="21" r="2" fill="#6fffc8" /><circle cx="26" cy="7" r="1.800" fill="#6f9bff" />
    <path d="M30 18c3-1 5-4 5-7M34 26c3 1 6 0 8-2" stroke="#ff5470" strokeWidth="1.800" fill="none" strokeLinecap="round" /><path d="M24 14l1-5" stroke="#ffd65a" strokeWidth="2" strokeLinecap="round" />
  </>,
  '🥳': <Face mood="party" />,
  '🎯': <>
    <circle cx="22" cy="26" r="17" fill="#eef3ff" {...O} /><circle cx="22" cy="26" r="13" fill="#e03a3a" {...O} /><circle cx="22" cy="26" r="9" fill="#eef3ff" {...O} /><circle cx="22" cy="26" r="5" fill="#e03a3a" {...O} />
    <path d="M22 26 40 8" stroke="#c9d3ea" strokeWidth="3" strokeLinecap="round" /><path d="M22 26 40 8" stroke="#0b1428" strokeOpacity="0.5" strokeWidth="0.8" />
    <path d="M38 5l5 0-1 5-4 0z M42 9l0-5 5 5" fill="#ffd65a" {...O} />
  </>,
  '🚀': <>
    <path d="M24 3c8 6 11 16 9 27H15c-2-11 1-21 9-27z" fill="#eef3ff" {...O} />
    <path d="M24 3c3 2 5 5 7 8-4 0-9 0-14 0 2-3 4-6 7-8z" fill="#e03a3a" {...O} />
    <circle cx="24" cy="19" r="4.400" fill="#2f69e5" {...O} /><circle cx="22.800" cy="17.800" r="1.200" fill="#fff" />
    <path d="M15 24 8 34l9-2zM33 24l7 10-9-2z" fill="#2f69e5" {...O} />
    <path d="M19 31h10l-5 13z" fill="#ffb02e" {...O} /><path d="M21.500 31h5l-2.500 7z" fill="#fff1a8" />
  </>,
  '💥': <>
    <path d="M24 3l4.500 11 11-5-5 11 11 4-11 5 6 11-12-4-4.500 11-4.500-11-12 4 6-11-11-5 11-4-5-11 11 5z" fill="#ff6a1a" {...O} />
    <path d="M24 11l3 8 8-3-4 8 7 3-8 3 3 8-8-3-3 7-3-7-8 3 3-8-8-3 7-3-4-8 8 3z" fill="#ffd65a" />
    <circle cx="24" cy="25" r="5" fill="#fff6c2" />
  </>,
  '🏅': <>
    <path d="M14 4l7 14h6l7-14h-6l-4 8-4-8z" fill="#2f69e5" {...O} /><path d="M20 4l4 8" stroke="#eef3ff" strokeWidth="2" strokeLinecap="round" />
    <circle cx="24" cy="31" r="13" fill="#a8602a" {...O} /><circle cx="24" cy="30" r="12" fill="#e8a05a" {...O} /><circle cx="24" cy="30" r="8.500" fill="none" stroke="#ffe0b8" strokeWidth="1.200" />
    <path d="M24 24.500l1.700 3.500 3.800.5-2.800 2.600.7 3.800-3.400-1.900-3.400 1.900.7-3.800-2.800-2.600 3.800-.5z" fill="#fff3d8" stroke="#7a3f12" strokeOpacity="0.55" strokeWidth="0.8" strokeLinejoin="round" />
  </>,
};

export function hasPackEmoji(ch: string) { return ch in ART; }

export default function PackEmoji({ ch, size = 28 }: { ch: string; size?: number }) {
  const art = ART[ch];
  if (!art) return <>{ch}</>;
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none" style={{ display: 'block', overflow: 'visible' }}>{art}</svg>;
}
