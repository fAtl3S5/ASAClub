import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = path.join(process.env.TEMP || root, 'asa-chess-pvp-live');
await mkdir(artifacts, { recursive: true });
const token = `123456:${randomBytes(24).toString('hex')}`;
const child = spawn(process.env.PYTHON || 'python', [path.join(root, 'tests/chess-pvp-server.py')], {
  cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, ASA_CHESS_TEST_RUN: '1', ASA_CHESS_TEST_TOKEN: token,
    BOT_TOKEN: '', DATABASE_URL: 'sqlite+aiosqlite:///:memory:', DB_URL: 'sqlite+aiosqlite:///:memory:', DEV_MODE: 'false' },
});
let stdout = '', stderr = '', spawnError;
child.stdout.on('data', data => { stdout += data; });
child.stderr.on('data', data => { stderr += data; });
child.on('error', error => { spawnError = error; });
const exited = once(child, 'exit').catch(() => []);
let backend, server, browser;

function identity(id) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: `isolated-user-${id}`, user: JSON.stringify({ id, first_name: `Test ${id}` }) });
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const check = [...params].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
  return params.toString();
}

async function eventually(fn, label, timeout = 15000) {
  const until = Date.now() + timeout;
  do { if (await fn()) return; await delay(100); } while (Date.now() < until);
  throw new Error(`Timed out: ${label}`);
}

