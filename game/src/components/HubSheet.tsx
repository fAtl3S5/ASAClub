import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, X } from 'lucide-react';
import '../hm7-hub.css';

/** A bottom sheet of the play hub: «Назад» on the left, a cross on the right, Escape and a tap outside close it. */
export default function HubSheet({ title, kicker, onClose, children, className = '', busy = false }: {
  title: string; kicker?: string; onClose: () => void; children: ReactNode; className?: string; busy?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busyRef.current) closeRef.current(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, []);
  const close = () => { if (!busyRef.current) closeRef.current(); };
  return createPortal(<div className="h7-sheet-overlay" onClick={close}>
    <div ref={panel} className={`h7-sheet ${className}`.trim()} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={event => event.stopPropagation()}>
      <header className="h7-sheet-head">
        <button type="button" className="h7-round" onClick={close} aria-label="Назад" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></button>
        <div className="h7-sheet-title">{kicker && <span>{kicker}</span>}<b>{title}</b></div>
        <button type="button" className="h7-round" onClick={close} aria-label="Закрыть" title="Закрыть"><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="h7-sheet-body">{children}</div>
    </div>
  </div>, document.body);
}
