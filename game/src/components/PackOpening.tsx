import React, { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { hockeyApi, perkApi, seasonApi, type HockeyPlayer, type PackCard, type PackOpen, type PerkPackDrop, type PerkPackOpen } from '../api/hockey';
import { PerkBadge, perkBonusLine, usePerkCatalog } from './HockeyPerks';
import { haptic } from './HockeyMotion';
import { setSoundOn, sfx, soundOn } from './HockeySound';
import { Volume2, VolumeX } from 'lucide-react';
import { displayName, lastName, money, useReducedMotion } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { tierIdOf, type CardTierId } from './cardTier';
import { flyCoins } from './CoinFlight';
import { AsaMonogram } from './BrandMarks';
import { LootReel, buildReel, type ReelItem, type ReelRarity } from './LootReel';
import '../hm5-packs.css';
import '../hm7-shell.css';

// The opening in four stages: the sealed pack floats in the spotlight; on «Открыть» it shakes while a beam builds
// (charge); the top card turns out of the light and the others arrive one by one (reveal); then the result with
// its buttons (done). A rarer top card holds the charge longer and under a brighter beam.
type Stage = 'sealed' | 'charge' | 'reel' | 'reveal' | 'done';
// 0 bronze, 1 silver, 2 gold, 3 elite, 4 legend (and icon): the tiers of cardTier.ts
const CHARGE_MS = [1100, 1400, 2100, 2800, 3200];   // how long the pack shakes under the beam
const HOLD_MS = [750, 900, 1300, 1700, 1900];       // the top card alone before the others start to arrive
const STEP_MS = 260;                                // between two of the other cards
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

// The arena behind the opening, two still drawings: the stands with the lamp rig hang from the top of the screen,
// the ice with its markings lies under the pack whatever the height of the screen.
function Arena() {
  return (
    <>
      <svg className="p5-arena" viewBox="0 0 390 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        {[0, 1, 2, 3, 4].map(i => (
          <path key={i} d={`M-40 ${150 + i * 34} Q195 ${214 + i * 40} 430 ${150 + i * 34}`} fill="none" stroke={i % 2 ? '#14213d' : '#111c36'} strokeWidth="30" />
        ))}
        <path d="M-40 348 Q195 432 430 348" fill="none" stroke="#2f69e5" strokeWidth="3" opacity="0.55" />
        <path d="M60 74 H330" stroke="#22325c" strokeWidth="6" strokeLinecap="round" />
        {[86, 140, 195, 250, 304].map(x => <rect key={x} x={x - 13} y="74" width="26" height="12" rx="3" fill={x === 195 ? '#bfe2f5' : '#3b4f85'} />)}
      </svg>
      <svg className="p5-ice" viewBox="0 0 390 380" aria-hidden="true">
        <ellipse cx="195" cy="190" rx="270" ry="190" fill="#16264c" />
        <ellipse cx="195" cy="200" rx="190" ry="118" fill="#1d3364" />
        <ellipse cx="195" cy="200" rx="96" ry="58" fill="none" stroke="#2f69e5" strokeWidth="2.5" opacity="0.7" />
        <path d="M-75 200 H465" stroke="#c2413b" strokeWidth="3" opacity="0.55" />
        <ellipse cx="195" cy="200" rx="7" ry="4" fill="#2f69e5" />
      </svg>
    </>
  );
}

// ---- the reel before the cards ----
// The same tiers the server draws a pack by (hockey_season_domain.TIERS): rating → rarity of the cell.
const REEL_TIERS: [string, ReelRarity, number, number][] = [['common', 'common', 0, 69], ['rare', 'rare', 70, 79], ['epic', 'epic', 80, 87], ['legend', 'legendary', 88, 99]];
const reelRarityOf = (ovr: number | null): ReelRarity => REEL_TIERS.find(([, , lo, hi]) => (ovr ?? 0) >= lo && (ovr ?? 0) <= hi)?.[1] ?? 'common';

// a cell of the reel shows the real card in its tier, small
function ReelFace({ p }: { p: HockeyPlayer }) {
  return <span className="hm8-reel-card"><PlayerCard p={p} size="xs" caption={false} eager /></span>;
}
const playerCell = (p: HockeyPlayer): ReelItem => ({ key: p.id, title: lastName(displayName(p)), rarity: reelRarityOf(p.ovr), node: <ReelFace p={p} /> });

