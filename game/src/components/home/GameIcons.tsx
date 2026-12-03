import type { ReactElement } from 'react';

/** Animated section icons for the Play hub. Pure SVG; motion lives in ui-polish.css (.gi-*). */
type P = { size?: number; className?: string };
const wrap = (name: string, size: number, className: string | undefined, body: ReactElement) =>
  <svg className={`gi gi-${name}${className ? ' ' + className : ''}`} width={size} height={size} viewBox="0 0 48 48" fill="none"
    stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{body}</svg>;

const icons: Record<string, (s: number, c?: string) => ReactElement> = {
  chess: (s, c) => wrap('chess', s, c, <>
    <ellipse cx="25" cy="43" rx="17" ry="3" fill="#090f20" stroke="none" />
    <g className="gi-a" stroke="#b87b32" strokeWidth="1.7"><path d="M13 38h22v-4c0-6-2-10-6-13l5-4-3-8-6 2-4-6-2 8c-5 4-8 9-8 15l6 1v-5l7-4c-5 6-10 10-11 18z" fill="#f6cf7b" />
      <path d="m21 13 7 2M18 34h13" stroke="#fff0bf" strokeWidth="2" /><circle cx="27" cy="15" r="1.4" fill="#2b2534" stroke="none" /></g>
    <rect x="11" y="38" width="26" height="5" rx="2" fill="#dca549" stroke="#ffe5a1" strokeWidth="1.2" /></>),
  checkers: (s, c) => wrap('checkers', s, c, <>
    <path d="M8 31v6c0 4 7 7 16 7s16-3 16-7v-6" fill="#a9344e" stroke="#f17a87" strokeWidth="1.5" />
    <ellipse cx="24" cy="31" rx="16" ry="7" fill="#ff8e9a" stroke="#ffd0bc" strokeWidth="1.5" /><ellipse cx="24" cy="31" rx="10" ry="3.5" stroke="#d45b70" strokeWidth="1.5" />
    <g className="gi-a" strokeWidth="1.5"><path d="M8 17v6c0 4 7 7 16 7s16-3 16-7v-6" fill="#d6a04d" stroke="#ffdaa0" /><ellipse cx="24" cy="17" rx="16" ry="7" fill="#ffe1a0" stroke="#fff2c9" /><ellipse cx="24" cy="17" rx="10" ry="3.5" stroke="#c78c3f" /><path d="m19 16 3 2 2-4 2 4 3-2" stroke="#b77d32" /></g></>),
  cards: (s, c) => wrap('cards', s, c, <>
    <g className="gi-a" transform="rotate(-13 17 25)"><rect x="4" y="7" width="25" height="34" rx="4" fill="#a898eb" stroke="#e2d9ff" strokeWidth="1.5" /><path d="m10 15 12 17m0-17L10 32" stroke="#7263b2" strokeWidth="1.5" /><rect x="8" y="11" width="17" height="26" rx="2" stroke="#d8ccff" strokeWidth="1" /></g>
    <g className="gi-b" transform="rotate(9 31 25)"><rect x="19" y="7" width="24" height="34" rx="4" fill="#fff1dc" stroke="#ffe3aa" strokeWidth="1.5" />
      <path className="gi-pip" d="M31 31c-5-3.4-7-6-7-9a3.6 3.6 0 0 1 7-1 3.6 3.6 0 0 1 7 1c0 3-2 5.6-7 9z" fill="#ec667f" stroke="none" /><path d="m24 13 2 3 2-3" stroke="#b74e68" strokeWidth="1.5" /></g></>),
  puck: (s, c) => wrap('puck', s, c, <>
    <path className="gi-tr" d="M4 21h9M2 28h13M6 35h7" stroke="#77e4c0" strokeWidth="2.5" />
    <g className="gi-a" strokeWidth="1.5"><path d="M15 25v8c0 4 6 7 14 7s14-3 14-7v-8" fill="#163346" stroke="#77b5c6" /><ellipse cx="29" cy="25" rx="14" ry="7" fill="#3f687c" stroke="#b5eeed" /><ellipse cx="29" cy="25" rx="9" ry="4" stroke="#1b475b" /><path d="M20 34v3m6-2v3m6-3v3m6-4v3" stroke="#77b5c6" strokeWidth="1" /></g></>),
  anchor: (s, c) => wrap('anchor', s, c, <>
    <path d="M5 28h38l-7 11H13z" fill="#50759f" stroke="#b7e4f9" strokeWidth="1.5" /><path d="M13 17h22v11H13z" fill="#a9c8d9" stroke="#e7f7fb" strokeWidth="1.5" /><path d="M20 11h9v6h-9z" fill="#7a96af" stroke="#b8e2f9" strokeWidth="1.5" /><path d="M24 4v7m0-7h8" stroke="#ffd28c" strokeWidth="2" /><path d="M17 22h3m4 0h3m4 0h1" stroke="#233f62" strokeWidth="2.5" />
    <path className="gi-w" d="M3 40c4-3 7-3 11 0s7 3 11 0 7-3 11 0 6 2 9 0" stroke="#7ed7f6" strokeWidth="2.5" /></>),
  goal: (s, c) => wrap('goal', s, c, <>
    <path d="M8 38V15h31v23z" fill="#203949" stroke="#a0c4d1" strokeWidth="1.2" /><path d="M13 15v23m6-23v23m6-23v23m6-23v23m6-23v23M8 21h31M8 27h31M8 33h31" stroke="#8dc3cd" strokeWidth=".8" opacity=".65" />
    <path d="M5 39V13a3 3 0 0 1 3-3h31a3 3 0 0 1 3 3v26" stroke="#f07879" strokeWidth="4" /><path d="M6 37V14a3 3 0 0 1 3-3h29" stroke="#ffd0b9" strokeWidth="1" />
    <ellipse className="gi-a" cx="29" cy="34" rx="7" ry="4" fill="#17283f" stroke="#c9e2ed" strokeWidth="1.5" /><path d="m10 43 9-6m-4 6 6-4" stroke="#9be4f4" strokeWidth="1.8" /></>),
  lamp: (s, c) => wrap('lamp', s, c, <>
    <path d="M11 36V23a13 13 0 0 1 26 0v13" fill="#ed667c" stroke="#ffc1ae" strokeWidth="1.5" /><path d="M16 29v-6a8 8 0 0 1 7-8" stroke="#ffe3cf" strokeWidth="2.5" /><path d="m26 19-5 8h7l-4 7" stroke="#ffe28d" strokeWidth="2" /><rect x="8" y="36" width="32" height="7" rx="3" fill="#73739f" stroke="#d4d2fa" strokeWidth="1.5" />
    <path d="M24 3v3M8 9l3 3M37 12l3-3M3 23h3m36 0h3" stroke="#ffd785" strokeWidth="2.5" /></>),
  glove3: (s, c) => wrap('glove3', s, c, <>
    <path d="M7 31 4 22l8-5 7 8m10 0 7-8 8 5-3 10" fill="#9ccfef" stroke="#e0f1ff" strokeWidth="1.5" /><path d="m16 18 8-3 8 3 2 17H14z" fill="#5a98dd" stroke="#c7e9ff" strokeWidth="1.5" /><path d="m20 25 4-4 4 4-4 4z" fill="#eff9ff" stroke="none" />
    <path d="M17 5h14l3 6-3 8H17l-3-8z" fill="#d9edf6" stroke="#86b4cb" strokeWidth="1.5" /><path d="M18 10h12m-13 4h14m-9-5v8m4-8v8" stroke="#28445f" strokeWidth="1.2" />
    <path d="m14 31 9 1-3 11H9zm12 1 9-1 5 12H29z" fill="#eef7fa" stroke="#91bdd5" strokeWidth="1.5" /><path d="m13 36 8 1m7 0 9-1" stroke="#568bcc" strokeWidth="2" /></>),
  memory: (s, c) => wrap('memory', s, c, <>
    <rect x="4" y="8" width="18" height="29" rx="4" fill="#6bc8ad" stroke="#beffe4" strokeWidth="1.5" /><rect x="26" y="8" width="18" height="29" rx="4" fill="#c3a1ef" stroke="#f1deff" strokeWidth="1.5" />
    <path d="m13 17 2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1zm22 0 2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#fff2b4" stroke="#fcdd8c" strokeWidth="1" /><path d="m18 42 6 3 6-3" stroke="#acd9f1" strokeWidth="2" /></>),
  grid3: (s, c) => wrap('grid3', s, c, <>
    <rect x="4" y="4" width="40" height="40" rx="8" fill="#28394e" stroke="#8baec4" strokeWidth="1.5" /><path d="M17 7v34M31 7v34M7 17h34M7 31h34" stroke="#627c96" strokeWidth="1.2" />
    <g stroke="#ff9d98" strokeWidth="3"><path d="m9 9 5 5m0-5-5 5m25 6 5 5m0-5-5 5M9 34l5 5m0-5-5 5" /></g><g stroke="#91ead0" strokeWidth="2.5"><circle cx="24" cy="24" r="4" /><circle cx="37" cy="11" r="4" /></g></>),
  puck2048: (s, c) => wrap('puck2048', s, c, <>
    <rect x="4" y="5" width="18" height="18" rx="4" fill="#eab76b" stroke="#ffe7a5" strokeWidth="1.5" /><rect x="26" y="5" width="18" height="18" rx="4" fill="#8dcbe4" stroke="#ddf4ff" strokeWidth="1.5" /><rect x="4" y="27" width="18" height="18" rx="4" fill="#b392e0" stroke="#e6d0ff" strokeWidth="1.5" /><rect x="26" y="27" width="18" height="18" rx="4" fill="#ffdc8c" stroke="#fff1c3" strokeWidth="1.5" />
    <g fill="#28334c" stroke="none" fontSize="12" fontFamily="Arial,sans-serif" fontWeight="800" textAnchor="middle"><text x="13" y="19">2</text><text x="35" y="19">4</text><text x="13" y="41">8</text><text x="35" y="41">16</text></g></>),
  sudoku: (s, c) => wrap('sudoku', s, c, <>
    <rect x="5" y="5" width="38" height="38" rx="5" fill="#d7eafb" stroke="#a1c6e4" strokeWidth="1.5" /><path d="M18 5v38M30 5v38M5 18h38M5 30h38" stroke="#8caec8" strokeWidth="1.2" /><rect x="19" y="19" width="10" height="10" rx="1" fill="#72b7df" stroke="none" />
    <g fill="#34587a" stroke="none" fontSize="10" fontFamily="Arial,sans-serif" fontWeight="800" textAnchor="middle"><text x="12" y="15">1</text><text x="36" y="15">3</text><text x="24" y="28" fill="#fff">5</text><text x="12" y="40">7</text><text x="36" y="40">9</text></g></>),
  snake: (s, c) => wrap('snake', s, c, <>
    <path d="M8 37h19a6 6 0 0 0 0-12H14a6 6 0 0 1 0-12h11" stroke="#71e6a6" strokeWidth="8" />
    <path d="M8 35h18M13 23h11" stroke="#d9ffe9" strokeWidth="1.5" opacity=".65" />
    <rect x="23" y="7" width="14" height="12" rx="5" fill="#97f7ba" stroke="#3dba80" strokeWidth="1.5" />
    <circle cx="32" cy="10.5" r="1.5" fill="#0b2430" stroke="none" /><circle cx="32" cy="15.5" r="1.5" fill="#0b2430" stroke="none" />
    <path d="M37 13h5m0 0 2-2m-2 2 2 2" stroke="#ff9ca8" strokeWidth="1.5" />
    <ellipse cx="40" cy="34" rx="5" ry="3" fill="#162b49" stroke="#acd5fa" strokeWidth="1.5" /><path d="M36 33h8" stroke="#fff" strokeWidth="1" opacity=".6" /></>),
  pong: (s, c) => wrap('pong', s, c, <>
    <path d="m27 29 11 11" stroke="#d7ad75" strokeWidth="7" /><path d="m29 31 9 9" stroke="#ffdfa8" strokeWidth="2" /><ellipse cx="20" cy="19" rx="13" ry="15" transform="rotate(-35 20 19)" fill="#e46c81" stroke="#ffd7c5" strokeWidth="2" /><path d="M12 10c-4 4-3 10-1 13" stroke="#ffbcad" strokeWidth="2" /><circle cx="39" cy="10" r="5" fill="#eff7ff" stroke="#b7d7ef" strokeWidth="1.2" /><path d="m31 9-4 1m6 6-3 3" stroke="#99d4ee" strokeWidth="1.5" /></>),
  hangman: (s, c) => wrap('hangman', s, c, <>
    <path d="M9 31V11a4 4 0 0 1 4-4h25a4 4 0 0 1 4 4v20" fill="#213d54" stroke="#ef8991" strokeWidth="3" /><path d="M15 10v20m7-20v20m7-20v20m7-20v20M12 17h27M12 24h27" stroke="#7babc3" strokeWidth=".8" />
    <rect x="3" y="27" width="14" height="17" rx="3" fill="#b7a0ed" stroke="#e8d8ff" strokeWidth="1.2" /><rect x="19" y="27" width="14" height="17" rx="3" fill="#ffe1a0" stroke="#fff0c9" strokeWidth="1.2" /><rect x="35" y="27" width="10" height="17" rx="3" fill="#93cee5" stroke="#dbf8ff" strokeWidth="1.2" />
    <g fill="#28374f" stroke="none" fontSize="12" fontFamily="Arial,sans-serif" fontWeight="800" textAnchor="middle"><text x="10" y="40">А</text><text x="26" y="40">?</text><text x="40" y="40">Б</text></g></>),
  jersey: (s, c) => wrap('jersey', s, c, <>
    <g className="gi-a"><path d="M17 7l-11 6 4 9 5-2v22h18V20l5 2 4-9-11-6c-1 3-4 5-7 5s-6-2-7-5z" fill="currentColor" fillOpacity=".2" />
      <path d="M20 29h8M24 25v10" /></g></>),
  club: (s, c) => wrap('club', s, c, <>
    <g className="gi-a"><circle cx="24" cy="15" r="5.5" fill="currentColor" fillOpacity=".25" /><path d="M14 38c0-6 4-10 10-10s10 4 10 10" /></g>
    <g className="gi-b"><circle cx="9.5" cy="21" r="3.6" /><path d="M3 37c0-4 2.5-7 6.5-7" /><circle cx="38.5" cy="21" r="3.6" /><path d="M45 37c0-4-2.5-7-6.5-7" /></g></>),
  battle: (s, c) => wrap('battle', s, c, <>
    <g className="gi-a"><path d="M8 8l22 22M8 8v7l3 1 19 19" /><path d="M7 38l5-5" /></g>
    <g className="gi-b"><path d="M40 8L18 30M40 8v7l-3 1-19 19" /><path d="M41 38l-5-5" /></g>
    <circle className="gi-spark" cx="24" cy="19" r="2.2" fill="currentColor" stroke="none" /></>),
  home: (s, c) => wrap('home', s, c, <>
    <path d="M7 22L24 8l17 14v18a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" fill="currentColor" fillOpacity=".16" />
    <path d="M19 42V29h10v13" />
    <g className="gi-a"><path d="M36 8v-4M36 4h6l-2 2.2L42 8h-6" /></g></>),
  chest: (s, c) => wrap('chest', s, c, <>
    <path d="M7 24h34v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" fill="currentColor" fillOpacity=".2" />
    <g className="gi-a"><path d="M7 24v-5a8 8 0 0 1 8-8h18a8 8 0 0 1 8 8v5z" fill="currentColor" fillOpacity=".12" /></g>
    <rect x="20" y="22" width="8" height="8" rx="2" />
    <g className="gi-tw"><path d="M24 2v4M16 5l2 3M32 5l-2 3" /></g></>),
  gift: (s, c) => wrap('gift', s, c, <>
    <g className="gi-a"><circle cx="24" cy="24" r="17" fill="currentColor" fillOpacity=".14" />
      <circle cx="24" cy="24" r="4" fill="currentColor" stroke="none" />
      <path d="M24 7v10M24 31v10M7 24h10M31 24h10M12 12l7 7M29 29l7 7M36 12l-7 7M19 29l-7 7" /></g>
    <path d="M24 1.5l-3 6h6z" fill="currentColor" stroke="none" /></>),
  medal: (s, c) => wrap('medal', s, c, <>
    <path d="M16 5l8 14M32 5l-8 14" />
    <g className="gi-a"><circle cx="24" cy="30" r="12" fill="currentColor" fillOpacity=".2" />
      <path d="M24 23l2.2 4.6 5 .6-3.7 3.4 1 5L24 34.2 19.500 36.600l1-5-3.700-3.400 5-.6z" /></g></>),
};

export const hasGameIcon = (name: string) => name in icons;
export default function GameIcon({ name, size = 44, className }: { name: string } & P) {
  return (icons[name] ?? icons.chess)(size, className);
}
