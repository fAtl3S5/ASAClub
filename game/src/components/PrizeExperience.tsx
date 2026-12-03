import { CSSProperties, ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { PrizeResult } from '../api/client';
import { installInsigniaSound, playInsigniaSound } from '../lib/insigniaSound';
import './prize-experience.css';
import '../asa-hut-theme.css';
import { lockScroll } from '../lib/scrollLock';
import '../hut-rewards.css';

const presentations = new WeakMap<PrizeResult, { id: number; revealed: boolean }>();
let nextPresentation = 0;
export function prizePresentation(result: PrizeResult) {
  let presentation = presentations.get(result);
  if (!presentation) {
    presentation = { id: ++nextPresentation, revealed: false };
    presentations.set(result, presentation);
  }
  return presentation;
}
const PrizeFeedback = createContext<{
  register: (result: PrizeResult) => () => void;
  reveal: (result: PrizeResult) => void;
} | null>(null);

export function usePrizeReveal(result: PrizeResult) {
  const feedback = useContext(PrizeFeedback);
  useEffect(() => feedback?.register(result), [feedback, result]);
  return useCallback(() => {
    if (feedback) feedback.reveal(result);
    else revealSound(result);
  }, [feedback, result]);
}

function revealSound(result: PrizeResult): boolean {
  const presentation = prizePresentation(result);
  if (!result.ok || !result.prize_key || presentation.revealed) return false;
  presentation.revealed = true;
  playInsigniaSound('win', `prize:${presentation.id}`);
  return true;
}

export function PrizeConfetti({ color = '#6992ec' }: { color?: string }) {
  const reduced = useReducedMotion();
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setFinished(true), 2700);
    return () => clearTimeout(timer);
  }, []);
  if (reduced || finished) return null;
  const colors = [color, '#eef0f6', '#f3cd78', '#5a88eb'];
  return <div className="prize-confetti" aria-hidden="true">{Array.from({ length: 32 }, (_, index) =>
    <i key={index} style={{ left: `${(index * 37) % 100}%`, background: colors[index % colors.length],
      width: `${3 + index % 5}px`, height: `${6 + index % 7}px`, '--drift': `${(index % 2 ? 1 : -1) * (20 + index % 6 * 10)}px`,
      animationDelay: `${index % 7 * 65}ms`, animationDuration: `${1600 + index % 5 * 150}ms`,
    } as CSSProperties} />
  )}</div>;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function PrizeDialog({ title, onClose, children, variant }: {
  title: string; onClose?: () => void; children: ReactNode; variant?: 'rank' | 'wheel' | 'case';
}) {
  const registered = useRef<PrizeResult | null>(null);
  const [isCase, setIsCase] = useState(false);
  const [burst, setBurst] = useState<{ id: number; color: string } | null>(null);
  const feedback = useMemo(() => ({
    register(result: PrizeResult) {
      registered.current = result;
      setIsCase(true);
      return () => { if (registered.current === result) registered.current = null; };
    },
    reveal(result: PrizeResult) {
      if (revealSound(result) && ['rare', 'epic', 'legendary'].includes(result.prize_tier)) {
        setBurst({ id: prizePresentation(result).id,
          color: result.prize_tier === 'legendary' ? '#f3cd78' : result.prize_tier === 'epic' ? '#a98bff' : '#5a88eb' });
      }
    },
  }), []);
  const dismiss = onClose ? () => {
    if (registered.current) feedback.reveal(registered.current);
    onClose();
  } : undefined;
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(dismiss);
  close.current = dismiss;
  useEffect(installInsigniaSound, []);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    dialog.current?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close.current?.(); }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), [tabindex="0"]') ?? []);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (!first) { event.preventDefault(); dialog.current?.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', keyboard);
    return () => {
      unlock();
      document.removeEventListener('keydown', keyboard);
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  // Cases and the wheel open over the whole app in the arena look; the rank dialog keeps its own styling.
  const arena = variant === 'case' || variant === 'wheel';
  const overlay = <PrizeFeedback.Provider value={feedback}><div className={`prize-overlay${isCase ? ' prize-overlay--case' : ''}${variant ? ` prize-overlay--${variant}` : ''}${arena ? ' asa-hut hr-overlay' : ''}`} onClick={dismiss}>
    {burst && <PrizeConfetti key={burst.id} color={burst.color} />}
    <div className="prize-dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
      ref={dialog} onClick={event => event.stopPropagation()}>
      <header className="prize-dialog-header"><h2>{title}</h2>
        <button type="button" className="prize-icon-button" aria-label="Закрыть" title="Закрыть" disabled={!onClose} onClick={dismiss}><X size={20} /></button>
      </header>
      {children}
    </div>
  </div></PrizeFeedback.Provider>;
  return arena ? createPortal(overlay, document.body) : overlay;
}