type ReelPool = { item: ReelItem; weight: number }[];
// What can really come out of this pack, for the cells that pass by: real players of every rarity the pack can give,
// each rarity as often as the pack's odds say. Loaded while the sealed pack is on screen.
function usePackReelPool(packId: string, perks: boolean | undefined, catalog: ReturnType<typeof usePerkCatalog>): ReelPool {
  const [pool, setPool] = useState<ReelPool>([]);
  useEffect(() => {
    let alive = true;
    if (perks) {
      perkApi.packs().then(list => {
        const odds = list.find(x => x.id === packId)?.odds ?? { standard: 1, elite: 0 };
        const all = Object.values(catalog);
        const out: ReelPool = [];
        (['standard', 'elite'] as const).forEach(kind => {
          const items = all.filter(i => i.kind === kind);
          items.forEach(i => out.push({ weight: (odds[kind] ?? 0) / items.length, item: {
            key: i.id, title: i.name, rarity: kind === 'elite' ? 'legendary' : 'rare', node: <PerkBadge id={i.id} kind={kind} level={1} /> } }));
        });
        if (alive) setPool(out);
      }).catch(() => undefined);
      return () => { alive = false; };
    }
    seasonApi.packs().then(async list => {
      const odds = list.find(x => x.id === packId)?.odds ?? {};
      const out: ReelPool = [];
      await Promise.all(REEL_TIERS.filter(([tier]) => (odds[tier] ?? 0) > 0).map(async ([tier, , lo, hi]) => {
        const r = await hockeyApi.players({ minOvr: lo, maxOvr: hi, sort: 'name', limit: 24, offset: 0 });
        r.items.forEach(p => out.push({ item: playerCell(p), weight: odds[tier] / Math.max(1, r.items.length) }));
      }));
      if (alive) setPool(out);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [packId, perks, catalog]);
  return pool;
}

// Opening a pack: the server call runs once per opening while the sealed pack floats (it spends the coins and
// returns the cards); everything after that is only the show. A tap anywhere jumps to the result; reduced motion
// shows the result at once. «Открыть ещё» buys and opens the same pack again inside the same overlay.
export function PackOpening({ packId, packName, premium, cards, perks, price, tone, onResult, onClose }: {
  packId: string; packName: string; premium: boolean; cards?: number;
  tone?: PackTone;   // the starter and the legendary pack have their own foil (round 8)
  perks?: boolean;   // a perk pack: perk tiles instead of player cards, no top card
  price?: number;    // shown on «Открыть ещё»; without it the button only names the action
  onResult?: () => void; onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const [run, setRun] = useState(0);        // which opening this is: «Открыть ещё» starts the next one
  const [result, setResult] = useState<PackOpen | null>(null);
  const [perkResult, setPerkResult] = useState<PerkPackOpen | null>(null);
  const got = perks ? perkResult : result;
  const [error, setError] = useState('');
  const [stage, setStage] = useState<Stage>('sealed');
  const [skipped, setSkipped] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const actions = useRef<HTMLDivElement>(null);
  const catalog = usePerkCatalog();
  const pool = usePackReelPool(packId, perks, catalog);

  // One request per opening. StrictMode mounts twice in development: the ref keeps the second mount from paying again.
  const requested = useRef(-1);
  const mounted = useRef(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  useEffect(() => {
    mounted.current = true;
    if (requested.current !== run) {
      requested.current = run;
      const mine = run;
      const ok = () => mounted.current && requested.current === mine;
      (perks
        ? perkApi.openPack(packId).then(r => { if (!ok()) return; setPerkResult(r); onResultRef.current?.(); })
        : seasonApi.openPack(packId).then(r => { if (!ok()) return; setResult(r); onResultRef.current?.(); }))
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
  const hold = perks ? 200 : HOLD_MS[rank];

  // reduced motion: the result at once
  useEffect(() => { if (reduced && got) setStage('done'); }, [reduced, got]);
  // «Открыть ещё»: the next pack opens by itself as soon as the server has answered
  useEffect(() => { if (run > 0 && got && stage === 'sealed' && !reduced) setStage('reel'); }, [run, got, stage, reduced]);

  // charge: the foil rattles, then the pack gives way
  useEffect(() => {
    if (stage !== 'charge') return undefined;
    haptic('light');
    const tick = window.setInterval(() => { sfx.zipTick(); haptic('tick'); }, 130);
    const t = window.setTimeout(() => { sfx.tear(); haptic('medium'); setStage('reveal'); }, CHARGE_MS[rank]);
    return () => { window.clearInterval(tick); window.clearTimeout(t); };
  }, [stage, rank]);

  // reveal: the top card lands, the others follow one by one; the sounds keep time with the CSS delays
  useEffect(() => {
    if (stage !== 'reveal') return undefined;
    const timers: number[] = [];
    if (!perks) { if (rank >= 2) { sfx.hero(rank >= 3); haptic(rank >= 3 ? 'heavy' : 'success'); } else { sfx.flip(); haptic('light'); } }
    for (let i = 0; i < others; i += 1) timers.push(window.setTimeout(() => { sfx.flip(); haptic('light'); }, hold + i * STEP_MS));
    timers.push(window.setTimeout(() => setStage('done'), hold + others * STEP_MS + 450));
    return () => timers.forEach(t => window.clearTimeout(t));
  }, [stage, rank, others, hold, perks]);

  // The reel: built once per opening, when the spin starts. The prize under the marker is the pack's best card (or its
  // best perk), exactly as the server returned it; the other cells are what the pack can give.
  const reel = useMemo(() => {
    if (stage !== 'reel') return null;
    if (perks) {
      const top = perkResult?.perks.find(d => d.kind === 'elite') ?? perkResult?.perks[0];
      if (!top) return null;
      const win: ReelItem = { key: top.item.perk_id, title: catalog[top.item.perk_id]?.name ?? 'Перк', rarity: top.kind === 'elite' ? 'legendary' : 'rare',
        node: <PerkBadge id={top.item.perk_id} kind={top.kind} level={1} /> };
      const own: ReelPool = (perkResult?.perks ?? []).map(d => ({ weight: 1, item: { key: d.item.perk_id, title: catalog[d.item.perk_id]?.name ?? 'Перк',
        rarity: d.kind === 'elite' ? 'legendary' as const : 'rare' as const, node: <PerkBadge id={d.item.perk_id} kind={d.kind} level={1} /> } }));
      return buildReel(pool.length ? pool : own, win);
    }
    if (!best || !result) return null;
    const own: ReelPool = result.cards.map(c => ({ item: playerCell(c.player), weight: 1 }));
    return buildReel(pool.length ? pool : own, playerCell(best.player));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, run]);
  const reelDone = () => { sfx.tear(); haptic('medium'); setStage('reveal'); };

  const done = stage === 'done' && !!got;
  const flown = useRef(-1);
  useEffect(() => {
    if (done && result && result.refund > 0 && flown.current !== run) { flown.current = run; flyCoins(result.refund, actions.current); }
  }, [done, result, run]);

  const start = () => { if (got && stage === 'sealed') { haptic('light'); setStage('reel'); } };
  const skip = () => {
    if (!got) return;
    if (stage === 'sealed') start();
    else if (stage === 'charge' || stage === 'reel' || stage === 'reveal') { setSkipped(true); setStage('done'); }
  };
  const again = () => {
    setResult(null); setPerkResult(null); setError(''); setSkipped(false); setStage('sealed'); setRun(r => r + 1);
  };
  const coins = got?.coins ?? 0;
  const short = price != null && coins < price;
  const opened = stage === 'reveal' || stage === 'done';
  const vars = { '--p5-charge': `${CHARGE_MS[rank]}ms`, '--p5-hold': `${hold}ms`, '--p5-step': `${STEP_MS}ms` } as CSSProperties;

  return (
    <div className={`p5-overlay p5-at-${stage} p5-rank-${rank}${skipped || reduced ? ' p5-still' : ''}`} role="dialog" aria-modal="true"
      aria-label={`Открытие: ${packName}`} style={vars} onClick={skip}>
      <Arena />
      <span className="p5-spot" aria-hidden="true" />
      {(stage === 'charge' || opened) && !error && <span className="p5-beam" aria-hidden="true"><i /><i /><i /></span>}
      {stage === 'reveal' && <span className="p5-flash" aria-hidden="true" />}

      <header className="p5-top">
        <button type="button" className="hm7-back on-dark" aria-label={got && stage !== 'done' ? 'Показать карты сразу' : 'Закрыть'} title="Назад"
          onClick={e => { e.stopPropagation(); if (got && stage !== 'done') { setSkipped(true); setStage('done'); } else onClose(); }}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4 6 10l6 6" /></svg>
        </button>
        <div className="p5-top-copy"><span>{perks ? 'Открытие пака перков' : 'Открытие пака'}</span><b>{packName}</b></div>
        <button type="button" className="p5-sound" aria-pressed={sound} aria-label={sound ? 'Выключить звук' : 'Включить звук'}
          onClick={e => { e.stopPropagation(); setSoundOn(!sound); setSound(!sound); }}>
          {sound ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
        </button>
      </header>

      {stage === 'reel' && reel && !error && (
        <div className="hm7-pack-reel">
          <LootReel key={run} items={reel.items} winIndex={reel.winIndex} onDone={reelDone} />
        </div>
      )}

      {!opened && stage !== 'reel' && !error && (
        <div className="p5-sealed">
          <div className="p5-pack-wrap">
            <span className="p5-pack-shadow" aria-hidden="true" />
            <span className="p5-pack-glow" aria-hidden="true" />
            <div className="p5-pack-move">
              <div className={`po-pack p5-pack${premium ? ' premium' : ''}${perks ? ' perk' : ''}${tone ? ` tone-${tone}` : ''}`}>
                <PackFace name={packName} premium={premium} cards={cards} perks={perks} tone={tone} />
              </div>
            </div>
          </div>
          <p className="p5-hint" role="status">
            {!got ? 'Готовим пак…' : stage === 'charge' ? 'Открываем… нажмите, чтобы пропустить' : 'Пак ждёт на льду арены'}
          </p>
          <button type="button" className="p5-btn primary" disabled={!got || stage !== 'sealed'}
            onClick={e => { e.stopPropagation(); start(); }}>
            {!got ? 'Готовим пак…' : stage === 'charge' ? 'Открываем…' : 'Открыть'}
          </button>
        </div>
      )}

      {opened && result && best && (
        <div className="p5-result">
          <div className="p5-hero">
            <div className={`p5-hero-card hm8-pull-${bestTier}`} style={{ '--pull': PULL_LIGHT[bestTier] } as CSSProperties}>
              {rank >= 1 && <i className="hm8-pull-glow" aria-hidden="true" />}
              {rank >= 2 && <i className="hm8-pull-rays" aria-hidden="true" />}
              <PlayerCard p={best.player} size="lg" caption={false} />
            </div>
            <div className="p5-hero-copy">
              <b className="p5-hero-name">{displayName(best.player)}</b>
              <CardNote card={best} />
            </div>
          </div>
          <ul className="p5-rest" aria-label="Остальные карты">
            {rest.map((c, i) => (
              <li key={`${c.player.id}-${i}`} style={{ '--i': i } as CSSProperties}>
                <PlayerCard p={c.player} size="xs" />
                <CardNote card={c} />
              </li>
            ))}
          </ul>
          {done && (
            <div className="p5-end" onClick={e => e.stopPropagation()}>
              <p className="p5-sum" role="status">
                Новых <b className="hk-num">{result.cards.filter(c => c.new).length}</b> из <b className="hk-num">{result.cards.length}</b>
                {result.refund > 0 ? <> · повторы вернули <b className="hk-num">{money(result.refund)} ₳</b></> : null}
                <span>Баланс: <b className="hk-num">{money(result.coins)} ₳</b></span>
              </p>
              <div className="p5-actions" ref={actions}>
                <button type="button" className="p5-btn primary" onClick={onClose}>Забрать</button>
                <button type="button" className={`p5-btn line${short ? ' short' : ''}`} disabled={short} onClick={again}>
                  {short ? 'Не хватает монет' : 'Открыть ещё'}{!short && price != null ? <small className="hk-num">{money(price)} ₳</small> : null}
                </button>
              </div>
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
              <div className="p5-actions" ref={actions}>
                <button type="button" className="p5-btn primary" onClick={onClose}>Забрать</button>
                <button type="button" className={`p5-btn line${short ? ' short' : ''}`} disabled={short} onClick={again}>
                  {short ? 'Не хватает монет' : 'Открыть ещё'}{!short && price != null ? <small className="hk-num">{money(price)} ₳</small> : null}
                </button>
              </div>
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
