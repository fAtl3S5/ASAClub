// Local browser QA. Export manager visual fixtures first, then run with BASE_URL,
// PLAYWRIGHT_MODULE and CHROME_PATH for the local Vite/Chrome runtime.
// All API calls are mocked by openHub or the fixture handler below; no purchase is sent.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const base = (process.env.BASE_URL || 'http://127.0.0.1:5176').replace(/\/$/, '');
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Local QA only');
const out = path.join(__dirname, '..', '.visual-check');
const houseFixture = JSON.parse(fs.readFileSync(path.join(out, 'manager-house-fixture.json'), 'utf8'));
const lockerFixture = JSON.parse(fs.readFileSync(path.join(out, 'manager-locker-fixture.json'), 'utf8'));
const SAFE_TOP = 92;

async function exitCheck(page, label, failures) {
  const result = await page.getByRole('button', { name: 'Выйти из дома', exact: true }).evaluate((el, top) => {
    const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height,
      hit: !!hit && el.contains(hit), viewportWidth: innerWidth, viewportHeight: innerHeight, coveredBy: hit?.className };
  }, SAFE_TOP);
  if (result.top < SAFE_TOP || result.left < 0 || result.right > result.viewportWidth || result.bottom > result.viewportHeight || !result.hit)
    failures.push({ label, exit: result });
  assert.ok(result.width >= 44 && result.height >= 44, `${label}: exit touch target`);
  return result;
}

