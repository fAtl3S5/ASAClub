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
test('send-material relays only to the verified user and only safe links', async t => {
  const sent = [];
  const botApi = async (method, body) => { sent.push({ method, body }); return body.text.includes('blocked') ? { ok: false, status: 403 } : { ok: true, status: 200 }; };
  const server = createServer({ telegram: { token, webhookSecret: '', username: 'ASAClub_app', appUrl: 'https://club.example.com/', botApi } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/telegram/send-material`;
  const post = body => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const ok = await post({ initData: signed(), title: 'Первый шаг', summary: 'Коротко', url: 'https://t.me/asa/12', chat_id: 1 });
  assert.equal(ok.status, 200);
  assert.equal(sent[0].body.chat_id, 9007191);
  assert.match(sent[0].body.text, /Первый шаг[\s\S]*https:\/\/t\.me\/asa\/12/);
  assert.equal((await post({ initData: signed(), title: 'x', url: 'https://evil.example/' })).status, 400);
  assert.equal((await post({ initData: signed(), title: 'x', url: 'http://t.me/a' })).status, 400);
  assert.equal((await post({ initData: 'forged', title: 'x' })).status, 401);
  assert.equal((await post({ initData: signed(), title: '' })).status, 400);
  assert.equal((await post({ initData: signed(), title: 'blocked' })).status, 409);
  assert.equal((await post({ initData: signed(), title: 'App link', url: 'https://club.example.com/#material-card' })).status, 200);
  assert.equal(sent.length, 3);
});
test('unconfigured Telegram login fails closed without breaking the website', async t => {
  const server = createServer({ telegram: { token: '', username: null, appUrl: null, webhookSecret: '' } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base+'/api/telegram/auth', { method: 'POST' })).status, 503);
  assert.equal((await fetch(base)).status, 200);
});

test('Launch check is read-only, cached and exposes no Telegram URLs or private fields', async t => {
  const config = {token:'secret-test-token', username:'ASAClub_app', appUrl:'https://asa-club.up.railway.app/'};
  const calls=[];
  const replies={
    getMe:{username:'ASAClub_app',id:999000001},
    getChatMenuButton:{type:'web_app',web_app:{url:config.appUrl}},
    getWebhookInfo:{url:config.appUrl+'api/telegram/webhook',ip_address:'not public'}
  };
  t.mock.method(global,'fetch',async (url, opt)=>{
    assert.equal(opt.redirect,'error');
    const method=url.split('/').pop();
    calls.push(method);
    return {ok:true,json:async()=>({ok:true,result:replies[method]})};
  });
  const handler=require('../telegram.cjs').createTelegramHandler(config);
  const call=()=>new Promise((resolve,reject)=>{
    handler({method:'GET'},{writeHead(){},end(body){resolve(JSON.parse(body))}},'/api/telegram/launch').catch(reject);
  });
  const [a,b]=await Promise.all([call(),call()]);
  assert.deepEqual(a,b);
  assert.deepEqual(a,{status:'ok',identity:true,app:'club',menu:'club',sameAddress:true,webhook:true});
  assert.deepEqual(calls.sort(),Object.keys(replies).sort());
  replies.getChatMenuButton.web_app.url='https://example.org/private?x=secret';
  const other=require('../telegram.cjs').createTelegramHandler(config);
  await other({method:'GET'},{writeHead(){},end(body){
    const data=JSON.parse(body);assert.equal(data.menu,'external');assert.equal(data.sameAddress,false);
    assert.doesNotMatch(body,/example|private|secret/);
  }},'/api/telegram/launch');
});
