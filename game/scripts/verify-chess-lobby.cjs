/* Isolated lobby + real API client. All API responses are fixtures; no backend or bot. */
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { buildSync } = require('esbuild');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, '.visual-check/chess-lobby');
const built = buildSync({
  stdin: { contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
    import './src/sport.css';
    import './src/app.css';
    import './src/production-visual.css';
    import ChessLobby from './src/pages/ChessLobby';
    function Destination() { const location = useLocation(); return <><h1 data-testid="destination">{location.pathname}</h1><Link to="/chess">Вернуться в лобби</Link></>; }
    createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><div className="app app-sport"><main className="main-content"><Routes><Route path="/chess" element={<ChessLobby />} /><Route path="*" element={<Destination />} /></Routes></main></div></BrowserRouter></React.StrictMode>);
  `, loader: 'tsx', resolveDir: ROOT, sourcefile: 'chess-lobby-harness.tsx' },
  bundle: true, write: false, outfile: 'chess-lobby-harness.js', format: 'iife', jsx: 'automatic',
  define: { 'import.meta.env.VITE_API_BASE': '""' }, loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl' }, logLevel: 'silent',
});
const js = built.outputFiles.find(file => file.path.endsWith('.js')).text;
const css = built.outputFiles.find(file => file.path.endsWith('.css')).text;
const html = '<!doctype html><html lang="ru"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/chess-lobby-harness.css"><body><div id="root"></div><script src="/chess-lobby-harness.js"></script></body></html>';
const missed = [];
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) { missed.push(req.url); res.writeHead(500); return res.end('Unmocked API request'); }
  const script = req.url === '/chess-lobby-harness.js';
  const styles = req.url === '/chess-lobby-harness.css';
  res.writeHead(200, { 'Content-Type': script ? 'application/javascript' : styles ? 'text/css' : 'text/html' });
  res.end(script ? js : styles ? css : html);
});
const ATHLETE = { tg_id: 2, profile_name: 'Соперник', username: 'opponent' };
const match = (id, outgoing = false, extra = {}) => ({
  id, status: 'pending', i_am_challenger: outgoing, challenger_id: outgoing ? 1 : 2,
  opponent_id: outgoing ? 2 : 1, challenger_name: outgoing ? 'Ты' : 'Пригласивший', opponent_name: outgoing ? 'Соперник' : 'Ты',
  stake_coins: 0, has_clock: false, is_my_turn: true, expires_at: new Date(Date.now() + 300000).toISOString(), ...extra,
});
const stats = (period, name = 'Атлет') => ({ period, since: '2026-10-01',
  me: { tg_id: 1, name: 'Ты', pve_wins: 0, pvp_wins: 1, total: 1, pve_games: 0, pvp_games: 2 },
  rows: [{ tg_id: 2, name, pve_wins: 1, pvp_wins: 2, total: 3, pve_games: 3, pvp_games: 4 }],
});
const fail = route => route.fulfill({ status: 503, json: { detail: 'Ошибка тестового соединения' } });
let browser, base;
const failures = [];

async function scenario(name, test) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.clock.install({ time: new Date('2026-10-07T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-10-07T12:00:01Z'));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const state = { matches: [match(1)], athletes: [ATHLETE], statsName: 'Атлет', search: [ATHLETE] };
  const counts = new Map();
  const plans = new Map();
  const bodies = [];
  const plan = (key, response) => plans.set(key, [...(plans.get(key) || []), response]);
  const hold = key => {
    let route, seen;
    const ready = new Promise(resolve => { seen = resolve; });
    plan(key, requestRoute => { route = requestRoute; seen(); });
    return { ready, reply: async response => {
      await ready;
      const received = page.waitForResponse(r => r.request() === route.request());
      await route.fulfill(response);
      const result = await received;
      if (result.status() !== 204 && result.status() !== 205) await result.finished();
      await page.clock.runFor(20);
    }, abort: async () => { await ready; await route.abort(); } };
  };
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const key = `${route.request().method()} ${url.pathname}${url.search}`;
    counts.set(key, (counts.get(key) || 0) + 1);
    if (route.request().method() === 'POST') bodies.push({ path: url.pathname, body: route.request().postData() });
    const next = plans.get(key)?.shift();
    if (next) return next(route);
    if (url.pathname === '/api/chess' && route.request().method() === 'GET') return route.fulfill({ json: state.matches });
    if (url.pathname === '/api/chess/stats') return route.fulfill({ json: stats(url.searchParams.get('period'), state.statsName) });
    if (url.pathname === '/api/leaderboard') return route.fulfill({ json: state.athletes });
    if (url.pathname === '/api/profile/athlete-search') return route.fulfill({ json: state.search });
    throw new Error('Missing fixture: ' + key);
  });
  const go = async () => { await page.goto(base + '/chess'); await page.locator('.chess-lobby').waitFor(); await page.locator('.chess-statistics summary').click(); await page.clock.runFor(20); };
  const clickTwice = async button => button.evaluate(element => { element.click(); element.click(); });
  const choose = async () => {
    await page.getByRole('button', { name: 'Вызвать атлета', exact: true }).click();
    await page.clock.runFor(20);
    await page.getByRole('button', { name: /Соперник · @opponent/ }).click();
  };
  let timeout;
  try {
    await Promise.race([
      test({ page, state, plan, hold, counts, bodies, go, choose, clickTwice }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Scenario timed out; requests: ' + JSON.stringify([...counts]))), 20000); }),
    ]);
    assert.deepEqual(errors, [], name + ': browser errors');
    console.log('PASS: ' + name);
  } catch (error) {
    failures.push(name + ': ' + error.stack);
    fs.mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: path.join(OUT, 'failure-' + name.replace(/[^a-z0-9]+/gi, '-') + '.png'), fullPage: true }).catch(() => {});
  } finally { clearTimeout(timeout); await page.close(); }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  await scenario('invitation doubleclick and disabled mutations', async ({ page, state, hold, counts, go, choose, clickTwice, bodies }) => {
    const send = hold('POST /api/chess/challenge');
    await go(); await choose();
    await page.getByRole('button', { name: '25', exact: true }).click();
    await page.getByRole('button', { name: '10 + 5', exact: true }).click();
    await page.getByRole('button', { name: 'Чёрные', exact: true }).click();
    await clickTwice(page.getByRole('button', { name: 'Отправить вызов', exact: true }));
    await send.ready;
    await page.getByRole('button', { name: 'Отправляю…' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Принять', exact: true }).isDisabled(), true);
    assert.equal(await page.getByRole('button', { name: 'Отклонить', exact: true }).isDisabled(), true);
    assert.equal(await page.getByRole('button', { name: 'сменить', exact: true }).isDisabled(), true);
    const reads = counts.get('GET /api/chess');
    await page.clock.runFor(4000);
    assert.equal(counts.get('GET /api/chess'), reads, 'no polling during mutation');
    assert.equal(counts.get('POST /api/chess/challenge'), 1);
    assert.deepEqual(JSON.parse(bodies[0].body), { opponent_tg_id: 2, stake: 25, has_clock: true, base_minutes: 10, increment_seconds: 5, color: 'black' });
    const refresh = hold('GET /api/chess');
    state.matches.push(match(3, true));
    await send.reply({ json: { ok: true, match_id: 3, notified: false, message: 'Вызов создан, уведомление не доставлено' } });
    await refresh.ready;
    assert.equal(await page.getByRole('button', { name: 'Принять', exact: true }).isDisabled(), true);
    await refresh.reply({ json: state.matches });
    await page.getByRole('button', { name: 'Отменить', exact: true }).waitFor();
    await page.getByText('Вызов создан, уведомление не доставлено', { exact: true }).waitFor();
    const cancel = hold('POST /api/chess/3/cancel');
    await clickTwice(page.getByRole('button', { name: 'Отменить', exact: true }));
    await cancel.ready;
    await page.getByRole('button', { name: 'Отменяем…' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Отменяем…' }).isDisabled(), true);
    state.matches = [match(1)];
    await cancel.reply({ json: { ok: true } });
    await page.getByRole('button', { name: 'Отменяем…' }).waitFor({ state: 'detached' });
    const decline = hold('POST /api/chess/1/decline');
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Отклонить' && !b.disabled));
    await clickTwice(page.getByRole('button', { name: 'Отклонить', exact: true }));
    await decline.ready;
    await page.getByRole('button', { name: 'Отклоняем…' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Отклоняем…' }).isDisabled(), true);
    state.matches = [];
    await decline.reply({ json: { ok: true } });
    await page.getByText('Входящие вызовы', { exact: true }).waitFor({ state: 'detached' });
    assert.equal(counts.get('POST /api/chess/3/cancel'), 1);
    assert.equal(counts.get('POST /api/chess/1/decline'), 1);
  });

  await scenario('coalesced polls cannot resurrect declined invitation', async ({ page, state, hold, counts, go }) => {
    await go(); await page.getByRole('button', { name: 'Отклонить', exact: true }).waitFor();
    const stale = hold('GET /api/chess');
    await page.clock.runFor(4000); await stale.ready;
    const reads = counts.get('GET /api/chess');
    await page.clock.runFor(8000);
    assert.equal(counts.get('GET /api/chess'), reads, 'coalesce overlapping polls');
    const decline = hold('POST /api/chess/1/decline');
    await page.getByRole('button', { name: 'Отклонить', exact: true }).click();
    state.matches = [];
    await decline.reply({ json: { ok: true } });
    await page.getByText('Входящие вызовы', { exact: true }).waitFor({ state: 'detached' });
    await stale.reply({ json: [match(1)] });
    assert.equal(await page.getByRole('button', { name: 'Отклонить', exact: true }).count(), 0);
  });

  await scenario('load errors retry empty athletes and stale search', async ({ page, state, plan, hold, go }) => {
    plan('GET /api/chess', fail);
    plan('GET /api/chess/stats?period=week', fail);
    plan('GET /api/leaderboard', fail);
    await go();
    await page.getByRole('button', { name: 'Повторить загрузку партий' }).click();
    await page.getByRole('button', { name: 'Принять', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Повторить загрузку статистики' }).click();
    await page.getByText('Атлет', { exact: true }).last().waitFor();
    await page.getByRole('button', { name: 'Вызвать атлета', exact: true }).click();
    await page.clock.runFor(20);
    state.athletes = [];
    await page.getByRole('button', { name: 'Повторить загрузку атлетов' }).click();
    await page.getByText('Пока нет доступных атлетов', { exact: true }).waitFor();
    assert.equal(await page.getByText('Список атлетов загружается…', { exact: true }).count(), 0);
    plan('GET /api/profile/athlete-search?q=bad', fail);
    const search = page.getByRole('textbox', { name: 'Найти соперника' });
    await search.fill('bad'); await page.clock.runFor(320);
    await page.getByRole('button', { name: 'Повторить поиск' }).click();
    await page.getByRole('button', { name: /Соперник · @opponent/ }).waitFor();
    const old = hold('GET /api/profile/athlete-search?q=old');
    await search.fill('old'); await page.clock.runFor(320); await old.ready;
    state.search = [{ ...ATHLETE, tg_id: 4, profile_name: 'Новый результат', username: null }];
    await search.fill('new'); await page.clock.runFor(320);
    await page.getByRole('button', { name: 'Новый результат', exact: true }).waitFor();
    await old.reply({ json: [{ ...ATHLETE, profile_name: 'Устаревший результат' }] });
    assert.equal(await page.getByRole('button', { name: /Устаревший/ }).count(), 0);
    const cleared = hold('GET /api/profile/athlete-search?q=cleared');
    await search.fill('cleared'); await page.clock.runFor(320); await cleared.ready;
    await search.fill(''); await page.clock.runFor(20);
    await page.getByText('Пока нет доступных атлетов', { exact: true }).waitFor();
    await cleared.reply({ json: [ATHLETE] });
    assert.equal(await page.getByRole('button', { name: /Соперник · @opponent/ }).count(), 0);
  });

  await scenario('stats period ignores stale result and malformed response retries', async ({ page, hold, plan, go }) => {
    const old = hold('GET /api/chess/stats?period=week');
    await go(); await old.ready;
    await page.getByRole('button', { name: 'День', exact: true }).click(); await page.clock.runFor(20);
    await page.getByText('Атлет', { exact: true }).last().waitFor();
    await old.reply({ json: stats('week', 'Старая неделя') });
    assert.equal(await page.getByText('Старая неделя', { exact: true }).count(), 0);
    plan('GET /api/chess/stats?period=month', route => route.fulfill({ status: 204 }));
    await page.getByRole('button', { name: 'Месяц', exact: true }).click(); await page.clock.runFor(20);
    await page.getByRole('button', { name: 'Повторить загрузку статистики' }).click();
    await page.getByText('Атлет', { exact: true }).last().waitFor();
    assert.equal(await page.getByText('Загружаем статистику…', { exact: true }).count(), 0);
  });

  await scenario('lost challenge response reconciles on reconnect without resubmitting', async ({ page, state, hold, plan, counts, go, choose }) => {
    await go(); await choose();
    const send = hold('POST /api/chess/challenge');
    await page.getByRole('button', { name: 'Отправить вызов', exact: true }).click();
    await send.ready;
    state.matches.push(match(5, true));
    plan('GET /api/chess', fail);
    await send.abort();
    await page.getByRole('button', { name: 'Повторить загрузку партий' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Проверяем вызов…', exact: true }).isDisabled(), true);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.getByRole('button', { name: 'Отменить', exact: true }).waitFor();
    await page.getByText('Вызов отправлен', { exact: true }).waitFor();
    assert.equal(counts.get('POST /api/chess/challenge'), 1);
    assert.equal(await page.getByRole('button', { name: 'Вызвать атлета', exact: true }).isDisabled(), false);
    const cancel = hold('POST /api/chess/5/cancel');
    await page.getByRole('button', { name: 'Отменить', exact: true }).click();
    state.matches = [match(1)];
    await cancel.abort();
    await page.getByRole('button', { name: /Отменить|Отменяем/ }).waitFor({ state: 'detached' });
    assert.equal(counts.get('POST /api/chess/5/cancel'), 1);
  });

  await scenario('accept doubleclick and ambiguous response opens confirmed active match', async ({ page, state, hold, counts, go, clickTwice }) => {
    await go(); await page.getByRole('button', { name: 'Принять', exact: true }).waitFor();
    const accept = hold('POST /api/chess/1/accept');
    await clickTwice(page.getByRole('button', { name: 'Принять', exact: true }));
    await accept.ready;
    await page.getByRole('button', { name: 'Принимаем…' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Принимаем…' }).isDisabled(), true);
    assert.equal(await page.getByRole('button', { name: 'Отклонить', exact: true }).isDisabled(), true);
    state.matches = [match(1, false, { status: 'active' })];
    await accept.reply({ status: 204 });
    await page.getByTestId('destination').waitFor();
    assert.equal(new URL(page.url()).pathname, '/chess/1');
    assert.equal(counts.get('POST /api/chess/1/accept'), 1);
  });

  await scenario('unmount ignores late action and list results', async ({ page, hold, counts, go }) => {
    const statsPending = hold('GET /api/chess/stats?period=week');
    const athletesPending = hold('GET /api/leaderboard');
    await go(); await statsPending.ready;
    await page.getByRole('button', { name: 'Вызвать атлета', exact: true }).click(); await page.clock.runFor(20);
    await athletesPending.ready;
    const accept = hold('POST /api/chess/1/accept');
    await page.getByRole('button', { name: 'Принять', exact: true }).click(); await accept.ready;
    await page.getByRole('link', { name: 'К играм', exact: true }).click();
    await page.getByTestId('destination').waitFor();
    const reads = counts.get('GET /api/chess');
    await accept.reply({ json: { ok: true, match_id: 1 } });
    await statsPending.reply({ json: stats('week') });
    await athletesPending.reply({ json: [ATHLETE] });
    await page.clock.runFor(20000);
    assert.equal(new URL(page.url()).pathname, '/play');
    assert.equal(counts.get('GET /api/chess'), reads, 'unmounted polling stopped');
    await page.getByRole('link', { name: 'Вернуться в лобби' }).click(); await page.clock.runFor(20);
    await page.getByRole('button', { name: 'Принять', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Принять', exact: true }).isDisabled(), false);
  });

  await scenario('hung list has finite timeout retry and ignores late response', async ({ page, hold, go }) => {
    const hung = hold('GET /api/leaderboard');
    await go();
    await page.getByRole('button', { name: 'Вызвать атлета', exact: true }).click(); await page.clock.runFor(20);
    await hung.ready;
    await page.clock.runFor(15010);
    await page.getByRole('button', { name: 'Повторить загрузку атлетов' }).click();
    await page.getByRole('button', { name: /Соперник · @opponent/ }).waitFor();
    await hung.reply({ json: [{ ...ATHLETE, profile_name: 'Поздний результат' }] });
    assert.equal(await page.getByRole('button', { name: /Поздний результат/ }).count(), 0);
  });

  await scenario('responsive layout and long names at 320 390 and desktop', async ({ page, state, go }) => {
    const long = 'КонстантинОченьдлиннаяФамилияБезПробелов';
    state.matches = [match(1, false, { challenger_name: long }), match(2, true, { opponent_name: long }), match(3, false, { status: 'active', challenger_name: long })];
    state.athletes = [{ ...ATHLETE, profile_name: long, username: long }];
    state.statsName = long;
    await go(); await page.getByRole('button', { name: 'Принять', exact: true }).waitFor();
    fs.mkdirSync(OUT, { recursive: true });
    for (const width of [320, 390, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'no horizontal overflow at ' + width);
      const buttons = await page.getByRole('button', { name: /^(Принять|Отклонить)$/ }).all();
      const [left, right] = await Promise.all(buttons.map(button => button.boundingBox()));
      assert.ok(left.x + left.width <= right.x + 1, 'invitation actions do not overlap');
      await page.screenshot({ path: path.join(OUT, `lobby-${width}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 320, height: 900 });
    await page.getByRole('button', { name: 'Вызвать атлета', exact: true }).click(); await page.clock.runFor(20);
    await page.getByRole('button', { name: `${long} · @${long}`, exact: true }).click();
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'form fits 320');
    await page.getByRole('button', { name: 'Отправить вызов', exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(OUT, 'lobby-form-320.png'), fullPage: true });
  });
  assert.deepEqual(missed, [], 'no API traffic escaped browser fixtures');
  if (failures.length) throw new Error(failures.join('\n\n'));
  console.log('PASS: focused ChessLobby harness; screenshots: ' + OUT);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
});
