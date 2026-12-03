import { request } from './client';

export type CollectionTheme = 'ice' | 'storm' | 'aurora';
export type PetGearSlot = 'skin' | 'accessory' | 'bowl' | 'stage';
export type CollectionKind = 'pack' | 'pet' | 'pet_skin' | 'pet_accessory' | 'pet_bowl' | 'pet_stage' | 'frame' | 'scene' | 'celebration' | 'title' | 'stickers';
export type AppearanceSlot = 'pack' | 'frame' | 'scene' | 'celebration' | 'title';
export interface SeasonInfo { open: boolean; label: string; from: string; to: string; ends_in_days: number | null }
export interface CollectionProduct {
  key: string; title: string; description: string; kind: CollectionKind;
  price_coins: number; price_crystals?: number; theme: CollectionTheme | null; owned: boolean; equipped: boolean;
  slot?: PetGearSlot; visual?: string; animated?: boolean; rarity?: 'legend'; unlock?: string; free?: boolean;
  stickers?: string[]; season_info?: SeasonInfo | null;
}
export interface CollectionState {
  coins: number;
  crystals?: number;
  wishlist?: string[];
  exchange?: { coins: number; crystals: number; per_day: number; left_today: number };
  boost?: { cost: number; multiplier: number; hours: number; until: string | null };
  products: CollectionProduct[];
  pets?: { key: string; name: string; level: number; bond_xp: number; can_feed?: boolean; level_xp?: number; next_level_xp?: number; skin_key: string | null; accessory_key: string | null; bowl_key: string | null; stage_key?: string | null }[];
  appearance: {
    pack_key: string | null; theme: CollectionTheme | null; pet_owned: boolean; pet_key: string | null;
    pet_name: string | null; pet_equipped: boolean; pet_last_fed_at: string | null;
    pet_next_feed_at: string | null; pet_can_feed: boolean; pet_bond_xp: number;
    pet_bond_level: number; pet_mood: 'рад' | 'спокоен' | 'ждёт внимания' | null;
    pet_level_xp: number; pet_next_level_xp: number; pet_skin_key: string | null;
    pet_accessory_key: string | null; pet_bowl_key: string | null; pet_stage_key?: string | null; frame_key?: string | null;
    scene_key?: string | null; celebration_key?: string | null; title_key?: string | null; title?: string | null; xp_boost_until?: string | null;
  };
}
export interface StickerInfo { key: string; title: string }
export interface PetLeaderboardEntry {
  rank: number; user_id: number; athlete_name: string; pet_key: string; pet_name: string;
  bond_xp: number; level: number;
}
export const shopCollection = {
  get: () => request<CollectionState>('/api/shop-collection'),
  buy: (product_key: string, request_id: string) => request<{ request_id: string; product_key: string; spent: number; spent_crystals?: number; coins: number; crystals?: number; owned: boolean; appearance: CollectionState['appearance'] }>('/api/shop-collection/buy', { method: 'POST', body: JSON.stringify({ product_key, request_id }) }),
  equip: (product_key: string | null, slot?: AppearanceSlot) => request<{ appearance: CollectionState['appearance'] }>('/api/shop-collection/equip', { method: 'POST', body: JSON.stringify(slot ? { product_key, slot } : { product_key }) }),
  exchange: (request_id: string) => request<{ repeated: boolean; coins: number; crystals: number; left_today: number }>('/api/shop-collection/exchange', { method: 'POST', body: JSON.stringify({ request_id }) }),
  boost: (request_id: string) => request<{ repeated: boolean; appearance: CollectionState['appearance']; crystals: number }>('/api/shop-collection/boost', { method: 'POST', body: JSON.stringify({ request_id }) }),
  wish: (product_key: string, wanted: boolean) => request<{ wishlist: string[] }>('/api/shop-collection/wishlist', { method: 'POST', body: JSON.stringify({ product_key, wanted }) }),
  stickers: () => request<{ stickers: StickerInfo[]; catalog: Record<string, string> }>('/api/shop-collection/stickers'),
  pet: (data: { product_key?: string; name?: string; equipped?: boolean }) => request<{ appearance: CollectionState['appearance'] }>('/api/shop-collection/pet', { method: 'POST', body: JSON.stringify(data) }),
  feedPet: (product_key?: string) => request<{ appearance: CollectionState['appearance'] }>('/api/shop-collection/pet/feed', { method: 'POST', body: JSON.stringify(product_key ? { product_key } : {}) }),
  equipPetGear: (slot: PetGearSlot, product_key: string | null, pet_key?: string) => request<{ appearance: CollectionState['appearance'] }>('/api/shop-collection/pet/gear', { method: 'POST', body: JSON.stringify({ slot, product_key, pet_key }) }),
  petLeaderboard: () => request<PetLeaderboardEntry[]>('/api/shop-collection/pet/leaderboard'),
  boostPet: (request_id: string, product_key?: string) => request<{ appearance: CollectionState['appearance']; repeated: boolean; crystals: number }>('/api/shop-collection/pet/boost', { method: 'POST', body: JSON.stringify(product_key ? { product_key, request_id } : { request_id }) }),
};
