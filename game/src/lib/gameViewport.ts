import { useEffect, useState } from 'react';

type TelegramViewport = {
  viewportHeight?: number;
  onEvent?(name: string, callback: () => void): void;
  offEvent?(name: string, callback: () => void): void;
};
const telegram = () => (window as Window & { Telegram?: { WebApp?: TelegramViewport } }).Telegram?.WebApp;
const positive = (value: number | undefined, fallback: number) => Number.isFinite(value) && value! > 0 ? value! : fallback;

/** Intersect visible browser and Telegram rectangles, rather than adding an offset to a full height. */
export function readGameViewport() {
  const view = window.visualViewport;
  const top = Math.max(0, view?.offsetTop ?? 0), left = Math.max(0, view?.offsetLeft ?? 0);
  const nativeBottom = positive(telegram()?.viewportHeight, window.innerHeight);
  const bottom = Math.min(window.innerHeight, nativeBottom, top + positive(view?.height, window.innerHeight));
  const right = Math.min(window.innerWidth, left + positive(view?.width, window.innerWidth));
  return { top, left, height: Math.max(1, bottom - top), width: Math.max(1, right - left) };
}

export function observeGameViewport(update: () => void) {
  const view = window.visualViewport, app = telegram();
  const events = ['resize', 'orientationchange', 'asa:viewport-changed'];
  for (const name of events) window.addEventListener(name, update);
  view?.addEventListener('resize', update); view?.addEventListener('scroll', update);
  for (const name of ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged']) app?.onEvent?.(name, update);
  update();
  return () => {
    for (const name of events) window.removeEventListener(name, update);
    view?.removeEventListener('resize', update); view?.removeEventListener('scroll', update);
    for (const name of ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged']) app?.offEvent?.(name, update);
  };
}

export function useGameViewport() {
  const [viewport, setViewport] = useState(readGameViewport);
  useEffect(() => observeGameViewport(() => {
    const next = readGameViewport();
    setViewport(current => Object.keys(next).every(key => current[key as keyof typeof next] === next[key as keyof typeof next]) ? current : next);
  }), []);
  return viewport;
}
