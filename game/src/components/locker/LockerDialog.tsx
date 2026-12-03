import { useLayoutEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { lockScroll } from '../../lib/scrollLock';
import { observeGameViewport, readGameViewport } from '../../lib/gameViewport';
import './locker-dialog.css';

type Props = {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  label?: string;
};

const dialogs: { id: string; layer: HTMLDivElement; panel: HTMLElement; close: () => void }[] = [];
let releaseNativeBack: (() => void) | undefined;
const topDialog = () => dialogs[dialogs.length - 1];
const syncStack = () => dialogs.forEach((dialog, index) => {
  const covered = index !== dialogs.length - 1;
  dialog.layer.style.zIndex = String(1200 + index);
  dialog.layer.inert = covered;
  if (covered) dialog.layer.setAttribute('aria-hidden', 'true'); else dialog.layer.removeAttribute('aria-hidden');
});
const focusable = (panel: HTMLElement) => Array.from(panel.querySelectorAll<HTMLElement>(
  'button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])',
)).filter(el => !el.matches(':disabled') && el.tabIndex >= 0 && !el.closest('[inert]') && el.getClientRects().length > 0);

/** Shared modal for room purchases and equipment. Each window owns only its inner scroll area. */
export default function LockerDialog({ title, subtitle, onClose, children, footer, className = '', label }: Props) {
  const id = useId(), headingId = `${id}-heading`, descriptionId = `${id}-description`;
  const initialViewport = readGameViewport();
  const anchor = useRef<HTMLSpanElement>(null), layer = useRef<HTMLDivElement>(null), panel = useRef<HTMLElement>(null);
  const close = useRef(onClose); close.current = onClose;
  const pointerStarted = useRef(false);

  // Set the native viewport before the first paint, including a dialog opened
  // while Telegram is already shortened or the keyboard has panned the page.
  useLayoutEffect(() => {
    const overlay = layer.current, content = panel.current;
    if (!overlay || !content) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlock = lockScroll();
    const first = dialogs.length === 0;
    dialogs.push({ id, layer: overlay, panel: content, close: () => close.current() }); syncStack();
    if (first) {
      const nativeBack = (window as Window & { Telegram?: { WebApp?: { BackButton?: {
        isVisible?: boolean; show(): void; hide(): void; onClick(fn: () => void): void; offClick(fn: () => void): void;
      } } } }).Telegram?.WebApp?.BackButton;
      const wasVisible = nativeBack?.isVisible;
      const onBack = () => topDialog()?.close();
      nativeBack?.onClick(onBack); nativeBack?.show();
      releaseNativeBack = () => { nativeBack?.offClick(onBack); if (!wasVisible) nativeBack?.hide(); };
    }
    // A portal keeps the club's accent colours without inheriting a clipped scene container.
    if (anchor.current?.parentElement) {
      const styles = getComputedStyle(anchor.current.parentElement);
      for (const name of ['--c1', '--c2']) {
        const value = styles.getPropertyValue(name); if (value) overlay.style.setProperty(name, value);
      }
    }
    // A keyboard can shrink the scroll body after the browser has focused a field.
    // Move only this modal's body, preserving the fixed actions and the page behind it.
    let fieldFrame = 0;
    const revealField = () => {
      if (topDialog()?.id !== id) return;
      const field = document.activeElement;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !content.contains(field)) return;
      const body = field.closest<HTMLElement>('.lk-dialog-body');
      if (!body) return;
      const rect = field.getBoundingClientRect(), bounds = body.getBoundingClientRect();
      const tabs = body.querySelector<HTMLElement>('.lk-custom-tabs');
      const tabStyle = tabs && getComputedStyle(tabs);
      const inset = tabs && tabStyle?.position === 'sticky' ? Math.max(0, tabs.offsetHeight + (parseFloat(tabStyle.top) || 0)) : 0;
      const top = bounds.top + inset + 8, bottom = bounds.bottom - 8;
      if (rect.height > bottom - top || rect.top < top) body.scrollTop += rect.top - top;
      else if (rect.bottom > bottom) body.scrollTop += rect.bottom - bottom;
    };
    const scheduleField = () => { cancelAnimationFrame(fieldFrame); fieldFrame = requestAnimationFrame(revealField); };
    const body = content.querySelector<HTMLElement>('.lk-dialog-body');
    const bodyResize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleField);
    if (body) bodyResize?.observe(body);
    const resize = () => {
      const viewport = readGameViewport();
      // Write geometry directly: after a pan, Chromium can expose updated custom
      // properties while keeping the fixed layer's old var()-based used size.
      // The action bar must be bounded correctly on the very first modal frame.
      Object.assign(overlay.style, {
        height: `${viewport.height}px`, width: `${viewport.width}px`,
        top: `${viewport.top}px`, left: `${viewport.left}px`, right: 'auto', bottom: 'auto',
      });
      scheduleField();
    };
    const releaseViewport = observeGameViewport(resize);
    const firstFocus = () => (focusable(content)[0] ?? content).focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => { if (topDialog()?.id === id) firstFocus(); });
    const onKey = (event: KeyboardEvent) => {
      if (topDialog()?.id !== id) return;
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation(); close.current();
      } else if (event.key === 'Tab') {
        const items = focusable(content), first = items[0], last = items[items.length - 1];
        if (!first) { event.preventDefault(); content.focus(); }
        else if (event.shiftKey && (document.activeElement === first || !content.contains(document.activeElement))) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !content.contains(document.activeElement))) {
          event.preventDefault(); first.focus();
        }
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (topDialog()?.id === id && !content.contains(event.target as Node)) firstFocus();
      else scheduleField();
    };
    document.addEventListener('keydown', onKey, true); document.addEventListener('focusin', onFocus);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(fieldFrame); bodyResize?.disconnect();
      document.removeEventListener('keydown', onKey, true); document.removeEventListener('focusin', onFocus);
      releaseViewport();
      const index = dialogs.findIndex(dialog => dialog.id === id); if (index !== -1) dialogs.splice(index, 1);
      syncStack(); unlock();
      if (!dialogs.length) { releaseNativeBack?.(); releaseNativeBack = undefined; }
      const canRestore = previous?.isConnected && !previous.matches(':disabled') && !previous.closest('[inert]');
      if (canRestore) previous.focus({ preventScroll: true });
      if (!canRestore || document.activeElement !== previous) {
        const underlying = topDialog()?.panel;
        if (underlying) (focusable(underlying)[0] ?? underlying).focus({ preventScroll: true });
      }
      // A purchase may disable the opener in the same React commit, after this cleanup.
      // Repair only lost focus, so a deliberate move to another control is preserved.
      requestAnimationFrame(() => {
        const active = document.activeElement;
        const underlying = topDialog()?.panel;
        if (underlying && (!underlying.contains(active) || active?.matches(':disabled') || active?.closest('[inert]'))) {
          (focusable(underlying)[0] ?? underlying).focus({ preventScroll: true });
        }
      });
    };
  }, [id]);

  return <>
    <span ref={anchor} hidden aria-hidden="true" />
    {createPortal(
      <div ref={layer} className="lkb-page lk7-dark lkb-pro lk-dialog-layer"
        style={{ ...initialViewport, right: 'auto', bottom: 'auto' }}
        onPointerDownCapture={event => {
          if (topDialog()?.id === id && event.currentTarget.contains(event.target as Node)) pointerStarted.current = true;
        }}
        onPointerCancelCapture={() => { pointerStarted.current = false; }}
        onClickCapture={event => {
          if (topDialog()?.id !== id) return;
          // The scene opens an item at pointerup. Its trailing touch click must not
          // activate a control that has just appeared beneath the same finger.
          const orphaned = event.detail > 0 && !pointerStarted.current;
          pointerStarted.current = false;
          if (orphaned) { event.preventDefault(); event.stopPropagation(); }
        }}
        onClick={event => {
          if (event.target === event.currentTarget && topDialog()?.id === id) { event.preventDefault(); close.current(); }
        }}>
        <section ref={panel} className={`lk-dialog-panel ${className}`} role="dialog" aria-modal="true"
          aria-label={label} aria-labelledby={label ? undefined : headingId} aria-describedby={subtitle ? descriptionId : undefined} tabIndex={-1}>
          <header className="lk-dialog-head">
            <div><h2 id={headingId}>{title}</h2>{subtitle && <p id={descriptionId}>{subtitle}</p>}</div>
            <button type="button" className="lk-dialog-close" aria-label="Закрыть" onClick={() => close.current()}><X size={20} aria-hidden="true" /></button>
          </header>
          <div className="lk-dialog-body">{children}</div>
          {footer && <footer className="lk-dialog-footer">{footer}</footer>}
        </section>
      </div>, document.body,
    )}
  </>;
}
