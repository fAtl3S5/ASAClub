import { useEffect, useState } from 'react';

/** Free cosmetic customisation, stored per companion on this device. Paid skins, gear and bowls stay in the shop. */
export interface CompanionLook { body?: string; eye?: string; accent?: string; aura?: string }

export const BODY_COLORS: { key: string; title: string; c: [string, string] }[] = [
  { key: 'cobalt', title: 'Кобальт', c: ['#2f69e5', '#123998'] }, { key: 'ice', title: 'Лёд', c: ['#56c8f0', '#1d6f9c'] },
  { key: 'mint', title: 'Мята', c: ['#3fd18b', '#0f6b4a'] }, { key: 'violet', title: 'Аметист', c: ['#8a7bff', '#3b2fa8'] },
  { key: 'crimson', title: 'Рубин', c: ['#f0556b', '#8e1f33'] }, { key: 'amber', title: 'Янтарь', c: ['#f5b53a', '#b26f0b'] },
  { key: 'graphite', title: 'Графит', c: ['#5b6b80', '#222c3a'] }, { key: 'pearl', title: 'Жемчуг', c: ['#d8e2f8', '#8294bf'] },
  { key: 'rose', title: 'Роза', c: ['#ff8fb6', '#b13a6c'] }, { key: 'onyx', title: 'Оникс', c: ['#39404f', '#0d1018'] },
];
export const EYE_COLORS: { key: string; title: string; c: string }[] = [
  { key: 'ice', title: 'Лёд', c: '#8fe4ff' }, { key: 'gold', title: 'Золото', c: '#ffc247' }, { key: 'lime', title: 'Лайм', c: '#c9f26a' },
  { key: 'violet', title: 'Аметист', c: '#c2a6ff' }, { key: 'ruby', title: 'Рубин', c: '#ff7a8f' }, { key: 'white', title: 'Белый', c: '#f4f6fb' },
  { key: 'emerald', title: 'Изумруд', c: '#5ee3a1' }, { key: 'sky', title: 'Небо', c: '#7f9cff' },
];
export const ACCENT_COLORS: { key: string; title: string; c: string }[] = [
  { key: 'gold', title: 'Золото', c: '#d9b25f' }, { key: 'silver', title: 'Серебро', c: '#cfd8ea' }, { key: 'copper', title: 'Медь', c: '#d9834f' },
  { key: 'cyan', title: 'Неон', c: '#4fe3ff' }, { key: 'magenta', title: 'Маджента', c: '#ff5fc2' }, { key: 'lime', title: 'Лайм', c: '#b8f24a' },
];
export const AURAS: { key: string; title: string }[] = [
  { key: 'none', title: 'Нет' }, { key: 'glow', title: 'Сияние' }, { key: 'sparks', title: 'Искры' }, { key: 'snow', title: 'Снег' }, { key: 'embers', title: 'Угли' },
];

const STORAGE = 'asa.companion.look.v1';
const listeners = new Set<() => void>();
let cache: Record<string, CompanionLook> | null = null;
function read(): Record<string, CompanionLook> {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(STORAGE) || '{}') || {}; } catch { cache = {}; }
  return cache!;
}
export function getLook(petKey: string): CompanionLook { return read()[petKey] || {}; }
export function setLook(petKey: string, patch: CompanionLook | null) {
  const all = { ...read() };
  if (patch === null) delete all[petKey]; else all[petKey] = { ...all[petKey], ...patch };
  cache = all;
  try { localStorage.setItem(STORAGE, JSON.stringify(all)); } catch { /* storage may be blocked; the look lives in memory */ }
  listeners.forEach(fn => fn());
}
export function useLook(petKey: string): CompanionLook {
  const [, tick] = useState(0);
  useEffect(() => { const fn = () => tick(n => n + 1); listeners.add(fn); return () => { listeners.delete(fn); }; }, []);
  return getLook(petKey);
}
export const lookColors = (look: CompanionLook) => ({
  body: BODY_COLORS.find(item => item.key === look.body)?.c,
  eye: EYE_COLORS.find(item => item.key === look.eye)?.c,
  accent: ACCENT_COLORS.find(item => item.key === look.accent)?.c,
});
