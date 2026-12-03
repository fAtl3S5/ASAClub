// Contract K1 (round 8): the look of a player card by its rating, the same everywhere a card with a rating and a photo
// is drawn (collection, squad, market, packs, the home lineup carousel).
//
//   bronze  under 70     calm matte brown
//   silver  70–79        calm brushed silver
//   gold    80–85        brushed gold
//   elite   86–89        dark amethyst and silver engraving
//   legend  90 and up    graphite and gold, crown and laurels
//   icon    only when the data marks the card `special === "icon"`: ivory and platinum
//
// Use: put `className` on the element that is the card (its frame). The stylesheet hm8-cards.css gives that element
// the frame colour and `color` (the ink of the face); a child with class `c8-face` gets the face
// colour inside the frame. Every colour is also a custom property on the card, for parts that draw their own face:
// --c8-frame (frame background), --c8-face (face background), --c8-ink (text), --c8-soft (lines, small text),
// --c8-accent (the tier's own bright colour). Card level 0–10 shows as 0–5 stars: `starsOf(level)`.
import '../hm8-cards.css';

export type CardTierId = 'bronze' | 'silver' | 'gold' | 'elite' | 'legend' | 'icon';
export type CardTier = { id: CardTierId; label: string; className: string };

export const CARD_TIER_LABEL: Record<CardTierId, string> = {
  bronze: 'Бронза', silver: 'Серебро', gold: 'Золото', elite: 'Элита', legend: 'Легенда', icon: 'Икона',
};

/** Tier id by rating: bronze < 70, silver 70–79, gold 80–85, elite 86–89, legend 90+. */
export function tierIdOf(ovr: number | null | undefined, special?: string | null): CardTierId {
  if (special === 'icon') return 'icon';
  const v = typeof ovr === 'number' && Number.isFinite(ovr) ? ovr : 0;
  return v >= 90 ? 'legend' : v >= 86 ? 'elite' : v >= 80 ? 'gold' : v >= 70 ? 'silver' : 'bronze';
}

/** Stars on the frame for a card's upgrade level (0–10 on the server): one star per two levels, at most five. */
export function starsOf(level: number | null | undefined): number {
  if (typeof level !== 'number' || !Number.isFinite(level) || level <= 0) return 0;
  return Math.min(5, Math.ceil(level / 2));
}

export function cardTier(ovr: number, opts?: { level?: number; special?: string | null }): CardTier {
  const id = tierIdOf(ovr, opts?.special);
  const stars = starsOf(opts?.level);
  const top = ovr >= 95 && id !== 'icon';
  return { id, label: top ? 'Суперзвезда' : CARD_TIER_LABEL[id], className: `c8t c8t-${id} c8-lv${stars}${top ? ' c8-top' : ''}` };
}

export default cardTier;
