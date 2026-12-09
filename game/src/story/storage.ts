export type StoryFlags = {
  trust: number;
  money: number;
  form: number;
  rep: number;
  sanya_ally: boolean;
  sponsor_deal: boolean;
  shadow_trusted: boolean;
  shadow_exposed: boolean;
  first_pick?: 'lynx' | 'pillar' | 'safe';
  crisis?: 'honor' | 'calc' | 'team';
  ending?: 'win' | 'bitter';
};

export type StorySave = {
  status: 'idle' | 'playing' | 'done' | 'skipped';
  sceneId: string;
  heroName: string;
  heroLast: string;
  clubName?: string;
  flags: StoryFlags;
  updatedAt: number;
};

const KEY = (uid: string) => `asa.hm.story.v1:${uid || 'guest'}`;

export function storyUidFromTelegram() {
  try {
    const tg = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { id?: number } } } } }).Telegram?.WebApp;
    const id = tg?.initDataUnsafe?.user?.id;
    return id ? String(id) : 'guest';
  } catch {
    return 'guest';
  }
}

export const defaultFlags = (): StoryFlags => ({
  trust: 1, money: 1, form: 1, rep: 1,
  sanya_ally: false, sponsor_deal: false, shadow_trusted: false, shadow_exposed: false,
});

export const defaultSave = (): StorySave => ({
  status: 'idle', sceneId: 'offer', heroName: '', heroLast: '', flags: defaultFlags(), updatedAt: Date.now(),
});

export function loadStory(uid: string): StorySave {
  try {
    const raw = localStorage.getItem(KEY(uid));
    if (!raw) return defaultSave();
    return { ...defaultSave(), ...JSON.parse(raw), flags: { ...defaultFlags(), ...(JSON.parse(raw).flags || {}) } };
  } catch {
    return defaultSave();
  }
}

export function saveStory(uid: string, save: StorySave) {
  const next = { ...save, updatedAt: Date.now() };
  localStorage.setItem(KEY(uid), JSON.stringify(next));
  return next;
}

export function clearStory(uid: string) {
  try { localStorage.removeItem(KEY(uid)); } catch { /* ignore */ }
  return defaultSave();
}

const FORCE_KEY = (uid: string) => `asa.hm.story.force:${uid || 'guest'}`;

export function setForceStory(uid: string, on: boolean) {
  try {
    if (on) localStorage.setItem(FORCE_KEY(uid), '1');
    else localStorage.removeItem(FORCE_KEY(uid));
  } catch { /* ignore */ }
}

export function isForceStory(uid: string) {
  try { return localStorage.getItem(FORCE_KEY(uid)) === '1'; } catch { return false; }
}

export function bump(flags: StoryFlags, key: keyof Pick<StoryFlags, 'trust' | 'money' | 'form' | 'rep'>, delta: number): StoryFlags {
  const n = Math.max(0, Math.min(3, (flags[key] as number) + delta));
  return { ...flags, [key]: n };
}
