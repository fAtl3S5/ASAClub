// Local fixtures and deterministic physics only. All browser API traffic is intercepted.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { buildSync } = require('esbuild');
const Matter = require('matter-js');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const output = path.join(__dirname, '../.visual-check/checkers-airhockey');
fs.mkdirSync(output, { recursive: true });

function loadGame(name) {
  const built = buildSync({ entryPoints: [path.join(__dirname, `../src/games/${name}.ts`)], bundle: true, format: 'cjs', platform: 'node', write: false, external: ['matter-js'] });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}

function physics() {
  const { AirHockeyGame } = loadGame('airhockey');
  const { Body } = Matter;
  const game = new AirHockeyGame();
  const tick = count => { for (let i = 0; i < count; i++) game.step(); };
  tick(120);
  assert.equal(game.snapshot().serving, false);
  assert.ok(game.puck.speed > 0);
  Body.setPosition(game.puck, { x: 30, y: 330 }); Body.setVelocity(game.puck, { x: -9, y: 0 });
  tick(12); assert.ok(game.puck.velocity.x > 0, 'side wall bounce');
  Body.setPosition(game.puck, { x: 210, y: 510 }); Body.setVelocity(game.puck, { x: 0, y: 5 });
  tick(24); assert.ok(game.puck.velocity.y < 0, 'paddle collision');
  game.setTarget(-100, -100); tick(200);
  assert.ok(game.player.position.x >= 37.99 && game.player.position.y >= 359.99, 'player bounds');
  assert.ok(game.bot.position.y <= 300.01, 'bot half');
  game.reset(); tick(120);
  Body.setPosition(game.puck, { x: 210, y: -12 }); Body.setVelocity(game.puck, { x: 0, y: -2 }); tick(1);
  assert.equal(game.snapshot().player, 1);
  tick(120); Body.setPosition(game.puck, { x: 210, y: 672 }); Body.setVelocity(game.puck, { x: 0, y: 2 }); tick(1);
  assert.equal(game.snapshot().bot, 1);
  for (let i = 1; i < 7; i++) {
    tick(120); Body.setPosition(game.puck, { x: 210, y: -12 }); Body.setVelocity(game.puck, { x: 0, y: -2 }); tick(1);
  }
  assert.equal(game.snapshot().winner, 'player');
  const finished = game.snapshot(); tick(600); assert.deepEqual(game.snapshot(), finished);
  game.reset(); assert.deepEqual(game.snapshot(), { player: 0, bot: 0, winner: null, serving: true });
  tick(120); Body.setVelocity(game.puck, { x: 100, y: 20 }); tick(1); assert.ok(game.puck.speed <= 12.01, 'speed cap');
  game.reset(); tick(120);
  Body.setPosition(game.puck, { x: 320, y: 180 }); Body.setVelocity(game.puck, { x: 0, y: 0 });
  tick(140); assert.ok(game.puck.speed > 0.5, 'computer actively strikes puck');
  game.reset(); tick(120);
  Body.setPosition(game.puck, { x: 100, y: 420 }); Body.setVelocity(game.puck, { x: 0, y: 0 });
  tick(270); assert.equal(game.snapshot().serving, true, 'stuck puck re-serves');
  game.destroy(); assert.equal(game.engine.world.bodies.length, 0);
  console.log('PASS physics: wall/paddle collisions, constraints, scoring, win, restart, speed, cleanup');
}

const initial = {
  variant: 'russian', history: [], turn: 'white', result: null, reason: null,
  pieces: [...Array.from({ length: 12 }, (_, i) => ({ square: i + 1, color: 'white', king: false })),
    ...Array.from({ length: 12 }, (_, i) => ({ square: i + 21, color: 'black', king: false }))],
  legal: [[9,13],[10,13],[10,14],[11,14],[11,15],[12,15],[12,16]].map(steps => ({ steps, captures: [] })),
};
const sequence = { ...initial,
  pieces: [{ square: 21, color: 'white', king: false }, { square: 26, color: 'black', king: false }, { square: 23, color: 'black', king: false }],
  legal: [{ steps: [21,30,20], captures: [26,23] }, { steps: [21,30,16], captures: [26,23] }],
};

