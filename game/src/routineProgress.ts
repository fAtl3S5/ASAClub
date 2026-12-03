import type { RoutineToday, RoutineUpdate } from './api/client';

export function applyRoutineUpdate(previous: RoutineToday, result: RoutineUpdate): RoutineToday {
  // Hidden/custom checklist rows cannot authorize a reward. Trust the server score.
  const pct = result.pct ?? previous.pct ?? 0;
  return {
    ...previous,
    ...result,
    pct,
    chest_available: !previous.chest_claimed && (result.chest_available ?? previous.chest_available)
      && pct >= (previous.unlock_pct ?? 50),
  };
}
