import { assignment, duties, totalIntro } from './serial';
import { beginNight } from './after';
import { change, has, random, skill, member, type State, type Changes } from './league';
import { advanceLeague, book, medical, summon } from './career';
import { validState } from './schema.mjs';
import { arm } from './story';

export const perks = [
  ['video', 'Чтение игры', 'Видна схема соперника. Команда чаще отбирает шайбу.'],
  ['money', 'Переговорщик', 'Партнёры платят на 35 тыс. ₽ больше за матч.'],
  ['care', 'Режим', 'Каждый тур команда дополнительно восстанавливает 8 сил.'],
  ['school', 'Наставник', 'Воспитанники приходят в состав с бонусом +5 к уровню.'],
];
export const points = (s: State) =>
  (s.career ? 4 : Math.min(4, Math.floor(s.history.length / 4) + 1)) - s.skills.length;
type Task = { id: string; title: string; text: string; d: Changes };
export function tasks(s: State): Task[] {
  const list: Task[] = [
    {
      id: 'video',
      title: 'Видеозал',
      text: 'Разобрать соперника и узнать его стартовую схему',
      d: { nerve: -7, bond: 5 },
    },
    { id: 'gym', title: 'Тренировка', text: 'Сыграть большинство первой пятёркой', d: { bond: 9, legs: -9 } },
    {
      id: 'care',
      title: 'Медцентр',
      text: 'Восстановить силы после выезда',
      d: { cash: -65, legs: 22, spirit: 4 },
    },
    {
      id: 'rink',
      title: 'Ледовый дворец',
      text: 'Расширить сектор и увеличить доход с билетов',
      d: { cash: -180, rink: 14, fans: 3 },
    },
    { id: 'city', title: 'Город', text: 'Открытая тренировка для болельщиков', d: { fans: 10, legs: -6 } },
    {
      id: 'cash',
      title: 'Переговоры',
      text: 'Продать рекламу на льду местному бизнесу',
      d: { cash: 195, nerve: -9, fans: -2 },
    },
    {
      id: 'scout',
      title: 'Скаутская сеть',
      text: 'Открыть нового воспитанника в составе',
      d: { cash: -80, bond: 4 },
    },
    {
      id: 'home',
      title: 'Вечер дома',
      text: 'Выспаться. При ресурсе ниже 25 труднее вести игру',
      d: { nerve: 24, trust: -2 },
    },
    {
      id: 'staff',
      title: (s.career ? s.career.coach !== 0 : has(s, 'firedCoach')) ? 'Штаб' : 'Разговор с Усатым',
      text: 'Согласовать нагрузку на выезд',
      d: { spirit: 7, coach: !s.career && has(s, 'firedCoach') ? 0 : 8, trust: 4 },
    },
  ];
  if (!s.career && s.week === 0 && s.origin?.length === totalIntro) {
    const job = assignment(s);
    const [target, bonus, note]: [string, Changes, string] = (
      [
        ['care', { cash: 25 }, 'Сергеич сократил дорогу. Восстановление обойдётся дешевле.'],
        ['cash', { cash: 35 }, 'Проверенные счета помогают поднять цену рекламы.'],
        ['video', { bond: 4 }, 'Илья прислал второй ракурс. Звено быстрее поймёт разбор.'],
        ['staff', { coach: 4 }, 'Знакомство с водителем поможет договориться с тренером.'],
        ['scout', { cash: 25 }, 'Личные контакты сэкономят часть расходов на просмотр.'],
      ] as [string, Changes, string][]
    )[job];
    const task = list.find((t) => t.id === target)!;
    task.text += ' · ' + duties[job] + '. ' + note;
    for (const k of Object.keys(bonus) as (keyof Changes)[]) task.d[k] = (task.d[k] || 0) + bonus[k]!;
  }
  return list;
}
export function work(s: State, id: string) {
  const task = tasks(s).find((t) => t.id === id);
  if (
    !task ||
    s.career?.summer ||
    (id === 'scout' && s.crew.length >= 40) ||
    s.phase !== 'office' ||
    s.keys.length >= 2 ||
    s.keys.includes(id) ||
    (task.d.cash && task.d.cash < 0 && s.stats.cash + task.d.cash < 0)
  )
    return;
  s.keys.push(id);
  const { cash, ...other } = task.d;
  if (s.career && cash) {
    book(s, cash, task.title);
    change(s, other);
  } else change(s, task.d);
  if (id === 'scout') {
    s.scouting++;
    if (s.career) {
      summon(s);
      s.log.unshift('Скаутская сеть · ' + s.news[0]);
      return;
    }
    const names = [
      'Женя Волков',
      'Ваня Рудой',
      'Глеб Титов',
      'Роман Носов',
      'Артём Дрозд',
      'Саша Усов',
      'Борис Алиев',
      'Илья Портнов',
      'Кирилл Старцев',
      'Лёня Павлов',
      'Олег Сотников',
      'Ренат Юсов',
      'Юрий Капустин',
      'Вадим Рыжий',
      'Сергей Казаков',
      'Егор Маркин',
    ];
    const name = names[s.week],
      role = (['F', 'D', 'G'] as const)[s.week % 3];
    s.crew.push(
      member({
        role,
        name,
        power: Math.min(92, 72 + Math.floor(random(s) * 8) + s.scouting + (skill(s, 'school') ? 5 : 0)),
        id: 'academy-' + s.week,
      }),
    );
    s.news.unshift('В резерве · ' + name + '. Выбери его в составе, чтобы поставить на лёд.');
  }
  s.log.unshift('Офис · ' + task.title + ' — ' + task.text);
}
export function nextWeek(s: State, now: number) {
  if (s.phase !== 'result') return;
  s.match = null;
  if (s.week === 15) {
    s.phase = 'end';
    s.resume = false;
    beginNight(s);
    return;
  }
  s.phase = 'scene';
  s.beat = 0;
  s.keys = [];
  s.week++;
  change(s, { legs: (has(s, 'medic') ? 7 : 0) + (skill(s, 'care') ? 8 : 0), nerve: 3 });
  const events: [string, Changes][] = [
    ['Сбор средств на выезд. Болельщики сдали макулатуру всей школой.', { cash: 55, fans: 3 }],
    ['Рейс задержали. Игроки провели ночь в аэропорту.', { legs: -8 }],
    ['Старое интервью капитана разошлось по сети.', { fans: 7, spirit: 4 }],
    ['Прорвало трубу в прачечной. Счёт уже у тебя.', { cash: -70 }],
    ['Ветеран задержался на льду с молодёжью.', { bond: 6 }],
    ['Партнёр продлил аренду ложи.', { cash: 90 }],
  ];
  if (random(s) < 0.55) {
    const [msg, d] = events[Math.floor(random(s) * events.length)];
    const { cash, ...other } = d;
    if (s.career && cash) {
      book(s, cash, msg);
      change(s, other);
    } else change(s, d);
    s.news.unshift('Вне плана · ' + msg);
  }
  if (s.career) advanceLeague(s);
  else arm(s, now);
}
export function swap(s: State, a: number, b: number) {
  if (
    s.phase === 'office' &&
    s.crew[a] &&
    s.crew[b] &&
    !medical(s, s.crew[a]) &&
    !medical(s, s.crew[b]) &&
    s.crew[a].role === s.crew[b].role
  ) {
    const p = s.crew[b];
    s.crew[b] = s.crew[a];
    s.crew[a] = p;
  }
}
export const key = (uid: string) => 'asa.hm.board.v1:' + uid;
export function read(uid: string): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(key(uid)) || 'null') as State | null;
    return validState(s) ? s : null;
  } catch {
    return null;
  }
}
export function save(uid: string, s: State): 'ok' | 'blocked' | 'stale' {
  try {
    const stored = read(uid);
    if (stored && stored.stamp > s.stamp) return 'stale';
    s.stamp = Math.max(Date.now(), s.stamp + 1);
    localStorage.setItem(key(uid), JSON.stringify(s));
    return 'ok';
  } catch {
    return 'blocked';
  }
}
