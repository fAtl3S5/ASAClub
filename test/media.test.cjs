const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server.cjs');
const { resolveMediaPath, parseRange } = require('../media.cjs');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'asa-media-'));
const dir = path.join(root, '42');
fs.mkdirSync(dir);
const payload = Buffer.alloc(2048, 7);
fs.writeFileSync(path.join(dir, 'clip.mp4'), payload);
fs.writeFileSync(path.join(dir, 'Боль в пояснице.pdf'), Buffer.from('%PDF-1.4 demo'));

let server, base;
before(async () => {
  server = createServer({ media: { root } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => {
  server.close(() => {
    fs.rmSync(root, { recursive: true, force: true });
    resolve();
  });
}));

test('resolveMediaPath blocks traversal', () => {
  assert.equal(resolveMediaPath(root, '../etc/passwd'), null);
  assert.equal(resolveMediaPath(root, '42/../../etc/passwd'), null);
  assert.ok(resolveMediaPath(root, '42/clip.mp4').endsWith(path.join('42', 'clip.mp4')));
});

test('serves academy media with range requests', async () => {
  const full = await fetch(base + '/media/42/clip.mp4');
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('content-type'), 'video/mp4');
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  assert.equal(Buffer.byteLength(await full.arrayBuffer()), payload.length);

  const partial = await fetch(base + '/media/42/clip.mp4', { headers: { Range: 'bytes=0-99' } });
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), `bytes 0-99/${payload.length}`);
  assert.equal(Buffer.byteLength(await partial.arrayBuffer()), 100);
});

test('serves unicode filenames and rejects missing files', async () => {
  const pdf = await fetch(base + '/media/42/' + encodeURIComponent('Боль в пояснице.pdf'));
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers.get('content-type'), /pdf/);
  assert.equal((await fetch(base + '/media/42/missing.mp4')).status, 404);
  // Browsers/URL normalize /media/../… away from /media before routing.
  assert.equal((await fetch(base + '/media/../server.cjs')).status, 404);
});

test('parseRange handles open ends', () => {
  assert.deepEqual(parseRange('bytes=0-9', 100), { start: 0, end: 9 });
  assert.deepEqual(parseRange('bytes=50-', 100), { start: 50, end: 99 });
  assert.deepEqual(parseRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.equal(parseRange('bytes=500-600', 100), null);
});
