/** API client — sends Telegram initData in every request header. */

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        ready(): void;
        expand(): void;
        close(): void;
        openLink(url: string): void;
        openTelegramLink(url: string): void;
        openInvoice(url: string, callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void): void;
        themeParams: Record<string, string>;
        colorScheme: 'light' | 'dark';
      };
    };
  }
}

// initData надёжно: из SDK → из URL-хэша (Telegram кладёт tgWebAppData туда) →
// из кэша сессии. Telegram (особенно iOS) иногда «теряет» WebApp.initData при
// навигации/повторном открытии — из-за этого возникала ошибка «Missing X-Init-Data».
const _INIT_KEY = 'asa-club-game-init';
function _persistInit(d: string): void {
  // Кэшируем в ОБА хранилища: session переживает навигацию, local — полную
  // перезагрузку webview (на телефоне session иногда обнуляется → «Missing X-Init-Data»).
  try { sessionStorage.setItem(_INIT_KEY, d); } catch { /* ignore */ }
  try { localStorage.setItem(_INIT_KEY, d); } catch { /* ignore */ }
}
export function getInitData(): string {
  // Embedded Club sessions never reuse a cached credential from another account.
  if (window.parent !== window) return window.Telegram?.WebApp?.initData || '';
  const fromSdk = window.Telegram?.WebApp?.initData;
  if (fromSdk) { _persistInit(fromSdk); return fromSdk; }
  // Фолбэк 1: сырой initData из URL-хэша (#tgWebAppData=...)
  try {
    const m = window.location.hash.match(/tgWebAppData=([^&]+)/);
    if (m && m[1]) { const d = decodeURIComponent(m[1]); _persistInit(d); return d; }
  } catch { /* ignore */ }
  // Фолбэк 2: сессия, затем — устойчивый кэш (переживает перезагрузку).
  try { const s = sessionStorage.getItem(_INIT_KEY); if (s) return s; } catch { /* ignore */ }
  try { const l = localStorage.getItem(_INIT_KEY); if (l) return l; } catch { /* ignore */ }
  return '';
}

export const BASE = import.meta.env.VITE_API_BASE ?? '';

export type RoyalRewardItem = {
  id: string; type: 'coins' | 'crystals' | 'hockey_card' | 'legacy_card' | 'skin';
  name: string; description: string; amount: number; rarity?: string;
  rating_min?: number; rating_max?: number; image_url?: string | null;
  destination?: string; destination_label?: string; fallback_coins?: number; fallback_description?: string;
  preview?: { id: string; name: string; rating: number; image_url?: string | null; label: string };
};
export type RoyalReward = { coins: number; card_rarity: string | null; crystals: number; skin?: string | null; items?: RoyalRewardItem[] };
export type RoyalLevel = RoyalReward & {
  level: number; threshold: number; reached: boolean; claimed: boolean; claimed_previous_reward?: boolean;
  premium: RoyalReward & { claimed: boolean; claimed_previous_reward?: boolean };
};
export type RoyalPassData = {
  season: string; season_title?: string; season_starts_at?: string; season_ends_at?: string;
  server_time?: string; season_months?: number; days_remaining?: number; season_number?: number;
  points: number; level: number; max_level: number; next_at: number | null; claimable: number;
  step?: number; levels: RoyalLevel[];
  premium: { unlocked: boolean; cost: number; crystals: number };
  summary?: { free: { coins: number; crystals: number; cards: number; cosmetics: number }; premium: { coins: number; crystals: number; cards: number; cosmetics: number } };
};
export type RoyalClaim = { ok: boolean; level: number; coins: number; crystals: number; skin: string | null;
  card: { name: string; rarity: string; rating: number } | null; coins_total: number; items?: RoyalRewardItem[]; compensation_coins?: number };
export type RoyalClaimAll = { ok: boolean; claimed_coins: number; claimed_crystals: number; skins: string[];
  cards: { name: string; rarity: string; rating: number }[]; coins_total: number; claimed_count?: number;
  rewards?: { level: number; track: 'free' | 'premium'; items: RoyalRewardItem[] }[] };

function _errMessage(detail: any, status: number): string {
  // FastAPI-валидация (422) отдаёт detail массивом объектов {loc,msg,...}
  if (Array.isArray(detail)) {
    const parts = detail
      .map((d: any) => (typeof d === 'string' ? d : d?.msg))
      .filter(Boolean);
    if (parts.length) return parts.join('; ');
  }
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (detail && typeof detail === 'object' && typeof detail.message === 'string') return detail.message;
  // На HTTP/2 res.statusText всегда пустой — поэтому НИКОГДА не полагаемся на него,
  // иначе ошибка приходит пустой строкой и UI показывает «ничего».
  if (status >= 500) return `Ошибка сервера (${status}). Попробуй ещё раз позже.`;
  if (status === 401 || status === 403) return 'Сессия истекла — открой приложение заново из Telegram.';
  if (status === 404) return 'Не найдено (404).';
  return `Ошибка запроса (${status || '—'}).`;
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

/** A rank name as the bot stores it may carry Telegram markup (custom emoji tags, links): the app shows plain text. */
export function cleanLabel<T extends string | null | undefined>(value: T): T {
  if (typeof value !== 'string') return value;
  return value.replace(/<[^>]*>/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s{2,}/g, ' ').trim() as T;
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) cancel();
  else options.signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 30_000);
  let res: Response | undefined;
  try {
    const headers = new Headers({ 'Content-Type': 'application/json', 'X-Init-Data': getInitData() });
    new Headers(options.headers).forEach((value, key) => headers.set(key, value));
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    if (res.status === 204 || res.status === 205) return undefined as T;
    let data: any;
    try { data = await res.json(); }
    catch {
      if (res.ok) throw new Error('Не удалось прочитать ответ сервера. Обнови данные перед повторной попыткой.');
    }
    if (res.status === 403 && (data?.code === 'membership_required' || data?.detail === 'membership_required')) {
      try { window.dispatchEvent(new CustomEvent('asa:membership-required')); } catch { /* no window */ }
      throw new ApiError('Раздел доступен подписчикам Академии ASA', 403);
    }
    if (!res.ok) throw new ApiError(_errMessage(data?.detail, res.status), res.status);
    return data as T;
  } catch (error) {
    if (options.signal?.aborted) throw new DOMException('Запрос отменён', 'AbortError');
    if (timedOut) throw new Error('Сервер не ответил вовремя. Обнови данные перед повторной попыткой.');
    if (!res) throw new Error('Нет связи с сервером. Проверь интернет и попробуй снова.');
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', cancel);
  }
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface UserProfile {
  tg_id: number;
  username: string | null;
  profile_name: string | null;
  photo_id: string | null;
  role: string;
  age: number | null;
  height: number | null;
  weight: number | null;
  sport_level: string | null;
  position: string | null;
  team_name: string | null;
  current_rank: string | null;
  custom_title: string | null;
  profile_cover: string | null;
  referrals?: number;
  referral_link?: string;
  social_xp: number;
  workout_xp: number;
  total_xp: number;
  coins: number;
  streak_days: number;
  streak_freeze_active: boolean;
  legends_access: boolean;
  personal_chat_questions_left: number;
  is_profile_filled: boolean;
  joined_at: string | null;
  achievements: Achievement[];
  daily_checkin_done: boolean;
  daily_question_done: boolean;
  daily_case_opened: boolean;
  case_extra_spin: boolean;
  gift_case_available: boolean;
  streak_case_7_available: boolean;
  streak_case_14_available: boolean;
  streak_case_30_available: boolean;
  in_club: boolean;
  is_admin?: boolean;
  is_owner?: boolean;
  is_trainer?: boolean;
  tz_offset?: number;
}

export interface VideoReview {
  id: number; kind: 'shot' | 'barbell'; kind_title: string; title: string; score: number;
  metrics: Record<string, any>; tips: string[]; frame: string | null; weight_kg: number | null;
  sent_to_trainer: boolean; trainer_comment: string | null; commented_at: string | null; xp: number; created_at: string | null;
}

export type ChessDrawClaim = 'threefold' | 'fifty_moves';

export interface ChessState {
  id: number;
  status: string;                 // pending | active | finished | declined | cancelled
  fen: string;
  moves: string[];
  ply: number;
  draw_claims: { current: ChessDrawClaim[]; moves: Record<string, ChessDrawClaim[]> };
  turn: string;                   // 'w' | 'b'
  my_color: string | null;        // 'w' | 'b' | null
  is_my_turn: boolean;
  white_id: number | null;
  black_id: number | null;
  white_name: string;
  black_name: string;
  challenger_id: number;
  opponent_id: number;
  challenger_name: string;
  opponent_name: string;
  stake_coins: number;
  has_clock: boolean;
  white_ms: number;
  black_ms: number;
  result: string | null;
  winner_id: number | null;
  draw_offer_by: number | null;
  i_am_challenger: boolean;
  expires_at: string | null;
}

export interface AdminProof {
  id: number;
  student_id: number;
  student_name: string;
  proof_type: string;
  post_url: string | null;
  platform: string | null;
  status: string;
  xp_reward: number;
  created_at: string;
  has_photo?: boolean;
  decided_at?: string | null;
}

export interface DonatePackage {
  key: string;
  stars: number;
  coins: number;
  title: string;
  emoji: string;
}

export interface ProofStatus {
  can_submit: boolean;
  last_status: string | null;       // pending | approved | rejected | null
  next_available_at: string | null; // ISO, когда снова можно отправить
  pending: boolean;
  monthly_used?: number;
  monthly_cap?: number;
  pending_count?: number;           // чеки: сколько ещё на проверке
}

export interface ReferralContestSummary {
  start: string | null;
  end: string | null;
  total: number;
  today: number;
  pending_receipts: number;
  leaders: { tg_id: number; name: string; count: number; last_at: string }[];
  days: { period: string; total: number; by: { tg_id: number; name: string; count: number }[] }[];
  months: { period: string; total: number; by: { tg_id: number; name: string; count: number }[] }[];
  log: { at: string; approved_at: string; tg_id: number; name: string; invitee: string; source: string }[];
}

export interface Achievement {
  key: string;
  name: string;
  emoji: string;
  description: string;
  awarded_at: string;
}

export interface AchievementCatalogItem {
  key: string;
  name: string;
  emoji: string;
  description: string;
  level: number;
  reward_xp: number;
  reward_coins: number;
  earned: boolean;
}

export interface PinnedAchievement {
  key: string;
  name: string;
  emoji: string;
  description: string;
  level?: number;
}

export interface LeaderboardEntry {
  rank: number;
  tg_id: number;
  profile_name: string;
  total_xp: number;
  coins: number;
  current_rank: string | null;
  streak_days: number;
  custom_title: string | null;
  referrals?: number;
}

export interface RankInfo {
  name: string;
  xp_required: number;
  is_hidden?: boolean;
  description?: string | null;
}

export type StatsMetric = 'xp' | 'coins' | 'streak';
export interface PlayerStats {
  metric: StatsMetric; days: number; today: string;
  balance: { xp: number; coins: number; streak: number };
  series: { date: string; earned: number; spent: number; active: boolean }[];
  summary: { earned: number; spent: number; net: number; average: number; best_day: { date: string; earned: number } | null; active_days: number };
  streak: { current: number; best: number; freeze_active: boolean; best_active_run: number };
  sources: { name: string; value: number }[];
  recent: { id: number; reason: string; xp: number; coins: number; created_at: string }[];
}

export interface ShopItem {
  item_key: string;
  title: string;
  price_coins: number;
  menu_parent: string | null;
  menu_kind: string;
  purchase_type: string;
  extra_request_type: string | null;
  link_url: string | null;
  action: string;
  next_available_at?: string | null; // кулдаун доп. обращений (ISO UTC)
  month_left?: number | null;        // заморозка серии: сколько ещё можно купить в этом месяце
  month_cap?: number | null;
}

export interface BuyResult {
  ok: boolean;
  item_key: string;
  price_paid: number;
  coins_left: number;
  link_url: string | null;
  action: string;
  custom_title: string | null;
}

export interface PurchaseLog {
  id: number;
  item_type: string;
  price_paid: number;
  purchased_at: string;
}

export interface CaseStatus {
  can_open_daily: boolean;
  daily_opened: boolean;
  case_extra_spin: boolean;
  gift_case_available: boolean;
  streak_case_7_available: boolean;
  streak_case_14_available: boolean;
  streak_case_30_available: boolean;
  pity_counter: number;
  checkin_done: boolean;
  question_done: boolean;
  bonus_case_opens?: number; // награды командных битв
  routine_pct?: number;
  routine_unlock_pct?: number;
  routine_blocks_done?: number;   // выполнено блоков рутины
  routine_total_blocks?: number;  // всего блоков (3)
}

