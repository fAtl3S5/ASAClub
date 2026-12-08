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
test('materials overrides: staff can create and list', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mats-'));
  process.env.ALLOW_LOCAL_STAFF = '1';
  process.env.LOCKER_DATA_DIR = dir;
  const server = createServer({ telegram: { token, webhookSecret: '', username: null, appUrl: null }, locker: { dataFile: path.join(dir, 'locker.json') } });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const created = await fetch(base + '/api/materials', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': initData(9) }, body: JSON.stringify({ title: 'Тест материал', summary: 'Описание', sourceSection: 'питание', format: 'текст' }) });
  assert.equal(created.status, 201);
  const { material } = await created.json();
  const list = await (await fetch(base + '/api/materials/overrides')).json();
  assert.equal(list.custom.some(c => c.id === material.id), true);
});
