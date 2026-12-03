// Local navigation regression. Export manager visual fixtures first.
// Every API request is handled by openHub or the fixture routes below.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5176';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Local QA only');
const out = path.join(__dirname, '..', '.visual-check');
const fixture = name => JSON.parse(fs.readFileSync(path.join(out, `manager-${name}-fixture.json`), 'utf8'));
const baseFixture = fixture('base'), lockerFixture = fixture('locker'), houseFixture = fixture('house');
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });
const widths = process.env.CHECK_WIDTHS ? process.env.CHECK_WIDTHS.split(',').map(Number) : [320, 390];
const skipKit = process.env.SKIP_KIT === '1';
const onlyTutorial = process.env.ONLY_TUTORIAL === '1';
const onlyEntry = process.env.ONLY_ENTRY === '1';

async function entry(page, width) {
  await page.locator('[data-act="open-city"]').waitFor();
  const section = page.getByRole('region', { name: 'База и раздевалка', exact: true });
  assert.equal(await section.locator('.hb9-destinations a').count(), 2);
  assert.equal(await section.getByRole('tablist').count(), 0, 'Town tabs must be absent outside the map');
  assert.equal(await section.locator('.hut-build, .hut-picker, [data-act="build"], [data-act="land"]').count(), 0);
  assert.equal(await section.getByText('Обычные дома', { exact: true }).count(), 0);
  assert.equal(await section.locator('.hut-campus-label').count(), 0, 'Preview has no crowded building labels');
  assert.equal(await section.locator('[data-act="open-city"]').textContent().then(t => t.includes('Раскрой город')), true);
  const order = await section.evaluate(el => {
    const map = el.querySelector('.hut-campus').getBoundingClientRect();
    const cards = [...el.querySelectorAll('.hb9-destination')].map(a => a.getBoundingClientRect());
    return { mapBottom: map.bottom, cardTops: cards.map(r => r.top), cards: cards.map(r => ({ x: r.x, right: r.right, height: r.height })),
      descriptionTops: [...el.querySelectorAll('.hb9-destination-copy > span')].map(el => el.getBoundingClientRect().top) };
  });
  assert.ok(order.cardTops.every(y => y >= order.mapBottom - 1), 'Both entrance cards follow the city preview');
  assert.ok(order.cards.every(r => r.x >= 0 && r.right <= width && r.height >= 44));
  assert.ok(Math.abs(order.descriptionTops[0] - order.descriptionTops[1]) < 1, 'Entrance descriptions start at the same height');
  assert.equal(await hOverflow(page), 0);
  return order;
}

async function addTelegram(page) {
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--tg-safe-top', '92px');
    document.documentElement.style.setProperty('--tg-safe-bottom', '34px');
    const header = document.createElement('div'); header.id = 'native-header';
    header.style.cssText = 'position:fixed;inset:0 0 auto;height:92px;z-index:2147483647;background:#15213a;color:white';
    header.textContent = 'Telegram';
    const button = document.createElement('button'); button.textContent = 'Telegram Back'; button.hidden = true; header.append(button);
    const handlers = new Set();
    const back = { isVisible: false,
      show() { this.isVisible = true; button.hidden = false; }, hide() { this.isVisible = false; button.hidden = true; },
      onClick(fn) { handlers.add(fn); }, offClick(fn) { handlers.delete(fn); } };
    button.onclick = () => { for (const fn of handlers) fn(); };
    window.Telegram = { ...window.Telegram, WebApp: { ...window.Telegram?.WebApp, BackButton: back } };
    window.__backHandlers = handlers; document.body.append(header);
  });
}

async function menu(page, tab = 'Город') {
  await page.locator('[data-act="city-menu"]').click();
  const dialog = page.getByRole('dialog', { name: 'Управление городом', exact: true });
  await dialog.waitFor();
  await dialog.getByRole('tab', { name: tab, exact: true }).click();
  return dialog;
}

