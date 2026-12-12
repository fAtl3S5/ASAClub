import {
  change,
  clubs,
  has,
  honours,
  limit,
  mark,
  member,
  money,
  place,
  random,
  rank,
  roles,
  skill,
  won,
  type Changes,
  type Member,
  type Skater,
  type State,
} from './league';
import { ending } from './story';

export type Division = 'ВХЛ' | 'КХЛ';
type Annual = {
  season: number;
  division: Division;
  place: number;
  wins: number;
  budget: number;
  title: string;
  badges: string[];
  top: string;
  records: string[];
};
type Contract = { age: number; pay: number; term: number; potential: number; out: number };
type Offer = Skater & {
  age: number;
  pay: number;
  fee: number;
  term: number;
  potential: number;
  asked: boolean;
};
export type Career = {
  year: number;
  division: Division;
  archive: Annual[];
  totalWins: number;
  cups: number;
  coach: number;
  partner: number;
  contracts: Record<string, Contract>;
  market: Offer[];
  captain: string;
  names: string[];
  decision: number;
  facilities: number[];
  draft: Offer[];
  summer: boolean;
  training: string;
  costs: string[];
  clubsWon: number;
  goal: number;
  firstEnding: string;
  firstChoices: string[];
  board: number;
  income: number;
  outlay: number;
  meetings: number;
};
export const sponsors = [
  { name: 'Городской банк', base: 100, win: 0, goal: 0, about: '100 тыс. ₽ за каждую игру. Без премий.' },
  {
    name: 'Северная сталь',
    base: 30,
    win: 145,
    goal: 0,
    about: '30 тыс. ₽ за выход и 145 тыс. ₽ за победу.',
  },
  { name: 'Восток-Транс', base: 60, win: 0, goal: 890, about: '60 тыс. ₽ за игру. Ещё 890 тыс. ₽ за финал.' },
];
export const coaches = [
  { name: 'Усатый', cost: 28, about: 'Высокий прессинг даёт преимущество. Игроки быстрее устают.' },
  { name: 'Никита Громов', cost: 14, about: 'Позиционная игра. Дополнительное восстановление после матча.' },
  { name: 'Антон Рудин', cost: 22, about: 'Развивает воспитанников и усиливает контратаки.' },
];
export const buildings = [
  ['Школа', 'Качество проспектов и летнего драфта'],
  ['Клиника', 'Ниже риск травм и быстрее восстановление'],
  ['Ложи', 'Ещё 28 тыс. ₽ с матча за уровень'],
  ['Бросковая зона', '+1 к атаке за уровень. Тренируем бросок в одно касание.'],
  ['Видеозал', '+1 к защите за уровень. Разбираем выходы соперников.'],
  ['Центр вратарей', '+1 вратарю за уровень. Тренируем реакцию на добивания.'],
];
export const titles = ['Попасть в четвёрку', 'Сыграть в финале', 'Выиграть кубок'];
const first = [
  'Николай',
  'Артём',
  'Руслан',
  'Роман',
  'Ян',
  'Илья',
  'Вадим',
  'Константин',
  'Егор',
  'Денис',
  'Савелий',
  'Матвей',
  'Тимур',
  'Никита',
  'Кирилл',
  'Алексей',
  'Андрей',
  'Сергей',
  'Иван',
  'Фёдор',
];
const last = [
  'Туманов',
  'Озеров',
  'Вяткин',
  'Лебедев',
  'Рудаков',
  'Шилов',
  'Жуков',
  'Юров',
  'Сёмин',
  'Бубнов',
  'Истомин',
  'Демидов',
  'Тихонов',
  'Никольский',
  'Круглов',
  'Чернов',
  'Полозов',
  'Макаров',
  'Лисин',
  'Кирсанов',
  'Смолин',
  'Дроздов',
  'Кречетов',
  'Звягин',
  'Тархов',
  'Снежков',
  'Зайцев',
  'Шорин',
  'Греков',
  'Блинов',
];
const rand = (s: State, n: number) => Math.floor(random(s) * n);
export const year = (s: State) => s.career?.year || 1;
export const division = (s: State): Division => s.career?.division || 'ВХЛ';
export const wage = (s: State) => Object.values(s.career?.contracts || {}).reduce((v, p) => v + p.pay, 0);
export const target = (s: State) => [4, 2, 1][s.career?.goal || 0];
export const medical = (s: State, p: Member) => s.career?.contracts[p.id]?.out || 0;
export function promoted(s: State) {
  if (!s.career)
    return (
      has(s, 'file') &&
      !has(s, 'defer') &&
      !has(s, 'dismissed') &&
      (!has(s, 'envelope') || has(s, 'law')) &&
      place(s) <= 2 &&
      s.stats.cash >= 0 &&
      s.stats.rink >= 60 &&
      s.stats.fans >= 55
    );
  return (
    s.career.division === 'КХЛ' ||
    (place(s) <= 2 && s.stats.cash >= 0 && s.stats.rink >= 60 && s.stats.fans >= 55)
  );
}
export function finale(s: State) {
  if (!s.career) return ending(s);
  const c = s.career,
    winner = place(s) === 1;
  const head = winner
    ? c.division === 'КХЛ'
      ? 'Кубок Гагарина'
      : 'Кубок чемпионов ВХЛ'
    : place(s) === 2
      ? 'Серебро сезона'
      : place(s) <= 4
        ? 'В первой четвёрке'
        : 'Сезон перестройки';
  return [
    head,
    (place(s) <= target(s)
      ? 'Совет принял отчёт. '
      : 'Цель совета не выполнена. Клуб остаётся под твоим управлением. ') +
      (c.division === 'ВХЛ'
        ? promoted(s)
          ? 'Получено приглашение в КХЛ. Летом предстоит усилить состав.'
          : 'В следующем сезоне ещё одна попытка получить приглашение в КХЛ.'
        : winner
          ? 'Город не спит. Завтра кубок повезут на ту самую коробку, где ты вырос.'
          : 'Михаил уже на связи. Он оставил тебе ключи от кабинета и чистый лист с заголовком «Летний план».'),
  ];
}
function annual(s: State): Annual {
  const star = s.crew.slice().sort((a, b) => b.goals + b.assists - a.goals - a.assists)[0];
  return {
    season: year(s),
    division: division(s),
    place: place(s),
    budget: s.stats.cash,
    wins: s.history.filter(won).length,
    title: finale(s)[0],
    badges: honours(s),
    top: star.name + ' · ' + star.goals + ' + ' + star.assists,
    records: s.history.map(
      (g) => (s.career?.names || clubs)[g.vs] + ' · ' + g.us + ' : ' + g.them + (g.ot ? ' ОТ' : ''),
    ),
  };
}
export function book(s: State, amount: number, note: string) {
  const c = s.career!;
  change(s, { cash: amount });
  if (amount < 0) c.outlay -= amount;
  else c.income += amount;
  c.costs.unshift(note + ' · ' + money(amount));
  c.costs.length = Math.min(48, c.costs.length);
}
function prospect(s: State, role: Member['role'], i: number, draft = false): Offer {
  const c = s.career!;
  const age = draft ? 18 + rand(s, 3) : 21 + rand(s, 14);
  const power = limit(
    (draft ? 64 + c.facilities[0] * 3 : 72) + rand(s, 13) + (c.division === 'КХЛ' ? 4 : 0),
    61,
    93,
  );
  // The atlas is finite. Avoid duplicates in a window, then prefer unseen faces.
  const faces = Array.from({ length: 16 }, (_, i) => i);
  const portrait = (p: Member | Offer) => (p.id.startsWith('academy-') ? Number(p.id.split('-')[1]) : -1);
  const showing = [...c.draft, ...c.market].map(portrait);
  const owned = s.crew.map(portrait);
  const available = faces.filter((i) => !showing.includes(i));
  const usage = available.map((id) => owned.filter((v) => v === id).length);
  const min = Math.min(...usage);
  const pool = available.filter((_, k) => usage[k] === min);
  const index = pool.length ? pool[rand(s, pool.length)] : rand(s, 16);
  let name = first[rand(s, first.length)] + ' ' + last[rand(s, last.length)];
  for (let k = 0; k < 50 && s.crew.some((p) => p.name === name); k++)
    name = first[rand(s, first.length)] + ' ' + last[rand(s, last.length)];
  return {
    id: 'academy-' + index + '-' + c.year + '-' + s.week + '-' + i + '-' + s.seed,
    name,
    role,
    power,
    age,
    term: draft ? 3 : 1 + rand(s, 3),
    pay: draft ? 3 : Math.round((power - 61) * 0.55),
    fee: draft ? 0 : Math.max(65, (power - 70) * 26 + (31 - age) * 7),
    potential: limit(power + (age < 23 ? 8 : age < 29 ? 3 : 0) + rand(s, 6), power, 99),
    asked: false,
  };
}
function contract(s: State, p: Member): Contract {
  const academy = p.id.startsWith('academy-');
  return {
    age: academy ? 18 + rand(s, 3) : 21 + rand(s, 12),
    term: 1 + rand(s, 3),
    pay: Math.max(3, Math.round((p.power - 60) * 0.43)),
    out: 0,
    potential: Math.min(99, p.power + 4 + rand(s, 10)),
  };
}
function add(s: State, p: Offer) {
  s.crew.push(member(p));
  const { age, pay, term, potential } = p;
  s.career!.contracts[p.id] = { age, pay, term, potential, out: 0 };
}
export function windowOpen(s: State) {
  return !!s.career && (s.career.summer || s.week <= 9) && s.phase === 'office';
}
function refreshMarket(s: State) {
  const c = s.career!;
  c.market = [];
  if (windowOpen(s))
    for (const role of ['F', 'D', 'G', 'F', 'D'] as const) c.market.push(prospect(s, role, c.market.length));
}
export function startSummer(s: State) {
  if (s.phase !== 'end' || s.history.length !== 16) return;
  const record = annual(s),
    up = promoted(s);
  const prev = s.career;
  const c: Career = {
    year: year(s) + 1,
    division: up ? 'КХЛ' : 'ВХЛ',
    archive: [record, ...(prev?.archive || [])].slice(0, 30),
    totalWins: (prev?.totalWins || 0) + record.wins,
    cups: (prev?.cups || 0) + Number(record.place === 1),
    clubsWon: (prev?.clubsWon || 0) + Number(record.place === 1 && record.division === 'КХЛ'),
    coach: prev?.coach ?? s.after?.answers[7] ?? (has(s, 'firedCoach') ? 1 : 0),
    partner: 0,
    contracts: prev?.contracts || {},
    market: [],
    captain: prev?.captain || s.crew[0].id,
    names: [],
    decision: -1,
    facilities: prev?.facilities || [0, 0, 0, 0, 0, 0],
    draft: [],
    summer: true,
    training: '',
    costs: [],
    goal: prev ? (record.place === 1 ? 2 : record.place <= 3 ? 1 : 0) : 0,
    firstEnding: prev?.firstEnding || record.title,
    firstChoices: prev?.firstChoices || s.log.slice(),
    board: limit((prev?.board ?? s.stats.trust) + (record.place <= target(s) ? 8 : -8)),
    income: 0,
    outlay: 0,
    meetings: 0,
  };
  const grant = s.after?.answers[11];
  if (!prev && grant !== undefined) c.facilities[grant] = 1;
  s.career = c;
  s.phase = 'office';
  s.week = 0;
  s.beat = 0;
  s.deadline = 0;
  s.receipt = '';
  s.resume = true;
  s.history = [];
  s.match = null;
  s.table = clubs.map((_, id) => ({ id, pts: 0, wins: 0, diff: 0 }));
  s.playoff = [];
  s.keys = [];
  s.news = [];
  s.log = [];
  s.flags = s.flags.filter((x) =>
    ['medic', 'truth', 'clean', 'call', 'dismissed', 'firedCoach', 'circle'].includes(x),
  );
  s.stats.legs = 100;
  s.stats.nerve = 88;
  s.stats.spirit = limit(60 + Math.floor(s.stats.spirit / 4));
  s.stats.bond = Math.round(s.stats.bond * 0.78);
  s.stats.fans = Math.round(s.stats.fans * 0.88);
  s.scouting = 0;
  const names = up
    ? [
        'Сибирь',
        'Авангард',
        'Ак Барс',
        'Металлург',
        'Локомотив',
        'ЦСКА',
        'Трактор',
        'Динамо Москва',
        'Салават Юлаев',
        'Спартак',
      ]
    : clubs.slice(1).concat(['Динамо СПб', 'Химик', 'Барс']);
  const pool = names.filter((n) => n.toLowerCase() !== s.club.toLowerCase());
  c.names = [s.club];
  while (c.names.length < 8) c.names.push(pool.splice(rand(s, pool.length), 1)[0]);
  for (const p of s.crew) {
    let d = c.contracts[p.id];
    if (!d) d = c.contracts[p.id] = contract(s, p);
    else {
      d.term--;
      d.age++;
    }
    const improvement = d.age < 26 && (p.shifts >= 80 || p.saves >= 60) ? 2 : d.age > 33 ? -2 : 0;
    p.power = limit(p.power + improvement, 55, d.potential);
    p.assists = p.goals = p.plus = p.shifts = p.saves = d.out = 0;
  }
  book(s, (up ? 1200 : 870) + Math.round(c.board * 5), 'Транш совета');
  if (s.stats.cash < 0) {
    book(s, -s.stats.cash + 300, 'Городская гарантия');
    change(s, { trust: -15, fans: -8 });
    c.board = limit(c.board - 20);
  }
  c.market = [];
  c.draft = [];
  for (const role of ['F', 'D', 'G'] as const) c.draft.push(prospect(s, role, 20 + c.draft.length, true));
  refreshMarket(s);
  if (!prev && grant !== undefined)
    s.news.push(
      'Проект города «' +
        buildings[grant][0] +
        '» готов. Первый уровень уже открыт. На сборы выходит ' +
        coaches[c.coach].name +
        '.',
    );
  s.news.push('Открыто летнее окно. Выбери партнёра, тренера и одного воспитанника.');
}
export function release(s: State, id: string) {
  const c = s.career;
  if (!c || !windowOpen(s)) return;
  const i = s.crew.findIndex((x) => x.id === id);
  const p = s.crew[i];
  if (
    !p ||
    i < 20 ||
    c.captain === p.id ||
    p.id.startsWith('card:') ||
    s.crew.filter((m) => m.role === p.role).length <= roles.filter((r) => r === p.role).length
  )
    return;
  book(s, c.contracts[id].term ? Math.max(20, Math.floor((p.power - 65) * 6)) : 0, 'Уход · ' + p.name);
  s.crew.splice(i, 1);
  delete c.contracts[id];
}
export function renew(s: State, id: string) {
  const c = s.career,
    d = c?.contracts[id];
  if (!c?.summer || !d || d.term > 0 || s.stats.cash < d.pay * 6 || s.phase !== 'office') return;
  book(s, -6 * d.pay, 'Продление · ' + s.crew.find((p) => p.id === id)?.name);
  d.term = 2;
  d.pay += 1;
}
export function draftPick(s: State, i: number) {
  const c = s.career;
  if (!c?.summer || s.phase !== 'office' || !c.draft[i]) return;
  const p = c.draft[i];
  if (s.crew.length < 40) {
    add(s, p);
    s.news.unshift('Драфт · ' + p.name + ' присоединился к резерву.');
  } else s.news.unshift('В заявке 40 человек. Освободи место для новичка.');
  if (s.crew.length <= 40 && c.contracts[p.id]) c.draft = [];
}
export function startLeague(s: State) {
  const c = s.career;
  if (!c?.summer || s.phase !== 'office' || (c.draft.length && s.crew.length < 40)) return;
  c.summer = false;
  c.draft = [];
  for (let i = 0; i < s.crew.length; i++) {
    const p = s.crew[i],
      d = c.contracts[p.id];
    if (d.term > 0) continue;
    if (p.id.startsWith('card:')) {
      d.term = 1;
      continue;
    }
    const junior = prospect(s, p.role, 100 + i, true);
    delete c.contracts[p.id];
    add(s, junior);
    s.crew[i] = s.crew.pop()!;
    if (c.captain === p.id) c.captain = junior.id;
    s.news.unshift('Контракт истёк · ' + p.name + '. Из школы вызван ' + junior.name + '.');
    change(s, { bond: -2 });
  }
  s.log.unshift('Партнёр · ' + sponsors[c.partner].name + ' · Тренер · ' + coaches[c.coach].name);
  c.decision = rand(s, events.length);
}
export function approach(s: State, id: string, low = false) {
  const c = s.career;
  const p = c?.market.find((x) => x.id === id);
  if (!c || !p || !windowOpen(s) || s.crew.length >= 40) return;
  if (low) {
    if (p.asked) return;
    p.asked = true;
    if (random(s) < 0.42 + s.stats.fans / 300) {
      p.fee = Math.floor(p.fee * 0.78);
      s.news.unshift(p.name + ' принял встречную цену. Подтверди контракт.');
    } else if (random(s) < 0.5) {
      c.market = c.market.filter((x) => x !== p);
      s.news.unshift(p.name + ' подписал контракт с конкурентом.');
    } else {
      s.news.unshift(p.name + ' отклонил скидку. Изначальное предложение в силе.');
    }
    return;
  }
  if (s.stats.cash < p.fee) return;
  book(s, -p.fee, 'Контракт · ' + p.name);
  add(s, p);
  c.market = c.market.filter((x) => x !== p);
  s.news.unshift(p.name + ' в резерве. Поставь его в звено в разделе «Состав».');
  change(s, { bond: -3 });
}
export function improve(s: State, i: number) {
  const c = s.career,
    n = c?.facilities[i] ?? 0,
    cost = (n + 1) * 220;
  if (!c || !Number.isInteger(i) || !buildings[i] || n >= 3 || s.stats.cash < cost || s.phase !== 'office')
    return;
  while (c.facilities.length < buildings.length) c.facilities.push(0);
  c.facilities[i]++;
  book(s, -cost, buildings[i][0] + ' · уровень ' + (n + 1));
}
export function train(s: State, id: string) {
  const c = s.career,
    d = c?.contracts[id],
    p = s.crew.find((m) => m.id === id);
  if (
    !c ||
    !d ||
    !p ||
    c.summer ||
    c.training ||
    s.phase !== 'office' ||
    p.power >= d.potential ||
    d.out ||
    s.stats.cash < 60
  )
    return;
  c.training = id;
  book(s, -60, 'Индивидуальная тренировка · ' + p.name);
  p.power = Math.min(d.potential, p.power + (d.age <= 23 && c.coach === 2 ? 2 : 1));
}
type Event = [string, string, [string, Changes], [string, Changes]];
export const events: Event[] = [
  [
    'Пропал багаж',
    'Из аэропорта вышли все, кроме баулов. У хозяев нашлось двенадцать пар коньков.',
    ['Заказать доставку', { cash: -65, legs: 7 }],
    ['Провести разминку без льда', { bond: 5, legs: -5 }],
  ],
  [
    'Агент на линии',
    'Агент первого центра хочет объявить о переговорах до окончания сезона.',
    ['Встретиться за закрытыми дверями', { nerve: -7, bond: 9 }],
    ['Дать общий комментарий', { fans: 8, spirit: -4 }],
  ],
  [
    'Матч памяти',
    'На домашний матч приедут ветераны клуба. Дети хотят выйти с ними на лёд.',
    ['Оплатить экипировку', { cash: -75, fans: 12 }],
    ['Провести автограф-сессию', { fans: 5, legs: -3 }],
  ],
  [
    'Премиальные',
    'Капитан принёс расчёт премий. Молодым досталось меньше всех.',
    ['Уравнять премии', { cash: -90, spirit: 12 }],
    ['Ввести бонус за прогресс', { bond: 7, trust: -3 }],
  ],
  [
    'Камеры на лавке',
    'Телеканал предлагает снять реалити о выезде. Тренер требует оставить раздевалку закрытой.',
    ['Продать права', { cash: 120, spirit: -9 }],
    ['Отказаться от съёмок', { coach: 9, bond: 5 }],
  ],
  [
    'Новый лёд',
    'Школа просит два утренних сеанса в неделю. Решение за тобой.',
    ['Отдать время школе', { fans: 9, legs: -4 }],
    ['Арендовать малую площадку', { cash: -65, bond: 8 }],
  ],
  [
    'Штрафной круг',
    'Пятёрка опоздала к автобусу. Они застряли на встрече с болельщиками.',
    ['Назначить штраф', { cash: 40, spirit: -7 }],
    ['Перенести общее собрание', { coach: -6, spirit: 6 }],
  ],
  [
    'Работа для штаба',
    'В соперниках узнали рисунок нашей игры. Аналитик просит лишнюю тренировку.',
    ['Устроить разбор', { legs: -6, bond: 10 }],
    ['Отправить видео каждому', { nerve: -8, coach: 5 }],
  ],
  [
    'Вечер в городе',
    'Дворец спорта приглашает команду на открытие катка.',
    ['Выйти всем клубом', { fans: 10, legs: -6 }],
    ['Отправить резерв', { bond: 6, fans: 3 }],
  ],
  [
    'Обещание трибунам',
    'Фанаты готовят выездной сектор. Им не хватает второго автобуса.',
    ['Помочь с автобусом', { cash: -75, fans: 12 }],
    ['Пустить трансляцию во дворце', { fans: 5, nerve: -4 }],
  ],
  [
    'Старый долг',
    'Бухгалтер обнаружил двойной счёт за экипировку. На почте лежит корректировка.',
    ['Вернуть переплату', { cash: 90, nerve: -6 }],
    ['Взять запас клюшек', { spirit: 9 }],
  ],
  [
    'Семейный сектор',
    'Перед дерби спонсор просит все места семейного сектора для своих клиентов.',
    ['Продать по двойной цене', { cash: 150, fans: -11 }],
    ['Сохранить детские билеты', { fans: 8, trust: 4 }],
  ],
];
export function decide(s: State, i: 0 | 1) {
  const c = s.career;
  if (!c || c.decision < 0 || s.phase !== 'office') return;
  const [label, , a, b] = events[c.decision],
    [choice, d] = i === 0 ? a : b;
  const { cash, ...delta } = d;
  change(s, delta);
  if (cash) book(s, cash, label);
  s.log.unshift(label + ' · ' + choice);
  c.decision = -1;
  c.meetings++;
}
export function summon(s: State) {
  const c = s.career!;
  if (s.crew.length >= 40) return;
  const p = prospect(s, (['F', 'D', 'G'] as const)[s.week % 3], 50, true);
  p.power = Math.min(p.potential, p.power + (skill(s, 'school') ? 5 : 0));
  add(s, p);
  s.news.unshift('Скаут нашёл игрока · ' + p.name + ' в резерве.');
}
export function advanceLeague(s: State) {
  const c = s.career!;
  s.phase = 'office';
  c.decision = -1;
  c.training = '';
  for (const d of Object.values(c.contracts)) d.out = Math.max(0, d.out - 1);
  if (s.week % 2 === 0) refreshMarket(s);
  if (s.week >= 10) c.market = [];
  if (s.week % 3 === 0) c.decision = (c.year * 5 + s.week) % events.length;
  if (random(s) < 0.24 - c.facilities[1] * 0.047) {
    const idx = rand(s, 11),
      p = s.crew[idx];
    let backup = s.crew.findIndex((b, i) => (i >= 20 || i === 11) && p.role === b.role && !medical(s, b));
    if (backup < 0 && s.crew.length < 40) {
      add(s, prospect(s, p.role, 70, true));
      backup = s.crew.length - 1;
    }
    if (backup >= 0) {
      c.contracts[p.id].out = Math.max(1, 1 + rand(s, 2) - Math.floor(c.facilities[1] / 2));
      s.crew[idx] = s.crew[backup];
      s.crew[backup] = p;
      s.news.unshift(
        'Медцентр · ' +
          p.name +
          ' пропустит матчей — ' +
          c.contracts[p.id].out +
          '. Вместо него сыграет ' +
          s.crew[idx].name +
          '.',
      );
    }
  }
  if (c.coach === 1) change(s, { legs: 6 });
  change(s, { legs: c.facilities[1] * 3 });
}
