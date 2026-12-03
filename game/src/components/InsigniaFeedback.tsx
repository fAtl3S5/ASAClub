import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { api, type RankInfo } from '../api/client';
import { getSoundEnabled, installInsigniaSound, playInsigniaSound, setSoundEnabled, subscribeSound } from '../lib/insigniaSound';
import { subscribeConfirmedAwards } from '../lib/insigniaFeedback';
import { useShellPlayer } from './ShellPlayer';
import RankBadge from './RankBadge';
import { cleanRankName } from './RankSheet';
import { PrizeConfetti, PrizeDialog, useReducedMotion } from './PrizeExperience';
import './insignia-feedback.css';

type Snapshot = { id: number; xp: number; coins: number; rank: number };
type Peak = { xp: number; rank: number };
const peaks = new Map<number, Peak>();
const storageKey = (id: number) => `asa.insignia.feedback.${id}`;
function peakFor(snapshot: Snapshot): Peak {
  let peak = peaks.get(snapshot.id);
  if (!peak) {
    peak = { xp: snapshot.xp, rank: snapshot.rank };
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey(snapshot.id)) || 'null') as Peak | null;
      if (saved && Number.isFinite(saved.xp) && Number.isInteger(saved.rank)) {
        peak.xp = Math.max(peak.xp, saved.xp);
        peak.rank = Math.max(peak.rank, saved.rank);
      }
    } catch { /* Deduplication still works in memory. */ }
    peaks.set(snapshot.id, peak);
  }
  return peak;
}

/** Profile integration: <SoundSetting />. No provider is required for this control. */
export function SoundSetting() {
  const enabled = useSyncExternalStore(subscribeSound, getSoundEnabled, () => true);
  useEffect(installInsigniaSound, []);
  const Icon = enabled ? Volume2 : VolumeX;
  return <label className="insignia-sound-setting">
    <Icon size={22} aria-hidden="true" /><span>Звук</span>
    <input type="checkbox" role="switch" aria-label="Звук" checked={enabled} onChange={event => setSoundEnabled(event.target.checked)} />
    <i aria-hidden="true" />
  </label>;
}

