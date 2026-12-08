const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHmac } = require('node:crypto');
const { createServer } = require('../server.cjs');
const token = '123456:test-only-not-a-real-token';
function initData(id) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Coach' }) });
  params.sort();
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  params.set('hash', createHmac('sha256', secret).update([...params].map(([k, v]) => `${k}=${v}`).join('\n')).digest('hex'));
  return params.toString();
}
test('materials overrides: only staff can create, everyone can list', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mats-'));
  process.env.STAFF_CODE = 'test-code';
  process.env.LOCKER_DATA_DIR = dir;
  const server = createServer({ telegram: { token, webhookSecret: '', username: null, appUrl: null }, locker: { dataFile: path.join(dir, 'locker.json') } });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const denied = await fetch(base + '/api/materials', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': initData(9) }, body: JSON.stringify({ title: 'x' }) });
  assert.equal(denied.status, 403);
  const created = await fetch(base + '/api/materials', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': initData(9), 'X-Staff-Code': 'test-code' }, body: JSON.stringify({ title: 'Тест материал', summary: 'Описание', sourceSection: 'питание', format: 'текст' }) });
  assert.equal(created.status, 201);
  const { material } = await created.json();
  const list = await (await fetch(base + '/api/materials/overrides')).json();
  assert.equal(list.custom.some(c => c.id === material.id), true);
});

test('diagnostics: staff opens it for one player, the player sees and consumes it', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-'));
  process.env.STAFF_CODE = 'test-code';
  process.env.LOCKER_DATA_DIR = dir;
  const server = createServer({ telegram: { token, webhookSecret: '', username: null, appUrl: null }, locker: { dataFile: path.join(dir, 'locker.json') } });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (route, id, body, headers = {}) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': initData(id), ...headers }, body: JSON.stringify(body) });
  assert.equal((await post('/api/diagnostics/unlock', 9, { player: '777001' })).status, 403);
  assert.equal((await post('/api/diagnostics/unlock', 9, { player: '777001' }, { 'X-Staff-Code': 'test-code' })).status, 200);
  const status = async id => (await fetch(base + '/api/diagnostics/status', { headers: { 'X-Init-Data': initData(id) } })).json();
  assert.equal((await status(777001)).unlocked, true);
  assert.equal((await status(777002)).unlocked, false);
  await post('/api/diagnostics/consume', 777001, {});
  assert.equal((await status(777001)).unlocked, false);
});
