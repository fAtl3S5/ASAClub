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

export type StoryMission = {
  route: string;
  returnScene: string;
  title: string;
  hint: string;
};

export type StorySave = {
  status: 'idle' | 'playing' | 'mission' | 'done' | 'skipped';
  sceneId: string;
  heroName: string;
  heroLast: string;
  clubName?: string;
  /** Active in-manager quest while the comic is paused. */
  mission?: StoryMission;
  flags: StoryFlags;
  /** Choice ids taken this run — used for echoes and gated answers. */
  history?: string[];
  /** Last chapter title card the player already saw. */
  lastChapter?: string;
  /** Client-side campaign skins / badges unlocked this run. */
  unlocks?: string[];
  updatedAt: number;
};

const KEY = (uid: string) => `asa.hm.story.v1:${uid || 'guest'}`;

function readTelegramUserId(): string | null {
  try {
    const tg = (window as unknown as {
      Telegram?: { WebApp?: { initData?: string; initDataUnsafe?: { user?: { id?: number } } } };
    }).Telegram?.WebApp;
    const unsafe = tg?.initDataUnsafe?.user?.id;
    if (typeof unsafe === 'number' && Number.isSafeInteger(unsafe) && unsafe > 0) {
      return String(unsafe);
    }
    const rawUser = new URLSearchParams(tg?.initData || '').get('user');
    if (!rawUser) return null;
    const id = JSON.parse(rawUser)?.id;
    return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? String(id) : null;
  } catch {
    return null;
  }
}

export function storyUidFromTelegram() {
  return readTelegramUserId() || 'guest';
}

export const defaultFlags = (): StoryFlags => ({
  trust: 1, money: 1, form: 1, rep: 1,
  sanya_ally: false, sponsor_deal: false, shadow_trusted: false, shadow_exposed: false,
});

export const defaultSave = (): StorySave => ({
  status: 'idle', sceneId: 'offer', heroName: '', heroLast: '', flags: defaultFlags(), history: [], unlocks: [], updatedAt: Date.now(),
});

function parseSave(raw: string | null): StorySave | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StorySave>;
    return {
      ...defaultSave(),
      ...parsed,
      flags: { ...defaultFlags(), ...(parsed.flags || {}) },
      history: Array.isArray(parsed.history) ? parsed.history.filter((x): x is string => typeof x === 'string') : [],
      unlocks: Array.isArray(parsed.unlocks) ? parsed.unlocks.filter((x): x is string => typeof x === 'string') : [],
      sceneId: typeof parsed.sceneId === 'string' && parsed.sceneId ? parsed.sceneId : 'offer',
      status: parsed.status || 'idle',
    };
  } catch {
    return null;
  }
}

function readRaw(uid: string): StorySave | null {
  try {
    return parseSave(localStorage.getItem(KEY(uid)));
  } catch {
    return null;
  }
}

/** Prefer the furthest in-progress save when Telegram id arrives after a guest session. */
function migrateGuestProgress(uid: string): void {
  if (!uid || uid === 'guest') return;
  try {
    const guest = readRaw('guest');
    if (!guest) return;
    const mine = readRaw(uid);
    const guestPlaying = guest.status === 'playing' || guest.status === 'mission' || guest.status === 'idle';
    if (!guestPlaying) return;
    if (!mine || mine.status === 'idle' || (mine.updatedAt || 0) < (guest.updatedAt || 0)) {
      localStorage.setItem(KEY(uid), JSON.stringify({ ...guest, updatedAt: Date.now() }));
    }
    localStorage.removeItem(KEY('guest'));
  } catch { /* ignore */ }
}

export function loadStory(uid: string): StorySave {
  migrateGuestProgress(uid);
  return readRaw(uid) || defaultSave();
}

export function saveStory(uid: string, save: StorySave) {
  const next = { ...save, updatedAt: Date.now() };
  try {
    localStorage.setItem(KEY(uid), JSON.stringify(next));
    // Keep a guest mirror only while Telegram id is still missing.
    if (uid === 'guest') {
      /* no-op */
    } else {
      try { localStorage.removeItem(KEY('guest')); } catch { /* ignore */ }
    }
  } catch { /* storage unavailable */ }
  return next;
}

export function clearStory(uid: string) {
  try {
    localStorage.removeItem(KEY(uid));
    localStorage.removeItem(KEY('guest'));
  } catch { /* ignore */ }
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

/** Unfinished founding story must reopen on the last saved scene. */
export function shouldResumeStory(save: StorySave, clubCreated: boolean): boolean {
  // Missions pause the comic so the athlete can use locker / house / arena for real.
  if (save.status === 'mission') return false;
  if (save.status === 'playing') {
    if (!clubCreated) return true;
    return Boolean(save.clubName);
  }
  if (clubCreated) return false;
  return save.status !== 'skipped' && save.status !== 'done';
}

export function completeStoryMission(uid: string): StorySave {
  const save = loadStory(uid);
  if (save.status !== 'mission' || !save.mission) return save;
  return saveStory(uid, {
    ...save,
    status: 'playing',
    sceneId: save.mission.returnScene,
    mission: undefined,
  });
}

export function bump(flags: StoryFlags, key: keyof Pick<StoryFlags, 'trust' | 'money' | 'form' | 'rep'>, delta: number): StoryFlags {
  const n = Math.max(0, Math.min(3, (flags[key] as number) + delta));
  return { ...flags, [key]: n };
}
