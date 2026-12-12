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
  const portable = await file.text();
  assert.notEqual(file.headers.get('etag'),response.headers.get('etag'));
  assert.ok(web.length < portable.length / 5);
  assert.doesNotMatch(web, /data:image\/webp;base64,/);
  const paths = new Set(web.match(/\/hockey\/stills\/[0-9a-f]{24}\.webp/g));
  // 33 scene strips plus player portraits, prospects and the office.
  assert.equal(paths.size, 36);
  const embedded = new Map();
  for(const pathname of paths) {
    const frame = await fetch(base + pathname);
    assert.equal(frame.headers.get('content-type'),'image/webp');
    assert.match(frame.headers.get('cache-control'),/immutable/);
    const image = Buffer.from(await frame.arrayBuffer());
    assert.equal(image.toString('ascii',8,12), 'WEBP');
    embedded.set(pathname,'data:image/webp;base64,'+image.toString('base64'));
  }
  assert.equal(web.replace(/\/hockey\/stills\/[0-9a-f]{24}\.webp/g,url=>embedded.get(url)) === portable,true);
  const unknown = await fetch(base + '/hockey/stills/absent.webp');
  assert.equal(unknown.status,404);
  const cached = await fetch(base + '/hockey/', { headers: { 'If-None-Match': response.headers.get('etag') } });
  assert.equal(cached.status, 304);
});
