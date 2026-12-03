import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { HockeyPlayer } from '../api/hockey';
import {
  CardFrameOrnament, ClubCardFrame, ClubMark, POSITION_LABEL, POSITION_SHORT, cardFrameClass, cardStats, displayName, flagOf, lastName, monogramOf,
  useOwnCardFrame, usePhoto,
} from './HockeyUi';
import { cardTier, starsOf } from './cardTier';
import { observeCardMotion } from './cardMotion';
import '../hm8-cards.css';

// One collectible design in every section: centered portrait, metal frame, engraved tier details,
// surname, key stats and upgrade stars. Visible premium cards animate only their ornaments.
// Everything inside scales with the card's own width (container units), so the same card reads at 64 px in a bench
// strip, at a third of the screen in the collection and at 240 px in the card sheet.
//   xs  a small tile (lineup rows, reserve, lot previews): rating, position, photo, surname, stars
//   md  a grid card: the same plus flag and three numbers; the tier word and the footer under the card
//   lg  the card sheet and a pack's top pull: six numbers, club logo
// sm is the old chip size; it now draws the xs card.

/** Three numbers that say most about a player: shot, skating, passing (a goalie: reflexes, defence, skating). */
export function keyStats(p: HockeyPlayer): [string, number | null][] {
  const a = (p.attrs ?? {}) as Record<string, number | null>;
  const avg = (x?: number | null, y?: number | null) => (typeof x === 'number' && typeof y === 'number' ? Math.round((x + y) / 2) : x ?? y ?? null);
  if (p.position === 'G') return [['РЕА', a.goalie_reflex ?? null], ['ЗАЩ', a.goalie_defense ?? null], ['КАТ', a.skating ?? null], ['ПАС', a.passing ?? null]].filter(([, v]) => v != null).slice(0, 3) as [string, number | null][];
  return [['БРС', avg(a.shot_accuracy, a.shot_power)], ['СКР', avg(a.speed, a.skating)], ['ПАС', a.passing ?? null]];
}

/** The level stars on the frame: thin five-point stars, filled. */
export function TierStars({ count, className = 'pc8-stars' }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <svg key={i} viewBox="0 0 12 12"><path d="M6 .8l1.5 3.3 3.6.4-2.7 2.4.8 3.6L6 8.7 2.8 10.5l.8-3.6L.9 4.5l3.6-.4z" /></svg>
      ))}
    </span>
  );
}

