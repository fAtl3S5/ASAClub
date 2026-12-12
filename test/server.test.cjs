const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server.cjs');
let server, base;
before(async () => {
  server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => server.close(resolve)));
test('serves app and standalone download', async () => {
  const res = await fetch(base);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /ASA CLUB/);
  assert.match(html, /<body class="product">/);
  assert.doesNotMatch(html.split('<script>')[0], /class="device"|class="navigator"|class="studio-head"/);
  const download = await fetch(base + '/download/ASA-Club.html');
  assert.match(download.headers.get('content-disposition'), /attachment/);
  assert.equal(await download.text(), html);
});
test('keeps the presentation separate from the application', async () => {
  const app = await fetch(base);
  const preview = await fetch(base + '/preview');
  assert.equal(preview.status, 200);
  assert.match(await preview.text(), /class="device"/);
  assert.notEqual(preview.headers.get('etag'), app.headers.get('etag'));
  const slash = await fetch(base + '/preview/');
  assert.equal(slash.status, 200);
  await slash.text();
  await app.text();
});
test('healthcheck returns current build', async () => {
  const res = await fetch(base + '/health');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.match(data.build, /^[a-f0-9]{16}$/);
});
test('does not expose source files, secrets or arbitrary routes', async () => {
  for (const route of ['/.env', '/server.cjs', '/src/app.js', '/package.json', '/%2e%2e/server.cjs', '/missing']) {
    assert.equal((await fetch(base + route)).status, 404, route);
  }
  assert.equal((await fetch(base, { method: 'POST' })).status, 405);
});
test('HEAD, gzip and conditional cache responses', async () => {
  const head = await fetch(base, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const res = await fetch(base, { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(res.headers.get('content-encoding'), 'gzip');
  assert.match(await res.text(), /<!doctype html>/i);
  const cached = await fetch(base, { headers: { 'Accept-Encoding': 'gzip', 'If-None-Match': res.headers.get('etag') } });
  assert.equal(cached.status, 304);
  const plain = await fetch(base, { headers: { 'Accept-Encoding': 'gzip;q=0' } });
  assert.equal(plain.headers.get('content-encoding'), null);
  await plain.text();
});

test('free hockey standalone and download have no Telegram or Game dependency', async () => {
  const response = await fetch(base + '/hockey');
  assert.equal(response.status, 200);
  const web = await response.text();
  assert.match(web, /За бортом/);
  assert.doesNotMatch(web, /<script[^>]+src=|\/api\/club\/season|\/api\/hockey\//i);
  const file = await fetch(base + '/download/ASA-Hockey.html');
  assert.match(file.headers.get('content-disposition'), /attachment.*ASA-Hockey.html/);
  assert.equal(await file.text(), web);
  const cached = await fetch(base + '/hockey/', { headers: { 'If-None-Match': response.headers.get('etag') } });
  assert.equal(cached.status, 304);
});
