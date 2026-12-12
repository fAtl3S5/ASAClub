import { change, has, mark, type State, type Changes } from './league';

// A task is an action in the current scene. It cannot advance dialogue or grant Game items.
export const jobs = {
  route: {
    title: 'Проложить маршрут',
    caption: 'Паша прислал первые три адреса из семи. Сможешь успеть ко всем?',
    effect: { nerve: 4 },
    result:
      'Паша присылает снимок остальных адресов. «Я два года здесь работаю и первый раз вижу, что с утра можно успеть позавтракать».',
  },
  sync: {
    title: 'Свести два повтора',
    caption: 'Поймай один и тот же щелчок калитки на обеих дорожках.',
    effect: { coach: 3 },
    result:
      'В момент броска Костя даже не видит крюк. Ты обводишь плечо защитника. Паша шепчет, чтобы ты сохранил исходники.',
  },
  bus: {
    title: 'Рассадить команду',
    caption: 'Проверь расчёт на магнитах, пока Миша ищет телефон.',
    effect: { trust: 3 },
    result:
      'Водитель, врач и двадцать игроков. Все на местах. Миша замечает, что ты начал с врача. «На прошлом выезде за ним пришлось возвращаться». ',
  },
  tickets: {
    title: 'Сверить билеты',
    caption: 'Четыре корешка перед тобой. Найди двух покупателей одного места.',
    effect: { trust: 3, nerve: 2 },
    result:
      'Д, ряд 18, место 17. Через кассу прошли два платежа с разных карт. Лера обводит код терминала. «Один у нас. Второй я впервые вижу». ',
  },
  sound: {
    title: 'Прочистить запись',
    caption: 'На кухне мама выключила чайник. Гул на записи остался.',
    effect: { bond: 3 },
    result:
      'За гулом слышно, как директор говорит кому-то отойти от кассы. Паша узнаёт голос Семёныча. В тот день он привозил ему обед.',
  },
} satisfies Record<string, { title: string; caption: string; effect: Changes; result: string }>;
export type Job = keyof typeof jobs;
export function jobAt(s: State): Job | undefined {
  if (!s.origin || s.career || s.deadline || s.receipt) return;
  if (s.phase === 'intro')
    return s.beat === 2 ? 'route' : s.beat === 14 ? 'sync' : s.beat === 35 ? 'bus' : undefined;
  if (s.phase === 'scene') {
    if (s.week === 4 && s.beat === 0) return 'tickets';
    if (s.week === 9 && s.beat === 1 && has(s, 'safe')) return 'sound';
  }
}
export const completed = (s: State, id: Job) => has(s, 'job-' + id);
export const deliveries = [
  { name: 'Гоголя', x: 95, y: 37, due: 18 },
  { name: 'Фрунзе', x: 181, y: 111, due: 28 },
  { name: 'Крылова', x: 250, y: 41, due: 13 },
];
const travel = [
  [0, 7, 5, 10],
  [7, 0, 6, 6],
  [5, 6, 0, 9],
  [10, 6, 9, 0],
];
export function routeTimes(ids: number[]) {
  const times: number[] = [];
  let start = 0,
    at = 0;
  for (const id of ids) {
    at += travel[start][id + 1];
    times.push(at);
    start = id + 1;
  }
  return times;
}
export const entries = [
  ['Д', 18, 17, '4510'],
  ['Б', 18, 17, '0177'],
  ['Д', 17, 18, '4510'],
  ['Д', 18, 17, '0926'],
] as const;
export function solved(id: Job, v: number[]) {
  if (!v.every(Number.isInteger)) return false;
  if (id === 'route')
    return (
      v.length === 3 &&
      new Set(v).size === 3 &&
      v.every((n) => n >= 0 && n < 3) &&
      routeTimes(v).every((t, i) => t <= deliveries[v[i]].due)
    );
  if (id === 'sync') return v[0] === -3;
  if (id === 'bus') return v.length === 2 && v.includes(0) && v.includes(1);
  if (id === 'tickets') return v.length === 2 && v.includes(0) && v.includes(3);
  return v.length === 3 && v[0] === 1 && v[1] === 0 && v[2] === 1;
}
export function perform(s: State, id: Job, v: number[]) {
  if (jobAt(s) !== id || completed(s, id) || !solved(id, v)) return;
  mark(s, 'job-' + id);
  change(s, jobs[id].effect);
}