/** Mount once inside ShellPlayerProvider. These effects never write player balances. */
export default function InsigniaFeedback() {
  const shell = useShellPlayer();
  const user = shell?.user;
  const error = shell?.error;
  const reduced = useReducedMotion();
  const [ranks, setRanks] = useState<RankInfo[]>([]);
  const [promotion, setPromotion] = useState<{ id: number; rank: number; name: string } | null>(null);
  const [showPromotion, setShowPromotion] = useState(false);
  const [float, setFloat] = useState<{ id: number; delta: number; x: number; y: number } | null>(null);
  const previous = useRef<Snapshot | null>(null);
  const pending = useRef<{ id: number; xp: number; coins: number; ownPresentation: boolean; time: number } | null>(null);
  const refresh = useRef(shell?.refresh);
  refresh.current = shell?.refresh;
  const pointer = useRef<{ x: number; y: number; time: number } | null>(null);
  useEffect(installInsigniaSound, []);
  useEffect(() => subscribeConfirmedAwards(award => {
    const prior = previous.current;
    if (!prior || award.playerId !== prior.id) return;
    const old = pending.current;
    const continuing = old?.id === prior.id && performance.now() - old.time < 20000;
    pending.current = { id: prior.id, xp: award.xpGained + (continuing ? old.xp : 0),
      coins: (award.coinsGained ?? 0) + (continuing ? old.coins : 0),
      ownPresentation: !!award.ownPresentation || (continuing && old.ownPresentation), time: performance.now() };
    void refresh.current?.();
  }), []);
  useEffect(() => {
    let alive = true, loading = false, loaded = false;
    const load = () => {
      if (loading || loaded) return;
      loading = true;
      api.ranks().then(value => {
        if (alive && Array.isArray(value)) {
          setRanks(value.filter(rank => Number.isFinite(rank.xp_required)).sort((a, b) => a.xp_required - b.xp_required));
          loaded = true;
        }
      }).catch(() => {}).finally(() => { loading = false; });
    };
    load();
    window.addEventListener('focus', load);
    return () => { alive = false; window.removeEventListener('focus', load); };
  }, []);
  useEffect(() => {
    const remember = (event: PointerEvent) => {
      if (!event.isTrusted || !event.isPrimary || event.button !== 0) return;
      const target = event.target instanceof Element ? event.target.closest('button, [role="button"]') : null;
      if (!target || target.matches(':disabled, [aria-disabled="true"]')) return;
      pointer.current = { x: event.clientX, y: event.clientY, time: performance.now() };
    };
    const clear = () => { pointer.current = null; };
    document.addEventListener('pointerdown', remember, true);
    document.addEventListener('visibilitychange', clear);
    window.addEventListener('blur', clear);
    window.addEventListener('scroll', clear, true);
    return () => {
      document.removeEventListener('pointerdown', remember, true);
      document.removeEventListener('visibilitychange', clear);
      window.removeEventListener('blur', clear);
      window.removeEventListener('scroll', clear, true);
    };
  }, []);
  useEffect(() => {
    if (!user || error || !Number.isFinite(user.total_xp) || !Number.isFinite(user.coins)) {
      previous.current = null;
      pending.current = null;
      pointer.current = null;
      setPromotion(null);
      setFloat(null);
      return;
    }
    const rank = ranks.findIndex(item => cleanRankName(item.name) === cleanRankName(user.current_rank));
    const next: Snapshot = { id: user.tg_id, xp: user.total_xp, coins: user.coins, rank };
    const prior = previous.current;
    const peak = peakFor(next);
    const sameUser = prior?.id === next.id;
    const backwards = !!prior && (next.xp < prior.xp || (next.rank >= 0 && prior.rank >= 0 && next.rank < prior.rank));
    const recovering = !!prior && prior.xp < peak.xp;
    const fresh = sameUser && !backwards && !recovering && !document.hidden;
    if (!sameUser || backwards || recovering) { pending.current = null; setPromotion(null); setFloat(null); }
    const cue = pending.current;
    const confirmed = cue?.id === next.id && performance.now() - cue.time <= 20000;
    const xpDelta = prior ? next.xp - prior.xp : 0;
    const coinDelta = prior ? next.coins - prior.coins : 0;
    const earnedXp = fresh && confirmed && xpDelta > 0 && xpDelta <= cue.xp && next.xp > peak.xp;
    const earnedCoins = fresh && confirmed && coinDelta > 0 && coinDelta <= cue.coins;
    if (earnedXp && prior.rank >= 0 && next.rank > prior.rank && next.rank > peak.rank) {
      setPromotion({ id: next.id, rank: next.rank, name: cleanRankName(user.current_rank) });
    }
    const point = pointer.current;
    if (!cue?.ownPresentation && point && performance.now() - point.time <= 4000) {
      if (earnedXp) {
        if (!reduced) setFloat({ id: next.xp, delta: xpDelta,
          x: Math.max(64, Math.min(window.innerWidth - 64, point.x)),
          y: Math.max(60, Math.min(window.innerHeight - 40, point.y)) });
        playInsigniaSound('xp', `xp:${next.id}:${next.xp}`);
        pointer.current = null;
      } else if (earnedCoins) {
        playInsigniaSound('coin');
        pointer.current = null;
      }
    }
    if (cue && (xpDelta !== 0 || coinDelta !== 0 || !confirmed)) pending.current = null;
    peak.xp = Math.max(peak.xp, next.xp);
    peak.rank = Math.max(peak.rank, next.rank);
    try { sessionStorage.setItem(storageKey(next.id), JSON.stringify(peak)); } catch { /* Session storage is optional. */ }
    previous.current = next;
  }, [user, error, ranks, reduced]);
  useEffect(() => {
    if (!float) return;
    const timer = window.setTimeout(() => setFloat(null), 1100);
    return () => clearTimeout(timer);
  }, [float]);
  useEffect(() => {
    setShowPromotion(false);
    if (!promotion) return;
    // Do not compete with a server-prize dialog's focus trap.
    const show = () => {
      if (document.hidden || document.querySelector('[aria-modal="true"], dialog[open]')) return;
      setShowPromotion(true);
      playInsigniaSound('win', `rank:${promotion.id}:${promotion.rank}`);
      clearInterval(timer);
    };
    const timer = window.setInterval(show, 250);
    show();
    return () => clearInterval(timer);
  }, [promotion]);
  return <>
    {float && !reduced && <span key={float.id} className="insignia-xp-float" aria-hidden="true" style={{ left: float.x, top: float.y }}>+{float.delta.toLocaleString('ru-RU')} XP</span>}
    {promotion && showPromotion && <PrizeDialog title="Новый ранг" variant="rank" onClose={() => setPromotion(null)}>
      <PrizeConfetti />
      <div className="insignia-rank-reward">
        <div className="insignia-rank-emblem"><RankBadge index={promotion.rank} size={170} /></div>
        <h3>{promotion.name}</h3>
        <button type="button" className="btn btn-primary" onClick={() => setPromotion(null)}>Отлично</button>
      </div>
    </PrizeDialog>}
  </>;
}
