import { useEffect, useRef } from 'react';
import { storyUidFromTelegram } from '../story/storage';
import { type Drill, calendar, readBook, completed } from './circuit';
function key() {
  return 'asa.training.v1:' + storyUidFromTelegram();
}
const fallback = new Map<string, string>();
export function progress() {
  const id = key();
  let data = fallback.get(id);
  try {
    data ??= localStorage.getItem(id) ?? undefined;
  } catch {
    /* memory only */
  }
  return readBook(data || null, calendar());
}
export function useDrill(game: Drill, finished: boolean) {
  const prev = useRef(finished);
  useEffect(() => {
    const justFinished = finished && !prev.current;
    prev.current = finished;
    if (!justFinished) return;
    const id = key();
    const data = JSON.stringify(completed(progress(), game));
    try {
      localStorage.setItem(id, data);
      fallback.delete(id);
    } catch {
      fallback.set(id, data);
    }
  }, [game, finished]);
}
