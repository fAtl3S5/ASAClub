import { ApiError, getInitData, request } from './client';
import type { CoreKind } from '../components/campusCore';
import type { ArenaFinish } from '../components/ClubCampus';

export type HockeyAttrs = Record<string, number | null>;
export type HockeyPlayer = {
  id: string; latin_name: string; full_name_ru: string | null; birth_date: string; nationality: string | null;
  number: number | null; position: 'C' | 'LW' | 'RW' | 'D' | 'G'; shoots: string | null; height_cm: number | null;
  weight_kg: number | null; club_id: string; league: string; photo_status: string; photo_path: string | null;
  status: string; ovr: number | null; attrs: HockeyAttrs;
  perks?: CardPerk[];   // perks on this card (the viewer's, or the club's / seller's when it is theirs)
  owned: boolean; price: number | null; // price in ₳, null when the player has no OVR
  price_crystals?: number | null; // alternative direct-store price, available only for base OVR 95–99
};
// A place on the ice: F1–F12 (forwards, four lines), D1–D6 (defence, three pairs), G1–G2 (goalies), RES (reserve).
// A perk standing on a card: its slot 1-3 (standard) or 4 (elite), level I-III.
export type CardPerk = { id?: number; perk_id: string; level: number; slot: number };
export type PerkInfo = {
  id: string; name: string; kind: 'standard' | 'elite'; who: 'skater' | 'goalie'; attrs: string[]; about: string;
  price: number; bonus: number[]; upgrade: number[];   // bonus per rating at levels I-III; coins for II and III
};
export type PerkItem = { id: number; perk_id: string; level: number; player_id: string | null; slot: number | null; upgrade_cost: number | null };
// A pack with perks only: level I perks into stock, standard or elite by the odds.
export type PerkPackInfo = { id: string; name: string; price: number; perks: number; odds: { standard: number; elite: number } };
export type PerkPackDrop = { item: PerkItem; kind: 'standard' | 'elite'; new: boolean; have: number };
export type PerkPackOpen = { pack: string; price: number; perks: PerkPackDrop[]; coins: number };
export type PerkState = {
  catalog: PerkInfo[]; items: PerkItem[]; coins: number; packs?: PerkPackInfo[];
  rules: { min_ovr: number; elite_slot: number; elite_slot_level: number; max_level: number };
};
export type SquadSlot = string;
export type SquadGroup = 'G' | 'D' | 'F' | 'RES';
export const groupOf = (place: string): SquadGroup | null =>
  place === 'RES' ? 'RES' : /^F([1-9]|1[0-2])$/.test(place) ? 'F' : /^D[1-6]$/.test(place) ? 'D' : /^G[12]$/.test(place) ? 'G' : null;
export type HockeySquad = { slots: { slot: SquadSlot; player: HockeyPlayer }[]; valid: boolean; errors: string[] };
export type PlayerList = { total: number; items: HockeyPlayer[] };
export type PlayerPurchaseCurrency = 'coins' | 'crystals';
// Catalogue query: filters like a marketplace. Price grows with OVR, the server turns a price range into an OVR range.
export type CardTier = 'bronze' | 'silver' | 'gold' | 'elite';
export type PlayerSort = 'ovr' | 'price' | 'speed' | 'skating' | 'shot_power' | 'shot_accuracy' | 'passing' | 'defense' | 'age' | 'name';
export type PlayerQuery = {
  position?: string; q?: string; owned?: boolean; notOwned?: boolean; league?: string; tier?: CardTier;
  minOvr?: number; maxOvr?: number; minPrice?: number; maxPrice?: number;
  sort?: PlayerSort; order?: 'asc' | 'desc'; limit?: number; offset?: number;
};

