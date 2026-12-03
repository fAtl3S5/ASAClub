// Local visual smoke. First run backend/scripts/export_manager_visual_fixtures.py.
// BASE_URL, PLAYWRIGHT_MODULE and CHROME_PATH may be set for the local runtime.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5176';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '..', '.visual-check');
const fixture = JSON.parse(fs.readFileSync(path.join(out, 'manager-base-fixture.json'), 'utf8'));
const shot = (page, name) => page.screenshot({ path: path.join(out, name + '.png'), fullPage: false });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const results = [];
  try {
    for (const width of [320, 390, 768]) {
      const { context, page, errors, st } = await openHub(browser, { width, tab: 'play', coins: 100000 });
      const shaderErrors = [];
      page.on('console', m => { if (m.type() === 'error' && /shader|webgl/i.test(m.text())) shaderErrors.push(m.text()); });
      assert.equal(await page.locator('.hut-modes').getByRole('link', { name: 'База', exact: true }).count(), 0);
      await page.getByRole('button', { name: /База и раздевалка/ }).waitFor();
      assert.equal(await page.locator('.hm8-tile').count(), 4);
      assert.equal(await hOverflow(page), 0, `home overflow at ${width}`);
      await shot(page, `manager-home-${width}`);
      await context.route('**/api/hockey/base', async route => {
        const data = structuredClone(fixture);
        data.coins = st.coins;
        data.objects = [
          { id: 71, item_id: 'med_center', cx: 24, cz: 28, rot: 0, level: 3 },
          { id: 72, item_id: 'youth_academy', cx: 25, cz: 34, rot: 0, level: 4 },
          { id: 73, item_id: 'stick_shop', cx: 28, cz: 30, rot: 0, level: 3 },
          { id: 74, item_id: 'school', cx: 25, cz: 39, rot: 0, level: 4 },
        ];
        await route.fulfill({ json: data });
      });
      st.sponsorLevel = 4; st.trainingLevel = 4; st.barLevel = 0;
      await page.getByRole('button', { name: /База и раздевалка/ }).click();
      await page.locator('.hb9-destinations').waitFor();
      assert.equal(await page.locator('.hb9-destinations a').count(), 2);
      assert.equal(await hOverflow(page), 0, `base overflow at ${width}`);
      // Check the menus on every width; exercise the expensive town once.
      if (width === 390) {
        await page.locator('[data-act="open-city"]').click();
        await page.locator('.hb9-city-locker').waitFor();
        await page.waitForFunction(() => document.querySelector('.hut-campus-canvas[data-ready="1"]'), null, { timeout: 90000 });
        await page.waitForFunction(() => document.querySelector('.hut-campus-canvas[data-warm="1"]'), null, { timeout: 90000 });
        await shot(page, 'manager-city-overview');
        await page.evaluate(() => window.__campus.look(-17, -12, 13));
        await page.waitForTimeout(1800);
        await shot(page, 'manager-city-details');
        const stats = await page.evaluate(() => ({ calls: window.__campus.renderer.info.render.calls,
          triangles: window.__campus.renderer.info.render.triangles, ratio: window.__campus.renderer.getPixelRatio() }));
        results.push({ width, city: stats });
        // Construct and upgrade a core building: the refreshed state must reach the live scene.
        const coinsBefore = st.coins;
        await page.getByRole('navigation', { name: 'Объекты клуба' }).getByRole('button', { name: 'Бар', exact: true }).click();
        await page.locator('.hcity-dock').getByRole('button', { name: /^Построить/ }).click();
        await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.levels.includes('bar:1'));
        await page.locator('.hcity-dock').getByRole('button', { name: /^Улучшить/ }).click();
        await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.levels.includes('bar:2'));
        assert.equal(st.barLevel, 2);
        assert.equal(st.coins, coinsBefore - 120 - 240, 'construction and upgrade charge once');
        results.push({ construction: 'pass', upgradeRefresh: 'pass' });
        // Context loss must leave a recoverable screen, not an indefinitely black canvas.
        await page.evaluate(() => window.__campus.renderer.forceContextLoss());
        await page.getByRole('button', { name: 'Повторить загрузку города' }).waitFor();
        await page.getByRole('button', { name: 'Повторить загрузку города' }).click();
        await page.waitForFunction(() => document.querySelector('.hut-campus-canvas[data-ready="1"]'), null, { timeout: 90000 });
      }
      assert.deepEqual(errors, [], `runtime errors at ${width}`);
      assert.deepEqual(shaderErrors, [], `shader errors at ${width}`);
      results.push({ width, home: 'pass', baseNavigation: 'pass' });
      await page.goto(`${base}/play`);
      // The Telegram bootstrap first opens home; enter Play through the app navigation.
      await page.getByRole('link', { name: 'Играть', exact: true }).click();
      await page.getByRole('heading', { name: 'Построй свою хоккейную империю', exact: true }).waitFor();
      assert.equal(await hOverflow(page), 0, `play heading fits at ${width}`);
      assert.deepEqual(errors, [], `play runtime errors at ${width}`);
      await shot(page, `manager-play-${width}`);
      await context.close();
    }
    // A weak phone uses DPR <= 1 and no shadow map. Hidden scenes stop their render loop.
    const { context, page, errors } = await openHub(browser, { width: 390, tab: 'play' });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 });
      Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 });
    });
    await context.route('**/api/hockey/base', r => r.fulfill({ json: fixture }));
    await page.goto(`${base}/cardgame?tab=base`);
    await page.locator('[data-act="open-city"]').click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas[data-ready="1"]'), null, { timeout: 90000 });
    const quality = await page.evaluate(() => ({ ratio: window.__campus.renderer.getPixelRatio(), shadows: window.__campus.renderer.shadowMap.enabled }));
    assert.ok(quality.ratio <= 1); assert.equal(quality.shadows, false);
    // Simulate a document visibility transition; confirms the event listener suspends/resumes the RAF chain.
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    assert.equal(await page.locator('.hut-campus-canvas').getAttribute('data-paused'), '1');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => !document.querySelector('.hut-campus-canvas').dataset.paused);
    assert.deepEqual(errors, []);
    results.push({ weakDevice: quality, pauseResume: 'pass' });
    await context.close();
    console.log(JSON.stringify({ ok: true, results }, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
