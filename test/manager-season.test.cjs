const assert = require('node:assert/strict');
const { test } = require('node:test');
const { buildSync } = require('../game/node_modules/esbuild');
const dir = require('node:path').resolve(__dirname, '../game');
const obj = { exports: {} };
new Function(
  'module',
  'exports',
  buildSync({
    stdin: {
      contents:
        "export * from './src/season/league'; export * from './src/season/story'; export * from './src/season/office';",
      resolveDir: dir,
    },
    absWorkingDir: dir,
    write: false,
    platform: 'node',
    format: 'cjs',
    bundle: true,
  }).outputFiles[0].text,
)(obj, obj.exports);
const g = obj.exports;
const fresh = (seed = 1, diff = 0) => g.blank('Глеб', true, seed, diff);
function select(s, i) {
  const opt = g.current(s).options[i];
  assert.ok(opt);
  g.choose(s, i, 100);
  assert.ok(s.receipt);
  const length = s.log.length;
  g.choose(s, 0, 150);
  assert.equal(s.log.length, length);
  g.advance(s, 200);
}
test('14 rounds pair every club twice. User meets Molot after dismissal', () => {
  const counts = {};
  for (let r = 0; r < 14; r++) {
    const week = g.schedule(r);
    assert.equal(new Set(week.flat()).size, 8);
    for (const t of week) {
      const k = t.slice().sort().join('-');
      counts[k] = (counts[k] || 0) + 1;
    }
  }
  assert.equal(Object.keys(counts).length, 28);
  assert.ok(Object.values(counts).every((x) => x === 2));
  assert.equal(g.clubs[g.schedule(12)[0][1]], 'Молот');
});
test('timers survive reload, no double choice or rewinding to the previous scene', () => {
  const s = fresh();
  s.phase = 'scene';
  s.week = 3;
  s.beat = 1;
  g.arm(s, 100);
  assert.equal(s.deadline, 25100);
  const copy = JSON.parse(JSON.stringify(s));
  g.choose(copy, 2, 25100);
  assert.deepEqual(copy.flags, ['pass']);
  assert.equal(copy.deadline, 0);
  g.choose(copy, 2, 25700);
  assert.deepEqual(copy.flags, ['pass']);
  s.timers = false;
  g.arm(s, 100);
  assert.equal(s.deadline, 0);
});
test('account isolation, blocked localStorage and conflicting windows', () => {
  const db = new Map();
  try {
    global.localStorage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) };
    const s = fresh();
    assert.equal(g.save('11', s), 'ok');
    const old = g.read('11');
    assert.equal(g.read('12'), null);
    select(s, 0);
    assert.equal(g.save('11', s), 'ok');
    assert.equal(g.save('11', old), 'stale');
    assert.equal(g.read('11').beat, 1);
    db.set(g.key('11'), '{');
    assert.equal(g.read('11'), null);
  } finally {
    delete global.localStorage;
  }
  assert.equal(g.save('11', fresh()), 'blocked');
});
test('line-up uses a snapshot, duplicate cards are not copied, cross-role changes blocked', () => {
  const s = fresh();
  const card = Object.freeze({ id: 'card:23', name: 'Игрок', power: 90, role: 'D' });
  g.roster(s, [card, card]);
  s.phase = 'office';
  assert.equal(s.crew.filter((p) => p.id === card.id).length, 1);
  assert.equal(s.crew[3].power, 90);
  g.swap(s, 3, 0);
  assert.equal(s.crew[3].id, card.id);
  g.swap(s, 3, 4);
  assert.equal(s.crew[4].id, card.id);
  g.work(s, 'scout');
  g.work(s, 'scout');
  g.work(s, 'video');
  g.work(s, 'home');
  assert.deepEqual(s.keys, ['scout', 'video']);
  assert.equal(s.crew.length, 21);
  assert.equal(Object.keys(card).length, 4);
});
function run(seed, diff = 0) {
  let s = fresh(seed, diff);
  let r = seed;
  const dice = (n) => ((r = (Math.imul(r, 48271) + 43) >>> 0) >>> 9) % n;
  const best = seed % 4 === 0;
  for (let i = 0; i < 3; i++) select(s, dice(g.current(s).options.length));
  assert.equal(s.phase, 'club');
  s.club = 'Вымпел';
  s.city = 'Томск';
  g.roster(s, []);
  for (let i = 0; i < 16; i++) {
    assert.equal(s.week, i);
    for (let j = 0; j < 2; j++) {
      const opts = g.current(s).options;
      const pref = opts.findIndex((o) =>
        [
          'captain',
          'audit',
          'proof',
          'clean',
          'safe',
          'truth',
          'file',
          'responsible',
          'cold',
          'stand',
          'talk',
        ].includes(o.id),
      );
      select(s, best ? (pref === -1 ? 0 : pref) : dice(opts.length));
    }
    assert.equal(s.phase, 'office');
    if (seed % 7 === 0) {
      g.work(s, 'rink');
      g.work(s, 'care');
    } else if (best) {
      g.work(s, s.stats.rink < 60 ? 'rink' : 'gym');
      g.work(s, s.stats.legs < 65 ? 'care' : s.stats.fans < 55 ? 'city' : 'video');
    } else for (let k = 0; k < 2; k++) g.work(s, g.tasks(s)[dice(g.tasks(s).length)].id);
    g.faceoff(s, best ? g.counter[g.plan(s)] : ['even', 'press', 'counter'][dice(3)]);
    let steps = 0;
    while (s.match.gate !== 'over') {
      if (s.match.gate) g.respond(s, best ? 2 : dice(3));
      if (s.match.tick === 38) g.timeout(s.match);
      g.shift(s);
      assert.ok(++steps <= 66);
    }
    const m = s.match;
    assert.notEqual(m.us, m.them);
    assert.equal(m.events.filter((p) => p.goal).length, m.us + m.them);
    assert.ok(m.shots >= m.us && m.against >= m.them);
    assert.ok(g.opponent(s) > 0);
    g.settle(s);
    g.settle(s);
    assert.equal(s.history.length, i + 1);
    assert.equal(s.phase, 'result');
    g.nextWeek(s, 100);
  }
  assert.notEqual(s.playoff[0], s.playoff[1]);
  assert.equal(s.phase, 'end');
  assert.equal(s.club, 'Вымпел');
  assert.equal(s.resume, false);
  assert.equal(s.log.filter((l) => !l.startsWith('Офис')).length, 35);
  assert.ok(g.place(s) >= 1 && g.place(s) <= 8);
  assert.equal(
    s.table.reduce((sum, t) => sum + t.wins, 0),
    56,
  );
  return s;
}
test('full deterministic seasons include the secret route, refusal, firing, victory and failure', () => {
  assert.deepEqual(run(18), run(18));
  const places = {},
    ends = {},
    ranks = new Set();
  for (let i = 1; i <= 1000; i++) {
    const s = run(i, (i % 3) * 5),
      title = g.ending(s)[0];
    ends[title] = (ends[title] || 0) + 1;
    ranks.add(g.place(s));
    places[g.place(s)] = (places[g.place(s)] || 0) + 1;
  }
  console.log('Season outcomes', ends, places);
  assert.equal(ranks.size, 8);
  assert.equal(Object.keys(ends).length, 9);
});
