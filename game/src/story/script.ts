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
    text: 'Полный сюжет основания: дом, раздевалка, состав, база, рынок и матчи внутри хоккейного менеджера — или сразу к команде.',
    choices: [
      { id: 'play', label: 'Начать кампанию', next: 'name' },
      { id: 'skip', label: 'Сразу создать клуб', next: 'skip1' },
    ],
  },
  skip1: {
    id: 'skip1', kind: 'confirm', speaker: 'system', bg: 'night', panel: 'panels/skip1.jpg',
    text: 'Точно без сюжета?\nПока клуб не создан, к истории ещё можно вернуться. После создания — уже нет.',
    choices: [
      { id: 'back', label: 'Вернуться к сюжету', next: 'offer' },
      { id: 'more', label: 'Да, без сюжета', next: 'skip2' },
    ],
  },
  skip2: {
    id: 'skip2', kind: 'confirm', speaker: 'system', bg: 'night', panel: 'panels/skip2.jpg',
    text: 'Последнее подтверждение.\nСоздашь клуб вручную — сюжет основания больше не откроется.',
    choices: [
      { id: 'back', label: 'Хочу сюжет', next: 'offer' },
      { id: 'yes', label: 'Точно без сюжета', next: '__skip_editor__' },
    ],
  },
  name: {
    id: 'name', kind: 'name', speaker: 'system', bg: 'night',
    text: 'Как зовут героя?\nМожно своё имя — так к тебе будут обращаться в истории.',
    input: 'heroName', next: 'call_ring',
  },
  call_ring: {
    id: 'call_ring', speaker: 'system', bg: 'night', panel: 'panels/call_ring.jpg',
    text: '02:14. Ноутбук, код, тишина. Входящий вызов: Михаил Черкасов · Академия ASA.',
    choices: [
      { id: 'accept', label: 'Принять звонок', next: 'call_offer' },
      { id: 'later', label: 'Сначала дописать коммит… и взять трубку', next: 'call_offer', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'decline', label: 'Сбросить', next: 'call_again' },
    ],
  },
  call_again: {
    id: 'call_again', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_again.jpg',
    text: 'Я редко звоню дважды. Это не спам и не вакансия джуна.',
    next: 'call_offer',
  },
  call_offer: {
    id: 'call_offer', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: '{Имя}, меня зовут Михаил Черкасов. Академия ASA. У нас есть клуб, который вот-вот закроют. Нужен не звезда льда — человек, который умеет решать, когда всё горит. Предлагаю тебе возглавить клуб.',
    choices: [
      { id: 'yes', label: 'Звучит безумно. Я в деле.', next: 'arena' },
      { id: 'ask', label: 'Сначала условия: бюджет, власть, сроки.', next: 'arena', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'joke', label: 'Хоккей? Я даже коньки в детстве не носил.', next: 'arena', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'no', label: 'Я программист, не менеджер. Откажусь.', next: 'refuse1' },
    ],
  },
  refuse1: {
    id: 'refuse1', speaker: 'mikhail', emotion: 'serious', panel: 'panels/refuse1.jpg',
    text: 'Понял. Тогда клуб, скорее всего, добьют без тебя.',
    choices: [
      { id: 'back', label: 'Вернуться к предложению', next: 'call_offer' },
      { id: 'go', label: 'Всё равно отказаться', next: 'refuse2' },
    ],
  },
  refuse2: {
    id: 'refuse2', kind: 'confirm', speaker: 'system', panel: 'panels/refuse2.jpg',
    text: 'Сюжет может закончиться прямо сейчас. Пока клуб не создан — ещё можно передумать. После создания клуба история основания закроется. Уверен?',
    choices: [
      { id: 'back', label: 'Нет, хочу сюжет', next: 'call_offer' },
      { id: 'end', label: 'Да, закрыть сюжет', next: 'early_end' },
    ],
  },
  early_end: {
    id: 'early_end', kind: 'ending', speaker: 'system', panel: 'panels/early_end.jpg',
    text: 'Ты остаёшься за ноутбуком. Клуб ASA ждёт другого менеджера. Хоккейный менеджер можно открыть без сюжетной кампании — пока клуб не создан, историю ещё можно начать с экрана входа.',
    choices: [{ id: 'out', label: 'К созданию клуба', next: '__skip_editor__' }],
  },
  arena: {
    id: 'arena', speaker: 'usaty', emotion: 'happy', bg: 'arena', panel: 'panels/arena.jpg',
    text: 'О. Живой. Я уж думал, Черкасов опять пришлёт стажёра с презентацией на сорок слайдов. Я Усатый. Тут смотрю, чтобы лёд не умер раньше клуба. Ты, значит, {Имя Фамилия}? Новый босс?',
    choices: [
      { id: 'a', label: 'Босс — громко. Давай без пафоса.', next: 'arena2', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'b', label: 'Да. И мне нужна правда, без прикрас.', next: 'arena2', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'c', label: 'Если лёд жив — уже неплохо. Поехали.', next: 'arena2', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'd', label: 'Покажи дыры. Деньги, раздевалку, арену — всё.', next: 'arena2', effects: [{ flag: 'form', bump: ['form', 1] }] },
    ],
  },
  arena2: {
    id: 'arena2', speaker: 'usaty', emotion: 'neutral', panel: 'panels/arena2.jpg',
    text: 'Правда простая: раздевалка злая, касса дырявая, город помнит старые победы и новые позоры. Черкасов сказал — клуб должен появиться по-настоящему. Имя, город, цвета, герб.',
    next: 'club_create',
  },
  club_create: {
    id: 'club_create', kind: 'club', speaker: 'system', panel: 'panels/club_create.jpg',
    text: 'Создай клуб. Это настоящая команда хоккейного менеджера — после этого сюжет основания уже нельзя будет начать «с нуля» без клуба.',
    next: 'club_done',
  },
  club_done: {
    id: 'club_done', speaker: 'usaty', emotion: 'surprise', panel: 'panels/club_done.jpg',
    text: '«{Клуб}». Хм. Звучит так, будто нас либо возненавидят, либо начнут бояться. Норм. Дальше — не сказки: дом, раздевалка, состав, база. Живой менеджер.',
    next: 'act2',
  },

  /* —— Акт 2. Территория —— */
  act2: {
    id: 'act2', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: 'Клуб на бумаге ничего не стоит. Дом менеджера, раздевалка, город у арены — это и есть клуб. Пройди территорию сам.',
    next: 'mission_house',
  },
  mission_house: {
    id: 'mission_house', kind: 'mission', speaker: 'usaty', emotion: 'happy', panel: 'panels/mission_house.jpg',
    text: 'Сначала дом. Это твой угол: посмотри комнаты, поставь хоть что-то своё. Потом — раздевалка.',
    mission: {
      route: '/house',
      next: 'house_back',
      cta: 'Открыть дом менеджера',
      title: 'Дом',
      hint: 'Зайди в дом, осмотри комнаты / поставь вещь, затем вернись к сюжету.',
    },
  },
  house_back: {
    id: 'house_back', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_house.jpg',
    text: 'Жить можно. Теперь раздевалка — там пахнет потом и правдой, не презентациями.',
    next: 'mission_locker',
  },
  mission_locker: {
    id: 'mission_locker', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_locker.jpg',
    text: 'Открой раздевалку. Походи, глянь шкафы, форму, уют. Это штаб команды, не декорация.',
    mission: {
      route: '/locker',
      next: 'sanya',
      cta: 'Открыть раздевалку',
      title: 'Раздевалка',
      hint: 'Осмотри раздевалку (и при желании поставь/купи мелочь), затем вернись к сюжету.',
    },
  },
  sanya: {
    id: 'sanya', speaker: 'sanya', emotion: 'neutral', bg: 'locker', panel: 'panels/sanya.jpg',
    text: 'Ты тот самый айтишник? Слушай, {Имя}, мне без разницы, сколько у тебя звёзд на GitHub. Тут считают только то, что происходит между сиренами.',
    choices: [
      { id: 'hard', label: 'Тогда покажи стандарт. Кто тянет — остаётся.', next: 'sanya2', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'honest', label: 'Я тут новичок. Но врать раздевалке не буду.', next: 'sanya2', effects: [{ flag: 'trust', bump: ['trust', 1] }, { flag: 'sanya_ally', value: true }] },
      { id: 'joke', label: 'Звёзд на GitHub хватает. На льду пока ноль. Исправим.', next: 'sanya2', effects: [{ flag: 'trust', bump: ['trust', 1] }, { flag: 'sanya_ally', value: true }] },
    ],
  },
  sanya2: {
    id: 'sanya2', speaker: 'sanya', emotion: 'happy', panel: 'panels/sanya2.jpg',
    text: 'Ладно. Первую неделю не геройствуй. Слушай лёд. И Усатого — он дурак только с виду.',
    next: 'sanya3',
  },
  sanya3: {
    id: 'sanya3', speaker: 'usaty', emotion: 'angry', panel: 'panels/sanya3.jpg',
    text: 'Я всё слышал! Ладно, шутки потом. Состав сам себя не соберёт.',
    next: 'act3',
  },

  /* —— Акт 3. Люди на льду —— */
  act3: {
    id: 'act3', speaker: 'usaty', emotion: 'neutral', panel: 'panels/roster.jpg',
    text: 'Черкасов выбил стартовый набор. Не звёзды. Но люди. Сначала забери пак — потом решим, кто «лицо клуба».',
    next: 'mission_starter',
  },
  mission_starter: {
    id: 'mission_starter', kind: 'mission', speaker: 'usaty', emotion: 'happy', panel: 'panels/mission_collection.jpg',
    text: 'Открой магазин паков. Забери стартовый набор / открой первый пак — без карточек дальше не о чем говорить.',
    mission: {
      route: '/cardgame?tab=shop&store=packs',
      next: 'roster',
      cta: 'Открыть паки',
      title: 'Стартовый пак',
      hint: 'Забери стартовый набор или открой пак, затем вернись к сюжету.',
    },
  },
  roster: {
    id: 'roster', speaker: 'usaty', emotion: 'neutral', panel: 'panels/roster.jpg',
    text: 'Кого первым сделаешь «лицом клуба»? Это стиль, не приговор — но раздевалка запомнит.',
    choices: [
      { id: 'lynx', label: '«Рысь» — быстрый форвард, горячая голова', next: 'mission_shop', effects: [{ flag: 'first_pick', value: 'lynx' }, { flag: 'form', bump: ['form', 1] }] },
      { id: 'pillar', label: '«Столб» — спокойный защитник', next: 'mission_shop', effects: [{ flag: 'first_pick', value: 'pillar' }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'safe', label: '«Сейф» — вратарь-молчун', next: 'mission_shop', effects: [{ flag: 'first_pick', value: 'safe' }, { flag: 'rep', bump: ['rep', 1] }] },
    ],
  },
  mission_shop: {
    id: 'mission_shop', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_market.jpg',
    text: 'Зайди в каталог игроков. Если не хватает «лица» — купи. Если уже есть в коллекции — просто сверься и возвращайся.',
    mission: {
      route: '/cardgame?tab=shop&store=players',
      next: 'mission_collection',
      cta: 'Открыть каталог игроков',
      title: 'Каталог',
      hint: 'Посмотри / купи игрока в каталоге, затем вернись к сюжету.',
    },
  },
  mission_collection: {
    id: 'mission_collection', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_collection.jpg',
    text: 'Теперь коллекция. Отметь своих, прокачай кого надо — и пойдём ставить на лёд.',
    mission: {
      route: '/cardgame?tab=collection',
      next: 'mission_squad',
      cta: 'Открыть коллекцию',
      title: 'Коллекция',
      hint: 'Зайди в коллекцию, затем вернись к сюжету.',
    },
  },
  mission_squad: {
    id: 'mission_squad', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_squad.jpg',
    text: 'Теперь состав. Поставь кого видишь на роли. Мне плевать на красоту — нужен хоть один рабочий набор.',
    mission: {
      route: '/cardgame?tab=squad',
      next: 'fight',
      cta: 'Открыть состав',
      title: 'Состав',
      hint: 'Расставь игроков в составе, затем вернись к сюжету.',
    },
  },
  fight: {
    id: 'fight', speaker: 'usaty', emotion: 'angry', bg: 'locker', panel: 'panels/fight.jpg',
    text: 'О, классика. Новичок орёт, что не будет кататься во вторую тройку. Саня уже достал чемодан. {Имя}, слово за тобой.',
    choices: [
      { id: 'sanya', label: 'Поддержать Саню', next: 'act4', effects: [{ flag: 'sanya_ally', value: true }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'rookie', label: 'Дать новичку шанс в основе на матч', next: 'act4', effects: [{ flag: 'form', bump: ['form', 1] }, { flag: 'trust', bump: ['trust', -1] }] },
      { id: 'both', label: 'Оба закроете рот и докажете на льду', next: 'act4', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'drill', label: 'Завтра утро: спарринг один на один. Победитель — в основе', next: 'act4', effects: [{ flag: 'form', bump: ['form', 1] }, { flag: 'rep', bump: ['rep', 1] }] },
    ],
  },

  /* —— Акт 4. Деньги —— */
  act4: {
    id: 'act4', speaker: 'usaty', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: 'Пока вы орали, в офис приехал человек в дорогом пальто. И ещё: рынок не ждёт. Сначала глянь цены — потом спонсор.',
    next: 'mission_market',
  },
  mission_market: {
    id: 'mission_market', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_market.jpg',
    text: 'Открой рынок. Пойми, за сколько продают людей. Даже если ничего не купишь — цифры в голове должны быть.',
    mission: {
      route: '/cardgame?tab=market',
      next: 'sponsor',
      cta: 'Открыть рынок',
      title: 'Рынок',
      hint: 'Загляни на рынок трансферов, затем вернись к сюжету.',
    },
  },
  sponsor: {
    id: 'sponsor', speaker: 'roman', emotion: 'serious', bg: 'office', panel: 'panels/sponsor.jpg',
    text: '{Имя Фамилия}. Коротко: клубу нужны деньги. Мне нужен результат и лояльность. Пакет спонсора — щедрый. Условия — жёсткие. Пресса слушает меня. Иногда раньше, чем вас.',
    next: 'shadow_hint',
  },
  shadow_hint: {
    id: 'shadow_hint', speaker: 'shadow', emotion: 'neutral', panel: 'panels/shadow_hint.jpg',
    text: 'Не подписывай всё подряд. У этого человека цена всегда выше чека.',
    choices: [
      { id: 'take', label: 'Принять пакет Романа Борисовича', next: 'shadow_who', effects: [{ flag: 'sponsor_deal', value: true }, { flag: 'money', bump: ['money', 2] }, { flag: 'rep', bump: ['rep', -1] }] },
      { id: 'haggle', label: 'Торговаться: меньше денег — меньше оков', next: 'shadow_who', effects: [{ flag: 'money', bump: ['money', 1] }] },
      { id: 'refuse', label: 'Отказать спонсору', next: 'shadow_who', effects: [{ flag: 'rep', bump: ['rep', 1] }, { flag: 'money', bump: ['money', -1] }] },
    ],
  },
  shadow_who: {
    id: 'shadow_who', speaker: 'shadow', panel: 'panels/shadow_who.jpg',
    text: 'Первый матч сольют, если выйдешь «красотой». Поставь простую схему. И не пускай спонсора в раздевалку.',
    choices: [
      { id: 'who', label: 'Кто ты?', next: 'shadow_reply' },
      { id: 'trust', label: 'Принято. Слушаю.', next: 'act5', effects: [{ flag: 'shadow_trusted', value: true }] },
      { id: 'no', label: 'Мне не нужны анонимы.', next: 'act5', effects: [{ flag: 'shadow_trusted', value: false }] },
    ],
  },
  shadow_reply: {
    id: 'shadow_reply', speaker: 'shadow', panel: 'panels/shadow_reply.jpg',
    text: 'Человек, который уже наступил на эти грабли.',
    next: 'act5',
  },

  /* —— Акт 5. База и первый матч —— */
  act5: {
    id: 'act5', speaker: 'usaty', emotion: 'serious', bg: 'arena', panel: 'panels/base.jpg',
    text: 'Арена живая, но еле. Без базы матч будет стыдом. Сначала территория — потом сирена.',
    next: 'mission_base',
  },
  mission_base: {
    id: 'mission_base', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_base.jpg',
    text: 'Открой базу клуба. Арена, здания, город — поставь или прокачай первый шаг. Это уже менеджер, не комикс.',
    mission: {
      route: '/cardgame?tab=base',
      next: 'mission_play',
      cta: 'Открыть базу и арену',
      title: 'База / арена',
      hint: 'Зайди на базу клуба, сделай действие, затем вернись к сюжету.',
    },
  },
  mission_play: {
    id: 'mission_play', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_play.jpg',
    text: 'Хватит готовиться. Открой сезон и сыграй матч лестницы — живой, с периодами. Не геройствуй в первой смене.',
    mission: {
      route: '/cardgame?tab=season',
      next: 'match',
      cta: 'Открыть сезон · сыграть',
      title: 'Первый матч',
      hint: 'В сезоне сыграй матч (PvE), затем вернись к сюжету.',
    },
  },
  match: {
    id: 'match', speaker: 'usaty', emotion: 'serious', bg: 'ice', panel: 'panels/match.jpg',
    text: 'Середина игры — кризис. Саня орёт через бортик: «{Имя}, сейчас решай!»',
    choices: [
      { id: 'def', label: 'Держать оборону', next: 'match_end', effects: [{ flag: 'form', bump: ['form', 1] }] },
      { id: 'atk', label: 'Рискнуть атакой', next: 'match_end', effects: [{ flag: 'form', bump: ['form', 1] }] },
      { id: 'scheme', label: 'Простая схема (как советовали)', next: 'match_end', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'timeout', label: 'Тайм-аут. Переставить звенья', next: 'match_end', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
    ],
  },
  match_end: {
    id: 'match_end', speaker: 'mikhail', emotion: 'happy', panel: 'panels/match_end.jpg',
    text: 'Первый матч — это не кубок. Это характер. Забери, что заслужил, и готовься: дальше будет грязнее.',
    next: 'mission_achievements',
  },
  mission_achievements: {
    id: 'mission_achievements', kind: 'mission', speaker: 'mikhail', emotion: 'happy', panel: 'panels/match_end.jpg',
    text: 'Открой достижения. Если есть награда после матча — забери. Менеджер, который забывает награды, кормит только спонсора.',
    mission: {
      route: '/cardgame?tab=achievements',
      next: 'mission_perks',
      cta: 'Открыть достижения',
      title: 'Достижения',
      hint: 'Забери награды в достижениях, затем вернись к сюжету.',
    },
  },
  mission_perks: {
    id: 'mission_perks', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_squad.jpg',
    text: 'И перки. Купи или надень хоть один бонус на карточку — мелочь, но на льду чувствуется.',
    mission: {
      route: '/cardgame?tab=shop&store=perks',
      next: 'act6',
      cta: 'Открыть перки',
      title: 'Перки',
      hint: 'Купи / надень перк в магазине, затем вернись к сюжету.',
    },
  },

  /* —— Акт 6. Тень и кризис —— */
  act6: {
    id: 'act6', speaker: 'usaty', emotion: 'surprise', panel: 'panels/reveal.jpg',
    text: 'Стоп. Этот стиль в чате… Я жрал с этим человеком солёные огурцы после поражений три сезона.',
    next: 'reveal',
  },
  reveal: {
    id: 'reveal', speaker: 'usaty', emotion: 'surprise', panel: 'panels/reveal.jpg',
    text: 'Тень — не призрак. Это бывший менеджер нашего клуба. Тот, после кого мы почти умерли.',
    next: 'reveal2',
  },
  reveal2: {
    id: 'reveal2', speaker: 'shadow', panel: 'panels/reveal2.jpg',
    text: '…Значит, Усатый не разучился нюхать ложь. Да. Я слил клуб. Думал, что умнее всех. Теперь либо помогаю тебе не повторить, либо проверяю, не такой ли ты же.',
    choices: [
      { id: 'kick', label: 'Выгнать из чата навсегда', next: 'mission_locker_boost', effects: [{ flag: 'shadow_exposed', value: true }, { flag: 'shadow_trusted', value: false }] },
      { id: 'keep', label: 'Оставить как советника под контролем', next: 'mission_locker_boost', effects: [{ flag: 'shadow_exposed', value: true }] },
      { id: 'earn', label: 'Заработай прощение делом', next: 'mission_locker_boost', effects: [{ flag: 'shadow_exposed', value: true }, { flag: 'shadow_trusted', value: true }] },
    ],
  },
  mission_locker_boost: {
    id: 'mission_locker_boost', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_locker.jpg',
    text: 'Перед решающим давлением команде нужен быт. Вернись в раздевалку: подними уют или поставь то, чего не хватает.',
    mission: {
      route: '/locker',
      next: 'crisis',
      cta: 'Усилить раздевалку',
      title: 'Быт раздевалки',
      hint: 'Улучши раздевалку (уют / мебель), затем вернись к сюжету.',
    },
  },
  crisis: {
    id: 'crisis', speaker: 'mikhail', emotion: 'serious', bg: 'office', panel: 'panels/crisis.jpg',
    text: 'Это твоя развилка, {Имя}. Не моя. Перед решающим матчем все давят сразу — спонсор, пресса, раздевалка.',
    choices: [
      { id: 'honor', label: 'Честь: отказать токсичному давлению', next: 'final_match', effects: [{ flag: 'crisis', value: 'honor' }, { flag: 'rep', bump: ['rep', 2] }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'calc', label: 'Расчёт: усиление ценой компромисса', next: 'final_match', effects: [{ flag: 'crisis', value: 'calc' }, { flag: 'money', bump: ['money', 1] }, { flag: 'form', bump: ['form', 1] }, { flag: 'trust', bump: ['trust', -1] }] },
      { id: 'team', label: 'Команда: ключевое слово — Сане и Усатому', next: 'final_match', effects: [{ flag: 'crisis', value: 'team' }, { flag: 'trust', bump: ['trust', 2] }, { flag: 'sanya_ally', value: true }] },
    ],
  },

  /* —— Акт 7. Финал —— */
  final_match: {
    id: 'final_match', speaker: 'sanya', emotion: 'serious', bg: 'ice', panel: 'panels/final_match.jpg',
    text: 'Решающий матч. Проверь состав ещё раз — и выходи. Последняя минута будет твоей.',
    next: 'mission_final',
  },
  mission_final: {
    id: 'mission_final', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_final.jpg',
    text: 'Открой сезон. Глянь состав при необходимости и сыграй решающий матч лестницы.',
    mission: {
      route: '/cardgame?tab=season',
      next: 'final_call',
      cta: 'К решающему матчу · сезон',
      title: 'Решающий матч',
      hint: 'Сыграй матч в сезоне, затем вернись к сюжету.',
    },
  },
  final_call: {
    id: 'final_call', speaker: 'sanya', emotion: 'serious', panel: 'panels/final_match.jpg',
    text: 'Последняя минута. {Имя}, clutch — твоё.',
    choices: [
      { id: 'calm', label: 'Тайм-аут и спокойная схема', next: '__ending__' },
      { id: 'sanya', label: 'Персональное задание Сане', next: '__ending__' },
      { id: 'shadow', label: 'Ход по подсказке (если Тень ещё с нами)', next: '__ending__' },
    ],
  },
  end_win: {
    id: 'end_win', kind: 'ending', speaker: 'mikhail', emotion: 'happy', panel: 'panels/end_win.jpg',
    text: 'Клуб на ногах: дом, раздевалка, состав, база, рынок, матчи — ты прошёл основание. Дальше франшиза твоя, {Имя Фамилия}. Играй.',
    choices: [{ id: 'go', label: 'В свободный менеджер', next: '__finish__' }],
  },
  end_bitter: {
    id: 'end_bitter', kind: 'ending', speaker: 'mikhail', emotion: 'serious', panel: 'panels/end_bitter.jpg',
    text: 'Менеджера проверяют не только кубками, {Имя}. Ты не сбежал и прошёл территорию клуба. Сюжет основания закрыт. Дальше — свободное плавание.',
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
