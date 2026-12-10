import { FOUNDING_SEASON } from './foundingSeason';
import type { StoryChapterId } from './chapters';
import { FOUNDING_OFFER, type InterviewAnswer, type InterviewGear } from './foundingProfile';
import type { StoryMatchSlot } from './storage';

export type Emotion = 'neutral' | 'happy' | 'serious' | 'angry' | 'surprise';
export type SpeakerId = 'system' | 'hero' | 'mikhail' | 'usaty' | 'sanya' | 'roman' | 'shadow';

export type StoryChoice = {
  id: string;
  label: string;
  next: string;
  interview?: InterviewAnswer;
  effects?: Array<{ flag: string; value?: boolean | string; bump?: [string, number] }>;
  /** Soft lock: hide this answer unless the save matches. */
  require?: {
    flag?: string;
    equals?: boolean | string | number;
    min?: number;
    history?: string;
    notHistory?: string;
  };
};

export type StoryMissionSpec = {
  route: string;
  next: string;
  cta: string;
  title: string;
  hint: string;
  matchSlot?: StoryMatchSlot;
};

export type StoryScene = {
  id: string;
  kind?: 'dialog' | 'name' | 'club' | 'ending' | 'offer' | 'confirm' | 'mission' | 'summary' | 'gear';
  chapter?: StoryChapterId;
  cue?: 'tv' | 'phone' | 'failure';
  continueLabel?: string;
  bg?: string;
  speaker?: SpeakerId;
  emotion?: Emotion;
  /** Full-bleed comic panel under `public/story/panels/`. */
  panel?: string;
  /** Skip this insert if the player didn't bring the corresponding item. */
  needsGear?: InterviewGear;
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
export const storyOfferKeyArt = storyAsset('offer/keyart-v4.jpg');

const panel = (id: string) => storyAsset(`panels/${id}.jpg`);

/** Comic panel for a story beat; empty for offer/name form steps. */
export function storyPanel(scene: StoryScene): string {
  if (scene.panel) return storyAsset(scene.panel);
  if (scene.kind === 'name' || scene.input === 'heroName') return '';
  if (scene.kind === 'offer') return storyOfferKeyArt;
  return panel(scene.id);
}

/**
 * Founding campaign as a comic: setup → intrigue → conflict → climax → resolution,
 * with real manager missions woven between beats (not instead of them).
 */
export const STORY: Record<string, StoryScene> = {
  ...FOUNDING_SEASON,
  /* —— Завязка —— */
  offer: {
    id: 'offer', kind: 'offer', speaker: 'system', bg: 'arena',
    text: 'Ночью звонит академия. Днём ты уже на арене, где клуб почти похоронили.\nЭто история основания — с интригой, людьми и нормальной развязкой. Или сразу к своей команде, без пролога.',
    choices: [
      { id: 'play', label: 'Хочу всю историю', next: 'name' },
      { id: 'skip', label: 'Без сюжета, сразу клуб', next: 'skip1' },
    ],
  },
  skip1: {
    id: 'skip1', kind: 'confirm', speaker: 'system', bg: 'night', panel: 'panels/skip1.jpg',
    text: 'Точно без истории?\nПока клуб не создан — ещё можно вернуться. После создания этот пролог уже не откроется.',
    choices: [
      { id: 'back', label: 'Ладно, давай сюжет', next: FOUNDING_OFFER },
      { id: 'more', label: 'Да, без сюжета', next: 'skip2' },
    ],
  },
  skip2: {
    id: 'skip2', kind: 'confirm', speaker: 'system', bg: 'night', panel: 'panels/early_end.jpg',
    text: 'Последний раз.\nСоздашь клуб вручную — звонок Черкасова, Усатый, Саня и вся эта каша останутся за кадром.',
    choices: [
      { id: 'back', label: 'Стоп. Хочу сюжет', next: FOUNDING_OFFER },
      { id: 'yes', label: 'Ок, без сюжета', next: '__skip_editor__' },
    ],
  },
  name: {
    id: 'name', kind: 'name', speaker: 'system', bg: 'night',
    text: 'Как зовут героя этой истории?\nМожно своё — так к тебе будут обращаться в диалогах.',
    input: 'heroName', next: 'prologue',
  },
  prologue: {
    id: 'prologue', speaker: 'system', bg: 'night', panel: 'panels/call_ring.jpg',
    text: 'Ты не тренер и не скаут. Ты айтишник, который ночами чинит чужой хаос в коде.\nСегодня хаос позвонит сам.',
    next: 'call_ring',
  },
  call_ring: {
    id: 'call_ring', speaker: 'system', bg: 'night', panel: 'panels/call_ring.jpg',
    text: '02:14. Ноутбук, код, тишина.\nВходящий: Михаил Черкасов · Академия ASA.',
    choices: [
      { id: 'accept', label: 'Принять', next: 'call_hello' },
      { id: 'later', label: 'Дописать коммит… и взять', next: 'call_hello', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'decline', label: 'Сбросить', next: 'hangup_1' },
    ],
  },

  /* —— Ветка сброса: полноценная развязка, не прыжок —— */
  hangup_1: {
    id: 'hangup_1', speaker: 'system', bg: 'night', panel: 'panels/refuse1.jpg',
    text: 'Ты сбрасываешь.\nЭкран гаснет. На секунду кажется, что ночь снова твоя.',
    next: 'hangup_2',
  },
  hangup_2: {
    id: 'hangup_2', speaker: 'system', panel: 'panels/call_again.jpg',
    text: 'Через двадцать секунд — СМС:\n«Это не спам. Клуб ASA. Одна минута. Потом я звоню ещё раз. — М.Ч.»',
    choices: [
      { id: 'wait', label: 'Подождать и взять, когда перезвонит', next: 'hangup_3' },
      { id: 'block', label: 'Забить. Пусть звонит кому угодно', next: 'hangup_dead' },
    ],
  },
  hangup_3: {
    id: 'hangup_3', speaker: 'system', panel: 'panels/call_ring.jpg',
    text: 'Ровно через минуту — снова вызов. Тот же номер. Тот же Черкасов.\nНа этот раз без сюрприза: ты уже знаешь, что это не розыгрыш.',
    choices: [
      { id: 'take', label: 'Взять трубку', next: 'call_hello' },
      { id: 'again', label: 'Сбросить ещё раз', next: 'hangup_dead' },
    ],
  },
  hangup_dead: {
    id: 'hangup_dead', speaker: 'system', panel: 'panels/early_end.jpg',
    text: 'Утром в чате академии коротко:\n«Клуб ASA ищет менеджера. Кандидат ночью трубку не взял.»\nИстория с тобой на этом обрывается — но не «в никуда»: просто без тебя.',
    choices: [
      { id: 'regret', label: 'Ладно… перезвонить самому', next: 'call_hello', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'end', label: 'Оставить как есть', next: 'early_end' },
    ],
  },

  call_hello: {
    id: 'call_hello', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: '{Имя}? Черкасов. Академия ASA.\nИзвини за час — если бы было утро, клуб уже продавали бы по частям.',
    next: 'call_offer',
  },
  call_offer: {
    id: 'call_offer', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: 'Нам нужен не «звезда льда». Нужен человек, который умеет решать, когда все орёт и касса пустая.\nПредлагаю тебе взять клуб. Сейчас. Пока его не разобрали.',
    choices: [
      { id: 'yes', label: 'Звучит безумно. Я в деле.', next: 'call_yes' },
      { id: 'ask', label: 'Сначала условия: бюджет, власть, сроки.', next: 'call_terms', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'joke', label: 'Хоккей? Я коньки в детстве не носил.', next: 'call_joke', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'no', label: 'Я программист, не менеджер. Откажусь.', next: 'refuse1' },
    ],
  },
  call_terms: {
    id: 'call_terms', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: 'Бюджет — дыра. Власть — полная, пока не придёт спонсор с улыбкой акулы.\nСрок — не «сезон мечты». Срок — не дать клубу умереть этой зимой.',
    next: 'call_yes',
  },
  call_joke: {
    id: 'call_joke', speaker: 'mikhail', emotion: 'happy', panel: 'panels/call_offer.jpg',
    text: 'Отлично. Значит, не будешь умничать про «правильный хоккей» в первую неделю.\nКоньки купим. Голову — уже есть.',
    next: 'call_yes',
  },
  call_yes: {
    id: 'call_yes', speaker: 'mikhail', emotion: 'serious', panel: 'panels/arena.jpg',
    text: 'Тогда слушай: завтра ты на арене. Там Усатый — он грубый, но честный.\nНе верь первым красивым предложениям. И не оставляй телефон без ответа — у нас уже был менеджер, который «решал всё сам». Клуб до сих пор от этого хромает.',
    next: 'arena',
  },

  /* —— Отказ: диалог с последствиями —— */
  refuse1: {
    id: 'refuse1', speaker: 'mikhail', emotion: 'serious', panel: 'panels/refuse1.jpg',
    text: 'Понял.\nТолько скажи прямо: ты отказываешься от клуба — или от ночного звонка незнакомца?',
    choices: [
      { id: 'back', label: 'От звонка. Давай ещё раз, по делу.', next: 'call_offer' },
      { id: 'go', label: 'От клуба. Это не моя жизнь.', next: 'refuse1b' },
    ],
  },
  refuse1b: {
    id: 'refuse1b', speaker: 'mikhail', emotion: 'serious', panel: 'panels/refuse2.jpg',
    text: 'Тогда клуб, скорее всего, добьют без тебя. Не драма — бухгалтерия.\nЯ не уговариваю. Просто чтобы ты знал, чем это кончится.',
    choices: [
      { id: 'back', label: 'Стоп. Я передумал — беру.', next: 'call_yes', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'end', label: 'Всё равно отказываюсь', next: 'refuse2' },
    ],
  },
  refuse2: {
    id: 'refuse2', kind: 'confirm', speaker: 'system', panel: 'panels/refuse2.jpg',
    text: 'Сюжет может закончиться здесь.\nПока клуб не создан — ещё можно вернуться. После создания истории основания уже не будет.',
    choices: [
      { id: 'back', label: 'Нет, хочу сюжет', next: 'call_offer' },
      { id: 'end', label: 'Да, закрыть сюжет', next: 'early_end' },
    ],
  },
  early_end: {
    id: 'early_end', kind: 'ending', speaker: 'system', panel: 'panels/early_end.jpg',
    text: 'Ты остаёшься за ноутбуком.\nЧерез неделю в ленте академии: «Клуб ASA приостанавливает сезон». Усатый в комментариях матерится коротко и по делу. Саня молчит.',
    next: 'early_end2',
  },
  early_end2: {
    id: 'early_end2', kind: 'ending', speaker: 'system', panel: 'panels/end_bitter.jpg',
    text: 'Это и есть развязка этой ветки: без тебя клуб не «ждёт героя» — он просто гаснет.\nХоккейный менеджер всё равно можно открыть без кампании. Просто эта история — уже не твоя.',
    choices: [{ id: 'out', label: 'К созданию клуба без сюжета', next: '__skip_editor__' }],
  },

  /* —— Акт: арена и Усатый —— */
  arena: {
    id: 'arena', speaker: 'usaty', emotion: 'happy', bg: 'arena', panel: 'panels/arena.jpg',
    text: 'О. Живой.\nЯ уж думал, Черкасов опять пришлёт стажёра с презентацией на сорок слайдов и глазами «я всё знаю про мотивацию».',
    next: 'arena_hi',
  },
  arena_hi: {
    id: 'arena_hi', speaker: 'usaty', emotion: 'neutral', panel: 'panels/arena.jpg',
    text: 'Я Усатый. Слежу, чтобы лёд не умер раньше клуба.\nТы, значит, {Имя Фамилия}? Новый босс?',
    choices: [
      { id: 'a', label: 'Босс — громко. Давай без пафоса.', next: 'arena2', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'b', label: 'Да. И мне нужна правда, без прикрас.', next: 'arena2', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'c', label: 'Если лёд жив — уже неплохо. Поехали.', next: 'arena2', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'd', label: 'Покажи дыры. Деньги, раздевалку, арену.', next: 'arena2', effects: [{ flag: 'form', bump: ['form', 1] }] },
    ],
  },
  arena2: {
    id: 'arena2', speaker: 'usaty', emotion: 'serious', panel: 'panels/arena2.jpg',
    text: 'Правда простая: раздевалка злая, касса дырявая, город помнит старые победы и свежие позоры.\nЕщё помнит прошлого менеджера. Про него лучше не спрашивать вслух — спросишь всё равно.',
    next: 'arena3',
  },
  arena3: {
    id: 'arena3', speaker: 'usaty', emotion: 'neutral', panel: 'panels/arena2.jpg',
    text: 'Черкасов сказал: клуб должен появиться по-настоящему. Не «проект на слайде».\nИмя, город, цвета, герб. Потом уже можно орёт на людей.',
    next: 'club_create',
  },
  club_create: {
    id: 'club_create', kind: 'club', speaker: 'system', panel: 'panels/club_create.jpg',
    text: 'Создай клуб. Это уже настоящая команда менеджера.\nПосле этого сюжет основания «с нуля» уже не начнётся.',
    next: 'club_done',
  },
  club_done: {
    id: 'club_done', speaker: 'usaty', emotion: 'surprise', panel: 'panels/club_done.jpg',
    text: '«{Клуб}». Хм.\nЗвучит так, будто нас либо возненавидят, либо начнут бояться. Норм. Мне нравится.',
    next: 'club_done2',
  },
  club_done2: {
    id: 'club_done2', speaker: 'usaty', emotion: 'happy', panel: 'panels/club_done.jpg',
    text: 'Дальше не сказки. Дом, раздевалка, состав, база — живой менеджер.\nИ да: если кто-то в чате напишет тебе «не подписывай» без имени — это не магия. Это у нас уже бывало.',
    next: 'act2',
  },

  /* —— Территория —— */
  act2: {
    id: 'act2', speaker: 'mikhail', emotion: 'serious', panel: 'panels/call_offer.jpg',
    text: 'Клуб на бумаге ничего не стоит.\nДом менеджера, раздевалка, город у арены — вот это и есть клуб. Пройди территорию сам, {Имя}. Я не буду водить за руку.',
    next: 'mission_house',
  },
  mission_house: {
    id: 'mission_house', kind: 'mission', speaker: 'usaty', emotion: 'happy', panel: 'panels/mission_house.jpg',
    text: 'Сначала дом. Это твой угол: посмотри комнаты, поставь хоть что-то своё.\nНе для Инстаграма — для головы. Потом раздевалка.',
    mission: {
      route: '/house',
      next: 'house_back',
      cta: 'Открыть дом менеджера',
      title: 'Дом',
      hint: '1) Открой дом  2) Осмотри комнаты или поставь вещь  3) Жми «К сюжету» наверху.',
    },
  },
  house_back: {
    id: 'house_back', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_house.jpg',
    text: 'Ну. Жить можно.\nТеперь раздевалка — там пахнет потом и правдой, не презентациями. И там Саня. Он капитан. Он тебя не купит улыбкой.',
    next: 'mission_locker',
  },
  mission_locker: {
    id: 'mission_locker', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_locker.jpg',
    text: 'Открой раздевалку. Походи. Глянь шкафы, форму, уют.\nЭто штаб команды, не декорация для спонсора.',
    mission: {
      route: '/locker',
      next: 'sanya',
      cta: 'Открыть раздевалку',
      title: 'Раздевалка',
      hint: '1) Открой раздевалку  2) Походи по шкафам / уюту  3) Жми «К сюжету».',
    },
  },

  /* —— Саня —— */
  sanya: {
    id: 'sanya', speaker: 'sanya', emotion: 'neutral', bg: 'locker', panel: 'panels/sanya.jpg',
    text: 'Ты тот самый айтишник?\nСлушай, {Имя}: мне без разницы, сколько у тебя звёзд на GitHub. Тут считают только то, что происходит между сиренами.',
    next: 'sanya_q',
  },
  sanya_q: {
    id: 'sanya_q', speaker: 'sanya', emotion: 'serious', panel: 'panels/sanya.jpg',
    text: 'Прошлый менеджер тоже много говорил красиво. Потом исчез, а нам оставил долги и злость.\nТак что давай без «я перестрою культуру». Что ты здесь делаешь?',
    choices: [
      { id: 'hard', label: 'Покажи стандарт. Кто тянет — остаётся.', next: 'sanya2', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'honest', label: 'Я новичок. Но врать раздевалке не буду.', next: 'sanya2', effects: [{ flag: 'trust', bump: ['trust', 1] }, { flag: 'sanya_ally', value: true }] },
      { id: 'joke', label: 'Звёзд на GitHub хватает. На льду пока ноль. Исправим.', next: 'sanya2', effects: [{ flag: 'trust', bump: ['trust', 1] }, { flag: 'sanya_ally', value: true }] },
    ],
  },
  sanya2: {
    id: 'sanya2', speaker: 'sanya', emotion: 'happy', panel: 'panels/sanya2.jpg',
    text: 'Ладно. Первую неделю не геройствуй. Слушай лёд.\nИ Усатого — он дурак только с виду. С ним лучше не шутить про «презентации».',
    next: 'sanya3',
  },
  sanya3: {
    id: 'sanya3', speaker: 'usaty', emotion: 'angry', panel: 'panels/sanya3.jpg',
    text: 'Я всё слышал!\nЛадно, шутки потом. Состав сам себя не соберёт — Черкасов выбил стартовый набор, пока ты с Саней мерялись характерами.',
    next: 'act3',
  },

  /* —— Люди / паки —— */
  act3: {
    id: 'act3', speaker: 'usaty', emotion: 'neutral', panel: 'panels/roster.jpg',
    text: 'Не звёзды. Но люди.\nСначала забери пак — потом решим, кого повесим «лицом клуба». Раздевалка такие вещи запоминает надолго.',
    next: 'mission_starter',
  },
  mission_starter: {
    id: 'mission_starter', kind: 'mission', speaker: 'usaty', emotion: 'happy', panel: 'panels/mission_collection.jpg',
    text: 'Магазин паков. Забери стартовый или рвани первый пак — как в нормальной карточной игре, не как кейс из автомата.\nБез карточек дальше не о чем говорить.',
    mission: {
      route: '/cardgame?tab=shop&store=packs',
      next: 'starter_back',
      cta: 'Открыть паки',
      title: 'Стартовый пак',
      hint: '1) Открой «Паки»  2) Забери стартовый набор (или открой пак)  3) Жми «К сюжету».',
    },
  },
  starter_back: {
    id: 'starter_back', speaker: 'usaty', emotion: 'happy', panel: 'panels/roster.jpg',
    text: 'Ну вот. Уже не пусто.\nТеперь вопрос со вкусом и политикой: кого первым сделаешь «лицом»?',
    next: 'roster',
  },
  roster: {
    id: 'roster', speaker: 'usaty', emotion: 'neutral', panel: 'panels/roster.jpg',
    text: 'Это стиль, не приговор. Но Саня потом будет шутить — и не всегда доброжелательно.',
    choices: [
      { id: 'lynx', label: '«Рысь» — быстрый форвард, горячая голова', next: 'pick_react', effects: [{ flag: 'first_pick', value: 'lynx' }, { flag: 'form', bump: ['form', 1] }] },
      { id: 'pillar', label: '«Столб» — спокойный защитник', next: 'pick_react', effects: [{ flag: 'first_pick', value: 'pillar' }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'safe', label: '«Сейф» — вратарь-молчун', next: 'pick_react', effects: [{ flag: 'first_pick', value: 'safe' }, { flag: 'rep', bump: ['rep', 1] }] },
    ],
  },
  pick_react: {
    id: 'pick_react', speaker: 'sanya', emotion: 'serious', panel: 'panels/sanya2.jpg',
    text: 'Ок. Лицо выбрали.{{pick:lynx|\n«Рысь»… ну, хоть не скучно.}}{{pick:pillar|\n«Столб». Спокойно. Мне нравится.}}{{pick:safe|\n«Сейф». Вратарь-молчун — это уже характер.}}\nТеперь каталог и коллекция — и состав. Мне плевать на красоту схемы. Мне нужен рабочий набор.',
    next: 'mission_shop',
  },
  mission_shop: {
    id: 'mission_shop', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_market.jpg',
    text: 'Каталог игроков. Если «лица» нет — купи. Если уже выпало в паке — просто сверься и возвращайся.',
    mission: {
      route: '/cardgame?tab=shop&store=players',
      next: 'mission_collection',
      cta: 'Открыть каталог',
      title: 'Каталог',
      hint: '1) Открой «Каталог»  2) Полистай / купи при желании  3) Жми «К сюжету».',
    },
  },
  mission_collection: {
    id: 'mission_collection', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_collection.jpg',
    text: 'Коллекция. Отметь своих, качни кого надо — и пойдём ставить на лёд.',
    mission: {
      route: '/cardgame?tab=collection',
      next: 'mission_squad',
      cta: 'Открыть коллекцию',
      title: 'Коллекция',
      hint: '1) Открой коллекцию  2) Глянь своих игроков  3) Жми «К сюжету».',
    },
  },
  mission_squad: {
    id: 'mission_squad', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_squad.jpg',
    text: 'Состав. Поставь людей на роли.\nЕсли поставишь ерунду — я скажу. Громко.',
    mission: {
      route: '/cardgame?tab=squad',
      next: 'fight',
      cta: 'Открыть состав',
      title: 'Состав',
      hint: '1) Открой состав  2) Поставь игроков на роли  3) Жми «К сюжету».',
    },
  },

  /* —— Конфликт в раздевалке —— */
  fight: {
    id: 'fight', speaker: 'usaty', emotion: 'angry', bg: 'locker', panel: 'panels/fight.jpg',
    text: 'О, классика.\nНовичок орёт, что не будет кататься во вторую тройку. Саня уже достал чемодан — то ли шутит, то ли нет. {Имя}, слово за тобой.',
    choices: [
      { id: 'sanya', label: 'Поддержать Саню', next: 'fight_sanya', effects: [{ flag: 'sanya_ally', value: true }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'rookie', label: 'Дать новичку шанс в основе на матч', next: 'fight_rookie', effects: [{ flag: 'form', bump: ['form', 1] }, { flag: 'trust', bump: ['trust', -1] }] },
      { id: 'both', label: 'Оба закроете рот и докажете на льду', next: 'fight_both', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
      { id: 'drill', label: 'Завтра утро: спарринг. Победитель — в основе', next: 'fight_drill', effects: [{ flag: 'form', bump: ['form', 1] }, { flag: 'rep', bump: ['rep', 1] }] },
    ],
  },
  fight_sanya: {
    id: 'fight_sanya', speaker: 'sanya', emotion: 'serious', panel: 'panels/fight.jpg',
    text: 'Спасибо. Не за «поддержку» — за то, что не продал раздевалку первому, кто громче орёт.\nЧемодан пока подождёт.',
    next: 'act4',
  },
  fight_rookie: {
    id: 'fight_rookie', speaker: 'sanya', emotion: 'angry', panel: 'panels/fight.jpg',
    text: 'Ок. Один матч.\nЕсли сольёт — это уже на тебе, {Имя}. Я не буду делать вид, что не говорил.',
    next: 'act4',
  },
  fight_both: {
    id: 'fight_both', speaker: 'usaty', emotion: 'happy', panel: 'panels/fight.jpg',
    text: 'Вот это мне нравится. Оба притихли так, будто их мамой накрыли.\nПойдём дальше, пока не начали обниматься.',
    next: 'act4',
  },
  fight_drill: {
    id: 'fight_drill', speaker: 'sanya', emotion: 'happy', panel: 'panels/fight.jpg',
    text: 'Спарринг? Жёстко. Но честно.\nЯ приду раньше. Пусть орёт ногами, а не ртом.',
    next: 'act4',
  },

  /* —— Деньги и интрига —— */
  act4: {
    id: 'act4', speaker: 'usaty', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: 'Пока вы орали, в офис приехал человек в дорогом пальто.\nИ ещё: рынок не ждёт. Сначала глянь цены — потом этот «друг клуба».',
    next: 'mission_market',
  },
  mission_market: {
    id: 'mission_market', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_market.jpg',
    text: 'Рынок. Пойми, за сколько продают людей.\nДаже если ничего не купишь — цифры в голове должны быть, иначе спонсор будет считать тебя лохом.',
    mission: {
      route: '/cardgame?tab=market',
      next: 'sponsor_intro',
      cta: 'Открыть рынок',
      title: 'Рынок',
      hint: '1) Открой рынок  2) Глянь цены  3) Жми «К сюжету».',
    },
  },
  sponsor_intro: {
    id: 'sponsor_intro', speaker: 'usaty', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: 'Роман Борисович. Улыбается так, будто уже купил твой стул.\nНе подписывай всё подряд. Я серьёзно.',
    next: 'sponsor',
  },
  sponsor: {
    id: 'sponsor', speaker: 'roman', emotion: 'serious', bg: 'office', panel: 'panels/sponsor.jpg',
    text: '{Имя Фамилия}. Коротко: клубу нужны деньги. Мне нужен результат и лояльность.\nПакет щедрый. Условия жёсткие. Пресса слушает меня. Иногда раньше, чем вас.',
    next: 'sponsor_press',
  },
  sponsor_press: {
    id: 'sponsor_press', speaker: 'roman', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: 'Мне не нужны герои. Мне нужен клуб, который не стыдно показать партнёрам.\nРешай. Я не привык ждать.',
    next: 'shadow_hint',
  },
  shadow_hint: {
    id: 'shadow_hint', speaker: 'shadow', emotion: 'neutral', panel: 'panels/shadow_hint.jpg',
    text: 'Не подписывай всё подряд.\nУ этого человека цена всегда выше чека. Я уже платил.',
    choices: [
      { id: 'take', label: 'Принять пакет Романа Борисовича', next: 'deal_take', effects: [{ flag: 'sponsor_deal', value: true }, { flag: 'money', bump: ['money', 2] }, { flag: 'rep', bump: ['rep', -1] }] },
      { id: 'haggle', label: 'Торговаться: меньше денег — меньше оков', next: 'deal_haggle', effects: [{ flag: 'money', bump: ['money', 1] }] },
      { id: 'refuse', label: 'Отказать спонсору', next: 'deal_refuse', effects: [{ flag: 'rep', bump: ['rep', 1] }, { flag: 'money', bump: ['money', -1] }] },
    ],
  },
  deal_take: {
    id: 'deal_take', speaker: 'roman', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: 'Умно.\nТолько не путай «партнёрство» с дружбой. Дружбы у меня нет — есть результат.',
    next: 'shadow_who',
  },
  deal_haggle: {
    id: 'deal_haggle', speaker: 'roman', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: 'Торгуешься. Хорошо. Значит, не совсем наивный.\nМеньше денег — меньше моих вопросов… пока.',
    next: 'shadow_who',
  },
  deal_refuse: {
    id: 'deal_refuse', speaker: 'roman', emotion: 'angry', panel: 'panels/sponsor.jpg',
    text: 'Отказ принят.\nТолько не удивляйся, когда пресса вдруг «узнает», какой у вас бардак. Я умею быть полезным. И… обратным.',
    next: 'shadow_who',
  },
  shadow_who: {
    id: 'shadow_who', speaker: 'shadow', panel: 'panels/shadow_who.jpg',
    text: 'Первый матч сольют, если выйдешь «красотой». Поставь простую схему.\nИ не пускай спонсора в раздевалку — он там как кислота.',
    choices: [
      { id: 'who', label: 'Кто ты?', next: 'shadow_reply' },
      { id: 'trust', label: 'Принято. Слушаю.', next: 'shadow_ok', effects: [{ flag: 'shadow_trusted', value: true }] },
      { id: 'no', label: 'Мне не нужны анонимы.', next: 'shadow_no', effects: [{ flag: 'shadow_trusted', value: false }] },
    ],
  },
  shadow_reply: {
    id: 'shadow_reply', speaker: 'shadow', panel: 'panels/shadow_reply.jpg',
    text: 'Человек, который уже наступил на эти грабли.\nИмя узнаешь позже — если доживёшь до того, чтобы захотеть узнать.',
    next: 'act5',
  },
  shadow_ok: {
    id: 'shadow_ok', speaker: 'shadow', panel: 'panels/shadow_reply.jpg',
    text: 'Хорошо. Тогда слушай дальше не меня — арену.\nБез базы матч будет стыдом. Я это знаю… слишком хорошо.',
    next: 'act5',
  },
  shadow_no: {
    id: 'shadow_no', speaker: 'usaty', emotion: 'serious', panel: 'panels/shadow_who.jpg',
    text: 'Анонима послал. Понял.\nТолько чует мне: этот «аноним» пахнет нашим прошлым. Ладно — сначала база, потом разберёмся.',
    next: 'act5',
  },

  /* —— База и первый матч —— */
  act5: {
    id: 'act5', speaker: 'usaty', emotion: 'serious', bg: 'arena', panel: 'panels/base.jpg',
    text: 'Арена живая, но еле.\nБез базы матч будет стыдом. Сначала территория — потом сирена.',
    next: 'mission_base',
  },
  mission_base: {
    id: 'mission_base', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_base.jpg',
    text: 'База клуба. Арена, здания, город — поставь или прокачай первый шаг.\nЭто уже менеджер, не комикс. Комикс потом объяснит, зачем ты это сделал.',
    mission: {
      route: '/cardgame?tab=base',
      next: 'base_back',
      cta: 'Открыть базу и арену',
      title: 'База / арена',
      hint: '1) Открой базу / арену  2) Глянь здания или сделай шаг  3) Жми «К сюжету».',
    },
  },
  base_back: {
    id: 'base_back', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_play.jpg',
    text: 'Хватит готовиться.\nОткрой сезон и сыграй матч лестницы — живой, с периодами. В первой смене не геройствуй. Пожалуйста.',
    next: 'mission_play',
  },
  mission_play: {
    id: 'mission_play', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_play.jpg',
    text: 'Сезон. Сыграй. Потом вернёшься — и мы разберём, что ты натворил между сиренами.',
    mission: {
      route: '/cardgame?tab=season',
      next: 'match',
      cta: 'Открыть сезон · сыграть',
      title: 'Первый матч',
      hint: '1) Открой сезон  2) Сыграй матч лестницы  3) Жми «К сюжету».',
    },
  },
  match: {
    id: 'match', speaker: 'usaty', emotion: 'serious', bg: 'ice', panel: 'panels/match.jpg',
    text: 'Середина игры — кризис.\nСаня орёт через бортик: «{Имя}, сейчас решай!» Толпа уже выбрала, кого ненавидеть. Не дай им выбрать тебя.',
    choices: [
      { id: 'def', label: 'Держать оборону', next: 'match_def', effects: [{ flag: 'form', bump: ['form', 1] }] },
      { id: 'atk', label: 'Рискнуть атакой', next: 'match_atk', effects: [{ flag: 'form', bump: ['form', 1] }] },
      { id: 'scheme', label: 'Простая схема (как советовали)', next: 'match_scheme', effects: [{ flag: 'trust', bump: ['trust', 1] }] },
      { id: 'timeout', label: 'Тайм-аут. Переставить звенья', next: 'match_to', effects: [{ flag: 'rep', bump: ['rep', 1] }] },
    ],
  },
  match_def: {
    id: 'match_def', speaker: 'sanya', emotion: 'serious', panel: 'panels/match.jpg',
    text: 'Держим. Скучно? Зато не стыдно.\nИногда победа — это просто не отдать матч даром.',
    next: 'match_end',
  },
  match_atk: {
    id: 'match_atk', speaker: 'usaty', emotion: 'surprise', panel: 'panels/match.jpg',
    text: 'Атака… ну ты смелый.\nЕсли забьём — ты герой. Если нет — Саня тебя съест без соли.',
    next: 'match_end',
  },
  match_scheme: {
    id: 'match_scheme', speaker: 'shadow', panel: 'panels/match.jpg',
    text: 'Вот. Простая схема.\nНе красиво. Зато работает, когда руки трясутся.',
    next: 'match_end',
  },
  match_to: {
    id: 'match_to', speaker: 'sanya', emotion: 'happy', panel: 'panels/match.jpg',
    text: 'Тайм-аут. Хорошо.\nЗначит, не только орёшь — ещё и думаешь. Редко встречается.',
    next: 'match_end',
  },
  match_end: {
    id: 'match_end', speaker: 'mikhail', emotion: 'happy', panel: 'panels/match_end.jpg',
    text: 'Первый матч — это не кубок. Это характер.\nЗабери, что заслужил. Дальше будет тяжелее — и грязнее.',
    next: 'mission_achievements',
  },
  mission_achievements: {
    id: 'mission_achievements', kind: 'mission', speaker: 'mikhail', emotion: 'happy', panel: 'panels/match_end.jpg',
    text: 'Достижения. Если есть награда после матча — забери.\nМенеджер, который забывает награды, кормит только спонсора.',
    mission: {
      route: '/cardgame?tab=achievements',
      next: 'mission_perks',
      cta: 'Открыть достижения',
      title: 'Достижения',
      hint: '1) Открой достижения  2) Забери награду, если есть  3) Жми «К сюжету».',
    },
  },
  mission_perks: {
    id: 'mission_perks', kind: 'mission', speaker: 'usaty', emotion: 'neutral', panel: 'panels/mission_squad.jpg',
    text: 'И перки. Купи или надень хоть один бонус на карточку.\nМелочь, но на льду чувствуется — как хороший кофе перед сменой.',
    mission: {
      route: '/cardgame?tab=shop&store=perks',
      next: 'act6',
      cta: 'Открыть перки',
      title: 'Перки',
      hint: '1) Открой перки в магазине  2) Купи или надень  3) Жми «К сюжету».',
    },
  },

  /* —— Раскрытие Тени —— */
  act6: {
    id: 'act6', speaker: 'usaty', emotion: 'surprise', panel: 'panels/reveal.jpg',
    text: 'Стоп.\nЭтот стиль в чате… Я жрал с этим человеком солёные огурцы после поражений три сезона.',
    next: 'reveal',
  },
  reveal: {
    id: 'reveal', speaker: 'usaty', emotion: 'surprise', panel: 'panels/reveal.jpg',
    text: 'Тень — не призрак.\nЭто бывший менеджер нашего клуба. Тот, после кого мы почти умерли. Тот, про кого я просил не спрашивать вслух.',
    next: 'reveal2',
  },
  reveal2: {
    id: 'reveal2', speaker: 'shadow', panel: 'panels/reveal2.jpg',
    text: '…Значит, Усатый не разучился нюхать ложь.\nДа. Я слил клуб. Думал, что умнее всех. Теперь либо помогаю тебе не повторить — либо проверяю, не такой ли ты же.',
    next: 'reveal3',
  },
  reveal3: {
    id: 'reveal3', speaker: 'sanya', emotion: 'angry', panel: 'panels/reveal2.jpg',
    text: 'Ты.\nТы ещё пишешь нам советы? После всего? {Имя}, слово твоё. Я уже почти достал чемодан снова.',
    choices: [
      { id: 'kick', label: 'Выгнать из чата навсегда', next: 'shadow_kick', effects: [{ flag: 'shadow_exposed', value: true }, { flag: 'shadow_trusted', value: false }] },
      { id: 'keep', label: 'Оставить как советника под контролем', next: 'shadow_keep', effects: [{ flag: 'shadow_exposed', value: true }] },
      { id: 'earn', label: 'Заработай прощение делом', next: 'shadow_earn', effects: [{ flag: 'shadow_exposed', value: true }, { flag: 'shadow_trusted', value: true }] },
    ],
  },
  shadow_kick: {
    id: 'shadow_kick', speaker: 'shadow', panel: 'panels/reveal2.jpg',
    text: 'Честно.\nЯ бы на твоём месте сделал то же. Удачи. Она дороже моих советов.',
    next: 'mission_locker_boost',
  },
  shadow_keep: {
    id: 'shadow_keep', speaker: 'sanya', emotion: 'serious', panel: 'panels/sanya3.jpg',
    text: 'Под контролем — значит под контролем.\nОдин кривой совет — и я лично выкину телефон в урну.',
    next: 'mission_locker_boost',
  },
  shadow_earn: {
    id: 'shadow_earn', speaker: 'shadow', panel: 'panels/shadow_reply.jpg',
    text: 'Делом. Ок.\nТогда вот первое дело: перед решающим давлением команде нужен быт. Не геройство. Быт.',
    next: 'mission_locker_boost',
  },
  mission_locker_boost: {
    id: 'mission_locker_boost', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_locker.jpg',
    text: 'Перед решающим давлением команде нужен быт.\nВернись в раздевалку: подними уют или поставь то, чего не хватает. Это не «побочный квест» — это нервы людей.',
    mission: {
      route: '/locker',
      next: 'crisis',
      cta: 'Усилить раздевалку',
      title: 'Быт раздевалки',
      hint: '1) Открой раздевалку  2) Подними уют или поставь мебель  3) Жми «К сюжету».',
    },
  },

  /* —— Кризис и финал —— */
  crisis: {
    id: 'crisis', speaker: 'mikhail', emotion: 'serious', bg: 'office', panel: 'panels/crisis.jpg',
    text: 'Это твоя развилка, {Имя}. Не моя.\nПеред решающим матчем все давят сразу — спонсор, пресса, раздевалка. Выбери, кого ты не предашь.',
    choices: [
      { id: 'honor', label: 'Честь: отказать токсичному давлению', next: 'crisis_honor', effects: [{ flag: 'crisis', value: 'honor' }, { flag: 'rep', bump: ['rep', 2] }, { flag: 'trust', bump: ['trust', 1] }] },
      { id: 'calc', label: 'Расчёт: усиление ценой компромисса', next: 'crisis_calc', effects: [{ flag: 'crisis', value: 'calc' }, { flag: 'money', bump: ['money', 1] }, { flag: 'form', bump: ['form', 1] }, { flag: 'trust', bump: ['trust', -1] }] },
      { id: 'team', label: 'Команда: ключевое слово — Сане и Усатому', next: 'crisis_team', effects: [{ flag: 'crisis', value: 'team' }, { flag: 'trust', bump: ['trust', 2] }, { flag: 'sanya_ally', value: true }] },
    ],
  },
  crisis_honor: {
    id: 'crisis_honor', speaker: 'roman', emotion: 'angry', panel: 'panels/crisis.jpg',
    text: 'Честь. Как трогательно.\nТолько не плачь потом, когда партнёры вдруг «передумают».',
    next: 'final_match',
  },
  crisis_calc: {
    id: 'crisis_calc', speaker: 'usaty', emotion: 'serious', panel: 'panels/crisis.jpg',
    text: 'Компромисс…\nИногда он спасает кассу. Иногда продаёт душу в рассрочку. Посмотрим, что у тебя за рассрочка.',
    next: 'final_match',
  },
  crisis_team: {
    id: 'crisis_team', speaker: 'sanya', emotion: 'happy', panel: 'panels/crisis.jpg',
    text: 'Слово — нам.\nОк. Тогда мы тебе его вернём на льду. Без скидок.',
    next: 'final_match',
  },
  final_match: {
    id: 'final_match', speaker: 'sanya', emotion: 'serious', bg: 'ice', panel: 'panels/final_match.jpg',
    text: 'Решающий матч.\nПроверь состав ещё раз — и выходи. Последняя минута будет твоей. Не моей. Не Усатого. Твоей.',
    next: 'mission_final',
  },
  mission_final: {
    id: 'mission_final', kind: 'mission', speaker: 'sanya', emotion: 'serious', panel: 'panels/mission_final.jpg',
    text: 'Открой сезон. Глянь состав при необходимости и сыграй решающий матч лестницы.\nПотом вернёшься — и мы поставим точку. Настоящую.',
    mission: {
      route: '/cardgame?tab=season',
      next: 'final_call',
      cta: 'К решающему матчу · сезон',
      title: 'Решающий матч',
      hint: '1) Открой сезон  2) Сыграй ещё один матч  3) Жми «К сюжету».',
    },
  },
  final_call: {
    id: 'final_call', speaker: 'sanya', emotion: 'serious', panel: 'panels/final_match.jpg',
    text: 'Последняя минута. {Имя}, сейчас — твоё.\n{{if:sanya_ally|Я с тобой. До сирены.|Не подведи. Хотя бы сегодня.}} Не думай «как правильно для сюжета». Думай про этих людей в раздевалке.',
    choices: [
      { id: 'calm', label: 'Тайм-аут и спокойная схема', next: 'ending_bridge' },
      { id: 'sanya_play', label: 'Персональное задание Сане', next: 'ending_bridge', require: { flag: 'sanya_ally' } },
      { id: 'sanya_cold', label: 'Сказать Сане: тащи — или уходи', next: 'ending_bridge', require: { flag: 'sanya_ally', equals: false } },
      { id: 'shadow', label: 'Ход по подсказке Тени', next: 'ending_bridge', require: { flag: 'shadow_trusted' } },
      { id: 'honor_line', label: 'Играть в свою честь — без чужих схем', next: 'ending_bridge', require: { history: 'honor' } },
    ],
  },
  ending_bridge: {
    id: 'ending_bridge', speaker: 'usaty', emotion: 'serious', panel: 'panels/match_end.jpg',
    text: 'Сирена.\nКто-то орёт. Кто-то молчит. {{if:sponsor_deal|Роман уже пишет в прессу «наш клуб».|Пресса пока молчит — редкий подарок.}} Я смотрю на табло и думаю: вот это уже не «онбординг». Это клуб.',
    next: '__ending__',
  },
  end_win: {
    id: 'end_win', kind: 'ending', speaker: 'mikhail', emotion: 'happy', panel: 'panels/end_win.jpg',
    text: 'Клуб на ногах: дом, раздевалка, состав, база, рынок, матчи — ты прошёл основание.\nНе идеально. Зато по-настоящему. {{if:shadow_trusted|Тень осталась в чате — под контролем.|Тень вычеркнута. Иногда так чище.}} Дальше франшиза твоя, {Имя Фамилия}. Играй.',
    next: 'end_win2',
  },
  end_win2: {
    id: 'end_win2', kind: 'ending', speaker: 'usaty', emotion: 'happy', panel: 'panels/end_win.jpg',
    text: 'И да. Если снова позвонит ночью какой-нибудь «друг клуба» — бери трубку.\nТолько сначала спроси у Санька, не врёт ли он. Шучу. Почти.{{had:drill|\nА спарринг тот — легенда раздевалки уже.}}',
    next: 'epilogue_sponsor',
  },
  end_bitter: {
    id: 'end_bitter', kind: 'ending', speaker: 'mikhail', emotion: 'serious', panel: 'panels/end_bitter.jpg',
    text: 'Менеджера проверяют не только кубками, {Имя}.\nТы не сбежал и прошёл территорию клуба. {{if:sponsor_deal|Спонсор доволен цифрами. Раздевалка — не всегда.|Касса тощая, зато глаза живые.}} Сюжет основания закрыт.',
    next: 'end_bitter2',
  },
  end_bitter2: {
    id: 'end_bitter2', kind: 'ending', speaker: 'sanya', emotion: 'serious', panel: 'panels/end_bitter.jpg',
    text: '{{if:sanya_ally|Чемодан пока не достаю.|Чемодан рядом. На всякий.}} Дальше — свободное плавание. Если опять начнёшь врать раздевалке, я найду тебя быстрее, чем Черкасов.',
    next: 'epilogue_sponsor',
  },
  epilogue_sponsor: {
    id: 'epilogue_sponsor', kind: 'ending', speaker: 'roman', emotion: 'serious', panel: 'panels/sponsor.jpg',
    text: '{{if:sponsor_deal|Через месяц моё имя всё ещё стоит рядом с эмблемой. Деньги держат свет на арене — а ты держишь меня за дверью раздевалки. Пока это устраивает нас обоих.|Через месяц я снова прислал предложение. Ты его не подписал. Свет на арене иногда мигает, зато над дверью нет моего имени. Запомню.}}',
    next: 'epilogue_shadow',
  },
  epilogue_shadow: {
    id: 'epilogue_shadow', kind: 'ending', speaker: 'shadow', emotion: 'neutral', panel: 'panels/reveal2.jpg',
    text: '{{if:shadow_trusted|Я остался в чате без права решать — только предупреждать. Странное наказание: смотреть, как клуб становится тем, чем я когда-то обещал его сделать.|Последнее сообщение пришло без подписи: «Береги их лучше, чем я». Потом аккаунт исчез. На этот раз — насовсем.}}',
    next: 'epilogue_sanya',
  },
  epilogue_sanya: {
    id: 'epilogue_sanya', kind: 'ending', speaker: 'sanya', emotion: 'serious', panel: 'panels/sanya2.jpg',
    text: '{{if:sanya_ally|На первой тренировке нового месяца Саня молча кладёт рядом с тобой второй свисток. Не подарок — допуск. Теперь в раздевалке у тебя есть не подчинённый, а союзник.|Саня остался капитаном. Чемодан — под лавкой, разговоры — короткие. Доверия ещё нет, но теперь у тебя есть сезон, чтобы его заработать.}}',
    next: 'epilogue_crisis',
  },
  epilogue_crisis: {
    id: 'epilogue_crisis', kind: 'ending', speaker: 'mikhail', emotion: 'happy', panel: 'panels/club_done.jpg',
    text: '{{had:honor|Ты выбрал честь — и город это запомнил. Денег не прибавилось, зато дети снова приходят к борту в шарфах клуба.|}}{{had:calc|Ты выбрал расчёт. Касса дышит, команда играет, но каждый новый договор теперь читают дважды. И правильно делают.|}}{{had:team|Ты отдал решение команде. С тех пор важные слова говорят в раздевалке до того, как их услышит пресса.|}} Звонок в 02:14 больше не кажется случайностью. Это была первая сирена.',
    next: 'recap',
  },
  recap: {
    id: 'recap', kind: 'summary', speaker: 'system', panel: 'panels/end_win.jpg',
    text: 'Итоги кампании основания.\nНе абстрактный рейтинг — след решений, с которыми клуб входит в первый сезон.',
    choices: [{ id: 'finish', label: 'Продолжить в свободном менеджере', next: '__finish__' }],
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
