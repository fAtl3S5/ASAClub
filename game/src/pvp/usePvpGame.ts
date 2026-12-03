import { useCallback, useEffect, useRef, useState } from 'react';
import { pvpApi, type PvpGameKind, type PvpState } from './api';

function message(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Нет связи с сервером. Повторяем…';
}

/**
 * One athlete-vs-athlete game: long-polls the server (it answers as soon as the version changes),
 * sends moves with the version they were made against, and never applies a move locally first.
 */
export function usePvpGame<V>(game: PvpGameKind, id: number) {
  const [state, setState] = useState<PvpState<V> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receivedAt, setReceivedAt] = useState(Date.now());
  const current = useRef<PvpState<V> | null>(null);
  const live = useRef(true);
  const poll = useRef<AbortController | null>(null);

  const accept = useCallback((next: PvpState<V>) => {
    if (!live.current) return;
    // Ignore stale answers (a slow poll returning after a newer move response).
    if (current.current && current.current.id === next.id && next.version < current.current.version) return;
    current.current = next; setState(next); setReceivedAt(Date.now()); setError('');
  }, []);

  useEffect(() => {
    live.current = true; current.current = null; setState(null);
    let stop = false;
    (async () => {
      let failures = 0;
      while (!stop) {
        const known = current.current;
        if (known && !['pending', 'active'].includes(known.status)) break;
        const controller = new AbortController();
        poll.current = controller;
        try {
          const next = await pvpApi.state<V>(game, id, known ? known.version : undefined, controller.signal);
          if (stop) break;
          accept(next); failures = 0;
        } catch (err) {
          if (stop) break;
          failures += 1;
          if (controller.signal.aborted) continue;
          setError(message(err));
          await new Promise(resolve => window.setTimeout(resolve, Math.min(8000, 1000 * failures)));
        }
      }
    })();
    return () => { stop = true; live.current = false; poll.current?.abort(); };
  }, [game, id, accept]);

  const act = useCallback(async (action: unknown) => {
    const known = current.current;
    if (!known || busy) return false;
    setBusy(true); setError('');
    try {
      accept(await pvpApi.move<V>(game, id, known.version, action));
      poll.current?.abort();
      return true;
    } catch (err) {
      setError(message(err));
      try { accept(await pvpApi.state<V>(game, id)); } catch { /* the poll will retry */ }
      return false;
    } finally {
      if (live.current) setBusy(false);
    }
  }, [game, id, busy, accept]);

  const resign = useCallback(async () => {
    setBusy(true); setError('');
    try { accept(await pvpApi.resign<V>(game, id)); } catch (err) { setError(message(err)); }
    finally { if (live.current) setBusy(false); }
  }, [game, id, accept]);

  return { state, error, busy, act, resign, receivedAt };
}

/** A ticking countdown to a server deadline (seconds), or null when there is none. */
export function useCountdown(deadline: string | null | undefined, serverNow: string | null | undefined, receivedAt: number) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!deadline) return undefined;
    const timer = window.setInterval(() => tick(n => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  if (!deadline) return null;
  const offset = serverNow ? new Date(serverNow).getTime() - receivedAt : 0;
  return Math.max(0, Math.round((new Date(deadline).getTime() - (Date.now() + offset)) / 1000));
}
