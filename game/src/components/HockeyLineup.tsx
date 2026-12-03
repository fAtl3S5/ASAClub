import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { GhostSlot, displayName, lastName, monogramOf, placeTitle, usePhoto, type Lineup } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import '../hm5-cards.css';
import type { HockeyPlayer } from '../api/hockey';
import type { RosterPlayer } from '../api/hockeyRoster';
import { CardMarks, OutIcon, condTone } from './HockeyRosterMarks';
import '../hm7-play.css';
import { cardTier } from './cardTier';

// Freshness, form and availability of every owned player by id (hockey_roster); none: a lineup shown without them.
export type RosterMap = Record<string, RosterPlayer>;

const LINE_NAMES = ['Первое звено', 'Второе звено', 'Третье звено', 'Четвёртое звено'];
const PAIR_NAMES = ['Первая пара', 'Вторая пара', 'Третья пара'];

// The places of a run: prefix F/D/G and the numbers from..from+count-1.
const places = (prefix: string, from: number, count: number) =>
  Array.from({ length: count }, (_, k) => `${prefix}${from + k}`);

// Our lineup on a sheet of ice: four forward lines, three defence pairs and two goalies, each with a photo.
// Every place is fixed (F1…F12, D1…D6, G1…G2). An empty place is a button that opens the collection for that place.
export function LineupBoard({ lineup, onOpen, onEmpty, status }: {
  lineup: Lineup; status?: RosterMap; onOpen: (p: HockeyPlayer, place: string) => void; onEmpty?: (place: string) => void;  // no onEmpty: someone else's lineup, view only
}) {
  // a line's average rating; empty places do not count
  const lineOvr = (list: string[]) => {
    const r = list.map(pl => lineup.byPlace[pl]?.ovr).filter((v): v is number => typeof v === 'number');
    return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length) : null;
  };
  const head = (name: string, list: string[], n?: number) => (
    <span className="hk-ice-head">
      {n != null && <b className="hk-ice-n hk-num" aria-hidden="true">{n}</b>}
      <span className="hk-ice-tag">{name}</span>
      {lineOvr(list) != null && <span className="hk-ice-ovr"><b className="hk-num">{lineOvr(list)}</b> ОБЩ</span>}
    </span>
  );
  const cells = (list: string[], label: string) => list.map(place => {
    const p = lineup.byPlace[place];
    return p
      ? <span key={place} className="hm6r-cell"><PlayerCard p={p} size="xs" onOpen={() => onOpen(p, place)} /><CardMarks st={status?.[p.id]} /></span>
      : <GhostSlot key={place} label={`${label}, ${placeTitle(place).toLowerCase()}`} onClick={onEmpty ? () => onEmpty(place) : undefined} />;
  });

  return (
    <div className="hk-ice" role="group" aria-label="Состав на льду">
      <p className="hk-ice-label">Нападение</p>
      {LINE_NAMES.map((name, i) => (
        <div key={name} className="hk-ice-row" role="group" aria-label={name}>
          {head(name, places('F', i * 3 + 1, 3), i + 1)}
          <div className="hk-ice-cells three">{cells(places('F', i * 3 + 1, 3), 'Нападающий')}</div>
        </div>
      ))}

      <div className="hk-ice-centre" aria-hidden="true" />
      <p className="hk-ice-label">Защита</p>
      {PAIR_NAMES.map((name, i) => (
        <div key={name} className="hk-ice-row" role="group" aria-label={name}>
          {head(name, places('D', i * 2 + 1, 2), i + 1)}
          <div className="hk-ice-cells two">{cells(places('D', i * 2 + 1, 2), 'Защитник')}</div>
        </div>
      ))}

      <div className="hk-ice-centre" aria-hidden="true" />
      <p className="hk-ice-label">Вратари</p>
      <div className="hk-ice-row" role="group" aria-label="Вратари">
        {head('Основной и запасной', places('G', 1, 2))}
        <div className="hk-ice-cells two">{cells(places('G', 1, 2), 'Вратарь')}</div>
      </div>
    </div>
  );
}

