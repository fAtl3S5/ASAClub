import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { ChevronDown, Lock, Maximize2, Minus, Plus, RotateCw, Scan } from 'lucide-react';
import type { StreetPlay } from './ClubCampus';

const TURN_ICON = <RotateCw size={17} aria-hidden="true" />;

// The pieces drawn over the 3D town, shared by «Моя база» of the hockey manager and the team's base:
// the button that opens the town, the slim bar along its top, a small camera, the one card of the picked
// building, and, inside a building, the caption in the bottom left corner with the flash of what just happened.

/** A tool of the top bar: an icon with a short word under it, or a wide button with the word beside the icon. */
export function CityTool({ icon, label, onClick, on, wide, act, aria, refEl }: {
  icon: ReactNode; label: string; onClick: () => void; on?: boolean; wide?: boolean; act?: string; aria?: string;
  refEl?: Ref<HTMLButtonElement>;
}) {
  return (
    <button ref={refEl} type="button" className={`hcity-tool${wide ? ' wide' : ''}${on ? ' on' : ''}`} onClick={onClick} data-act={act}
      aria-label={aria ?? label}>
      {icon}<span>{label}</span>
    </button>
  );
}

/** The slim bar along the top of the town: what is shown on the left (two lines at most), the tools on the right. */
export function CityBar({ title, sub, children }: { title?: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="hcity-bar">
      <div className="hcity-title">
        {title && <strong>{title}</strong>}
        {title && sub && <span className="hk-num">{sub}</span>}
      </div>
      {children && <div className="hcity-tools">{children}</div>}
    </div>
  );
}

/** The camera: closer, further, the whole town. Dragging and pinching do the rest in full screen. */
export function CityCam({ onZoom, onAll, allLabel = 'Показать весь клуб' }: { onZoom: (dir: 1 | -1) => void; onAll: () => void; allLabel?: string }) {
  return (
    <div className="hcity-cam" role="group" aria-label="Камера">
      <button type="button" onClick={() => onZoom(1)} aria-label="Приблизить" title="Приблизить"><Plus size={20} aria-hidden="true" /></button>
      <button type="button" onClick={() => onZoom(-1)} aria-label="Отдалить" title="Отдалить"><Minus size={20} aria-hidden="true" /></button>
      <button type="button" onClick={onAll} aria-label={allLabel} title={allLabel}><Scan size={19} aria-hidden="true" /></button>
    </div>
  );
}

/** The big button over the preview of the town: open it on the whole screen. */
export function CityOpen({ title, sub, onClick, refEl }: { title: string; sub: string; onClick: () => void; refEl?: Ref<HTMLButtonElement> }) {
  return (
    <button ref={refEl} type="button" className="hcity-open" onClick={onClick} data-act="open-city">
      <Maximize2 size={20} aria-hidden="true" />
      <span><strong>{title}</strong><small>{sub}</small></span>
    </button>
  );
}

/** The picked building as one card over the town: its icon, level and progress, name, what it gives, then its actions.
 *  `body` sits between the line and the actions (what it gives now, what the next level adds); `badge` is a chip
 *  beside the title (the arena's gold «Ратуша города»); `tools` is the row under the actions (move, turn, store, demolish). */
export function CityCard({ kicker, level, max, title, line, onHide, children, note, icon, body, badge, tools }: {
  kicker: string; level?: number; max?: number; title: string; line?: ReactNode; onHide?: () => void; children?: ReactNode; note?: ReactNode;
  icon?: ReactNode; body?: ReactNode; badge?: ReactNode; tools?: ReactNode;
}) {
  const pct = max && level != null ? Math.max(0, Math.min(100, (level / max) * 100)) : null;
  return (
    <div key={title} className="hcity-card" role="group" aria-label={title}>
      <div className="hcity-card-head">
        {icon && <span className={`hcity-card-icon${level === 0 ? ' site' : ''}`} aria-hidden="true">{icon}</span>}
        <div>
          <span className="hcity-kicker">{kicker}</span>
          <h3>{title}</h3>
          {badge}
        </div>
        {onHide && (
          <button type="button" className="hcity-hide" onClick={onHide} aria-label="Скрыть карточку" title="Скрыть карточку">
            <ChevronDown size={20} aria-hidden="true" />
          </button>
        )}
      </div>
      {pct != null && (
        <span className={`hcity-progress${level! >= max! ? ' max' : ''}`} aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
      )}
      {line && <p>{line}</p>}
      {body}
      {children && <div className="hcity-actions">{children}</div>}
      {tools && <div className="hcity-edit" role="group" aria-label="Перестройка">{tools}</div>}
      {note}
    </div>
  );
}

/** The main button of a card: build or upgrade for a price. Short of money it says how much is missing, calmly, and waits. */
export function CityBuy({ label, cost, have, busy, onClick, icon, gold, fmt = n => n.toLocaleString('ru-RU') }: {
  label: string; cost: number | null; have: number; busy?: boolean; onClick: () => void; icon?: ReactNode; gold?: boolean; fmt?: (n: number) => string;
}) {
  if (cost === null) return <span className="hcity-max">Максимальный уровень</span>;
  if (have < cost) {
    return (
      <button type="button" className="hcity-btn primary short" disabled data-act="upgrade"
        aria-label={`${label} за ${fmt(cost)} ₳: не хватает ${fmt(cost - have)} ₳`}>
        <Lock size={16} aria-hidden="true" />
        <span className="hcity-short"><b>Не хватает {fmt(cost - have)} ₳</b><small>{label} за {fmt(cost)} ₳</small></span>
      </button>
    );
  }
  return (
    <button type="button" className={`hcity-btn primary${gold ? ' gold' : ''}`} disabled={busy} onClick={onClick} data-act="upgrade">
      {icon}{label} <small>{fmt(cost)} ₳</small>
    </button>
  );
}