export interface PrizeResult {
  ok: boolean;
  prize_key: string;
  prize_tier: string;
  prize_label: string;
  prize_emoji: string;
  coins_gained: number;
  xp_gained: number;
  coins_total: number;
  case_key?: string;
  inventory_left?: number;
  crystals_gained?: number;
  crystals_total?: number;
  card?: { id?: string; name: string; rating: number; rarity?: string; collection?: 'hockey'; player?: import('./hockey').HockeyPlayer } | null;
  substituted_card?: string;
  reel_pool?: CaseRewardOdds[];
}

export interface CaseRewardOdds {
  key: string; label: string; tier: string; weight: number; chance: number;
  rating_min?: number; rating_max?: number; fallback_coins?: number;
}

export interface CaseShopProduct {
  key: string;
  name: string;
  description: string;
  price: number;
  accent: 'cyan' | 'violet' | 'gold';
  inventory: number;
  min_prize: number;
  max_prize: number;
  rewards?: CaseRewardOdds[];
}

export interface CaseShopState {
  coins: number;
  products: CaseShopProduct[];
}

export interface CaseShopBuyResult {
  ok: boolean;
  action: 'buy';
  case_key: string;
  inventory: number;
  coins_total: number;
}

export interface CaseLog {
  case_type: string;
  prize_tier: string;
  prize_key: string;
  prize_amount: number;
  opened_at: string;
}

export interface FactionInfo {
  key: string;
  label: string;
  emoji: string;
  count: number;
  is_full: boolean;
  is_locked?: boolean;
  is_club?: boolean;
  score?: number;
  avg_score?: number;
}

export interface BattleContributor {
  tg_id: number;
  name: string;
  faction: string;
  faction_emoji: string;
  gained: number;
  is_me?: boolean;
}

export interface BattleInfo {
  id: number;
  title: string;
  description: string | null;
  status: string;
  recruiting_ends_at: string | null;
  ends_at: string | null;
  max_per_faction: number;
  winner_faction: string | null;
  mvp_name?: string | null;
  factions: FactionInfo[];
  user_faction: string | null;
  is_club_owner?: boolean;
  late_join?: boolean;
  weekly?: boolean;
  my_club_registered?: boolean;
  my_club_faction?: string | null;
  my_club_label?: string | null;
  my_gained?: number;
  my_rank?: number | null;
  participants_count?: number;
  top_contributors?: BattleContributor[];
  battle_format?: string;
  reward_xp?: number;
  reward_coins?: number;
  goal_target?: number;
  coop_progress?: number;
  round_number?: number;
  round_ends_at?: string | null;
  eliminated_factions?: string[];
  my_eliminated?: boolean;
}

export interface BattleHistoryEntry {
  id: number;
  title: string;
  winner_faction: string;
  winner_label: string;
  winner_emoji: string;
  ended_at: string | null;
  participated?: boolean;
  my_faction?: string | null;
  i_won?: boolean;
}

export interface CheckinResult {
  ok: boolean;
  xp_gained: number;
  coins_gained: number;
  total_xp: number;
  coins_total: number;
}

export interface DailyQuestionData {
  id: number;
  text: string;
  options: string[];
  answered: boolean;
  is_correct: boolean | null;
  correct_idx: number | null;
}

export interface AnswerResult {
  ok: boolean;
  is_correct: boolean;
  correct_idx: number;
  correct_answer: string;
  xp_gained: number;
  coins_gained: number;
  coins_total: number;
}

export interface BookItem {
  id: number;
  title: string;
  price_coins: number;
  owned: boolean;
  has_audio?: boolean;
}

export interface FilmItem {
  id: number;
  title: string;
  description: string | null;
  price_coins: number;
  owned: boolean;
}

export interface RecoveryResult {
  ok: boolean;
  score: number;
  verdict: string;
  flags: string[];
}

export interface StrengthResult {
  ok: boolean;
  one_rm: number;
  relative_strength: number | null;
  epley: number;
  brzycki: number;
}

export interface MobilityResult {
  ok: boolean;
  total: number;
  score_100: number;
  category: string;
  asymmetry: boolean;
}

export interface JumpRecord {
  date: string; height_cm: number; avg_cm: number | null; flight_ms: number | null; mode: 'timer' | 'manual';
  attempts: { height_cm: number; flight_ms: number | null }[]; note: string | null; level: string | null;
}
export interface TechniqueClip {
  id: number; created_at: string | null; month: string; category: 'shot' | 'skating' | 'pass' | 'other'; category_title: string;
  note: string; file_ref: string; thumb_ref: string | null; duration_s: number | null;
}

export interface BodyFatResult {
  ok: boolean;
  body_fat_percent: number;
  fat_mass_kg: number;
  lean_mass_kg: number;
  category: string;
  rfm: number;
  navy: number;
}

export interface HabitsResult {
  ok: boolean;
  total_score: number;
  category: string;
  breakdown: Record<string, number>;
}

export interface NutritionResult {
  ok: boolean;
  goal: string;
  bmr: number;
  tdee: number;
  target_calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  water_liters: number;
  recommendations?: string[];
  recovery_notes?: string[];
  sample_menu?: { name: string; calories: number; example: string }[];
  ration?: {
    name: string; kcal: number; protein: number; fat: number; carbs: number;
    items: { product: string; grams: number; kcal: number; p: number; f: number; c: number }[];
  }[];
}

export interface TradeCardBrief {
  id: number; name: string; rating: number; rarity: string;
  position: string; photo_url: string | null; limited: boolean;
}
export interface TradeDetail {
  id: number; from_user_id: number; to_user_id: number;
  from_name: string; to_name: string;
  offer_cards: TradeCardBrief[]; request_cards: TradeCardBrief[];
  offer_coins: number; request_coins: number;
  status: string; created_at: string | null;
}

// ── API ───────────────────────────────────────────────────────────────────────

export interface EconomyOverview {
  status: 'planned';
  purchases_enabled: false;
  payment_provider: 'telegram_stars';
  invoice_currency: 'XTR';
  crystals: {
    balance: number | null;
    available: boolean;
    earnable: false;
    transferable: false;
    cash_out: false;
  };
  royal_pass: { status: 'planned'; active: boolean; seasons: string[]; expires_at: string | null };
  history: { id: number; kind: 'purchase' | 'refund'; amount: number; created_at: string }[];
  products: [];
}

export interface Material { id: number; title: string; description: string; url: string; video_id: string | null; category: string; created_at: string }
export const materialsApi = {
  list: () => request<{ items: Material[]; can_edit: boolean }>('/api/materials'),
  add: (body: { title: string; description: string; url: string; category: string }) => request<Material>('/api/materials', { method: 'POST', body: JSON.stringify(body) }),
  remove: (id: number) => request<{ ok: boolean }>(`/api/materials/${id}`, { method: 'DELETE' }),
};