export const hockeyApi = {
  players: (params: PlayerQuery = {}) => {
    const qs = new URLSearchParams();
    if (params.position) qs.set('position', params.position);
    if (params.owned) qs.set('owned', 'true');
    if (params.notOwned) qs.set('not_owned', 'true');
    if (params.q) qs.set('q', params.q);
    if (params.league) qs.set('league', params.league);
    if (params.tier) qs.set('tier', params.tier);
    for (const [key, value] of [['min_ovr', params.minOvr], ['max_ovr', params.maxOvr], ['min_price', params.minPrice], ['max_price', params.maxPrice]] as const) {
      if (value != null) qs.set(key, String(value));
    }
    if (params.sort) qs.set('sort', params.sort);
    if (params.order) qs.set('order', params.order);
    qs.set('limit', String(params.limit ?? 50));
    qs.set('offset', String(params.offset ?? 0));
    return request<PlayerList>(`/api/hockey/players?${qs.toString()}`);
  },
  clubs: () => request<{ id: string; league: string; abbrev: string; name: string; logo_status: string }[]>('/api/hockey/clubs'),
  squad: () => request<HockeySquad>('/api/hockey/squad'),
  // one step: the player stands on the place; whoever stood there leaves, or swaps when the new player came from another place
  putOnPlace: (player_id: string, place: SquadSlot) =>
    request<{ ok: boolean; place: string; swapped_to: string | null; removed: string | null }>('/api/hockey/squad/place', {
      method: 'PUT', body: JSON.stringify({ player_id, place }) }),
  // slot is a place, or a group (F, D, G, RES) to take the first free place of that group
  addToSquad: (player_id: string, slot: SquadSlot | SquadGroup) =>
    request<{ ok: boolean; slot: SquadSlot }>('/api/hockey/squad', { method: 'POST', body: JSON.stringify({ player_id, slot }) }),
  removeFromSquad: (player_id: string) =>
    request<{ ok: boolean }>(`/api/hockey/squad/${encodeURIComponent(player_id)}`, { method: 'DELETE' }),
  player: (player_id: string) => request<HockeyPlayer>(`/api/hockey/players/${encodeURIComponent(player_id)}`),
  buy: (player_id: string, currency: PlayerPurchaseCurrency = 'coins') =>
    request<{ ok: boolean; price: number; coins: number; currency: PlayerPurchaseCurrency; crystals_paid: number; crystals?: number }>(`/api/hockey/buy/${encodeURIComponent(player_id)}`, { method: 'POST', body: JSON.stringify({ currency }) }),
  starter: () => request<{ ok: boolean; added: number }>('/api/hockey/starter', { method: 'POST' }),
};

export type ImportReport = {
  mode: 'dry-run' | 'apply'; rows_read: number; valid: number; invalid: number; clubs: number;
  duplicates: string[]; by_position: Record<string, number>;
  applied?: { clubs_created: number; players_created: number; players_updated: number };
};
export const adminApi = {
  status: () => request<{ is_admin: boolean }>('/api/hockey/admin/status'),
  importPlayers: (dryRun: boolean) =>
    request<ImportReport>(`/api/hockey/admin/import?dry_run=${dryRun ? 'true' : 'false'}`, { method: 'POST' }),
  /** Admin-only: wipe this account's hockey club so founding story can start again. */
  resetClub: () =>
    request<{ ok: boolean; created: boolean }>('/api/hockey/admin/reset-club', { method: 'POST' }),
};

/** Drop the display cache so the next club GET cannot resurrect a deleted club. */
export function clearClubCache() {
  try {
    const key = clubCacheKey();
    if (key) localStorage.removeItem(key);
  } catch { /* storage unavailable */ }
}

export type HockeyState = { coins: number; owned_count: number; starter_claimed: boolean; energy: number; energy_max: number };
export const matchApi = {
  state: () => request<HockeyState>('/api/hockey/state'),
};

// ---- season, packs, player market (phase 1) ----
// /league answers with one of four statuses. Only in_season has a table.
export type LeagueSeasonInfo = { no: number; status: string; started_on: string; today: string; processed_through: string };
// a player club's crest, or a real club: the NHL logo, or the KHL club's colours and code
export type ClubCrest = { emblem: string; crest: string; color1_hex: string; color2_hex: string; logo?: string; initials?: string; league?: string };
export type LeagueTableRow = { place: number; idx: number; name: string; is_me: boolean; real?: boolean; played: number; wins: number;
  otl: number; losses: number; gf: number; ga: number; diff: number; points: number; crest?: ClubCrest; form?: ('w' | 'l')[] };
export type LeagueGame = { round: string; play_on: string; home: boolean; opponent: string; played: boolean;
  score?: [number, number]; won?: boolean; ot?: boolean; opp_crest?: ClubCrest; opp_place?: number | null;
  opp_strength?: { attack: number; defense: number; goalie: number } };
export type PlayoffSide = { name: string; wins: number; me: boolean; crest?: ClubCrest };
export type PlayoffSeries = { a: PlayoffSide; b: PlayoffSide; done: boolean; winner: string | null };
export type PlayoffRound = { round: number; name: string; series: PlayoffSeries[] };
export type LeagueDivision = { tier: number; name: string; size: number; status: 'regular' | 'playoffs' | 'finished';
  regular_total: number; regular_played: number; table: LeagueTableRow[]; playoff: PlayoffRound[]; champion: string | null;
  playoff_spots?: number };