/** A small tool of the card's bottom row: an icon over a word (Перенести, Повернуть, На склад, Снести). */
export function CityEditTool({ icon, label, onClick, danger, disabled, act }: {
  icon: ReactNode; label: string; onClick: () => void; danger?: boolean; disabled?: boolean; act?: string;
}) {
  return (
    <button type="button" className={`hcity-edit-tool${danger ? ' danger' : ''}`} onClick={onClick} disabled={disabled} data-act={act}>
      {icon}<span>{label}</span>
    </button>
  );
}

/** Moving a club building: a banner along the top (what moves, where it may go) and the bar with Отмена / Повернуть /
 *  Поставить здесь along the bottom. */
export function CityMoveBar({ name, ok, busy, onCancel, onTurn, onPlace, icon }: {
  name: string; ok: boolean; busy?: boolean; onCancel: () => void; onTurn: () => void; onPlace: () => void; icon?: ReactNode;
}) {
  return (
    <>
      <div className={`hcity-move-banner${ok ? '' : ' no'}`} role="status" aria-live="polite">
        {icon && <span className="hcity-move-icon" aria-hidden="true">{icon}</span>}
        <span><strong>Переносим: {name}</strong><small>{ok ? 'Здесь можно поставить. Касание земли — сдвинуть.' : 'Здесь не помещается: выберите свободное место на своей земле.'}</small></span>
      </div>
      <div className="hcity-move-bar" role="group" aria-label={`${name}: перенос`}>
        <button type="button" className="hcity-btn" onClick={onCancel} data-act="move-cancel">Отмена</button>
        <button type="button" className="hcity-btn" onClick={onTurn} data-act="move-turn" aria-label="Повернуть">{TURN_ICON}<span>Повернуть</span></button>
        <button type="button" className="hcity-btn primary" disabled={!ok || busy} onClick={onPlace} data-act="move-place">Поставить здесь</button>
      </div>
    </>
  );
}

/** What floats at the bottom of the town, in one column: a street scene's caption over the building card (or the open button). */
export function CityDock({ children, className }: { children?: ReactNode; className?: string }) {
  return <div className={`hcity-dock${className ? ` ${className}` : ''}`}>{children}</div>;
}

/** A little scene in the streets (the bus arrives, fans march): its caption fades in, stays while it plays, fades out. */
export function CityPlay({ play }: { play: StreetPlay | null }) {
  const [last, setLast] = useState<StreetPlay | null>(play);
  useEffect(() => {
    if (play) { setLast(play); return; }
    const t = window.setTimeout(() => setLast(null), 240);
    return () => window.clearTimeout(t);
  }, [play]);
  const p = play ?? last;
  if (!p) return null;
  return (
    // flavour of the town, not news: shown, not announced every few seconds
    <div key={p.id} className={`hcity-play${play ? '' : ' out'}`} aria-live="off">
      <i className="hcity-play-dot" aria-hidden="true" />
      <span><strong>{p.title}</strong><small>{p.sub}</small></span>
    </div>
  );
}

/** Inside a building: what the room is (bold) and what goes on in it, in the bottom left corner. */
export function CityCaption({ title, sub, icon }: { title: string; sub: string; icon?: ReactNode }) {
  return (
    <div key={title} className={`hcb-caption${icon ? ' has-icon' : ''}`} aria-live="polite">
      {icon && <span className="hcb-caption-icon" aria-hidden="true">{icon}</span>}
      <strong>{title}</strong><span>{sub}</span>
    </div>
  );
}

/** Something that just happened in the room (a goal, the bell): shown for a moment over the scene. */
export function useCityFlash() {
  const [flash, setFlash] = useState<{ id: number; text: string } | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onEvent = (text: string) => {
    setFlash({ id: Date.now(), text });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), 2600);
  };
  const clear = () => { window.clearTimeout(timer.current); setFlash(null); };
  return { flash, onEvent, clear };
}
export function CityFlash({ flash }: { flash: { id: number; text: string } | null }) {
  if (!flash) return null;
  return <div key={flash.id} className="hcb-flash" role="status" aria-live="polite"><span>{flash.text}</span></div>;
}

/** The opened town: the pressed building tab slides to the middle of its row when the pick comes from the map. */
export function useTabInView(key: unknown, on: boolean) {
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>('.hcity.full .hut-campus-stage > .hut-campus-spots [aria-pressed="true"]');
      const row = el?.parentElement;
      if (!el || !row) return;
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
    }, 40);
    return () => window.clearTimeout(t);
  }, [key, on]);
}

/** Full screen: Escape/native Telegram Back unwind the current layer; scrolling stays locked. */
export function useCityFull(full: boolean, close: () => void, lock: () => () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  const closeBtn = useRef<HTMLButtonElement>(null);
  const openBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!full) return;
    const onBack = () => closeRef.current();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); onBack(); } };
    const nativeBack = (window as Window & { Telegram?: { WebApp?: { BackButton?: {
      isVisible?: boolean; show(): void; hide(): void;
      onClick(fn: () => void): void; offClick(fn: () => void): void;
    } } } }).Telegram?.WebApp?.BackButton;
    const wasVisible = nativeBack?.isVisible;
    nativeBack?.onClick(onBack);
    nativeBack?.show();
    const unlock = lock();
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => closeBtn.current?.focus({ preventScroll: true }), 50);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      nativeBack?.offClick(onBack);
      if (!wasVisible) nativeBack?.hide();
      unlock();
      window.setTimeout(() => openBtn.current?.focus({ preventScroll: true }), 0);
    };
  }, [full, lock]);
  return { closeBtn, openBtn };
}
