import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { PrizeResult, CaseRewardOdds } from '../api/client';
import { installInsigniaSound, playInsigniaSound } from '../lib/insigniaSound';
import CaseArtwork, { type CaseArtworkVariant } from './CaseArtwork';
import { prizePresentation, usePrizeReveal, useReducedMotion } from './PrizeExperience';
import PrizeGlyph from './PrizeGlyph';
import RewardArt, { rewardKind } from './RewardArt';
import PlayerCard from './PlayerCard';
import { ClubCardFrame } from './HockeyUi';
import './case-rewards.css';
import { TIER_COLOR, TIER_LABEL } from './prizeTiers';
import { request } from '../api/client';
import { LootReel, buildReel, type ReelItem, type ReelRarity } from './LootReel';
import '../hm7-shell.css';
import '../hm8-cards.css';

/** Which artwork a case key or a legacy chest emoji maps to. Visual only. */
export function caseArtVariant(key?: string | null): CaseArtworkVariant {
  const value = key?.toLowerCase() ?? '';
  if (value === 'legend' || value === 's30' || value === '👑') return 'legend';
  if (['power', 'bonus', 'gift', 's14', '⚔️', '🎀', '🔥🔥'].includes(value)) return 'power';
  return 'ice';
}

export function tierOf(tier: string) { return Object.prototype.hasOwnProperty.call(TIER_LABEL, tier) ? tier : 'common'; }

// The opening in four stages. charge: the server has not answered, the case trembles in a neutral light.
// build: the prize is known, the case shakes harder and light in the colour of its rarity builds; a rarer prize
// builds longer and brighter. burst: the lid flies up in a flash. prize: the prize rises out of the case with its
// name and rarity, then the buttons.
type Stage = 'charge' | 'build' | 'burst' | 'prize';
const TIER_RANK: Record<string, number> = { common: 0, good: 1, rare: 2, epic: 3, legendary: 4 };
const BUILD_MS = [900, 1100, 1500, 1900, 2500];
const BURST_MS = 750;
const SUSPENSE_BUILD_MS = 950;   // the shake before the reel (round 8): the light builds over the whole shake
const CASE_LIGHT: Record<CaseArtworkVariant, string> = { ice: '#7fa6f5', power: '#a98bff', legend: '#f3cd78' };
// light rays fanned over the case, and the sparks thrown out when the lid goes: fixed, so every opening looks the same
const RAYS = [-56, -38, -20, 0, 20, 38, 56];
// round 8: specks of light that drift up round the prize while it is on screen (more for a rarer prize)
const EMBERS = Array.from({ length: 14 }, (_, i) => ({ x: ((i * 53) % 220) - 110, d: 2.4 + (i % 5) * 0.45, t: (i * 0.37) % 2.6, s: 0.6 + (i % 3) * 0.3 }));
const SPARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (-90 + (i - 5.5) * 24) * Math.PI / 180, d = 96 + ((i * 37) % 50);
  return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d), delay: (i % 4) * 0.04 };
});

