import { matchApi, hockeyApi, seasonApi } from '../api/hockey';
import { houseApi, lockerApi } from '../api/client';

/** Soft verify that the athlete actually touched the mission surface. */
export type MissionCheck = {
  id: string;
  label: string;
  check: () => Promise<boolean>;
};

const byTitle: Record<string, MissionCheck> = {
  'Стартовый пак': {
    id: 'starter',
    label: 'Стартовый набор / пак открыт',
    check: async () => {
      const st = await matchApi.state().catch(() => null);
      if (st?.starter_claimed) return true;
      const packs = await seasonApi.packs().catch(() => []);
      return packs.length > 0 && Boolean(st && st.owned_count > 0);
    },
  },
  'Состав': {
    id: 'squad',
    label: 'В составе есть игроки',
    check: async () => {
      const sq = await hockeyApi.squad().catch(() => null);
      const slots = sq ? Object.values(sq.slots || {}).filter(Boolean) : [];
      return slots.length >= 3;
    },
  },
  'Дом': {
    id: 'house',
    label: 'Дом открыт',
    check: async () => {
      const h = await houseApi.get().catch(() => null);
      return Boolean(h);
    },
  },
  'Раздевалка': {
    id: 'locker',
    label: 'Раздевалка открыта',
    check: async () => {
      const l = await lockerApi.get().catch(() => null);
      return Boolean(l);
    },
  },
  'Быт раздевалки': {
    id: 'locker_boost',
    label: 'Раздевалка проверена',
    check: async () => {
      const l = await lockerApi.get().catch(() => null);
      return Boolean(l);
    },
  },
  'Коллекция': {
    id: 'collection',
    label: 'Есть карточки',
    check: async () => {
      const st = await matchApi.state().catch(() => null);
      return Boolean(st && st.owned_count > 0);
    },
  },
  'Первый матч': {
    id: 'match',
    label: 'Зайди в сезон и сыграй',
    check: async () => false,
  },
  'Решающий матч': {
    id: 'final',
    label: 'Сыграй решающий матч',
    check: async () => false,
  },
};

export function missionCheckFor(title: string): MissionCheck | null {
  return byTitle[title] || null;
}
