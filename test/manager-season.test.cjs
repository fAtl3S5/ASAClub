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
        "export * from './src/season/league'; export * from './src/season/story'; export * from './src/season/office'; export * from './src/season/career'; export * from './src/season/schema.mjs'; export * from './src/season/after'; export * from './src/season/direction';export * from './src/season/serial'; export * from './src/season/cuts';export * from './src/season/activities';export * from './src/season/iceMotion';export * from './src/season/brief';",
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
  for (let i = 0; i < g.totalIntro; i++) select(s, dice(g.current(s).options.length));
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
    assert.equal(s.history[i].order, g.instruction(s).met(m));
    assert.equal(s.phase, 'result');
    if (!s.career) {
      assert.ok(g.whistle(s).length > 70);
      assert.ok(g.nextStop(s));
    }
    g.nextWeek(s, 100);
  }
  assert.notEqual(s.playoff[0], s.playoff[1]);
  const finalTitle = g.ending(s)[0];
  assert.equal(s.phase, 'after');
  for (let i = 0; i < 13; i++) {
    assert.ok(g.validState(s));
    const part = g.moment(s);
    assert.ok(part.room && part.title && part.line);
    const pick = dice(part.choices.length);
    g.answerNight(s, pick);
    g.answerNight(s, 0);
    assert.equal(s.after.answers.length, i + 1);
    if (seed <= 3) s = JSON.parse(JSON.stringify(s));
    assert.ok(g.validState(s));
    assert.equal(s.receipt, part.choices[pick][1]);
    g.continueNight(s);
  }
  assert.equal(g.ending(s)[0], finalTitle);
  assert.equal(s.after.answers.length, 13);

  assert.equal(s.phase, 'end');
  assert.equal(s.club, 'Вымпел');
  assert.match(g.breakfast(s), /Вымпел/);
  assert.equal(s.resume, false);
  assert.equal(s.log.filter((l) => !l.startsWith('Офис') && !l.startsWith('После сирены')).length, 80);
  assert.ok(g.place(s) >= 1 && g.place(s) <= 8);
  assert.equal(
    s.table.reduce((sum, t) => sum + t.wins, 0),
    56,
  );
  assert.ok(g.validState(s), 'invalid save after seed ' + seed);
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

