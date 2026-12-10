import {
  achievementApi,
  arenaApi,
  hockeyApi,
  ladderApi,
  matchApi,
  perkApi,
  seasonApi,
} from '../api/hockey';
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
  'Каталог': {
    id: 'catalog',
    label: 'Открой каталог и посмотри игроков',
    check: async () => {
      // Soft: catalog tab opened this session (mission bar listens for catalog_visited).
      try { return sessionStorage.getItem('asa-story-catalog') === '1'; } catch { return false; }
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
  'Рынок': {
    id: 'market',
    label: 'Рынок трансферов открыт',
    check: async () => {
      const market = await seasonApi.market({ limit: 1 }).catch(() => null);
      return market !== null;
    },
  },
  'База / арена': {
    id: 'base',
    label: 'База клуба открыта',
    check: async () => {
      const arena = await arenaApi.get().catch(() => null);
      return arena !== null;
    },
  },
  'Первый матч': {
    id: 'match',
    label: 'Первый матч сыгран',
    check: async () => {
      const ladder = await ladderApi.get().catch(() => null);
      return Boolean(ladder && ladder.games > 0);
    },
  },
  'Достижения': {
    id: 'achievements',
    label: 'Достижения открыты',
    check: async () => {
      const achievements = await achievementApi.list().catch(() => null);
      return Boolean(achievements?.items.length);
    },
  },
  'Перки': {
    id: 'perks',
    label: 'Получен или надет перк',
    check: async () => {
      const perks = await perkApi.list().catch(() => null);
      return Boolean(perks?.items.length);
    },
  },
  'Решающий матч': {
    id: 'final',
    label: 'Решающий матч сыгран',
    check: async () => {
      const ladder = await ladderApi.get().catch(() => null);
      return Boolean(ladder && ladder.games > 1);
    },
  },
};

export function missionCheckFor(title: string): MissionCheck | null {
  return byTitle[title] || null;
}
