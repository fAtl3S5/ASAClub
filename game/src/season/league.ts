import { homeIce, traits, lineForm, rinkRoles, type Traits, type Venue } from './venue';
import { instruction } from './brief';
import type { Night } from './after';
import type { Career } from './career';
import { careerRevenue } from './economics';
// Pure, reproducible season. No inventory writes, payments or server rewards here.
export const clubs = ['Мой клуб', 'Рубин', 'Нефтяник', 'Зауралье', 'Ижсталь', 'Сокол', 'Молот', 'Торос'];
export const dates = [
  '5 сентября',
  '19 сентября',
  '3 октября',
  '17 октября',
  '1 ноября',
  '15 ноября',
  '29 ноября',
  '13 декабря',
  '27 декабря',
  '10 января',
  '24 января',
  '7 февраля',
  '21 февраля',
  '7 марта',
  '21 марта',
  '4 апреля',
];
export const labels = {
  cash: 'Бюджет',
  trust: 'Михаил',
  coach: 'Усатый',
  spirit: 'Дух',
  legs: 'Силы',
  bond: 'Связки',
  fans: 'Трибуны',
  rink: 'Арена',
  nerve: 'Ресурс',
};
export type Metrics = Record<keyof typeof labels, number>;
export type Changes = Partial<Metrics>;
export type Skater = { traits?: Traits; name: string; power: number; role: 'F' | 'D' | 'G'; id: string };
export type Member = Skater & { goals: number; assists: number; saves: number; shifts: number; plus: number };
export type Strategy = 'press' | 'even' | 'counter';
export const tactics = { press: 'Прессинг', even: 'Баланс', counter: 'Откат' };
export type Lane = 0 | 1 | 2;
export const routes = ['К левому кругу', 'На пятак', 'К правому кругу'];
export type Play = {
  empty?: boolean;
  // Keep the legacy 0…4 coordinates for old save readers. A sixth
  // attacker can now pass or shoot from his own spot in the slot.
  extraMove?: 'from' | 'to';
  extraName?: string;
  lane?: Lane;
  opened?: boolean;
  tick: number;
  home: boolean;
  goal: boolean;
  shot: boolean;
  hit: boolean;
  from: number;
  to: number;
  name: string;
  helper?: string;
  unit?: number;
  advantage?: number;
  x?: number;
  y?: number;
  note: string;
};
export type Match = {
  venue?: Venue;
  tick: number;
  us: number;
  them: number;
  shots: number;
  against: number;
  energy: number;
  edge: number;
  tactic: Strategy;
  pulled: boolean;
  extra?: number;
  timeout: boolean;
  gate: '' | 'rush' | 'break' | 'last' | 'over';
  events: Play[];
  surge: number;
  wave: number;
  call?: { lane: Lane; open: boolean };
  rival: Strategy;
  face: number;
  penalty?: number;
  units?: number;
  line?: number;
  mode?: 'short' | 'rotate' | 'deep';
  plan?: 'quick' | 'screen' | 'point';
  penalties?: [number, number];
};
export type Result = {
  venue?: Venue;
  order?: boolean;
  vs: number;
  us: number;
  them: number;
  ot: boolean;
  shots: number;
  against: number;
  clips: Play[];
};
export type Phase = 'intro' | 'club' | 'team' | 'scene' | 'office' | 'live' | 'result' | 'after' | 'end';
export type State = {
  // The original three-step prologue has no origin field.
  origin?: number[];
  after?: Night;
  career?: Career;
  version: 1;
  phase: Phase;
  hero: string;
  club: string;
  city: string;
  hints: boolean;
  week: number;
  beat: number;
  seed: number;
  stats: Metrics;
  flags: string[];
  skills: string[];
  crew: Member[];
  news: string[];
  keys: string[];
  log: string[];
  history: Result[];
  table: { id: number; pts: number; diff: number; wins: number }[];
  playoff: number[];
  match: Match | null;
  deadline: number;
  receipt: string;
  resume: boolean;
  stamp: number;
  difficulty: number;
  scouting: number;
  timers: boolean;
};
export function honours(s: State) {
  const badges: string[] = [];
  if (!s.career && s.history.filter((r) => r.order).length >= 10) badges.push('Читаю игру');
  if (!s.career && s.flags.filter((x) => x.startsWith('job-')).length >= 5) badges.push('Правая рука');

  if (s.history.some((r) => r.them === 0)) badges.push('Сухарь');
  if (s.history.some((r) => r.ot && r.us > r.them)) badges.push('До сирены');
  if (s.stats.fans >= 90) badges.push('Аншлаг');
  if (s.stats.bond >= 90) badges.push('Сыгранность');
  if (!s.career && s.flags.includes('truth')) badges.push('Дело № 17');
  if (!s.career && s.flags.includes('firedCoach') && won(s.history[12])) badges.push('Ученик обошёл учителя');
  if (s.history.length === 16 && place(s) === 1) badges.push('Обладатель кубка');
  return badges;
}
export const limit = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));
export function random(s: State) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
export function blank(hero: string, hints: boolean, seed: number, difficulty = 0, timers = true): State {
  return {
    version: 1,
    hero,
    club: '',
    city: '',
    hints,
    timers,
    seed,
    difficulty,
    phase: 'intro',
    origin: [],
    week: 0,
    beat: 0,
    stats: {
      cash: 1650,
      trust: 48,
      coach: 48,
      spirit: 55,
      legs: 88,
      bond: 38,
      fans: 25,
      rink: 24,
      nerve: 76,
    },
    flags: [],
    skills: [],
    crew: [],
    news: [],
    keys: [],
    log: [],
    history: [],
    match: null,
    playoff: [],
    deadline: 0,
    receipt: '',
    resume: true,
    stamp: 0,
    scouting: 0,
    table: clubs.map((_, id) => ({ id, pts: 0, diff: 0, wins: 0 })),
  };
}
export const money = (v: number) => v.toLocaleString('ru-RU') + ' тыс. ₽';
export const has = (s: State, k: string) => s.flags.includes(k);
export function mark(s: State, k: string) {
  if (!has(s, k)) s.flags.push(k);
}
export function change(s: State, delta: Changes) {
  for (const k of Object.keys(delta) as (keyof Metrics)[]) {
    const n = s.stats[k] + (delta[k] || 0);
    s.stats[k] = k === 'cash' ? n : limit(n);
  }
}
export function describe(d: Changes) {
  return (Object.keys(d) as (keyof Metrics)[])
    .filter((k) => d[k])
    .map((k) => labels[k] + ' ' + (d[k]! > 0 ? '+' : '') + d[k] + (k === 'cash' ? ' тыс. ₽' : ''))
    .join('  ·  ');
}
export const position = { F: 'Нападающий', D: 'Защитник', G: 'Вратарь' };
export function member(p: Skater): Member {
  return {
    ...p,
    power: limit(Math.round(p.power || 71), 55, 99),
    goals: 0,
    assists: 0,
    saves: 0,
    shifts: 0,
    plus: 0,
  };
}
const juniors = [
  'Илья Седов',
  'Антон Игнатов',
  'Максим Ким',
  'Семён Юдин',
  'Марат Яшин',
  'Иван Белов',
  'Фёдор Камов',
  'Лев Кравцов',
  'Егор Серов',
  'Данил Шахов',
  'Денис Панов',
  'Ян Чижов',
  'Савва Рыбин',
  'Кирилл Маков',
  'Павел Окунев',
  'Давид Гай',
  'Пётр Соловьёв',
  'Никита Букин',
  'Вадим Зимин',
  'Артур Котов',
];
export const roles: Skater['role'][] = [
  'F',
  'F',
  'F',
  'D',
  'D',
  'G',
  'F',
  'F',
  'F',
  'D',
  'D',
  'G',
  'F',
  'F',
  'F',
  'D',
  'D',
  'F',
  'F',
  'F',
];
export function roster(s: State, cards: Skater[]) {
  const pool = cards.filter((p, i) => cards.findIndex((t) => t.id === p.id) === i);
  s.crew = roles.map((role, i) => {
    const k = pool.findIndex((p) => p.role === role);
    return member(
      k >= 0
        ? pool.splice(k, 1)[0]
        : { role, name: juniors[i], id: 'youth-' + i, power: 65 + Math.floor(random(s) * 10) },
    );
  });
  if (s.origin?.length === 48) {
    // Keep the real collection in its slots. When all places are taken,
    // story characters join the reserves, using season-only IDs.
    const cast = (role: 'F' | 'G', name: string, id: string, power: number) => {
      const i = s.crew.findIndex((p) => p.role === role && p.id.startsWith('youth-'));
      const player = member({ role, name, id, power });
      if (i < 0) s.crew.push(player);
      else s.crew[i] = player;
    };
    const choices = s.origin;
    cast('F', 'Александр Миронов', 'youth-captain', 71 + (choices[44] === 0 ? 2 : 0));
    cast(
      'G',
      'Константин Белов',
      'youth-31',
      70 + (has(s, 'job-sync') ? 1 : 0) + (choices[11] === 1 ? 2 : 0) + (choices[43] === 0 ? 2 : 0),
    );
  }
  s.phase = 'scene';
}
export function schedule(round: number) {
  const rot = [1, 2, 3, 4, 5, 6, 7].map((n) => ((n - 1 + round) % 7) + 1);
  return [
    [0, rot[0]],
    [rot[1], rot[6]],
    [rot[2], rot[5]],
    [rot[3], rot[4]],
  ];
}
export const opponent = (s: State) => (s.week < 14 ? schedule(s.week)[0][1] : s.playoff[s.week - 14]);
export const roundName = (s: State) =>
  s.week < 14
    ? 'Тур ' + (s.week + 1)
    : s.week === 14
      ? rank(s) <= 4
        ? 'Полуфинал'
        : 'Малый полуфинал'
      : 'За ' + ((rank(s) <= 4 ? 1 : 5) + (won(s.history[14]) ? 0 : 2)) + ' место';