export type LeagueMy = { place: number; games: LeagueGame[]; next_game: LeagueGame | null; crest?: ClubCrest; name?: string };
export type LeagueStrength = { attack: number; defense: number; goalie: number };
export type LeagueState =
  | { status: 'no_club'; earned: number; coins: number }
  | { status: 'waiting'; clubs: number; need: number; earned: number; coins: number }
  | { status: 'not_in_season'; season: LeagueSeasonInfo; message: string; earned: number; coins: number }
  | { status: 'in_season'; season: LeagueSeasonInfo; division: LeagueDivision; my: LeagueMy; strength: LeagueStrength;
      earned: number; coins: number };
export type PackInfo = { id: string; name: string; price: number; cards: number; odds: Record<string, number>;
  first_card_odds: Record<string, number> | null };
export type PackCard = { player: HockeyPlayer; new: boolean; refund: number };
export type PackOpen = { pack: string; price: number; cards: PackCard[]; refund: number; coins: number };
export type Listing = { id: number; price: number; fee: number; net: number; seller_is_me: boolean;
  player: HockeyPlayer; created_at: string; kind?: 'fixed' | 'auction';
  ends_at?: string | null; bid?: number | null; bids?: number; leader_is_me?: boolean; min_bid?: number;
  // seller: the seller's club name; have: the viewer already owns this player; buyout: an auction's «take it now» price;
  // my_bid / outbid: the viewer's own highest bid and whether somebody has beaten it; can_bid: false once only the buyout is left
  seller?: string; status?: string; have?: boolean; buyout?: number | null; can_bid?: boolean; my_bid?: number | null; outbid?: boolean };
// A finished deal of the viewer: what happened to the lot and the price it closed at.
export type ListingResult = 'sold' | 'unsold' | 'bought' | 'won' | 'lost';
export type FinishedListing = Listing & { result: ListingResult; final: number; ended_at: string | null };

export const perkApi = {
  list: () => request<PerkState>('/api/hockey/perks'),
  buy: (perk_id: string) => request<{ item: PerkItem; coins: number }>('/api/hockey/perks/buy', { method: 'POST', body: JSON.stringify({ perk_id }) }),
  equip: (item_id: number, player_id: string, slot: number) =>
    request<{ ok: boolean; item: PerkItem; replaced: number | null }>(`/api/hockey/perks/${item_id}/equip`, {
      method: 'POST', body: JSON.stringify({ player_id, slot }) }),
  unequip: (item_id: number) => request<{ ok: boolean; item: PerkItem }>(`/api/hockey/perks/${item_id}/unequip`, { method: 'POST' }),
  upgrade: (item_id: number) => request<{ item: PerkItem; cost: number; coins: number }>(`/api/hockey/perks/${item_id}/upgrade`, { method: 'POST' }),
  packs: () => request<PerkPackInfo[]>('/api/hockey/perks/packs'),
  openPack: (id: string) => request<PerkPackOpen>(`/api/hockey/perks/packs/${encodeURIComponent(id)}/open`, { method: 'POST' }),
};

export const seasonApi = {
  league: () => request<LeagueState>('/api/hockey/league'),
  packs: () => request<PackInfo[]>('/api/hockey/packs'),
  openPack: (id: string) => request<PackOpen>(`/api/hockey/packs/${encodeURIComponent(id)}/open`, { method: 'POST' }),
  market: (params: { mine?: boolean; bids?: boolean; kind?: 'fixed' | 'auction'; offset?: number; limit?: number; position?: 'F' | 'D' | 'G' | '';
    sort?: 'price' | 'ovr' | 'new' | 'ending' } = {}) => {
    const qs = new URLSearchParams();
    if (params.mine) qs.set('mine', 'true');
    if (params.bids) qs.set('bids', 'true');
    if (params.kind) qs.set('kind', params.kind);
    if (params.position) qs.set('position', params.position);
    if (params.sort && params.sort !== 'price') qs.set('sort', params.sort);
    qs.set('limit', String(params.limit ?? 30));
    qs.set('offset', String(params.offset ?? 0));
    return request<{ total: number; items: Listing[] }>(`/api/hockey/market?${qs.toString()}`);
  },
  marketHistory: () => request<{ items: FinishedListing[] }>('/api/hockey/market/history'),
  list: (player_id: string, price: number, kind: 'fixed' | 'auction' = 'fixed', hours = 12, buyout?: number) =>
    request<{ ok: boolean; id: number }>('/api/hockey/market', { method: 'POST', body: JSON.stringify({ player_id, price, kind, hours, ...(buyout ? { buyout } : {}) }) }),
  bid: (id: number, amount: number) =>
    request<{ ok: boolean; lot: Listing; coins: number }>(`/api/hockey/market/${id}/bid`, { method: 'POST', body: JSON.stringify({ amount }) }),
  buyListing: (id: number) =>
    request<{ ok: boolean; price: number; coins: number }>(`/api/hockey/market/${id}/buy`, { method: 'POST' }),
  cancelListing: (id: number) => request<{ ok: boolean }>(`/api/hockey/market/${id}/cancel`, { method: 'POST' }),
};

