import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const require = createRequire(path.join(root, '.visual-check/durak-seabattle/package.json'));
const { chromium } = require('playwright');
const base = 'http://127.0.0.1:5173';
const out = path.join(root, '.visual-check/durak-seabattle/integrated');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
const report = { viewports: [], apiRequests: [], blockedExternal: [], errors: [], failedLocal: [] };

try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  // Never forward API calls, including calls to a same-origin backend proxy.
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.startsWith('/api/') || ['fetch', 'xhr'].includes(request.resourceType()) || !['GET', 'HEAD'].includes(request.method())) {
      report.apiRequests.push({ method: request.method(), url: request.url() });
      return route.fulfill({ status: 200, json: {} });
    }
    if (url.origin !== base) {
      report.blockedExternal.push(request.url());
      return route.fulfill({ status: 200, contentType: request.resourceType() === 'script' ? 'text/javascript' : 'text/plain', body: '' });
    }
    return route.continue();
  });
  await context.routeWebSocket('**/*', socket => {
    const url = new URL(socket.url());
    if (url.hostname === '127.0.0.1' && url.port === '5173') socket.connectToServer();
    else socket.close();
  });
  const page = await context.newPage();
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  page.on('response', response => {
    if (response.url().startsWith(base) && response.status() >= 400) report.failedLocal.push({ url: response.url(), status: response.status() });
  });

  async function layout(label) {
    const result = await page.evaluate(() => {
      const scroller = document.querySelector('.main-content');
      const wide = [...document.querySelectorAll('.sport-page *, .sport-nav *')].filter(element => {
        const box = element.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1);
      }).map(element => element.className.baseVal ?? element.className).slice(0, 8);
      return { wide, overflow: scroller.scrollWidth > scroller.clientWidth + 1 };
    });
    assert.deepEqual(result, { wide: [], overflow: false }, label);
    const nav = page.getByRole('navigation', { name: 'Основная навигация' });
    assert.equal(await nav.getByRole('link').count(), 5);
    assert.equal(await nav.locator('[aria-current="page"]').count(), 1);
    assert.equal(await nav.locator('[aria-current="page"]').innerText(), 'Играть');
    const box = await nav.boundingBox();
    assert.equal(Math.round(box.y + box.height), 900);
  }
  async function shot(name, full = false) {
    if (!full) {
      await page.locator('.main-content').evaluate(element => { element.scrollTop = 0; });
      return page.screenshot({ path: path.join(out, `${name}.png`) });
    }
    const style = await page.addStyleTag({ content: 'html,body,#root{height:auto!important;position:static!important;overflow:visible!important}.app{height:auto!important}.main-content{overflow:visible!important}.bottom-nav{position:static!important}' });
    try { await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true }); }
    finally { await style.evaluate(element => element.remove()); }
  }
  async function readyDurak() {
    await page.waitForFunction(() => {
      const status = document.querySelector('.durak-status');
      return status && !status.textContent.includes('Компьютер делает');
    });
  }
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/play`);
    await page.getByRole('heading', { name: 'Играть', exact: true }).waitFor();
    await page.locator('.play-feature img').evaluate(image => image.decode());
    await layout(`${width} hub`);
    await shot(`hub-${width}`);
    await shot(`hub-${width}-full`, true);

    await page.locator('.play-game[href="/play/durak"]').click();
    await readyDurak();
    assert.equal(new URL(page.url()).pathname, '/play/durak');
    assert.ok(await page.locator('.app').evaluate(element => element.classList.contains('app-sport')));
    for (let step = 0; step < 10; step++) {
      const cards = page.locator('.durak-hand .durak-card:enabled');
      if (await cards.count()) await cards.first().click();
      else await page.locator('.durak-primary:enabled').click();
      await readyDurak();
    }
    await layout(`${width} durak`);
    await shot(`durak-${width}`);
    await shot(`durak-${width}-full`, true);
    await page.locator('.durak-help summary').click();
    assert.equal(await page.locator('.durak-help').getAttribute('open'), '');
    await page.locator('.durak-help summary').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    assert.notEqual(await page.locator('.durak-help summary').evaluate(element => getComputedStyle(element).outlineStyle), 'none');
    await shot(`durak-help-${width}-full`, true);
    assert.equal(await page.locator('.durak-help a[href="/licenses/durak-APACHE-2.0.txt"]').count(), 1);
    await page.getByRole('button', { name: 'Новая партия', exact: true }).click();
    await page.getByRole('button', { name: 'Продолжить текущую', exact: true }).click();
    assert.equal(await page.locator('.durak-reset').count(), 0);
    await page.getByRole('button', { name: 'Новая партия', exact: true }).click();
    await page.getByRole('button', { name: 'Начать', exact: true }).click();
    assert.equal(await page.locator('.durak-hand .durak-card').count(), 6);
    await page.getByRole('link', { name: 'К играм', exact: true }).click();
    assert.equal(new URL(page.url()).pathname, '/play');

    await page.locator('.play-game[href="/play/seabattle"]').click();
    await page.getByRole('heading', { name: 'Морской бой', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Повернуть выбранный корабль', exact: true }).click();
    await page.getByRole('button', { name: 'К10: не обстреляна', exact: true }).click();
    assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 0);
    await page.getByRole('button', { name: 'А1: не обстреляна', exact: true }).click();
    assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 5);
    await page.getByRole('button', { name: 'Очистить поле', exact: true }).click();
    assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 0);
    await page.getByRole('button', { name: 'Случайная расстановка', exact: true }).click();
    assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 17);
    await layout(`${width} setup`);
    await shot(`seabattle-setup-${width}`);
    await shot(`seabattle-setup-${width}-full`, true);
    await page.getByRole('button', { name: 'В бой', exact: true }).click();
    const enemy = page.getByRole('region', { name: 'Поле соперника', exact: true });
    const own = page.getByRole('region', { name: 'Ваш флот', exact: true });
    assert.equal(await enemy.locator('.has-ship').count(), 0);
    for (let turn = 1; turn <= 5; turn++) {
      const cell = enemy.locator('button:enabled').first();
      await cell.click();
      assert.equal(await enemy.locator('button:enabled').count(), 0, 'shot locks while bot thinks');
      await page.waitForFunction(count => document.querySelectorAll('.seabattle-ocean:last-child .shot-hit, .seabattle-ocean:last-child .shot-miss, .seabattle-ocean:last-child .shot-sunk').length === count, turn);
    }
    assert.equal(await own.locator('.shot-hit, .shot-miss, .shot-sunk').count(), 5);
    assert.equal(await enemy.locator('button:enabled').count(), 95);
    await layout(`${width} battle`);
    await shot(`seabattle-battle-${width}`);
    await shot(`seabattle-battle-${width}-full`, true);
    await page.locator('.seabattle-help summary').click();
    await shot(`seabattle-help-${width}-full`, true);
    assert.equal(await page.locator('.seabattle-help a[href="/licenses/seabattle-battleships-engine-MIT.txt"]').count(), 1);
    await page.getByRole('button', { name: 'Новая игра', exact: true }).click();
    await page.getByRole('button', { name: 'Начать', exact: true }).click();
    assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 0);
    await page.getByRole('navigation').getByRole('link', { name: 'Играть', exact: true }).click();
    assert.equal(new URL(page.url()).pathname, '/play');
    await page.locator('.play-game[href="/play/seabattle"]').click();
    assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 0, 'fresh game after leaving route');
    report.viewports.push({ width, passed: true });
    console.log(`PASS ${width}: hub, both games, layout, nav, actions, reset and return`);
  }
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.failedLocal, []);
  assert.deepEqual(report.apiRequests, [], 'these local games and the hub should not require APIs');
  console.log(`PASS integrated application on 5173; screenshots: ${out}`);
} finally {
  await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close();
}
