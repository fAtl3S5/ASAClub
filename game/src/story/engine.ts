import { chapterOf, type StoryChapter } from './chapters';
import { STORY, fillText, type StoryChoice, type StoryScene } from './script';
import type { StoryFlags, StorySave } from './storage';

export type ResolvedScene = {
  scene: StoryScene;
  text: string;
  choices: StoryChoice[];
  chapter: StoryChapter;
  progress: number;
};

/** Soft gate on a choice: hide if the save does not match. */
export function choiceAllowed(choice: StoryChoice, flags: StoryFlags, history: string[]): boolean {
  const need = choice.require;
  if (!need) return true;
  if (need.flag) {
    const v = flags[need.flag as keyof StoryFlags];
    if (need.equals !== undefined) return v === need.equals;
    if (need.min != null && typeof v === 'number') return v >= need.min;
    return Boolean(v);
  }
  if (need.history) return history.includes(need.history);
  if (need.notHistory) return !history.includes(need.notHistory);
  return true;
}

export function campaignProgress(sceneId: string): number {
  const ids = Object.keys(STORY);
  const i = ids.indexOf(sceneId);
  if (i < 0) return 0;
  return Math.round(((i + 1) / ids.length) * 100);
}

export function resolveScene(save: StorySave): ResolvedScene {
  const scene = STORY[save.sceneId] || STORY.offer;
  const chapter = chapterOf(scene.id);
  const history = save.history || [];
  const choices = (scene.choices || []).filter((c) => choiceAllowed(c, save.flags, history));
  let text = fillText(scene.text, save.heroName, save.heroLast, save.clubName);
  text = applyEcho(text, save.flags, history);
  return {
    scene,
    text,
    choices,
    chapter,
    progress: campaignProgress(scene.id),
  };
}

/** Inline echoes: {{if:sanya_ally|…|…}} and {{pick:lynx|…}}. */
function applyEcho(text: string, flags: StoryFlags, history: string[]): string {
  let out = text;
  out = out.replace(/\{\{if:([a-z_]+)\|([^}|]*)\|([^}]*)\}\}/g, (_, flag: string, yes: string, no: string) => {
    const v = flags[flag as keyof StoryFlags];
    return v ? yes : no;
  });
  out = out.replace(/\{\{pick:([a-z]+)\|([^}]*)\}\}/g, (_, pick: string, line: string) => (
    flags.first_pick === pick ? line : ''
  ));
  out = out.replace(/\{\{had:([a-z0-9_]+)\|([^}|]*)\|([^}]*)\}\}/g, (_, id: string, yes: string, no: string) => (
    history.includes(id) ? yes : no
  ));
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export function meterLabel(flags: StoryFlags) {
  return [
    { key: 'trust', name: 'Доверие', value: flags.trust },
    { key: 'rep', name: 'Репутация', value: flags.rep },
    { key: 'form', name: 'Игра', value: flags.form },
    { key: 'money', name: 'Касса', value: flags.money },
  ] as const;
}

export function storyAmbient(bg?: string): 'night' | 'arena' | 'locker' | 'office' | 'ice' {
  if (bg === 'arena' || bg === 'ice' || bg === 'locker' || bg === 'office') return bg;
  return 'night';
}