// ---- own club and card upgrades (phase 2) ----
export type ClubInfo = { name: string; city: string; emblem: string; crest?: string; color1: string; color2: string;
  color1_hex: string; color2_hex: string };
export type ClubSettings = ClubInfo & { created: boolean; emblems: string[]; crests?: string[]; colors: Record<string, string> };
export type ClubDirectoryRow = {
  user_id: number; name: string; city: string; emblem: string; crest?: string; color1_hex: string; color2_hex: string;
  titles: number; seasons: number; is_me: boolean;
};
export type PublicClub = {
  name: string; city: string; emblem: string; crest?: string; color1_hex: string; color2_hex: string;
  arena: { name: string; level: number; capacity: number };
  buildings: { sponsor: number; training: number; bar?: number };
  cosmetics: { house: string | null; car: string | null };
  cosmetic_ids?: Record<string, string | null>;
  base_objects?: BaseObject[];
  base_cleared?: [number, number][];   // blocks of old houses the club demolished: not drawn
  prestige?: Prestige;
  strength: number; seasons: number; titles: number; is_me: boolean;
  squad: { slot: SquadSlot; player: HockeyPlayer }[];
  collection: PlayerList;   // the club's best cards; «owned» means the viewer has the player too
};

// This is only a display fallback. Access to the manager always uses a fresh server response.
// Telegram's user id namespaces the cache; the server still verifies initData for every request.
const clubCacheKey = (): string | null => {
  try {
    const rawUser = new URLSearchParams(getInitData()).get('user');
    const id = rawUser ? JSON.parse(rawUser)?.id : null;
    return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? `asa.hm.club:${id}` : null;
  } catch { return null; }
};
const readClubCache = (key: string | null): ClubSettings | null => {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    const c = raw ? JSON.parse(raw) as ClubSettings : null;
    return c?.created === true && typeof c.name === 'string' && Array.isArray(c.emblems)
      && c.colors && typeof c.colors === 'object' && !Array.isArray(c.colors) ? c : null;
  } catch { return null; }
};
export const clubApi = {
  get: async ({ allowCached = true }: { allowCached?: boolean } = {}): Promise<ClubSettings> => {
    // a request that fails on the way in (a cold server, Telegram still handing over the session) is asked again
    // before anything is shown: a failure must never read as «no club yet»
    let last: unknown = null;
    for (const wait of [0, 600, 1500]) {
      if (wait) await new Promise(r => setTimeout(r, wait));
      try {
        const key = clubCacheKey();
        const c = await request<ClubSettings>('/api/hockey/club');
        // An account switch while the request was in flight must not show the previous account's club.
        if (key !== clubCacheKey()) throw new Error('Сессия изменилась. Обновите данные команды.');
        try {
          if (key) {
            if (c.created) localStorage.setItem(key, JSON.stringify(c));
            else localStorage.removeItem(key);
          }
        } catch { /* storage unavailable */ }
        return c;
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) throw e;
        last = e;
      }
    }
    const cached = allowCached ? readClubCache(clubCacheKey()) : null;
    if (cached) return cached;
    throw last;
  },
  save: async (club: Omit<ClubInfo, 'color1_hex' | 'color2_hex'>) => {
    const key = clubCacheKey();
    const saved = await request<ClubInfo>('/api/hockey/club', { method: 'PUT', body: JSON.stringify(club) });
    try {
      const prev = key === clubCacheKey() ? readClubCache(key) : null;
      // PUT returns the club fields, not the editor's catalogs. Cache only complete settings.
      if (key && prev) localStorage.setItem(key, JSON.stringify({ ...prev, ...saved, created: true }));
    } catch { /* storage unavailable */ }
    return saved;
  },
  levels: () => request<{ max_level: number; items: { player_id: string; level: number }[] }>('/api/hockey/levels'),
  directory: (offset = 0, limit = 50) =>
    request<{ total: number; offset: number; items: ClubDirectoryRow[] }>(`/api/hockey/club-directory?offset=${offset}&limit=${limit}`),
  publicClub: (userId: number) => request<PublicClub>(`/api/hockey/clubs/${userId}/public`),
  upgrade: (player_id: string) =>
    request<{ ok: boolean; player_id: string; level: number; cost: number; coins: number }>(
      `/api/hockey/upgrade/${encodeURIComponent(player_id)}`, { method: 'POST' }),
};
// Same formula as hockey_club_domain.upgrade_cost: coins to go from `level` to `level + 1`.
export const upgradeCost = (level: number) => 20 * (level + 1);