export const rank = (s: State) => s.table.findIndex((t) => t.id === 0) + 1;
export const won = (r?: Result) => !!r && r.us > r.them;
export const place = (s: State) =>
  s.week < 14
    ? rank(s)
    : (rank(s) > 4 ? 5 : 1) +
      (s.history[14] && !won(s.history[14]) ? 2 : 0) +
      (s.history[15] && !won(s.history[15]) ? 1 : 0);
export function fixture(s: State, week = s.week) {
  const team = week < 14 ? schedule(week)[0][1] : s.playoff[week - 14];
  return (s.career?.names || clubs)[team] || 'По итогам туров';
}
export const plan = (s: State): Strategy =>
  !s.career && has(s, 'firedCoach') && s.week === 12
    ? 'press'
    : (['even', 'press', 'counter'] as const)[(opponent(s) + s.week + (s.career?.year || 0)) % 3];
export const counter: Record<Strategy, Strategy> = { press: 'counter', counter: 'even', even: 'press' };
export const skill = (s: State, id: string) => s.skills.includes(id);
export function faceoff(s: State, tactic: Strategy, city?: Venue) {
  if (s.phase !== 'office' || s.career?.summer) return;
  s.phase = 'live';
  const venue = homeIce(s, city);
  s.match = {
    venue,
    tick: 0,
    us: 0,
    them: 0,
    shots: 0,
    against: 0,
    energy: limit(s.stats.legs + venue.fresh),
    edge: s.week === 12 && has(s, 'flank') ? 8 : s.week === 5 && has(s, 'work') ? 5 : 0,
    tactic,
    pulled: false,
    timeout: false,
    gate: '',
    events: [],
    surge: 0,
    wave: 0,
    rival: plan(s),
    face: opponent(s),
    mode: s.career || s.week === 11 ? 'deep' : 'rotate',
    plan: 'quick',
    penalties: [0, 0],
    penalty: 0,
    line: 1,
  };
}
export function timeout(m: Match) {
  if (m.timeout || m.gate) return;
  m.timeout = true;
  m.energy = limit(m.energy + 16);
  m.edge += 3;
}
const last = (name: string) => name.trim().split(' ').slice(-1)[0];
// Two defenders slide to cover three lanes. Reveal their positions before
// the choice, without using the random stream or changing a saved game.
export function freeLane(m: Match): Lane {
  return ((m.face +
    (m.tick === 12 ? 1 : 2) +
    m.us +
    2 * m.them +
    ['even', 'press', 'counter'].indexOf(m.rival)) %
    3) as Lane;
}
export function drawRush(s: State, lane: Lane) {
  const m = s.match;
  if (s.phase !== 'live' || m?.gate !== 'rush' || ![0, 1, 2].includes(lane)) return;
  m.call = { lane, open: freeLane(m) === lane };
  m.energy = limit(m.energy - 4);
  m.gate = '';
}
// The first unit stays out for the final push. The extra forward must
// come from another unit, not from the active five or either goalie.
export const extraSlots = [6, 7, 8, 12, 13, 14, 17, 18, 19];
export function extraAttacker(s: State) {
  const pick = s.match?.extra;
  if (pick != null && extraSlots.includes(pick)) return s.crew[pick];
  return s.crew[extraSlots.reduce((best, i) => (s.crew[i].power > s.crew[best].power ? i : best))];
}
export function nominate(s: State, index: number) {
  if (s.phase === 'live' && s.match?.gate === 'last' && extraSlots.includes(index)) s.match.extra = index;
}
export function respond(s: State, id: number) {
  const m = s.match!;
  if (s.phase !== 'live' || !m || ![0, 1, 2].includes(id)) return;
  if (m.gate === 'break') {
    m.energy = limit(m.energy + [14, 6, 9][id]);
    m.surge = [0, 7, 3][id];
    if (id === 2) m.tactic = counter[m.rival];
    if (id === 1) m.wave = 1;
  } else if (m.gate === 'rush') {
    m.edge += [2, 5, 0][id];
    m.energy = limit(m.energy + [2, -9, 7][id]);
    m.surge = [3, 8, -2][id];
  } else if (m.gate === 'last') {
    m.pulled = id === 1;
    m.surge = [1, 5, 8][id];
    if (id === 2) {
      m.energy = limit(m.energy - 8);
      m.wave = 1;
    }
  } else return;
  m.gate = '';
}
// One simulated minute per shift, sudden death after 60. The decisive shootout is capped.
function lineHasCaptain(s: State, line: number[]) {
  return (
    line.some((i) => s.crew[i].id === s.career?.captain) ||
    (!s.match?.pulled && s.crew[5].id === s.career?.captain)
  );
}
export function shift(s: State) {
  const m = s.match!;
  if (m.gate || s.phase !== 'live') return;
  m.tick++;
  const t = m.tick,
    a = s.stats,
    press = m.tactic === 'press',
    defend = m.tactic === 'counter';
  const c = s.career;
  const deep = m.mode === 'deep';
  const play = m.call;
  delete m.call;
  const size = m.wave || m.mode === 'short' ? 1 : deep ? 4 : 2;
  const unit = play || m.pulled ? 0 : (t - 1) % size;
  m.line = unit + 1;
  const indices = rinkRoles[unit];
  const control = lineForm(
    indices.map((i) => s.crew[i]),
    t >= 55,
  ).discipline;
  const venue = m.venue;
  let call = '';
  if (
    !m.penalty &&
    t < 58 &&
    !play &&
    (c ? random(s) < (press ? 0.093 : 0.064) : !!s.origin && (s.seed >>> 9) % 41 === 0)
  ) {
    m.penalty = random(s) < (press ? 0.56 : 0.46) - control ? -2 : 2;
    m.penalties ??= [0, 0];
    m.penalties[m.penalty < 0 ? 0 : 1] += 2;
    call = m.penalty > 0 ? 'Большинство · ' : 'Меньшинство · ';
  }
  const advantage = Math.sign(m.penalty || 0);
  const extra = m.pulled ? extraAttacker(s) : undefined;
  const inForm =
    c && (lineHasCaptain(s, advantage < 0 ? indices.slice(0, 4) : indices) || extra?.id === c.captain);
  const coaching =
    c && ((c.coach === 0 && press) || (c.coach === 1 && m.tactic === 'even') || (c.coach === 2 && defend))
      ? 3
      : 0;
  const goalie = s.crew[5],
    line = indices.slice(0, advantage < 0 ? 4 : 5).map((i) => s.crew[i]);
  if (extra) line.push(extra);
  const form = lineForm(line, t >= 55);
  line.forEach((p) => p.shifts++);
  const strength = line.reduce((a, p) => a + p.power, 0) / line.length;
  const tilt = counter[m.rival] === m.tactic ? 5 : m.rival === m.tactic ? 0 : -4;
  const foe =
    73 +
    (m.face % 4) * 1.5 +
    s.difficulty * 1.5 +
    (s.week >= 14 ? 5 : 0) +
    (c
      ? (c.division === 'КХЛ' ? 10 : 3) + Math.min(6, c.year - 2)
      : s.week === 12 && has(s, 'firedCoach')
        ? 4
        : 0);
  const edge =
    (venue ? venue.attack * 0.44 + venue.defense * 0.51 : 0) +
    form.possession +
    advantage * 15 +
    coaching +
    (inForm ? 2 : 0) +
    (strength - foe) * 0.65 +
    (a.bond - 50) * 0.06 +
    (a.spirit - 50) * 0.06 +
    (m.energy - 50) * 0.11 +
    (a.nerve < 25 ? -4 : 0) +
    tilt +
    m.surge +
    m.edge +
    (skill(s, 'video') ? 1 : 0) +
    (m.pulled ? 9 : 0) +
    (has(s, 'firedCoach') && !c ? 0 : (a.coach - 48) * 0.06) +
    (s.keys.includes('video') ? 3 : 0);
  const home = play ? play.open || random(s) < 0.25 : random(s) < limit(50 + edge, 24, 77) / 100;
  const attack = m.plan === 'screen' ? (defend ? -0.01 : 0.018) : m.plan === 'point' ? -0.014 : 0;
  const shot =
    t === 66 ||
    play?.open === true ||
    random(s) <
      (home
        ? (m.plan === 'point' ? 0.15 : m.plan === 'screen' ? -0.09 : 0) +
          (press ? 0.79 : defend ? 0.54 : 0.65)
        : press
          ? 0.71
          : defend
            ? 0.49
            : 0.63);
  const hit = !shot && random(s) < 0.46;
  const rate = home
    ? (play?.open ? 0.085 : 0) +
      attack +
      form.finish +
      (venue?.attack || 0) * 0.0014 +
      Math.max(0, advantage) * 0.055 +
      0.061 +
      (strength - 68) * 0.0016 +
      a.bond / 3500
    : m.pulled
      ? 0.62
      : Math.max(0, -advantage) * 0.055 +
        0.098 -
        (goalie.power - 70) * 0.0014 -
        (traits(goalie).reflex - goalie.power) * 0.0006 -
        (venue?.goalie || 0) * 0.002 -
        (venue?.defense || 0) * 0.0008;
  const goal =
    shot && (t === 66 || random(s) < limit(rate + (press ? 0.014 : 0) + (t > 60 ? 0.14 : 0), 0.035, 0.85));
  const onIce = home ? line.length : advantage > 0 ? 4 : 5;
  const from = play && home ? 3 : Math.floor(random(s) * onIce),
    to = play && home ? play.lane : (from + 1 + Math.floor(random(s) * (onIce - 1))) % onIce;
  const name = home ? last(line[to].name) : (s.career?.names || clubs)[m.face];
  if (shot) {
    if (home) m.shots++;
    else {
      m.against++;
      if (!goal && !m.pulled) goalie.saves++;
    }
  }
  if (goal) {
    if (home) {
      m.us++;
      line[to].goals++;
      if (t !== 66) line[from].assists++;
    } else m.them++;
    for (const p of line) p.plus += home ? 1 : -1;
  }
  const note = goal
    ? (t === 66 ? 'Решающий буллит' : m.pulled && !home ? 'Гол в пустые ворота' : 'Гол') + ' · ' + name
    : shot
      ? home
        ? name + ' бросает с ходу. Вратарь на месте!'
        : m.pulled
          ? 'Защитник выносит с ленточки!'
          : last(goalie.name) + ' закрывает ближний угол'
      : hit
        ? 'Силовой у борта · ' + name
        : ['Перевод на дальнюю · ', 'Вход в зону · ', 'Отбор в центре · ', 'Игра за воротами · '][t % 4] +
          name;
  const extraMove =
    extra && home ? (line[to] === extra ? 'to' : line[from] === extra ? 'from' : undefined) : undefined;
  m.events.push({
    tick: t,
    from: extraMove === 'from' ? (to + 1) % 4 : from,
    to: extraMove === 'to' ? (from + 1) % 4 : to,
    ...(extra ? { extraName: last(extra.name), extraMove } : {}),
    goal,
    home,
    hit,
    name,
    note: call + (play ? (play.open ? 'Прошло! ' : home ? 'Подобрали отскок. ' : 'Перехват! ') : '') + note,
    ...(m.pulled ? { empty: true } : {}),
    ...(play ? { lane: play.lane, opened: play.open } : {}),
    unit: unit + 1,
    advantage,
    x:
      extraMove === 'to'
        ? 82
        : play && home
          ? play.lane === 1
            ? 80
            : 63
          : (home ? 1 : -1) *
            (m.plan === 'point' && home
              ? 42 + from * 3
              : m.plan === 'screen' && home
                ? 82 + to
                : 58 + to * 7),
    y:
      extraMove === 'to'
        ? 8 * (t % 2 ? 1 : -1)
        : play && home
          ? (play.lane - 1) * 28
          : (((t * 41 + from * 13) % 80) - 40) * (home && m.plan === 'screen' ? 0.4 : 1),
    shot,
    helper: home && goal && t !== 66 ? last(line[from].name) : undefined,
  });
  if (m.penalty) m.penalty = goal && advantage > 0 === home ? 0 : m.penalty - advantage;
  if (goal) m.pulled = false;
  m.energy = limit(
    m.energy +
      form.fatigue +
      (deep ? 0.23 : 0) -
      (m.mode === 'short' ? 0.36 : 0) -
      (c?.coach === 0 && press ? 0.12 : 0) -
      (press ? 1.3 : defend ? 0.57 : 0.85) -
      (m.wave ? 0.38 : 0),
  );
  m.surge *= 0.78;
  m.edge *= 0.9;
  if (t >= 60 && m.us !== m.them) {
    m.gate = 'over';
    return;
  }
  if (t === 20 || t === 40) {
    if (m.us > m.them) m.rival = 'press';
    else if (m.us < m.them) m.rival = 'counter';
    else m.rival = counter[m.tactic];
    m.wave = 0;
    m.gate = 'break';
  }
  if (t === 12 || t === 48) m.gate = 'rush';
  if (t === 57) m.gate = 'last';
  if (t === 60) m.pulled = false;
}
function points(s: State, i: number, j: number, a: number, b: number, ot: boolean) {
  const x = s.table.find((t) => t.id === i)!,
    y = s.table.find((t) => t.id === j)!;
  x.diff += a - b;
  y.diff += b - a;
  if (a > b) {
    x.wins++;
    x.pts += 2;
    if (ot) y.pts++;
  } else {
    y.wins++;
    y.pts += 2;
    if (ot) x.pts++;
  }
}
export function settle(s: State) {
  const m = s.match!;
  if (s.phase !== 'live' || m.gate !== 'over' || s.week !== s.history.length) return;
  const win = m.us > m.them;
  const order = s.origin && !s.career ? instruction(s).met(m) : undefined;
  s.history.push({
    ...(m.venue ? { venue: m.venue } : {}),
    ...(order === undefined ? {} : { order }),
    vs: m.face,
    us: m.us,
    them: m.them,
    shots: m.shots,
    against: m.against,
    ot: m.tick > 60,
    clips: m.events.filter((x) => x.goal),
  });
  if (s.week < 14) {
    points(s, 0, m.face, m.us, m.them, m.tick > 60);
    for (const [i, j] of schedule(s.week).slice(1)) {
      let a = Math.floor(random(s) * 6),
        b = Math.floor(random(s) * 6);
      const ot = a === b;
      if (ot) {
        if (random(s) < 0.5) a++;
        else b++;
      }
      points(s, i, j, a, b, ot);
    }
    s.table.sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.diff - a.diff || a.id - b.id);
    if (s.week === 13) s.playoff.push(s.table[(rank(s) <= 4 ? 4 : 12) - rank(s)].id);
  } else if (s.week === 14) {
    const others = s.table
      .slice(rank(s) <= 4 ? 0 : 4, rank(s) <= 4 ? 4 : 8)
      .filter((t) => t.id !== 0 && t.id !== m.face);
    s.playoff.push(others[random(s) < 0.62 ? (win ? 0 : 1) : win ? 1 : 0].id);
  }
  const net = s.career
    ? careerRevenue(s, win)
    : Math.round(1.4 * s.stats.fans + s.stats.rink + (win ? 95 : 20) - 240) +
      (has(s, 'sponsor') && (!has(s, 'promise') || s.week < 6) ? 55 : 0) +
      (skill(s, 'money') ? 35 : 0);
  change(s, {
    cash: net,
    spirit: win ? 6 : -5,
    fans: win ? 5 : -2,
    trust: win ? 3 : -4,
    legs: Math.round(m.energy) - s.stats.legs + 32,
    nerve: win ? 2 : -6,
    bond: order ? 4 : 2,
  });
  if (!s.career && has(s, 'promise') && s.week === 5) change(s, { cash: rank(s) <= 4 ? 300 : -200 });
  s.news.unshift(
    (win ? 'Победа' : 'Поражение') +
      ' · ' +
      s.club +
      ' ' +
      m.us +
      ' : ' +
      m.them +
      ' ' +
      (s.career?.names || clubs)[m.face] +
      ' · ' +
      money(net),
  );
  s.phase = 'result';
}

