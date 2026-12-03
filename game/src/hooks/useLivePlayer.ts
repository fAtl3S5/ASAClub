import { useCallback, useEffect, useRef, useState } from 'react';
import { request, type UserProfile } from '../api/client';

/** Refresh on return and while visible, retaining good data on a network failure. */
export default function useLivePlayer() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const active = useRef(false);
  const pending = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setRefreshing(true);
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const value = await request<UserProfile>('/api/me', { signal: controller.signal });
      if (active.current && pending.current === controller) { setUser(value); setError(''); }
    } catch (reason) {
      if (active.current && pending.current === controller) setError(reason instanceof Error ? reason.message : 'Не удалось обновить данные');
    } finally {
      clearTimeout(timeout);
      if (active.current && pending.current === controller) setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    active.current = true;
    void refresh();
    const onReturn = () => { if (!document.hidden) void refresh(); };
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    const timer = window.setInterval(onReturn, 60000);
    return () => {
      active.current = false;
      pending.current?.abort();
      clearInterval(timer);
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [refresh]);
  return { user, error, refreshing, refresh };
}
