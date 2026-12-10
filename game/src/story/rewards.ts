import { CLUB_JINGLE_NAME, sfx } from '../components/HockeySound';
import type { StoryFlags, StorySave } from './storage';
import { saveStory } from './storage';
import { INTERVIEW_GEAR, MANAGER_STYLES } from './foundingProfile';

/** Cosmetic / chrome unlocks earned by the founding campaign (client-side skins). */
export const STORY_UNLOCKS = {
  theme_ice: 'theme_ice',
  theme_locker: 'theme_locker',
  theme_gold: 'theme_gold',
  theme_shadow: 'theme_shadow',
  theme_honor: 'theme_honor',
  theme_calc: 'theme_calc',
  theme_team: 'theme_team',
  badge_founder: 'badge_founder',
  badge_bitter: 'badge_bitter',
  jingle_hint: 'jingle_hint',
} as const;

export type StoryUnlockId = (typeof STORY_UNLOCKS)[keyof typeof STORY_UNLOCKS];

export function hasUnlock(save: StorySave, id: StoryUnlockId) {
  return (save.unlocks || []).includes(id);
}

export function grantUnlocks(uid: string, save: StorySave, ids: StoryUnlockId[]): StorySave {
  const set = new Set(save.unlocks || []);
  let changed = false;
  for (const id of ids) {
    if (!set.has(id)) { set.add(id); changed = true; }
  }
  if (!changed) return save;
  try { sfx.ui('reward'); } catch { /* ignore */ }
  return saveStory(uid, { ...save, unlocks: [...set] });
}

/** Milestone unlocks based on scene / ending flags. */
export function unlocksForScene(sceneId: string, flags: StoryFlags): StoryUnlockId[] {
  const out: StoryUnlockId[] = [];
  if (['club_done', 'club_done2', 'season_club_done'].includes(sceneId)) out.push(STORY_UNLOCKS.theme_ice);
  if (['sanya2', 'sanya3', 'season_sanya'].includes(sceneId)) out.push(STORY_UNLOCKS.theme_locker);
  if (['match_end', 'season_first_result'].includes(sceneId)) out.push(STORY_UNLOCKS.theme_gold);
  if (['reveal2', 'reveal3', 'season_shadow_reveal'].includes(sceneId)) out.push(STORY_UNLOCKS.theme_shadow);
  if (flags.crisis === 'honor') out.push(STORY_UNLOCKS.theme_honor);
  if (flags.crisis === 'calc') out.push(STORY_UNLOCKS.theme_calc);
  if (flags.crisis === 'team') out.push(STORY_UNLOCKS.theme_team);
  return out;
}

/** Ending rewards are granted only after the recap is closed, not merely viewed. */
export function campaignDoneUnlocks(flags: StoryFlags): StoryUnlockId[] {
  const out: StoryUnlockId[] = [
    flags.ending === 'bitter' ? STORY_UNLOCKS.badge_bitter : STORY_UNLOCKS.badge_founder,
  ];
  if (Object.keys(CLUB_JINGLE_NAME).length > 0) out.push(STORY_UNLOCKS.jingle_hint);
  return out;
}

export function activeStoryTheme(save: StorySave): string {
  const u = new Set(save.unlocks || []);
  if (save.flags.crisis === 'honor' && u.has(STORY_UNLOCKS.theme_honor)) return 'honor';
  if (save.flags.crisis === 'calc' && u.has(STORY_UNLOCKS.theme_calc)) return 'calc';
  if (save.flags.crisis === 'team' && u.has(STORY_UNLOCKS.theme_team)) return 'team';
  if (u.has(STORY_UNLOCKS.theme_shadow) && (save.sceneId.includes('shadow') || save.sceneId.includes('reveal'))) return 'shadow';
  if (u.has(STORY_UNLOCKS.theme_gold) && save.sceneId.includes('match')) return 'gold';
  if (u.has(STORY_UNLOCKS.theme_locker) && (save.sceneId.includes('sanya') || save.sceneId.includes('locker') || save.sceneId.includes('fight'))) return 'locker';
  if (u.has(STORY_UNLOCKS.theme_ice)) return 'ice';
  return 'default';
}

