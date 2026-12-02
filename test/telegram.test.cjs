const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { validateInitData } = require('../telegram.cjs');
const { createServer } = require('../server.cjs');
const token = '123456:test-only-not-a-real-token';
function signed(fields = {}, key = token) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'AA-query', user: JSON.stringify({ id: 9007191, first_name: 'Анна', username: 'anna_player' }), ...fields });
  params.sort();
  const secret = createHmac('sha256', 'WebAppData').update(key).digest();
  params.set('hash', createHmac('sha256', secret).update([...params].map(([k,v]) => `${k}=${v}`).join('\n')).digest('hex'));
  return params.toString();
}
test('Telegram login verifies signature, age and user; rejects tampering and duplicate fields', () => {
  assert.equal(validateInitData(signed(), token).first_name, 'Анна');
  assert.throws(() => validateInitData(signed(), 'another-bot'));
  assert.throws(() => validateInitData(signed().replace('AA-query', 'forged'), token));
  assert.throws(() => validateInitData(signed() + '&user=%7B%7D', token));
  assert.throws(() => validateInitData(signed({ auth_date: String(Math.floor(Date.now()/1000)-3601) }), token));
  assert.throws(() => validateInitData(signed({ auth_date: String(Math.floor(Date.now()/1000)+120) }), token));
  assert.throws(() => validateInitData(signed({ user: '{' }), token));
  assert.throws(() => validateInitData(signed({ user: JSON.stringify({ id: -1, first_name: 'Fake' }) }), token));
  assert.throws(() => validateInitData('hash=oops', token));
});
test('Telegram API authenticates and restricts webhook replies to private commands', async t => {
  const secret = 'test-webhook-secret-123456789012345';
  const server = createServer({ telegram: { token, webhookSecret: secret, username: 'ASAClub_app', appUrl: 'https://example.com/' } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/telegram/`;
  const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const login = await post('auth', { initData: signed() });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.id, 9007191);
  assert.equal((await post('auth', { initData: 'fake' })).status, 401);
  assert.equal((await post('auth', { initData: 'x'.repeat(40000) })).status, 413);
  assert.equal((await fetch(base+'auth')).status, 405);
  const configuration = await (await fetch(base+'config')).text();
  assert.ok(!configuration.includes(token) && !configuration.includes(secret));
  const update = { update_id: 1, message: { text: '/start club', chat: { id: 42, type: 'private' } } };
  assert.equal((await post('webhook', update)).status, 403);
  const headers = { 'X-Telegram-Bot-Api-Secret-Token': secret };
  const reply = await (await post('webhook', update, headers)).json();
  assert.equal(reply.method, 'sendMessage');
  assert.equal(reply.chat_id, 42);
  assert.equal(reply.reply_markup.inline_keyboard[0][0].web_app.url, 'https://example.com/');
  update.message.chat.type = 'channel';
  assert.deepEqual(await (await post('webhook', update, headers)).json(), { ok: true });
  update.message.chat.type = 'private'; update.message.text = 'ordinary message';
  assert.deepEqual(await (await post('webhook', update, headers)).json(), { ok: true });
});
test('unconfigured Telegram login fails closed without breaking the website', async t => {
  const server = createServer({ telegram: { token: '', username: null, appUrl: null, webhookSecret: '' } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base+'/api/telegram/auth', { method: 'POST' })).status, 503);
  assert.equal((await fetch(base)).status, 200);
});