// ---- arena, club buildings, cosmetics (phase 3) ----
export type ArenaView = {
  name: string; level: number; max_level: number; capacity: number; next_cost: number | null; ticket_income: number;
  buildings: { kind: 'sponsor' | 'training' | 'bar'; title: string; level: number; max_level: number; next_cost: number | null; effect: string; stored?: boolean }[];
  cosmetics: Record<string, CosmeticItem[]>;          // by slot: house, car, the decor outside, the furniture inside
  slots: { slot: string; title: string; zone: 'house' | 'car' | 'arena' | 'outside' | 'interior' }[];
  equipped: Record<string, { id: string | null; name: string | null }>;
  economy?: ArenaEconomy;
  season?: SeasonNow;
  prestige?: Prestige;
  bonuses?: { items: GroundsBonus[]; total: { attack: number; defense: number; goalie: number }; perks?: GroundsPerk[] };
};
// what the grounds add to the team on the ice
export type GroundsBonus = { id: string; title: string; line: string; attack: number; defense: number; goalie: number };
// what the club town adds beyond strength: energy per hour, coins per home game, coins per any game, fans' interest
export type GroundsPerk = { id: 'regen' | 'income' | 'media' | 'fans'; title: string; line: string; value: number; unit: string };
export type GroundsEffects = { regen: number; income: number; media: number; fans: number };
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'limited';
export type ItemSeason = { id: string; title: string; active: boolean; back: string };
// the seasonal collection on sale now
export type SeasonNow = {
  id: string; title: string; ends: string; days_left: number;
  items: { id: string; slot: string; zone: 'house' | 'car' | 'arena' | 'outside' | 'interior'; name: string; price: number; owned: boolean }[];
};
// everything a club has built and bought, as points and a rank
export type Prestige = { points: number; tier: number; title: string; tiers: number; from: number; next_at: number | null; next_title: string | null };
export type GameTakings = { capacity?: number; attendance: number; gate: number; bar: number; merch: number; grounds?: number };
export type ArenaEconomy = {
  price: 'cheap' | 'normal' | 'premium';
  prices: { id: 'cheap' | 'normal' | 'premium'; title: string; attendance: number; income: number }[];
  appeal: { arena: number; bar: number; decor: number; objects: number; fans?: number; total: number };
  merch_points: number; forecast: GameTakings; last: GameTakings | null; grounds?: GroundsEffects;
  fans_total: number; home_games: number; sellouts: number;
  // the town's residents: how many live in the homes, how many want to come (one in `share`), how many found a seat in
  // the forecast game, and what holds the number back: the arena's seats, the town's cap, or too few homes
  residents?: { total: number; cap: number; share: number; want: number; come: number; limit: 'seats' | 'cap' | 'homes'; free_seats: number };
};
export type CosmeticItem = { id: string; name: string; price: number; owned: boolean; equipped: boolean; rarity?: Rarity; season?: ItemSeason | null };
// ---- «База»: objects placed on the grid of the grounds ----
export type BaseObject = { id: number; item_id: string; cx: number | null; cz: number | null; rot: number; level?: number; upgrade_price?: number | null; max_level?: number;
  crystals?: number;                   // round 7: a rare building bought for crystals (nothing comes back when it is demolished)
  spent?: number; refund?: number };   // what went into it (price and upgrades) and what demolishing it gives back (half, to 10)
