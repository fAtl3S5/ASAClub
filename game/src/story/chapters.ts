/** Chapter metadata for the founding campaign comic runtime. */
export type StoryChapterId =
  | 'intro'
  | 'call'
  | 'arena'
  | 'ground'
  | 'locker'
  | 'roster'
  | 'money'
  | 'ice'
  | 'shadow'
  | 'finale';

export type StoryChapter = {
  id: StoryChapterId;
  n: number;
  title: string;
  line: string;
};

export const CHAPTERS: Record<StoryChapterId, StoryChapter> = {
  intro: { id: 'intro', n: 1, title: 'Пролог', line: 'Ночь, ноут и звонок, который не должен был случиться.' },
  call: { id: 'call', n: 2, title: 'Звонок', line: 'Черкасов не предлагает работу. Он предлагает пожар.' },
  arena: { id: 'arena', n: 3, title: 'Арена', line: 'Усатый, лёд и правда без презентаций.' },
  ground: { id: 'ground', n: 4, title: 'Территория', line: 'Дом и раздевалка — это и есть клуб.' },
  locker: { id: 'locker', n: 5, title: 'Капитан', line: 'Саня не верит словам. Только сиренам.' },
  roster: { id: 'roster', n: 6, title: 'Люди', line: 'Пак, лицо клуба, состав — политика в перчатках.' },
  money: { id: 'money', n: 7, title: 'Деньги', line: 'Спонсор улыбается. Цена всегда выше чека.' },
  ice: { id: 'ice', n: 8, title: 'Лёд', line: 'Первый матч. Характер громче кубка.' },
  shadow: { id: 'shadow', n: 9, title: 'Тень', line: 'Прошлое стучится в чат под чужим ником.' },
  finale: { id: 'finale', n: 10, title: 'Развязка', line: 'Последняя минута. Точка. Настоящая.' },
};

const seasonChapters: readonly [StoryChapterId, string, string][] = [
  ['intro', 'Домашний матч', 'Восемь секунд до сирены'],
  ['call', 'Неизвестный номер', 'Вечер дома'],
  ['arena', 'Собеседование', 'На следующее утро'],
  ['locker', 'Знакомство', 'За дверью раздевалки'],
  ['roster', 'Собрать команду', 'До первой заявки'],
  ['ground', 'Вне льда', 'Первая неделя'],
  ['ice', 'Первая игра', 'Последняя строка таблицы'],
  ['money', 'Договор', 'Отчёт к пятнице'],
  ['shadow', 'Компрессор', 'До матча двое суток'],
  ['finale', 'Последняя сирена', 'Конец первого круга'],
];

export function seasonChapter(id: StoryChapterId): StoryChapter {
  const index = seasonChapters.findIndex(([key]) => key === id);
  const [, title, line] = seasonChapters[index];
  return { id, n: index + 1, title, line };
}

/** Scene id → chapter. Unknown scenes fall back to intro. */
export const SCENE_CHAPTER: Record<string, StoryChapterId> = {
  offer: 'intro', skip1: 'intro', skip2: 'intro', name: 'intro', prologue: 'intro',
  call_ring: 'call', hangup_1: 'call', hangup_2: 'call', hangup_3: 'call', hangup_dead: 'call',
  call_hello: 'call', call_offer: 'call', call_terms: 'call', call_joke: 'call', call_yes: 'call',
  refuse1: 'call', refuse1b: 'call', refuse2: 'call', early_end: 'call', early_end2: 'call',
  arena: 'arena', arena_hi: 'arena', arena2: 'arena', arena3: 'arena',
  club_create: 'arena', club_done: 'arena', club_done2: 'arena',
  act2: 'ground', mission_house: 'ground', house_back: 'ground', mission_locker: 'ground',
  sanya: 'locker', sanya_q: 'locker', sanya2: 'locker', sanya3: 'locker',
  act3: 'roster', mission_starter: 'roster', starter_back: 'roster', roster: 'roster',
  pick_react: 'roster', mission_shop: 'roster', mission_collection: 'roster', mission_squad: 'roster',
  fight: 'roster', fight_sanya: 'roster', fight_rookie: 'roster', fight_both: 'roster', fight_drill: 'roster',
  act4: 'money', mission_market: 'money', sponsor_intro: 'money', sponsor: 'money', sponsor_press: 'money',
  shadow_hint: 'money', deal_take: 'money', deal_haggle: 'money', deal_refuse: 'money',
  shadow_who: 'money', shadow_reply: 'money', shadow_ok: 'money', shadow_no: 'money',
  act5: 'ice', mission_base: 'ice', base_back: 'ice', mission_play: 'ice', match: 'ice',
  match_def: 'ice', match_atk: 'ice', match_scheme: 'ice', match_to: 'ice', match_end: 'ice',
  mission_achievements: 'ice', mission_perks: 'ice',
  act6: 'shadow', reveal: 'shadow', reveal2: 'shadow', reveal3: 'shadow',
  shadow_kick: 'shadow', shadow_keep: 'shadow', shadow_earn: 'shadow', mission_locker_boost: 'shadow',
  crisis: 'finale', crisis_honor: 'finale', crisis_calc: 'finale', crisis_team: 'finale',
  final_match: 'finale', mission_final: 'finale', final_call: 'finale', ending_bridge: 'finale',
  end_win: 'finale', end_win2: 'finale', end_bitter: 'finale', end_bitter2: 'finale',
  epilogue_sponsor: 'finale', epilogue_shadow: 'finale', epilogue_sanya: 'finale',
  epilogue_crisis: 'finale', recap: 'finale',
};

export function chapterOf(sceneId: string): StoryChapter {
  const id = SCENE_CHAPTER[sceneId] || 'intro';
  return CHAPTERS[id];
}
