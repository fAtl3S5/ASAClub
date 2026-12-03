import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const require = createRequire(import.meta.url);
const localRequire = createRequire(path.join(root, '.visual-check/durak-seabattle/package.json'));
let library;
try { library = require.resolve('battleships-engine'); } catch { library = localRequire.resolve('battleships-engine'); }
const html = '<!doctype html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>ASA local game test</title></head><body><div id="root"></div><script type="module" src="/src/games/seabattle/preview.tsx"></script></body></html>';
const server = await createServer({ root, configFile: false,
  cacheDir: path.join(root, '.visual-check/durak-seabattle/vite-cache'),
  optimizeDeps: { entries: ['src/games/seabattle/preview.tsx'] },
  esbuild: { jsx: 'automatic' },
  resolve: { alias: { 'battleships-engine': library } },
  server: { host: '127.0.0.1', port: process.argv.includes('--serve') ? 5187 : 5197, strictPort: process.argv.includes('--serve') },
  plugins: [{ name: 'isolated-game-preview', configureServer(vite) {
    vite.middlewares.use((request, response, next) => {
      if (!['/play/durak', '/play/seabattle'].includes(request.url?.split('?')[0])) return next();
      response.setHeader('Content-Type', 'text/html; charset=utf-8'); response.end(html);
    });
  } }],
});
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
if (process.argv.includes('--serve')) {
  console.log(`Local test only: ${base}/play/durak and ${base}/play/seabattle`);
} else {
  let browser;
  try {
    const { chromium } = localRequire('playwright');
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
    const errors = [];
    const page = await browser.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    const out = path.join(root, '.visual-check/durak-seabattle/screenshots');
    await mkdir(out, { recursive: true });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${base}/play/seabattle`);
      await page.getByRole('button', { name: 'Повернуть выбранный корабль', exact: true }).click();
      await page.getByRole('button', { name: 'А1: не обстреляна', exact: true }).click();
      assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 5);
      await page.getByRole('button', { name: 'Случайная расстановка', exact: true }).click();
      assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 17);
      assert.equal(await page.getByRole('navigation').getByRole('link').count(), 5);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(out, `seabattle-setup-${width}.png`), fullPage: true });
      await page.getByRole('button', { name: 'В бой', exact: true }).click();
      assert.equal(await page.locator('.seabattle-cell').count(), 200);
      const enemy = page.getByRole('region', { name: 'Поле соперника', exact: true });
      assert.equal(await enemy.locator('.has-ship').count(), 0, 'enemy ships stay hidden');
      await enemy.getByRole('button', { name: 'А1: не обстреляна', exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll('.seabattle-ocean:last-child .shot-hit, .seabattle-ocean:last-child .shot-miss, .seabattle-ocean:last-child .shot-sunk').length === 1);
      assert.equal(await enemy.locator('.shot-hit, .shot-miss, .shot-sunk').count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(out, `seabattle-battle-${width}.png`), fullPage: true });
      await page.getByRole('button', { name: 'Новая игра', exact: true }).click();
      await page.getByRole('button', { name: 'Начать', exact: true }).click();
      assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 0);

      await page.goto(`${base}/play/durak`);
      await page.waitForFunction(() => document.querySelector('.durak-status') && !document.querySelector('.durak-status').textContent.includes('Компьютер делает'));
      for (let step = 0; step < 3; step++) {
        const cards = page.locator('.durak-hand .durak-card:enabled');
        if (await cards.count()) await cards.first().click();
        else await page.locator('.durak-primary:enabled').click();
        await page.waitForFunction(() => !document.querySelector('.durak-status').textContent.includes('Компьютер делает'));
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await page.getByRole('navigation').getByRole('link').count(), 5);
      await page.screenshot({ path: path.join(out, `durak-${width}.png`), fullPage: true });
      await page.getByRole('button', { name: 'Новая партия', exact: true }).click();
      await page.getByRole('button', { name: 'Начать', exact: true }).click();
      assert.equal(await page.locator('.durak-hand .durak-card').count(), 6);
    }
    assert.deepEqual(errors, []);
    console.log(`Visual smoke passed: 320/390/768/1440; manual placement/rotation/randomize, shot/bot reply/reset, legal card moves/reset; ${out}`);
  } finally { await browser?.close(); await server.close(); }
}
