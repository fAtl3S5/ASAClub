// Shared by the server, browser and portable saves. This validates game state,
// never the outcome of matches for leaderboards or entitlements.
const list = (v, n) => Array.isArray(v) && v.length <= n;
const text = (v, n = 512) => typeof v === 'string' && v.length <= n;
const num = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const int = (v, lo, hi) => Number.isInteger(v) && num(v, lo, hi);
const messages = (v, n) => list(v, n) && v.every((s) => text(s, 2048));
const venueOk = (v) =>
  v === undefined ||
  !!(
    v &&
    text(v.name, 130) &&
    int(v.level, 1, 15) &&
    int(v.seats, 1, 100000) &&
    int(v.crowd, 0, v.seats) &&
    bool(v.connected) &&
    [v.color, v.trim].every((value) => text(value, 7) && /^#[0-9a-f]{6}$/i.test(value)) &&
    [v.attack, v.defense, v.goalie, v.fresh].every((n) => num(n, 0, 9))
  );
const traitsOk = (v) =>
  v === undefined ||
  !!(
    v &&
    num(v.height, 150, 220) &&
    num(v.weight, 50, 145) &&
    [
      'number',
      'speed',
      'skating',
      'strength',
      'shot',
      'vision',
      'reflex',
      'stamina',
      'discipline',
      'nerve',
      'bond',
    ].every((key) => int(v[key], 1, 99))
  );
const player = (p) =>
  p &&
  text(p.name, 160) &&
  traitsOk(p.traits) &&
  text(p.id, 180) &&
  /^(card:|academy-|youth-|signed-)/.test(p.id) &&
  ['F', 'D', 'G'].includes(p.role) &&
  int(p.power, 1, 99);
const event = (e) =>
  e &&
  int(e.tick, 1, 66) &&
  int(e.from, 0, 4) &&
  int(e.to, 0, 4) &&
  text(e.name) &&
  text(e.note) &&
  (e.helper == null || text(e.helper)) &&
  (e.empty === undefined || bool(e.empty)) &&
  (e.extraName === undefined || (e.empty && text(e.extraName, 160))) &&
  (e.extraMove === undefined || (e.home && e.empty && ['from', 'to'].includes(e.extraMove))) &&
  (e.lane === undefined || (int(e.lane, 0, 2) && bool(e.opened))) &&
  bool(e.home) &&
  bool(e.goal) &&
  bool(e.shot) &&
  bool(e.hit) &&
  (e.unit == null || int(e.unit, 1, 4)) &&
  (e.advantage == null || int(e.advantage, -1, 1)) &&
  (e.x == null || num(e.x, -100, 100)) &&
  (e.y == null || num(e.y, -50, 50));
const bool = (v) => typeof v === 'boolean';
const validMember = (p) =>
  player(p) && ['goals', 'assists', 'saves', 'shifts', 'plus'].every((k) => int(p[k], -2000, 2000));
const slots = 'FFFDDGFFFDDGFFFDDFFF';
const score = (r) =>
  r && int(r.us, 0, 66) && int(r.them, 0, 66) && int(r.shots, 0, 66) && int(r.against, 0, 66);
export function validState(s) {
  if (
    !s ||
    s.version !== 1 ||
    !text(s.hero, 60) ||
    !s.hero ||
    !text(s.club, 100) ||
    !text(s.city, 160) ||
    !int(s.seed, 0, 4294967295) ||
    !int(s.stamp, 0, Number.MAX_SAFE_INTEGER) ||
    !int(s.week, 0, 15) ||
    !int(s.beat, 0, s.phase === 'intro' ? (s.origin === undefined ? 2 : 47) : 1) ||
    !int(s.deadline, 0, Number.MAX_SAFE_INTEGER) ||
    !text(s.receipt, 2000) ||
    !num(s.difficulty, 0, 10)
  )
    return false;
  if (
    !['intro', 'club', 'team', 'scene', 'office', 'live', 'result', 'after', 'end'].includes(s.phase) ||
    !s.stats ||
    !['fans', 'rink', 'nerve', 'trust', 'coach', 'bond', 'spirit', 'legs'].every((k) =>
      num(s.stats[k], 0, 100),
    ) ||
    !num(s.stats.cash, -1e10, 1e10)
  )
    return false;
  if (![s.hints, s.timers, s.resume].every(bool) || !int(s.scouting, 0, 18)) return false;
  if (
    !messages(s.flags, 180) ||
    !messages(s.keys, 4) ||
    !messages(s.skills, 8) ||
    !messages(s.news, 200) ||
    !messages(s.log, 400)
  )
    return false;
  if (
    !list(s.table, 8) ||
    s.table.length !== 8 ||
    !s.table.every(
      (r) => r && int(r.id, 0, 7) && int(r.pts, 0, 28) && num(r.diff, -1000, 1000) && int(r.wins, 0, 14),
    ) ||
    new Set(s.table.map((r) => r.id)).size !== 8
  )
    return false;
  if (
    !list(s.history, 16) ||
    !s.history.every(
      (r) =>
        score(r) &&
        venueOk(r.venue) &&
        (r.order === undefined || bool(r.order)) &&
        int(r.vs, 1, 7) &&
        list(r.clips, 66) &&
        r.clips.every(event),
    ) ||
    !list(s.playoff, 2) ||
    !s.playoff.every((i) => int(i, 1, 7))
  )
    return false;
  if (s.origin !== undefined) {
    const choices = s.origin;
    if (
      !list(choices, 48) ||
      choices.length !== (s.phase === 'intro' ? s.beat + Number(!!s.receipt) : 48) ||
      !choices.every((v, i) => int(v, 0, [10, 22, 23, 31, 34, 35].includes(i) ? 2 : 1))
    )
      return false;
    if (s.phase === 'intro' && s.deadline !== 0) return false;
  }
  const started = !['intro', 'club', 'team'].includes(s.phase);
  if (
    !list(s.crew, 40) ||
    !s.crew.every((p, i) => validMember(p) && (i >= 20 || p.role === slots[i])) ||
    new Set(s.crew.map((p) => p.id)).size !== s.crew.length
  )
    return false;
  if (!started && (s.week !== 0 || s.history.length || s.crew.length)) return false;
  if (
    started &&
    (s.crew.length < 20 ||
      s.history.length !==
        s.week + Number(s.phase === 'result' || s.phase === 'after' || s.phase === 'end') ||
      s.playoff.length < Math.max(0, s.week - 13) ||
      !s.club)
  )
    return false;
  if (s.phase === 'end' && s.history.length !== 16) return false;
  if (['live', 'result'].includes(s.phase)) {
    const m = s.match;
    if (
      !score(m) ||
      !int(m.tick, 0, 66) ||
      !venueOk(m.venue) ||
      !int(m.face, 1, 7) ||
      !list(m.events, 66) ||
      !m.events.every(event) ||
      !['', 'rush', 'last', 'break', 'over'].includes(m.gate) ||
      !['even', 'press', 'counter'].includes(m.tactic) ||
      !['even', 'press', 'counter'].includes(m.rival) ||
      !num(m.energy, 0, 100) ||
      !num(m.edge, -1000, 1000) ||
      !num(m.surge, -100, 100)
    )
      return false;
    if (
      m.tick !== m.events.length ||
      !int(m.wave, 0, 1) ||
      !bool(m.pulled) ||
      (m.extra !== undefined && ![6, 7, 8, 12, 13, 14, 17, 18, 19].includes(m.extra)) ||
      !bool(m.timeout) ||
      (m.mode != null && !['deep', 'short', 'rotate'].includes(m.mode)) ||
      (m.plan != null && !['point', 'screen', 'quick'].includes(m.plan)) ||
      (m.call !== undefined &&
        (!m.call ||
          !int(m.call.lane, 0, 2) ||
          !bool(m.call.open) ||
          m.gate !== '' ||
          ![12, 48].includes(m.tick))) ||
      (m.penalty != null && !int(m.penalty, -2, 2)) ||
      (m.line != null && !int(m.line, 1, 4))
    )
      return false;
    if (
      m.penalties != null &&
      (!list(m.penalties, 2) || m.penalties.length !== 2 || !m.penalties.every((n) => int(n, 0, 132)))
    )
      return false;
    if (
      (m.tick >= 66 && m.gate !== 'over') ||
      (m.gate === 'over' && (m.tick < 60 || m.us === m.them)) ||
      (s.phase === 'result' && m.gate !== 'over')
    )
      return false;
  } else if (s.match) return false;
  if (s.phase === 'after' && (!s.after || s.career || s.history.length !== 16 || s.deadline !== 0))
    return false;
  if (s.after !== undefined) {
    const n = s.after;
    if (!n || !list(n.answers, 13) || !n.answers.every((v, i) => int(v, 0, i === 11 || i === 5 ? 2 : 1)))
      return false;
    if (s.phase === 'after') {
      if (!int(n.index, 0, 12) || n.answers.length !== n.index + Number(!!s.receipt)) return false;
    } else if (n.index !== 13 || n.answers.length !== 13 || (!s.career && s.phase !== 'end')) return false;
  }
  const c = s.career;
  if (c == null) return true;
  if (
    !bool(c.summer) ||
    (c.summer && (s.week !== 0 || s.phase !== 'office')) ||
    !int(c.board, 0, 100) ||
    ![c.totalWins, c.cups, c.clubsWon, c.meetings, c.income, c.outlay].every((n) => int(n, 0, 1e11)) ||
    !text(c.training) ||
    !text(c.captain) ||
    !s.crew.some((p) => p.id === c.captain)
  )
    return false;
  if (
    !started ||
    s.phase === 'scene' ||
    !int(c.year, 2, 1e7) ||
    !['ВХЛ', 'КХЛ'].includes(c.division) ||
    !int(c.partner, 0, 2) ||
    !int(c.coach, 0, 2) ||
    !int(c.goal, 0, 2) ||
    !int(c.decision, -1, 11) ||
    !messages(c.names, 8) ||
    c.names.length !== 8 ||
    !messages(c.costs, 50) ||
    !messages(c.firstChoices, 400) ||
    !text(c.firstEnding) ||
    !list(c.facilities, 6) ||
    ![3, 6].includes(c.facilities.length) ||
    !c.facilities.every((k) => int(k, 0, 3))
  )
    return false;
  if (
    !list(c.archive, 30) ||
    !c.archive.every(
      (a) =>
        a &&
        int(a.season, 1, 1e7) &&
        text(a.title) &&
        text(a.top) &&
        text(a.division) &&
        messages(a.records, 16) &&
        messages(a.badges, 16) &&
        int(a.place, 1, 8) &&
        num(a.budget, -1e10, 1e10),
    )
  )
    return false;
  if (
    !list(c.market, 5) ||
    !list(c.draft, 3) ||
    ![...c.market, ...c.draft].every(
      (p) =>
        player(p) &&
        int(p.age, 16, 80) &&
        int(p.term, 1, 4) &&
        int(p.pay, 0, 200) &&
        int(p.potential, 1, 99) &&
        int(p.fee, 0, 1e5),
    )
  )
    return false;
  if (!c.contracts || Array.isArray(c.contracts) || Object.keys(c.contracts).length !== s.crew.length)
    return false;
  const ids = [...s.crew, ...c.market, ...c.draft].map((p) => p.id);
  if (new Set(ids).size !== ids.length) return false;
  return s.crew.every((p) => {
    const d = c.contracts?.[p.id];
    return (
      d &&
      int(d.age, 16, 1e7) &&
      int(d.term, 0, 4) &&
      int(d.pay, 0, 1e7) &&
      int(d.out, 0, 3) &&
      int(d.potential, 1, 99)
    );
  });
}
