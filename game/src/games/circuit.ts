// A daily local training plan. No API writes, currencies or XP.
const groups = [
  ['goalie', 'penalty', 'airhockey', 'pong', 'reaction'],
  ['snake', 'memory', '2048', 'tictactoe', 'hangman'],
  ['chess', 'durak', 'sudoku', 'checkers', 'seabattle'],
] as const;
export type Drill = (typeof groups)[number][number];
export function calendar(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}
export const lineup = (day: number): Drill[] =>
  groups.map((pool, i) => pool[(day * (i + 1) + i) % pool.length]);
export type RecordBook = { day: number; done: Drill[]; last: number; streak: number };
export function readBook(text: string | null, day: number): RecordBook {
  let old: Partial<RecordBook> = {};
  try {
    old = JSON.parse(text || '{}') || {};
  } catch {
    /* a damaged local record is recoverable */
  }
  const done =
    day === old.day && Array.isArray(old.done) ? groups.flat().filter((id) => old.done!.includes(id)) : [];
  const last = old.last === day || old.last === day - 1 ? old.last : -1;
  return {
    day,
    done,
    last,
    streak: last >= 0 && Number.isSafeInteger(old.streak) && old.streak! > 0 ? old.streak! : 0,
  };
}
export function completed(book: RecordBook, game: Drill): RecordBook {
  if (book.done.includes(game)) return book;
  const done = [...book.done, game];
  const clear = book.last !== book.day && lineup(book.day).every((id) => done.includes(id));
  return { ...book, done, ...(clear ? { last: book.day, streak: book.streak + 1 } : {}) };
}