export const api = {
  economy: () => request<EconomyOverview>('/api/economy'),
  me:               () => request<UserProfile>('/api/me').then(u => ({ ...u, current_rank: cleanLabel(u.current_rank) })),
  leaderboard:      () => request<LeaderboardEntry[]>('/api/leaderboard'),
  ranks:            () => request<RankInfo[]>('/api/ranks').then(rs => rs.map(r => ({ ...r, name: cleanLabel(r.name) }))),
  playerStats:      (metric: StatsMetric, days: number) => request<PlayerStats>(`/api/me/stats?metric=${metric}&days=${days}`),
  myRankPosition:   () => request<{ position: number; total: number; total_xp: number }>('/api/my-rank-position'),
  athleteOfMonth:   () => request<{ athlete: { tg_id: number; profile_name: string; position: string | null; team_name: string | null; current_rank: string | null; total_xp: number; streak_days: number; comment: string | null } | null }>('/api/athlete-of-month'),

  // Check-in
  checkin: () => request<CheckinResult>('/api/checkin', { method: 'POST' }),

  // Daily question
  dailyQuestion: () => request<{ question: DailyQuestionData | null }>('/api/daily-question'),
  answerDailyQuestion: (answer_idx: number) =>
    request<AnswerResult>('/api/daily-question/answer', {
      method: 'POST',
      body: JSON.stringify({ answer_idx }),
    }),

  // Shop
  shopItems: () => request<ShopItem[]>('/api/shop/items'),
  buyItem: (item_key: string, extra?: { title_text?: string; request_id?: string }) =>
    request<BuyResult>('/api/shop/buy/' + item_key, {
      method: 'POST',
      body: JSON.stringify(extra ?? {}),
    }),
  purchaseHistory: () => request<PurchaseLog[]>('/api/shop/history'),

  // Books
  books:   () => request<BookItem[]>('/api/books'),
  buyBook: (id: number) => request<{ ok: boolean; price_paid: number; coins_left: number }>(`/api/books/buy/${id}`, { method: 'POST' }),
  sendBook: (id: number) => request<{ ok: boolean; sent: boolean }>(`/api/books/${id}/send`, { method: 'POST' }),

  // Films
  films:   () => request<FilmItem[]>('/api/films'),
  buyFilm: (id: number) => request<{ ok: boolean; price_paid: number; coins_left: number }>(`/api/films/buy/${id}`, { method: 'POST' }),
  sendFilm: (id: number) => request<{ ok: boolean; sent: boolean }>(`/api/films/${id}/send`, { method: 'POST' }),

  // Measurements
  saveRecovery:  (data: object) => request<RecoveryResult>('/api/measurements/recovery', { method: 'POST', body: JSON.stringify(data) }),
  saveStrength:  (data: object) => request<StrengthResult>('/api/measurements/strength', { method: 'POST', body: JSON.stringify(data) }),
  saveMobility:  (data: object) => request<MobilityResult>('/api/measurements/mobility', { method: 'POST', body: JSON.stringify(data) }),
  saveBodyFat:   (data: object) => request<BodyFatResult>('/api/measurements/bodyfat', { method: 'POST', body: JSON.stringify(data) }),
  saveHabits:    (data: object) => request<HabitsResult>('/api/measurements/habits', { method: 'POST', body: JSON.stringify(data) }),
  saveNutrition: (data: object) => request<NutritionResult | { ok: true; mode: 'journal'; notice: string }>('/api/measurements/nutrition', { method: 'POST', body: JSON.stringify(data) }),

  mobilityTests: () => request<{key:string;name:string;max:number}[]>('/api/measurements/mobility/tests'),
  strengthExercises: () => request<string[]>('/api/measurements/strength/exercises'),
  recoveryHistory:   () => request<{date:string;score:number;wellbeing:number}[]>('/api/measurements/recovery/history'),
  strengthHistory:   () => request<{date:string;exercise:string;one_rm:number}[]>('/api/measurements/strength/history'),
  mobilityHistory:   () => request<{date:string;score_100:number;category:string}[]>('/api/measurements/mobility/history'),
  // «Прыжковый тест» и «Видео-дневник техники» (Функции)
  saveJump:          (data: { mode: 'timer' | 'manual'; attempts: { height_cm?: number; flight_ms?: number }[]; note?: string }) => request<JumpRecord>('/api/measurements/jump', { method: 'POST', body: JSON.stringify(data) }),
  jumpHistory:       () => request<{ items: JumpRecord[]; age: number | null; best_cm: number | null; norms: { age: number; low: number; mid: number; high: number }[] }>('/api/measurements/jump/history'),
  techniqueClips:    () => request<{ items: TechniqueClip[]; limit: number; categories: Record<string, string> }>('/api/technique/clips'),
  addTechniqueClip:  (data: { category: TechniqueClip['category']; note: string; file_ref: string; thumb_ref?: string | null; duration_s?: number | null }) => request<TechniqueClip>('/api/technique/clips', { method: 'POST', body: JSON.stringify(data) }),
  deleteTechniqueClip: (id: number) => request<{ ok: boolean; id: number }>(`/api/technique/clips/${id}`, { method: 'DELETE' }),
  mobilityVideos:    () => request<Record<string, boolean>>('/api/measurements/mobility/videos'),
  mobilityVideoUrl: async (key: string, signal?: AbortSignal): Promise<string> => {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (signal?.aborted) cancel();
    else signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, 150_000);
    try {
      const res = await fetch(`${BASE}/api/measurements/mobility/video/${encodeURIComponent(key)}`, {
        headers: { 'X-Init-Data': getInitData() }, signal: controller.signal,
      });
      if (!res.ok) {
        let detail: unknown;
        try { detail = (await res.json())?.detail; } catch { /* non-JSON error */ }
        throw new Error(_errMessage(detail, res.status));
      }
      const blob = await res.blob();
      if (!blob.size || !blob.type.startsWith('video/')) throw new Error('Сервер не вернул видео. Попробуй ещё раз.');
      return URL.createObjectURL(blob);
    } catch (error) {
      if (signal?.aborted) throw new DOMException('Запрос отменён', 'AbortError');
      if (controller.signal.aborted) throw new Error('Загрузка видео заняла слишком долго. Попробуй ещё раз.');
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  },
  bodyfatHistory:    () => request<{date:string;body_fat:number;category:string}[]>('/api/measurements/bodyfat/history'),
  habitsHistory:     () => request<{date:string;score:number;category:string;sleep_hours:number;sleep_quality:number;calories:number;protein:number;water_liters:number;workout_done:boolean;workout_type:string|null;steps:number;energy:number;fatigue:number;comment:string|null}[]>('/api/measurements/habits/history'),
  nutritionHistory:  () => request<{date:string;target_calories:number;goal:string;protein_g:number;fat_g:number;carbs_g:number;water_liters:number;weight_kg:number;full:any|null}[]>('/api/measurements/nutrition/history'),

  // Cases
  caseStatus: () => request<CaseStatus>('/api/cases/status'),
  openDaily:  () => request<PrizeResult>('/api/cases/open', { method: 'POST' }),
  openStreak: (days: string) =>
    request<PrizeResult>(`/api/cases/open-streak/${days}`, { method: 'POST' }),
  openGift:   () => request<PrizeResult>('/api/cases/open-gift', { method: 'POST' }),
  openBonus:  () => request<PrizeResult>('/api/cases/open-bonus', { method: 'POST' }),
  caseHistory: () => request<CaseLog[]>('/api/cases/history'),
  caseShop: () => request<CaseShopState>('/api/cases/shop'),
  buyOpenCase: (caseKey: string, requestId: string) => request<PrizeResult & { inventory_left: number }>('/api/cases/shop/buy-open', {
    method: 'POST', body: JSON.stringify({ case_key: caseKey, request_id: requestId }),
  }),
  buyCase: (caseKey: string, requestId: string) => request<CaseShopBuyResult>('/api/cases/shop/buy', {
    method: 'POST', body: JSON.stringify({ case_key: caseKey, request_id: requestId }),
  }),
  openBoughtCase: (caseKey: string, requestId: string) => request<PrizeResult>('/api/cases/shop/open', {
    method: 'POST', body: JSON.stringify({ case_key: caseKey, request_id: requestId }),
  }),

  // Battles
  currentBattle: () => request<{ battle: BattleInfo | null }>('/api/battles/current'),
  battleDraft: () => request<{ battle_id?: number; my_faction: string | null; my_faction_picked?: boolean; my_faction_pick?: { key: string; points: number } | null; can_pick?: boolean; picks: { key: string; name: string; emoji: string; points: number; taken_by: string | null }[]; battle?: null }>('/api/battles/draft'),
  battleDraftPick: (pick_key: string) => request<{ ok: boolean; pick_key: string; points: number }>('/api/battles/draft/pick', { method: 'POST', body: JSON.stringify({ pick_key }) }),
  createClassic: (body: { title?: string; description?: string; recruit_hours?: number; days?: number; max_per_faction?: number; reward_xp?: number; reward_coins?: number }) =>
    request<{ ok: boolean; id: number; reward_xp: number; reward_coins: number }>('/api/battles/admin/create-classic', { method: 'POST', body: JSON.stringify(body) }),
  battleStartNow: () => request<{ ok: boolean; status: string }>('/api/battles/admin/start-now', { method: 'POST' }),
  battleFinishNow: () => request<{ ok: boolean; winner_faction: string | null; rewarded: number; reward_xp: number; reward_coins: number }>('/api/battles/admin/finish-now', { method: 'POST' }),
  battleCancel: () => request<{ ok: boolean; status: string }>('/api/battles/admin/cancel', { method: 'POST' }),
  createXpRace: (body: { title?: string; recruit_hours?: number; days?: number; max_per_faction?: number; reward_xp?: number; reward_coins?: number }) =>
    request<{ ok: boolean; id: number }>('/api/battles/admin/create-xp-race', { method: 'POST', body: JSON.stringify(body) }),
  createCoop: (body: { title?: string; recruit_hours?: number; days?: number; goal_target?: number; reward_xp?: number; reward_coins?: number }) =>
    request<{ ok: boolean; id: number }>('/api/battles/admin/create-coop', { method: 'POST', body: JSON.stringify(body) }),
  createPlayoff: (body: { title?: string; recruit_hours?: number; round_hours?: number; max_per_faction?: number; reward_xp?: number; reward_coins?: number }) =>
    request<{ ok: boolean; id: number }>('/api/battles/admin/create-playoff', { method: 'POST', body: JSON.stringify(body) }),
  joinBattle: (faction: string) =>
    request<{ ok: boolean; label: string; emoji: string }>(`/api/battles/join/${faction}`, {
      method: 'POST',
    }),
  battleHistory: () => request<BattleHistoryEntry[]>('/api/battles/history'),
  battleTasks: () => request<{
    tasks: { id: number; title: string; description: string | null; task_type: string; type_label: string;
      auto_action: string | null; points: number; my_status: string | null; my_grade: number | null; my_points: number }[];
    missions: { id: number; title: string; task_id: number | null; target_count: number; points: number;
      my_faction_progress: number; my_faction_done: boolean; completed_factions: string[] }[];
    is_member: boolean;
  }>('/api/battles/tasks'),
  submitBattleTask: (taskId: number, text?: string, media_b64?: string) =>
    request<{ ok: boolean; status: string; points?: number; message: string }>(
      `/api/battles/tasks/${taskId}/submit`,
      { method: 'POST', body: JSON.stringify({ text, media_b64 }) }),
  battleDailyTasks: () => request<{
    active: boolean; is_member: boolean; day?: string; faction?: string | null; xp_reward?: number;
    tasks: { key: string; title: string; points: number; action_done: boolean; claimed: boolean; can_claim: boolean }[];
  }>('/api/battles/daily-tasks'),
  claimBattleDailyTask: (key: string) =>
    request<{ ok: boolean; points: number; xp: number; message: string }>(
      `/api/battles/daily-tasks/${key}/claim`, { method: 'POST' }),
  battleDuelToday: () => request<{
    active: boolean; my_faction?: string | null;
    pairs: { a: { key: string; label: string; emoji: string; points: number };
      b: { key: string; label: string; emoji: string; points: number };
      leader: string | null; mine: boolean }[];
  }>('/api/battles/duel-today'),
  battleBoosts: () => request<{
    catalog: { key: string; name: string; desc: string; multiplier: number; cost: number; hours: number }[];
    is_club_owner: boolean; treasury: number; used: number; max_per_battle: number;
  }>('/api/battles/boosts'),
  activateBattleBoost: (boost_type: string) =>
    request<{ ok: boolean; treasury: number; message: string }>('/api/battles/boost', {
      method: 'POST', body: JSON.stringify({ boost_type }),
    }),
  joinBattleAsClub: () =>
    request<{ ok: boolean; joined: number; already_in: number; faction: string; label: string; emoji: string }>(
      `/api/battles/join-club`, { method: 'POST' }),

  // Play hub
  codewordStatus: () => request<{ has_codeword: boolean; daily_used: number; daily_cap: number; xp_reward: number }>('/api/play/codeword/status'),
  enterCodeword: (word: string) =>
    request<{ ok: boolean; xp_gained: number; coins_gained: number; coins_total: number; total_xp: number }>('/api/play/codeword', {
      method: 'POST',
      body: JSON.stringify({ word }),
    }),
  quiz: () => request<{ quiz: any }>('/api/play/quiz'),
  answerQuiz: (quiz_id: number, answers: number[]) =>
    request<{ ok: boolean; correct_count: number; total_questions: number; score: number; xp_gained: number; coins_gained: number; coins_total: number }>(
      `/api/play/quiz/${quiz_id}/answer`, { method: 'POST', body: JSON.stringify({ answers }) }
    ),
  minigame: () => request<{ game: any }>('/api/play/minigame'),
  answerMinigame: (game_id: number, answer_idx: number) =>
    request<{ ok: boolean; is_correct: boolean; correct_idx: number; xp_gained: number; coins_gained: number; coins_total: number }>(
      `/api/play/minigame/${game_id}/answer`, { method: 'POST', body: JSON.stringify({ answer_idx }) }
    ),
  challenge: () => request<{ challenge: any }>('/api/play/challenge'),
  submitChallenge: (challenge_id: number, comment?: string) =>
    request<{ ok: boolean; message: string }>('/api/play/challenge/submit', {
      method: 'POST',
      body: JSON.stringify({ challenge_id, comment }),
    }),
  uploadWorkout: (description: string | undefined, category: string, media_b64: string, media_type: 'video' | 'photo' = 'video') =>
    request<{ ok: boolean; pending?: boolean; xp_gained: number; coins_gained: number; coins_total: number; message: string }>('/api/play/workout', {
      method: 'POST',
      body: JSON.stringify(
        media_type === 'photo'
          ? { description, category, media_type: 'photo', photo_b64: media_b64 }
          : { description, category, media_type: 'video', video_b64: media_b64 }
      ),
    }),
  socialCheckin: (post_url?: string, platform?: string, screenshot_b64?: string) =>
    request<{ ok: boolean; pending?: boolean; xp_gained: number; coins_gained: number; coins_total: number; message: string }>('/api/play/social', {
      method: 'POST',
      body: JSON.stringify({ post_url, platform, screenshot_b64 }),
    }),
  uploadReceipt: (screenshot_b64?: string) =>
    request<{ ok: boolean; pending?: boolean; xp_gained: number; coins_gained: number; coins_total: number; message: string }>('/api/play/receipt', {
      method: 'POST',
      body: JSON.stringify({ screenshot_b64 }),
    }),
  activity: () => request<{ id: number; xp: number; coins: number; reason: string; created_at: string }[]>('/api/play/activity'),
  proofStatus: (type: 'social' | 'receipt' | 'workout') => request<ProofStatus>(`/api/play/proof-status?type=${type}`),

  // Quiz / minigame archives
  quizArchive: () => request<{ id: number; title: string; questions_count: number; my_score: number | null; participated: boolean }[]>('/api/play/quiz/archive'),
  minigameArchive: () => request<{ id: number; text: string; created_at: string; participated: boolean; was_correct: boolean | null }[]>('/api/play/minigame/archive'),
  minigamePhotoUrl: async (id: number): Promise<string> => {
    const res = await fetch(`${BASE}/api/play/minigame/${id}/photo`, {
      headers: { 'X-Init-Data': getInitData() },
    });
    if (!res.ok) throw new Error('Фото недоступно');
    return URL.createObjectURL(await res.blob());
  },

  // Workout constructor
  constructorOptions: () => request<any>('/api/constructor/options'),
  constructorGenerate: (data: object) =>
    request<{ ok: boolean; session_id: number; workout_text: string; price_paid: number; coins_left: number }>(
      '/api/constructor/generate', { method: 'POST', body: JSON.stringify(data) }),
  constructorHistory: () => request<any[]>('/api/constructor/history'),
  constructorComplete: (sessionId: number, status: string, difficulty?: number, hadPain?: boolean) =>
    request<{ ok: boolean; xp_gained: number; coins_gained: number }>(
      `/api/constructor/complete/${sessionId}`,
      { method: 'POST', body: JSON.stringify({ status, difficulty, had_pain: hadPain ?? false }) }),
  // ASA Coach — интерактивный режим
  coachSession: (sessionId: number) => request<{
    session_id: number; status: string; goal: string; duration: number; already_done: boolean;
    exercises: { key: string; name: string; category: string; sets_default: number; reps_default: string;
      rest_seconds: number; technique_tip: string; muscles: string[]; video_url: string;
      last_weight: number | null; last_reps: number | null }[];
  }>(`/api/constructor/coach/${sessionId}`),
  coachLog: (data: { exercise: string; weight?: number; reps?: number; effort?: string }) =>
    request<{ ok: boolean }>('/api/constructor/coach/log', { method: 'POST', body: JSON.stringify(data) }),

  // ASA Coach — программы тренировок от тренера (админ + атлет)
  coachProgAdminList: () => request<{ programs: { id: number; title: string; format: string; is_active: boolean; days: number; created_at: string | null }[] }>(
    '/api/coach/admin/programs'),
  coachProgCreate: (data: {
    title: string; program_format: string;
    days: { title?: string; exercises: { name: string; description?: string; video_url?: string }[] }[];
  }) => request<{ ok: boolean; program_id: number }>(
    '/api/coach/admin/program', { method: 'POST', body: JSON.stringify(data) }),
  coachProgSetActive: (id: number, is_active: boolean) =>
    request<{ ok: boolean; is_active: boolean }>(
      `/api/coach/admin/program/${id}/active`, { method: 'POST', body: JSON.stringify({ is_active }) }),
  coachProgDelete: (id: number) =>
    request<{ ok: boolean }>(`/api/coach/admin/program/${id}`, { method: 'DELETE' }),
  coachProgList: () => request<{
    programs: { id: number; title: string; format: string;
      days: { id: number; day_index: number; title: string; exercises: number; done: boolean }[] }[];
  }>('/api/coach/programs'),
  coachProgDay: (dayId: number) => request<{
    day_id: number; day_index: number; title: string; program_id: number; program_title: string;
    already_done: boolean;
    exercises: { id: number; name: string; description: string; video_url: string;
      last_weight: number | null; last_reps: number | null;
      my_status: string | null; my_weight: number | null; my_reps: number | null; my_comment: string | null }[];
  }>(`/api/coach/day/${dayId}`),
  coachProgLog: (dayId: number, data: { exercise_id: number; status: string; weight?: number; reps?: number; comment?: string }) =>
    request<{ ok: boolean }>(`/api/coach/day/${dayId}/log`, { method: 'POST', body: JSON.stringify(data) }),
  coachProgComplete: (dayId: number) =>
    request<{ ok: boolean; already: boolean; xp_gained: number; coins_gained: number; done_count: number; total_count: number; title: string }>(
      `/api/coach/day/${dayId}/complete`, { method: 'POST' }),

  // Donate / Telegram Stars
  crystalPackages: () => request<{ key: string; stars: number; crystals: number; title: string; emoji: string }[]>('/api/donate/crystal-packages'),
  crystalInvoice: (package_key: string) =>
    request<{ ok: boolean; invoice_link: string }>('/api/donate/crystal-invoice', { method: 'POST', body: JSON.stringify({ package_key }) }),
  donatePackages: () => request<DonatePackage[]>('/api/donate/packages'),
  donateInvoice: (package_key: string) =>
    request<{ ok: boolean; invoice_link: string }>('/api/donate/invoice', {
      method: 'POST',
      body: JSON.stringify({ package_key }),
    }),

  // Profile extended
  editProfile: (data: object) => request<{ ok: boolean }>('/api/profile/edit', { method: 'PUT', body: JSON.stringify(data) }),
  setTimezone: (tz_offset: number) => request<{ ok: boolean; tz_offset: number }>('/api/profile/timezone', { method: 'POST', body: JSON.stringify({ tz_offset }) }),
  uploadPhoto: (photo_url: string) => request<{ ok: boolean; photo_id: string }>('/api/profile/photo', { method: 'POST', body: JSON.stringify({ photo_url }) }),
  searchAthletes: (q: string) => request<any[]>(`/api/profile/athlete-search?q=${encodeURIComponent(q)}`),
  getAthlete: (tg_id: number) => request<any>(`/api/profile/athlete/${tg_id}`),
  specialistLinks: () => request<Record<string, string>>('/api/profile/links'),
  // Задания дня (удержание)
  questsToday: () => request<{
    date: string; done_count: number; total: number; all_done: boolean; bonus: number; bonus_claimed: boolean;
    quests: { key: string; title: string; emoji: string; desc: string; reward: number; progress: number; target: number; done: boolean; claimed: boolean }[];
  }>('/api/quests/today'),
  questClaim: (key: string) =>
    request<{ ok: boolean; reward: number; coins: number }>(`/api/quests/claim/${key}`, { method: 'POST' }),
  // Календарь ежедневных заходов
  checkinCalendar: () => request<{
    ladder: { day: number; reward: number }[];
    claimed_today: boolean; current_day: number; next_day: number; streak: number; total: number;
  }>('/api/checkin-calendar'),
  checkinClaim: () =>
    request<{ ok: boolean; day: number; reward: number; streak: number; coins: number }>('/api/checkin-calendar/claim', { method: 'POST' }),
  // Сезонный батл-пасс
  battlePass: () => request<RoyalPassData>('/api/battlepass'),
  bpClaim: (level: number, track: 'free' | 'premium' = 'free', season?: string) => request<RoyalClaim>(`/api/battlepass/claim/${level}?track=${track}${season ? `&season=${encodeURIComponent(season)}` : ''}`, { method: 'POST' }),
  bpClaimAll: (season?: string) => request<RoyalClaimAll>(`/api/battlepass/claim-all${season ? `?season=${encodeURIComponent(season)}` : ''}`, { method: 'POST' }),
  bpUnlock: (season?: string) => request<{ ok: boolean; already: boolean }>(`/api/battlepass/unlock${season ? `?season=${encodeURIComponent(season)}` : ''}`, { method: 'POST' }),
  // Друзья, подарки и косметика профиля
  friends: () => request<FriendsOverview>('/api/friends'),
  friendSearch: (q: string) => request<{ items: (FriendBrief & { relation: 'friend' | 'incoming' | 'outgoing' | null })[] }>(`/api/friends/search?q=${encodeURIComponent(q)}`),
  friendRequest: (tg_id: number) => request<{ ok: boolean; status: string }>('/api/friends/request', { method: 'POST', body: JSON.stringify({ tg_id }) }),
  friendAccept: (tg_id: number) => request<{ ok: boolean }>('/api/friends/accept', { method: 'POST', body: JSON.stringify({ tg_id }) }),
  friendRemove: (tg_id: number) => request<{ ok: boolean }>('/api/friends/remove', { method: 'POST', body: JSON.stringify({ tg_id }) }),
  friendGift: (to: number, case_key: string) => request<{ ok: boolean; repeated: boolean }>('/api/friends/gift', { method: 'POST', body: JSON.stringify({ to, case_key, request_id: uuid4() }) }),
  friendlyPreview: (friend: number) => request<FriendlyPreview>(`/api/hockey/friendly/${friend}`),
  friendlyPlay: (friend: number) => request<FriendlyPreview & { score: [number, number]; ot: boolean; won: boolean }>('/api/hockey/friendly', { method: 'POST', body: JSON.stringify({ friend }) }),
  cosmetics: () => request<CosmeticsState>('/api/cosmetics'),
  cosmeticBuy: (key: string) => request<{ ok: boolean; already: boolean }>('/api/cosmetics/buy', { method: 'POST', body: JSON.stringify({ key }) }),
  cosmeticWear: (kind: string, key: string | null) => request<{ ok: boolean; worn: CosmeticsWorn }>('/api/cosmetics/wear', { method: 'POST', body: JSON.stringify({ kind, key }) }),
  cosmeticsOf: (tg_id: number) => request<CosmeticsWorn>(`/api/cosmetics/of/${tg_id}`),
  allAchievements: () => request<AchievementCatalogItem[]>('/api/profile/all-achievements'),
  activityFeed: (limit = 40, opts?: { category?: string; mine?: boolean }) => {
    const p = new URLSearchParams({ limit: String(limit) });
    if (opts?.category) p.set('category', opts.category);
    if (opts?.mine) p.set('mine', 'true');
    return request<{ id: number; tg_id: number; name: string; reason: string; category: string; current_rank: string | null; xp: number; created_at: string }[]>(`/api/profile/feed?${p.toString()}`);
  },
  routineRankings: () => request<{
    daily: { tg_id: number; name: string; current_rank: string | null; pct: number; checkpoints: number }[];
    weekly: { tg_id: number; name: string; current_rank: string | null; avg_pct: number; days_active: number; checkpoints: number }[];
    monthly: { tg_id: number; name: string; current_rank: string | null; avg_pct: number; days_active: number; streak: number }[];
  }>('/api/profile/routine-rankings'),
  // Дуэли 1×1
  duels: () => request<any[]>('/api/duels'),
  challengeDuel: (opponent_tg_id: number, days = 3, stake = 0) =>
    request<{ ok: boolean; message?: string }>('/api/duels/challenge', { method: 'POST', body: JSON.stringify({ opponent_tg_id, days, stake }) }),
  acceptDuel: (id: number) => request<{ ok: boolean }>(`/api/duels/${id}/accept`, { method: 'POST' }),
  declineDuel: (id: number) => request<{ ok: boolean }>(`/api/duels/${id}/decline`, { method: 'POST' }),
  cancelDuel: (id: number) => request<{ ok: boolean }>(`/api/duels/${id}/cancel`, { method: 'POST' }),

  // Шахматы PvP
  chessMatches: () => request<ChessState[]>('/api/chess'),
  chessMatch: (id: number) => request<ChessState>(`/api/chess/${id}`),
  chessChallenge: (data: { opponent_tg_id: number; stake?: number; has_clock?: boolean; base_minutes?: number; increment_seconds?: number; color?: string }) =>
    request<{ ok: boolean; message?: string; notified?: boolean; match_id: number }>(
      '/api/chess/challenge', { method: 'POST', body: JSON.stringify(data) }),
  chessAccept: (id: number) => request<{ ok: boolean; match_id: number }>(`/api/chess/${id}/accept`, { method: 'POST' }),
  chessDecline: (id: number) => request<{ ok: boolean }>(`/api/chess/${id}/decline`, { method: 'POST' }),
  chessCancel: (id: number) => request<{ ok: boolean }>(`/api/chess/${id}/cancel`, { method: 'POST' }),
  chessMove: (id: number, uci: string, expected_ply?: number) => request<ChessState>(`/api/chess/${id}/move`, { method: 'POST', body: JSON.stringify({ uci, expected_ply }) }),
  chessResign: (id: number) => request<ChessState>(`/api/chess/${id}/resign`, { method: 'POST' }),
  chessDrawOffer: (id: number) => request<{ ok: boolean }>(`/api/chess/${id}/draw/offer`, { method: 'POST' }),
  chessDrawAccept: (id: number) => request<ChessState>(`/api/chess/${id}/draw/accept`, { method: 'POST' }),
  chessDrawDecline: (id: number) => request<{ ok: boolean }>(`/api/chess/${id}/draw/decline`, { method: 'POST' }),
  chessDrawClaim: (id: number, expected_ply: number, uci?: string) =>
    request<ChessState>(`/api/chess/${id}/draw/claim`, { method: 'POST', body: JSON.stringify({ expected_ply, uci }) }),
  chessBotResult: (result: 'win' | 'loss' | 'draw', level: number) =>
    request<{ ok: boolean }>('/api/chess/bot-result', { method: 'POST', body: JSON.stringify({ result, level }) }),
  chessStats: (period: 'day' | 'week' | 'month') =>
    request<{ period: string; since: string;
      rows: { tg_id: number; name: string; pvp_wins: number; pve_wins: number; total: number; pvp_games: number; pve_games: number }[];
      me: { tg_id: number; name: string; pvp_wins: number; pve_wins: number; total: number; pvp_games: number; pve_games: number };
    }>(`/api/chess/stats?period=${period}`),
  pinnedAchievements: () => request<PinnedAchievement[]>('/api/profile/pinned-achievements'),
  setPinnedAchievements: (keys: string[]) => request<{ ok: boolean }>('/api/profile/pinned-achievements', { method: 'PUT', body: JSON.stringify({ keys }) }),
  pinAchievement: (key: string) => request<{ ok: boolean }>(`/api/profile/pin-achievement/${key}`, { method: 'POST' }),
  unpinAchievement: (key: string) => request<{ ok: boolean }>(`/api/profile/pin-achievement/${key}`, { method: 'DELETE' }),

  // Admin
  adminProofs:  (status?: string) => request<AdminProof[]>(`/api/admin/proofs${status ? `?status=${status}` : ''}`),
  adminStats:   () => request<{ pending_proofs: number }>('/api/admin/stats'),
  adminDashboard: () => request<{
    students: number; dau: number; wau: number; churn_risk: number; avg_checkin_streak: number;
    funnel: { active_today: number; routine_today: number; chest_today: number };
    top_week: { tg_id: number; name: string; xp: number }[];
    activity_time?: { new_7d: number; new_30d: number; dau: number; wau: number; mau: number };
    economy?: { xp_earned_7d: number; coins_earned_7d: number; coins_spent_7d: number; top_xp_sources: { reason: string; xp: number }[] };
    features_7d?: { workouts: number; card_battles: number; quizzes: number; purchases: number; duels_active: number; measurements: number };
  }>('/api/admin/dashboard'),
  adminMeasureReport: (tgId: number) => request<{ ok: boolean }>(`/api/admin/measure-report/${tgId}`, { method: 'POST' }),
  adminTestPush: () => request<{ ok: boolean; status: number; miniapp_url?: string; response: string }>('/api/admin/test-push', { method: 'POST' }),
  adminAthleteSearch: (q: string) => request<{ tg_id: number; name: string; username: string | null; rank: string | null; total_xp: number; coins: number }[]>(`/api/admin/athlete-search?q=${encodeURIComponent(q)}`),
  adminAthlete: (tgId: number) => request<AthleteReport>(`/api/admin/athlete/${tgId}`),
  adminAthleteExport: (tgId: number) => request<{ ok: boolean }>(`/api/admin/athlete/${tgId}/export`, { method: 'POST' }),
  // Реферальный конкурс (кто сколько привёл по принятым чекам)
  referralContest: () => request<ReferralContestSummary>('/api/admin/referral-contest'),
  referralContestPeriod: (body: { start?: string | null; end?: string | null; clear?: boolean }) =>
    request<ReferralContestSummary>('/api/admin/referral-contest/period', { method: 'POST', body: JSON.stringify(body) }),
  referralContestExport: () => request<{ ok: boolean }>('/api/admin/referral-contest/export', { method: 'POST' }),
  adminTopMonth: () => request<{ month: string; top_coins: { tg_id: number; name: string; coins: number }[]; top_xp: { tg_id: number; name: string; xp: number }[]; popular_purchases: { type: string; count: number }[] }>('/api/admin/top-month'),
  // Игра «Крот» (админ)
  moleCurrent: () => request<{ active: boolean; game_id?: number; mole_id?: number; mole_name?: string; clues?: string[]; created_at?: string }>('/api/mole/current'),
  moleStart: (mole_id: number) => request<{ ok: boolean; game_id: number; mole_id: number; mole_name: string; clues: string[] }>('/api/mole/start', { method: 'POST', body: JSON.stringify({ mole_id }) }),
  moleResolve: (target: 'all' | 'mole', xp: number, coins: number) => request<{ ok: boolean; awarded: number; target: string }>('/api/mole/resolve', { method: 'POST', body: JSON.stringify({ target, xp, coins }) }),
  moleCancel: () => request<{ ok: boolean }>('/api/mole/cancel', { method: 'POST' }),
  // XP-аудит: поиск фарма
  xpTopWeek: (days = 7) => request<{ days: number; top: { tg_id: number; name: string; xp: number }[] }>(`/api/admin/xp-top-week?days=${days}`),
  xpAudit: (tgId: number, days = 7) => request<{ tg_id: number; name: string; days: number; total_xp: number; total_stored_xp: number; social_xp: number; workout_xp: number; unexplained: number; sources: { source: string; xp: number; count: number; origin: string }[] }>(`/api/admin/xp-audit/${tgId}?days=${days}`),
  xpUserSearch: (q: string) => request<{ tg_id: number; name: string; username: string | null; role: string | null; total_xp: number }[]>(`/api/admin/xp-user-search?q=${encodeURIComponent(q)}`),
  adminDeductXp: (tg_id: number, amount: number) => request<{ ok: boolean; deducted: number; new_total: number }>('/api/admin/deduct-xp', { method: 'POST', body: JSON.stringify({ tg_id, amount }) }),
  // Достижения: централизованный пересчёт (выдаёт заслуженные, возвращает новые)
  recomputeAchievements: () => request<{ ok: boolean; newly_awarded: { key: string; name: string; emoji: string; reward_xp: number; reward_coins: number }[] }>('/api/achievements/recompute', { method: 'POST' }),
  // Стронгмен: очередь замеров % жира на подтверждение тренером
  pendingBodyfat: () => request<{ id: number; student_id: number; name: string; date: string | null; body_fat: number; category: string; photo_file_id: string | null }[]>('/api/achievements/pending-bodyfat'),
  verifyBodyfat: (measurement_id: number) => request<{ ok: boolean; awarded_strongman: boolean }>('/api/achievements/verify-bodyfat', { method: 'POST', body: JSON.stringify({ measurement_id }) }),
  approveProof: (id: number) => request<{ ok: boolean; xp_added: number }>(`/api/admin/proofs/${id}/approve`, { method: 'POST' }),
  rejectProof:  (id: number, reason?: string) => request<{ ok: boolean }>(`/api/admin/proofs/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),
  // Скриншот заявки — возвращает blob-URL (нужен auth-заголовок, поэтому не <img src> напрямую)
  proofPhotoUrl: async (id: number): Promise<string> => {
    const res = await fetch(`${BASE}/api/admin/proofs/${id}/photo`, {
      headers: { 'X-Init-Data': getInitData() },
    });
    if (!res.ok) throw new Error('Не удалось загрузить скриншот');
    return URL.createObjectURL(await res.blob());
  },

  // Teams
  clubs:          () => request<any[]>('/api/team/clubs'),
  myClub:         () => request<any>('/api/team/mine'),
  createClub:     (name: string) => request<{ ok: boolean; club_id: number; name: string; coins: number }>('/api/team/create', { method: 'POST', body: JSON.stringify({ name }) }),
  teamRoles:      () => request<any[]>('/api/team/roles'),
  clubTasks:      () => request<{ tasks: { key: string; name: string; emoji: string; progress: number; target: number; complete: boolean; claimed: boolean; reward_coins: number }[]; week: string }>('/api/team/club-tasks'),
  clubTaskClaim:  (task_key: string) => request<{ ok: boolean; reward_coins: number; treasury: number }>('/api/team/club-tasks/claim', { method: 'POST', body: JSON.stringify({ task_key }) }),
  battleStake:    () => request<{ can_stake: boolean; is_boss: boolean; treasury: number; max_stake: number; battle: { id: number; title: string; faction: string } | null; stake: { amount: number; faction: string } | null; last_result: { amount: number; won: boolean } | null }>('/api/team/battle-stake'),
  placeBattleStake: (amount: number) => request<{ ok: boolean; treasury: number; amount: number; faction: string }>('/api/team/battle-stake', { method: 'POST', body: JSON.stringify({ amount }) }),
  // Club management (v2.2)
  updateClub:     (data: { name?: string; description?: string; status?: string; min_xp?: number; logo_photo_id?: string }) =>
    request<{ ok: boolean }>('/api/team/update', { method: 'POST', body: JSON.stringify(data) }),
  clubDeposit:    (amount: number) =>
    request<{ ok: boolean; treasury: number; coins_left: number }>('/api/team/treasury/deposit', { method: 'POST', body: JSON.stringify({ amount }) }),
  clubLogs:       () => request<{ id: number; action: string; action_label: string; actor_name: string; amount: number; comment: string | null; created_at: string }[]>('/api/team/logs'),
  clubMemberRole: (tgId: number, role: string) =>
    request<{ ok: boolean }>(`/api/team/members/${tgId}/role`, { method: 'POST', body: JSON.stringify({ role }) }),
  clubKick:       (tgId: number) => request<{ ok: boolean }>(`/api/team/members/${tgId}/kick`, { method: 'POST' }),
  clubLeave:      () => request<{ ok: boolean }>('/api/team/leave', { method: 'POST' }),
  clubDelete:     () => request<{ ok: boolean }>('/api/team/delete', { method: 'POST' }),
  clubAcceptContract: () => request<{ ok: boolean }>('/api/team/contract/accept', { method: 'POST' }),
  clubDeclineContract: () => request<{ ok: boolean }>('/api/team/contract/decline', { method: 'POST' }),
  teamPublicChallenge: (message: string) => request<{ ok: boolean }>('/api/team/public-challenge', { method: 'POST', body: JSON.stringify({ message }) }),
  teamBoard: () => request<{ open_clubs: { id: number; name: string; logo_photo_id: string | null; member_count: number; min_xp: number; description: string | null }[]; recent_transfers: { club: string; text: string; date: string | null }[] }>('/api/team/board'),
  clubTransfer:   (tgId: number) => request<{ ok: boolean }>(`/api/team/transfer-ownership/${tgId}`, { method: 'POST' }),
  clubContract:   (tgId: number, contract_type: 'free' | 'paid', monthly_coins: number, months: number) =>
    request<{ ok: boolean; message: string }>(`/api/team/members/${tgId}/contract`, {
      method: 'POST', body: JSON.stringify({ contract_type, monthly_coins, months }),
    }),
  clubPaySalaries: () =>
    request<{ ok: boolean; paid_count: number; total_paid: number; skipped_recent: number; delayed: number; treasury: number }>(
      '/api/team/salaries/pay', { method: 'POST' }),
  clubSetSalary:  (tgId: number, monthly_coins: number, reason: string) =>
    request<{ ok: boolean; is_raise: boolean; old_salary: number; new_salary: number }>(
      `/api/team/members/${tgId}/salary`, {
        method: 'POST', body: JSON.stringify({ monthly_coins, reason }),
      }),
  clubTitle:      (tgId: number, title: 'captain' | 'assistant' | null) =>
    request<{ ok: boolean }>(`/api/team/members/${tgId}/title`, { method: 'POST', body: JSON.stringify({ title }) }),
  // Клубный магазин (v2.4)
  clubShop: () => request<{
    catalog: { key: string; name: string; cost: number; desc: string }[];
    colors: string[]; emblems: string[]; treasury: number;
    current: { color: string | null; tag: string | null; emblem: string | null; extra_slots: number };
    max_extra_slots: number; is_owner: boolean;
  }>('/api/team/shop'),
  clubShopBuy: (item: string, value?: string) =>
    request<{ ok: boolean; treasury: number }>('/api/team/shop/buy', {
      method: 'POST', body: JSON.stringify({ item, value }),
    }),
  // Премиум-скидка на абонемент: обмен монет на рубли скидки (1000 ₳ = 100 ₽)
  premiumDiscounts: () => request<{
    coins: number; coins_per_100: number; step_rub: number; max_discount_rub: number; can_request: boolean; active_until: string | null;
    steps: { rub: number; coins: number }[];
    pending: { id: number; coins_spent: number; discount_rub: number } | null;
  }>('/api/premium/discounts'),
  premiumRequest: (discount_rub: number, request_id?: string) =>
    request<{ ok: boolean; id: number; coins_left: number }>('/api/premium/discounts/request', { method: 'POST', body: JSON.stringify({ discount_rub, request_id }) }),
  premiumMine: () => request<{ id: number; status: string; coins_spent: number; discount_rub: number; promo_code: string | null; created_at: string | null }[]>('/api/premium/discounts/mine'),
  premiumAdminList: () => request<{ id: number; user_id: number; username: string; discount_rub: number; coins_spent: number; status: string; promo_code: string | null; created_at: string | null }[]>('/api/premium/discounts/admin'),
  premiumAdminIssue: (id: number, promo_code: string) =>
    request<{ ok: boolean }>(`/api/premium/discounts/admin/${id}/issue`, { method: 'POST', body: JSON.stringify({ promo_code }) }),
  premiumAdminReject: (id: number) =>
    request<{ ok: boolean; refunded: number }>(`/api/premium/discounts/admin/${id}/reject`, { method: 'POST' }),
  // Зал легенд (10 000+ XP)
  legendsStatus: () => request<{ xp: number; threshold: number; unlocked: boolean; prize_claimed: boolean; prize_coins: number; chat_url: string; chat_available: boolean }>('/api/legends'),
  legendsClaim: () => request<{ ok: boolean; prize_coins: number; coins: number }>('/api/legends/claim', { method: 'POST' }),
  // Свободные агенты и трансферы (v2.4)
  freeAgents: (opts?: { q?: string; position?: string; min_ovr?: number; sort?: string }) => {
    const p = new URLSearchParams();
    if (opts?.q) p.set('q', opts.q);
    if (opts?.position) p.set('position', opts.position);
    if (opts?.min_ovr != null) p.set('min_ovr', String(opts.min_ovr));
    if (opts?.sort) p.set('sort', opts.sort);
    const qs = p.toString();
    return request<{ tg_id: number; profile_name: string; position: string | null; total_xp: number; ovr: number; value: number; streak_days: number; on_cooldown: boolean }[]>(
      `/api/team/free-agents${qs ? `?${qs}` : ''}`);
  },
  playersMarket: (q?: string) =>
    request<{ tg_id: number; profile_name: string; club_name: string; role_label: string; total_xp: number; ovr: number; buyout: number }[]>(
      `/api/team/players-market${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  invitePlayer: (tgId: number, role: string) =>
    request<{ ok: boolean; message: string }>(`/api/team/invite/${tgId}`, { method: 'POST', body: JSON.stringify({ role }) }),
  transferOffer: (tgId: number, role: string) =>
    request<{ ok: boolean; buyout: number; message: string }>(`/api/team/transfer-offer/${tgId}`, { method: 'POST', body: JSON.stringify({ role }) }),
  clubSpecialists: () => request<{
    catalog: { key: string; name: string; emoji: string; cost: number; boost_pct: number; req_level: number; desc: string; hired: boolean }[];
    hired_count: number; slots: number; level: number;
    total_boost_pct: number; max_boost_pct: number; treasury: number;
  }>('/api/team/specialists'),
  clubHireSpecialist: (key: string) =>
    request<{ ok: boolean; treasury: number }>('/api/team/specialists/hire', { method: 'POST', body: JSON.stringify({ key }) }),
  clubFireSpecialist: (key: string) =>
    request<{ ok: boolean }>('/api/team/specialists/fire', { method: 'POST', body: JSON.stringify({ key }) }),
  battleStatus:   () => request<{ has_active_battle: boolean; status: string | null; title: string | null }>('/api/team/battle-status'),
  applyToClub: (club_id: number, role: string) =>
    request<{ ok: boolean; message: string }>('/api/team/apply', {
      method: 'POST',
      body: JSON.stringify({ club_id, role }),
    }),
  // Клубные битвы «команда против команды»
  clubMatchOpponents: () => request<{
    my_team_ovr: number; is_owner: boolean; battles_left: number; daily_limit: number;
    opponents: { id: number; name: string; logo_photo_id: string | null; member_count: number; team_ovr: number }[];
  }>('/api/team/club-match/opponents'),
  clubMatchPlay: (opponentId: number) => request<{
    ok: boolean; result: string; score_a: number; score_b: number;
    my_team_ovr: number; opp_team_ovr: number; opp_name: string;
    reward: number; treasury: number; battles_left: number;
  }>(`/api/team/club-match/${opponentId}`, { method: 'POST' }),
  clubMatchHistory: () => request<{ matches: {
    id: number; opp_name: string; my_goals: number; opp_goals: number;
    result: string; reward: number; is_initiator: boolean; created_at: string | null;
  }[] }>('/api/team/club-match/history'),
  // Объявления клуба
  clubAnnouncements: () => request<{ can_post: boolean; announcements: {
    id: number; text: string; author: string; created_at: string | null;
    reactions?: { key: string; count: number; mine: boolean }[];
  }[] }>('/api/team/announcements'),
  // стикер-реакция на объявление клуба (стикеры — из наборов магазина)
  clubReact: (id: number, sticker_key: string) =>
    request<{ ok: boolean; mine: boolean; reactions: { key: string; count: number; mine: boolean }[] }>(`/api/team/announcements/${id}/react`, { method: 'POST', body: JSON.stringify({ sticker_key }) }),
  clubPostAnnouncement: (text: string) =>
    request<{ ok: boolean }>('/api/team/announcements', { method: 'POST', body: JSON.stringify({ text }) }),
  clubDeleteAnnouncement: (id: number) =>
    request<{ ok: boolean }>(`/api/team/announcements/${id}`, { method: 'DELETE' }),
  // Клубный чат
  clubChat: (afterId = 0) => request<{ messages: {
    id: number; author_id: number; author: string; is_me: boolean; text: string; created_at: string | null;
  }[] }>(`/api/team/chat${afterId ? `?after_id=${afterId}` : ''}`),
  clubChatSend: (text: string) =>
    request<{ ok: boolean; id: number }>('/api/team/chat', { method: 'POST', body: JSON.stringify({ text }) }),
  clubChatDelete: (id: number) =>
    request<{ ok: boolean }>(`/api/team/chat/${id}`, { method: 'DELETE' }),
  // Ежедневная рутина (v3.0)
  routineToday: () => request<RoutineToday>('/api/routine/today'),
  routineToggle: (task_key: string, done: boolean) =>
    request<RoutineUpdate & { ok: boolean; task_key: string; done: boolean }>(
      '/api/routine/toggle', { method: 'POST', body: JSON.stringify({ task_key, done }) }),
  routineAddCustom: (block: string, label: string, kind = 'manual', unit = '') =>
    request<{ ok: boolean; id: number; block: string; label: string }>(
      '/api/routine/custom', { method: 'POST', body: JSON.stringify({ block, label, kind, unit }) }),
  routineEditCustom: (id: number, body: { block: string; label: string; kind: string; unit: string }) =>
    request<{ ok: boolean }>(`/api/routine/custom/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  routineDeleteCustom: (id: number) =>
    request<{ ok: boolean }>(`/api/routine/custom/${id}`, { method: 'DELETE' }),
  routineHideItem: (key: string) =>
    request<{ ok: boolean }>('/api/routine/item/hide', { method: 'POST', body: JSON.stringify({ key }) }),
  routineShowItem: (key: string) =>
    request<{ ok: boolean }>('/api/routine/item/show', { method: 'POST', body: JSON.stringify({ key }) }),
  routineReorder: (block: string, keys: string[]) =>
    request<{ ok: boolean }>('/api/routine/reorder', { method: 'POST', body: JSON.stringify({ block, keys }) }),
  routineResetLayout: () =>
    request<{ ok: boolean }>('/api/routine/reset-layout', { method: 'POST' }),
  routineClaimChest: () =>
    request<RoutineChest>('/api/routine/claim-chest', { method: 'POST' }),
  routineFreeChest: () =>
    request<RoutineChest>('/api/routine/free-chest', { method: 'POST' }),
  routineAchievements: () => request<{
    current_streak: number; best_streak: number; total_days: number; unlocked_count: number;
    achievements: { key: string; title: string; desc: string; unlocked: boolean; progress: number; target: number }[];
  }>('/api/routine/achievements'),
  routineSpecialPrizes: () =>
    request<{ id: number; user_id: number; name: string; prize_key: string; prize_label: string; status: string; created_at: string }[]>('/api/routine/admin/special-prizes'),
  routineSpecialPrizeDone: (id: number) =>
    request<{ ok: boolean }>(`/api/routine/admin/special-prizes/${id}/done`, { method: 'POST' }),
  lmStatus: () => request<{ unlocked: boolean; price: number; coins: number }>('/api/live-measure/status'),
  lmUnlock: () => request<{ ok: boolean; unlocked: boolean; coins: number }>('/api/live-measure/unlock', { method: 'POST' }),
  lmSave: (body: { exercise: string; reps: number; good_reps: number; bad_reps: number; duration_sec: number; quality: number; grade: string; detail?: any }) =>
    request<{ ok: boolean }>('/api/live-measure/save', { method: 'POST', body: JSON.stringify(body) }),
  lmTrainerRecent: (limit = 40) =>
    request<any[]>(`/api/live-measure/trainer/recent?limit=${limit}`),
  lmTrainerAthlete: (userId: number, limit = 20) =>
    request<{ user_id: number; name: string; sessions: any[] }>(`/api/live-measure/trainer/athlete/${userId}?limit=${limit}`),
  lmHistory: () => request<{ id: number; exercise: string; reps: number; good_reps: number; bad_reps: number; duration_sec: number; quality: number; grade: string; created_at: string }[]>('/api/live-measure/history'),
  lmRecords: () => request<Record<string, number>>('/api/live-measure/records'),
  lmProgress: (exercise: string) => request<{ value: number; quality: number; grade: string; created_at: string }[]>(`/api/live-measure/progress/${exercise}`),
  lmPrices: () => request<{ prices: Record<string, number>; coins: number; free_available: boolean }>('/api/live-measure/prices'),
  lmCharge: (kind: string) => request<{ ok: boolean; price: number; free: boolean; coins: number }>('/api/live-measure/charge', { method: 'POST', body: JSON.stringify({ kind }) }),
  lmMobilityIndex: () => request<{ index: number | null; done: number; total: number; tests: { key: string; best: number; score: number }[] }>('/api/live-measure/mobility-index'),
  lmWeekly: () => request<{ goal: number; this_week: number; last_week: number }>('/api/live-measure/weekly'),
  lmMobilityTrend: (period: 'week' | 'month') => request<{ period: string; points: { label: string; index: number }[] }>(`/api/live-measure/mobility-trend?period=${period}`),
  lmShare: (image: string, caption?: string) => request<{ ok: boolean }>('/api/live-measure/share', { method: 'POST', body: JSON.stringify({ image, caption }) }),
  // ASA Combine: атлетический рейтинг из лучших замеров + буст к карточным боям
  lmCombine: () => request<{
    score: number; boost_pct: number; boost_max_pct: number; done: number; total: number;
    items: { key: string; label: string; emoji: string; target: number; unit: string; best: number | null; score: number; done: boolean }[];
  }>('/api/live-measure/combine'),
  // База клуба: интерактивная карта зданий (прокачка из казны)
  clubBase: () => request<{
    treasury: number; can_upgrade: boolean; club_name?: string; club_color?: string | null;
    battle_boost_pct?: number; battle_boost_max_pct?: number;
    buildings: { key: string; name: string; emoji: string; desc: string; bonus: string; level: number; max: number; next_cost: number | null }[];
  }>('/api/team/base'),
  clubBaseUpgrade: (building: string) =>
    request<{ ok: boolean; level: number; treasury: number }>('/api/team/base/upgrade', { method: 'POST', body: JSON.stringify({ building }) }),
  // Тотализатор: события и ставки
  predictions: () => request<{
    open: any[]; past: any[]; coins: number; is_staff: boolean; min_bet: number; max_bet: number;
  }>('/api/predictions'),
  predictionBet: (event_id: number, option: string, amount: number) =>
    request<{ ok: boolean; coins: number }>('/api/predictions/bet', { method: 'POST', body: JSON.stringify({ event_id, option, amount }) }),
  predictionCreate: (title: string, options: string[], hours: number) =>
    request<{ ok: boolean }>('/api/predictions/create', { method: 'POST', body: JSON.stringify({ title, options, hours }) }),
  predictionSettle: (event_id: number, result: string | null) =>
    request<{ ok: boolean }>('/api/predictions/settle', { method: 'POST', body: JSON.stringify({ event_id, result }) }),
  // Менторская программа (приглашение требует согласия атлета)
  mentorship: () => request<{
    can_mentor: boolean; mentor_min_xp: number; max_students: number; my_xp: number;
    students: { tg_id: number; name: string; xp: number; milestones: { xp: number; mentor_reward: number; student_reward: number; reached: boolean; claimed: boolean }[] }[];
    pending_sent: { tg_id: number; name: string }[];
    candidates: { tg_id: number; name: string; xp: number }[];
    my_mentor: { mentor_id: number; name: string; since: string } | null;
    incoming_invite: { mentor_id: number; name: string; since: string } | null;
    coins: number;
  }>('/api/mentorship'),
  mentorshipInvite: (student_id: number) =>
    request<{ ok: boolean; message: string }>('/api/mentorship/invite', { method: 'POST', body: JSON.stringify({ student_id }) }),
  mentorshipRespond: (accept: boolean) =>
    request<{ ok: boolean; accepted: boolean }>('/api/mentorship/respond', { method: 'POST', body: JSON.stringify({ accept }) }),
  mentorshipClaim: (student_id: number, milestone: number) =>
    request<{ ok: boolean; mentor_reward: number; coins: number }>('/api/mentorship/claim', { method: 'POST', body: JSON.stringify({ student_id, milestone }) }),
  // Путь игрока
  career: () => request<{
    chapters: { title: string; emoji: string; stages: { key: string; title: string; desc: string; reward: number; boss: boolean; claimed: boolean; done: boolean; claimable: boolean; locked: boolean; progress: number; target: number }[] }[];
    claimed: number; total: number; coins: number;
  }>('/api/career'),
  careerClaim: (key: string) =>
    request<{ ok: boolean; reward: number; coins: number }>(`/api/career/claim/${key}`, { method: 'POST' }),
  // «Разборы»: разбор броска / штанги по видео (анализ на телефоне, журнал и комментарий тренера на сервере)
  reviews: () => request<{ items: VideoReview[]; kinds: Record<string, string>; xp: number; coins: number }>('/api/reviews'),
  reviewSave: (body: { kind: string; title?: string; score: number; metrics: Record<string, unknown>; tips: string[]; frame?: string | null; weight_kg?: number | null }) =>
    request<{ ok: boolean; review: VideoReview; xp: number; coins: number }>('/api/reviews', { method: 'POST', body: JSON.stringify(body) }),
  reviewSend: async (id: number, file: File): Promise<{ ok: boolean; sent: number }> => {
    const fd = new FormData();
    fd.append('video', file, file.name || 'review.mp4');
    const res = await fetch(`${BASE}/api/reviews/${id}/send`, { method: 'POST', headers: { 'X-Init-Data': getInitData() }, body: fd });
    if (!res.ok) { const err = await res.json().catch(() => ({ detail: res.statusText })); throw new Error(_errMessage(err?.detail, res.status)); }
    return res.json();
  },
  reviewQueue: () => request<{ items: (VideoReview & { athlete: string; user_id: number })[] }>('/api/reviews/queue'),
  reviewComment: (id: number, text: string) => request<{ ok: boolean; review: VideoReview }>(`/api/reviews/${id}/comment`, { method: 'POST', body: JSON.stringify({ text }) }),
  // Запись подхода со штангой (видео с вшитым оверлеем) → бот пришлёт видео в чат
  lmBarbellRecord: async (blob: Blob, caption: string, toTrainer = false): Promise<{ ok: boolean; sent_to_trainers?: number }> => {
    const fd = new FormData();
    const ext = (blob.type.includes('mp4') ? 'mp4' : 'webm');
    fd.append('video', blob, `measure.${ext}`);
    fd.append('caption', caption);
    fd.append('to_trainer', toTrainer ? 'true' : 'false');
    const res = await fetch(`${BASE}/api/live-measure/barbell-record`, {
      method: 'POST',
      headers: { 'X-Init-Data': getInitData() },  // без Content-Type — boundary выставит браузер
      body: fd,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail ?? 'Не удалось отправить видео');
    }
    return res.json();
  },
  routineSaveMetric: (metric: string, value: number) =>
    request<RoutineUpdate & { ok: boolean; metric: string; value: number }>(
      '/api/routine/metric', { method: 'POST', body: JSON.stringify({ metric, value }) }),
  routineMetricHistory: (metric: string) =>
    request<{ date: string; value: number }[]>(`/api/routine/metric-history/${metric}?limit=0`),

  // ── Карточная игра (Ultimate Team) ──
  cgCollection: () => request<{ coins: number; cards: CardInfo[] }>('/api/cardgame/collection'),
  cgCatalog: () => request<CardInfo[]>('/api/cardgame/catalog'),
  cgPacks: () => request<{ key: string; name: string; price: number; base_price?: number; surge?: boolean; n: number; weights: Record<string, number> }[]>('/api/cardgame/packs'),
  cgEnergy: () => request<{ energy: number; energy_max: number; regen_minutes: number; next_energy_at: string | null }>('/api/cardgame/energy'),
  cgBuy: (card_id: number) => request<{ ok: boolean; coins: number; card: CardInfo }>('/api/cardgame/buy', { method: 'POST', body: JSON.stringify({ card_id }) }),
  cgOpenPack: (pack_key: string) => request<{ ok: boolean; coins: number; cards: CardInfo[] }>('/api/cardgame/packs/open', { method: 'POST', body: JSON.stringify({ pack_key }) }),
  cgCraftInfo: () => request<{ cost: number; recipes: { from: string; to: string; cost: number; available: number; can: boolean }[] }>('/api/cardgame/craft/info'),
  cgCraft: (rarity: string) => request<{ ok: boolean; card: CardInfo; is_new: boolean; from: string; to: string }>('/api/cardgame/craft', { method: 'POST', body: JSON.stringify({ rarity }) }),
  cgSquad: () => request<CardSquadView>('/api/cardgame/squad'),
  cgSetSquad: (slots: Record<string, number | null>) => request<{ ok: boolean; strength: SquadStrength; ready: boolean }>('/api/cardgame/squad', { method: 'POST', body: JSON.stringify({ slots }) }),
  cgAutoSquad: () => request<CardSquadView>('/api/cardgame/squad/auto', { method: 'POST' }),
  cgSetTactic: (tactic: string) => request<CardSquadView>('/api/cardgame/squad/tactic', { method: 'POST', body: JSON.stringify({ tactic }) }),
  cgBattle: (mode: 'pve' | 'pvp', difficulty: 'easy' | 'medium' | 'hard' = 'medium', risk = false) =>
    request<CardBattleResult>('/api/cardgame/battle', { method: 'POST', body: JSON.stringify({ mode, difficulty, risk }) }),
  cgBattlePreview: (mode: 'pve' | 'pvp', difficulty: 'easy' | 'medium' | 'hard' = 'medium') =>
    request<BattlePreview>('/api/cardgame/battle/preview', { method: 'POST', body: JSON.stringify({ mode, difficulty }) }),
  cgHistory: () => request<CardBattleHistory[]>('/api/cardgame/history'),
  // Колесо фортуны
  wheelStatus: () => request<{
    prizes: { key: string; label: string; glyph: string; type: string; color: string }[];
    free_available: boolean; next_free_at: string | null; spin_cost: number; coins: number;
  }>('/api/wheel/status'),
  wheelSpin: () => request<{
    ok: boolean; prize_index: number; prize: { key: string; label: string; glyph: string; type: string };
    reward_text: string; reward_coins: number; card_drop: { id: number; name: string; rating: number; rarity: string } | null;
    was_paid: boolean; coins: number; free_available: boolean; next_free_at: string | null; spin_cost: number;
  }>('/api/wheel/spin', { method: 'POST', body: JSON.stringify({}) }),
  cgPvpLeaderboard: () => request<{ tg_id: number; name: string; wins: number; losses: number; draws: number; played: number; winrate: number }[]>('/api/cardgame/pvp-leaderboard'),
  cgAchievements: () => request<{ key: string; name: string; desc: string; done: boolean; progress: string }[]>('/api/cardgame/achievements'),
  // ── Обмен картами (P2P) ──
  ctAthletes: (q: string) => request<{ tg_id: number; name: string }[]>(`/api/cardtrade/athletes?q=${encodeURIComponent(q)}`),
  ctCollection: (targetId: number) => request<{ id: number; name: string; rating: number; rarity: string; position: string; photo_url: string | null; limited: boolean; count: number }[]>(`/api/cardtrade/collection/${targetId}`),
  ctMyCards: () => request<{ id: number; name: string; rating: number; rarity: string; position: string; photo_url: string | null; limited: boolean; count: number }[]>('/api/cardtrade/my-collection'),
  ctCreate: (body: { to_user_id: number; offer_card_ids: number[]; request_card_ids: number[]; offer_coins: number; request_coins: number }) =>
    request<{ ok: boolean; trade_id: number }>('/api/cardtrade/create', { method: 'POST', body: JSON.stringify(body) }),
  ctList: () => request<{ incoming: TradeDetail[]; outgoing: TradeDetail[] }>('/api/cardtrade/list'),
  ctAccept: (id: number) => request<{ ok: boolean }>(`/api/cardtrade/${id}/accept`, { method: 'POST' }),
  ctCancel: (id: number) => request<{ ok: boolean }>(`/api/cardtrade/${id}/cancel`, { method: 'POST' }),
  cgLeagueStandings: () => request<{
    season: string; days_left: number;
    divisions: { name: string; emoji: string; min: number }[];
    my: { rank: number | null; points: number; division: string; emoji: string; next_name: string | null; to_next: number; wins: number; losses: number; draws: number };
    standings: { rank: number; tg_id: number; name: string; points: number; division: string; emoji: string; wins: number; losses: number; draws: number; is_me: boolean }[];
    prev_champions: { rank: number; name: string; points: number; division: string; reward: number }[];
    season_rewards: Record<string, number>;
  }>('/api/cardgame/league/standings'),
  cgCupStatus: () => request<{
    runs_left: number; daily_limit: number; titles: number; ready: boolean; win_bonus: number;
    rounds: { name: string; reward: number }[];
  }>('/api/cardgame/cup/status'),
  cgPlayCup: () => request<{
    ok: boolean; rounds_won: number; won_cup: boolean; reward_coins: number; win_bonus: number;
    coins: number; card_drop: CardInfo | null; runs_left: number;
    rounds: { name: string; opponent_name: string; opp_ovr: number; my_score: number; opp_score: number; win: boolean; reward: number }[];
  }>('/api/cardgame/cup', { method: 'POST' }),
  cgSell: (card_id: number) => request<{ ok: boolean; coins: number; earned: number; count: number }>('/api/cardgame/sell', { method: 'POST', body: JSON.stringify({ card_id }) }),
  cgUpgradeCard: (card_id: number) => request<{ ok: boolean; level: number; max_level: number; eff_rating: number; coins: number; count: number }>('/api/cardgame/card/upgrade', { method: 'POST', body: JSON.stringify({ card_id }) }),
  cgCareer: () => request<{ stage: number; opponent_name: string; opponent_ovr: number; my_ovr: number; reward_coins: number; energy: number; energy_max: number; next_energy_at: string | null; ready: boolean }>('/api/cardgame/career'),
  cgCareerPlay: () => request<{ ok: boolean; result: 'win' | 'loss' | 'draw'; my_score: number; opp_score: number; my_ovr: number; opp_ovr: number; opponent_name: string; advanced: boolean; stage: number; reward_coins: number; coins: number; card_drop: CardInfo | null; energy: number; next_energy_at: string | null; win_chance?: number; breakdown?: BattleBreakdown }>('/api/cardgame/career/play', { method: 'POST' }),
  cgSets: () => request<{ key: string; name: string; type: string; owned: number; need: number; complete: boolean; claimed: boolean; reward_coins: number }[]>('/api/cardgame/sets'),
  cgClaimSet: (set_key: string) => request<{ ok: boolean; reward_coins: number; coins: number }>('/api/cardgame/sets/claim', { method: 'POST', body: JSON.stringify({ set_key }) }),
  cgSellDuplicates: () => request<{ ok: boolean; earned: number; sold: number; coins: number | null }>('/api/cardgame/sell-duplicates', { method: 'POST' }),
  cgStarter: () => request<{ available: boolean; claimed: boolean }>('/api/cardgame/starter'),
  cgStarterClaim: () => request<{ ok: boolean; cards: CardInfo[] }>('/api/cardgame/starter/claim', { method: 'POST' }),
  cgCoachBoosts: () => request<{ key: string; name: string; desc: string }[]>('/api/cardgame/coach-boosts'),
  cgCountries: () => request<{ code: string; name: string }[]>('/api/cardgame/countries'),
  // admin
  cgAdminList: () => request<(CardInfo & { pack_weight: number; is_active: boolean })[]>('/api/cardgame/admin/cards'),
  cgAdminCreate: (body: CardCreateBody) => request<{ ok: boolean; card: CardInfo }>('/api/cardgame/admin/cards', { method: 'POST', body: JSON.stringify(body) }),
  cgAdminEdit: (id: number, body: CardCreateBody & { is_active?: boolean }) => request<{ ok: boolean; card: CardInfo }>(`/api/cardgame/admin/cards/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  cgAdminDelete: (id: number) => request<{ ok: boolean }>(`/api/cardgame/admin/cards/${id}`, { method: 'DELETE' }),
  cgAdminImport: (csv: string) => request<{ ok: boolean; created: number; errors: string[] }>('/api/cardgame/admin/import', { method: 'POST', body: JSON.stringify({ csv }) }),
};

// ── Card game types ──
export interface CardInfo {
  id: number; name: string; position: string; slot_pos?: string | null; rating: number;
  rarity: string; rarity_label: string; photo_url: string | null; price_coins: number; count?: number;
  boost?: string | null; boost_name?: string | null; boost_desc?: string | null;
  nationality?: string | null; nationality_name?: string | null;
  duplicate?: boolean; refund?: number; sell_price?: number;
  level?: number; max_level?: number; eff_rating?: number; fatigue?: number; disqualified?: boolean;
  upgrade?: { dupes: number; coins: number; have_dupes: number; can: boolean };
}
export interface SquadStrength { attack: number; defense: number; goalie: number; ovr: number; filled: number; skaters: number; has_gk: boolean; has_coach?: boolean; coach_name?: string | null; chem_pct?: number; chem_country?: string | null; chem_lines?: number; }
export interface CardSquadView {
  slots: { key: string; label: string; pos: string; dpos?: string; card: CardInfo | null }[];
  strength: SquadStrength; ready: boolean;
  tactic?: string; tactics?: { key: string; name: string; desc: string }[];
}
export interface BattleBreakdown {
  my: { ovr: number; attack: number; defense: number; goalie: number;
        tactic: string; tactic_name: string; chem_pct: number;
        has_coach: boolean; coach_name: string | null };
  opp: { ovr: number; attack: number; defense: number; goalie: number };
  athletic_boost_pct: number; win_chance: number;
}
export interface BattlePreview {
  ready: boolean; detail?: string; mode?: string; opponent_label?: string;
  my_ovr?: number; opp_ovr?: number; win_chance?: number; athletic_boost_pct?: number;
  tactic?: string; tactic_name?: string;
  my?: { attack: number; defense: number; goalie: number };
}
export interface CardBattleResult {
  ok: boolean; mode: string; result: 'win' | 'loss' | 'draw';
  my_score: number; opp_score: number; my_ovr: number; opp_ovr: number;
  opponent_name: string; reward_coins: number; coins: number; card_drop: CardInfo | null;
  opponent_is_ai?: boolean; note?: string | null; coin_capped?: boolean;
  energy?: number; energy_max?: number; next_energy_at?: string | null;
  risk?: boolean; risk_dq?: string | null;
  win_chance?: number; breakdown?: BattleBreakdown;
}
export interface CardBattleHistory {
  id: number; mode: string; opponent_name: string; my_score: number; opp_score: number;
  result: string; my_ovr: number; opp_ovr: number; reward_coins: number; created_at: string;
}
export interface CardCreateBody {
  name: string; position: string; slot_pos?: string | null; rating: number; rarity: string;
  photo_url?: string | null; price_coins: number; pack_weight: number; boost?: string | null; nationality?: string | null;
}

// ── Routine types (v3.0) ────────────────────────────────────────────────────
export interface RoutineTask {
  key: string; label: string; done: boolean;
  required?: boolean;
  confirm: 'manual' | 'auto' | 'tracker'; action?: string | null;
  hint?: string | null; value?: number | null;
  custom?: boolean; custom_id?: number;
  kind?: 'manual' | 'number' | 'scale'; unit?: string;
}
export interface RoutineBlock {
  key: string; title: string; emoji: string; window_label: string; focus?: string | null;
  state: 'upcoming' | 'active' | 'passed';
  complete: boolean; done_count: number; total: number; tasks: RoutineTask[];
}
export interface RoutineToday {
  date: string; msk_time: string; active_block: string | null;
  blocks: RoutineBlock[]; blocks_done: number; total_blocks: number;
  done_tasks?: number; total_tasks?: number; pct?: number; unlock_pct?: number;
  free_chest_available?: boolean;
  chest_claimed: boolean; chest_available: boolean; streak?: number;
  hidden_items?: { key: string; label: string; block: string }[];
}
export type RoutineUpdate = Pick<RoutineToday, 'blocks' | 'blocks_done' | 'total_blocks'>
  & Partial<Pick<RoutineToday, 'pct' | 'done_tasks' | 'total_tasks' | 'chest_available'>>;
export interface RoutineChest {
  ok: boolean; pct?: number; band?: string;
  prize_key: string; prize_tier: string; prize_label: string; prize_emoji: string;
  coins_gained: number; xp_gained: number; coins_total: number;
  streak?: number; streak_bonus?: number;
  special?: { key: string; label: string } | null;
}

export interface AthleteReport {
  tg_id: number; name: string; username: string | null; role: string;
  rank: string | null; joined_at: string | null;
  age: number | null; height: number | null; weight: number | null;
  position: string | null; team: string | null;
  total_xp: number; social_xp: number; workout_xp: number; coins: number;
  today: { xp_earned: number; coins_earned: number };
  month: { xp_earned: number; coins_earned: number; coins_spent: number };
  active_days: number; active_days_month: number;
  purchases_by_type: { type: string; count: number; spent: number }[];
  routine: { days_done: number; chest_claims: number; avg_chest_pct: number; current_streak: number };
  metrics: { weight: number | null; sleep: number | null; feelings: number | null };
  usage: { measures: number; duels: number; card_battles: number; purchases: number };
  recent_measures?: { exercise: string | null; reps: number; good_reps: number; duration_sec: number; quality: number; grade: string | null; date: string | null }[];
  unlocks: string[];
}

export type MembershipInfo = { member: boolean; enforced: boolean; join_url: string | null; free: string[] };
export const membershipApi = {
  get: () => request<MembershipInfo>('/api/membership'),
  refresh: () => request<MembershipInfo>('/api/membership/refresh', { method: 'POST' }),
  /** Воронка: 'shown' — экран показан, 'click' — нажата кнопка «Купить подписку». */
  paywall: (event: 'shown' | 'click') => request<{ ok: boolean }>('/api/membership/paywall', { method: 'POST', body: JSON.stringify({ event }) }),
  /** Для админа: воронка из приложения. */
  stats: () => request<MembershipStats>('/api/membership/stats'),
};

export type MembershipStats = { shown_users: number; clicked_users: number; converted_users: number; converted_last_30d: number; click_pct: number; conversion_pct: number };

export type ReferralInfo = { link: string; reward: number; invited: number; subscribed: number; crystals_earned: number };
export const referralApi = {
  get: () => request<ReferralInfo>('/api/referral'),
};

export type FriendBrief = { tg_id: number; name: string; username: string | null; photo: string | null; rank: string | null };
export type FriendsOverview = { friends: FriendBrief[]; incoming: FriendBrief[]; outgoing: FriendBrief[]; gift: { can_send: boolean; cases: Record<string, number> } };
export type CosmeticsWorn = { background: string | null; frame: string | null; emoji_pack: string | null; emoji: string[] };
export type CosmeticItem = { key: string; kind: 'background' | 'frame' | 'emoji'; title: string; coins: number; crystals: number; owned: boolean; emoji: string[] };
export type CosmeticsState = { coins: number; crystals: number; worn: CosmeticsWorn; items: CosmeticItem[] };
function uuid4(): string {
  return crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => { const r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3) | 8).toString(16); });
}
export type FriendlySide = { tg_id: number; name: string; owner: string; crest: { logo?: string | null; color1_hex?: string; color2_hex?: string }; strength: { attack: number; defense: number; goalie: number } };
export type FriendlyPreview = { me: FriendlySide; friend: FriendlySide; left: number };