export type BaseItem = { id: string; name: string; category: string; price: number; w: number; d: number; rarity?: Rarity;
  boost?: [number, number, number]; practice?: number; comfort?: number;
  regen?: number; income?: number; media?: number; fans?: number;
  /** round 7: a rare building: bought for crystals, one per club; `effect_text` / `next_effect_text`: what it gives, in words */
  crystals?: number; unique?: boolean; effect_text?: string; next_effect_text?: string;
  residents?: number };   // per level 1; a level-N object gives N times (residents: people living in a home)
export type BaseState = {
  grid: number; taken: string[]; catalog: BaseItem[]; categories: { id: string; title: string }[];
  objects: BaseObject[]; max_objects: number; coins: number; crystals?: number;
  land?: BaseLand;
  core?: Record<CoreKind, BaseCore>;   // the five club buildings: where they stand now (a building never moved: its default cell)
  arena_finish?: ArenaFinish;          // the look of the arena's inside («Отделка арены»)
  cleared?: [number, number][];        // blocks of the old town's ordinary houses the club demolished
  residents?: { total: number; cap: number; share: number; homes: Record<string, number> };   // who lives in the club's homes
};
// a club building of «База» (the arena is the town hall and never moves): its corner cell, turn, footprint at rot 0,
// whether it is in storage (its effect is off then), its name and level (house and garage: null)
export type BaseCore = { cx: number; cz: number; rot: number; w: number; d: number; stored: boolean; name: string; level: number | null };
type CoreResult = { ok: boolean; core: Record<CoreKind, BaseCore>; taken: string[] };
export type BaseLand = { plot: number; plots: number; owned: [number, number][]; buyable: [number, number][]; price: number; bought: number; total: number };
type BaseResult = { ok: boolean; object: BaseObject; xp?: number };
export const baseApi = {
  get: () => request<BaseState>('/api/hockey/base'),
  place: (item_id: string, cx: number, cz: number, rot: number) =>
    request<BaseResult & { price: number; coins: number; crystals_paid?: number; crystals?: number }>('/api/hockey/base/place', { method: 'POST', body: JSON.stringify({ item_id, cx, cz, rot }) }),
  move: (id: number, cx: number, cz: number, rot: number) =>
    request<BaseResult>(`/api/hockey/base/${id}/move`, { method: 'POST', body: JSON.stringify({ cx, cz, rot }) }),
  store: (id: number) => request<BaseResult>(`/api/hockey/base/${id}/store`, { method: 'POST' }),
  upgrade: (id: number) => request<BaseResult & { price: number; coins: number }>(`/api/hockey/base/${id}/upgrade`, { method: 'POST' }),
  /** Demolishes a placed or stored object for good: half of what was spent on it comes back. */
  demolish: (id: number) =>
    request<{ ok: boolean; refund: number; spent: number; coins: number }>(`/api/hockey/base/${id}/demolish`, { method: 'POST' }),
  /** Moves or turns a club building, or puts a stored one back on the map. Free. */
  moveCore: (kind: CoreKind, cx: number, cz: number, rot: number) =>
    request<CoreResult>(`/api/hockey/base/core/${kind}/move`, { method: 'POST', body: JSON.stringify({ cx, cz, rot }) }),
  /** Takes a club building off the map; its level stays, its effect is off until it is back. */
  storeCore: (kind: CoreKind) => request<CoreResult>(`/api/hockey/base/core/${kind}/store`, { method: 'POST' }),
  /** The finish of the arena's inside: seats, ice, banners, the LED ribbon. Free. */
  arenaFinish: (f: ArenaFinish) =>
    request<{ ok: boolean; arena_finish: ArenaFinish }>('/api/hockey/base/arena/finish', { method: 'POST', body: JSON.stringify(f) }),
  /** Demolishes a block of the old town's ordinary houses on the club's land, for good and for free. */
  clearOld: (bx: number, bz: number) =>
    request<{ ok: boolean; cleared: [number, number][] }>('/api/hockey/base/old/clear', { method: 'POST', body: JSON.stringify({ bx, bz }) }),
  buyLand: (px: number, pz: number) =>
    request<{ ok: boolean; price: number; coins: number; land: BaseLand }>('/api/hockey/base/land', { method: 'POST', body: JSON.stringify({ px, pz }) }),
};