export function campaignRecap(save: StorySave): string[] {
  const history = new Set(save.history || []);
  const lines: string[] = [];
  const founding = save.sceneId.startsWith('season_');
  if (founding) {
    lines.push('Генеральный менеджер утверждён');
    if (save.matches?.final) lines.push(`Решающий матч · ${save.matches.final.opponent}: ${save.matches.final.score.join(':')}`);
  }
  const name = `${save.heroName} ${save.heroLast}`.trim();
  if (name) lines.push(`Менеджер: ${name}`);
  if (save.clubName) lines.push(`Клуб: «${save.clubName}»`);
  lines.push(`Доверие ${save.flags.trust}/3 · Репутация ${save.flags.rep}/3`);
  lines.push(`Игра ${save.flags.form}/3 · Касса ${save.flags.money}/3`);
  if (founding) {
    const style = save.flags.manager_style;
    if (style) lines.push(`Стиль управления: ${MANAGER_STYLES[style].title}`);
    const badges = INTERVIEW_GEAR.filter(item => save.gear?.includes(item.id)).map(item => item.badge);
    if (badges.length) lines.push(`Нашивки: ${badges.join(', ')}`);
    if (history.has('counter_deal')) lines.push('Первый договор: отчёт и реклама, без права решать за тренера');
    else if (history.has('full_deal')) lines.push('Первый договор: спонсор получил право согласовывать состав');
    else if (history.has('no_deal')) lines.push('Первый договор: предложение спонсора отклонено');
    if (history.has('away_rink')) lines.push('Лёд: матч перенесён на соседний каток');
    else if (history.has('repair')) lines.push('Лёд: оплачен срочный ремонт');
    else if (history.has('swap')) lines.push('Лёд: клубы обменялись домашними датами');
    return lines;
  }
  if (save.flags.first_pick) {
    const map = { lynx: 'Рысь', pillar: 'Столб', safe: 'Сейф' } as const;
    lines.push(`Лицо клуба: ${map[save.flags.first_pick]}`);
  }
  lines.push(save.flags.sanya_ally
    ? 'Капитан: Саня стал союзником'
    : 'Капитан: рабочая дистанция');
  if (save.flags.sponsor_deal) lines.push('Спонсор: полный пакет Романа принят');
  else if (history.has('haggle')) lines.push('Спонсор: условия урезаны на переговорах');
  else if (history.has('refuse')) lines.push('Спонсор: предложение отклонено');
  if (save.flags.shadow_trusted && history.has('earn')) lines.push('Тень: зарабатывает прощение делом');
  else if (save.flags.shadow_trusted) lines.push('Тень: оставлена советником под контролем');
  else if (history.has('kick')) lines.push('Тень: изгнана из командного чата');
  else if (save.flags.shadow_exposed) lines.push('Тень: разоблачена');
  if (save.flags.crisis === 'honor') lines.push('Кризис: выбрана честь');
  if (save.flags.crisis === 'calc') lines.push('Кризис: выбран расчёт');
  if (save.flags.crisis === 'team') lines.push('Кризис: решение отдано команде');
  if (history.has('shadow')) lines.push('Последняя минута: ход Тени');
  else if (history.has('sanya_play')) lines.push('Последняя минута: ставка на Саню');
  else if (history.has('sanya_cold')) lines.push('Последняя минута: жёсткий вызов капитану');
  else if (history.has('honor_line')) lines.push('Последняя минута: своя линия');
  else if (history.has('calm')) lines.push('Последняя минута: спокойная схема');
  if (save.flags.ending === 'win') lines.push('Итог: основание удалось');
  if (save.flags.ending === 'bitter') lines.push('Итог: горькая, но честная точка');
  return lines;
}
