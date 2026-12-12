const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createServer } = require('../server.cjs');
const token = '1000:season-only-test';
function login(id, age = 0) {
  const auth_date = String(Math.floor(Date.now() / 1000) - age);
  const user = JSON.stringify({ id, first_name: 'Manager' });
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secret)
    .update('auth_date=' + auth_date + '\nuser=' + user)
    .digest('hex');
  return new URLSearchParams({ auth_date, user, hash }).toString();
}
test('career saves need a signed identity, survive a restart on disk and reject competing writes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'asa-manager-'));
  let server, base;
  const start = async () => {
    server = createServer({ telegram: { token }, season: { dir } });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = 'http://127.0.0.1:' + server.address().port;
  };
  const stop = () => new Promise((resolve) => server.close(resolve));
  const call = (auth, data) =>
    fetch(base + '/api/club/season', {
      method: data ? 'PUT' : 'GET',
      headers: { 'X-Init-Data': auth, 'Content-Type': 'application/json' },
      body: data ? JSON.stringify(data) : undefined,
    });
  const state = {
    version: 1,
    hero: 'Иван',
    city: '',
    club: '',
    week: 0,
    beat: 0,
    phase: 'intro',
    seed: 32,
    hints: true,
    timers: true,
    stamp: 100,
    deadline: 0,
    receipt: '',
    resume: true,
    difficulty: 0,
    scouting: 0,
    stats: {
      cash: 1650,
      fans: 25,
      rink: 24,
      nerve: 76,
      trust: 48,
      coach: 48,
      bond: 38,
      spirit: 55,
      legs: 88,
    },
    flags: [],
    keys: [],
    skills: [],
    news: [],
    log: [],
    crew: [],
    playoff: [],
    match: null,
    history: [],
    table: Array.from({ length: 8 }, (_, id) => ({ id, pts: 0, diff: 0, wins: 0 })),
  };
  try {
    await start();
    const a = login(121),
      b = login(122);
    for (const bad of ['', login(121, 3700), a.replace('121', '122') + 'x'])
      assert.equal((await call(bad)).status, 401);
    assert.equal((await call(a, { state: {}, revision: null })).status, 422);
    assert.equal((await call(a, { state, revision: null, junk: 'x'.repeat(400000) })).status, 413);
    const saved = await (await call(a, { state, revision: null, uid: 122 })).json();
    assert.ok(saved.revision);
    assert.equal((await (await call(b)).json()).state, null);
    assert.equal((await call(a, { state, revision: null })).status, 409);
    const entry = (auth) => fetch(base + '/api/club/season?entry=1', { headers: { 'X-Init-Data': auth } });
    assert.equal((await entry('')).status, 401);
    assert.deepEqual(await (await entry(a)).json(), { resume: false });
    const inProgress = await (
      await call(b, { state: { ...state, flags: ['debutClub'] }, revision: null })
    ).json();
    assert.deepEqual(await (await entry(b)).json(), { resume: true });
    await call(b, {
      state: { ...state, flags: ['debutClub'], resume: false },
      revision: inProgress.revision,
    });
    assert.deepEqual(await (await entry(b)).json(), { resume: false });
    await stop();
    await start();
    const next = await (await call(a)).json();
    assert.deepEqual(next.state, state);
    assert.equal(next.revision, saved.revision);
    const updates = await Promise.all(
      [1, 2].map((beat) => call(a, { state: { ...state, beat }, revision: saved.revision })),
    );
    assert.deepEqual(updates.map((r) => r.status).sort(), [200, 409]);
    const final = await (await call(a)).json();
    assert.equal(final.state.beat, updates[0].ok ? 1 : 2);
    assert.notEqual(final.revision, saved.revision);
    assert.equal((await fetch(base + '/data/manager-season.sqlite')).status, 404);
  } finally {
    if (server?.listening) await stop();
    rmSync(dir, { recursive: true, force: true });
  }
});
