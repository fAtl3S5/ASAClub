/** Tiny in-app bus so manager screens can prove story mission progress. */
export type StoryMissionEvent =
  | 'starter_claimed'
  | 'pack_opened'
  | 'squad_placed'
  | 'house_visited'
  | 'house_placed'
  | 'locker_placed';

const NAME = 'asa-story-mission-progress';

export function emitStoryProgress(event: StoryMissionEvent, detail?: Record<string, unknown>) {
  try {
    window.dispatchEvent(new CustomEvent(NAME, { detail: { event, ...(detail || {}) } }));
  } catch { /* ignore */ }
}

export function onStoryProgress(handler: (event: StoryMissionEvent, detail: Record<string, unknown>) => void) {
  const fn = (e: Event) => {
    const d = (e as CustomEvent).detail || {};
    if (typeof d.event === 'string' && EVENT_LABELS[d.event as StoryMissionEvent]) {
      handler(d.event as StoryMissionEvent, d);
    }
  };
  window.addEventListener(NAME, fn);
  return () => window.removeEventListener(NAME, fn);
}

/** Map mission titles → events that satisfy them. */
export const MISSION_EVENTS: Record<string, StoryMissionEvent[]> = {
  'Стартовый пак': ['starter_claimed', 'pack_opened'],
  'Состав': ['squad_placed'],
  'Дом': ['house_visited', 'house_placed'],
  'Раздевалка': ['locker_placed'],
  'Быт раздевалки': ['locker_placed'],
};

const EVENT_LABELS: Record<StoryMissionEvent, string> = {
  starter_claimed: 'Стартовый набор получен',
  pack_opened: 'Пак открыт',
  squad_placed: 'Игрок поставлен в состав',
  house_visited: 'Дом открыт',
  house_placed: 'Предмет поставлен в доме',
  locker_placed: 'Предмет поставлен в раздевалке',
};

export function storyProgressLabel(event: StoryMissionEvent): string {
  return EVENT_LABELS[event];
}
