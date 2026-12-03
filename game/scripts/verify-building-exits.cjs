// Local browser regression: all building interiors, Telegram safe areas and exits.
// Export manager fixtures first with backend/scripts/export_manager_visual_fixtures.py.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5176';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '..', '.visual-check');
const fixture = JSON.parse(fs.readFileSync(path.join(out, 'manager-base-fixture.json'), 'utf8'));
const widths = process.env.CHECK_WIDTHS ? process.env.CHECK_WIDTHS.split(',').map(Number) : [320, 390, 768];

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const results = [];
  try {
    for (const width of widths) {
      const { page, context, errors, st } = await openHub(browser, { width, tab: 'play', coins: 100000, reduced: true });
      st.sponsorLevel = st.trainingLevel = st.barLevel = 3;
      const data = structuredClone(fixture);
      data.objects = ['med_center', 'cafe', 'hotel', 'gym_hall', 'rink2', 'pool'].map((item_id, i) =>
        ({ id: 80 + i, item_id, cx: 10 + i * 6, cz: 10, rot: 0, level: 3 }));
      await context.route('**/api/hockey/base', r => r.fulfill({ json: data }));
      await page.getByRole('button', { name: /База и раздевалка/ }).click();
      // Native Telegram chrome cannot be clicked through. Model it as a hit-testable overlay.
      await page.evaluate(() => {
        const root = document.documentElement;
        root.style.setProperty('--tg-safe-top', '92px');
        root.style.setProperty('--tg-safe-bottom', '34px');
        const header = document.createElement('div');
        header.id = 'native-header'; header.textContent = 'Telegram';
        header.style.cssText = 'position:fixed;inset:0 0 auto;height:92px;z-index:2147483647;background:#15213a;color:white';
        const button = document.createElement('button');
        button.textContent = 'Telegram Back'; button.hidden = true; header.append(button);
        const handlers = new Set();
        const back = {
          isVisible: false,
          show() { this.isVisible = true; button.hidden = false; },
          hide() { this.isVisible = false; button.hidden = true; },
          onClick(fn) { handlers.add(fn); }, offClick(fn) { handlers.delete(fn); },
        };
        button.onclick = () => { for (const fn of handlers) fn(); };
        // The real SDK exposes BackButton through a read-only property.
        window.Telegram = { ...window.Telegram, WebApp: { ...window.Telegram?.WebApp, BackButton: back } };
        window.__backHandlers = handlers;
        document.body.append(header);
      });
      await page.locator('[data-act="open-city"]').click();
      await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.warm === '1', null, { timeout: 90000 });
      const nav = page.getByRole('navigation', { name: 'Объекты клуба' });
      const names = (await nav.locator('button').allTextContents()).filter((_, i) => i < 4 || i >= 7);
      let checked = 0;
      for (const name of names) {
        await nav.getByRole('button', { name, exact: true }).click();
        await page.locator('[data-act="enter"]').click();
        await page.waitForFunction(() => !!document.querySelector('.hut-campus-canvas')?.dataset.inside);
        const exit = page.locator('[data-act="leave"]');
        const rect = await exit.boundingBox();
        assert.ok(rect && rect.y >= 92 && rect.x >= 0 && rect.x + rect.width <= width,
          `${name}: exit must clear Telegram header and fit screen (${JSON.stringify(rect)})`);
        const tabs = await page.locator('.hroom-tabs button').evaluateAll(els => els.map(el => el.dataset.room));
        // Every sub-room must allow a real touch exit, not only the first room.
        for (let i = 0; i < tabs.length; i++) {
          if (i) {
            await nav.getByRole('button', { name, exact: true }).click();
            await page.locator('[data-act="enter"]').click();
          }
          await page.locator(`.hroom-tabs [data-room="${tabs[i]}"]`).tap();
          await exit.tap();
          await page.waitForFunction(() => !document.querySelector('.hut-campus-canvas')?.dataset.inside);
          assert.equal(await page.locator('.hut-base.in-room').count(), 0);
          checked++;
        }
      }
      // Collapse from inside a building must return to the town, not leave an interior behind.
      await nav.getByRole('button', { name: 'Офис', exact: true }).click();
      await page.locator('[data-act="enter"]').click();
      await page.locator('[data-act="close"]').tap();
      await page.waitForFunction(() => !document.querySelector('.hut-campus-canvas')?.dataset.inside);
      assert.equal(await page.locator('.hut-base.full').count(), 0);
      await page.locator('[data-act="open-city"]').click();
      await nav.getByRole('button', { name: 'Арена', exact: true }).click();
      await page.locator('[data-act="enter"]').click();
      await page.locator('[data-act="finish"]').click();
      await page.getByRole('button', { name: 'Telegram Back', exact: true }).click();
      assert.equal(await page.locator('.afs').count(), 0, 'native Back closes nested panel first');
      assert.equal(await page.locator('.hut-base.in-room').count(), 1);
      await page.getByRole('button', { name: 'Telegram Back', exact: true }).click();
      await page.waitForFunction(() => !document.querySelector('.hut-campus-canvas')?.dataset.inside);
      assert.equal(await page.locator('.hut-base.full').count(), 1);
      await nav.getByRole('button', { name: 'Арена', exact: true }).click();
      await page.locator('[data-act="enter"]').click();
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('.hut-campus-canvas')?.dataset.inside);
      assert.equal(await page.locator('.hut-base.full').count(), 1, 'Escape leaves room before collapsing town');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.hut-base.full').count(), 0);
      assert.equal(await page.evaluate(() => window.__backHandlers.size), 0, 'native Back listener is cleaned up');
      assert.equal(await page.getByRole('button', { name: 'Telegram Back', exact: true }).count(), 0);
      assert.deepEqual(errors, [], `runtime errors at ${width}px`);
      results.push({ width, subRoomExits: checked, safeArea: true, collapse: true, escape: true });
      console.log(JSON.stringify(results.at(-1)));
      await context.close();
    }
    console.log(JSON.stringify({ ok: true, results }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