async function headerCheck(page, label, failures) {
  const result = await page.evaluate(() => {
    const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom }; };
    const intersects = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
    const card = document.querySelector('.lkb-house-card'), title = card.querySelector('.lkb-title'), plan = card.querySelector('.lkb-plan');
    const tabs = box(document.querySelector('.lkb-room-tabs'));
    const controls = ['.lkb-house-chip', '.lkb-house-cam'].map(selector => ({ selector, rect: box(document.querySelector(selector)) }));
    return { title: box(title), plan: box(plan), card: box(card), tabs,
      overlaps: controls.filter(c => intersects(tabs, c.rect)), titlePlanOverlap: intersects(box(title), box(plan)) };
  });
  if (result.titlePlanOverlap || result.title.right > result.card.right || result.overlaps.length) failures.push({ label, header: result });
  return result;
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const results = [], failures = [];
  let lastPage;
  try {
    for (const width of [320, 390]) {
      const { page, context, errors, st } = await openHub(browser, { width, tab: 'play', reduced: true, coins: 50000 });
      lastPage = page;
      page.setDefaultTimeout(45000);
      const fixture = structuredClone(houseFixture), writes = [];
      fixture.coins = 50000;
      // One ordinary chair per room makes selecting and moving a placed item reproducible.
      fixture.placed = fixture.rooms.map((room, i) => ({ id: 9100 + i, item_id: 'h_armchair', place: 'floor',
        cx: Math.floor(room.w / 2), cz: Math.floor(room.d / 2), rot: 0, wall: null, color: '', level: 1, space: room.space }));
      await context.route('**/api/hockey/locker**', route => {
        const req = route.request();
        if (req.method() !== 'GET') {
          writes.push({ url: req.url(), method: req.method() });
          return route.fulfill({ status: 409, json: { detail: 'Exit QA never writes' } });
        }
        return route.fulfill({ json: new URL(req.url()).pathname === '/api/hockey/locker/house' ? fixture : lockerFixture });
      });
      st.equipped.house = 'cottage'; st.cosmeticsOwned.add('cottage');
      await page.evaluate(top => {
        document.documentElement.style.setProperty('--tg-safe-top', `${top}px`);
        const header = document.createElement('div'); header.id = 'qa-native-header';
        header.textContent = 'Telegram · native header';
        Object.assign(header.style, { position: 'fixed', inset: `0 0 auto 0`, height: `${top}px`, zIndex: '2147483647',
          display: 'grid', placeItems: 'center', background: '#131a26', color: '#fff', pointerEvents: 'auto' });
        document.body.appendChild(header);
      }, SAFE_TOP);
      await page.getByRole('button', { name: /База и раздевалка/ }).click();

      for (const room of fixture.rooms) {
        console.log(`Checking ${width}px ${room.id}`);
        await page.locator('[data-act="open-city"]').click();
        await page.locator('[data-act="city-menu"]').click();
        await page.getByRole('tab', { name: 'Дом', exact: true }).click();
        await page.locator('.hb5-pane a[href="/house"]').click();
        await page.getByRole('navigation', { name: 'Комнаты дома' }).waitFor();
        if (width === 320 && room.id === 'living') {
          await page.screenshot({ path: path.join(out, 'house-exit-320-header.png') });
          console.log(JSON.stringify({ initialHeader: await headerCheck(page, `${width}/initial`, failures) }));
        }
        const roomTab = page.getByRole('navigation', { name: 'Комнаты дома' }).getByRole('button', { name: room.name, exact: true });
        if (await roomTab.getAttribute('aria-current') !== 'page') await roomTab.click();
        await page.getByRole('heading', { name: `Дом · ${room.name}`, exact: true }).waitFor();
        await page.waitForFunction(() => document.querySelector('.lk-scene')?.dataset.ready === '1' && window.__locker?.renderer.info.render.frame > 0,
          null, { timeout: 30000 });
        await page.waitForTimeout(100);
        const label = `${width}/${room.id}`;
        const normal = await exitCheck(page, `${label}/normal`, failures);
        const header = await headerCheck(page, label, failures);
        assert.equal(await hOverflow(page), 0, `${label}: horizontal overflow`);
        if (width === 320) await page.screenshot({ path: path.join(out, `house-exit-${width}-${room.id}.png`) });

        const chair = fixture.placed.find(p => p.space === room.space);
        const point = await page.evaluate(chair => {
          const stage = window.__locker, canvas = stage.renderer.domElement, r = canvas.getBoundingClientRect();
          const p = stage.camera.position.clone().set(chair.cx + .5, .55, chair.cz + .5).project(stage.camera);
          return { x: r.left + (p.x + 1) * r.width / 2, y: r.top + (1 - p.y) * r.height / 2 };
        }, chair);
        await page.touchscreen.tap(point.x, point.y);
        const itemDialog = page.getByRole('dialog', { name: 'Кресло', exact: true });
        await itemDialog.waitFor();
        const close = itemDialog.getByRole('button', { name: 'Закрыть', exact: true });
        const closeBox = await close.boundingBox();
        assert.ok(closeBox.y >= SAFE_TOP && closeBox.y + closeBox.height <= await page.evaluate(() => innerHeight), `${label}: modal close is in safe viewport`);
        await close.click();
        await itemDialog.waitFor({ state: 'detached' });
        const selected = await exitCheck(page, `${label}/after-closing-item`, failures);
        await page.touchscreen.tap(point.x, point.y);
        await itemDialog.waitFor();
        await page.getByRole('button', { name: 'Перенести', exact: true }).click();
        await page.locator('.lkb-house.building').waitFor();
        const placement = await exitCheck(page, `${label}/placement`, failures);
        if (width === 320 && room.id === 'living') await page.screenshot({ path: path.join(out, 'house-exit-320-placement.png') });
        await page.getByRole('button', { name: 'Выйти из дома', exact: true }).click();
        await page.waitForURL(url => url.pathname === '/cardgame' && url.searchParams.get('tab') === 'base');
        await page.locator('[data-act="open-city"]').waitFor();
        results.push({ width, room: room.id, normal, selected, placement, header, returnedToBase: true });
      }
      assert.deepEqual(writes, [], 'Leaving an unconfirmed placement does not mutate the backend');
      assert.deepEqual(errors, [], `Runtime errors at ${width}px`);
      await context.close();
    }
    fs.writeFileSync(path.join(out, 'house-exits-report.json'), JSON.stringify({ results, failures }, null, 2));
    console.log(JSON.stringify({ widths: [320, 390], rooms: results.length, exitChecks: results.length * 3, writes: 0, failures }, null, 2));
    assert.deepEqual(failures, [], 'Exit/header overlap checks');
  } catch (error) {
    if (lastPage && !lastPage.isClosed()) {
      await lastPage.screenshot({ path: path.join(out, 'house-exit-failure.png') }).catch(() => {});
      console.error(await lastPage.locator('body').innerText().catch(() => 'Page closed'));
    }
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
