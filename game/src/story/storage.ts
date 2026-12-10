import { FOUNDING_OFFER, INTERVIEW_GEAR, isInterviewAnswer, type InterviewAnswer, type InterviewGear, type ManagerStyle } from './foundingProfile';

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
  manager_style?: ManagerStyle;
};

export type StoryMatchSlot = 'first' | 'final';
export type StoryMatch = { opponent: string; score: [number, number]; won: boolean };

export type StoryMission = {
  route: string;
  returnScene: string;
  title: string;
  hint: string;
  matchSlot?: StoryMatchSlot;
};

export type StorySave = {
  status: 'idle' | 'playing' | 'paused' | 'mission' | 'done' | 'skipped';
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
  gear?: InterviewGear[];
  interview?: InterviewAnswer[];
  matches?: Partial<Record<StoryMatchSlot, StoryMatch>>;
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
  status: 'idle', sceneId: FOUNDING_OFFER, heroName: '', heroLast: '', flags: defaultFlags(), history: [], unlocks: [], updatedAt: Date.now(),
});

function validMatch(value: unknown): StoryMatch | undefined {
  const m = value as Partial<StoryMatch> | undefined;
  if (!m || typeof m.opponent !== 'string' || typeof m.won !== 'boolean'
    || !Array.isArray(m.score) || m.score.length !== 2 || !m.score.every(n => Number.isSafeInteger(n) && n >= 0)) return undefined;
  return { opponent: m.opponent, score: m.score, won: m.won };
}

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
      gear: INTERVIEW_GEAR.filter(item => Array.isArray(parsed.gear) && parsed.gear.includes(item.id)).map(item => item.id),
      interview: Array.isArray(parsed.interview) ? parsed.interview.filter(isInterviewAnswer).slice(0, 3) : [],
      matches: { first: validMatch(parsed.matches?.first), final: validMatch(parsed.matches?.final) },
      sceneId: typeof parsed.sceneId === 'string' && parsed.sceneId ? parsed.sceneId : FOUNDING_OFFER,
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
    const guestPlaying = guest.status === 'playing' || guest.status === 'paused' || guest.status === 'mission' || guest.status === 'idle';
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

/** Start a fresh comic run without touching the club or previously earned unlocks. */
export function restartStory(uid: string, previous: StorySave) {
  return saveStory(uid, { ...defaultSave(), status: 'playing', unlocks: previous.unlocks });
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
  if (save.status === 'mission' || save.status === 'paused') return false;
  if (save.status === 'playing') {
    if (!clubCreated) return true;
    return Boolean(save.clubName) || save.sceneId.startsWith('season_');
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

/** Record only the first confirmed game result for the active campaign fixture. */
export function recordStoryMatch(uid: string, match: StoryMatch): boolean {
  const save = loadStory(uid);
  const slot = save.mission?.matchSlot;
  if (save.status !== 'mission' || (slot !== 'first' && slot !== 'final') || save.matches?.[slot]) return false;
  const result = validMatch(match);
  if (!result) return false;
  saveStory(uid, { ...save, matches: { ...save.matches, [slot]: result } });
  return true;
}

export function bump(flags: StoryFlags, key: keyof Pick<StoryFlags, 'trust' | 'money' | 'form' | 'rep'>, delta: number): StoryFlags {
  const n = Math.max(0, Math.min(3, (flags[key] as number) + delta));
  return { ...flags, [key]: n };
}
