export type Emotion = 'neutral' | 'happy' | 'serious' | 'angry' | 'surprise';
export type SpeakerId = 'system' | 'hero' | 'mikhail' | 'usaty' | 'sanya' | 'roman' | 'shadow';

export type StoryChoice = {
  id: string;
  label: string;
  next: string;
  effects?: Array<{ flag: string; value?: boolean | string; bump?: [string, number] }>;
};

export type StoryMissionSpec = {
  route: string;
  next: string;
  cta: string;
  title: string;
  hint: string;
};

export type StoryScene = {
  id: string;
  kind?: 'dialog' | 'name' | 'club' | 'ending' | 'offer' | 'confirm' | 'mission';
  bg?: string;
  speaker?: SpeakerId;
  emotion?: Emotion;
  /** Full-bleed comic panel under `public/story/panels/`. */
  panel?: string;
  text: string;
  choices?: StoryChoice[];
  next?: string;
  input?: 'heroName';
  /** Send the athlete into a real hockey-manager screen, then resume the comic. */
  mission?: StoryMissionSpec;
};

const storyAsset = (path: string) => {
  const base = String(import.meta.env.BASE_URL || '/');
  const root = base.endsWith('/') ? base : `${base}/`;
  return `${root}story/${path}`;
};

const portrait = (who: string, emotion: Emotion = 'neutral') => {
  const map: Record<string, Partial<Record<Emotion, string>> & { neutral: string }> = {
    mikhail: {
      neutral: storyAsset('mikhail/neutral.jpg'),
      happy: storyAsset('mikhail/happy.jpg'),
      serious: storyAsset('mikhail/serious.jpg'),
    },
    usaty: {
      neutral: storyAsset('usaty/neutral.jpg'),
      happy: storyAsset('usaty/happy.jpg'),
      angry: storyAsset('usaty/angry.jpg'),
      surprise: storyAsset('usaty/surprise.jpg'),
      serious: storyAsset('usaty/serious.jpg'),
    },
    sanya: {
      neutral: storyAsset('sanya/neutral.jpg'),
      happy: storyAsset('sanya/happy.jpg'),
      serious: storyAsset('sanya/serious.jpg'),
    },
    roman: { neutral: storyAsset('roman/neutral.jpg'), serious: storyAsset('roman/neutral.jpg') },
    shadow: { neutral: storyAsset('shadow/neutral.jpg') },
  };
  const pack = map[who];
  if (!pack) return '';
  return pack[emotion] || pack.neutral;
};

export const storyPortrait = portrait;

/** Full-bleed key art for the founding-story title screen. */
export const storyOfferKeyArt = storyAsset('offer/keyart-v4.jpg');

const panel = (id: string) => storyAsset(`panels/${id}.jpg`);

/** Comic panel for a story beat; empty for offer/name form steps. */
export function storyPanel(scene: StoryScene): string {
  if (scene.kind === 'offer' || scene.kind === 'name' || scene.input === 'heroName') return '';
  if (scene.panel) return storyAsset(scene.panel);
  return panel(scene.id);
}

/**
 * Founding campaign: comic beats + real manager missions
 * (house → locker → collection → squad → market → base → play → finale).
 */
