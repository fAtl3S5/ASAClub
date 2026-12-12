const assert = require('node:assert/strict');
const { test } = require('node:test');
const { office, g } = require('./ice-fixture.cjs');
const S = g.fields;
test('Training plan covers all 15 solo games once in five days and counts a day only once', () => {
  const all = new Set();
  let book = g.readBook('{broken', 23000);
  for (let i = 23000; i < 23005; i++) {
    book = g.readBook(JSON.stringify(book), i);
    assert.equal(book.done.length, 0);
    for (const id of g.lineup(i)) {
      book = g.completed(book, id);
      all.add(id);
      assert.equal(g.completed(book, id), book);
    }
    assert.equal(book.streak, i - 22999);
  }
  assert.equal(all.size, 15);
  assert.equal(g.readBook(JSON.stringify(book), 23006).streak, 0);
});
test('Arena forecast is bounded, bonuses persist once, earlier saves still load', () => {
  const s = office();
  const city = g.citySnapshot({
    level: 16,
    capacity: 30000,
    name: 'Лёд',
    economy: { forecast: { attendance: 60000 }, grounds: { regen: 2 } },
    bonuses: { total: { attack: 4, defense: 2, goalie: 5 } },
    buildings: [{ kind: 'training', level: 3 }],
  });
  const legs = s.stats.legs;
  g.faceoff(s, 'even', city);
  assert.equal(s.match.venue.crowd, 30000);
  assert.equal(s.match.venue.level, 15);
  assert.equal(s.match.energy, Math.min(100, legs + 5));
  city.goalie = 0;
  const restored = JSON.parse(JSON.stringify(s));
  assert.equal(restored.match.venue.goalie, 5);
  assert.equal(g.validState(restored), true);
  restored.match.venue.attack = 99;
  assert.equal(g.validState(restored), false);
  delete restored.match.venue;
  assert.equal(g.validState(restored), true);
  const card = g.cardTraits(
    { attrs: { speed: 95, shot_power: 89, shot_accuracy: 91 }, number: 9, height_cm: 198 },
    s.crew[1],
  );
  assert.deepEqual([card.speed, card.shot, card.number, card.height], [95, 90, 9, 198]);
});
test('Autoplay and instant simulation produce the same decisions and result, including reloads', () => {
  const gates = new Set();
  for (let i = 1; i <= 25; i++) {
    let s = office(i);
    const fast = structuredClone(s);
    g.simulate(fast, 'counter');
    g.faceoff(s, 'counter');
    for (let n = 0; n < 70 && s.match.gate !== 'over'; n++) {
      if (s.match.gate) {
        gates.add(s.match.tick);
        s = JSON.parse(JSON.stringify(s));
        g.coachShift(s);
        assert.equal(s.match.gate, '');
      }
      g.shift(s);
    }
    g.settle(s);
    g.settle(s);
    assert.equal(s.history.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(s.history)), JSON.parse(JSON.stringify(fast.history)));
  }
  assert.deepEqual([...gates], [12, 20, 40, 48, 57]);
});
test('60 Hz tracks rewind exactly. Goals, changes, penalties and a sixth skater follow the event', () => {
  const s = office();
  g.faceoff(s, 'press');
  const P = new Float32Array(S.N * S.STRIDE),
    G = new Float64Array(S.GSIZE);
  for (let n = 0; n < 60; n++) {
    g.coachShift(s);
    g.shift(s);
    const p = s.match.events.at(-1);
    const d = g.rinkDims((n % 15) + 1);
    const v = {
      ...p,
      shot: true,
      goal: n % 3 !== 1,
      empty: n === 58,
      advantage: n === 30 ? -1 : n === 31 ? 1 : 0,
      from: 0,
      to: 1,
    };
    const track = g.shiftTrack(d, s, v);
    assert.ok(track.frames.every(Number.isFinite) && track.puck.every(Number.isFinite));
    track.sample(0.47, P, G);
    const moment = [...P, ...G];
    track.sample(0.94, P, G);
    track.sample(0.47, P, G);
    assert.deepEqual([...P, ...G], moment);
    track.sample(track.impact / 180, P, G);
    assert.equal(G[0] * track.dir > d.goalX, v.goal);
    if (v.goal) {
      assert.ok(Math.abs(G[2]) < d.goalW / 2);
      assert.ok(G[1] < d.goalH);
    }
    if (n === 30) assert.equal(P[4 * S.STRIDE + S.ACT], S.A_SIT);
    if (n === 31) assert.equal(P[10 * S.STRIDE + S.ACT], S.A_SIT);
    if (v.empty) {
      assert.equal(P[5 * S.STRIDE + S.ACT], S.A_SIT);
      assert.notEqual(P[13 * S.STRIDE + S.ACT], S.A_SIT);
    }
  }
});

test('An old three-building career expands on demand, with bounded costs and no automatic purchases', () => {
  const s = office();
  s.career = { facilities: [1, 2, 1], costs: [], outlay: 0, income: 0 };
  s.stats.cash = 1320;
  for (const id of [3, 4, 5]) g.improve(s, id);
  const v = g.homeIce(s);
  assert.deepEqual([v.attack, v.defense, v.goalie], [1, 1, 1]);
  assert.equal(s.stats.cash, 660);
  g.improve(s, 4);
  g.improve(s, 4);
  g.improve(s, -1);
  g.improve(s, 6);
  assert.equal(s.stats.cash, 220);
  assert.deepEqual(s.career.facilities, [1, 2, 1, 1, 2, 1]);
  g.homeIce(s);
  assert.equal(s.career.outlay, 1100);
});