// The five on the ice, seen from above (round 7): every place is a real card of one fixed size (76×106) with the
// player's photo, his rating, the position and the surname. The forwards stand near the far blue line, the pair behind
// them, the goalie in his crease. A tap picks a card (yellow border); the next tap on another card or on a player of
// the bench swaps them. Injured, suspended and tired players stay marked right on the card.
export type RinkSpot = { key: string; pos: string; title: string; x: number; y: number };
// x is the card's centre in % of the rink width, y its top in px (the rink is 404 px high, a card 106).
export const RINK_SPOTS: RinkSpot[] = [
  { key: 'F2', pos: 'ЛН', title: 'Левый нападающий', x: 16.5, y: 10 },
  { key: 'F1', pos: 'ЦН', title: 'Центральный нападающий', x: 50, y: 30 },
  { key: 'F3', pos: 'ПН', title: 'Правый нападающий', x: 83.5, y: 10 },
  { key: 'D1', pos: 'ЛЗ', title: 'Левый защитник', x: 27, y: 150 },
  { key: 'D2', pos: 'ПЗ', title: 'Правый защитник', x: 73, y: 150 },
  { key: 'G1', pos: 'ВР', title: 'Вратарь', x: 50, y: 280 },
];
// The role of a place on the ice in words: «левый нападающий, 2-е звено».
export function spotTitle(place: string): string {
  const n = Number(place.slice(1));
  const key = place[0] === 'F' ? `F${((n - 1) % 3) + 1}` : place[0] === 'D' ? `D${((n - 1) % 2) + 1}` : 'G1';
  const spot = RINK_SPOTS.find(s => s.key === key);
  const role = place[0] === 'G' ? (n === 1 ? 'основной вратарь' : 'запасной вратарь') : (spot?.title ?? '').toLowerCase();
  return place[0] === 'G' ? role : `${role}, ${placeTitle(place).toLowerCase()}`;
}

// The photo part of a card: the same picture PlayerCard shows (usePhoto: the small copy first), else the initials.
export function FacePhoto({ p, pos, st, goalie }: { p: HockeyPlayer; pos?: string; st?: RosterPlayer; goalie?: boolean }) {
  const photo = usePhoto(p.photo_path, true);
  const out = st && !st.available && st.unavailable ? st : null;
  return (
    <span className={`p7s-photo${goalie ? ' g' : ''}`}>
      {photo.src ? <img src={photo.src} alt="" decoding="async" loading="lazy" onError={photo.onError} /> : <span className="mono">{monogramOf(p)}</span>}
      <b className="ovr hk-num">{p.ovr ?? '—'}</b>
      {pos && <b className="pos">{pos}</b>}
      {st && !out && <span className={`cond ${condTone(st.condition)}`}><i style={{ width: `${Math.max(6, Math.min(100, st.condition))}%` }} /></span>}
      {out && (
        <span className="out">
          <OutIcon why={out.unavailable!} size={16} />
          {out.unavailable === 'injury' ? `Травма: ${out.injury?.matches ?? 1}` : out.unavailable === 'suspension' ? `Бан: ${out.suspension?.matches ?? 1}` : 'Нет контракта'}
        </span>
      )}
    </span>
  );
}

// The line the squad opens on, set by a tap on the home's lineup carousel; read on mount, then forgotten.
export const SQUAD_LINE = 'asa.hm8.squadLine';
function readSquadLine(): { line: number; backup: boolean } | null {
  try {
    const v = sessionStorage.getItem(SQUAD_LINE);
    const m = v ? /^([0-3])(:G2)?$/.exec(v) : null;
    return m ? { line: Number(m[1]), backup: !!m[2] } : null;
  } catch { return null; }
}

