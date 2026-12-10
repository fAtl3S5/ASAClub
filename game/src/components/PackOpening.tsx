import React, { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { perkApi, seasonApi, type PackCard, type PackOpen, type PerkPackDrop, type PerkPackOpen } from '../api/hockey';
import { PerkBadge, perkBonusLine, usePerkCatalog } from './HockeyPerks';
import { haptic } from './HockeyMotion';
import { setSoundOn, sfx, soundOn } from './HockeySound';
import { Volume2, VolumeX } from 'lucide-react';
import { ClubMark, POSITION_LABEL, POSITION_SHORT, clubAbbr, countryName, displayName, flagOf, money, useReducedMotion } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { CARD_TIER_LABEL, tierIdOf, type CardTierId } from './cardTier';
import { flyCoins } from './CoinFlight';
import { AsaMonogram } from './BrandMarks';
import { emitStoryProgress } from '../story/events';
import '../hm5-packs.css';
import '../hm7-shell.css';
import '../pack-walkout.css';

// FIFA-style pack open. The sealed foil floats over dark ice; on «Открыть» it rattles while light leaks through the
// seam (charge), the top tears off and a column of light in the colour of the best card bursts out. A gold card or
// better then walks out: country, position, club, the rating rolling up, and only then the card. The other cards
// are dealt face down and turn over one by one.
type Stage = 'sealed' | 'charge' | 'walkout' | 'reveal' | 'done';
// 0 bronze, 1 silver, 2 gold, 3 elite, 4 legend (and icon): the tiers of cardTier.ts
const CHARGE_MS = [2600, 2900, 3600, 4200, 4600];   // how long the pack rattles before it gives way
const TEAR_AT = 0.7;                                // the top strip flies off at this share of the charge
const HOLD_MS = [900, 1100, 1700, 2200, 2500];      // the top card alone before the others start to turn
const STEP_MS = 520;                                // between two of the other cards
const CLUE_MS = 1250;                               // one clue of the walkout
const ROLL_MS = 1100;                               // the rating rolls up
const WALK_FROM = 2;                                // gold and better walk out
// the light behind the top pull, in the colour of its tier
const PULL_LIGHT: Record<CardTierId, string> = { bronze: '#d9a273', silver: '#dbe3ee', gold: '#ffd65a', elite: '#b78cff', legend: '#ffc53d', icon: '#9dbcff' };
const TIER_RANK: Record<CardTierId, number> = { bronze: 0, silver: 1, gold: 2, elite: 3, legend: 4, icon: 4 };

// The pack's crimped edges: a zigzag along the top of the strip and along the bottom of the body.
const TEETH = 16;
const zig = (edge: 'top' | 'bottom') => Array.from({ length: TEETH * 2 + 1 }, (_, i) => {
  const x = `${((i / (TEETH * 2)) * 100).toFixed(2)}%`;
  return edge === 'top' ? `${x} ${i % 2 ? '0' : '6px'}` : `${x} ${i % 2 ? '100%' : 'calc(100% - 6px)'}`;
});
const TOP_CLIP = `polygon(${zig('top').join(', ')}, 100% 100%, 0 100%)`;
const BODY_CLIP = `polygon(0 0, 100% 0, ${zig('bottom').reverse().join(', ')})`;
// The pack's emblem: two crossed sticks over a puck under a star, cut from the pack's metal.
function PackEmblem({ premium, perks, tone }: { premium: boolean; perks?: boolean; tone?: PackTone }) {
  const id = premium ? 'pe-gold' : 'pe-ice';
  if (tone) {
    // the starter pack: a five-point star in sky-blue chrome; the legendary pack: a crown in gold
    const gid = `pe-${tone}`;
    const stops = tone === 'legend' ? ['#fffbe8', '#f6d27a', '#8a5a12', '#ffe9a0', '#b8862a'] : ['#ffffff', '#cfe0ff', '#4f86f0', '#e8f0ff', '#7aa2f2'];
    return (
      <svg className="po-emblem" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">{stops.map((c, i) => <stop key={c} offset={i / 4} stopColor={c} />)}</linearGradient>
        </defs>
        {tone === 'legend' ? (
          <g fill={`url(#${gid})`} stroke="rgba(58,39,0,0.75)" strokeWidth="1.4" strokeLinejoin="round">
            <path d="M14 70 L8 28 L32 46 L50 16 L68 46 L92 28 L86 70 Z" />
            <rect x="14" y="74" width="72" height="9" rx="2" />
            <circle cx="50" cy="14" r="4.5" /><circle cx="8" cy="26" r="4" /><circle cx="92" cy="26" r="4" />
            <path d="M50 50 l6 8 -6 8 -6 -8 z" fill="#1b1408" stroke="none" />
          </g>
        ) : (
          <g fill={`url(#${gid})`} stroke="rgba(0,0,0,0.35)" strokeWidth="0.8" strokeLinejoin="round">
            <path d="M50 8 L61.5 34.5 L90 37 L68.5 56 L75 84 L50 69.5 L25 84 L31.5 56 L10 37 L38.5 34.5 Z" />
            <path d="M50 26 L56 40 L71 41.5 L59.5 51.5 L63 66 L50 58.5 L37 66 L40.5 51.5 L29 41.5 L44 40 Z" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
          </g>
        )}
      </svg>
    );
  }
  if (perks) {
    // the perk pack: a perk badge, a hexagon with a lightning bolt, in purple and gold
    return (
      <svg className="po-emblem" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="pe-perk" x1="0" y1="0" x2="1" y2="1">
            {['#fff3c4', '#e0a93a', '#7a4a10', '#f6d27a', '#a8741f'].map((c, i) => <stop key={c} offset={i / 4} stopColor={c} />)}
          </linearGradient>
        </defs>
        <path d="M50 4 L90 27 V73 L50 96 L10 73 V27 Z" fill="url(#pe-perk)" stroke="rgba(0,0,0,0.35)" strokeWidth="0.8" />
        <path d="M50 14 L81 32 V68 L50 86 L19 68 V32 Z" fill="#183e90" />
        <path d="M56 22 L34 54 H48 L42 78 L66 44 H52 Z" fill="url(#pe-perk)" stroke="rgba(0,0,0,0.3)" strokeWidth="0.8" />
      </svg>
    );
  }
  return (
    <svg className="po-emblem" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {(premium ? ['#fff6d6', '#e0a93a', '#7a4a10', '#f6d27a', '#a8741f'] : ['#ffffff', '#c1c9dd', '#2f69e5', '#e0e4ee', '#618deb'])
            .map((c, i) => <stop key={c} offset={i / 4} stopColor={c} />)}
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`} stroke="rgba(0,0,0,0.35)" strokeWidth="0.8">
        <g transform="rotate(-32 50 50)">
          <rect x="47" y="4" width="6" height="70" rx="2" />
          <path d="M47 70 h6 v6 q0 6 -6 6 h-14 q-4 0 -4 -4 v-2 q0 -4 4 -4 z" />
        </g>
        <g transform="rotate(32 50 50)">
          <rect x="47" y="4" width="6" height="70" rx="2" />
          <path d="M53 70 h-6 v6 q0 6 6 6 h14 q4 0 4 -4 v-2 q0 -4 -4 -4 z" />
        </g>
        <ellipse cx="50" cy="86" rx="15" ry="6" />
        <path d="M50 2 l3.5 7.2 8 1.2 -5.8 5.6 1.4 7.9 -7.1 -3.7 -7.1 3.7 1.4 -7.9 -5.8 -5.6 8 -1.2 z" />
      </g>
    </svg>
  );
}

const perksWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'перк' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'перка' : 'перков');
const playersWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'игрок' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'игрока' : 'игроков');

// The face of a pack: crimped foil top and bottom, the emblem, the brand in metal, the pack's name on a band,
// how many players are inside. The opening and the store draw the same pack.
export type PackTone = 'starter' | 'legend';
export function PackFace({ name, premium, cards, perks, tone }: { name: string; premium: boolean; cards?: number; perks?: boolean; tone?: PackTone }) {
  return (
    <>
      <span className="po-pack-top po-foil" style={{ clipPath: TOP_CLIP }} aria-hidden="true"><span className="po-crimp" /></span>
      <span className="po-pack-body po-foil" style={{ clipPath: BODY_CLIP }} aria-hidden="true">
        <PackEmblem premium={premium} perks={perks} tone={tone} />
        <span className="po-pack-brand"><AsaMonogram /></span>
        <span className="po-pack-band"><span>{name}</span></span>
        {cards ? <span className="po-pack-count"><b className="hk-num">{cards}</b>{perks ? perksWord(cards) : playersWord(cards)}</span> : null}
        <span className="po-crimp bottom" />
        {tone && <span className="hm8-pack-glint" />}
      </span>
      <span className="po-pack-seam" aria-hidden="true" />
    </>
  );
}

// What came with the card: a new one (and its perk, if the pack gave one) or a repeat with the coins returned for it.
function CardNote({ card }: { card: PackCard }) {
  const catalog = usePerkCatalog();
  const gift = card.player.perks?.[0];
  if (!card.new) return <span className="p5-note dup">Повтор <b className="hk-num">+{money(card.refund)} ₳</b></span>;
  return <span className="p5-note new">Новая{gift ? <small>перк: {catalog[gift.perk_id]?.name ?? 'перк'} I</small> : null}</span>;
}

// One perk from a perk pack: the badge, its name and what it gives at level I.
function PerkTile({ drop }: { drop: PerkPackDrop }) {
  const catalog = usePerkCatalog();
  const info = catalog[drop.item.perk_id];
  return (
    <span className={`p5-perk ${drop.kind}`}>
      <span className="p5-perk-kind">{drop.kind === 'elite' ? 'Элитный' : 'Обычный'}</span>
      <PerkBadge id={drop.item.perk_id} kind={drop.kind} level={1} />
      <strong className="p5-perk-name">{info?.name ?? drop.item.perk_id} I</strong>
      {info && <span className="p5-perk-what">{perkBonusLine(info, 1)}</span>}
    </span>
  );
}

// The arena behind the opening: a photo of dark ice under the lamp rig, two searchlights, dust in the light.
function Backdrop() {
  const arena = `${import.meta.env.BASE_URL}art/pack-arena.webp`;
  return (
    <div className="pk-bg" aria-hidden="true">
      <i className="pk-bg-img" style={{ backgroundImage: `url(${arena})` }} />
      <i className="pk-ray a" /><i className="pk-ray b" />
      <span className="pk-dust">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--k': i } as CSSProperties} />)}</span>
      <i className="pk-vignette" />
    </div>
  );
}

// The back of a card before it turns: the monogram on dark metal, the edge lit in the colour of the card's tier.
function CardBack({ tier }: { tier: CardTierId }) {
  return <span className="pk-back" style={{ '--pull': PULL_LIGHT[tier] } as CSSProperties} aria-hidden="true"><i /><AsaMonogram /></span>;
}

// The rating of the walkout rolls up to the card's number, a tick on every step.
function Roll({ to }: { to: number }) {
  const from = Math.max(40, to - 34);
  const [n, setN] = useState(from);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0, last = from;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ROLL_MS);
      const v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (v !== last) { last = v; setN(v); sfx.roll(); }
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to]);
  return <b className="pk-roll-num hk-num">{n}</b>;
}

type Clue = { key: string; label: string; node: ReactNode; text: string };

// Opening a pack: the server call runs once per opening while the sealed pack floats (it spends the coins and
// returns the cards); everything after that is only the show. A tap anywhere jumps to the result; reduced motion
// shows the result at once. «Открыть ещё» buys and opens the same pack again inside the same overlay.
export function PackOpening({ packId, packName, premium, cards, perks, price, tone, opener, once, summary, onResult, onClose }: {
  packId: string; packName: string; premium: boolean; cards?: number;
  tone?: PackTone;   // the starter and the legendary pack have their own foil (round 8)
  perks?: boolean;   // a perk pack: perk tiles instead of player cards, no top card
  price?: number;    // shown on «Открыть ещё»; without it the button only names the action
  opener?: () => Promise<PackOpen>;   // a pack that is not bought by id (the free starter set): how to get its cards
  once?: boolean;    // no «Открыть ещё»
  summary?: ReactNode;   // replaces the «Новых N из M» line
  onResult?: () => void; onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const [run, setRun] = useState(0);        // which opening this is: «Открыть ещё» starts the next one
  const [result, setResult] = useState<PackOpen | null>(null);
  const [perkResult, setPerkResult] = useState<PerkPackOpen | null>(null);
  const got = perks ? perkResult : result;
  const [error, setError] = useState('');
  const [stage, setStage] = useState<Stage>('sealed');
  const [torn, setTorn] = useState(false);  // the top strip is off, the light is out
  const [clue, setClue] = useState(-1);     // which clue of the walkout is on screen; past the last one: the rating
  const [walked, setWalked] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const actions = useRef<HTMLDivElement>(null);

  // One request per opening. StrictMode mounts twice in development: the ref keeps the second mount from paying again.
  const requested = useRef(-1);
  const mounted = useRef(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const openerRef = useRef(opener);
  openerRef.current = opener;
  useEffect(() => {
    mounted.current = true;
    if (requested.current !== run) {
      requested.current = run;
      const mine = run;
      const ok = () => mounted.current && requested.current === mine;
      (perks
        ? perkApi.openPack(packId).then(r => { if (!ok()) return; setPerkResult(r); emitStoryProgress('pack_opened', { packId, perks: true }); onResultRef.current?.(); })
        : (openerRef.current ? openerRef.current() : seasonApi.openPack(packId)).then(r => { if (!ok()) return; setResult(r); emitStoryProgress('pack_opened', { packId }); onResultRef.current?.(); }))
        .catch(e => { if (ok()) setError((e as Error).message || 'Не удалось открыть пак.'); });
    }
    return () => { mounted.current = false; };
  }, [run, packId, perks]);

  // the top card: the highest rating of the pack; the others keep the order the server gave
  const best = useMemo(() => {
    if (!result?.cards.length) return null;
    return result.cards.reduce((a, b) => ((b.player.ovr ?? 0) > (a.player.ovr ?? 0) ? b : a));
  }, [result]);
  const rest = useMemo(() => (result && best ? result.cards.filter(c => c !== best) : []), [result, best]);
  const bestTier: CardTierId = best ? tierIdOf(best.player.ovr) : 'bronze';
  const rank = perks ? (perkResult?.perks.some(d => d.kind === 'elite') ? 2 : 0) : TIER_RANK[bestTier];
  const others = perks ? perkResult?.perks.length ?? 0 : rest.length;
  const walks = !perks && rank >= WALK_FROM;
  const hold = perks ? 250 : HOLD_MS[rank];
  const step = perks ? 300 : STEP_MS;
  // the top card after a walkout lands face up at once; without one it rises face down and turns
  const heroIn = perks ? 0 : walked ? 650 : 1350;

  // what the walkout tells before the card: country (when known), position, club
  const clues = useMemo<Clue[]>(() => {
    if (!best) return [];
    const p = best.player;
    const list: Clue[] = [];
    const flag = flagOf(p.nationality);
    if (flag) list.push({ key: 'nation', label: 'Страна', node: <span className="pk-clue-flag">{flag}</span>, text: countryName(p.nationality) });
    list.push({ key: 'pos', label: 'Позиция', node: <b className="pk-clue-big">{POSITION_SHORT[p.position] ?? p.position}</b>, text: POSITION_LABEL[p.position] ?? '' });
    list.push({ key: 'club', label: 'Клуб', node: <ClubMark clubId={p.club_id} league={p.league} className="pk-clue-club" />, text: clubAbbr(p.club_id) });
    return list;
  }, [best]);

  // reduced motion: the result at once
  useEffect(() => { if (reduced && got) setStage('done'); }, [reduced, got]);
  // «Открыть ещё»: the next pack tears itself as soon as the server has answered
  useEffect(() => { if (run > 0 && got && stage === 'sealed' && !reduced) setStage('charge'); }, [run, got, stage, reduced]);

  // charge: the foil rattles faster and faster, the top strip tears off, then the pack gives way
  useEffect(() => {
    if (stage !== 'charge') return undefined;
    const total = CHARGE_MS[rank];
    const t0 = performance.now();
    let tick = 0;
    haptic('light');
    const rattle = () => {
      const k = Math.min(1, (performance.now() - t0) / (total * TEAR_AT));
      sfx.zipTick(); haptic('tick');
      tick = window.setTimeout(rattle, 230 - 170 * k);
    };
    tick = window.setTimeout(rattle, 120);
    const tear = window.setTimeout(() => { window.clearTimeout(tick); sfx.tear(); haptic('heavy'); setTorn(true); }, total * TEAR_AT);
    const end = window.setTimeout(() => { setWalked(walks); setStage(walks ? 'walkout' : 'reveal'); }, total);
    return () => { window.clearTimeout(tick); window.clearTimeout(tear); window.clearTimeout(end); };
  }, [stage, rank, walks]);

  // walkout: the clues one after another, then the rating, then the card
  useEffect(() => {
    if (stage !== 'walkout') return undefined;
    const timers: number[] = [];
    clues.forEach((_, i) => timers.push(window.setTimeout(() => { setClue(i); sfx.clue(i); haptic('light'); }, 550 + i * CLUE_MS)));
    const rollAt = 550 + clues.length * CLUE_MS;
    timers.push(window.setTimeout(() => { setClue(clues.length); haptic('medium'); }, rollAt));
    timers.push(window.setTimeout(() => setStage('reveal'), rollAt + ROLL_MS + 650));
    return () => timers.forEach(t => window.clearTimeout(t));
  }, [stage, clues]);

  // reveal: the top card lands, the others turn over one by one; the sounds keep time with the CSS delays
  useEffect(() => {
    if (stage !== 'reveal') return undefined;
    const timers: number[] = [];
    if (!perks) {
      timers.push(window.setTimeout(() => {
        if (rank >= WALK_FROM) { sfx.hero(rank >= 3); haptic(rank >= 3 ? 'heavy' : 'success'); } else { sfx.flip(); haptic('medium'); }
      }, walked ? 80 : 820));
    }
    for (let i = 0; i < others; i += 1) timers.push(window.setTimeout(() => { sfx.flip(); haptic('light'); }, heroIn + hold + i * step + (perks ? 0 : 60)));
    timers.push(window.setTimeout(() => setStage('done'), heroIn + hold + others * step + 500));
    return () => timers.forEach(t => window.clearTimeout(t));
  }, [stage, rank, others, hold, step, heroIn, walked, perks]);

  const done = stage === 'done' && !!got;
  const flown = useRef(-1);
  useEffect(() => {
    if (done && result && result.refund > 0 && flown.current !== run) { flown.current = run; flyCoins(result.refund, actions.current); }
  }, [done, result, run]);

  const start = () => { if (got && stage === 'sealed') { haptic('light'); sfx.prepare(); setStage('charge'); } };
  const finish = () => { setSkipped(true); setStage('done'); };
  const skip = () => {
    if (!got) return;
    if (stage === 'sealed') start();
    else if (stage !== 'done') finish();
  };
  const again = () => {
    setResult(null); setPerkResult(null); setError(''); setSkipped(false); setTorn(false); setClue(-1); setWalked(false); setStage('sealed'); setRun(r => r + 1);
  };
  const coins = got?.coins ?? 0;
  const short = price != null && coins < price;
  const opened = stage === 'reveal' || stage === 'done';
  const sealed = stage === 'sealed' || stage === 'charge';
  const vars = {
    '--pk-charge': `${CHARGE_MS[rank]}ms`, '--pk-tear': `${Math.round(CHARGE_MS[rank] * TEAR_AT)}ms`, '--pk-out': `${Math.round(CHARGE_MS[rank] * (1 - TEAR_AT))}ms`,
    '--pk-hero-in': `${heroIn}ms`, '--pk-rest0': `${heroIn + hold}ms`, '--pk-step': `${step}ms`,
  } as CSSProperties;
  const endButtons = (
    <div className="p5-actions" ref={actions}>
      <button type="button" className="p5-btn primary" onClick={onClose}>Забрать</button>
      {!once && (
        <button type="button" className={`p5-btn line${short ? ' short' : ''}`} disabled={short} onClick={again}>
          {short ? 'Не хватает монет' : 'Открыть ещё'}{!short && price != null ? <small className="hk-num">{money(price)} ₳</small> : null}
        </button>
      )}
    </div>
  );

  return (
    <div className={`p5-overlay pk p5-at-${stage} p5-rank-${rank}${torn ? ' pk-torn' : ''}${skipped || reduced ? ' p5-still' : ''}`} role="dialog" aria-modal="true"
      aria-label={`Открытие: ${packName}`} style={vars} onClick={skip}>
      <Backdrop />
      {(stage === 'walkout' || stage === 'reveal') && !error && <span key={stage} className="pk-flash" aria-hidden="true" />}

      <header className="p5-top">
        <button type="button" className="hm7-back on-dark" aria-label={got && stage !== 'done' ? 'Показать карты сразу' : 'Закрыть'} title="Назад"
          onClick={e => { e.stopPropagation(); if (got && stage !== 'done') finish(); else onClose(); }}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4 6 10l6 6" /></svg>
        </button>
        <div className="p5-top-copy"><span>{perks ? 'Открытие пака перков' : 'Открытие пака'}</span><b>{packName}</b></div>
        <button type="button" className="p5-sound" aria-pressed={sound} aria-label={sound ? 'Выключить звук' : 'Включить звук'}
          onClick={e => { e.stopPropagation(); setSoundOn(!sound); setSound(!sound); }}>
          {sound ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
        </button>
      </header>

      {sealed && !error && (
        <div className="pk-sealed">
          <div className="pk-pack-wrap">
            <i className="pk-halo" aria-hidden="true" />
            <i className="pk-pillar" aria-hidden="true" />
            <span className="pk-pack-shadow" aria-hidden="true" />
            <div className="pk-pack-move">
              <div className="pk-pack-shake">
                <div className={`po-pack p5-pack${premium ? ' premium' : ''}${perks ? ' perk' : ''}${tone ? ` tone-${tone}` : ''}`}>
                  <PackFace name={packName} premium={premium} cards={cards} perks={perks} tone={tone} />
                  <i className="pk-seam" aria-hidden="true" />
                  <i className="pk-sheen" aria-hidden="true" />
                </div>
              </div>
            </div>
            <span className="pk-burst" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--k': i } as CSSProperties} />)}</span>
          </div>
          <p className="pk-hint" role="status">
            {!got ? 'Готовим пак…' : stage === 'charge' ? 'Нажмите, чтобы пропустить' : 'Пак на льду'}
          </p>
          <button type="button" className="p5-btn primary pk-cta" disabled={!got || stage !== 'sealed'}
            onClick={e => { e.stopPropagation(); start(); }}>
            {!got ? 'Готовим пак…' : stage === 'charge' ? 'Открываем…' : 'Открыть'}
          </button>
        </div>
      )}

      {stage === 'walkout' && best && (
        <div className="pk-walk" style={{ '--pull': PULL_LIGHT[bestTier] } as CSSProperties}>
          <i className="pk-bar top" aria-hidden="true" /><i className="pk-bar bottom" aria-hidden="true" />
          <i className="pk-walk-beam" aria-hidden="true" />
          {clue >= 0 && clue < clues.length && (
            <div className="pk-clue" key={clues[clue].key} role="status">
              <span className="pk-clue-label">{clues[clue].label}</span>
              <span className="pk-clue-plate">{clues[clue].node}</span>
              <b className="pk-clue-text">{clues[clue].text}</b>
            </div>
          )}
          {clue >= clues.length && (
            <div className="pk-clue roll" key="roll" role="status">
              <span className="pk-clue-label">Рейтинг</span>
              <Roll to={best.player.ovr ?? 0} />
              <b className="pk-clue-text">{CARD_TIER_LABEL[bestTier]}</b>
            </div>
          )}
          <span className="pk-steps" aria-hidden="true">
            {[...clues.map(c => c.key), 'roll'].map((k, i) => <i key={k} className={i <= clue ? 'on' : ''} />)}
          </span>
          <span className="pk-skip">Нажмите, чтобы пропустить</span>
        </div>
      )}

      {opened && result && best && (
        <div className={`pk-result${walked ? ' walked' : ''}`} style={{ '--pull': PULL_LIGHT[bestTier] } as CSSProperties}>
          <div className="p5-hero pk-hero">
            <div className={`p5-hero-card pk-hero-card hm8-pull-${bestTier}`} style={{ '--pull': PULL_LIGHT[bestTier] } as CSSProperties}>
              {rank >= 1 && <i className="hm8-pull-glow" aria-hidden="true" />}
              {rank >= 2 && <i className="hm8-pull-rays" aria-hidden="true" />}
              {rank >= 2 && <span className="pk-sparks" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--k': i } as CSSProperties} />)}</span>}
              <span className="pk-slot">
                <CardBack tier={bestTier} />
                <span className="pk-front"><PlayerCard p={best.player} size="lg" caption={false} /></span>
              </span>
            </div>
            <div className="p5-hero-copy pk-hero-copy">
              <span className={`pk-tier t-${bestTier}`}>{CARD_TIER_LABEL[bestTier]}</span>
              <b className="p5-hero-name">{displayName(best.player)}</b>
              <CardNote card={best} />
            </div>
          </div>
          {rest.length > 0 && (
            <ul className={`pk-rest n${Math.min(rest.length, 6)}`} aria-label="Остальные карты">
              {rest.map((c, i) => (
                <li key={`${c.player.id}-${i}`} style={{ '--i': i } as CSSProperties}>
                  <span className="pk-slot">
                    <CardBack tier={tierIdOf(c.player.ovr)} />
                    <span className="pk-front"><PlayerCard p={c.player} size="xs" /></span>
                  </span>
                  <span className="pk-under"><CardNote card={c} /></span>
                </li>
              ))}
            </ul>
          )}
          {done && (
            <div className="p5-end" onClick={e => e.stopPropagation()}>
              <p className="p5-sum" role="status">
                {summary ?? <>
                  Новых <b className="hk-num">{result.cards.filter(c => c.new).length}</b> из <b className="hk-num">{result.cards.length}</b>
                  {result.refund > 0 ? <> · повторы вернули <b className="hk-num">{money(result.refund)} ₳</b></> : null}
                </>}
                <span>Баланс: <b className="hk-num">{money(result.coins)} ₳</b></span>
              </p>
              {endButtons}
            </div>
          )}
        </div>
      )}

      {opened && perkResult && (
        <div className="p5-result perks">
          <ul className="p5-perks" aria-label="Перки из пака">
            {perkResult.perks.map((d, i) => (
              <li key={d.item.id} style={{ '--i': i } as CSSProperties}>
                <PerkTile drop={d} />
                <span className={`p5-note ${d.new ? 'new' : 'dup'}`}>{d.new ? 'Новый' : <>Ещё один: у вас <b className="hk-num">{d.have}</b></>}</span>
              </li>
            ))}
          </ul>
          {done && (
            <div className="p5-end" onClick={e => e.stopPropagation()}>
              <p className="p5-sum" role="status">
                Перки в запасе: поставьте их на карты в коллекции.
                <span>Баланс: <b className="hk-num">{money(perkResult.coins)} ₳</b></span>
              </p>
              {endButtons}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="p5-error" onClick={e => e.stopPropagation()}>
          <p role="alert">{error}</p>
          <button type="button" className="p5-btn primary" onClick={onClose}>Закрыть</button>
        </div>
      )}
    </div>
  );
}