function CaseScene({ variant, stage, prize, headline, label, children, still, onSkip, suspense, balance }: {
  variant: CaseArtworkVariant; stage: Stage; prize?: PrizeResult | null; headline?: ReactNode; label?: string;
  children?: ReactNode; still?: boolean; onSkip?: () => void;
  suspense?: boolean;     // round 8: the case opens BEFORE the reel, in its own light, so the rarity stays a secret
  balance?: ReactNode;    // the balance line under the prize (default: coins)
}) {
  const tier = prize && !suspense ? tierOf(prize.prize_tier) : 'common';
  const rank = suspense ? 3 : prize ? TIER_RANK[tier] : 0;
  const color = prize && !suspense ? TIER_COLOR[tier] : CASE_LIGHT[variant];
  const open = stage === 'burst' || stage === 'prize';
  return (
    <div className={`cr5 cr5-at-${stage} cr5-rank-${rank} cr5--${variant}${still ? ' cr5-still' : ''}${suspense ? ' cr8-suspense' : ''}`}
      style={{ '--tier': color, '--build-ms': `${suspense ? SUSPENSE_BUILD_MS : BUILD_MS[rank]}ms`, '--burst-ms': `${BURST_MS}ms` } as CSSProperties}
      onClick={onSkip}>
      <div className="cr5-stage" aria-hidden="true">
        <i className="cr5-halo" />
        <span className="cr5-rays">{RAYS.map(a => <i key={a} style={{ '--a': `${a}deg` } as CSSProperties} />)}</span>
        <i className="cr5-floor" />
        <div className="cr5-case"><div className="cr5-case-shake"><CaseArtwork variant={variant} opened={open} /></div></div>
        {stage === 'burst' && <>
          <i className="cr5-flash" />
          <i className="cr5-ring" />
          {SPARKS.map((s, i) => <i key={i} className="cr5-spark" style={{ '--x': `${s.x}px`, '--y': `${s.y}px`, animationDelay: `${s.delay}s` } as CSSProperties} />)}
        </>}
        {stage === 'prize' && prize && !suspense && <span className={`cr5-glyph${prize.card?.player ? ' cr5-card-glyph' : ''}`}><i className="cr8-glyph-glow" />{prize.card?.player ? <ClubCardFrame.Provider value=""><PlayerCard p={prize.card.player} size="md" caption={false} eager /></ClubCardFrame.Provider> : rewardKind(prize.prize_key).kind !== 'gift' ? <RewardArt prizeKey={prize.prize_key} size={104} /> : <PrizeGlyph prize={prize} size={104} />}</span>}
        {stage === 'prize' && prize && !suspense && rank >= 1 && <span className="cr8-embers">{EMBERS.slice(0, rank >= 3 ? 14 : rank >= 2 ? 10 : 6).map((e, i) =>
          <i key={i} style={{ '--x': `${e.x}px`, '--d': `${e.d}s`, '--t': `${e.t}s`, '--s': e.s } as CSSProperties} />)}</span>}
      </div>
      {stage === 'prize' && prize && !suspense ? (
        <div className="cr5-copy cr5-prize" role="status" onClick={e => e.stopPropagation()}>
          <span className="cr5-tier">{TIER_LABEL[prize.prize_tier] ?? prize.prize_tier}</span>
          <strong className="cr5-name">{headline ?? prize.prize_label}</strong>
          {(prize.coins_gained > 0 || prize.xp_gained > 0 || (prize.crystals_gained ?? 0) > 0) && (
            <div className="cr5-amounts">
              {prize.coins_gained > 0 && <span className="gold">+{prize.coins_gained} ₳</span>}
              {prize.xp_gained > 0 && <span>+{prize.xp_gained} XP</span>}
              {(prize.crystals_gained ?? 0) > 0 && <span className="case-crystal-amount">+{prize.crystals_gained} кристалл</span>}
            </div>
          )}
          {prize.card?.collection === 'hockey' && <p className="cr5-card-note">Игрок уже в коллекции хоккейного менеджера</p>}
          <p className="cr5-balance">{balance ?? <>Баланс: {Math.round(prize.coins_total)} ₳{prize.crystals_total != null && <> · Кристаллы: {prize.crystals_total}</>}</>}</p>
          <div className="cr5-actions">{children}</div>
        </div>
      ) : (
        <div className="cr5-copy">
          <p className="cr5-label" role="status">{label ?? 'Открываем кейс…'}</p>
          {onSkip && stage !== 'charge' && <p className="cr5-skip">Нажмите, чтобы пропустить</p>}
        </div>
      )}
    </div>
  );
}

/** The case before the server answers: it trembles in a soft light. */
export function CaseCharge({ variant, label = 'Открываем кейс…' }: { variant: CaseArtworkVariant; label?: string }) {
  return <CaseScene variant={variant} stage="charge" label={label} />;
}

/** The prize on its own, risen out of the open case: for places that show a result without the run-up. */
export function PrizeReveal({ prize, children, headline, variant }: {
  prize: PrizeResult; children?: ReactNode; headline?: ReactNode; variant?: CaseArtworkVariant;
}) {
  return <CaseScene variant={variant ?? caseArtVariant(prize.case_key)} stage="prize" prize={prize} headline={headline}>{children}</CaseScene>;
}

// The win sound and the confetti of the dialog fire once, when the prize is shown.
function PrizeCue({ prize, fire }: { prize: PrizeResult; fire: boolean }) {
  const reveal = usePrizeReveal(prize);
  useEffect(() => { if (fire) reveal(); }, [fire, reveal]);
  return null;
}

/** The whole opening of one case. It stays mounted from the tap to the prize, so the case never jumps: without a
 *  prize it waits (charge); once the server has answered it builds, bursts and shows the prize. `onPrize` fires when
 *  the prize is on screen; `shown` forces the end (the dialog was closed over the run-up). A tap skips to the prize.
 *  The prize itself is exactly what the server returned. */
