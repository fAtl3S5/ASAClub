import { useEffect, useRef, type ReactNode } from 'react';
import Icon from '../Icon';

export default function ShopDialog({ title, busy, onClose, children, className = '' }: { title: string; busy?: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    return () => { ref.current?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} className={`store-dialog hr-dialog ${className}`} aria-labelledby="store-dialog-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} onClick={event => { if (event.target === ref.current && !busy) onClose(); }}>
    <div className="store-dialog-inner">
      <header><h2 id="store-dialog-title">{title}</h2><button className="store-icon hr-x" type="button" aria-label="Закрыть" title="Закрыть" disabled={busy} onClick={onClose}><Icon name="close" size={18} tone="steel" /></button></header>
      {children}
    </div>
  </dialog>;
}
