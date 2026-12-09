import { useEffect, useState } from 'react';
import { adminApi, clearClubCache } from '../api/hockey';
import { clearStory, saveStory, setForceStory, defaultSave } from '../story/storage';

type Props = {
  uid: string;
  /** Compact control for the story top bar; otherwise a block for the manager shell. */
  compact?: boolean;
  onDone?: () => void;
};

/** Admin-only: wipe club + story progress and reopen the founding visual novel. */
export function HockeyStoryAdminReset({ uid, compact, onDone }: Props) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi.status().then((r) => setIsAdmin(r.is_admin)).catch(() => setIsAdmin(false));
  }, []);

  if (!isAdmin) return null;

  async function reset() {
    if (busy) return;
    if (!window.confirm('Сбросить твой хоккейный клуб и сюжет основания? Это только для тебя (админ).')) return;
    setBusy(true); setError('');
    try {
      clearStory(uid);
      saveStory(uid, { ...defaultSave(), status: 'playing', sceneId: 'offer' });
      setForceStory(uid, true);
      clearClubCache();
      try {
        await adminApi.resetClub();
      } catch (e) {
        // Backend may still be deploying; local force+cache clear still opens the story if club is gone.
        setError(e instanceof Error ? e.message : 'Сервер ещё не принял сброс клуба');
      }
      clearClubCache();
      onDone?.();
      const base = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
      window.location.assign(`${base}cardgame`);
    } finally {
      setBusy(false);
    }
  }

  if (compact) {
    return (
      <button type="button" disabled={busy} onClick={() => void reset()} title="Админ: сброс клуба и сюжета">
        {busy ? 'Сброс…' : 'Сюжет заново'}
      </button>
    );
  }

  return (
    <div className="hm-story-admin-reset" style={{ margin: '10px 12px', padding: '12px 14px', borderRadius: 14, background: 'rgba(255,107,107,.12)', border: '1px solid rgba(255,107,107,.35)' }}>
      <b style={{ display: 'block', marginBottom: 6 }}>Админ</b>
      <p style={{ margin: '0 0 10px', fontSize: 13, opacity: .85 }}>Полный сброс твоего клуба и сюжета основания — можно пройти историю с нуля.</p>
      <button type="button" disabled={busy} onClick={() => void reset()} style={{ border: 0, borderRadius: 12, padding: '10px 14px', fontWeight: 700, cursor: 'pointer', background: '#ff6b6b', color: '#1a0505' }}>
        {busy ? 'Сбрасываем…' : 'Сюжет и клуб заново'}
      </button>
      {error ? <p role="alert" style={{ margin: '8px 0 0', fontSize: 12 }}>{error}</p> : null}
    </div>
  );
}
