import type { CSSProperties } from 'react';
import Icon3D from './Icon3D';
import type { PrizeResult } from '../api/client';

type PrizeIdentity = Pick<PrizeResult, 'prize_key' | 'coins_gained' | 'xp_gained'>;

export default function PrizeGlyph({ prize, size = 56 }: { prize: PrizeIdentity; size?: number }) {
  const key = prize.prize_key.toLowerCase();
  const kind = /^(card|athlete)_/.test(key) ? 'card'
    : prize.coins_gained > 0 && prize.xp_gained > 0 ? 'bundle'
    : key.startsWith('coins_') || prize.coins_gained > 0 ? 'coins'
    : key.startsWith('xp_') || prize.xp_gained > 0 ? 'xp'
    : key.startsWith('sub_') ? 'subscription'
    : key === 'super' ? 'special' : 'gift';
  const glyph = { coins: 'coin', xp: 'xp', card: 'cards', bundle: 'spark', subscription: 'ticket', special: 'crown', gift: 'gift' }[kind];
  const color = { coins: '#f2b92b', xp: '#56d0ff', card: '#a58df5', bundle: '#3fd69a', subscription: '#56d0ff', special: '#f2b92b', gift: '#56d0ff' }[kind];
  return <span className="prize-glyph" data-prize-kind={kind} aria-hidden="true"
    style={{ '--glyph-size': `${size}px`, '--glyph-color': color } as CSSProperties}>
    <span className="prize-glyph-face"><Icon3D name={glyph} size={Math.round(size * .72)} /></span>
  </span>;
}
