export interface ConfirmedAward {
  /** Stable per confirmed operation, not a new ID on each render/retry. */
  id: string;
  playerId: number;
  source: 'routine' | 'question' | 'case';
  xpGained: number;
  coinsGained?: number;
  /** The caller already presents this reward (for example a case reel/dialog). */
  ownPresentation?: boolean;
}

const EVENT = 'asa:confirmed-award';
const seen = new Set<string>();

/** Presentation cue only. Call after server success, before refreshing the shell; never awards XP/coins. */
export function confirmInsigniaAward(award: ConfirmedAward): void {
  if (!award.id || !Number.isFinite(award.playerId) || !Number.isFinite(award.xpGained)
    || award.xpGained < 0 || !Number.isFinite(award.coinsGained ?? 0) || (award.coinsGained ?? 0) < 0
    || (award.xpGained === 0 && !award.coinsGained)) return;
  const key = `${award.playerId}:${award.source}:${award.id}`;
  if (seen.has(key)) return;
  seen.add(key);
  if (seen.size > 256) seen.delete(seen.values().next().value!);
  window.dispatchEvent(new CustomEvent<ConfirmedAward>(EVENT, { detail: { ...award } }));
}

export function subscribeConfirmedAwards(listener: (award: ConfirmedAward) => void) {
  const receive = (event: Event) => listener((event as CustomEvent<ConfirmedAward>).detail);
  window.addEventListener(EVENT, receive);
  return () => window.removeEventListener(EVENT, receive);
}