// Autoplay and quick simulation must make the same decisions from the same state.
export function benchPlan(m: Match) {
  if (m.gate === 'rush') {
    const lane = freeLane(m);
    return { id: lane, caption: ['Открыт левый край', 'Есть ход через центр', 'Открыт правый край'][lane] };
  }
  if (m.gate === 'last') {
    if (m.us >= m.them) return { id: 0, caption: 'Держим схему' };
    if (m.them - m.us === 1) return { id: 1, caption: 'Снимаем вратаря' };
    return m.energy > 23
      ? { id: 2, caption: 'Первая тройка через смену' }
      : { id: 0, caption: 'Сохраняем силы' };
  }
  if (m.energy < 53) return { id: 0, caption: 'Даём пятёркам отдых' };
  if (m.them > m.us && m.tactic === counter[m.rival]) return { id: 1, caption: 'Укорачиваем скамейку' };
  return { id: 2, caption: 'Играем по схеме «' + tactics[counter[m.rival]] + '»' };
}
export function coachShift(s: State) {
  const m = s.match;
  if (s.phase !== 'live' || !m?.gate || m.gate === 'over') return;
  const move = benchPlan(m);
  if (m.gate === 'rush') drawRush(s, move.id as Lane);
  else respond(s, move.id);
}
export function simulate(s: State, tactic: Strategy, city?: Venue) {
  if (s.phase !== 'office' || s.career?.summer) return;
  faceoff(s, tactic, city);
  const m = s.match!;
  for (let n = 0; n < 70 && m.gate !== 'over'; n++) {
    if (m.gate) coachShift(s);
    shift(s);
  }
  settle(s);
}
