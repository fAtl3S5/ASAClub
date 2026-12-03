import { createContext, useEffect, useId, useState } from 'react';
import { clubApi, groupOf, type HockeyPlayer, type SquadGroup, type SquadSlot } from '../api/hockey';
import HutSheet from './HutSheet';
import { CARD_FRAME_CLASS, crestCardFrame } from './HockeyCrest';
import '../hm5-cards.css';
import '../hm7-shell.css';

// Countries by the 3-letter code in the player files (NHL and KHL): two-letter code for the emoji flag, Russian name.
const COUNTRY: Record<string, [string, string]> = {
  CAN: ['CA', 'Канада'], USA: ['US', 'США'], SWE: ['SE', 'Швеция'], RUS: ['RU', 'Россия'], FIN: ['FI', 'Финляндия'],
  CZE: ['CZ', 'Чехия'], CHE: ['CH', 'Швейцария'], SVK: ['SK', 'Словакия'], DEU: ['DE', 'Германия'], BLR: ['BY', 'Беларусь'],
  LVA: ['LV', 'Латвия'], DNK: ['DK', 'Дания'], AUT: ['AT', 'Австрия'], NOR: ['NO', 'Норвегия'], FRA: ['FR', 'Франция'],
  AUS: ['AU', 'Австралия'], KAZ: ['KZ', 'Казахстан'], HRV: ['HR', 'Хорватия'], NLD: ['NL', 'Нидерланды'],
  CHN: ['CN', 'Китай'], SVN: ['SI', 'Словения'], ITA: ['IT', 'Италия'], UKR: ['UA', 'Украина'], GBR: ['GB', 'Великобритания'],
};
export const countryName = (code: string | null | undefined) => (code ? COUNTRY[code.toUpperCase()]?.[1] ?? code : '');
export function flagOf(code: string | null | undefined): string {
  const iso = code ? COUNTRY[code.toUpperCase()]?.[0] : undefined;
  if (!iso) return '';
  return String.fromCodePoint(...[...iso].map(c => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export const POSITION_LABEL: Record<string, string> = { C: 'Центр', LW: 'Левый нападающий', RW: 'Правый нападающий', F: 'Нападающий', D: 'Защитник', G: 'Вратарь' };
export const SLOT_NEED: Record<SquadGroup, number> = { G: 2, D: 6, F: 12, RES: 4 };
export const SLOT_LABEL: Record<SquadGroup, string> = { G: 'Вратари', D: 'Защитники', F: 'Нападающие', RES: 'Резерв' };
export const ATTR_LABEL: [string, string][] = [
  ['skating', 'Катание'], ['speed', 'Скорость'], ['shot_accuracy', 'Точный бросок'], ['shot_power', 'Силовой бросок'],
  ['passing', 'Пас'], ['dribbling', 'Владение шайбой'], ['defense', 'Защита'], ['strength', 'Сила'],
  ['stamina', 'Выносливость'], ['goalie_defense', 'Оборона вратаря'], ['goalie_reflex', 'Реакция вратаря'],
];
// Coins with a thousands separator: 11750 → «11 750».
export const money = (n: number) => Math.round(n).toLocaleString('ru-RU');
// Two letters from a club name: «Северная Звезда» → «СЗ».
export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'АС';
export const clubName = (id: string) => id.split('-').slice(1).join('-');
export const clubAbbr = (id: string) => id.split('-')[1] ?? id;
// Card tier by OVR: bronze under 75, silver 75-84, gold 85-89, elite 90 and up.
// 94 and above: the icon card, the top of the ladder
export const ICON_OVR = 94;
export const tierOf = (ovr: number | null) => (ovr == null ? 'bronze' : ovr >= 90 ? 'elite' : ovr >= 85 ? 'gold' : ovr >= 75 ? 'silver' : 'bronze');
// Two-part given names used in the NHL data (e.g. «Эй Джей Грир» → surname «Грир»).
const TWO_PART_GIVEN_NAMES = ['Эй Джей', 'Ти Джей', 'Джей Джей', 'Джей Ти'];
// Surname = everything after the given name. Handles compound surnames («Де Анджело», «Эрикксон Эк»),
// two-part given names and KHL middle initials («Егор Ю. Афанасьев» → «Афанасьев»).
export const lastName = (name: string) => {
  const words = name.trim().split(/\s+/);
  if (words.length <= 1) return name;
  let from = 1;
  if (words.length > 2 && TWO_PART_GIVEN_NAMES.includes(`${words[0]} ${words[1]}`)) from = 2;
  else if (words.length > 2 && words[1].endsWith('.')) from = 2;
  return words.slice(from).join(' ');
};
// «Коннор Макдэвид» → «К. Макдэвид», the way a broadcast lineup prints names.
export const shortName = (p: { latin_name: string; full_name_ru: string | null }) => {
  const full = displayName(p);
  const last = lastName(full);
  return last === full ? full : `${full.trim()[0]}. ${last}`;
};
// Russian name when we have one (NHL and KHL players), otherwise the Latin name.
export const displayName = (p: { latin_name: string; full_name_ru: string | null }) => p.full_name_ru || p.latin_name;
export const forwardSlotFor = (pos: string): SquadGroup => (pos === 'G' ? 'G' : pos === 'D' ? 'D' : 'F');

// Place names on the ice: 1-е звено, 1-я пара, основной вратарь. RES is the reserve.
const LINE_ORD = ['1-е', '2-е', '3-е', '4-е'];
const PAIR_ORD = ['1-я', '2-я', '3-я'];
export function placeTitle(place: string): string {
  const g = groupOf(place);
  const n = Number(place.slice(1));
  if (g === 'RES') return 'Резерв';
  if (g === 'F') return `${LINE_ORD[Math.floor((n - 1) / 3)]} звено`;
  if (g === 'D') return `${PAIR_ORD[Math.floor((n - 1) / 2)]} пара`;
  if (g === 'G') return n === 1 ? 'Основной вратарь' : 'Запасной вратарь';
  return place;
}
// Same rule as the backend: a player stands only where his position belongs. The reserve takes anyone.
export function fitsPlace(place: string, position: string): boolean {
  const g = groupOf(place);
  if (g === 'F') return position !== 'D' && position !== 'G';
  if (g === 'D') return position === 'D';
  if (g === 'G') return position === 'G';
  return g === 'RES';
}
export const ageOf = (iso: string) => {
  const b = new Date(iso);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) age -= 1;
  return age;
};

export function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

// Initials for a card without a photo: first name and surname, «Коннор Макдэвид» → «КМ».
export function monogramOf(p: { latin_name: string; full_name_ru: string | null }): string {
  const words = displayName(p).split(/\s+/).filter(w => /\p{L}/u.test(w));
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase() || '?';
}

// A player photo that survives one bad load on a weak connection: the first error retries once,
// the second shows the initials instead.
// Card grids load a small copy of the photo (176 px, a few KB) from players/s/; the card sheet loads the full one.
export const thumbOf = (path: string) => path.replace('/hockey/players/', '/hockey/players/s/');
// Tries the small copy, then the full photo, then the full photo once more; after that the card shows initials.
export function usePhoto(path: string | null | undefined, small = false): { src: string | null; onError: () => void } {
  const [tries, setTries] = useState(0);
  useEffect(() => { setTries(0); }, [path, small]);
  if (!path) return { src: null, onError: () => undefined };
  const chain = [...(small && path.startsWith('/hockey/players/') ? [thumbOf(path)] : []), path, `${path}${path.includes('?') ? '&' : '?'}retry=1`];
  if (tries >= chain.length) return { src: null, onError: () => undefined };
  return { src: chain[tries], onError: () => setTries(t => t + 1) };
}

export function ClubBadge({ clubId }: { clubId: string }) {
  const abbr = clubAbbr(clubId);
  const [failed, setFailed] = useState(false);
  return (
    <span className="hk-club-badge" title={clubName(clubId)}>
      {failed || !clubLogo(clubId) ? <span className="hk-num">{KHL_CODE[abbr] ?? abbr}</span> : <img src={clubLogo(clubId)!} alt={abbr} onError={() => setFailed(true)} />}
    </span>
  );
}

// The club's Russian three-letter code: shown if a logo file fails to load.
export const KHL_CODE: Record<string, string> = {
  ADM: 'АДМ', AKB: 'АКБ', AMR: 'АМР', AVA: 'АВГ', AVT: 'АВТ', BRS: 'БАР', CSK: 'ЦСК', DMN: 'ДМН', DMS: 'ДИН', LAD: 'ЛАД',
  LOK: 'ЛОК', MGN: 'ММГ', NKH: 'НХК', SAL: 'СЮЛ', SEV: 'СЕВ', SHD: 'ШДР', SIB: 'СИБ', SKA: 'СКА', SOC: 'СОЧ', SPA: 'СПР',
  TOR: 'ТОР', TRK: 'ТРК',
};
// The logo file of a real club: NHL logos are SVG, KHL logos are PNG in their own folder.
export const clubLogo = (clubId: string, league?: string) => {
  const abbr = clubAbbr(clubId);
  const lg = league ?? clubId.split('-')[0];
  if (lg === 'NHL') return `/hockey/clubs/${abbr}.svg?v=2`;
  if (lg === 'KHL' && KHL_CODE[abbr]) return `/hockey/clubs/khl/${abbr}.png`;
  return null;
};
// The player's real club on a card: its logo, or the three-letter code if there is none.
export function ClubMark({ clubId, league, className = 'hk-pc-club' }: { clubId: string; league: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const abbr = clubAbbr(clubId);
  const logo = clubLogo(clubId, league);
  if (logo && !failed) return <img className={className} src={logo} alt="" onError={() => setFailed(true)} />;
  return <span className={`${className} text`}>{KHL_CODE[abbr] ?? abbr}</span>;
}

// The six numbers on the face of a big card, as on FUT cards: skaters and goalies have their own.
const avg = (...xs: (number | null | undefined)[]) => {
  const v = xs.filter((x): x is number => typeof x === 'number');
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
};
export function cardStats(p: HockeyPlayer): [string, number | null][] {
  const a = (p.attrs ?? {}) as Record<string, number | null>;
  if (p.position === 'G') {
    return [['РЕА', a.goalie_reflex], ['ЗАЩ', a.goalie_defense], ['КАТ', a.skating], ['СКР', a.speed], ['ПАС', a.passing], ['ФИЗ', avg(a.strength, a.stamina)]];
  }
  return [['СКР', avg(a.speed, a.skating)], ['БРС', avg(a.shot_accuracy, a.shot_power)], ['ПАС', a.passing],
    ['ТЕХ', a.dribbling], ['ЗАЩ', a.defense], ['ФИЗ', avg(a.strength, a.stamina)]];
}

// What the frame colour means, in words: printed on every card so rarity never depends on colour alone.
export const TIER_LABEL: Record<string, string> = { bronze: 'Бронза', silver: 'Серебро', gold: 'Золото', elite: 'Элита', icon: 'Икона' };
// Short position names on a card: «ЦН», «ЛН», «ПН», «ЗАЩ», «ВР».
export const POSITION_SHORT: Record<string, string> = { C: 'ЦН', LW: 'ЛН', RW: 'ПН', F: 'НАП', D: 'ЗАЩ', G: 'ВР' };

// Cosmetic frames use the same code in the catalogue, owned cards and a visiting club's lineup.
/** A code or empty string overrides the owner's frame; undefined uses the owner's current frame. */
export const ClubCardFrame = createContext<string | undefined>(undefined);
let ownFrame: string | null = null;
let ownFrameLoading: Promise<void> | null = null;
const frameSubs = new Set<(v: string) => void>();
/** Tell the cards that the viewer's own frame changed (after a purchase or a switch in «Вид клуба»). */
export function setOwnCardFrame(code: string) {
  ownFrame = code in CARD_FRAME_CLASS ? code : '';
  frameSubs.forEach(f => f(ownFrame!));
}
export function useOwnCardFrame(skip: boolean): string {
  const [on, setOn] = useState(ownFrame ?? '');
  useEffect(() => {
    if (skip) return undefined;
    frameSubs.add(setOn);
    if (ownFrame === null) ownFrameLoading ??= clubApi.get().then(c => {
      // A purchase made while this request was in flight is newer than its response.
      if (ownFrame === null) setOwnCardFrame(crestCardFrame(c.crest));
    }).catch(() => { ownFrameLoading = null; });
    else setOn(ownFrame);
    return () => { frameSubs.delete(setOn); };
  }, [skip]);
  return on;
}

export const cardFrameClass = (code: string) => CARD_FRAME_CLASS[code] ? `hm7-card-frame ${CARD_FRAME_CLASS[code]}` : '';

/** One engraved perimeter shared by the shop preview and every real player card. */
export function CardFrameOrnament({ code }: { code: string }) {
  const id = useId().replace(/:/g, '');
  if (!CARD_FRAME_CLASS[code]) return null;
  return <svg className="hm7-frame-ornament" viewBox="0 0 100 140" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <defs><linearGradient id={`frame${id}`} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor="var(--club-frame-light)" /><stop offset=".3" stopColor="var(--club-frame-dark)" />
      <stop offset=".58" stopColor="var(--club-frame-light)" /><stop offset="1" stopColor="var(--club-frame-mid)" />
    </linearGradient></defs>
    <path className="hm7-frame-rim" d="M11 2H89Q98 2 98 11V123Q98 138 83 138H17Q2 138 2 123V11Q2 2 11 2Z" stroke={`url(#frame${id})`} strokeWidth="3" />
    <path className="hm7-frame-corners" d="M4 26V12Q4 4 12 4H27M73 4H88Q96 4 96 12V26M4 112V123Q4 136 17 136H32M68 136H83Q96 136 96 123V112" stroke="var(--club-frame-light)" strokeWidth="1" />
    {code === 'd' && <g className="hm7-frame-gems" fill="var(--club-frame-light)" stroke="var(--club-frame-dark)" strokeWidth=".6">
      <path d="m11 6 5 5-5 5-5-5Zm78 0 5 5-5 5-5-5ZM50 129l4 4-4 4-4-4Z" />
      <path d="m8 11 3-3 3 3-3 3Z" fill="#fff" stroke="none" />
    </g>}
    {code === 't' && <path stroke="var(--club-frame-mid)" strokeWidth="1" d="m5 17 7-7h14M74 10h14l7 7M8 118l8 10h14m40 0h14l8-10" />}
    {code === 'b' && <path stroke="var(--club-frame-mid)" strokeWidth="1.2" d="m5 34 4-8V14l5-5h17M69 9h17l5 5v12l4 8M7 113l5 14 13 6m50 0 13-6 5-14" />}
    {code === 'l' && <path className="hm7-frame-northern-light" stroke="#a2ffe8" strokeWidth="1.5" d="M4 32V12Q4 4 12 4H38M96 108v15q0 13-13 13H62" />}
  </svg>;
}

/** A neutral hockey portrait keeps a tiny frame preview readable without downloading player photos. */
export function CardFramePreview({ code, size = 40 }: { code: string; size?: number }) {
  return <span className={`hm7-frame-preview ${cardFrameClass(code)}`} style={{ width: size, height: size * 1.4 }} aria-hidden="true">
    <svg className="hm7-frame-preview-art" viewBox="0 0 100 140" fill="none">
      <path d="M8 46 50 22l42 24v44L50 112 8 90Z" fill="var(--club-frame-mid)" opacity=".16" />
      <path d="M8 35V14l6-6h21m30 0h21l6 6v21M14 112l12 15h12m24 0h12l12-15" stroke="var(--club-frame-light)" opacity=".3" />
      <path d="m31 62-15 9-8 34h84l-8-34-15-9Z" fill="#315574" />
      <path d="m31 62 19 15 19-15-8-5H39Z" fill="#e7bb99" />
      <path d="m31 62-8 6 8 22-4 15h46l-4-15 8-22-8-6-19 15Z" fill="#dbe8f1" />
      <path d="m31 75 19 11 19-11-3 11-16 10-16-10Z" fill="#4173a0" />
      <path d="m11 90 18 6-2 9H8m81-15-18 6 2 9h19" fill="#8bb7d5" />
      <path d="M36 42v11q1 14 14 15 13-1 14-15V42" fill="#e7bb99" />
      <path d="M32 43V34q0-20 18-20t18 20v9l-9 3v-8H41v8Z" fill="#162a40" stroke="#92b0c9" strokeWidth="1.5" />
      <path d="M36 29q14-11 28 0M35 36h30" stroke="#6391b2" strokeWidth="2" />
      <path d="m36 44 7 9h14l7-9M42 51v10m16-10v10" stroke="#9cb9cd" strokeWidth="1.4" />
      <path d="M15 111h70M28 117h44" stroke="var(--club-frame-light)" strokeWidth="2" strokeLinecap="round" />
      <g fill="var(--club-frame-light)"><path d="m40 124 1 2 2 .3-1.5 1.5.3 2-1.8-1-1.8 1 .3-2-1.5-1.5 2-.3Zm10 0 1 2 2 .3-1.5 1.5.3 2-1.8-1-1.8 1 .3-2-1.5-1.5 2-.3Zm10 0 1 2 2 .3-1.5 1.5.3 2-1.8-1-1.8 1 .3-2-1.5-1.5 2-.3Z" /></g>
    </svg>
    <CardFrameOrnament code={code} />
  </span>;
}

// An empty lineup place. With onClick it is a button that opens the collection to fill the place.
export function GhostSlot({ label, onClick }: { label: string; onClick?: () => void }) {
  const cls = 'hk-pcard ghost size-xs';
  const body = <span className="hk-pc-name">{label}</span>;
  return onClick
    ? <button type="button" className={cls} onClick={onClick} aria-label={`Выбрать игрока: ${label}`}>{body}</button>
    : <div className={cls} aria-label={`Нужен игрок: ${label}`}>{body}</div>;
}

// Lineup by place: byPlace holds the players on the ice (F1…F12, D1…D6, G1…G2), reserve the rest, best first.
export type Lineup = { byPlace: Record<string, HockeyPlayer>; reserve: HockeyPlayer[] };
export function buildLineup(slots: { slot: SquadSlot; player: HockeyPlayer }[]): Lineup {
  const byPlace: Record<string, HockeyPlayer> = {};
  const reserve: HockeyPlayer[] = [];
  for (const s of slots) {
    if (s.slot === 'RES') reserve.push(s.player);
    else byPlace[s.slot] = s.player;
  }
  reserve.sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0));
  return { byPlace, reserve };
}

// Where a section sends the player: a collection pick for a given place (or RES).
export type NavigateFn = (next: HockeySection, place?: string, options?: { store?: 'packs' | 'perks' }) => void;

// The hub's five sections. Each one is drawn by its own component.
export type HockeySection = 'play' | 'base' | 'season' | 'shop' | 'market' | 'squad' | 'collection' | 'club' | 'achievements';

// How many players stand in each group of the squad.
export function countsOf(slots: { slot: SquadSlot }[]): Record<SquadGroup, number> {
  const c: Record<SquadGroup, number> = { G: 0, D: 0, F: 0, RES: 0 };
  slots.forEach(s => { const g = groupOf(s.slot); if (g) c[g] += 1; });
  return c;
}

const NEED_WORD: Record<SquadGroup, string> = { G: 'вратарей', D: 'защитников', F: 'нападающих', RES: 'запасных' };
// Players still missing from the starting lineup, in words.
export function missingText(counts: Record<SquadGroup, number>): string {
  return (['G', 'D', 'F'] as SquadGroup[])
    .filter(s => counts[s] < SLOT_NEED[s])
    .map(s => `${NEED_WORD[s]}: ${SLOT_NEED[s] - counts[s]}`)
    .join(', ');
}

// Status of a collection card in the squad: on the ice, in the reserve, or free. Short enough for a card.
export function squadStatus(place: SquadSlot | null): string {
  if (!place) return 'Свободен';
  return groupOf(place) === 'RES' ? 'В резерве' : 'На льду';
}

// A sort control in the game's look: a button with the current order; a tap opens a window with the orders to choose.
export function SortPicker<T extends string>({ value, options, onChange, label, id }: {
  value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string; id?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find(([k]) => k === value)?.[1] ?? '';
  return (
    <div className="hut-sort">
      <button type="button" id={id} className="hut-sort-btn" aria-haspopup="dialog" aria-label={`${label}: ${current}`}
        onClick={() => setOpen(true)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2v11M1.5 10.5 4 13l2.5-2.5M12 14V3M9.5 5.5 12 3l2.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span className="hut-sort-text"><small>{label}</small><b>{current}</b></span>
        <svg className="hut-sort-chev" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <HutSheet title={label} onClose={() => setOpen(false)} className="hut-sort-sheet">
          <ul className="hut-sheet-list" aria-label={label}>
            {options.map(([k, t]) => (
              <li key={k}>
                <button type="button" className="hut-sheet-option" aria-pressed={k === value}
                  onClick={() => { onChange(k); setOpen(false); }}>{t}</button>
              </li>
            ))}
          </ul>
        </HutSheet>
      )}
    </div>
  );
}
