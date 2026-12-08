const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHmac } = require('node:crypto');
const { createServer } = require('../server.cjs');
const token = '123456:test-only-not-a-real-token';
function initData(id, name = 'Игрок') {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: name }) });
  params.sort();
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  params.set('hash', createHmac('sha256', secret).update([...params].map(([k, v]) => `${k}=${v}`).join('\n')).digest('hex'));
  return params.toString();
}
async function start(t, dataFile) {
  const server = createServer({ telegram: { token, webhookSecret: '', username: null, appUrl: null }, locker: { dataFile } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/locker/`;
  return (method, route, who, body) => fetch(base + route, { method, headers: { 'Content-Type': 'application/json', ...(who ? { 'X-Init-Data': initData(who) } : {}) }, body: body && JSON.stringify(body) });
}

test('locker feed: posting needs Telegram, reactions toggle, comments, own delete, anonymous questions', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-'));
  const call = await start(t, path.join(dir, 'locker.json'));
  assert.equal((await call('POST', 'posts', null, { text: 'hi' })).status, 401);
  const created = await call('POST', 'posts', 1, { type: 'talk', text: '  Привет, раздевалка!  ', profile: { name: 'Глеб', emoji: '🐺', number: '17a' } });
  assert.equal(created.status, 201);
  const { post } = await created.json();
  assert.equal(post.text, 'Привет, раздевалка!');
  assert.equal(post.author.name, 'Глеб');
  assert.equal(post.author.number, '17');
  assert.equal(post.mine, true);
  assert.equal((await call('POST', 'posts', 1, { type: 'talk', text: '   ' })).status, 400);
  const question = await (await call('POST', 'posts', 2, { type: 'question', text: 'Как восстановиться?', anonymous: true })).json();
  assert.equal(question.post.author.name, 'Аноним');
  const reacted = await (await call('POST', `posts/${post.id}/react`, 2, { emoji: '🔥' })).json();
  assert.equal(reacted.post.reactions['🔥'], 1);
  assert.deepEqual(reacted.post.myReactions, ['🔥']);
  assert.equal((await (await call('POST', `posts/${post.id}/react`, 2, { emoji: '🔥' })).json()).post.reactions['🔥'], 0);
  assert.equal((await call('POST', `posts/${post.id}/react`, 2, { emoji: '💩' })).status, 400);
  const commented = await (await call('POST', `posts/${post.id}/comments`, 2, { text: 'Красава' })).json();
  assert.equal(commented.post.comments[0].text, 'Красава');
  const feed = await (await call('GET', 'feed', null)).json();
  assert.equal(feed.posts.length, 2);
  assert.equal(feed.posts[1].commentCount, 1);
  assert.ok(!JSON.stringify(feed).includes('"uid"'));
  assert.equal((await (await call('GET', 'feed?type=question', null)).json()).posts.length, 1);
  assert.equal((await call('DELETE', `posts/${post.id}`, 2)).status, 403);
  assert.equal((await call('DELETE', `posts/${post.id}`, 1)).status, 200);
  await new Promise(r => setTimeout(r, 600));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'locker.json'), 'utf8')).posts.length, 1);
});

test('locker reports hide a post, rate limit applies, league ranks by metric and hides names on request', async t => {
  const call = await start(t, null);
  const { post } = await (await call('POST', 'posts', 10, { text: 'spam' })).json();
  for (const who of [11, 12]) assert.equal((await call('POST', `posts/${post.id}/report`, who, {})).status, 200);
  assert.equal((await (await call('POST', `posts/${post.id}/report`, 13, {})).json()).hidden, true);
  assert.equal((await (await call('GET', 'feed', null)).json()).posts.length, 0);
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', 'posts', 10, { text: 'msg ' + i })).status, 201);
  assert.equal((await call('POST', 'posts', 10, { text: 'one too many' })).status, 429);
  await call('POST', 'stats', 20, { profile: { name: 'Аня' }, stats: { streak: 4, xp: 900, tasks: 2 } });
  await call('POST', 'stats', 21, { profile: { name: 'Петя' }, stats: { streak: 9, xp: 100, tasks: 7 }, hidden: true });
  const league = await (await call('GET', 'league?metric=discipline', 20)).json();
  assert.equal(league.top[0].name.startsWith('Игрок #'), true);
  assert.equal(league.top[1].name, 'Аня');
  assert.equal(league.me.rank, 2);
  assert.equal((await (await call('GET', 'league?metric=progress', 21)).json()).me.name, 'Петя');
});