export function PlayerCard({ p, size = 'md', onOpen, footer, level, special, caption = true, eager }: {
  p: HockeyPlayer; size?: 'xs' | 'sm' | 'md' | 'lg'; onOpen?: () => void; footer?: ReactNode;
  level?: number | null;             // the card's upgrade level 0-10 (stars on the frame); unknown: no stars
  special?: string | null;           // "icon" makes an icon card; no player has it in the data today
  caption?: boolean;                 // md/lg: the tier word (and the footer) under the card
  eager?: boolean;                   // load the photo at once (a card that moves into view fast, as in the reel)
}) {
  const sz = size === 'sm' ? 'xs' : size;
  // a small tile loads the small copy of the photo (176 px); a grid card and the sheet need the full one
  const photo = usePhoto(p.photo_path, sz === 'xs');
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const loaded = !!photo.src && loadedSrc === photo.src;
  const tier = cardTier(p.ovr ?? 0, { level: level ?? 0, special: special ?? (p as { special?: string | null }).special ?? null });
  const stars = starsOf(level);
  // A visiting club's selected frame overrides the owner's preference, including an explicit empty frame.
  const clubFrame = useContext(ClubCardFrame);
  const ownFrame = useOwnCardFrame(clubFrame !== undefined || p.owned === false);
  const wornFrame = clubFrame ?? (p.owned !== false ? ownFrame : '');
  const surname = lastName(displayName(p));
  const label = `${displayName(p)}, ${POSITION_LABEL[p.position] ?? p.position}, рейтинг ${p.ovr ?? 'не задан'}, ${tier.label}${stars ? `, уровень ${level}` : ''}`;
  // only the numbers the player has (a goalie has two in the data: reflexes and defence)
  const stats = (sz === 'lg' ? cardStats(p) : keyStats(p)).filter(([, v]) => v != null);
  const showCaption = caption && sz !== 'xs';
  const premium = tier.id === 'elite' || tier.id === 'legend' || tier.id === 'icon';
  const frame = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if ((premium || wornFrame === 'l') && frame.current) return observeCardMotion(frame.current);
  }, [premium, wornFrame]);

  const card = (
    <span ref={frame} data-club-frame={wornFrame} className={`pc8 pc8-${sz} ${tier.className} ${cardFrameClass(wornFrame)}`}>
      <span className="pc8-face c8-face">
        <svg className="pc8-engraving" viewBox="0 0 100 140" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path className="pc8-engraving-line" d="M8 31V12l5-5h23m28 0h23l5 5v19M8 103v15l14 12h18m20 0h18l14-12v-15" />
          <path className="pc8-engraving-panel" d="M0 47 50 23l50 24v30L50 95 0 77Z" />
          <path className="pc8-facets" d="m0 18 37 13-17 47L0 90Zm100 0L63 31l17 47 20 12ZM0 98l33 20-11 22H0Zm100 0-33 20 11 22h22Z" />
          <path className="pc8-engraving-line" d="m12 119 9 7h16m26 0h16l9-7M45 132h10" />
          {premium && <>
            <path className="pc8-halo" d="m50 20 25 10 10 25-10 25-25 10-25-10-10-25 10-25Z M50 26l21 9 8 20-8 21-21 8-21-8-8-21 8-20Z" />
            <path className="pc8-edge-light" d="M8 27V12l5-5h17m40 0h17l5 5v15M8 107v11l14 12h10m36 0h10l14-12v-11" />
            <g className="pc8-crystals pc8-crystals-left">
              <path d="m12 34 1.2 3.4L17 39l-3.8 1.6L12 44l-1.2-3.4L7 39l3.8-1.6Z" />
              <circle cx="17" cy="66" r=".85" /><circle cx="8" cy="87" r=".65" />
            </g>
            <g className="pc8-crystals pc8-crystals-right">
              <path d="m88 70 1 2.7 3 1.3-3 1.3-1 2.7-1-2.7-3-1.3 3-1.3Z" />
              <circle cx="84" cy="49" r=".75" /><circle cx="91" cy="95" r=".8" />
            </g>
            <path className="pc8-laurel" d="M12 82C5 70 5 54 10 42m-1 9-5-5m4 14-5-4m6 13-6-3m8 11-6-1M88 82c7-12 7-28 2-40m1 9 5-5m-4 14 5-4m-6 13 6-3m-8 11 6-1" />
            <path className="pc8-insignia" d={tier.id === 'elite' ? 'm50 5 7 8-7 8-7-8Z m0 5 3 3-3 3-3-3Z'
              : tier.id === 'icon' ? 'm50 4 3 5 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1Z'
              : 'm41 9 5 4 4-7 4 7 5-4-2 11H43Z M44 23h12'} />
          </>}
        </svg>
        {p.ovr != null && p.ovr >= 95 && <span className="pc8-edition" aria-hidden="true">95+</span>}
        <span className="pc8-art">
          <span className={`pc8-photo${photo.src && !loaded ? ' loading' : ''}`}>
            {photo.src
              ? <img src={photo.src} alt="" width={277} height={277} loading={sz === 'lg' || eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
                  // a photo already in the cache shows at once, without the fade
                  ref={el => { if (el?.complete && el.naturalWidth > 0 && loadedSrc !== photo.src) setLoadedSrc(photo.src); }}
                  onLoad={() => setLoadedSrc(photo.src)} onError={photo.onError} />
              : <span className="pc8-mono hk-num" aria-hidden="true">{monogramOf(p)}</span>}
          </span>
          <span className="pc8-head">
            <b className="pc8-ovr hk-num">{p.ovr ?? '—'}</b>
            <b className="pc8-pos">{POSITION_SHORT[p.position] ?? p.position}</b>
            {sz !== 'xs' && <span className="pc8-flag" aria-hidden="true">{flagOf(p.nationality)}</span>}
            {sz === 'lg' && <ClubMark clubId={p.club_id} league={p.league} className="pc8-club" />}
          </span>
          {p.perks && p.perks.length > 0 && sz !== 'xs' && (
            <span className="pc8-perks" aria-label={`Перков: ${p.perks.length}`}>П{p.perks.length}</span>
          )}
        </span>
        <span className="pc8-name">{surname}</span>
        {sz !== 'xs' && (
          <span className={`pc8-stats n${Math.min(3, stats.length)}${stats.length > 3 ? ' six' : ''}`} aria-hidden="true">
            {stats.map(([k, v]) => <span key={k}><b className="hk-num">{v ?? '—'}</b><small>{k}</small></span>)}
          </span>
        )}
        <TierStars count={stars} />
      </span>
      {wornFrame && <CardFrameOrnament code={wornFrame} />}
    </span>
  );
  const body = (
    <>
      {card}
      {showCaption && (
        <span className={`pc8-cap c8-cap-${tier.id}`}>
          <b className="pc8-tier">{tier.label}</b>
          {footer != null && footer !== '' && <span className="pc8-foot">{footer}</span>}
        </span>
      )}
    </>
  );
  const cls = `pc8-tile pc8-tile-${sz}`;
  return onOpen
    ? <button type="button" className={cls} onClick={onOpen} aria-label={label}>{body}</button>
    : <span className={cls} role="group" aria-label={label}>{body}</span>;
}

export default PlayerCard;
