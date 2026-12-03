import { AiOrb } from './home/StatIcons';
import type { CSSProperties, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import Icon from './Icon';

/* Small parts shared by the «ASA AI» tab (chat, constructor, coach program, program day, ASA Coach).
   Everything is drawn from the ASA icon set; the few action glyphs the set has no name for (copy, delete, refresh)
   come from the same lucide line family at the set's stroke width, so they read as one family. */

/** The ASA AI mark: the set's spark glyph on its lit plate. `busy` adds a slow breathing glow. */
export function AiMark({ size = 34, busy = false, className = '' }: { size?: number; busy?: boolean; className?: string }) {
  return (
    <span className={`hai-mark ${className}`} data-busy={busy || undefined} style={{ '--mark': `${size}px` } as CSSProperties} aria-hidden="true">
      <AiOrb size={size} />
    </span>
  );
}

/** A spinner that takes the colour of its text; sits inside buttons while they wait. */
export function Spin({ size = 18 }: { size?: number }) {
  return <span className="hai-spin" style={{ '--spin': `${size}px` } as CSSProperties} aria-hidden="true" />;
}

const TURN = { right: 0, down: 90, left: 180, up: -90 } as const;
/** The set's arrow glyph, turned. */
export function Arrow({ dir = 'right', size = 18 }: { dir?: keyof typeof TURN; size?: number }) {
  return <Icon name="arrow" size={size} style={{ transform: `rotate(${TURN[dir]}deg)` }} />;
}

/** The set's chevron glyph, turned; `className` lets a parent animate the turn. */
export function Chevron({ dir = 'right', size = 16, className }: { dir?: keyof typeof TURN; size?: number; className?: string }) {
  return <Icon name="chevron" size={size} className={className} style={{ transform: `rotate(${TURN[dir]}deg)` }} />;
}

/** A line glyph the set has no name for, drawn at the set's stroke. */
export function Glyph({ icon: L, size = 18 }: { icon: LucideIcon; size?: number }) {
  return <L size={size} strokeWidth={1.9} aria-hidden="true" focusable={false} className="hai-glyph" />;
}

/** A designed empty / error / loading block. */
export function HaiState({ tone = 'empty', icon, title, children, action, role }: {
  tone?: 'empty' | 'error' | 'loading';
  icon?: ReactNode;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  role?: 'status' | 'alert';
}) {
  return (
    <div className="hai-state ah-rise" data-tone={tone} role={role ?? (tone === 'error' ? 'alert' : tone === 'loading' ? 'status' : undefined)}>
      {tone === 'loading' ? <span className="hai-state-loader" aria-hidden="true"><AiMark size={48} busy /></span> : icon}
      {title && <b className="hai-state-title">{title}</b>}
      {children && <span className="hai-state-text">{children}</span>}
      {action}
    </div>
  );
}
