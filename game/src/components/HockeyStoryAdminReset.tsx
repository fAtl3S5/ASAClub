import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { adminApi, clearClubCache } from '../api/hockey';
import { clearStory, saveStory, setForceStory, defaultSave, storyUidFromTelegram } from '../story/storage';

type Props = {
  uid?: string;
  compact?: boolean;
  /** When true (e.g. ?story=1), admins get an automatic full reset once. */
  auto?: boolean;
  onDone?: () => void;
};

async function detectAdmin(): Promise<boolean> {
  const checks = await Promise.allSettled([
    adminApi.status().then((r) => !!r.is_admin),
    api.me().then((u) => !!(u.is_admin || u.is_owner || (u as { role?: string }).role === 'admin')),
  ]);
  return checks.some((c) => c.status === 'fulfilled' && c.value);
}

export async function runStoryAdminReset(uid: string) {
  clearStory(uid);
  saveStory(uid, { ...defaultSave(), status: 'playing', sceneId: 'offer' });
  setForceStory(uid, true);
  clearClubCache();
  let serverError = '';
  try {
    await adminApi.resetClub();
  } catch (e) {
    serverError = e instanceof Error ? e.message : 'Сервер ещё не принял сброс клуба';
  }
  clearClubCache();
  return serverError;
}

/** Admin-only: wipe club + story progress and reopen the founding visual novel. */
export function HockeyStoryAdminReset({ uid: uidProp, compact, auto, onDone }: Props) {
  const uid = uidProp || storyUidFromTelegram();
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const autoOnce = useRef(false);

  useEffect(() => {
    detectAdmin().then(setIsAdmin).catch(() => setIsAdmin(false));
  }, []);

  async function reset(ask = true) {
    if (busy) return;
    if (ask && !window.confirm('Сбросить твой хоккейный клуб и сюжет основания?')) return;
    setBusy(true); setError('');
    try {
      const serverError = await runStoryAdminReset(uid);
      if (serverError) setError(serverError);
      onDone?.();
      const base = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
      window.location.assign(`${base}cardgame?story=1`);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!auto || !isAdmin || autoOnce.current) return;
    autoOnce.current = true;
    void reset(false);
  }, [auto, isAdmin]);

  if (!isAdmin) return null;

  if (compact) {
    return (
      <button type="button" className="hm-story-admin-btn" disabled={busy} onClick={() => void reset()}>
        {busy ? 'Сброс…' : 'Сюжет заново'}
      </button>
    );
  }

  return (
    <div
      className="hm-story-admin-reset"
      role="region"
      aria-label="Админ: сюжет"
      style={{ background: '#ff6b6b', color: '#1a0505', border: '2px solid #fff', opacity: 1 }}
    >
      <b style={{ color: '#1a0505' }}>Админ · сюжет основания</b>
      <p style={{ color: '#3a1010' }}>На «Моя команда». Сброс клуба и истории — пройти новеллу с нуля.</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void reset()}
        style={{ background: '#1a0505', color: '#fff', opacity: 1 }}
      >
        {busy ? 'Сбрасываем…' : 'Сюжет и клуб заново'}
      </button>
      {error ? <small role="alert" style={{ color: '#3a1010' }}>{error}</small> : null}
    </div>
  );
}
