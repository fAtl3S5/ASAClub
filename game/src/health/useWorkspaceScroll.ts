import { useLayoutEffect, useRef } from 'react';
import type { StateView } from '../components/AthleteStateUI';

export function useWorkspaceScroll(view: StateView, saved: boolean) {
  const root = useRef<HTMLDivElement>(null);
  // Replacing a long form must not leave the result above the scroll viewport.
  useLayoutEffect(() => {
    root.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [view, saved]);
  return root;
}
