// Every account request is mocked. Checks actual mobile layout, previews, selection and purchase payloads.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { start, dialogCheck } = require('./verify-locker-windows.cjs');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const out = path.join(__dirname, '../.visual-check/room-city-catalog'); fs.mkdirSync(out, { recursive: true });
const fixture = name => JSON.parse(fs.readFileSync(path.join(__dirname, `../.visual-check/manager-${name}-fixture.json`)));
const manifest = require('../src/components/catalog-artwork.json');

async function finishes(s, width) {
  const { page, state, writes } = s;
  await page.getByRole('navigation', { name: 'Раздевалка', exact: true }).getByRole('button', { name: /^Интерьер/ }).click();
  const dialog = await dialogCheck(page, 'Комната', 92);
  for (const [tab, slot] of [['Стены', 'wall'], ['Пол', 'floor'], ['Потолок', 'ceiling'], ['Свет', 'light']]) {
    await dialog.getByRole('tab', { name: tab, exact: true }).click();
    const tiles = dialog.locator('.lkb-floor');
    const metrics = await tiles.evaluateAll(buttons => buttons.map(button => {
      const b = button.getBoundingClientRect(), title = button.querySelector('strong').getBoundingClientRect(), price = button.querySelector('small').getBoundingClientRect();
      return { name: button.textContent, height: b.height, width: b.width, contentFits: title.bottom <= price.top + .1 && price.bottom <= b.bottom - 5 && price.left >= b.left && price.right <= b.right, overflow: button.scrollWidth > button.clientWidth + 1 };
    }));
    assert(metrics.every(row => row.contentFits && !row.overflow), JSON.stringify(metrics));
    assert(Math.max(...metrics.map(x => x.height)) - Math.min(...metrics.map(x => x.height)) < 1, `Equal ${tab} tile heights`);
    assert.equal(await hOverflow(page), 0);
    await dialog.locator('.lk-dialog-body').evaluate(el => { el.scrollTop = 0; });
    await page.screenshot({ path: path.join(out, `interior-${slot}-${width}.png`) });
    const target = slot === 'floor' ? state.catalog.find(item => item.place === 'finish' && item.price > 0) : state.room.looks.find(item => item.slot === slot && item.price > 0);
    const buy = dialog.getByRole('button', { name: new RegExp(`^${target.name}:`) });
    const before = writes.length;
    await buy.click();
    await page.waitForFunction(() => !document.querySelector('.lk-dialog-panel button[aria-busy="true"]'));
    await page.waitForTimeout(350);
    assert.equal(writes.length, before + 1, `${tab} writes once`);
    assert.equal(writes.at(-1).body[slot === 'floor' ? 'item_id' : 'id'], target.id);
  }
  await page.keyboard.press('Escape');
}

async function furniture(s, width) {
  const { page, state, writes } = s;
  await page.getByRole('navigation', { name: 'Раздевалка', exact: true }).getByRole('button', { name: /^Магазин/ }).click();
  const dialog = await dialogCheck(page, 'Магазин раздевалки', 92);
  for (const category of state.categories) {
    await dialog.getByRole('tab', { name: category.title, exact: true }).click();
    const ids = state.catalog.filter(item => item.category === category.id && item.place !== 'finish').map(item => item.id);
    assert(ids.every(id => manifest.locker.includes(id)), `${category.id}: all furniture has a real picture`);
    assert.equal(await dialog.locator('.lkb-product-picture img').count(), ids.length);
    if (ids.length) {
      for (const image of await dialog.locator('.lkb-product-picture img').all()) {
        await image.scrollIntoViewIfNeeded();
        assert(await image.evaluate(img => img.decode().then(() => img.naturalWidth === 320)), 'Product image decoded');
      }
      const metrics = await dialog.locator('.lkb-row-main').evaluateAll(els => els.map(el => ({ width: el.clientWidth, scroll: el.scrollWidth })));
      assert(metrics.every(row => row.scroll <= row.width + 1), JSON.stringify(metrics));
    }
    if (category.id === 'furniture') {
      await dialog.locator('.lk-dialog-body').evaluate(el => { el.scrollTop = 0; });
      await page.screenshot({ path: path.join(out, `shop-furniture-${width}.png`) });
    }
  }
  await dialog.getByRole('tab', { name: 'Мебель', exact: true }).click();
  const before = writes.length;
  await dialog.locator('.lkb-row-main').first().click();
  await page.locator('.lkb-buildbar').waitFor();
  assert.equal(writes.length, before, 'Preview does not charge coins');
  await page.locator('.lkb-buildbar').getByRole('button', { name: /Отмена/ }).click();
  assert.equal(writes.length, before, 'Cancel preview does not charge coins');
}