test('multi-year roster, budgets, contracts, injuries, transfers and the 30-season archive', () => {
  let injuries = 0;
  const divisions = new Set();
  for (const seed of [4, 8, 92, 55, 32, 319, 59]) {
    const s = run(seed),
      first = g.ending(s)[0],
      choices = s.log.slice();
    s.crew[2].id = 'card:99';
    for (let year = 2; year <= 34; year++) {
      const up = g.promoted(s);
      g.startSummer(s);
      g.startSummer(s);
      const c = s.career;
      assert.equal(c.year, year);
      const faces = [...c.draft, ...c.market].map((p) => p.id.split('-')[1]);
      assert.equal(new Set(faces).size, faces.length);
      if (year === 2) {
        assert.equal(c.coach, s.after.answers[7]);
        assert.equal(c.facilities[s.after.answers[11]], 1);
      }
      assert.equal(c.firstEnding, first);
      assert.deepEqual(c.firstChoices, choices);
      assert.equal(c.division, up ? 'КХЛ' : 'ВХЛ');
      divisions.add(c.division);
      assert.equal(c.archive.length, Math.min(30, year - 1));
      assert.equal(c.archive[0].records.length, 16);
      assert.ok(g.validState(s), 'summer ' + year);
      assert.ok(Buffer.byteLength(JSON.stringify(s)) < 350000);
      if (c.draft.length && s.crew.length < 40) {
        g.startLeague(s);
        assert.ok(c.summer);
        g.draftPick(s, 0);
        const len = s.crew.length;
        g.draftPick(s, 1);
        assert.equal(s.crew.length, len);
      }
      if (year === 2) {
        const p = c.market[0];
        const old = s.stats.cash;
        g.approach(s, p.id);
        if (old >= p.fee) {
          assert.equal(s.stats.cash, old - p.fee);
          g.approach(s, p.id);
          assert.equal(s.stats.cash, old - p.fee);
          g.release(s, p.id);
          assert.ok(!c.contracts[p.id]);
        }
        g.improve(s, 1);
      }
      const firstExpired = s.crew.find((p) => !c.contracts[p.id].term);
      if (firstExpired && s.stats.cash >= 6 * c.contracts[firstExpired.id].pay) {
        g.renew(s, firstExpired.id);
        assert.equal(c.contracts[firstExpired.id].term, 2);
      }
      g.startLeague(s);
      assert.equal(c.summer, false);
      assert.ok(c.contracts['card:99'].term > 0);
      assert.equal(Object.keys(c.contracts).length, s.crew.length);
      for (let i = 0; i < 16; i++) {
        if (i === 2) assert.equal(c.market.length, 5);
        if (i >= 10) assert.equal(c.market.length, 0);
        assert.equal(s.phase, 'office');
        assert.deepEqual(
          s.crew.slice(0, 20).map((p) => p.role),
          g.roles,
        );
        assert.ok(g.validState(s), 'before game ' + i);
        const out = s.crew.filter((p) => g.medical(s, p)).map((p) => [p, p.shifts, p.saves]);
        injuries += out.length;
        g.decide(s, 0);
        g.work(s, s.stats.rink < 70 ? 'rink' : 'city');
        g.work(s, 'cash');
        g.train(s, s.crew[0].id);
        g.simulate(s, g.counter[g.plan(s)]);
        g.simulate(s, 'even');
        assert.equal(s.phase, 'result');
        assert.equal(s.history.length, i + 1);
        assert.ok(g.validState(s), 'after game ' + i);
        for (const [p, shifts, saves] of out) {
          assert.equal(shifts, p.shifts);
          assert.equal(saves, p.saves);
        }
        assert.equal(s.stats.cash, c.archive[0].budget + c.income - c.outlay);
        g.nextWeek(s, 0);
      }
      assert.equal(s.phase, 'end');
      assert.ok(g.validState(s));
    }
  }
  assert.ok(injuries > 100);
  assert.equal(divisions.size, 2);
});

test('93 distinct scenes per path, six inspectable clues and a playable legacy ending', () => {
  const s = run(81);
  delete s.after;
  assert.ok(g.validState(s));
  const film = new Set();
  for (let n = 0; n < 80; n++) {
    const stub = {
      ...s,
      phase: n < 48 ? 'intro' : 'scene',
      beat: n < 48 ? n : (n - 48) % 2,
      week: n < 48 ? 0 : Math.floor((n - 48) / 2),
    };
    const [id, time, place, room, detail] = g.direction(stub);
    assert.ok(time && place && room && detail);
    if (g.keyFrames.includes(id)) assert.equal(g.current(stub).seconds, 0);
    film.add(id);
  }
  assert.equal(film.size, 80);
  assert.ok(g.keyFrames.every((x) => film.has(x)));
  for (const fired of [false, true]) {
    const frames = new Set(film);
    const night = structuredClone(s);
    night.flags = night.flags.filter((flag) => !flag.startsWith('night-') && flag !== 'firedCoach');
    if (fired) g.mark(night, 'firedCoach');
    g.beginNight(night);
    for (let index = 0; index < 13; index++) {
      assert.equal(night.phase, 'after');
      const part = g.moment(night);
      frames.add(part.frame);
      if (index === 5) {
        assert.equal(part.choices.length, 2);
        for (const id of g.keyFrames) g.mark(night, 'detail' + id);
        assert.equal(g.moment(night).choices.length, 3);
      }
      if (index === 7) assert.equal(part.frame, fired ? 38 : 37);
      if (index === 10) assert.match(part.room, /Пап/);
      g.answerNight(night, index === 5 ? 2 : 0);
      assert.ok(g.validState(night));
      g.continueNight(night);
    }
    assert.equal(frames.size, 93);
    g.beginNight(night);
    assert.equal(night.phase, 'end');
    assert.ok(g.validState(night));
  }
});

