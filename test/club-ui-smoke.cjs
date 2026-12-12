// Optional real-browser regression checks. Build Club and Game before running.
// Install Playwright separately; see docs/launch-audit-2026-12-12.md.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createHmac } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { createServer } = require('../server.cjs');
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)));
const close = server => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });

(async () => {
  const server = createServer(), base = await listen(server);
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}),
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-zygote', '--single-process'] });
  const errors = [], resources = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.route('https://telegram.org/**', route => route.fulfill({ body: '' }));
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['4', '8', 'library', 'profile', '11', '4a', 'diagnose', '16']) {
        await page.goto(base + '/#' + route);
        await page.locator('#app > *').first().waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} overflows at ${width}`);
      }
    }
    console.log('PASS: 32 screen/viewport combinations without horizontal overflow');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/#4');
    assert.deepEqual(await page.locator('#bottom-nav button').allTextContents(), ['Сегодня', 'Маршрут', 'Материалы', 'ASA Game']);
    await page.locator('#bottom-nav [data-value="8"]').click();
    await page.getByRole('heading', { name: 'Твой маршрут', exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, '#8');
    const firstWeek = page.locator('[data-action="product-week"][data-value="1"]');
    if (await firstWeek.getAttribute('aria-expanded') !== 'true') await firstWeek.click();
    await page.locator('[data-action="product-task"][data-value="1,1"]').click();
    await page.getByRole('heading', { name: 'Сегодня', exact: true }).waitFor();
    await page.locator('#app-head [data-value="profile"]').click();
    assert.equal(await page.locator('#app-head [data-value="11"]').count(), 0);
    await page.locator('#app [data-value="11"]').click();
    await page.getByRole('heading', { name: 'Мой прогресс', exact: true }).waitFor();
    console.log('PASS: navigation, route selection and profile progress');
    await page.goto(base + '/#4');
    await page.locator('[data-action="cv3-mat"]').first().click();
    await page.getByRole('dialog').waitFor();
    assert.match(await page.getByRole('dialog').innerText(), /Полный материал пока не опубликован/);
    assert.equal(await page.locator('#modal-root a[href*="t.me/c/"]').count(), 0);
    await page.locator('#modal-root [data-action="academy-save-card"]').click();
    await page.getByRole('button', { name: 'Убрать из сохранённых', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(await page.locator('.product-layout').evaluate(el => el.inert), false);
    await page.goto(base + '/#profile');
    await page.getByRole('button', { name: 'Тёмная', exact: true }).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    console.log('PASS: material status, saved toggle, modal close and persistent theme');

    // Signed synthetic Telegram identity against a local stub, never a real Game account.
    const token = '123:ui-test-only', gameToken = '456:ui-test-only';
    const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id: 999000001, first_name: 'UI Test' }) });
    const check = [...p].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => k + '=' + v).join('\n');
    p.set('hash', createHmac('sha256', createHmac('sha256', 'WebAppData').update(token).digest()).update(check).digest('hex'));
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'asa-club-smoke-'));
    resources.push(() => fs.rmSync(dist, { recursive: true, force: true }));
    const mock = `<script>window.Telegram={WebApp:{initData:${JSON.stringify(p.toString())},colorScheme:'dark',themeParams:{},get viewportStableHeight(){return innerHeight},safeAreaInset:{top:24,bottom:20},contentSafeAreaInset:{top:20},ready(){},expand(){},onEvent(){},offEvent(){},setHeaderColor(){},setBackgroundColor(){},isVersionAtLeast(){return false},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}};</script>`;
    fs.writeFileSync(path.join(dist, 'index.html'), fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8').replace('<script src="https://telegram.org/js/telegram-web-app.js?65"></script>', mock));
    fs.copyFileSync(path.join(__dirname, '../dist/preview.html'), path.join(dist, 'preview.html'));
    let registration = false;
    const upstream = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/api/me') { res.writeHead(registration ? 404 : 200); res.end(JSON.stringify({ tg_id: 999000001, profile_name: 'UI Test', username: 'ui_test', current_rank: 'Новичок', social_xp: 0, workout_xp: 0, coins: 0, streak_days: 0, achievements: [] })); }
      else { res.writeHead(503); res.end('{"detail":"Local fixture: backend not simulated"}'); }
    });
    const upstreamUrl = await listen(upstream); resources.push(() => close(upstream));
    const gameServer = createServer({ dist, telegram: { token }, game: { upstream: upstreamUrl, clubToken: token, gameToken, botUrl: 'https://t.me/ASAGAMETEST4_bot' } });
    const gameBase = await listen(gameServer); resources.push(() => close(gameServer));
    await page.goto(gameBase + '/#16');
    const frameElement = page.locator('#asa-game-frame');
    await frameElement.waitFor();
    const gameFrame = await (await frameElement.elementHandle()).contentFrame();
    await gameFrame.waitForLoadState('domcontentloaded');
    await gameFrame.evaluate(() => { window.__smokeMarker = 'session-retained'; });
    await page.evaluate(() => { dispatchEvent(new Event('offline')); dispatchEvent(new Event('online')); });
    assert.equal(await gameFrame.evaluate(() => window.__smokeMarker), 'session-retained');
    const bounds = await frameElement.boundingBox(), nav = await page.locator('#bottom-nav').boundingBox();
    assert.ok(bounds.y + bounds.height <= nav.y + 1, 'Game frame must not run under navigation');
    await page.locator('#bottom-nav [data-value="4"]').click();
    await page.getByRole('heading', { name: /сегодня/i }).waitFor();
    await page.locator('[data-action="cv3-mat"]').first().click();
    await page.locator('#modal-root [data-action="academy-save-card"]').click();
    await page.getByRole('button', { name: 'Убрать из сохранённых', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await frameElement.count(), 0);
    registration = true;
    await page.goto(gameBase + '/#16');
    await page.reload();
    await page.getByRole('heading', { name: 'Твой профиль ASA Game', exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: /Создать игровой профиль/ }).getAttribute('href'), 'https://t.me/ASAGAMETEST4_bot');
    assert.deepEqual(errors, []);
    console.log('PASS: signed local Game login, retained iframe, safe area, exit and registration flow');
  } finally {
    await browser.close();
    for (const release of resources.reverse()) await release();
    await close(server);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