// ---- «Раздевалка»: the club's 3D locker room and the kit designer (/api/hockey/locker) ----
export type LockerRoomKind = 'classic' | 'retro' | 'modern' | 'ice' | 'nhl';
export type LockerRoomInfo = { id: LockerRoomKind; name: string; price: number; about: string; owned: boolean };
export type LockerPlace = 'floor' | 'wall' | 'ceiling';
export type LockerItem = {
  id: string; name: string; category: string; place: LockerPlace | 'finish'; w: number; d: number; comfort: number; max_level: number;
  colorable: boolean; price: number; crystals: number; upgrades: { level: number; price: number; crystals: number }[]; new: boolean;
  /** copies bought (placed or stored); for a floor finish: whether it is owned */
  count: number; owned: boolean;
  /** house things: the rooms they suit (the shop shows them first) and whether it is a rug lying under the furniture */
  rooms?: HouseRoomId[]; flat?: boolean;
};
export type LockerLookSlot = 'wall' | 'ceiling' | 'light';
export type LockerLook = { id: string; slot: LockerLookSlot; name: string; price: number; crystals: number; about: string; owned: boolean };
export type LockerPlacedRow = import('../components/locker/lockerTypes').LockerPlaced;
export type LockerKitOption = { id: string; name: string; kind: 'template' | 'finish' | 'color'; piece: string | null; price: number; crystals: number; ref: string; owned: boolean };
export type LockerClub = { created: boolean; name: string; emblem: string; crest: string; color1: string; color2: string; color1_hex: string; color2_hex: string };
export type LockerComfort = { comfort: number; comfort_next: number | null; regen_bonus: number };
export type LockerState = LockerComfort & {
  room: {
    kind: LockerRoomKind; owned: LockerRoomKind[]; catalog: (LockerRoomInfo & { comfort: number })[];
    size_level: number; max_size_level: number; w: number; d: number; wall_color: string; floor_item: string;
    sizes: { level: number; w: number; d: number; price: number; crystals?: number; name?: string }[];
    /** round 7: the look in each slot ('' = the style's own) and every look there is */
    wall_finish?: string; ceiling?: string; light?: string;
    looks?: LockerLook[]; look_slots?: { id: LockerLookSlot; title: string }[];
  };
  /** round 7: how many free things this very request added to a room from before it */
  room7_given?: number; starter_given?: number;
  placed: LockerPlacedRow[];
  sizes: Record<string, { w: number; d: number; place: LockerPlace; flat?: boolean }>;
  comfort_steps: { comfort: number; regen: number }[];
  comfort_parts: { items: number; style: number; size: number };
  categories: { id: string; title: string }[];
  places: Record<string, string>;
  colors: { id: string; hex: string; name: string }[];
  catalog: LockerItem[];
  kit: import('../components/locker/kitTemplates').KitDesign;
  kit_rules: import('../components/locker/kitTemplates').KitRules;
  kit_options: LockerKitOption[];
  club: LockerClub;
  player: { number: number; name: string };
  coins: number; crystals: number;
};
type Balances = { coins: number; crystals: number };
export type LockerSpot = { cx: number; cz: number; rot: number; wall: import('../components/locker/lockerTypes').LockerWall | null };
type LockerDone<T> = Balances & LockerComfort & { ok: boolean } & T;
const lkPost = <T,>(path: string, body?: unknown) =>
  request<LockerDone<T>>(`/api/hockey/locker${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) });
export const lockerApi = {
  get: () => request<LockerState>('/api/hockey/locker'),
  /** the room style: buys it first when not owned */
  room: (kind: LockerRoomKind) => lkPost<{ price: number; kind: LockerRoomKind; owned: LockerRoomKind[] }>('/room', { kind }),
  /** the next room size */
  size: (to_level?: number) => lkPost<{ price: number; crystals_paid?: number; size_level: number; w: number; d: number }>('/room/size', to_level ? { to_level } : {}),
  /** a wall finish, a ceiling or a light of the room (bought first when not owned); '' = the style's own */
  look: (slot: LockerLookSlot, id: string) => lkPost<{ slot: LockerLookSlot; id: string; price: number; crystals_paid: number }>('/room/look', { slot, id }),
  wall: (color: string) => lkPost<{ wall_color: string }>('/room/wall', { color }),
  /** a floor finish (bought first when not owned); '' = the style's own floor */
  floor: (item_id: string) => lkPost<{ floor_item: string; price: number; crystals_paid: number }>('/room/floor', { item_id }),
  /** buys one more copy: at the spot, or into storage without one */
  placeBuy: (item_id: string, spot: LockerSpot | null, color = '', space?: string) =>
    lkPost<{ placed: LockerPlacedRow; price: number; crystals_paid: number }>('/place/buy', { item_id, color, ...(spot ?? {}), ...(space ? { space } : {}) }),
  /** `space`: another room of the house to move a house thing to (omitted = where it is) */
  move: (id: number, spot: LockerSpot, space?: string) => lkPost<{ placed: LockerPlacedRow }>(`/place/${id}/move`, { ...spot, ...(space ? { space } : {}) }),
  store: (id: number) => lkPost<{ placed: LockerPlacedRow }>(`/place/${id}/store`),
  sell: (id: number) => lkPost<{ refund: number; sold: number }>(`/place/${id}/sell`),
  upgrade: (id: number) => lkPost<{ placed: LockerPlacedRow; price: number; crystals_paid: number }>(`/place/${id}/upgrade`),
  color: (id: number, color: string) => lkPost<{ placed: LockerPlacedRow }>(`/place/${id}/color`, { color }),
  buyOption: (option_id: string) => request<Balances & { ok: boolean; owned: boolean; already: boolean; price: number; crystals_paid?: number }>(
    '/api/hockey/locker/buy-option', { method: 'POST', body: JSON.stringify({ option_id }) }),
  saveKit: (design: import('../components/locker/kitTemplates').KitDesign) =>
    request<{ ok: boolean; kit: import('../components/locker/kitTemplates').KitDesign }>('/api/hockey/locker/kit', { method: 'PUT', body: JSON.stringify({ design }) }),
};

// ---- «Дом»: the club owner's house as six rooms built like the locker room (/api/hockey/locker/house) ----
export type HouseRoomId = 'living' | 'kitchen' | 'bedroom' | 'bath' | 'study' | 'playroom';
export type HouseRoomRow = { id: HouseRoomId; space: string; name: string; w: number; d: number; hint: string; wall_color: string; floor_item: string; comfort: number };
export type HouseState = {
  rooms: HouseRoomRow[];
  /** every thing of the house, each with its `space` ('house:<room>'); stored ones have cx null */
  placed: LockerPlacedRow[];
  sizes: Record<string, { w: number; d: number; place: LockerPlace; flat?: boolean }>;
  catalog: LockerItem[];
  categories: { id: string; title: string }[];
  places: Record<string, string>;
  colors: { id: string; hex: string; name: string }[];
  /** the comfort of all the rooms together, and the comfort points it gives the club town (+1 per 30, at most +5) */
  comfort_total: number; club_comfort_bonus: number; club_comfort_next: number | null;
  club_comfort_steps: { comfort: number; bonus: number }[];
  migrated: number;
  kit: import('../components/locker/kitTemplates').KitDesign;
  club: LockerClub;
  player: { number: number; name: string };
  /** the kit's colour ids -> hex */
  palette: Record<string, string>;
  coins: number; crystals: number;
};
/** Either builder's state: the sheets (shop, storage, room, item card) take both. */
export type BuilderState = LockerState | HouseState;
type HouseDone<T> = Balances & { ok: boolean; comfort: number; comfort_total: number; club_comfort_bonus: number } & T;
const hsPost = <T,>(path: string, body?: unknown) =>
  request<HouseDone<T>>(`/api/hockey/locker/house${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) });
export const houseApi = {
  get: () => request<HouseState>('/api/hockey/locker/house'),
  wall: (room: HouseRoomId, color: string) => hsPost<{ wall_color: string }>(`/${room}/wall`, { color }),
  /** a house floor finish (bought first when not owned, then laid in any room for free); '' = the room's own floor */
  floor: (room: HouseRoomId, item_id: string) => hsPost<{ floor_item: string; price: number; crystals_paid: number }>(`/${room}/floor`, { item_id }),
};