test('interview follows both pockets, observes answers, keeps trial posts and accepts old saves', () => {
  const old = fresh();
  delete old.origin;
  assert.equal(g.direction(old)[0], 0);
  for (let n = 0; n < 3; n++) select(old, 0);
  assert.equal(old.phase, 'club');
  assert.ok(g.validState(old));
  const duties = new Set(),
    first = new Set(),
    second = new Set(),
    outcomes = new Set();
  for (let left = 0; left < 3; left++)
    for (let right = 0; right < 3; right++)
      for (let variant = 0; variant < 6; variant++) {
        let s = fresh();
        for (let n = 0; n < 48; n++) {
          assert.equal(s.beat, n);
          assert.ok(g.validState(s));
          const cut = g.current(s);
          assert.equal(cut.options.length, [10, 22, 23, 31, 34, 35].includes(n) ? 3 : 2);
          if (n === 32) first.add(cut.title);
          if (n === 33) second.add(cut.title);
          if (n === 37) {
            outcomes.add(g.assessment(s));
            assert.match(cut.room, new RegExp(g.gear[left][1]));
            assert.match(cut.room, new RegExp(g.gear[right + 3][1]));
          }
          const pick =
            n === 22
              ? left
              : n === 23
                ? right
                : n === 34
                  ? variant % 3
                  : n === 35
                    ? Number(variant === 3)
                    : n === 32
                      ? variant % 2
                      : n === 33
                        ? Math.floor(variant / 2) % 2
                        : 0;
          g.choose(s, pick, 100);
          assert.ok(g.validState(s), 'saved answer ' + n);
          g.choose(s, pick, 101);
          assert.equal(s.origin.length, n + 1);
          if ([22, 23, 33, 38].includes(n)) s = structuredClone(s);
          g.advance(s, 200);
        }
        assert.deepEqual(g.packed(s), [left, right + 3]);
        assert.equal(s.phase, 'club');
        const role = g.duties[g.assignment(s)];
        duties.add(role);
        assert.ok(g.tasks(s).some((t) => t.text.includes(' · ' + role + '.')));
        s.origin[22] = 3;
        assert.equal(g.validState(s), false);
      }
  assert.deepEqual([first.size, second.size, outcomes.size, duties.size], [3, 3, 36, 5]);
});

