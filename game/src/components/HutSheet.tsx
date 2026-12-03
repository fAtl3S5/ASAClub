import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { lockScroll } from '../lib/scrollLock';
import './hut-sheet.css';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// A window that rises from the bottom of the screen instead of a list that unfolds inline: a title, a close button,
// a scroll inside, focus kept inside while it is open. Escape, a tap outside or the close button return to the page
// and give the focus back to the control that opened it.
export default function HutSheet({ title, onClose, children, className }: {
  title: ReactNode; onClose: () => void; children: ReactNode; className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    panel.current?.focus();
    // capture phase: Escape closes this window only, not a dialog it was opened from
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeRef.current(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      const active = document.activeElement;
      const inside = !!active && panel.current.contains(active);
      if (e.shiftKey && (!inside || active === first || active === panel.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || active === last)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      unlock();
      if (previous && document.contains(previous)) previous.focus();
    };
  }, []);

  return (
    <div className="hut-picker-overlay hut-sheet-overlay" onClick={() => closeRef.current()}>
      <div ref={panel} className={`hut-picker hut-sheet${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true"
        aria-labelledby={titleId} tabIndex={-1} onClick={e => e.stopPropagation()}>
        <header className="hut-picker-head">
          <h2 id={titleId} className="hut-picker-title">{title}</h2>
          <button type="button" className="hut-sheet-close" aria-label="Закрыть" onClick={() => closeRef.current()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="hut-sheet-body">{children}</div>
      </div>
    </div>
  );
}
