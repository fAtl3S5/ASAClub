import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * «Назад» returns to the screen the player came from. Only when the page was opened cold (a reload, a direct link:
 * the router marks that entry with the key "default") there is nothing to return to, and the fallback route is used.
 */
export function useBack(fallback: string) {
  const navigate = useNavigate();
  const { key } = useLocation();
  return useCallback(() => {
    if (key !== 'default') navigate(-1);
    else navigate(fallback, { replace: true });
  }, [key, navigate, fallback]);
}