test('the trial changes the two fictional teammates without evicting owned cards', () => {
  const s = fresh();
  for (let i = 0; i < 48; i++) select(s, i === 11 ? 1 : 0);
  s.club = 'Вымпел';
  s.city = 'Томск';
  g.roster(s, []);
  assert.equal(s.crew[0].id, 'youth-captain');
  assert.equal(s.crew[0].power, 73);
  assert.equal(s.crew[5].id, 'youth-31');
  assert.equal(s.crew[5].power, 74);
  const collection = s.crew.map(({ role }, i) =>
    Object.freeze({ name: 'Игрок ' + i, role, id: 'card:' + i, power: 87 }),
  );
  g.roster(s, collection);
  assert.deepEqual(
    s.crew.slice(0, 20).map((x) => x.id),
    collection.map((x) => x.id),
  );
  assert.deepEqual(
    s.crew.slice(20).map((x) => x.id),
    ['youth-captain', 'youth-31'],
  );
  assert.ok(g.validState(s));
});
test('the board distinguishes evidence, a frozen payment, a duplicate seal and missing proof', () => {
  const s = run(4);
  s.after.index = 9;
  s.flags = s.flags.filter((v) => !['truth', 'case', 'law'].includes(v));
  const outcomes = ['truth', 'case', 'law', 'silence'].map(
    (v) => g.moment({ ...s, flags: s.flags.concat(v) }).room,
  );
  assert.equal(new Set(outcomes).size, 4);
  assert.match(outcomes[0], /запись директора/);
  assert.match(outcomes[3], /доказать/);
});
test('fieldwork requires the correct scene, distinct stops and a single reward per run', () => {
  const s = fresh();
  const route = [2, 0, 1];
  g.perform(s, 'route', route);
  assert.ok(!g.completed(s, 'route'));
  select(s, 0);
  select(s, 0);
  const start = s.stats.nerve;
  for (const invalid of [[2, 0, 0], [1, 0, 2], [2, 0, 4], [1.5, 1, 2], [], [0, 2]])
    g.perform(s, 'route', invalid);
  assert.equal(s.stats.nerve, start);
  g.perform(s, 'route', route);
  const restored = structuredClone(s);
  g.perform(restored, 'route', route);
  assert.deepEqual(restored, s);
  assert.equal(restored.stats.nerve, start + 4);
  assert.ok(g.validState(restored));
  assert.equal(g.solved('tickets', [0, 1]), false);
  assert.equal(g.solved('tickets', [0, 3]), true);
});
test('passes survive saving and affect one shift, empty net has no goalie credit or invalid skate positions', () => {
  const lanes = new Set(),
    credits = new Set();
  for (let seed = 1; seed <= 140; seed++) {
    const s = fresh(seed);
    for (let i = 0; i < g.totalIntro; i++) select(s, 0);
    s.club = 'Вымпел';
    s.city = 'Томск';
    g.roster(s, []);
    select(s, 0);
    select(s, 0);
    g.faceoff(s, 'even');
    const m = s.match;
    while (m.tick < 57) {
      if (m.gate === 'rush') {
        const lane = g.freeLane(m);
        lanes.add(lane);
        const start = m.energy;
        g.drawRush(s, 3);
        assert.equal(m.gate, 'rush');
        g.drawRush(s, lane);
        g.drawRush(s, (lane + 1) % 3);
        assert.equal(m.energy, start - 4);
        const copy = structuredClone(s);
        assert.ok(g.validState(copy));
        g.shift(copy);
        const play = copy.match.events.at(-1);
        assert.ok(play.home && play.shot && play.opened && play.to === lane);
        assert.equal(copy.match.call, undefined);
        const bad = structuredClone(s);
        bad.match.call.lane = 5;
        assert.ok(!g.validState(bad));
        g.shift(s);
        assert.deepEqual(copy.match, m);
      } else {
        if (m.gate) g.respond(s, 0);
        g.shift(s);
      }
    }
    const saves = s.crew[5].saves;
    g.nominate(s, 5);
    assert.equal(m.extra, undefined);
    const index = g.extraSlots[seed % g.extraSlots.length];
    g.nominate(s, index);
    const bad = structuredClone(s);
    bad.match.extra = 1;
    assert.equal(g.validState(bad), false);
    const nominee = s.crew[index];
    const before = nominee.shifts;
    assert.equal(g.extraAttacker(s), nominee);
    assert.ok(g.validState(s));
    for (let trial = 0; trial < 12; trial++) {
      const copy = structuredClone(s);
      g.respond(copy, 1);
      copy.seed = (seed * 151931 + trial * 1013904223) >>> 0;
      g.shift(copy);
      const event = copy.match.events.at(-1);
      const active = copy.crew[index];
      assert.equal(g.slot(event, 'to') === 6, event.extraMove === 'to');
      assert.equal(g.slot(event, 'from') === 6, event.extraMove === 'from');
      assert.ok(g.puckEnd(event).every(Number.isFinite));
      assert.equal(active.goals - nominee.goals, Number(event.goal && event.extraMove === 'to'));
      assert.equal(active.assists - nominee.assists, Number(event.goal && event.extraMove === 'from'));
      if (event.extraMove && event.goal) credits.add(event.extraMove);
    }
    g.respond(s, 1);
    g.nominate(s, 6);
    assert.equal(m.extra, index);
    g.shift(s);
    const p = m.events.at(-1);
    assert.equal(nominee.shifts, before + 1);
    assert.ok(g.validState(JSON.parse(JSON.stringify(s))));
    assert.equal(p.empty, true);
    assert.equal(s.crew[5].saves, saves);
    const [us, them] = g.layout(p);
    assert.equal(us.length, 7);
    assert.equal(them.length, 6);
    for (const pos of [...us, ...them, g.puckEnd(p)]) {
      assert.ok(pos.every(Number.isFinite));
      assert.doesNotMatch(g.glide([300, 145], pos, 1, 420)['--arc'], /NaN|Infinity/);
    }
  }
  assert.equal(lanes.size, 3);
  assert.deepEqual(credits, new Set(['to', 'from']));
});
