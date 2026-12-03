import { ArrowDown, ArrowUp, Ban, ChevronsDown, ChevronsUp, FileX, Minus, Plus } from 'lucide-react';
import type { FormArrowKind, RosterPlayer } from '../api/hockeyRoster';
import '../hm6-roster.css';

// Freshness as a small bar: green from 70, amber from 55, red below (the player is tired and plays worse).
export const condTone = (v: number) => (v >= 70 ? 'ok' : v >= 55 ? 'warn' : 'low');
export function CondBar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`hm6r-cond ${condTone(value)} ${className}`} role="img" aria-label={`Свежесть ${value} из 100`}>
      <i style={{ width: `${Math.max(4, Math.min(100, value))}%` }} />
    </span>
  );
}

const FORM_TEXT: Record<FormArrowKind, string> = { up2: 'Форма отличная', up: 'Форма хорошая', flat: 'Форма ровная', down: 'Форма слабая', down2: 'Форма плохая' };
export const formText = (a: FormArrowKind) => FORM_TEXT[a];
export function FormArrow({ arrow, size = 14 }: { arrow: FormArrowKind; size?: number }) {
  const Icon = arrow === 'up2' ? ChevronsUp : arrow === 'up' ? ArrowUp : arrow === 'down2' ? ChevronsDown : arrow === 'down' ? ArrowDown : Minus;
  return <span className={`hm6r-form ${arrow}`} role="img" aria-label={FORM_TEXT[arrow]}><Icon size={size} strokeWidth={3} aria-hidden="true" /></span>;
}

// Why a player cannot play: a red cross for an injury, a «no entry» sign for a ban, a struck sheet for no contract.
export function OutIcon({ why, size = 14 }: { why: NonNullable<RosterPlayer['unavailable']>; size?: number }) {
  const Icon = why === 'injury' ? Plus : why === 'suspension' ? Ban : FileX;
  return <span className={`hm6r-out ${why}`} aria-hidden="true"><Icon size={size} strokeWidth={why === 'injury' ? 4 : 2.6} /></span>;
}

// The marks that sit over a small card: the reason he is out (with matches left), else freshness and form.
export function CardMarks({ st }: { st?: RosterPlayer }) {
  if (!st) return null;
  return (
    <span className={`hm6r-marks${st.available ? '' : ' out'}`}>
      {!st.available && st.unavailable && (
        <span className="hm6r-marks-out" role="img" aria-label={st.note ?? 'Не может играть'}>
          <OutIcon why={st.unavailable} size={13} />
          {st.unavailable === 'injury' && st.injury ? <b>{st.injury.matches}</b> : st.unavailable === 'suspension' && st.suspension ? <b>{st.suspension.matches}</b> : null}
        </span>
      )}
      <span className="hm6r-marks-row"><CondBar value={st.condition} /><FormArrow arrow={st.form_arrow} size={12} /></span>
    </span>
  );
}

// A short status for a collection card's footer.
export function shortStatus(st?: RosterPlayer): string | null {
  if (!st || st.available) return null;
  return st.unavailable === 'injury' ? `Травма: ${st.injury?.matches ?? 1}` : st.unavailable === 'suspension' ? `Дискв.: ${st.suspension?.matches ?? 1}` : 'Без контракта';
}
