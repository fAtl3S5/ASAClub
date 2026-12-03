// Run export_manager_visual_fixtures.py first. Set BASE_URL, PLAYWRIGHT_MODULE
// and CHROME_PATH as needed; all API writes below are intercepted locally.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5176';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));

(async () => {
  const browser = await chromium.launch({ headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const { page, context, errors } = await openHub(browser, { width: 390, tab: 'squad', reduced: true });
    const state = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.visual-check', 'manager-locker-fixture.json'), 'utf8'));
    state.coins = 50000;
    const itemCount = state.placed.length;
    let writes = 0, failGet = false;
    await context.route('**/api/hockey/locker**', async route => {
      if (route.request().method() === 'POST') {
        writes++; failGet = true;
        const payload = route.request().postDataJSON();
        const added = { id: 1000, item_id: payload.item_id, place: 'floor', ...payload, level: 1 };
        state.placed.push(added); state.coins -= 150;
        return route.fulfill({ json: { ok: true, placed: added, coins: state.coins } });
      }
      if (failGet) return route.fulfill({ status: 503, json: { detail: 'Offline test' } });
      return route.fulfill({ json: state });
    });
    await page.goto(`${base}/locker?tier=0&still=1`);
    await page.waitForFunction(() => document.querySelector('.lk-scene')?.dataset.ready === '1');
    await page.getByRole('button', { name: 'Форма Экипировка', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.lkb-scene .lk-scene')?.dataset.rendering === 'paused');
    const before = await page.evaluate(() => window.__locker.renderer.info.render.frame);
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(() => window.__locker.renderer.info.render.frame), before, 'covered room does no GPU work');
    await page.getByRole('button', { name: 'Назад в раздевалку', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.lkb-scene .lk-scene')?.dataset.rendering === 'active');
    const environmentBefore = await page.evaluate(() => window.__locker.scene.environment.uuid);
    await page.evaluate(() => window.__locker.renderer.forceContextLoss());
    await page.waitForFunction(() => document.querySelector('.lk-scene')?.dataset.webgl === 'recovering');
    await page.waitForFunction(() => document.querySelector('.lk-scene')?.dataset.rendering === 'paused');
    await page.evaluate(() => window.__locker.renderer.forceContextRestore());
    await page.waitForFunction(() => document.querySelector('.lk-scene')?.dataset.webgl === 'active');
    await page.waitForFunction(() => document.querySelector('.lk-scene')?.dataset.rendering === 'active');
    assert.notEqual(await page.evaluate(() => window.__locker.scene.environment.uuid), environmentBefore,
      'studio reflections are regenerated after context loss');
    await page.waitForFunction(() => window.__locker.renderer.info.render.frame > 1);
    await page.getByRole('button', { name: /Купить ещё шкафчик/ }).click();
    await page.getByRole('button', { name: /^Поставить за/ }).evaluate(el => { el.click(); el.click(); });
    await page.getByText('Изменение сохранено. Обновите комнату, чтобы продолжить.').waitFor();
    assert.equal(writes, 1, 'double tap charges once');
    assert.equal(await page.getByRole('button', { name: /Купить ещё шкафчик/ }).isDisabled(), true, 'stale balances block next buy');
    failGet = false;
    await page.getByRole('button', { name: 'Обновить', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('[data-act="add-stall"]').disabled);
    assert.equal(await page.locator('.lkb-scene .lk-scene').getAttribute('data-items'), String(itemCount + 1));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ coveredRoomPaused: true, resumed: true, doubleTapWrites: writes,
      failedRefreshRecovered: true, contextRestored: true, itemsAfter: itemCount + 1, errors }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
