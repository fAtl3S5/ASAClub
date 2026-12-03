import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CELEBRATION_KEY } from './shop/ProfileAppearance';
import './celebration.css';

/**
 * The win animation bought in the shop («Эмоции»). The chosen one is remembered on the phone by the appearance hook,
 * so a game never needs its own request. Plays once per mount; nothing is rendered when none is equipped.
 */
export type CelebrationKind = 'fireworks' | 'iceburst' | 'goldrain' | 'siren';

export function equippedCelebration(): CelebrationKind | null {
  try {
    const key = localStorage.getItem(CELEBRATION_KEY) || '';
    const kind = key.replace('celebration_', '');
    return kind === 'fireworks' || kind === 'iceburst' || kind === 'goldrain' || kind === 'siren' ? kind : null;
  } catch { return null; }
}

const COUNT: Record<CelebrationKind, number> = { fireworks: 36, iceburst: 26, goldrain: 40, siren: 0 };

export default function Celebration({ kind, preview = false }: { kind?: CelebrationKind | null; preview?: boolean }) {
  const [active, setActive] = useState(true);
  const which = kind === undefined ? equippedCelebration() : kind;
  const bits = useMemo(() => Array.from({ length: which ? COUNT[which] : 0 }, (_, i) => ({
    i, x: Math.round(Math.random() * 100), d: (Math.random() * .9).toFixed(2), r: Math.round(Math.random() * 360),
    s: (0.6 + Math.random() * .9).toFixed(2), h: Math.round(Math.random() * 360),
  })), [which]);
  useEffect(() => {
    if (!which || preview) return;
    const t = window.setTimeout(() => setActive(false), 2600);
    return () => window.clearTimeout(t);
  }, [which, preview]);
  if (!which || !active) return null;
  const node = <div className={'asa-celebration cel-' + which + (preview ? ' is-preview' : '')} aria-hidden="true">
    {which === 'siren' ? <><i className="cel-siren-l" /><i className="cel-siren-r" /><i className="cel-siren-wash" /></>
      : bits.map(b => <i key={b.i} style={{ '--x': b.x + '%', '--d': b.d + 's', '--r': b.r + 'deg', '--s': b.s, '--h': b.h } as React.CSSProperties} />)}
  </div>;
  // the result card is transformed while it slides in, which would trap a fixed overlay inside it: full-screen plays from <body>
  return preview ? node : createPortal(node, document.body);
}