export function CaseOpening({ variant, prize, shown, onPrize, children }: {
  variant: CaseArtworkVariant; prize: PrizeResult | null; shown?: boolean; onPrize: () => void; children?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<Stage>('charge');
  const [skipped, setSkipped] = useState(false);
  const rank = prize ? TIER_RANK[tierOf(prize.prize_tier)] : 0;
  const told = useRef(false);
  const onPrizeRef = useRef(onPrize);
  onPrizeRef.current = onPrize;
  useEffect(installInsigniaSound, []);

  useEffect(() => {
    if (!prize) { setStage('charge'); setSkipped(false); told.current = false; return undefined; }
    if (reduced || shown) { setStage('prize'); return undefined; }
    if (stage === 'charge') { setStage('build'); return undefined; }
    if (stage === 'build') {
      const tick = window.setInterval(() => playInsigniaSound('tick'), 260);
      const t = window.setTimeout(() => setStage('burst'), BUILD_MS[rank]);
      return () => { window.clearInterval(tick); window.clearTimeout(t); };
    }
    if (stage === 'burst') {
      playInsigniaSound('open', `prize-open:${prizePresentation(prize).id}`);
      const t = window.setTimeout(() => setStage('prize'), BURST_MS);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [prize, stage, reduced, shown, rank]);

  useEffect(() => {
    if (stage === 'prize' && prize && !told.current) { told.current = true; onPrizeRef.current(); }
  }, [stage, prize]);

  const skip = prize && (stage === 'build' || stage === 'burst') ? () => { setSkipped(true); setStage('prize'); } : undefined;
  return <>
    {prize && <PrizeCue prize={prize} fire={stage === 'prize'} />}
    <CaseScene variant={variant} stage={stage} prize={prize} still={skipped || reduced} onSkip={skip}>{children}</CaseScene>
  </>;
}


// ---- the reel: the strip of prizes that runs before the prize is shown ----
type PoolRow = CaseRewardOdds;
type Pools = Record<string, PoolRow[]>;
let poolsCache: Pools | null = null;
let poolsLoading: Promise<Pools | null> | null = null;
/** What can drop from every case (the server's own tables), loaded once. */
export function loadCasePools(): Promise<Pools | null> {
  if (poolsCache) return Promise.resolve(poolsCache);
  poolsLoading ??= request<Pools>('/api/cases/pools').then(p => { poolsCache = p; return p; }).catch(() => { poolsLoading = null; return null; });
  return poolsLoading;
}
const REEL_RARITY: Record<string, ReelRarity> = { common: 'common', good: 'common', rare: 'rare', epic: 'epic', legendary: 'legendary' };

// The picture in a cell says what kind of prize it is: a stack of coins (taller for more), a bolt, a crystal, a card, a paint job.
const ReelGlyph = ({ prizeKey }: { prizeKey: string }) => <RewardArt prizeKey={prizeKey} size={84} />;
const poolCell = (r: PoolRow): ReelItem => ({ key: r.key, title: r.label, rarity: REEL_RARITY[r.tier] ?? 'common', node: <ReelGlyph prizeKey={r.key} /> });

/** The reel for a prize the server has already given. `poolKey` names the case's table (daily, ice, power, legend,
 *  crystal). Until the tables have loaded nothing spins; if they cannot be loaded the strip shows only the prize won. */
export function CaseReel({ poolKey, prizeKey, prizeLabel, prizeTier, onDone, rewardPool }: {
  poolKey: string; prizeKey: string; prizeLabel: string; prizeTier: string; onDone: () => void;
  rewardPool?: PoolRow[];
}) {
  const [reel, setReel] = useState<{ items: ReelItem[]; winIndex: number } | null>(null);
  useEffect(() => {
    let alive = true;
    void loadCasePools().then(pools => {
      if (!alive) return;
      const win = poolCell({ key: prizeKey, label: prizeLabel, tier: prizeTier, weight: 1, chance: 100 });
      const rows = rewardPool ?? pools?.[poolKey] ?? [];
      setReel(buildReel(rows.length ? rows.map(r => ({ item: poolCell(r), weight: r.weight })) : [{ item: win, weight: 1 }], win));
    });
    return () => { alive = false; };
  }, [poolKey, prizeKey, prizeLabel, prizeTier, rewardPool]);
  if (!reel) return <div className="hm7-reel-wait" role="status">Готовим ленту…</div>;
  return <LootReel items={reel.items} winIndex={reel.winIndex} onDone={onDone} />;
}

/** The whole opening of one case with the reel (round 8: the run-up and the reveal are back round the reel).
 *  charge: the case trembles while the server answers. shake: the answer is in, the case shakes harder under its own
 *  light (not the prize's: the rarity stays a secret until the reel stops). open: the lid bursts, a flash, sparks.
 *  reel: the strip of real prizes runs and stops on the prize the server gave; it lands with a burst in the colour of
 *  the rarity. burst → prize: the old reveal, the case bursts again in the rarity's light and the prize rises out of it
 *  with its name, then the buttons. A tap skips: before the reel straight to the prize, during the reel to its end.
 *  `shown` (the dialog was closed over the run-up) and reduced motion show the prize at once, without the reel. */
type ReelStage = 'charge' | 'shake' | 'open' | 'reel' | 'burst' | 'prize';
const SHAKE_MS = SUSPENSE_BUILD_MS;
const OPEN_MS = 700;
export function CaseReelOpening({ variant, prize, shown, onPrize, children, poolKey, balance }: {
  variant: CaseArtworkVariant; prize: PrizeResult | null; shown?: boolean; onPrize: () => void; children?: ReactNode;
  poolKey?: string;       // the case's prize table for the reel; default: the case key the server returned
  balance?: ReactNode;    // the balance line under the prize
}) {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<ReelStage>('charge');
  const [still, setStill] = useState(false);
  const told = useRef(false);
  const onPrizeRef = useRef(onPrize);
  onPrizeRef.current = onPrize;
  useEffect(installInsigniaSound, []);
  useEffect(() => { void loadCasePools(); }, []);
  useEffect(() => { if (!prize) { setStage('charge'); setStill(false); told.current = false; } }, [prize]);

  useEffect(() => {
    if (!prize) return undefined;
    if ((reduced || shown) && stage !== 'prize') { setStill(true); setStage('prize'); return undefined; }
    if (stage === 'charge') { setStage('shake'); return undefined; }
    if (stage === 'shake') {
      const tick = window.setInterval(() => playInsigniaSound('tick'), 190);
      const t = window.setTimeout(() => setStage('open'), SHAKE_MS);
      return () => { window.clearInterval(tick); window.clearTimeout(t); };
    }
    if (stage === 'open') {
      playInsigniaSound('open', `case-open:${prizePresentation(prize).id}`);
      const t = window.setTimeout(() => setStage('reel'), OPEN_MS);
      return () => window.clearTimeout(t);
    }
    if (stage === 'burst') {
      const t = window.setTimeout(() => setStage('prize'), BURST_MS);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [prize, stage, reduced, shown]);

  useEffect(() => {
    if (stage === 'prize' && prize && !told.current) { told.current = true; onPrizeRef.current(); }
  }, [stage, prize]);

  if (!prize) return <CaseScene variant={variant} stage="charge" label="Открываем кейс…" />;
  if (stage === 'charge' || stage === 'shake' || stage === 'open') {
    // the run-up; a tap goes straight to the prize
    return <CaseScene variant={variant} stage={stage === 'shake' ? 'build' : stage === 'open' ? 'burst' : 'charge'} prize={prize} suspense
      label={stage === 'open' ? 'Открыто!' : 'Кейс открывается…'} onSkip={() => { setStill(true); setStage('prize'); }} />;
  }
  if (stage === 'reel') {
    return (
      <div className={`cr8-reel cr5--${variant}`} style={{ '--case': CASE_LIGHT[variant] } as CSSProperties}>
        <i className="cr8-reel-beam" aria-hidden="true" />
        <CaseReel poolKey={poolKey ?? prize.case_key ?? 'daily'} prizeKey={prize.prize_key} prizeLabel={prize.prize_label} prizeTier={prize.prize_tier} rewardPool={prize.reel_pool}
          onDone={() => setStage('burst')} />
      </div>
    );
  }
  return <>
    <PrizeCue prize={prize} fire={stage === 'prize'} />
    <CaseScene variant={variant} stage={stage === 'burst' ? 'burst' : 'prize'} prize={prize} still={still} balance={balance} label=""
      onSkip={stage === 'burst' ? () => { setStill(true); setStage('prize'); } : undefined}>{children}</CaseScene>
  </>;
}