let browser;
(async () => {
  physics();
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = [], submitted = [], apiPaths = [];
  let fixture = initial, failNext = false;
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/api/**', async route => {
    const pathname = new URL(route.request().url()).pathname;
    if (!pathname.startsWith('/api/')) return route.continue();
    apiPaths.push(pathname);
    if (pathname !== '/api/checkers/training') return route.abort();
    const body = route.request().postDataJSON();
    submitted.push(body.history);
    if (failNext) { failNext = false; return route.fulfill({ status: 503, json: { detail: 'Тестовая ошибка связи' } }); }
    if (!body.history.length) return route.fulfill({ json: fixture });
    if (fixture === sequence) return route.fulfill({ json: { ...sequence, history: body.history, result: 'white', reason: 'rules', legal: [], pieces: [{ square: 20, color: 'white', king: true }] } });
    return route.fulfill({ json: { ...initial, history: [...body.history, [21,17]], pieces: initial.pieces.map(p => p.square === 9 ? { ...p, square: 13 } : p.square === 21 ? { ...p, square: 17 } : p) } });
  });
  const go = game => page.goto(`${base}/scripts/checkers-airhockey-preview.html?game=${game}`);
  await go('checkers');
  await page.getByRole('status').filter({ hasText: 'Ваш ход' }).waitFor();
  assert.equal(await page.locator('.checkers-board button').count(), 32);
  await page.getByRole('button', { name: 'a3, белая шашка', exact: true }).click();
  assert.equal(await page.locator('.checkers-target').count(), 1);
  failNext = true;
  await page.getByRole('button', { name: 'b4, пусто, доступный ход', exact: true }).click();
  await page.getByRole('alert').waitFor();
  await page.getByRole('button', { name: 'Повторить', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Ваш ход' }).waitFor();
  assert.deepEqual(submitted.slice(-2), [[[9,13]], [[9,13]]]);
  await page.screenshot({ path: path.join(output, 'checkers-mobile.png'), fullPage: true });
  fixture = sequence;
  await page.getByRole('button', { name: 'Новая партия', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'обязательное взятие' }).waitFor();
  await page.getByRole('button', { name: 'b6, белая шашка', exact: true }).click();
  const before = submitted.length;
  await page.getByRole('button', { name: 'd8, пусто, доступный ход', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Продолжите взятие' }).waitFor();
  assert.equal(submitted.length, before, 'partial capture must not submit');
  assert.equal(await page.locator('.checkers-target').count(), 2);
  await page.getByRole('button', { name: 'g5, пусто, доступный ход', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Вы победили' }).waitFor();
  assert.deepEqual(submitted.at(-1), [[21,30,20]]);
  assert.equal(await page.locator('.checkers-token svg').count(), 1, 'promotion crown');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: path.join(output, 'checkers-desktop.png'), fullPage: true });
  const beforeHockey = apiPaths.length;
  await go('hockey');
  await page.getByRole('status').filter({ hasText: 'Матч до 7 голов' }).waitFor();
  const pixels = () => page.locator('canvas').evaluate(el => {
    const data = el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    let hash = 0; const colors = new Set();
    for(let i=0;i<data.length;i+=64) { hash = (hash * 31 + data[i] + data[i+1] * 3 + data[i+2] * 7) | 0; colors.add(`${data[i]},${data[i+1]},${data[i+2]}`); }
    return { hash, colors: colors.size };
  });
  const first = await pixels(); assert.ok(first.colors > 20, 'canvas nonblank');
  await page.waitForTimeout(300); assert.notEqual((await pixels()).hash, first.hash, 'physics animates');
  await page.getByRole('button', { name: 'Пауза', exact: true }).click();
  const still = await pixels(); await page.waitForTimeout(200); assert.deepEqual(await pixels(), still, 'paused physics is stable');
  await page.locator('.airhockey-overlay button').click();
  const canvas = page.locator('canvas');
  const paddleX = () => canvas.evaluate(el => {
    const { data } = el.getContext('2d').getImageData(0,0,el.width,el.height);
    let sum = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] === 47 && data[i+1] === 105 && data[i+2] === 229) { sum += (i / 4) % el.width; count++; }
    if (!count) throw new Error('Blue player paddle missing');
    return sum / count / el.width;
  });
  const beforeKeyboard = await paddleX();
  await canvas.focus(); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(250); await page.keyboard.up('ArrowLeft');
  assert.ok((await paddleX()) < beforeKeyboard - 0.1, 'keyboard moves player paddle');
  await page.keyboard.press('Space'); await page.locator('.airhockey-overlay').waitFor();
  await page.keyboard.press('Space');
  await page.screenshot({ path: path.join(output, 'airhockey-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const box = await canvas.boundingBox();
  assert.ok(Math.abs(box.width / box.height - 7 / 11) < 0.002, 'stable aspect');
  await page.touchscreen.tap(box.x + box.width * .25, box.y + box.height * .8);
  await page.waitForTimeout(150);
  assert.ok(Math.abs((await paddleX()) - 0.25) < 0.04, 'touch moves paddle to target');
  await page.screenshot({ path: path.join(output, 'airhockey-mobile.png'), fullPage: true });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.locator('.airhockey-overlay').waitFor();
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal(await page.locator('.airhockey-overlay').count(), 1, 'visibility resume stays paused');
  await page.getByRole('button', { name: 'Новый матч', exact: true }).click();
  assert.equal(await page.locator('.airhockey-score').getAttribute('aria-label'), 'Счёт: вы 0, компьютер 0');
  assert.equal(apiPaths.length, beforeHockey, 'hockey makes no API calls');
  await page.setViewportSize({ width: 320, height: 640 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no mobile horizontal overflow');
  assert.deepEqual(errors, []);
  console.log('PASS UI: legal highlights, complete capture/promotion, retry, pause, touch/keyboard, visibility, reset, mobile/desktop canvas checks');
  console.log(`Screenshots: ${output}`);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
