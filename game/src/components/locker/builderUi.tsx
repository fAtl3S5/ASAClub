// Small shared pieces of the builders' light UI (the locker room and the house): the sheet shell over the room, the
// category icon, the colour swatches, the price text, and the space helpers: a space is 'locker' or 'house:<room>', the
// sheets take the space they work in and either builder's state.
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { Archive, Armchair, Bath, Check, CookingPot, Frame, Gamepad2, Lamp, Layers, Sparkles, Tv } from 'lucide-react';
import type { BuilderState, HouseState, LockerItem, LockerState } from '../../api/client';
import type { LockerPlaced } from './lockerTypes';
import { LOCKER_COLORS } from './lockerTypes';
import { Crest } from '../HockeyCrest';
import { loadCrestImage } from './kitTemplates';
import LockerDialog from './LockerDialog';

export const LOCKER_SPACE = 'locker';
export const isHouseSpace = (space: string | undefined) => !!space && space.startsWith('house:');
export const isHouseState = (s: BuilderState): s is HouseState => 'rooms' in s;
/** The house room of a space ('house:kitchen' -> 'kitchen'), or null for the locker room. */
export const houseRoomOf = (space: string | undefined) => (isHouseSpace(space) ? space!.slice('house:'.length) : null);
/** The room settings of the space: its size, wall colour and floor finish. */
export function spaceRoom(s: BuilderState, space = LOCKER_SPACE): { w: number; d: number; wall_color: string; floor_item: string; name: string } {
  if (isHouseState(s)) {
    const r = s.rooms.find(x => x.space === space) ?? s.rooms[0];
    return { w: r.w, d: r.d, wall_color: r.wall_color, floor_item: r.floor_item, name: r.name };
  }
  return { w: s.room.w, d: s.room.d, wall_color: s.room.wall_color, floor_item: s.room.floor_item, name: 'Раздевалка' };
}
/** The things of a space (a locker row without a space is in the locker room). */
export const placedIn = (rows: LockerPlaced[], space = LOCKER_SPACE) => rows.filter(r => (r.space ?? LOCKER_SPACE) === space);
/** Half of the coins paid for a thing (its price and the upgrades up to its level); crystals are not refunded. */
export function refundOf(item: LockerItem | undefined, level: number): number {
  if (!item) return 0;
  const spent = item.price + item.upgrades.filter(u => u.level <= level).reduce((sum, u) => sum + u.price, 0);
  return Math.floor(spent / 2);
}

export const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU');
export const priceText = (p: { price: number; crystals: number }) => (p.crystals > 0 ? `${p.crystals} крист.` : `${fmt(p.price)} ₳`);
export const canPay = (s: Pick<BuilderState, 'coins' | 'crystals'>, p: { price: number; crystals: number }) =>
  p.crystals > 0 ? s.crystals >= p.crystals : s.coins >= p.price;
export const PLACE_WORD: Record<string, string> = { floor: 'на пол', wall: 'на стену', ceiling: 'на потолок', finish: 'покрытие пола' };

const CAT_ICON: Record<string, typeof Archive> = {
  lockers: Archive, furniture: Armchair, tech: Tv, light: Lamp, walls: Frame, decor: Sparkles, floor: Layers, kitchen: CookingPot, bath: Bath, play: Gamepad2,
};
export function CatIcon({ category, size = 20 }: { category: string; size?: number }) {
  const Icon = CAT_ICON[category] ?? Sparkles;
  return <Icon size={size} aria-hidden="true" />;
}

/** The hex of a colour key: the eight swatches, the club's two, '' = none. */
export function colorHex(key: string, club: { color1_hex: string; color2_hex: string }): string | null {
  if (key === 'club1') return club.color1_hex;
  if (key === 'club2') return club.color2_hex;
  return LOCKER_COLORS[key] ?? null;
}

/** A row of round swatches: «своё» (the item's own look), the eight colours and the club's two. */
export function Swatches({ colors, value, onPick, disabled, label }: {
  colors: LockerState['colors']; value: string; onPick: (key: string) => void; disabled?: boolean; label: string;
}) {
  return (
    <div className="lkb-swatches" role="radiogroup" aria-label={label}>
      <button type="button" role="radio" aria-checked={value === ''} className="lkb-swatch own" disabled={disabled} onClick={() => onPick('')}
        aria-label="Свой цвет" title="Свой цвет">{value === '' && <Check size={14} aria-hidden="true" />}</button>
      {colors.map(c => (
        <button key={c.id} type="button" role="radio" aria-checked={value === c.id} className={`lkb-swatch${c.id.startsWith('club') ? ' club' : ''}`}
          style={{ ['--sw' as string]: c.hex }} disabled={disabled} onClick={() => onPick(c.id)} aria-label={c.name} title={c.name}>
          {value === c.id && <Check size={14} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

/** The few swatches of a shop row (colourable things), for show. */
export function MiniSwatches({ colors }: { colors: LockerState['colors'] }) {
  return (
    <span className="lkb-mini-sw" aria-label="Можно перекрасить">
      {colors.slice(0, 5).map(c => <i key={c.id} style={{ background: c.hex }} />)}
      <b>+{Math.max(0, colors.length - 5)}</b>
    </span>
  );
}

/** A separate builder window; the optional actions remain outside its scrolling list. */
export function BuilderSheet({ title, sub, onClose, children, tall, label, top, footer }: {
  title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; tall?: boolean; label: string;
  /** a row that stays above the scrolling body (the shop's tabs) */
  top?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <LockerDialog title={typeof title === 'string' ? title : label} subtitle={typeof sub === 'string' ? sub : undefined}
      label={label} onClose={onClose} className={`lkb-window${tall ? ' tall' : ''}`} footer={footer}>
      {top && <div className="lkb-sheet-top">{top}</div>}
      <div className="lkb-sheet-body">{typeof title !== 'string' && title}{typeof sub !== 'string' && sub}{children}</div>
    </LockerDialog>
  );
}

/** «Уют +N» of a thing at a level. */
export const comfortText = (i: Pick<LockerItem, 'comfort'>, level = 1) => `Уют +${i.comfort * level}`;

/** If the scene throws (no WebGL, or props it does not know yet), the builder UI still works over a plain backdrop. */
export class SceneGuard extends Component<{ children: ReactNode; label?: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* shown as the fallback below */ }
  render() { return this.state.failed ? <div className="lkb-scene-fallback">{this.props.label ?? '3D-комната недоступна на этом устройстве'}</div> : this.props.children; }
}

/** The club crest rasterised from its SVG, for the canvases (jersey chest, wall logo, carpet, paintings). */
export function useCrestImage(club: LockerState['club'] | undefined) {
  const holder = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!club || !holder.current) return;
    const svg = holder.current.querySelector('svg');
    if (!svg) return;
    let markup = svg.outerHTML;
    if (!/^<svg[^>]*xmlns=/.test(markup)) markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    let alive = true;
    loadCrestImage({ ...club }, () => markup).then(i => { if (alive) setImg(i); }).catch(() => undefined);
    return () => { alive = false; };
  }, [club?.emblem, club?.crest, club?.color1_hex, club?.color2_hex]); // eslint-disable-line react-hooks/exhaustive-deps
  const node = club ? (
    <div ref={holder} className="lk-crest-src" aria-hidden="true">
      <Crest emblem={club.emblem} crest={club.crest} color1={club.color1_hex} color2={club.color2_hex} size={200} />
    </div>
  ) : null;
  return [img, node] as const;
}