export const STORY: Record<string, StoryScene> = {
  offer: {
    id: 'offer', kind: 'offer', speaker: 'system', bg: 'arena',
    text: 'История, как ты поднимаешь клуб с нуля. Или сразу к своей команде — без пролога.',
    choices: [
      { id: 'play', label: 'Начать историю', next: 'name' },
      { id: 'skip', label: 'Сразу к клубу', next: 'skip1' },
    ],
  },
  skip1: {
    id: 'skip1', kind: 'confirm', speaker: 'system', bg: 'night', panel: 'panels/skip1.jpg',
    text: 'Точно без истории?\nПока клуб не создан — ещё можно вернуться.',
    choices: [
      { id: 'back', label: 'Ладно, хочу сюжет', next: 'offer' },
      { id: 'more', label: 'Да, без сюжета', next: 'skip2' },
    ],
  },
  skip2: {
    id: 'skip2', kind: 'confirm', speaker: 'system', bg: 'night', panel: 'panels/skip2.jpg',
    text: 'Последний раз.\nСоздашь клуб сам — этот пролог уже не откроется.',
    choices: [
      { id: 'back', label: 'Стоп. Хочу сюжет', next: 'offer' },
      { id: 'yes', label: 'Ок, без сюжета', next: '__skip_editor__' },
    ],
  },
  name: {
    id: 'name', kind: 'name', speaker: 'system', bg: 'night',
    text: 'Как тебя зовут?\nВ истории будут обращаться по имени.',
    input: 'heroName', next: 'call_ring',
  },
  call_ring: {
    id: 'call_ring', speaker: 'system', bg: 'night', panel: 'panels/call_ring.jpg',
    text: '02:14. Ноут. Тишина. Звонок: Михаил Черкасов · Академия ASA.',
    choices: [
      { id: 'accept', label: 'Взять трубку', next: 'call_offer' },
      { id: 'later', label: 'Дописать строку… и взять', next: 'call_offer', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'decline', label: 'Сбросить', next: 'call_again' },
    ],
  },
  call_again: {
    id: 'call_again', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_again.jpg',
    text: 'Я редко звоню второй раз. Не спам. Не «вакансия джуна».',
    next: 'call_offer',
  },
  call_offer: {
    id: 'call_offer', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: '{Имя}, Черкасов. ASA. У нас клуб, который почти закрыли. Нужен не звёздный игрок — человек, который не бежит, когда горит. Бери клуб.',
    choices: [
      { id: 'yes', label: 'Беру.', next: 'arena' },
      { id: 'ask', label: 'Сначала цифры: бюджет и полномочия.', next: 'arena', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'joke', label: 'Я коньки в жизни не надевал.', next: 'arena', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'no', label: 'Я кодер. Не менеджер. Откажусь.', next: 'refuse1' },
    ],
  },
  refuse1: {
    id: 'refuse1', speaker: 'mikhail', emotion: 'serious', panel: 'panels/refuse1.jpg',
    text: 'Понял. Тогда, скорее всего, его добьют без тебя.',
    choices: [
      { id: 'back', label: 'Погоди. Ещё раз про предложение', next: 'call_offer' },
      { id: 'go', label: 'Всё равно нет', next: 'refuse2' },
    ],
  },
  refuse2: {
    id: 'refuse2', kind: 'confirm', speaker: 'system', panel: 'panels/refuse2.jpg',
    text: 'На этом история может кончиться.\nПока клуб не создан — ещё можно передумать.',
    choices: [
      { id: 'back', label: 'Нет, хочу дальше', next: 'call_offer' },
      { id: 'end', label: 'Да, закрыть сюжет', next: 'early_end' },
    ],
  },
  early_end: {
    id: 'early_end', kind: 'ending', speaker: 'system', panel: 'panels/early_end.jpg',
    text: 'Ты остаёшься за ноутом. Клуб ASA ищет другого.\nМенеджер всё равно доступен — просто без этой истории.',
    choices: [{ id: 'out', label: 'К созданию клуба', next: '__skip_editor__' }],
  },
  arena: {
    id: 'arena', speaker: 'usaty', emotion: 'happy', bg: 'arena', panel: 'panels/arena.jpg',
    text: 'О. Живой. А то Черкасов опять тащит стажёра с презентацией на сорок слайдов.\nЯ Усатый. Слежу, чтоб лёд не сдох раньше клуба. Ты {Имя Фамилия}? Новый босс?',
    choices: [
      { id: 'a', label: 'Босс — громко. Давай без этого.', next: 'arena2', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'b', label: 'Да. И мне нужна правда, без прикрас.', next: 'arena2', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'c', label: 'Лёд жив — уже хорошо. Поехали.', next: 'arena2', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'd', label: 'Покажи дыры. Кассу, раздевалку, арену.', next: 'arena2', effects: [{ flag: 'form', bump: ['form', 1] }] },
    ],
  },
  arena2: {
    id: 'arena2', speaker: 'usaty', emotion: 'neutral', panel: 'panels/arena2.jpg',
    text: 'Коротко: раздевалка злая, касса дырявая, город помнит старые победы и свежие позоры.\nЧеркасов сказал — клуб должен появиться по-настоящему. Имя, город, цвета, герб.',
    next: 'club_create',
  },
  club_create: {
    id: 'club_create', kind: 'club', speaker: 'system', panel: 'panels/club_create.jpg',
    text: 'Создай клуб. После этого «начать сюжет с нуля» уже не получится.',
    next: 'club_done',
  },
  club_done: {
    id: 'club_done', speaker: 'usaty', emotion: 'surprise', panel: 'panels/club_done.jpg',
    text: '«{Клуб}». Хм. Либо возненавидят, либо начнут бояться. Норм.\nДальше не сказки — дом, раздевалка, состав, база.',
    next: 'act2',
  },

  /* —— Акт 2. Территория —— */
  act2: {
    id: 'act2', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: 'На бумаге клуб ничего не стоит. Дом, раздевалка, город у арены — вот это и есть клуб. Пройди сам.',
    next: 'mission_house',
  },
  mission_house: {
    id: 'mission_house', kind: 'mission', speaker: 'usaty', emotion: 'happy', panel: 'panels/mission_house.jpg',
    text: 'Сначала дом. Твой угол. Посмотри комнаты, поставь хоть что-то своё. Потом — раздевалка.',
    mission: {
      route: '/house',
      next: 'house_back',
      cta: 'Открыть дом менеджера',
      title: 'Дом',
      hint: 'Зайди в дом, осмотри комнаты / поставь вещь, потом вернись.',
    },
  },
  house_back: {
    id: 'house_back', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_house.jpg',
    text: 'Жить можно. Теперь раздевалка — там пахнет потом, не презентациями.',
    next: 'mission_locker',
  },
  mission_locker: {
    id: 'mission_locker', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_locker.jpg',
    text: 'Открой раздевалку. Шкафы, форма, уют. Это штаб, не декорация.',
    mission: {
      route: '/locker',
      next: 'sanya',
      cta: 'Открыть раздевалку',
      title: 'Раздевалка',
      hint: 'Осмотри раздевалку, потом вернись к сюжету.',
    },
  },
  sanya: {
    id: 'sanya', speaker: 'sanya', emotion: 'neutral', bg: 'locker', panel: 'panels/sanya.jpg',
    text: 'Ты тот айтишник?\n{Имя}, мне плевать на твои звёзды на GitHub. Тут считают только то, что между сиренами.',
    choices: [
      { id: 'hard', label: 'Ок. Покажи стандарт — кто тянет, остаётся.', next: 'sanya2', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'honest', label: 'Я новичок. Но врать вам не буду.', next: 'sanya2', effects: [{ flag: 'trust', bump: ['trust', 1] }, { flag: 'sanya_ally', value: true }] },
      { id: 'joke', label: 'Звёзд хватает. На льду — ноль. Починим.', next: 'sanya2', effects: [{ flag: 'trust', bump: ['trust', 1] }, { flag: 'sanya_ally', value: true }] },
    ],
  },
  sanya2: {
    id: 'sanya2', speaker: 'sanya', emotion: 'happy', panel: 'panels/sanya2.jpg',
    text: 'Ладно. Первую неделю не геройствуй. Слушай лёд. И Усатого — он дурак только с виду.',
    next: 'sanya3',
  },
  sanya3: {
    id: 'sanya3', speaker: 'usaty', emotion: 'angry', panel: 'panels/sanya3.jpg',
    text: 'Я всё слышал!\nШутки потом. Состав сам себя не соберёт.',
    next: 'act3',
  },

  /* —— Акт 3. Люди на льду —— */
  act3: {
    id: 'act3', speaker: 'usaty', emotion: 'neutral', panel: 'panels/roster.jpg',
    text: 'Черкасов выбил стартовый набор. Не звёзды. Но люди.\nСначала забери пак — потом решим, кто «лицо».',
    next: 'mission_starter',
  },
  mission_starter: {
    id: 'mission_starter', kind: 'mission', speaker: 'usaty', emotion: 'happy', panel: 'panels/mission_collection.jpg',
    text: 'Магазин паков. Забери стартовый или рвани первый пак. Без карточек дальше не о чем говорить.',
    mission: {
      route: '/cardgame?tab=shop&store=packs',
      next: 'roster',
      cta: 'Открыть паки',
      title: 'Стартовый пак',
      hint: 'Забери стартовый набор или открой пак, потом вернись.',
    },
  },
  roster: {
    id: 'roster', speaker: 'usaty', emotion: 'neutral', panel: 'panels/roster.jpg',
    text: 'Кого первым повесишь «лицом клуба»?\nСтиль, не приговор. Но раздевалка запомнит.',
    choices: [
      { id: 'lynx', label: '«Рысь» — быстрый форвард, горячая голова', next: 'mission_shop', effects: [{ flag: 'first_pick', value: 'lynx' }, { flag: 'form', bump: ['form', 1] }] },
      { id: 'pillar', label: '«Столб» — спокойный защитник', next: 'mission_shop', effects: [{ flag: 'first_pick', value: 'pillar' }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'safe', label: '«Сейф» — вратарь-молчун', next: 'mission_shop', effects: [{ flag: 'first_pick', value: 'safe' }, { flag: 'rep', bump: ['rep', 1] }] },
    ],
  },
  mission_shop: {
    id: 'mission_shop', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_market.jpg',
    text: 'Каталог. Нет «лица» — купи. Уже есть — глянь и возвращайся.',
    mission: {
      route: '/cardgame?tab=shop&store=players',
      next: 'mission_collection',
      cta: 'Открыть каталог',
      title: 'Каталог',
      hint: 'Посмотри / купи игрока, потом вернись.',
    },
  },
  mission_collection: {
    id: 'mission_collection', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_collection.jpg',
    text: 'Коллекция. Своих отметь, кого надо — качни. Потом на лёд.',
    mission: {
      route: '/cardgame?tab=collection',
      next: 'mission_squad',
      cta: 'Открыть коллекцию',
      title: 'Коллекция',
      hint: 'Зайди в коллекцию, потом вернись.',
    },
  },
  mission_squad: {
    id: 'mission_squad', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_squad.jpg',
    text: 'Состав. Поставь кого видишь. Мне на красоту плевать — нужен рабочий набор.',
    mission: {
      route: '/cardgame?tab=squad',
      next: 'fight',
      cta: 'Открыть состав',
      title: 'Состав',
      hint: 'Расставь игроков, потом вернись.',
    },
  },
  fight: {
    id: 'fight', speaker: 'usaty', emotion: 'angry', bg: 'locker', panel: 'panels/fight.jpg',
    text: 'Классика. Новичок орёт, что во вторую тройку не пойдёт. Саня уже чемодан достал.\n{Имя}, слово твоё.',
    choices: [
      { id: 'sanya', label: 'Саня прав. Точка.', next: 'act4', effects: [{ flag: 'sanya_ally', value: true }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'rookie', label: 'Новичку — шанс в основе на матч', next: 'act4', effects: [{ flag: 'form', bump: ['form', 1] }, { flag: 'trust', bump: ['trust', -1] }] },
      { id: 'both', label: 'Оба закроете рты. Докажете на льду.', next: 'act4', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'drill', label: 'Утром спарринг 1 на 1. Победитель — в основе', next: 'act4', effects: [{ flag: 'form', bump: ['form', 1] }, { flag: 'rep', bump: ['rep', 1] }] },
    ],
  },

  /* —— Акт 4. Деньги —— */
  act4: {
    id: 'act4', speaker: 'usaty', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: 'Пока орали — в офис заехал человек в дорогом пальто.\nИ рынок не ждёт. Сначала глянь цены — потом спонсор.',
    next: 'mission_market',
  },
  mission_market: {
    id: 'mission_market', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_market.jpg',
    text: 'Рынок. Пойми, за сколько людей продают. Даже если ничего не купишь — цифры должны быть в голове.',
    mission: {
      route: '/cardgame?tab=market',
      next: 'sponsor',
      cta: 'Открыть рынок',
      title: 'Рынок',
      hint: 'Загляни на рынок, потом вернись.',
    },
  },
  sponsor: {
    id: 'sponsor', speaker: 'roman', emotion: 'serious', bg: 'office', panel: 'panels/sponsor.jpg',
    text: '{Имя Фамилия}. Коротко: вам нужны деньги. Мне — результат и лояльность.\nПакет щедрый. Условия жёсткие. Пресса слушает меня. Иногда раньше вас.',
    next: 'shadow_hint',
  },
  shadow_hint: {
    id: 'shadow_hint', speaker: 'shadow', emotion: 'neutral', panel: 'panels/shadow_hint.jpg',
    text: 'Не подписывай всё подряд. У него цена всегда выше чека.',
    choices: [
      { id: 'take', label: 'Берём пакет Романа Борисовича', next: 'shadow_who', effects: [{ flag: 'sponsor_deal', value: true }, { flag: 'money', bump: ['money', 2] }, { flag: 'rep', bump: ['rep', -1] }] },
      { id: 'haggle', label: 'Торгуемся: меньше денег — меньше крючков', next: 'shadow_who', effects: [{ flag: 'money', bump: ['money', 1] }] },
      { id: 'refuse', label: 'Отказать', next: 'shadow_who', effects: [{ flag: 'rep', bump: ['rep', 1] }, { flag: 'money', bump: ['money', -1] }] },
    ],
  },
  shadow_who: {
    id: 'shadow_who', speaker: 'shadow', panel: 'panels/shadow_who.jpg',
    text: 'Первый матч сольют, если полезешь красотой. Простая схема. И спонсора в раздевалку не пускай.',
    choices: [
      { id: 'who', label: 'Кто ты?', next: 'shadow_reply' },
      { id: 'trust', label: 'Принято.', next: 'act5', effects: [{ flag: 'shadow_trusted', value: true }] },
      { id: 'no', label: 'Анонимы мне не нужны.', next: 'act5', effects: [{ flag: 'shadow_trusted', value: false }] },
    ],
  },
  shadow_reply: {
    id: 'shadow_reply', speaker: 'shadow', panel: 'panels/shadow_reply.jpg',
    text: 'Тот, кто уже наступил на эти грабли.',
    next: 'act5',
  },

  /* —— Акт 5. База и первый матч —— */
  act5: {
    id: 'act5', speaker: 'usaty', emotion: 'serious', bg: 'arena', panel: 'panels/base.jpg',
    text: 'Арена живая, но еле дышит. Без базы матч будет стыдом.\nСначала территория — потом сирена.',
    next: 'mission_base',
  },
  mission_base: {
    id: 'mission_base', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_base.jpg',
    text: 'База. Арена, здания, город — сделай хоть один шаг. Это уже игра, не картинка.',
    mission: {
      route: '/cardgame?tab=base',
      next: 'mission_play',
      cta: 'Открыть базу',
      title: 'База / арена',
      hint: 'Зайди на базу, сделай что-то, потом вернись.',
    },
  },
  mission_play: {
    id: 'mission_play', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_play.jpg',
    text: 'Хватит готовиться. Сезон. Сыграй матч с периодами.\nВ первой смене не геройствуй.',
    mission: {
      route: '/cardgame?tab=season',
      next: 'match',
      cta: 'Открыть сезон',
      title: 'Первый матч',
      hint: 'Сыграй матч в сезоне, потом вернись.',
    },
  },
  match: {
    id: 'match', speaker: 'usaty', emotion: 'serious', bg: 'ice', panel: 'panels/match.jpg',
    text: 'Середина. Кризис. Саня орёт через бортик:\n«{Имя}! Сейчас решай!»',
    choices: [
      { id: 'def', label: 'Держать оборону', next: 'match_end', effects: [{ flag: 'form', bump: ['form', 1] }] },
      { id: 'atk', label: 'Рискнуть атакой', next: 'match_end', effects: [{ flag: 'form', bump: ['form', 1] }] },
      { id: 'scheme', label: 'Простая схема — как советовали', next: 'match_end', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'timeout', label: 'Тайм-аут. Переставить звенья', next: 'match_end', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
    ],
  },
  match_end: {
    id: 'match_end', speaker: 'mikhail', emotion: 'happy', panel: 'panels/match_end.jpg',
    text: 'Первый матч — не кубок. Характер.\nЗабери, что заработал. Дальше будет грязнее.',
    next: 'mission_achievements',
  },
  mission_achievements: {
    id: 'mission_achievements', kind: 'mission', speaker: 'mikhail', emotion: 'happy', panel: 'panels/match_end.jpg',
    text: 'Достижения. Есть награда — забери. Кто забывает награды, кормит только спонсора.',
    mission: {
      route: '/cardgame?tab=achievements',
      next: 'mission_perks',
      cta: 'Открыть достижения',
      title: 'Достижения',
      hint: 'Забери награды, потом вернись.',
    },
  },
  mission_perks: {
    id: 'mission_perks', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_squad.jpg',
    text: 'Перки. Купи или надень хоть один. Мелочь — а на льду чувствуется.',
    mission: {
      route: '/cardgame?tab=shop&store=perks',
      next: 'act6',
      cta: 'Открыть перки',
      title: 'Перки',
      hint: 'Купи / надень перк, потом вернись.',
    },
  },

  /* —— Акт 6. Тень и кризис —— */
  act6: {
    id: 'act6', speaker: 'usaty', emotion: 'surprise', panel: 'panels/reveal.jpg',
    text: 'Стоп. Этот стиль в чате…\nЯ с этим человеком после поражений огурцы жрал три сезона.',
    next: 'reveal',
  },
  reveal: {
    id: 'reveal', speaker: 'usaty', emotion: 'surprise', panel: 'panels/reveal.jpg',
    text: 'Тень — не призрак. Бывший менеджер нашего клуба. Тот, после кого мы почти сдохли.',
    next: 'reveal2',
  },
  reveal2: {
    id: 'reveal2', speaker: 'shadow', panel: 'panels/reveal2.jpg',
    text: '…Значит, Усатый ещё нюхает.\nДа. Я слил клуб. Думал, что умнее всех. Теперь либо помогаю тебе не повторить — либо проверяю, не такой же ли ты.',
    choices: [
      { id: 'kick', label: 'Выгнать из чата. Навсегда.', next: 'mission_locker_boost', effects: [{ flag: 'shadow_exposed', value: true }, { flag: 'shadow_trusted', value: false }] },
      { id: 'keep', label: 'Оставить советником. Под контролем.', next: 'mission_locker_boost', effects: [{ flag: 'shadow_exposed', value: true }] },
      { id: 'earn', label: 'Прощение — только делом.', next: 'mission_locker_boost', effects: [{ flag: 'shadow_exposed', value: true }, { flag: 'shadow_trusted', value: true }] },
    ],
  },
  mission_locker_boost: {
    id: 'mission_locker_boost', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_locker.jpg',
    text: 'Перед решающим давлением нужен быт. Вернись в раздевалку — уют или то, чего не хватает.',
    mission: {
      route: '/locker',
      next: 'crisis',
      cta: 'Усилить раздевалку',
      title: 'Быт раздевалки',
      hint: 'Улучши раздевалку, потом вернись.',
    },
  },
  crisis: {
    id: 'crisis', speaker: 'mikhail', emotion: 'serious', bg: 'office', panel: 'panels/crisis.jpg',
    text: 'Это твоя развилка, {Имя}. Не моя.\nПеред решающим матчем давят все: спонсор, пресса, раздевалка.',
    choices: [
      { id: 'honor', label: 'Честь. Токсичному давлению — нет.', next: 'final_match', effects: [{ flag: 'crisis', value: 'honor' }, { flag: 'rep', bump: ['rep', 2] }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'calc', label: 'Расчёт. Усиление ценой компромисса.', next: 'final_match', effects: [{ flag: 'crisis', value: 'calc' }, { flag: 'money', bump: ['money', 1] }, { flag: 'form', bump: ['form', 1] }, { flag: 'trust', bump: ['trust', -1] }] },
      { id: 'team', label: 'Команда. Ключевое слово — Сане и Усатому.', next: 'final_match', effects: [{ flag: 'crisis', value: 'team' }, { flag: 'trust', bump: ['trust', 2] }, { flag: 'sanya_ally', value: true }] },
    ],
  },

  /* —— Акт 7. Финал —— */
  final_match: {
    id: 'final_match', speaker: 'sanya', emotion: 'serious', bg: 'ice', panel: 'panels/final_match.jpg',
    text: 'Решающий. Проверь состав ещё раз — и выходи.\nПоследняя минута будет твоей.',
    next: 'mission_final',
  },
  mission_final: {
    id: 'mission_final', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_final.jpg',
    text: 'Сезон. Глянь состав, если надо, и сыграй решающий.',
    mission: {
      route: '/cardgame?tab=season',
      next: 'final_call',
      cta: 'К решающему матчу',
      title: 'Решающий матч',
      hint: 'Сыграй матч в сезоне, потом вернись.',
    },
  },
  final_call: {
    id: 'final_call', speaker: 'sanya', emotion: 'serious', panel: 'panels/final_match.jpg',
    text: 'Последняя минута. {Имя}, сейчас — твоё.',
    choices: [
      { id: 'calm', label: 'Тайм-аут. Спокойная схема.', next: '__ending__' },
      { id: 'sanya', label: 'Персональное задание Сане', next: '__ending__' },
      { id: 'shadow', label: 'Ход по подсказке Тени (если ещё с нами)', next: '__ending__' },
    ],
  },
  end_win: {
    id: 'end_win', kind: 'ending', speaker: 'mikhail', emotion: 'happy', panel: 'panels/end_win.jpg',
    text: 'Клуб на ногах. Дом, раздевалка, состав, база, рынок, матчи — основание пройдено.\nДальше франшиза твоя, {Имя Фамилия}. Играй.',
    choices: [{ id: 'go', label: 'В свободный менеджер', next: '__finish__' }],
  },
  end_bitter: {
    id: 'end_bitter', kind: 'ending', speaker: 'mikhail', emotion: 'serious', panel: 'panels/end_bitter.jpg',
    text: 'Менеджера проверяют не только кубками, {Имя}.\nТы не сбежал и прошёл территорию. Пролог закрыт. Дальше — сам.',
    choices: [{ id: 'go', label: 'В свободный менеджер', next: '__finish__' }],
  },
};

export function fillText(text: string, heroName: string, heroLast: string, clubName?: string) {
  return text
    .split('{Имя Фамилия}').join(`${heroName} ${heroLast}`.trim())
    .split('{Имя}').join(heroName || 'Герой')
    .split('{Фамилия}').join(heroLast || '')
    .split('{Клуб}').join(clubName || 'Клуб');
}

export function speakerLabel(id: SpeakerId, heroName: string) {
  return ({
    system: 'ASA',
    hero: heroName || 'Герой',
    mikhail: 'Михаил Черкасов',
    usaty: 'Усатый',
    sanya: 'Саня',
    roman: 'Роман Борисович',
    shadow: 'Тень',
  } as const)[id];
}

export function scoreEnding(flags: { trust: number; money: number; form: number; rep: number; sanya_ally: boolean; shadow_trusted: boolean }) {
  const score = flags.trust + flags.form + flags.rep + Math.max(0, flags.money) + (flags.sanya_ally ? 1 : 0) + (flags.shadow_trusted ? 1 : 0);
  return score >= 8 ? 'win' : 'bitter';
}