async function city(browser, width) {
  const s = await openHub(browser, { width, tab: 'play', coins: 100000, reduced: true });
  const { page, context } = s, state = fixture('base'), writes = [];
  state.coins = 100000; state.crystals = 50;
  await context.route('**/api/hockey/base**', route => {
    if (route.request().method() !== 'GET') { writes.push(route.request().url()); return route.fulfill({ status: 409, json: { detail: 'Preview QA must not write' } }); }
    return route.fulfill({ json: state });
  });
  await page.getByRole('button', { name: /База и раздевалка/ }).click();
  await page.locator('[data-act="open-city"]').click();
  await page.locator('[data-act="city-menu"]').click();
  const menu = page.getByRole('dialog', { name: 'Управление городом', exact: true });
  await menu.getByRole('tab', { name: 'Город', exact: true }).click();
  await menu.getByRole('button', { name: 'Стройка: Строить', exact: true }).click();
  const build = page.locator('.hut-build'); await build.waitFor();
  for (const category of ['Жилые дома', 'Клубный городок', 'Городские службы']) {
    const categoryButton = build.getByRole('button', { name: category, exact: true });
    await categoryButton.click();
    const images = build.locator('.hut-build-items img'); assert(await images.count() > 0);
    for (const img of await images.all()) { await img.scrollIntoViewIfNeeded(); assert(await img.evaluate(el => el.decode().then(() => el.naturalWidth === 320))); }
    await build.locator('.hut-build-items').last().scrollIntoViewIfNeeded();
    assert.equal(await hOverflow(page), 0);
    const metrics = await build.locator('.hut-build-item').evaluateAll(els => els.map(el => { const b = el.getBoundingClientRect(), price = el.querySelector('.hut-build-price').getBoundingClientRect(); return { fits: el.scrollWidth <= el.clientWidth + 1 && price.bottom <= b.bottom - 3, width: b.width }; }));
    assert(metrics.every(row => row.fits && row.width >= 110), JSON.stringify(metrics));
    await build.locator('.hut-build-item').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, `city-${category === 'Жилые дома' ? 'homes' : category === 'Городские службы' ? 'services' : 'club'}-${width}.png`) });
  }
  await build.locator('.hut-build-item').first().click();
  await page.locator('.hut-build-place').waitFor();
  assert.equal(writes.length, 0, 'Building preview is free');
  await page.keyboard.press('Escape');
  assert.equal(writes.length, 0, 'Escape does not build');
  assert.deepEqual(s.errors, []);
  await context.close();
}

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const width of [320, 390]) {
      const s = await start(browser, width, width === 320 ? 568 : 844, 92, false, !process.env.PRODUCTION_BUILD);
      try { await finishes(s, width); await furniture(s, width); assert.deepEqual(s.errors, []); }
      catch(error) { await s.page.screenshot({ path: path.join(out, `failure-${width}.png`) }); throw error; }
      finally { await s.context.close(); }
      await city(browser, width);
      console.log(`PASS ${width}px: interior prices, identical tile sizes, all furniture pictures, purchases, city pictures and free placement preview`);
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
