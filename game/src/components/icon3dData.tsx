import type { ReactNode } from 'react';
import { Binary, CigaretteOff, Coffee, LayoutGrid, Pill, TestTubes } from 'lucide-react';

// Static geometry ported from codex-handoff/asa-3d.js; no runtime markup parsing.
export const ICON_TONES = {
  "gold": [
    "#FFF8C9",
    "#FFD84A",
    "#F59E0B",
    "#B35F00"
  ],
  "ice": [
    "#f0f2f7",
    "#82a4ef",
    "#386fe6",
    "#1749b6"
  ],
  "blue": [
    "#e3e7f0",
    "#87a8f0",
    "#3e73e7",
    "#1b449c"
  ],
  "mint": [
    "#DCFFEE",
    "#72F2B8",
    "#27CB8C",
    "#0F7C57"
  ],
  "coral": [
    "#FFE3DC",
    "#FF9484",
    "#F2483F",
    "#9C1D27"
  ],
  "violet": [
    "#F0E9FF",
    "#BFA6FF",
    "#8459F2",
    "#47269E"
  ],
  "steel": [
    "#FFFFFF",
    "#e4e8f1",
    "#b4b6bd",
    "#6f7380"
  ],
  "bronze": [
    "#FFE8D0",
    "#F4AA6C",
    "#CB6B2C",
    "#7B3B13"
  ],
  "silver": [
    "#FFFFFF",
    "#e7eaf2",
    "#b8bbc2",
    "#767b88"
  ]
} as const;

export type IconTone = keyof typeof ICON_TONES;
export interface IconArtwork {
  primary: IconTone;
  accent: IconTone;
  viewBox: 24 | 48;
  draw: (primary: string, accent: string, white: string) => ReactNode;
}