async function tutorialCheck(browser, width) {
  const { page, context, errors, st } = await openHub(browser, { width, tab: 'play', coins: 100000, reduced: true });
  const writes = [], steps = [], data = structuredClone(baseFixture);
  data.objects = [];
  st.sponsorLevel = st.trainingLevel = st.barLevel = 0;
  const tutorial = { status: 'active', current: 'base', total_reward: 600, earned: 400, line_missing: [],
    steps: ['club', 'cards', 'line', 'match', 'base', 'locker'].map((id, index) => ({ id, title: id, reward: 100, done: index < 4, claimed: index < 4 })) };
  await context.route('**/api/hockey/tutorial**', route => {
    if (route.request().method() !== 'GET') { writes.push(route.request().url()); return route.fulfill({ status: 409, json: { detail: 'Tutorial navigation never writes' } }); }
    return route.fulfill({ json: tutorial });
  });
  await context.route('**/api/hockey/base', route => route.fulfill({ json: data }));
  const spotlight = async (selector, click = true) => {
    await page.waitForFunction(selector => {
      const target = document.querySelector(selector), ring = document.querySelector('.hm6-spot[data-step="base"] .hm6-ring');
      if (!target || !ring) return false;
      const t = target.getBoundingClientRect(), r = ring.getBoundingClientRect();
      return t.width > 0 && r.left <= t.left && r.top <= t.top && r.right >= t.right - 1 && r.bottom >= t.bottom - 1
        && r.width < t.width + 16 && r.height < t.height + 16;
    }, selector, { timeout: 15000 });
    const detail = await page.locator(selector).evaluate(el => {
      const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { label: el.textContent, top: r.top, bottom: r.bottom, viewportHeight: innerHeight, hit: !!hit && el.contains(hit) };
    });
    assert.ok(detail.hit && detail.top >= 92 && detail.bottom <= detail.viewportHeight, `${selector}: spotlight target remains usable ${JSON.stringify(detail)}`);
    assert.equal(await page.locator('.hm6-coach').count(), 0, 'Tutorial must not lose its target');
    steps.push({ selector, ...detail, tip: await page.locator('.hm6-tip-text').textContent() });
    if (click) await page.locator(selector).click();
  };
  try {
    await page.getByRole('button', { name: /База и раздевалка/ }).click();
    await addTelegram(page);
    await spotlight('[data-act="open-city"]');
    await spotlight('[data-act="city-menu"]');
    await spotlight('#hb5-tab-buildings');
    await spotlight('.hb9-city-management .hb5-row:first-child .hb5-cta');
    await spotlight('.hcity-sheet:not(.hb9-city-management) .hk-btn.primary.wide:not([disabled])', false);
    await shot(page, `base-tutorial-confirm-${width}`);
    assert.deepEqual(writes, []); assert.deepEqual(errors, []);
    console.log(`Tutorial ${width}px: all ${steps.length} spotlight targets passed`);
    return { width, steps, writes: 0 };
  } catch (error) {
    await page.screenshot({ path: path.join(out, `base-tutorial-failure-${width}.png`), timeout: 5000 }).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const results = []; let lastPage;
  try {
    for (const width of onlyTutorial ? [] : widths) {
      console.log(`Checking base entry at ${width}px`);
      const { page, context, errors, st } = await openHub(browser, { width, tab: 'play', coins: 100000, reduced: true });
      lastPage = page; page.setDefaultTimeout(15000);
      const data = structuredClone(baseFixture), writes = [];
      data.objects = [{ id: 80, item_id: 'med_center', cx: 10, cz: 10, rot: 0, level: 3 }];
      await context.route('**/api/hockey/base**', route => {
        if (route.request().method() !== 'GET') { writes.push(route.request().url()); return route.fulfill({ status: 409, json: { detail: 'Navigation QA never writes' } }); }
        if (new URL(route.request().url()).pathname === '/api/hockey/base') return route.fulfill({ json: data });
        return route.fallback();
      });
      await context.route('**/api/hockey/locker**', route => {
        if (route.request().method() !== 'GET') { writes.push(route.request().url()); return route.fulfill({ status: 409, json: { detail: 'Navigation QA never writes' } }); }
        return route.fulfill({ json: new URL(route.request().url()).pathname === '/api/hockey/locker/house' ? houseFixture : lockerFixture });
      });
      st.sponsorLevel = st.trainingLevel = st.barLevel = 3;
      st.equipped.house = 'cottage'; st.cosmeticsOwned.add('cottage');
      await page.getByRole('button', { name: /База и раздевалка/ }).click();
      const order = await entry(page, width);
      await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.ready === '1', null, { timeout: 90000 });
      await shot(page, `base-entry-${width}`);
      if (onlyEntry) {
        results.push({ width, order, entryLayout: 'pass' });
        await context.close();
        continue;
      }
      await addTelegram(page);
      await page.locator('[data-act="open-city"]').click();
      const actionRects = await page.locator('.hb9-city-actions a, .hb9-city-actions button, [data-act="close"]').evaluateAll(els => els.map(el => {
        const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { name: el.textContent, top: r.top, left: r.left, right: r.right, width: r.width, height: r.height, hit: !!hit && el.contains(hit) };
      }));
      assert.ok(actionRects.every(r => r.top >= 92 && r.left >= 0 && r.right <= width && r.height >= 44 && r.hit), JSON.stringify(actionRects));
      let dialog = await menu(page);
      assert.equal(await dialog.getByRole('tab').count(), 5);
      for (const name of ['Стройка', 'Земля', 'Обычные дома']) assert.equal(await dialog.getByText(name, { exact: true }).count(), 1);
      assert.equal(await hOverflow(page), 0);
      await shot(page, `base-city-management-${width}`);
      console.log(`${width}px: entry and city management fit`);
      await page.getByRole('button', { name: 'Telegram Back', exact: true }).click();
      assert.equal(await page.locator('.hb9-city-management').count(), 0);
      assert.equal(await page.locator('.hut-base.full').count(), 1, 'Back closes management before the city');

      dialog = await menu(page);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.hb9-city-management').count(), 0);
      assert.equal(await page.locator('.hut-base.full').count(), 1, 'Escape closes management before the city');
      dialog = await menu(page);
      await dialog.getByRole('button', { name: 'Стройка: Строить', exact: true }).click();
      await page.locator('.hut-build').waitFor();
      assert.equal(await page.locator('.hb9-city-management').count(), 0);
      await page.keyboard.press('Escape');
      console.log(`${width}px: construction opened and exited`);
      assert.equal(await page.locator('.hut-build').count(), 0);
      assert.equal(await page.locator('.hut-base.full').count(), 1);
      dialog = await menu(page);
      await dialog.getByRole('button', { name: 'Земля: Участки', exact: true }).click();
      await page.locator('.hut-build').waitFor();
      await page.locator('[data-act="close"]').click();
      await entry(page, width);
      await page.locator('[data-act="open-city"]').click();
      assert.equal(await page.locator('.hut-build').count(), 0, 'Construction state does not leak into reopened city');
      dialog = await menu(page);
      await dialog.getByRole('button', { name: 'Обычные дома: Показать', exact: true }).click();
      assert.equal(await page.locator('.hb9-city-management').count(), 0);
      assert.equal(await page.locator('.hut-base.full').count(), 1);

      // Tabs still lead to core-building details, the arena, homes and the separate house route.
      console.log(`${width}px: land and old-home navigation passed`);
      dialog = await menu(page, 'Здания');
      await dialog.locator('.hb5-row').filter({ hasText: 'Спонсорский офис' }).getByRole('button').click();
      await page.getByRole('dialog', { name: 'Спонсорский офис', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Telegram Back', exact: true }).click();
      dialog = await menu(page, 'Жители');
      await dialog.getByRole('button', { name: /^Коттедж: построить/ }).click();
      await page.locator('.hut-build').waitFor();
      await page.locator('[data-act="close"]').click();
      await entry(page, width);
      await page.locator('[data-act="open-city"]').click();
      dialog = await menu(page, 'Арена');
      await dialog.getByRole('button', { name: 'Внутрь', exact: true }).click();
      await page.waitForFunction(() => !!document.querySelector('.hut-campus-canvas')?.dataset.inside);
      assert.equal(await page.locator('.hb9-city-management').count(), 0);
      await page.locator('[data-act="close"]').click();
      await entry(page, width);
      await page.waitForFunction(() => !document.querySelector('.hut-campus-canvas')?.dataset.inside);
      console.log(`${width}px: core, residents and arena tabs passed`);

      // A nested demolition confirmation must close first, without leaving a sheet outside the city.
      await page.locator('[data-act="open-city"]').click();
      await page.getByRole('navigation', { name: 'Объекты клуба' }).getByRole('button', { name: 'Медицинский центр', exact: true }).click();
      await page.locator('.hcity-dock').getByRole('button', { name: 'Снести', exact: true }).click();
      await page.locator('.hut-demolish').waitFor();
      await page.getByRole('button', { name: 'Telegram Back', exact: true }).click();
      assert.equal(await page.locator('.hut-demolish').count(), 0, 'Native Back dismisses demolition confirmation first');
      assert.equal(await page.locator('.hut-base.full').count(), 1);
      dialog = await menu(page, 'Дом');
      await dialog.locator('a[href="/house"]').click();
      await page.getByRole('button', { name: 'Выйти из дома', exact: true }).click();
      await page.waitForURL(url => url.pathname === '/cardgame' && url.searchParams.get('tab') === 'base');
      await entry(page, width);

      // Both direct destinations work without first entering the city.
      console.log(`${width}px: demolition and house return passed`);
      await page.locator('.hb9-destination[href="/locker"]').click();
      await page.waitForURL(url => url.pathname === '/locker');
      await page.locator('.lkb-top').getByRole('button', { name: 'Назад', exact: true }).click();
      await entry(page, width);
      if (!skipKit) {
        await page.locator('.hb9-destination[href="/locker?open=kit"]').click();
        await page.locator('.lk-illustrated').waitFor();
        await page.locator('.lk-illustrated').getByRole('button', { name: 'Назад', exact: true }).click();
        await entry(page, width);
      }
      assert.deepEqual(writes, []);
      assert.deepEqual(errors, [], `Runtime errors at ${width}px`);
      const result = { width, order, actionRects, tabs: 5, constructionInsideOnly: true, nestedBack: true, destinations: skipKit ? 1 : 2,
        kit: skipKit ? 'deferred (SKIP_KIT=1)' : 'pass', writes: 0 };
      results.push(result); console.log(JSON.stringify(result));
      await context.close();
    }
    if (!onlyTutorial) fs.writeFileSync(path.join(out, onlyEntry ? 'base-entry-layout-report.json' : 'base-entry-report.json'), JSON.stringify({ ok: true, results }, null, 2));
    const tutorials = [];
    if (!onlyEntry) {
      for (const width of widths) tutorials.push(await tutorialCheck(browser, width));
      fs.writeFileSync(path.join(out, 'base-tutorial-report.json'), JSON.stringify({ ok: true, results: tutorials }, null, 2));
    }
    console.log(JSON.stringify({ ok: true, results, tutorials }));
  } catch (error) {
    console.error(error);
    if (lastPage && !lastPage.isClosed()) {
      await lastPage.screenshot({ path: path.join(out, 'base-entry-failure.png'), timeout: 5000 }).catch(() => {});
      console.error(await lastPage.locator('body').innerText({ timeout: 5000 }).catch(() => 'Page unresponsive'));
    }
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
