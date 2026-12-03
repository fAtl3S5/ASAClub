// No network: exercise the shared client, including uncertain mutation responses.
const assert = require('node:assert/strict');
const path = require('node:path');
const { buildSync } = require('esbuild');
const compiled = buildSync({ entryPoints: [path.join(__dirname, '../src/api/client.ts')],
  bundle: true, write: false, platform: 'node', format: 'cjs',
  define: { 'import.meta.env.VITE_API_BASE': '""' } });
const mod = { exports: {} };
global.window = { Telegram: { WebApp: { initData: 'isolated-test-data' } } };
new Function('module', 'exports', compiled.outputFiles[0].text)(mod, mod.exports);
const { request } = mod.exports;
const originalSetTimeout = global.setTimeout;
const originalClearTimeout = global.clearTimeout;
const timers = new Set();
let fast = false, calls = 0;
global.setTimeout = (callback, ms) => {
  assert.equal(ms, 30_000);
  const timer = originalSetTimeout(callback, fast ? 5 : ms);
  timers.add(timer);
  return timer;
};
global.clearTimeout = timer => { timers.delete(timer); originalClearTimeout(timer); };

function waitForAbort(signal) {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
}

(async () => {
  global.fetch = async (url, options) => {
    calls++;
    assert.equal(url, '/api/check');
    assert.equal(options.headers.get('X-Init-Data'), 'isolated-test-data');
    assert.equal(options.headers.get('X-Test'), 'preserved');
    assert.equal(options.headers.get('Content-Type'), 'application/json');
    return new Response('{"ok":true}');
  };
  assert.deepEqual(await request('/api/check', { headers: new Headers({ 'X-Test': 'preserved' }) }), { ok: true });
  assert.equal(timers.size, 0);

  global.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await request('/api/no-content'), undefined);
  global.fetch = async () => new Response('<html>not JSON</html>');
  await assert.rejects(request('/api/mutation', { method: 'POST' }), /прочитать ответ/);
  global.fetch = async () => new Response('{"detail":"Conflict"}', { status: 409 });
  await assert.rejects(request('/api/mutation', { method: 'POST' }), /Conflict/);
  global.fetch = async () => new Response('gateway failure', { status: 502 });
  await assert.rejects(request('/api/check'), /502/);
  assert.equal(timers.size, 0);
  console.log('PASS API: typed headers, JSON, explicit no-content, malformed response and HTTP errors');

  calls = 0;
  global.fetch = async () => { calls++; throw new TypeError('offline'); };
  await assert.rejects(request('/api/mutation', { method: 'POST' }), /Нет связи/);
  assert.equal(calls, 1);
  fast = true;
  global.fetch = (url, options) => { calls++; return waitForAbort(options.signal); };
  await assert.rejects(request('/api/mutation', { method: 'POST' }), /не ответил вовремя/);
  assert.equal(calls, 2); // No automatic retry of an uncertain write.
  assert.equal(timers.size, 0);
  global.fetch = async (url, options) => ({ ok: true, status: 200, json: () => waitForAbort(options.signal) });
  await assert.rejects(request('/api/slow-body'), /не ответил вовремя/);
  assert.equal(timers.size, 0);
  console.log('PASS API: bounded response/body waits, no mutation retries, timer cleanup');

  fast = false;
  global.fetch = (url, options) => waitForAbort(options.signal);
  const before = new AbortController(); before.abort();
  await assert.rejects(request('/api/cancelled', { signal: before.signal }), error => error.name === 'AbortError');
  const during = new AbortController();
  const pending = request('/api/cancelled', { signal: during.signal });
  during.abort();
  await assert.rejects(pending, error => error.name === 'AbortError');
  assert.equal(timers.size, 0);
  console.log('PASS API: caller cancellation before and during a request');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  for (const timer of timers) originalClearTimeout(timer);
  global.setTimeout = originalSetTimeout;
  global.clearTimeout = originalClearTimeout;
});