export const ICON_ART = {
  routine: { primary: 'blue', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <rect x="9" y="7" width="30" height="37" rx="7" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="14" y="13" width="20" height="26" rx="4" fill="#121214"/><rect x="17" y="3" width="14" height="10" rx="4" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="m17.5 20 2.2 2.2 4-4.4M17.5 28 19.7 30.200l4-4.4" fill="none" stroke={B} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M27 20.500h5M27 28.500h5" stroke="#8c909b" strokeWidth="2.4" strokeLinecap="round"/><path d="M17.5 35.500h14" stroke="#214083" strokeWidth="2.4" strokeLinecap="round"/> </>) },
  quiz: { primary: 'violet', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M24 3.5 41 13v20L24 43.5 7 33V13Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M24 9 36 16v16L24 38.5 12 32V16Z" fill="#121214" opacity=".85"/><path d="M19.5 20.5a4.8 4.8 0 1 1 7.2 4.100c-1.500.9-2.400 1.800-2.400 3.400" fill="none" stroke={W} strokeWidth="3.6" strokeLinecap="round"/><circle cx="24.300" cy="33" r="2.300" fill={W}/><path d="M40 3l1.4000000000000001 3.5999999999999996 3.5999999999999996 1.4000000000000001-3.5999999999999996 1.4000000000000001-1.4000000000000001 3.5999999999999996-1.4000000000000001-3.5999999999999996-3.5999999999999996-1.4000000000000001 3.5999999999999996-1.4000000000000001Z" fill={B}/> </>) },
  battle: { primary: 'coral', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <path d="M9 8 31 33" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="8.1" strokeLinecap="round" strokeLinejoin="round"/><path d="M9 8 31 33" fill="none" stroke={F} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M39 8 17 33" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="8.1" strokeLinecap="round" strokeLinejoin="round"/><path d="M39 8 17 33" fill="none" stroke={F} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M31 34.5h9M17 34.5H8" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="8.1" strokeLinecap="round" strokeLinejoin="round"/><path d="M31 34.5h9M17 34.5H8" fill="none" stroke={F} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M10 9 29 31M38 9 19 31" stroke="#fff" strokeOpacity=".5" strokeWidth="1.400" strokeLinecap="round"/><ellipse cx="24" cy="41.500" rx="9" ry="3.400" fill="#121214" stroke={B} strokeWidth="1.800"/> </>) },
  strength: { primary: 'gold', accent: 'steel', viewBox: 48, draw: (F, B, W) => (<> <path d="M5 24h38" stroke={B} strokeWidth="4" strokeLinecap="round"/><rect x="11" y="10" width="7" height="28" rx="3" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="30" y="10" width="7" height="28" rx="3" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="5" y="15" width="5" height="18" rx="2.200" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="38" y="15" width="5" height="18" rx="2.200" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="18" y="21" width="12" height="6" rx="2" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  nutrition: { primary: 'mint', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <path d="M24 15c-4.5-3.6-14-2.6-15 7-1 9.500 4.500 21.500 11 21.500 1.800 0 2.800-1 4-1s2.200 1 4 1c6.500 0 12-12 11-21.500-1-9.600-10.500-10.600-15-7Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M24 15c0-4.500 2-8 6.500-9.500" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round"/><path d="M27 10c3.500-4 8.500-3.500 10.500-2-1 4-6 6-10.500 2Z" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M13 24c0-4 2.500-6.500 5.500-7" stroke="#fff" strokeOpacity=".6" strokeWidth="2.400" fill="none" strokeLinecap="round"/> </>) },
  recovery: { primary: 'coral', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M24 43C11 34.500 5 27 5 19a10 10 0 0 1 19-4.500A10 10 0 0 1 43 19c0 8-6 15.500-19 24Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M9 25h9l3.500-7 5 14 4-9 2 2h8" fill="none" stroke={W} strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round"/><path d="M40 1l1.4000000000000001 3.5999999999999996 3.5999999999999996 1.4000000000000001-3.5999999999999996 1.4000000000000001-1.4000000000000001 3.5999999999999996-1.4000000000000001-3.5999999999999996-3.5999999999999996-1.4000000000000001 3.5999999999999996-1.4000000000000001Z" fill={B}/> </>) },
  mobility: { primary: 'ice', accent: 'mint', viewBox: 48, draw: (F, B, W) => (<> <circle cx="24" cy="9" r="5" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M24 16v13M24 29l-9 13M24 29l9 13M9 21c9-6 21-6 30 0" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="8.1" strokeLinecap="round" strokeLinejoin="round"/><path d="M24 16v13M24 29l-9 13M24 29l9 13M9 21c9-6 21-6 30 0" fill="none" stroke={F} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 34a21 21 0 0 0 6 6M43 34a21 21 0 0 1-6 6" fill="none" stroke={B} strokeWidth="2.800" strokeLinecap="round"/> </>) },
  habits: { primary: 'mint', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M40 24a16 16 0 1 1-5-11.500" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="7.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M40 24a16 16 0 1 1-5-11.500" fill="none" stroke={F} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/><path d="M36 5v10.500H25.500" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="7.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M36 5v10.500H25.500" fill="none" stroke={F} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/><path d="m16.500 24.500 5.500 5.500 10-11.500" fill="none" stroke={W} strokeWidth="3.800" strokeLinecap="round" strokeLinejoin="round"/> </>) },
  body: { primary: 'violet', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <rect x="6" y="9" width="36" height="34" rx="11" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M13 23a11 11 0 0 1 22 0Z" fill="#121214"/><path d="M24 23 29.500 14.500" stroke={B} strokeWidth="3" strokeLinecap="round"/><circle cx="24" cy="23" r="2.200" fill={B}/><rect x="14" y="31" width="9" height="6" rx="3" fill="#121214" opacity=".7"/><rect x="25" y="31" width="9" height="6" rx="3" fill="#121214" opacity=".7"/> </>) },
  health: { primary: 'coral', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M24 3.5 40 9v13c0 10.500-6.500 17.500-16 22.500C14.500 39.500 8 32.500 8 22V9Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M24 8.500 35 12.500v9.500c0 7.500-4.500 12.500-11 16.500C17.500 34.500 13 29.500 13 22v-9.500Z" fill="#121214" opacity=".5"/><rect x="21" y="14" width="6" height="19" rx="2" fill={W}/><rect x="14.500" y="20.500" width="19" height="6" rx="2" fill={W}/> </>) },
  target: { primary: 'blue', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <circle cx="24" cy="27" r="17" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="24" cy="27" r="12.500" fill="#121214"/><path d="M24 17.500v2.500M14.500 27H17M31 27h2.500M17.300 20.300l1.800 1.800M30.700 20.300l-1.800 1.800" stroke={W} strokeWidth="2.200" strokeLinecap="round"/><path d="M24 27 31 18.500" stroke={B} strokeWidth="3.200" strokeLinecap="round"/><circle cx="24" cy="27" r="3" fill={B}/><rect x="20" y="5" width="8" height="5" rx="2" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  books: { primary: 'blue', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <rect x="6" y="31" width="36" height="10" rx="3" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="9" y="20" width="31" height="10" rx="3" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><g transform="rotate(-10 20 14)"><rect x="11" y="6" width="26" height="10" rx="3" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/></g><path d="M12 36h24M14 25h20" stroke={W} strokeOpacity=".6" strokeWidth="2" strokeLinecap="round"/> </>) },
  films: { primary: 'violet', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <rect x="6" y="20" width="36" height="22" rx="5" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M6 20 9.500 9l32 6-1.500 5Z" fill="#121214" stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M13 10.500 17 20M22 12l4 8M31 13.500 35 20" stroke={B} strokeWidth="4" strokeLinecap="round"/><path d="m20 25 10 6-10 6Z" fill={W}/> </>) },
  legends: { primary: 'gold', accent: 'coral', viewBox: 48, draw: (F, B, W) => (<> <path d="M6 36 4 14l11 8 9-14 9 14 11-8-2 22Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="6" y="37" width="36" height="6" rx="2.500" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="24" cy="29" r="3.300" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="14" cy="30" r="2.200" fill={W}/><circle cx="34" cy="30" r="2.200" fill={W}/><circle cx="4" cy="13" r="2.600" fill={B}/><circle cx="44" cy="13" r="2.600" fill={B}/><circle cx="24" cy="7" r="2.800" fill={B}/> </>) },
  club: { primary: 'blue', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <path d="M24 3 41 9v14c0 10-7 17-17 22C14 40 7 33 7 23V9Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M24 3 41 9v8H7V9Z" fill={B} opacity=".9"/><path d="m24 21 3 6.200 6.800.8-5 4.700 1.300 6.800L24 36l-6.100 3.500 1.300-6.800-5-4.700 6.800-.8Z" fill={W}/> </>) },
  manager: { primary: 'mint', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <rect x="5" y="8" width="38" height="32" rx="7" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="9" y="12" width="30" height="24" rx="4" fill="#121214" opacity=".55"/><path d="M24 12v24" stroke={W} strokeOpacity=".6" strokeWidth="1.600"/><circle cx="24" cy="24" r="5" fill="none" stroke={W} strokeOpacity=".6" strokeWidth="1.600"/><path d="m13 17 5 5m0-5-5 5m3 6 5 5m0-5-5 5" stroke={B} strokeWidth="2.600" strokeLinecap="round"/><circle cx="33" cy="18" r="2.800" fill="none" stroke={W} strokeWidth="2.200"/><circle cx="32" cy="31" r="2.800" fill="none" stroke={W} strokeWidth="2.200"/> </>) },
  cards: { primary: 'violet', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <g transform="rotate(-16 16 28)"><rect x="6" y="10" width="20" height="29" rx="4.500" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="9.500" y="13.500" width="13" height="22" rx="2.500" fill="#121214" opacity=".5"/></g><g transform="rotate(14 32 28)"><rect x="22" y="9" width="20" height="29" rx="4.500" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/></g><rect x="14" y="7" width="20" height="30" rx="4.500" fill={W} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="m24 15 2.500 5.400 5.900.7-4.300 4 1.100 5.800L24 28l-5.200 2.900 1.100-5.800-4.300-4 5.900-.7Z" fill={F}/> </>) },
  chess: { primary: 'gold', accent: 'coral', viewBox: 48, draw: (F, B, W) => (<> <path d="M14 40h22v-3c0-5-4-6.500-5.500-11l5-3.500C35 15 30 7 22 7c-2 0-4 .5-5 1.500L14 13l3.500 3-6 6c-1.500 1.500 0 4.500 2.500 4l5-3c-1 4-6 6-6 13Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="24" cy="15" r="1.900" fill="#121214"/><path d="M25 7c5 1 9 5 10 11" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round"/><rect x="10" y="40" width="28" height="5" rx="2.500" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  checkers: { primary: 'coral', accent: 'steel', viewBox: 48, draw: (F, B, W) => (<> <ellipse cx="17" cy="35" rx="13" ry="5.500" fill="#121214" stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><ellipse cx="17" cy="31" rx="13" ry="5.500" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><ellipse cx="17" cy="31" rx="7.500" ry="3" fill="none" stroke={W} strokeOpacity=".6" strokeWidth="1.400"/><ellipse cx="31" cy="23" rx="12" ry="5" fill="#121214" stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><ellipse cx="31" cy="19" rx="12" ry="5" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><ellipse cx="31" cy="19" rx="6.500" ry="2.600" fill="none" stroke="#121214" strokeOpacity=".5" strokeWidth="1.400"/> </>) },
  anchor: { primary: 'ice', accent: 'steel', viewBox: 48, draw: (F, B, W) => (<> <circle cx="24" cy="9" r="4.500" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="6.200"/><circle cx="24" cy="9" r="4.500" fill="none" stroke={F} strokeWidth="3.600"/><path d="M24 14v26M14 22h20" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="6.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M24 14v26M14 22h20" fill="none" stroke={F} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 28c0 8 7 13 16 13s16-5 16-13" fill="none" stroke="#050506" strokeOpacity=".5" strokeWidth="6.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 28c0 8 7 13 16 13s16-5 16-13" fill="none" stroke={F} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><path d="m6 26 2 5 5-2M42 26l-2 5-5-2" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/> </>) },
  puck: { primary: 'ice', accent: 'blue', viewBox: 48, draw: (F, B, W) => (<> <ellipse cx="24" cy="31" rx="19" ry="8" fill="#121214" stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M5 22v9a19 8 0 0 0 38 0v-9Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><ellipse cx="24" cy="22" rx="19" ry="8" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><ellipse cx="24" cy="22" rx="12" ry="4.800" fill="#121214" opacity=".6"/><path d="m24 18.500 1.200 2.600 2.800.4-2 2 .5 2.800-2.500-1.300-2.500 1.300.5-2.800-2-2 2.800-.4Z" fill={W}/> </>) },
  coach: { primary: 'mint', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M9 7h30a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H24l-9 8v-8H9a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="15" cy="21" r="2.800" fill={W}/><circle cx="24" cy="21" r="2.800" fill={W}/><circle cx="33" cy="21" r="2.800" fill={W}/><path d="M38 1l1.4000000000000001 3.5999999999999996 3.5999999999999996 1.4000000000000001-3.5999999999999996 1.4000000000000001-1.4000000000000001 3.5999999999999996-1.4000000000000001-3.5999999999999996-3.5999999999999996-1.4000000000000001 3.5999999999999996-1.4000000000000001Z" fill={B}/> </>) },
  constructor: { primary: 'blue', accent: 'gold', viewBox: 48, draw: (F: string, B: string, W: string) => (<> <rect x="5" y="5" width="17" height="17" rx="5" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="26" y="5" width="17" height="17" rx="5" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="5" y="26" width="17" height="17" rx="5" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="34.500" cy="34.500" r="10" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M34.500 29v11M29 34.500h11" stroke="#121214" strokeWidth="3.400" strokeLinecap="round"/><path d="M10 13.500h7M31 13.500h7M10 34.500h7" stroke={W} strokeOpacity=".7" strokeWidth="2.200" strokeLinecap="round"/> </>) },
  program: { primary: 'ice', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <rect x="5" y="8" width="38" height="35" rx="8" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="5" y="8" width="38" height="11" rx="6" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M15 3.500v8M33 3.500v8" stroke="#121214" strokeWidth="4.500" strokeLinecap="round"/><path d="M15 3.500v8M33 3.500v8" stroke={W} strokeWidth="2" strokeLinecap="round"/><g fill={W}><rect x="11" y="25" width="6" height="5" rx="1.500"/><rect x="21" y="25" width="6" height="5" rx="1.500"/><rect x="31" y="25" width="6" height="5" rx="1.500"/><rect x="11" y="34" width="6" height="5" rx="1.500"/></g><rect x="21" y="34" width="6" height="5" rx="1.500" fill={B}/> </>) },
  video: { primary: 'coral', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <rect x="5" y="11" width="29" height="26" rx="8" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="m34 20 10-6v20l-10-6Z" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="m15 18 10 6-10 6Z" fill={W}/><circle cx="12" cy="16" r="2" fill={W} opacity=".7"/> </>) },
  anon: { primary: 'steel', accent: 'violet', viewBox: 48, draw: (F, B, W) => (<> <path d="M6 17c0-6 8-9 18-9s18 3 18 9c0 12-7 24-18 24S6 29 6 17Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><ellipse cx="16" cy="21" rx="5" ry="3.600" fill="#121214"/><ellipse cx="32" cy="21" rx="5" ry="3.600" fill="#121214"/><path d="M17 32c4 3 10 3 14 0" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round"/><path d="m23 24 1 4" stroke="#121214" strokeWidth="2" strokeLinecap="round"/> </>) },
  psych: { primary: 'violet', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M10 24c0-9 6-17 15-17 8 0 13 6 13 13 0 5-3 7-5 9v9H18v-8c-5-1-8-3-8-6Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M27 9l2.24 5.76 5.76 2.24-5.76 2.24-2.24 5.76-2.24-5.76-5.76-2.24 5.76-2.24Z" fill={W}/><circle cx="37" cy="8" r="3" fill={B}/><path d="M14 43h20" stroke={B} strokeWidth="3" strokeLinecap="round"/> </>) },
  rehab: { primary: 'mint', accent: 'coral', viewBox: 48, draw: (F, B, W) => (<> <rect x="5" y="14" width="38" height="28" rx="8" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M17 14v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3" fill="none" stroke={B} strokeWidth="3.600" strokeLinecap="round"/><rect x="21" y="21" width="6" height="14" rx="2" fill={W}/><rect x="17" y="25" width="14" height="6" rx="2" fill={W}/> </>) },
  path: { primary: 'mint', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <path d="M10 5v38" stroke={B} strokeWidth="4.500" strokeLinecap="round"/><path d="M13 8c6-3 10 3 16 0 3-1.500 6-1.500 8-.5v17c-2-1-5-1-8 .5-6 3-10-3-16 0Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M17 15.500c3-1 5 1 8 0M17 21c3-1 5 1 8 0" stroke={W} strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" fill="none"/> </>) },
  pass: { primary: 'gold', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M13 3h9l4 14h-9ZM35 3h-9l-4 14h9Z" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="24" cy="30" r="14" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="24" cy="30" r="9.500" fill="none" stroke={W} strokeOpacity=".75" strokeWidth="2"/><path d="m24 22 2.200 4.600 5 .7-3.600 3.500.9 5L24 33.400l-4.500 2.400.9-5-3.600-3.500 5-.7Z" fill={W}/> </>) },
  home: { primary: 'ice', accent: 'blue', viewBox: 48, draw: (F, B, W) => (<> <path d="M4 23 24 5l20 18-2.500 2.500H38V42H10V25.500H6.500Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M24 5 4 23l2.500 2.500H10L24 12.500l14 13h3.500L44 23Z" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><rect x="19" y="29" width="10" height="13" rx="2.500" fill="#121214"/><rect x="31" y="14" width="5" height="9" rx="1.500" fill={B} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  play: { primary: 'blue', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <path d="M16 9v30c0 2 2 3 4 2L40 26.500c1.600-1 1.600-3 0-4L20 7c-2-1-4 0-4 2Z" fill={W} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M20 15v18l14-9Z" fill={F}/> </>) },
  shop: { primary: 'mint', accent: 'gold', viewBox: 48, draw: (F, B, W) => (<> <path d="M8 17h32l3 25a3 3 0 0 1-3 3.500H8A3 3 0 0 1 5 42Z" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><path d="M16 19v-5a8 8 0 0 1 16 0v5" fill="none" stroke={B} strokeWidth="4" strokeLinecap="round"/><path d="m24 25 2.400 5 5.600.7-4 3.900 1 5.500L24 37.400 19 40.100l1-5.500-4-3.900 5.600-.7Z" fill={W}/> </>) },
  ai: { primary: 'violet', accent: 'ice', viewBox: 48, draw: (F, B, W) => (<> <circle cx="24" cy="25" r="17" fill={F} stroke="#050506" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/><circle cx="24" cy="25" r="12" fill="#121214" opacity=".75"/><path d="m24 14 2.700 7.300L34 24l-7.300 2.700L24 34l-2.700-7.300L14 24l7.300-2.700Z" fill={W}/><path d="M39 2l1.6800000000000002 4.32 4.32 1.6800000000000002-4.32 1.6800000000000002-1.6800000000000002 4.32-1.6800000000000002-4.32-4.32-1.6800000000000002 4.32-1.6800000000000002Z" fill={B}/><path d="M8 34l1.4000000000000001 3.5999999999999996 3.5999999999999996 1.4000000000000001-3.5999999999999996 1.4000000000000001-1.4000000000000001 3.5999999999999996-1.4000000000000001-3.5999999999999996-3.5999999999999996-1.4000000000000001 3.5999999999999996-1.4000000000000001Z" fill={B}/> </>) },
  swords: { primary: 'ice', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <path d="m3 3 8.5 8.5-2.2 2.2L3 7.4ZM21 3l-8.5 8.5 2.2 2.2L21 7.4Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="m14.5 13.5 5.5 5.5M9.5 13.5 4 19" stroke={B} strokeWidth="2.6" strokeLinecap="round"/><circle cx="20.2" cy="19.8" r="1.7" fill={B}/><circle cx="3.8" cy="19.8" r="1.7" fill={B}/> </>) },
  spark: { primary: 'violet', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<> <path d="M10 2.5 12.2 9l6.5 2.2-6.5 2.2L10 20 7.8 13.4 1.3 11.2 7.8 9Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="m19 3.5.9 2.5 2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9Z" fill={B}/><path d="m18.5 15 .6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6Z" fill="#fff"/> </>) },
  coin: { primary: 'gold', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <circle cx="12" cy="12" r="10" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="12" cy="12" r="7.3" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.3"/><path d="M12 6.8 16 17h-2l-.7-1.9h-2.6L10 17H8Zm0 3.4-.9 2.5h1.8Z" fill="#fff" fillRule="evenodd"/> </>) },
  xp: { primary: 'ice', accent: 'blue', viewBox: 24, draw: (F, B, W) => (<> <path d="M12 2 20.5 7v10L12 22 3.5 17V7Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="M13.2 5.5 7.6 13h3.6l-.8 5.5L16.4 11h-3.5Z" fill="#fff"/> </>) },
  gem: { primary: 'violet', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<> <path d="M6.5 3h11l4.5 6L12 21.5 2 9Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="M2 9h20M9.5 3 7.5 9 12 21.5M14.5 3l2 6L12 21.5" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1"/> </>) },
  fire: { primary: 'coral', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <path d="M12 1.8c.8 3.8 6.2 6 6.2 12a6.2 6.2 0 0 1-12.4 0c0-3 1.8-4.6 3-6.8.9.9 1.4 2 1.4 3.2.8-2.4 1.1-5.4 1.8-8.4Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="M12 12.2c2.1 1.7 3.3 3.2 3.3 4.9a3.3 3.3 0 0 1-6.6 0c0-1.4.8-2.6 1.8-3.5.3.9.7 1.3 1.5 1.3-.3-.9-.2-1.8 0-2.7Z" fill={B}/> </>) },
  chest: { primary: 'blue', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <rect x="2.5" y="10.5" width="19" height="11" rx="2.2" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="M2.5 11V9.5A6.5 6.5 0 0 1 9 3h6a6.5 6.5 0 0 1 6.5 6.5V11Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><rect x="2.5" y="10" width="19" height="2.4" fill={B}/><rect x="5.5" y="4.4" width="2.2" height="17" fill={B} opacity=".95"/><rect x="16.3" y="4.4" width="2.2" height="17" fill={B} opacity=".95"/><rect x="9.8" y="10.8" width="4.4" height="5.6" rx="1.2" fill={B} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="12" cy="13.4" r=".9" fill="#5a3500"/> </>) },
  trophy: { primary: 'gold', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <path d="M6.5 3h11v6.5a5.5 5.5 0 0 1-11 0Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="M6.5 5H3.2v2.2a3.6 3.6 0 0 0 3.7 3.6M17.5 5h3.3v2.2a3.6 3.6 0 0 1-3.7 3.6" fill="none" stroke={B} strokeWidth="1.8" strokeLinecap="round"/><rect x="10.6" y="14.6" width="2.8" height="3.4" fill={B}/><path d="M7.5 18h9l1 3h-11Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  crown: { primary: 'gold', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<> <path d="M2.5 8 7 12l5-7.5L17 12l4.5-4-1.8 11.5H4.3Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><rect x="4.3" y="19.5" width="15.4" height="2.4" rx="1" fill={B} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="12" cy="14.8" r="1.5" fill={B}/> </>) },
  medal: { primary: 'gold', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<> <path d="M7 2h4l1.5 6h-4ZM17 2h-4l-1.5 6h4Z" fill={B}/><circle cx="12" cy="15" r="6.8" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="12" cy="15" r="4.4" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2"/><path d="m12 11.6.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3Z" fill="#fff"/> </>) },
  medal2: { primary: 'silver', accent: 'steel', viewBox: 24, draw: (F, B, W) => (<> <path d="M7 2h4l1.5 6h-4ZM17 2h-4l-1.5 6h4Z" fill={B}/><circle cx="12" cy="15" r="6.8" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="12" cy="15" r="4.4" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2"/><path d="m12 11.6.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3Z" fill="#fff"/> </>) },
  medal3: { primary: 'bronze', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<> <path d="M7 2h4l1.5 6h-4ZM17 2h-4l-1.5 6h4Z" fill={B}/><circle cx="12" cy="15" r="6.8" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="12" cy="15" r="4.4" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2"/><path d="m12 11.6.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3Z" fill="#fff"/> </>) },
  lock: { primary: 'gold', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke={B} strokeWidth="2.2" strokeLinecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="2.6" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="12" cy="15" r="1.7" fill="#5a3500"/> </>) },
  check: { primary: 'mint', accent: 'mint', viewBox: 24, draw: (F, B, W) => (<> <circle cx="12" cy="12" r="10" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="m7.2 12.4 3.2 3.2 6.4-7" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/> </>) },
  star: { primary: 'gold', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <path d="m12 2.2 2.8 6 6.5.8-4.8 4.5 1.3 6.5L12 16.7l-5.8 3.3 1.3-6.5L2.7 9l6.5-.8Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  key: { primary: 'gold', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <circle cx="8" cy="8" r="5" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><circle cx="8" cy="8" r="1.8" fill="#5a3500"/><path d="m11.5 11.5 9 9M16.5 16.5l2.2-2.2M19 19l2-2" stroke={B} strokeWidth="2.6" strokeLinecap="round"/> </>) },
  bolt: { primary: 'gold', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<> <path d="M13.5 1.8 4.5 13.5h6.2l-1.4 8.7 9.7-12.2h-6.4Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  clock: { primary: 'ice', accent: 'blue', viewBox: 24, draw: (F, B, W) => (<> <circle cx="12" cy="12" r="10" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="M12 6.5V12l3.8 2.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/> </>) },
  snow: { primary: 'ice', accent: 'blue', viewBox: 24, draw: (F, B, W) => (<> <path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8" stroke={F} strokeWidth="2.6" strokeLinecap="round"/><circle cx="12" cy="12" r="2.4" fill="#fff"/> </>) },
  heart: { primary: 'coral', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<> <path d="M12 21C5.5 16.6 2.5 13 2.5 9a4.9 4.9 0 0 1 9.5-1.6A4.9 4.9 0 0 1 21.5 9c0 4-3 7.6-9.5 12Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  flag: { primary: 'mint', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<> <path d="M5 2.5v19" stroke={B} strokeWidth="2.4" strokeLinecap="round"/><path d="M6 4h13l-2.8 4.2L19 12.4H6Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  gift: { primary: 'gold', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<> <rect x="3" y="9" width="18" height="12.5" rx="2.4" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><rect x="2" y="6.5" width="20" height="4.5" rx="1.6" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><rect x="10.4" y="6.5" width="3.2" height="15" fill={B}/><path d="M12 6.5C10 2.5 5.5 3.6 6.4 5.4c.6 1.2 3.6 1.2 5.6 1.1Zm0 0c2-4 6.5-2.9 5.6-1.1-.6 1.2-3.6 1.2-5.6 1.1Z" fill={B} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/> </>) },
  ticket: { primary: 'gold', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<> <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5v2.3a2.2 2.2 0 0 0 0 4.4v2.3a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5v-2.3a2.2 2.2 0 0 0 0-4.4Z" fill={F} stroke="#0b0c0d" strokeOpacity=".42" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"/><path d="M14 8v8" stroke="#fff" strokeOpacity=".8" strokeWidth="1.3" strokeDasharray="1.5 1.6"/><path d="m8.5 9.6.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3Z" fill={B}/> </>) },
  user: { primary: 'blue', accent: 'blue', viewBox: 24, draw: (F, B, W) => (<>
    <circle cx="12" cy="8" r="4.2" fill={F}/>
    <path d="M3.5 20c0-3.8 3.8-6.6 8.5-6.6s8.5 2.8 8.5 6.6a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1Z" fill={F}/>
    <path d="M10 6.4a2 2 0 0 1 2-1.4c.5 0 .9.1 1.2.4-.5-.1-1.6.1-2 .6s-.7 1.2-.6 1.7c-.6-.2-.8-.8-.6-1.3Z" fill="#fff" fillOpacity="0.4"/>
  </>) },
  search: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <circle cx="10.5" cy="10.5" r="6.4" fill={F}/>
    <circle cx="10.5" cy="10.5" r="3.2" fill="#fff" fillOpacity="0.85"/>
    <path d="M15.5 15.5l4.4 4.4" fill="none" stroke={F} strokeWidth="2.6" strokeLinecap="round"/>
  </>) },
  edit: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M14.5 5.2l4.3 4.3-9 9-4.8 1 .5-4.8 9-9.5Z" fill={F}/>
    <path d="M13.5 6.2l4.3 4.3" fill="none" stroke="#fff" strokeWidth="1.6" strokeOpacity="0.7"/>
  </>) },
  camera: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M3 9.5a2.5 2.5 0 0 1 2.5-2.5h1L8 5h8l1.5 2h1A2.5 2.5 0 0 1 21 9.5V18a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18V9.5Z" fill={F}/>
    <circle cx="12" cy="13.5" r="3.4" fill="#fff" fillOpacity="0.9"/>
  </>) },
  bell: { primary: 'gold', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 1.8a.8.8 0 0 1-.6 1.4H4.8a.8.8 0 0 1-.6-1.4L6 16.5Z" fill={F}/>
    <path d="M9.8 20a2.2 2.2 0 0 0 4.4 0" fill="none" stroke={F} strokeWidth="2" strokeLinecap="round"/>
  </>) },
  close: { primary: 'steel', accent: 'steel', viewBox: 24, draw: (F, B, W) => (<>
    <circle cx="12" cy="12" r="9.4" fill={F}/>
    <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"/>
  </>) },
  mic: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <rect x="9" y="2.8" width="6" height="11" rx="3" fill={F}/>
    <path d="M5.8 12a6.2 6.2 0 0 0 12.4 0M12 18.2v3" fill="none" stroke={F} strokeWidth="2" strokeLinecap="round"/>
  </>) },
  drop: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M12 2.5c3.2 4.2 6.2 7.3 6.2 10.4a6.2 6.2 0 0 1-12.4 0c0-3.1 3-6.2 6.2-10.4Z" fill={F}/>
    <path d="M8.8 13.2a3.2 3.2 0 0 0 3.2 3.2" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.8"/>
  </>) },
  wallet: { primary: 'gold', accent: 'gold', viewBox: 24, draw: (F, B, W) => (<>
    <rect x="2.8" y="5.5" width="18.4" height="13.5" rx="3" fill={F}/>
    <path d="M2.8 9.5h18.4" fill="none" stroke="#fff" strokeWidth="1.6" strokeOpacity="0.5"/>
    <circle cx="16.6" cy="13" r="1.8" fill="#fff"/>
  </>) },
  people: { primary: 'blue', accent: 'blue', viewBox: 24, draw: (F, B, W) => (<>
    <circle cx="9" cy="8" r="3.4" fill={F}/>
    <circle cx="16.6" cy="9" r="2.7" fill={F} fillOpacity="0.85"/>
    <path d="M2.8 19c0-3.1 2.9-5.4 6.2-5.4s6.2 2.3 6.2 5.4a1 1 0 0 1-1 1H3.8a1 1 0 0 1-1-1Z" fill={F}/>
    <path d="M16.6 13.6c2.7 0 4.6 1.9 4.6 4.4a1 1 0 0 1-1 1h-3.1c.1-.6.2-1.1.2-1.8 0-1.5-.5-2.7-1.3-3.6h.6Z" fill={F} fillOpacity="0.85"/>
  </>) },
  chart: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <rect x="3.2" y="4" width="17.6" height="16" rx="2.6" fill={F}/>
    <path d="M7 16v-3M12 16V9.5M17 16v-5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"/>
  </>) },
  dot: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <circle cx="12" cy="12" r="6" fill={F}/>
  </>) },
  whistle: { primary: 'coral', accent: 'steel', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M12 4.2c2.4 0 3.9 1.3 5.4 2.9" fill="none" stroke={B} strokeWidth="1.6" strokeLinecap="round"/>
    <path d="M4 12.5a4.5 4.5 0 0 1 4.5-4.5H19a1.5 1.5 0 0 1 1.48 1.78l-.58 3.05A4.5 4.5 0 0 1 15.48 16h-1.96l-.4 1.6A1.6 1.6 0 0 1 11.57 19H9.6a1.6 1.6 0 0 1-1.56-1.23l-.3-1.3A4.5 4.5 0 0 1 4 12.5Z" fill={F}/>
    <circle cx="8.6" cy="12.3" r="2.1" fill="#fff"/>
    <circle cx="8.6" cy="12.3" r="0.9" fill={F}/>
  </>) },
  jersey: { primary: 'blue', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M8.6 3.4 12 5l3.4-1.6 4.6 2.7-2 4-2-1V20a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9.1l-2 1-2-4 4.6-2.7Z" fill={F}/>
    <path d="M9 4.4c.6 1.8 5.4 1.8 6 0" fill="none" stroke={B} strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M12 11l.9 1.85 2.05.28-1.48 1.43.35 2.03L12 15.6l-1.82.95.35-2.03-1.48-1.43 2.05-.28L12 11Z" fill="#fff" fillOpacity="0.92"/>
  </>) },
  dna: { primary: 'mint', accent: 'mint', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M8 3c0 4 8 5 8 9s-8 5-8 9" fill="none" stroke={F} strokeWidth="2" strokeLinecap="round"/>
    <path d="M16 3c0 4-8 5-8 9s8 5 8 9" fill="none" stroke={F} strokeWidth="2" strokeLinecap="round"/>
    <path d="M9.2 6h5.6M8.3 9h7.4M8.3 15h7.4M9.2 18h5.6" stroke={F} strokeWidth="1.5" strokeLinecap="round"/>
  </>) },
  glove: { primary: 'ice', accent: 'ice', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M6 11.2V6.6a1.5 1.5 0 0 1 3 0V10h.55V5.1a1.5 1.5 0 0 1 3 0V10h.55V6.1a1.5 1.5 0 0 1 3 0v5.1c.65-.75 2.05-.5 2.05.86 0 2.3-.75 4.05-2.05 5.44l-.5 2.06A1.6 1.6 0 0 1 14.5 21H9.4a1.6 1.6 0 0 1-1.56-1.22l-.42-1.74A6 6 0 0 1 4.5 12.6c0-1.4 1.2-1.72 1.5-1.4Z" fill={F}/>
  </>) },
  gear: { primary: 'steel', accent: 'steel', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M12 2.2l1.5 1.1 1.8-.5.8 1.7 1.8.4.1 1.85 1.5 1.1-.6 1.75 1 1.55-1 1.55.6 1.75-1.5 1.1-.1 1.85-1.8.4-.8 1.7-1.8-.5L12 21.8l-1.5-1.1-1.8.5-.8-1.7-1.8-.4-.1-1.85-1.5-1.1.6-1.75-1-1.55 1-1.55-.6-1.75 1.5-1.1.1-1.85 1.8-.4.8-1.7 1.8.5L12 2.2Z" fill={F}/>
    <circle cx="12" cy="12" r="3.6" fill="#fff" fillOpacity="0.92"/>
    <circle cx="12" cy="12" r="1.7" fill={F}/>
  </>) },
  rocket: { primary: 'ice', accent: 'coral', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M12 2.5c3.2 2 5 5.2 5 9.2 0 1.5-.3 2.9-.8 4.1H7.8C7.3 14.6 7 13.2 7 11.7c0-4 1.8-7.2 5-9.2Z" fill={F}/>
    <circle cx="12" cy="9.5" r="2" fill="#fff"/>
    <path d="M7.4 14.5 5 17.2l3 .3-.6 3 2.6-2M16.6 14.5 19 17.2l-3 .3.6 3-2.6-2" fill={B}/>
    <path d="M9.5 18.5c.6 1.4 1.3 2.3 2.5 3 1.2-.7 1.9-1.6 2.5-3" fill={B}/>
  </>) },
  handshake: { primary: 'mint', accent: 'mint', viewBox: 24, draw: (F, B, W) => (<>
    <path d="M2.5 9h4.2l2.3-1.6a2 2 0 0 1 2.4.1l3.1 2.6c.7.6.7 1.7 0 2.3a1.6 1.6 0 0 1-2 .1l-1.6-1.2" fill="none" stroke={F} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M21.5 9h-4.2M12.6 13.4l1.7 1.4a1.5 1.5 0 0 0 2.1-.2M14.3 14.8l1.4 1.1a1.4 1.4 0 0 0 2-.2" fill="none" stroke={B} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <rect x="2.2" y="8.4" width="2.2" height="6.4" rx="1" fill={F}/>
    <rect x="19.6" y="8.4" width="2.2" height="6.4" rx="1" fill={B}/>
  </>) },
  // Library silhouettes use the same bevel, extrusion and lighting as the ASA artwork.
  sequence: { primary: 'blue', accent: 'ice', viewBox: 24, draw: (F, B) => <LayoutGrid width={24} height={24} fill={F} stroke={B} strokeWidth={1.4} /> },
  numbers: { primary: 'violet', accent: 'ice', viewBox: 24, draw: F => <Binary width={24} height={24} stroke={F} strokeWidth={2.6} /> },
  lab: { primary: 'ice', accent: 'mint', viewBox: 24, draw: (F, B) => <TestTubes width={24} height={24} fill={F} stroke={B} strokeWidth={1.5} /> },
  supplement: { primary: 'coral', accent: 'silver', viewBox: 24, draw: (F, B) => <Pill width={24} height={24} fill={F} stroke={B} strokeWidth={1.6} /> },
  caffeine: { primary: 'gold', accent: 'silver', viewBox: 24, draw: (F, B) => <Coffee width={24} height={24} fill={F} stroke={B} strokeWidth={1.5} /> },
  tobacco: { primary: 'steel', accent: 'coral', viewBox: 24, draw: (F, B) => <CigaretteOff width={24} height={24} fill={F} stroke={B} strokeWidth={1.8} /> },
} as const satisfies Record<string, IconArtwork>;

export const ICON_GLYPHS = {
  "chevron": "m9 5 7 7-7 7",
  "arrow": "M4 12h15m-6-6 6 6-6 6",
  "tick": "m5 12.5 4.5 4.5L19 7.5",
  "plus": "M12 5v14M5 12h14"
} as const;
export const ICON_ALIASES = {
  "flame": "fire",
  "measure": "target",
  "dumbbell": "strength"
} as const;

export type Icon3DName = keyof typeof ICON_ART | keyof typeof ICON_GLYPHS | keyof typeof ICON_ALIASES;