export function RinkBoard({ lineup, selected, placed, onSelect, status }: {
  lineup: Lineup; status?: RosterMap;
  selected?: string | null;                    // the place picked now
  placed?: string | null;                      // the place a player has just been put on: it plays a short «landed» motion
  onSelect?: (place: string) => void;          // a card or an empty place was tapped; none: someone else's lineup, view only
}) {
  // the home's lineup carousel asks for a line (and the backup goalie) once: «2» or «2:G2»
  const [start] = useState(() => (onSelect ? readSquadLine() : null));
  const [line, setLine] = useState(start?.line ?? 0);
  const [backup, setBackup] = useState(start?.backup ?? false);
  useEffect(() => { if (start) { try { sessionStorage.removeItem(SQUAD_LINE); } catch { /* fine */ } } }, [start]);
  // the first three lines come out with their own defence pair; the fourth line plays with the third pair
  const pair = Math.min(line, 2);
  const at: Record<string, string> = { F1: `F${line * 3 + 1}`, F2: `F${line * 3 + 2}`, F3: `F${line * 3 + 3}`, D1: `D${pair * 2 + 1}`, D2: `D${pair * 2 + 2}`, G1: backup ? 'G2' : 'G1' };
  // how many of a five's places are filled, for the note on its tab
  const missing = (i: number) => [1, 2, 3].filter(k => !lineup.byPlace[`F${i * 3 + k}`]).length + (i < 3 ? [1, 2].filter(k => !lineup.byPlace[`D${i * 2 + k}`]).length : 0);

  return (
    <div className="p7s-board" role="group" aria-label="Пятёрка на льду">
      <div className="p7s-lines" role="group" aria-label="Пятёрка">
        {[0, 1, 2, 3].map(i => (
          <button key={i} type="button" aria-pressed={line === i} onClick={() => setLine(i)}>
            {i < 3 ? `${i + 1} пятёрка` : '4 звено'}
            <small className={missing(i) ? 'miss' : undefined}>{missing(i) ? `пусто: ${missing(i)}` : 'готова'}</small>
          </button>
        ))}
      </div>

      <div className="p7s-rink">
        <svg aria-hidden="true" viewBox="0 0 358 396" preserveAspectRatio="none" fill="none">
          <rect x="6" y="6" width="346" height="384" rx="56" stroke="#c3d2ea" strokeWidth="3" />
          <path d="M6 136h346" stroke="#2f69e5" strokeWidth="4" />
          <path d="M6 330h346" stroke="#d6455a" strokeWidth="3" />
          <circle cx="179" cy="44" r="30" stroke="#2f69e5" strokeWidth="3" />
          <path d="M149 330a30 30 0 0 1 60 0" stroke="#d6455a" strokeWidth="3" fill="#cfe0f7" />
          <circle cx="62" cy="268" r="26" stroke="#d6455a" strokeWidth="2" />
          <circle cx="296" cy="268" r="26" stroke="#d6455a" strokeWidth="2" />
        </svg>
        {RINK_SPOTS.map(s => {
          const place = at[s.key];
          const p = lineup.byPlace[place];
          const on = selected === place;
          const st = p ? status?.[p.id] : undefined;
          const cls = `p7s-slot${p ? ` ${cardTier(p.ovr ?? 0).className}` : ' empty'}${on ? ' on' : ''}${placed === place ? ' landed' : ''}`;
          const style = { left: `${s.x}%`, top: s.y };
          const label = `${place === 'G2' ? 'Запасной вратарь' : s.title}: ${p ? `${displayName(p)}, рейтинг ${p.ovr ?? 'не задан'}${st ? `, ${st.note ?? `свежесть ${st.condition}`}` : ''}` : 'пусто'}`;
          const body = p
            ? <><FacePhoto p={p} pos={s.pos} st={st} goalie={s.key === 'G1'} /><span className="p7s-name">{lastName(displayName(p))}</span></>
            : <><span className="p7s-empty"><Plus size={22} aria-hidden="true" /><b>{s.pos}</b></span><span className="p7s-name">{onSelect ? 'Поставить' : 'Пусто'}</span></>;
          return onSelect
            ? <button key={`${place}-${p?.id ?? 'none'}`} type="button" className={cls} style={style} aria-pressed={on} aria-label={label} onClick={() => onSelect(place)}>{body}</button>
            : <div key={place} className={cls} style={style} aria-label={label}>{body}</div>;
        })}
      </div>
      <button type="button" className="p7s-goalie-tab" aria-pressed={backup} onClick={() => setBackup(v => !v)}>
        {backup ? 'Запасной вратарь' : 'Основной вратарь'}<small>сменить</small>
      </button>
    </div>
  );
}