// ---- achievements ----
export type Achievement = { id: string; group: string; title: string; about: string; target: number; current: number; reward: number; unlocked: boolean; claimed: boolean };
export type AchievementList = { groups: { id: string; title: string }[]; items: Achievement[]; unlocked: number; total: number; to_claim: number };
export const achievementApi = {
  list: () => request<AchievementList>('/api/hockey/achievements'),
  claim: (id: string) => request<{ ok: boolean; reward: number; coins: number }>(`/api/hockey/achievements/${id}/claim`, { method: 'POST' }),
};

export const arenaApi = {
  get: () => request<ArenaView>('/api/hockey/arena'),
  ticket: (price: string) => request<{ ok: boolean; price: string }>('/api/hockey/arena/ticket', { method: 'PUT', body: JSON.stringify({ price }) }),
  rename: (name: string) => request<{ ok: boolean; name: string }>('/api/hockey/arena/name', { method: 'PUT', body: JSON.stringify({ name }) }),
  upgrade: () => request<{ ok: boolean; level: number; cost: number; coins: number }>('/api/hockey/arena/upgrade', { method: 'POST' }),
  upgradeBuilding: (kind: string) =>
    request<{ ok: boolean; level: number; cost: number; coins: number }>(`/api/hockey/buildings/${kind}/upgrade`, { method: 'POST' }),
  buyCosmetic: (id: string) => request<{ ok: boolean; price: number; coins: number }>(`/api/hockey/cosmetics/${id}/buy`, { method: 'POST' }),
  equipCosmetic: (id: string) => request<{ ok: boolean }>(`/api/hockey/cosmetics/${id}/equip`, { method: 'POST' }),
};

