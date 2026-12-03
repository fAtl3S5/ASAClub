// Full App catalog coverage with local fixtures; never contacts live services.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/functions-catalog');
const categories = { state: 4, nutrition: 4, body: 4, mind: 3, health: 5 };
const searches = [
  ['пульс', ['/health/cardio']],
  ['HRV', ['/health/cardio']],
  ['pulse / HRV', ['/health/cardio']],
  ['чсс', ['/health/cardio']],
  ['вода', ['/health/hydration']],
  ['приём', ['/health/hydration']],
  ['сон', ['/health/daily']],
  ['КБЖУ', ['/health/meal']],
  ['1RM', ['/strength']],
  ['RFM', ['/bodyfat']],
  ['внимание', ['/health/cognitive?game=reaction', '/health/cognitive?game=sequence', '/health/cognitive?game=numbers']],
  ['память', ['/health/cognitive?game=sequence', '/health/cognitive?game=numbers']],
];
let browser;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(10000);
  const errors = [], writes = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin !== new URL(base).origin) return route.fulfill({ contentType: 'text/javascript', body: '' });
    if (!p.startsWith('/api/')) return route.continue();
    if (req.method() !== 'GET') writes.push([req.method(), p]);
    const reply = json => route.fulfill({ json });
    if (p === '/api/me') return reply({ tg_id: 1, profile_name: 'Атлет', age: 14, coins: 120, total_xp: 200, streak_days: 3 });
    if (p === '/api/economy') return reply({ crystals: { balance: 0 }, royal_pass: { active: false } });
    if (p === '/api/health-records/access') return reply({ min_age: 0, today: '2026-10-18' });
    if (p === '/api/health-records') return reply({ items: [], truncated: false });
    return reply([]);
  });

  const input = page.getByRole('searchbox', { name: 'Найти инструмент' });
  const resultPaths = () => page.locator('.fc-results .fc-tool-link').evaluateAll(els => els.map(el => el.getAttribute('href')));
  const settled = async () => {
    await page.locator('.asa-session-splash, #asa-startup').waitFor({ state: 'detached' });
    await page.evaluate(() => document.fonts.ready);
  };
  const layout = async () => {
    await settled();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'document has no horizontal overflow');
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'content has no horizontal overflow');
    assert.equal(await page.locator('.bottom-nav a.active').getAttribute('href'), '/functions');
    const bounds = await page.locator('.functions-catalog').boundingBox();
    for (const item of await page.locator('.fc-category, .fc-shortcut, .fc-tool-link, .fc-search, .fc-group-heading').all()) {
      assert.ok(await item.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth + 1 && [...el.querySelectorAll('h1,h3,b,small,.fc-category-count')].every(text => {
          if (!text.getClientRects().length) return true;
          const box = text.getBoundingClientRect();
          return box.left >= rect.left && box.right <= rect.right + 1 && box.top >= rect.top && box.bottom <= rect.bottom + 1;
        });
      }), 'text fits its control: ' + await item.getAttribute('class'));
      const box = await item.boundingBox();
      assert.ok(box.x >= bounds.x + 12 && box.x + box.width <= bounds.x + bounds.width - 12, 'catalog preserves side gutters');
    }
  };
  const screenshot = async name => {
    await settled();
    await page.mouse.move(0, 0);
    await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
  };

  for (const width of [320, 390, 430, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.goto(base + '/functions');
    await page.locator('.fc-category').last().waitFor();
    await layout();
    assert.equal(await page.locator('.fc-heading > span').textContent(), '20 инструментов');
    assert.deepEqual(await page.locator('.fc-category').evaluateAll(els => els.map(el => el.getAttribute('href'))), Object.keys(categories).map(id => '/functions/' + id));
    assert.deepEqual(await page.locator('.fc-category-count').allTextContents(), ['4 инструмента', '4 инструмента', '4 инструмента', '3 инструмента', '5 инструментов']);
    assert.deepEqual(await page.locator('.fc-shortcut').evaluateAll(els => els.map(el => el.getAttribute('href'))), ['/health/daily', '/health/hydration', '/health/meal']);
    const boxes = await page.locator('.fc-category').evaluateAll(els => els.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    }));
    assert.equal(boxes[0].y, boxes[1].y, 'first pair shares a row');
    assert.equal(boxes[2].y, boxes[3].y, 'second pair shares a row');
    assert.equal(boxes[0].x, boxes[2].x);
    assert.ok(boxes[1].x > boxes[0].x + boxes[0].width, 'two columns have a gutter');
    assert.ok(Math.abs(boxes[4].width - (boxes[0].width + boxes[1].width + 10)) < 1, 'fifth category spans both columns');
    assert.ok(boxes[4].height >= 64 && boxes[4].height <= 120, 'last category remains a compact row');
    assert.ok(boxes[4].y + boxes[4].height - boxes[0].y <= 460, 'category grid stays compact');
    assert.equal(await page.locator('.fc-categories img, .fc-shortcuts img').count(), 0);
    await screenshot('catalog-' + width);
    const lastCategory = page.locator('.fc-category').last();
    await lastCategory.scrollIntoViewIfNeeded();
    const lastBox = await lastCategory.boundingBox(), navBox = await page.locator('.bottom-nav').boundingBox();
    assert.ok(lastBox.y + lastBox.height <= navBox.y - 8, 'last category clears fixed navigation');

    for (const [id, count] of Object.entries(categories)) {
      await page.locator('.fc-category[data-group="' + id + '"]').click();
      await page.waitForURL('**/functions/' + id);
      assert.equal(await page.locator('.fc-tool-link').count(), count);
      await layout();
      if (id === 'state') await screenshot('category-' + width);
      await page.getByRole('link', { name: 'Все функции', exact: true }).click();
      await page.waitForURL('**/functions');
    }

    for (const [query, expected] of searches) {
      await input.fill(query);
      assert.deepEqual(await resultPaths(), expected, 'useful search: ' + query + ' at ' + width);
      assert.equal(new URL(page.url()).searchParams.get('q'), query);
      await layout();
    }
    await input.fill('  PuLsE / HRV  ');
    assert.deepEqual(await resultPaths(), ['/health/cardio'], 'case and punctuation normalization');
    await screenshot('search-' + width);
    await input.fill('несуществующийинструмент'.repeat(8));
    await page.getByRole('heading', { name: 'Ничего не найдено' }).waitFor();
    await layout();
    assert.ok(await page.locator('.fc-empty').evaluate(el => el.scrollWidth <= el.clientWidth), 'long empty-state query wraps');
    if (width === 390) await screenshot('empty-' + width);
    await page.getByRole('button', { name: 'Сбросить поиск' }).click();
    assert.equal(await input.inputValue(), '');
    assert.equal(await input.evaluate(el => el === document.activeElement), true);
    assert.equal(await page.locator('.fc-category').count(), 5);
    await input.fill('   ');
    assert.equal(await page.locator('.fc-category').count(), 5, 'whitespace is not an empty search results page');
    await input.press('Escape');
    assert.equal(new URL(page.url()).searchParams.has('q'), false);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/functions?q=HRV&source=fixture');
  await page.locator('.fc-tool-link').waitFor();
  assert.equal(await input.inputValue(), 'HRV', 'query survives deep-link load');
  await input.fill('память чисел');
  assert.equal(new URL(page.url()).searchParams.get('source'), 'fixture', 'unrelated query parameters survive');
  await input.press('Enter');
  assert.deepEqual(await resultPaths(), ['/health/cognitive?game=numbers'], 'Enter keeps search on the page');
  await input.press('Tab');
  assert.equal(await page.getByRole('button', { name: 'Очистить поиск' }).evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.fc-tool-link').evaluate(el => el === document.activeElement), true);
  assert.equal(await page.locator('.fc-tool-link').evaluate(el => getComputedStyle(el).outlineWidth), '2px', 'visible keyboard focus');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/health/cognitive?game=numbers');
  await page.getByRole('heading', { name: 'Память чисел', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Память чисел', exact: true }).getAttribute('aria-pressed'), 'true');
  await page.goBack();
  await page.locator('.fc-tool-link').waitFor();
  assert.equal(await input.inputValue(), 'память чисел', 'browser back restores the search');
  await page.getByRole('button', { name: 'Очистить поиск' }).click();
  assert.equal(await input.evaluate(el => el === document.activeElement), true);
  assert.equal(new URL(page.url()).searchParams.has('q'), false);
  assert.equal(new URL(page.url()).searchParams.get('source'), 'fixture');
  await page.locator('.fc-category[data-group=mind]').click();
  await page.goBack();
  await page.locator('.fc-category').last().waitFor();
  await page.goForward();
  await page.locator('.fc-group-heading h1').waitFor();
  assert.equal(new URL(page.url()).pathname, '/functions/mind', 'category browser history');
  await page.goto(base + '/functions/unknown');
  await page.getByRole('heading', { name: 'Раздел не найден' }).waitFor();
  await page.getByRole('link', { name: 'Все функции', exact: true }).click();
  await page.locator('.fc-category').last().waitFor();

  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('.fc-category').last().scrollIntoViewIfNeeded();
  await layout();
  const shortLast = await page.locator('.fc-category').last().boundingBox();
  const shortNav = await page.locator('.bottom-nav').boundingBox();
  assert.ok(shortLast.y + shortLast.height <= shortNav.y - 8, 'scrolling clears navigation on a short mobile viewport');
  await page.locator('.fc-category').last().click();
  await page.locator('.fc-tool-link').last().scrollIntoViewIfNeeded();
  const shortTool = await page.locator('.fc-tool-link').last().boundingBox();
  assert.ok(shortTool.y + shortTool.height <= shortNav.y - 8, 'last tool clears navigation on a short mobile viewport');
  await page.getByRole('link', { name: 'Все функции', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const item of await page.locator('.fc-category, .fc-shortcut, .fc-search').all()) {
    assert.equal(await item.evaluate(el => getComputedStyle(el).transitionDuration), '0s', 'reduced-motion transitions disabled');
    assert.equal(await item.evaluate(el => getComputedStyle(el).animationName), 'none', 'catalog has no decorative animation');
  }
  await page.locator('.fc-category').first().hover();
  assert.equal(await page.locator('.fc-category').first().evaluate(el => getComputedStyle(el).transform), 'none');
  await input.fill('pulse');
  assert.equal(await page.locator('.fc-tool-link').evaluate(el => getComputedStyle(el).transitionDuration), '0s');
  assert.deepEqual(errors, [], 'no browser errors');
  assert.deepEqual(writes, [], 'catalog browsing does not write athlete data');
  console.log('PASS: compact 2-column + wide-row catalog, real shortcuts/counts, useful multilingual search, clear/empty states, query deep links/history, keyboard focus, safe gutters/navigation, reduced motion; 320/390/430/1440px, full App with offline fixtures.');
  console.log('Screenshots: ' + out);
  await browser.close();
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode = 1; });