async function api(uid, pathname, body, expected = 200) {
  const response = await fetch(`${backend}${pathname}`, { method: body === undefined ? 'GET' : 'POST',
    headers: { 'X-Init-Data': identity(uid), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json();
  assert.equal(response.status, expected, `${pathname}: ${JSON.stringify(data)}`);
  return data;
}

try {
  await eventually(async () => {
    if (spawnError) throw spawnError;
    if (child.exitCode !== null) throw new Error(`Fixture exited: ${stderr}`);
    backend = stdout.match(/CHESS_TEST_URL=(http:\/\/127\.0\.0\.1:\d+)/)?.[1];
    return backend && await fetch(`${backend}/__test/ready`).then(r => r.ok).catch(() => false);
  }, 'isolated backend startup', 30000);
  server = await createServer({ root, configFile: false, envFile: false, plugins: [react()],
    cacheDir: path.join(artifacts, `vite-${process.pid}`), optimizeDeps: { entries: ['tests/chess-pvp-live.html'] },
    define: { 'import.meta.env.VITE_API_BASE': '""' },
    server: { host: '127.0.0.1', port: 0, proxy: { '/api': backend } },
  });
  await server.listen();
  const base = server.resolvedUrls.local[0];
  const origin = new URL(base).origin;
  browser = await chromium.launch({ headless: true });
  const contexts = [];
  const pages = [];
  const errors = [];
  for (const uid of [1, 2]) {
    const context = await browser.newContext({ viewport: { width: uid === 1 ? 390 : 320, height: 844 } });
    await context.addInitScript(initData => {
      window.Telegram = { WebApp: { initData, themeParams: {}, colorScheme: 'dark',
        ready() {}, expand() {}, close() {}, openLink() {}, openTelegramLink() {} } };
    }, identity(uid));
    await context.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    contexts.push(context); pages.push(page);
    await page.goto(`${base}tests/chess-pvp-live.html#/chess`);
  }
  const [white, black] = pages;
  assert.equal((await fetch(`${backend}/api/chess`, { headers: { 'X-Init-Data': 'user=1&hash=invalid' } })).status, 401);

  await white.getByRole('button', { name: 'Вызвать атлета', exact: true }).click();
  await white.getByRole('button', { name: /Player Beta/ }).click();
  await white.getByRole('button', { name: '25', exact: true }).click();
  await white.getByRole('button', { name: 'Белые', exact: true }).click();
  await white.getByRole('button', { name: 'Отправить вызов', exact: true }).evaluate(button => { button.click(); button.click(); });
  await black.getByRole('button', { name: 'Принять', exact: true }).click();
  await black.locator('.chess-board-surface').waitFor();
  const id = Number(new URL(black.url()).hash.split('/').at(-1));
  assert.ok(id > 0);
  await white.getByRole('button', { name: /против Player Beta/ }).click();
  await white.locator('.chess-board-surface').waitFor();
  assert.equal((await api(1, '/api/chess')).length, 1);
  assert.equal((await api(1, '/__test/wallet')).coins, 75);
  assert.equal((await api(2, '/__test/wallet')).coins, 75);
  await api(3, `/api/chess/${id}`, undefined, 404);
  console.log('PASS real API: signed auth, outsider denied, two-browser invite/accept, stake debit once');

  async function move(page, uci, ply) {
    const from = page.locator(`[data-square="${uci.slice(0, 2)}"]`);
    await eventually(async () => (await from.getAttribute('aria-label'))?.includes('доступен ход'), 'player turn');
    await from.click();
    await page.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
    await eventually(async () => (await api(1, `/api/chess/${id}`)).moves.length === ply, `move ${uci}`);
  }
  await move(white, 'e2e4', 1);
  await eventually(async () => (await black.locator('[data-square="e7"]').getAttribute('aria-label'))?.includes('доступен ход'), 'black sees move');
  await contexts[1].setOffline(true);
  await black.locator('[data-square="e7"]').click();
  await black.locator('[data-square="e5"]').click();
  await black.getByRole('alert').waitFor();
  assert.equal((await api(1, `/api/chess/${id}`)).moves.length, 1);
  await contexts[1].setOffline(false);
  await black.evaluate(() => window.dispatchEvent(new Event('online')));
  await move(black, 'e7e5', 2);
  await black.reload();
  await black.locator('.chess-board-surface').waitFor();
  assert.match(await black.locator('[data-square="e4"]').getAttribute('aria-label'), /Пешка, белые/);
  await api(1, `/api/chess/${id}/move`, { uci: 'g1f3', expected_ply: 0 }, 409);
  for (const [index, uci] of ['g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5', 'b1c3', 'd7d6'].entries()) {
    await move(index % 2 ? black : white, uci, index + 3);
  }
  black.once('dialog', dialog => dialog.accept());
  await black.getByRole('button', { name: 'Сдаться', exact: true }).click();
  await white.getByText('Победа · сдача', { exact: true }).waitFor();
  await black.getByText('Поражение · сдача', { exact: true }).waitFor();
  const paid = await api(1, '/__test/wallet');
  assert.equal(paid.coins, 140); assert.equal(paid.xp, 15); assert.equal(paid.logs.length, 2);
  await api(2, `/api/chess/${id}/resign`, {}, 400);
  assert.deepEqual(await api(1, '/__test/wallet'), paid);
  console.log('PASS real API: both players move, offline retry, reload, stale request, single win reward');

  const invitation = await api(1, '/api/chess/challenge', { opponent_tg_id: 2, stake: 10, color: 'white' });
  const drawId = invitation.match_id;
  await api(2, `/api/chess/${drawId}/accept`, {});
  for (const [index, uci] of ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'].entries()) {
    await api(index % 2 ? 2 : 1, `/api/chess/${drawId}/move`, { uci, expected_ply: index });
  }
  const claimable = await api(1, `/api/chess/${drawId}`);
  assert.equal(claimable.status, 'active');
  assert.deepEqual(claimable.draw_claims.current, ['threefold']);
  for (const page of pages) await page.goto(`${base}tests/chess-pvp-live.html#/chess/${drawId}`);
  await white.getByRole('button', { name: 'Заявить ничью', exact: true }).click();
  await white.getByText('Ничья', { exact: true }).waitFor();
  await black.getByText('Ничья', { exact: true }).waitFor();
  await api(1, `/api/chess/${drawId}/draw/claim`, { expected_ply: 8 });
  assert.deepEqual(await api(1, '/__test/wallet'), paid);
  assert.equal((await api(2, '/__test/wallet')).coins, 75);
  console.log('PASS real API: repetition survives reload, draw claim, refund once, no draw XP');

  for (const width of [320, 390, 1280]) {
    await white.setViewportSize({ width, height: 844 });
    assert.equal(await white.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await white.screenshot({ path: path.join(artifacts, `chess-live-${width}.png`), fullPage: true });
  }
  assert.deepEqual(errors, []);
  console.log(`PASS responsive 320/390/1280, no page errors. Artifacts: ${artifacts}`);
} catch (error) {
  for (const [index, context] of (browser?.contexts() ?? []).entries()) {
    const page = context.pages()[0];
    if (page) {
      await page.screenshot({ path: path.join(artifacts, `failure-player-${index + 1}.png`), fullPage: true }).catch(() => {});
      console.error(`Player ${index + 1}:`, (await page.locator('body').innerText().catch(() => '')).slice(0, 1500));
    }
  }
  throw error;
} finally {
  await browser?.close();
  await server?.close();
  if (backend && child.exitCode === null) {
    await fetch(`${backend}/__test/shutdown`, { method: 'POST' }).catch(() => {});
    await Promise.race([exited, delay(5000)]);
  }
  if (child.exitCode === null) { child.kill(); await exited; }
  if (stderr.includes('Traceback')) console.error(stderr);
}