// ---- the league ladder: junior → МХЛ → ВХЛ → АХЛ → КХЛ → НХЛ against bot teams, one rating, reset monthly ----
export type LadderMatch = {
  opp_id: string; opponent: string; opp_crest: ClubCrest; home: boolean; score: [number, number]; ot: boolean; won: boolean;
  result: 'win' | 'ot_win' | 'ot_loss' | 'loss'; points: number; league: number; promoted: boolean; cup: boolean;
  earned: number; bonus: number; form: ('w' | 'l')[]; rating_gain: number; xp?: number; so?: boolean;
  goals?: { minute: number; side: 'me' | 'opp'; scorer: string; assist?: string | null }[];
};
export type LadderState = {
  season: string; season_title: string; history: { season: string; title: string; league: string; rating: number; wins: number; reward: number }[];
  days_left: number; leagues: { id: number; title: string; short: string; need: number }[];
  league: number; progress: number; need: number; rating: number; place: number; best_league: number;
  games: number; wins: number; cups: number; cup_this_season: boolean;
  points: Record<'win' | 'ot_win' | 'ot_loss' | 'loss', number>; loss_penalty: boolean;
  next: { name: string; crest: ClubCrest; home: boolean; style?: Tactic; strength: { attack: number; defense: number; goalie: number } } | null;
  me: { name: string; crest: ClubCrest; strength: { attack: number; defense: number; goalie: number } };
  energy: number; energy_cost: number; energy_max: number; last: LadderMatch | null; reward_note: string | null;
  rewards: { promotion: number[]; season: number[]; champion: number };
  top: { name: string; crest: ClubCrest; rating: number; league: number; is_me: boolean }[];
  has_club: boolean;
};
export type BroadcastEvent = {
  i: number; minute: number; kind: 'start' | 'shot' | 'save' | 'hit' | 'penalty' | 'goal' | 'period' | 'ot' | 'final' | 'shootout';
  side: 'me' | 'opp' | null; text: string; x: number; y: number; score?: [number, number]; ai?: boolean; scorer?: string; assist?: string | null;
  shooter?: string; player?: string; line?: number; scored?: boolean; tally?: [number, number]; period?: number;
};
export type BroadcastStats = { shots: number; saves: number; hits: number; penalties: number; pp_goals: number; goals_by_line: number[]; scorers: Record<string, number> };
export type Broadcast = {
  voice: string; voices: { id: string; title: string }[]; me: { name: string }; opp: { name: string; crest: ClubCrest };
  home: boolean; score: [number, number]; ot: boolean; so?: boolean; won: boolean; events: BroadcastEvent[]; ai: boolean; stats?: { me: BroadcastStats; opp: BroadcastStats } | null;
};
export const broadcastApi = {
  last: (voice: string) => request<Broadcast>(`/api/hockey/broadcast/last?voice=${encodeURIComponent(voice)}`),
};
// The match in periods (round 6): the server plays one period per request and keeps the match between them.
export type Tactic = 'balanced' | 'attack' | 'defense' | 'press' | 'counter';
export type GoalieChoice = 'start' | 'backup';
export type MatchDecision = { tactic?: Tactic; goalie?: GoalieChoice; timeout?: boolean };
export type SimEvent = {
  minute: number; period: number;
  // round 7 added: block (a skater blocks a shot), kill (a penalty is over, nobody scored), pulled (the goalie leaves for a sixth skater)
  kind: 'goal' | 'save' | 'shot' | 'hit' | 'penalty' | 'period' | 'ot' | 'shootout' | 'final' | 'block' | 'kill' | 'pulled';
  side: 'me' | 'opp' | null; scorer?: string; assist?: string | null; shooter?: string; goalie?: string | null; player?: string;
  score?: [number, number]; pp?: boolean; sh?: boolean; breakaway?: boolean; scored?: boolean; tally?: [number, number]; line?: number;
  en?: boolean; six?: boolean; hot?: boolean; even?: boolean; minutes?: number;   // empty-net goal or shot, six skaters, a goalie on a streak
};
export type PeriodNumbers = { goals: number; shots: number; saves: number; hits: number; penalties: number };
export type PeriodStats = { period: number; score: [number, number]; me: PeriodNumbers; opp: PeriodNumbers };
export type MatchGoalie = { name: string; rating: number; conceded: number; penalty: number };
export type MatchPeriod = {
  match_id: number; period: number; next_period: number | null; done: boolean; events: SimEvent[]; score: [number, number];
  ot: boolean; so: boolean; period_stats: PeriodStats | null; periods: PeriodStats[]; totals: { me: PeriodNumbers; opp: PeriodNumbers };
  tactic: Tactic; goalie: GoalieChoice; timeout_used: boolean; timeout_active: boolean; tired: number;
  goalies: Record<GoalieChoice, MatchGoalie>; home: boolean;
  opponent: { name: string; crest: ClubCrest; style: Tactic; strength: { attack: number; defense: number; goalie: number } };
  applied: string[]; resumed?: boolean; repeat?: boolean; energy?: number;
};
export type LadderPlayed = LadderState & { match: LadderMatch; coins: number };
export const ladderApi = {
  get: () => request<LadderState>('/api/hockey/ladder'),
  // without a tactic it is the old one-shot match (the bot's widget plays it so); with one, the quick match of the match screen
  play: (tactic?: Tactic) => request<LadderPlayed>('/api/hockey/ladder/play', { method: 'POST', ...(tactic ? { body: JSON.stringify({ tactic }) } : {}) }),
  matchStart: (tactic: Tactic) => request<MatchPeriod>('/api/hockey/ladder/match/start', { method: 'POST', body: JSON.stringify({ tactic }) }),
  // `period` is the period this press expects to be played: a repeated press gets the same period back, not the next one
  matchNext: (id: number, period: number, decision: MatchDecision) =>
    request<MatchPeriod & Partial<LadderPlayed>>(`/api/hockey/ladder/match/${id}/next`, { method: 'POST', body: JSON.stringify({ period, decision }) }),
  refill: () => request<{ energy: number; balance: number }>('/api/hockey/ladder/refill', { method: 'POST' }),
};
export type CrystalState = { balance: number; history: { delta: number; reason: string; at: string }[]; refill_cost: number; season: number[] };
export type CrystalCaseResult = import('./client').PrizeResult & { crystals_gained: number; skin: string | null; crystals_total: number };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });
export const crystalApi = {
  get: () => request<CrystalState>('/api/hockey/crystals'),
  openCase: (requestId = uuid()) => request<CrystalCaseResult>('/api/cases/crystal/open', { method: 'POST', body: JSON.stringify({ case_key: 'crystal', request_id: requestId }) }),
};

export type DuelPlayer = { tg_id: number; name: string; owner: string; rating: number; league: number; league_name: string; crest: ClubCrest; left: number };
export type DuelList = { rating: number; left: number; daily: number; win: number; loss: number; per_opp: number; players: DuelPlayer[] };
export type DuelResult = {
  score: [number, number]; ot: boolean; won: boolean; delta: number; rating: number; left: number;
  opponent: { tg_id: number; name: string; owner: string; crest: ClubCrest }; me: { name: string; crest: ClubCrest };
};
export const duelApi = {
  list: () => request<DuelList>('/api/hockey/duel'),
  play: (opponent: number) => request<DuelResult>('/api/hockey/duel', { method: 'POST', body: JSON.stringify({ opponent }) }),
};
