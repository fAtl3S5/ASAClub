/** Tiny in-app bus so manager screens can prove story mission progress. */
export type StoryMissionEvent =
  | 'starter_claimed'
  | 'pack_opened'
  | 'catalog_visited'
  | 'squad_placed'
  | 'house_visited'
  | 'house_placed'
  | 'locker_visited'
  | 'locker_placed'
  | 'market_visited'
  | 'base_visited'
  | 'match_played'
  | 'achievement_claimed'
  | 'perk_equipped';

export const STORY_MISSION_PROGRESS_EVENT = 'asa-story-mission-progress';

const EVENT_LABELS: Record<StoryMissionEvent, string> = {
  starter_claimed: 'Стартовый набор получен',
  pack_opened: 'Пак открыт',
  catalog_visited: 'Каталог открыт',
  squad_placed: 'Игрок поставлен в состав',
  house_visited: 'Дом открыт',
  house_placed: 'Предмет поставлен в доме',
  locker_visited: 'Раздевалка открыта',
  locker_placed: 'Предмет поставлен в раздевалке',
  market_visited: 'Рынок открыт',
  base_visited: 'База открыта',
  match_played: 'Матч сыгран',
  achievement_claimed: 'Награда забрана',
  perk_equipped: 'Перк надет',
};

export function emitStoryProgress(event: StoryMissionEvent, detail?: Record<string, unknown>) {
  try {
    window.dispatchEvent(new CustomEvent(STORY_MISSION_PROGRESS_EVENT, { detail: { ...(detail || {}), event } }));
  } catch { /* ignore */ }
}

export function onStoryProgress(handler: (event: StoryMissionEvent, detail: Record<string, unknown>) => void) {
  const fn = (e: Event) => {
    const d = (e as CustomEvent).detail || {};
    if (typeof d.event === 'string' && EVENT_LABELS[d.event as StoryMissionEvent]) {
      handler(d.event as StoryMissionEvent, d);
    }
  };
  window.addEventListener(STORY_MISSION_PROGRESS_EVENT, fn);
  return () => window.removeEventListener(STORY_MISSION_PROGRESS_EVENT, fn);
}

export function storyProgressLabel(event: StoryMissionEvent): string {
  return EVENT_LABELS[event];
}

/** Map mission titles → events that satisfy them. */
export const MISSION_EVENTS: Record<string, StoryMissionEvent[]> = {
  'Стартовый пак': ['starter_claimed', 'pack_opened'],
  'Каталог': ['catalog_visited'],
  'Коллекция': ['pack_opened', 'squad_placed'],
  'Состав': ['squad_placed'],
  'Дом': ['house_visited', 'house_placed'],
  'Раздевалка': ['locker_visited', 'locker_placed'],
  'Быт раздевалки': ['locker_placed', 'locker_visited'],
  'Рынок': ['market_visited'],
  'База / арена': ['base_visited'],
  'Первый матч': ['match_played'],
  'Решающий матч': ['match_played'],
  'Достижения': ['achievement_claimed'],
  'Перки': ['perk_equipped'],
};
