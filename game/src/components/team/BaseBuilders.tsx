import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Hammer, Info, X } from 'lucide-react';
import { team7, type BuilderRow } from '../../api/team7';
import { lockScroll } from '../../lib/scrollLock';
import '../../hm7-team.css';

// Who may build on the team base. The head of the team flips a switch per member; the server checks the right on
// every build, so a switch turned off takes effect at once.
export default function BaseBuilders({ onClose, onChanged }: { onClose: () => void; onChanged?: () => void }) {
  const [rows, setRows] = useState<BuilderRow[] | null>(null);
  const [isHead, setIsHead] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const load = () => team7.builders().then(d => { setRows(d.members); setIsHead(d.is_head); setErr(''); }).catch(e => setErr(e.message));
  useEffect(() => { void load(); }, []);

  async function flip(row: BuilderRow) {
    if (busy != null) return;
    const next = !row.can_build;
    setBusy(row.tg_id); setErr('');
    setRows(list => list?.map(r => r.tg_id === row.tg_id ? { ...r, can_build: next } : r) ?? null);   // at once; rolled back on an error
    try { await team7.setBuilder(row.tg_id, next); onChanged?.(); }
    catch (e: any) { setErr(e.message); setRows(list => list?.map(r => r.tg_id === row.tg_id ? { ...r, can_build: !next } : r) ?? null); }
    finally { setBusy(null); }
  }

  // its own sheet: a window from the bottom with a close button, Escape and a tap outside (no stylesheet of another section needed)
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); } };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); unlock(); if (previous && document.contains(previous)) previous.focus(); };
  }, []);

  // rendered into <body>: the page's scroll box makes its own stacking context, and the sheet must cover the bottom menu
  return createPortal(
    <div className="tm7-overlay" onClick={onClose}>
      <div ref={panel} className="tm7 tm7-sheet" role="dialog" aria-modal="true" aria-label="Кто может строить" tabIndex={-1} onClick={e => e.stopPropagation()}>
        <header className="tm7-sheet-head">
          <h2>Кто может строить</h2>
          <button type="button" className="tm7-back" aria-label="Закрыть" onClick={onClose}><X size={20} aria-hidden="true" /></button>
        </header>
        <div className="tm7-msg" role="note"><Info size={16} aria-hidden="true" />
          <span>{isHead ? 'Включи «Может строить» тем, кому доверяешь казну. Они смогут строить и улучшать здания вместе с тобой.' : 'Строить может глава команды и те, кому он разрешил. Менять список может только глава.'}</span>
        </div>
        {err && <div className="tm7-msg bad" role="alert"><Info size={16} aria-hidden="true" /> {err}</div>}
        {!rows ? err ? <button type="button" className="tm7-btn line" onClick={() => { setErr(''); void load(); }}>Повторить загрузку</button> : <p className="tm7-note">Загружаем состав…</p> : (
          <ul className="tm7-list">
            {rows.map(r => (
              <li key={r.tg_id} className={`tm7-row${r.is_head ? ' head' : ''}`}>
                <span className="tm7-ava">{(r.name || '?').charAt(0).toUpperCase()}</span>
                <div>
                  <strong>{r.name}{r.is_me ? ' · это ты' : ''}</strong>
                  <small>{r.is_head ? 'Глава команды · строит всегда' : r.can_build ? 'Может строить' : 'Только смотрит'}</small>
                </div>
                {r.is_head ? <Hammer size={20} color="#ffd65a" aria-hidden="true" /> : (
                  <button type="button" className="tm7-switch" role="switch" aria-checked={r.can_build} disabled={!isHead || busy === r.tg_id}
                    aria-label={`Может строить: ${r.name}`} onClick={() => flip(r)} />
                )}
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="tm7-btn line" style={{ marginTop: 12 }} onClick={onClose}>Назад</button>
      </div>
    </div>,
    document.body,
  );
}
