// All API mutations stay in memory. Run against a local Vite server only.
// Full App only. BASE_URL defaults to :5173; SHOT_DIR changes output.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = (process.env.BASE_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'BASE_URL must be local');
const output = process.env.SHOT_DIR || path.join(__dirname, '../.visual-check/play-manager');
const clone = value => JSON.parse(JSON.stringify(value));
const seed = () => ({
  coins: 125000,
  assets: [
    { key: 'arena', category: 'arena', name: 'Ледовая арена ASA', description: 'Домашний лёд твоей команды', level: 0, max_level: 5, price: 12000, capacity: 0 },
    { key: 'home', category: 'home', name: 'Дом у озера', description: 'Тихое место после матча', level: 1, max_level: 1, price: null, capacity: null },
    { key: 'penthouse', category: 'home', name: 'Пентхаус на набережной', description: 'Коллекционный городской дом', level: 0, max_level: 1, price: 200000, capacity: null },
    { key: 'car', category: 'car', name: 'Спортивный автомобиль', description: 'Новая машина в твоём гараже', level: 0, max_level: 1, price: 22000, capacity: null },
  ],
  clubs: [
    { code: 'SIB', name: 'Сибирь', league: 'КХЛ', price: null, mine: true, owned: true, listed: false, version: 1 },
    { code: 'TOR', name: 'Торонто Мейпл Лифс', league: 'НХЛ', price: 15000, mine: false, owned: false, listed: false, version: 0 },
    { code: 'AVA', name: 'Авангард', league: 'КХЛ', price: 19000, mine: false, owned: true, listed: true, version: 3 },
    { code: 'CSK', name: 'ЦСКА', league: 'КХЛ', price: null, mine: false, owned: true, listed: false, version: 2 },
    { code: 'LONG', name: 'КомандаСОченьДлиннымНазваниемБезПробелов', league: 'АХЛ', price: 999999, mine: false, owned: false, listed: false, version: 0 },
  ], history: [],
});

let browser, page;
const errors = [], unexpected = [], results = [];
(async () => {
  fs.mkdirSync(output, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  page = await browser.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  let state, receipts, operations, applied, failCatalog, loseResponse, catalogDelay, delayedCatalog;
  const reset = () => { state = seed(); receipts = new Map(); operations = []; applied = 0; failCatalog = false; loseResponse = false; catalogDelay = false; delayedCatalog = null; };
  reset();
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (['fetch', 'xhr'].includes(req.resourceType())) {
      if (url.pathname === '/api/me') return route.fulfill({ json: { tg_id: 1, profile_name: 'Атлет ASA', coins: state.coins, total_xp: 0, current_rank: 'Новичок', achievements: [], daily_case_opened: false } });
      if (url.pathname === '/api/ranks') return route.fulfill({ json: [{ name: 'Новичок', xp_required: 0 }] });
      if (url.pathname === '/api/economy') return route.fulfill({ json: { crystals: { available: false, balance: null } } });
      if (url.pathname === '/api/cardgame/starter') return route.fulfill({ json: { available: false, claimed: true } });
      if (url.pathname === '/api/cardgame/collection') return route.fulfill({ json: { coins: state.coins, cards: [] } });
      if (url.pathname === '/api/cardgame/squad') return route.fulfill({ json: {
        slots: [], strength: { attack: 0, defense: 0, goalie: 0, ovr: 0, filled: 0, skaters: 0, has_gk: false },
        ready: false, tactic: 'balanced', tactics: [],
      } });
      if (url.pathname === '/api/cardgame/matches/current') return route.fulfill({ json: {
        match: null, ready: false, coins: state.coins, energy: 10, energy_max: 10, next_energy_at: null,
      } });
      if (url.pathname === '/api/manager' && req.method() === 'GET') {
        if (failCatalog) return route.fulfill({ status: 503, json: { detail: 'Каталог временно недоступен' } });
        if (catalogDelay) { catalogDelay = false; delayedCatalog = { route, json: clone(state) }; return; }
        return route.fulfill({ json: state });
      }
      if (url.pathname === '/api/manager/operation' && req.method() === 'POST') {
        const body = req.postDataJSON(); operations.push(clone(body));
        assert.deepEqual(Object.keys(body).sort(), ['action', 'key', 'price', 'request_id', 'version']);
        assert.match(body.request_id, /^[0-9a-f-]{36}$/i);
        let receipt = receipts.get(body.request_id);
        if (!receipt) {
          const item = body.action === 'asset' ? state.assets.find(a => a.key === body.key) : state.clubs.find(c => c.code === body.key);
          const version = body.action === 'asset' ? item.level : item.version;
          if (version !== body.version) return route.fulfill({ status: 409, json: { detail: 'Предложение изменилось' } });
          let spent = 0;
          if (body.action === 'list') { item.price = body.price || null; item.listed = body.price > 0; item.version++; }
          else {
            assert.equal(item.price, body.price); spent = body.price; state.coins -= spent;
            if (body.action === 'asset') { item.level++; item.capacity = 1500; item.price = item.level < item.max_level ? 24000 : null; }
            else { item.mine = true; item.owned = true; item.listed = false; item.price = null; item.version++; }
          }
          receipt = { request_id: body.request_id, action: body.action, label: item.name, spent, coins: state.coins,
            level: body.action === 'asset' ? item.level : null, listing_price: body.action === 'list' ? body.price : null, at: '2026-10-06T12:00:00Z' };
          receipts.set(body.request_id, receipt); state.history.unshift(receipt); applied++;
        }
        if (loseResponse) { loseResponse = false; return route.abort('failed'); }
        return route.fulfill({ json: receipt });
      }
      unexpected.push(`${req.method()} ${url.pathname}`);
      return route.fulfill({ status: 404, json: { detail: 'Unexpected mocked API route' } });
    }
    if (url.origin === new URL(base).origin) return route.continue();
    return route.fulfill({ status: 200, body: '', contentType: 'text/plain' });
  });

  const navigation = () => page.getByRole('navigation', { name: 'Основная навигация' });
  const clubNavigation = () => page.getByRole('navigation', { name: 'Хоккейный клуб' });
  const go = async pathname => {
    // A fresh /play launch intentionally opens Home. Enter through the real navigation.
    await page.goto(base + (pathname === '/play' ? '/cardgame' : pathname));
    if (pathname === '/play') {
      await page.locator('.cg-command').waitFor();
      await navigation().locator('a[href="/play"]').click();
    } else {
      await page.locator('.manager-embedded').waitFor();
      assert.equal(new URL(page.url()).pathname, '/cardgame', 'legacy manager enters the unified club');
      assert.equal(new URL(page.url()).searchParams.get('tab'), 'empire');
      assert.equal(await clubNavigation().locator('[aria-current=page]').innerText(), 'Империя');
      assert.equal(await page.locator('.manager-header').count(), 0, 'embedded empire uses the club header and wallet');
    }
    await page.locator(pathname === '/play' ? '.hut-play .hp-head' : '.cg-wallet').waitFor();
    await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash'));
  };
  const ready = () => page.locator('.manager-item').first().waitFor();
  const tab = label => page.locator('.hp-tabs, .manager-tabs').getByRole('tab', { name: label, exact: true }).click();
  const tile = title => page.locator('.manager-item').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
  const dialog = () => page.getByRole('dialog');
  const confirm = () => dialog().locator('.sport-solid-button');
  const visibleCount = async count => assert.equal(await page.locator('.manager-item').count(), count);
  const layout = async () => {
    const overflow = await page.locator('.play-page, .cg-page, .bottom-nav').evaluateAll(roots => roots.flatMap(root => [...root.querySelectorAll('*')]).filter(el => {
      if (el instanceof SVGElement || ['OPTION', 'DIALOG'].includes(el.tagName) || el.closest('dialog:not([open]), [hidden]')) return false;
      const b = el.getBoundingClientRect();
      return b.width > 0 && (b.left < -1 || b.right > innerWidth + 1);
    }).map(el => `${el.tagName}.${el.getAttribute('class') || ''}`));
    assert.deepEqual(overflow, [], 'elements fit viewport');
    const nav = page.getByRole('navigation', { name: 'Основная навигация' });
    const links = nav.getByRole('link'); assert.equal(await links.count(), 5);
    assert.equal(await links.nth(2).getAttribute('href'), '/play');
    assert.equal(await links.nth(2).getAttribute('aria-current'), 'page');
    const navBox = await nav.boundingBox(), center = await links.nth(2).boundingBox();
    assert.ok(Math.abs(center.x + center.width / 2 - page.viewportSize().width / 2) < 2, 'play tab centered');
    assert.ok(Math.abs(navBox.y + navBox.height - page.viewportSize().height) < 2, 'nav fixed at bottom');
    const pageRoot = page.locator('.play-page, .cg-page');
    const embedded = await page.locator('.manager-embedded').count() > 0;
    const pageStyle = await pageRoot.evaluate(el => ({
      left: getComputedStyle(el).paddingLeft, right: getComputedStyle(el).paddingRight,
      maxWidth: getComputedStyle(el).maxWidth,
    }));
    assert.deepEqual(pageStyle, embedded ? { left: '14px', right: '14px', maxWidth: '960px' } : { left: '16px', right: '16px', maxWidth: '1040px' }, 'page gutters preserve desktop width');
    if (embedded) {
      assert.equal(await page.locator('.manager-tabs').getByRole('tab').first().evaluate(el => getComputedStyle(el).fontSize), '11px', 'embedded manager tabs retain compact typography');
      if (await page.locator('.manager-buy').count()) assert.equal(await page.locator('.manager-buy').first().evaluate(el => getComputedStyle(el).fontSize), '12px');
      const sceneBox = await page.locator('.manager-scene').boundingBox(), panelBox = await page.locator('.manager-embedded').boundingBox();
      assert.ok(Math.abs(sceneBox.x - panelBox.x) < 1 && Math.abs(sceneBox.width - panelBox.width) < 1, 'arena fills the embedded empire panel');
      assert.equal(await page.locator('.manager-scene figcaption').evaluate(el => getComputedStyle(el).paddingLeft), '16px');
      assert.equal(await page.locator('.cg-wallet').count(), 1, 'one shared club wallet');
    } else {
      const headerBox = await page.locator('.sport-header').boundingBox(), pageBox = await pageRoot.boundingBox();
      assert.ok(Math.abs(headerBox.x - pageBox.x) < 1 && Math.abs(headerBox.width - pageBox.width) < 1, 'sport header compensates gutter');
    }
  };
  const images = async () => {
    await page.locator('.play-page img, .manager-page img').evaluateAll(async imgs => {
      await Promise.all(imgs.map(img => img.decode()));
      for (const img of imgs) if (!img.naturalWidth || img.getBoundingClientRect().width < 20) throw new Error(`Missing asset: ${img.src}`);
    });
  };
  const shot = name => page.screenshot({ path: path.join(output, name + '.png'), fullPage: true });

  for (const width of [320, 390, 768, 1280]) {
    reset(); await page.setViewportSize({ width, height: width > 500 ? 900 : 844 });
    await go('/play'); await images(); await layout();
    const games = ['/chess','/play/checkers','/play/durak','/play/airhockey','/play/seabattle'];
    assert.deepEqual(await page.locator('#zone-panel-games .hp-grid a').evaluateAll(links => links.map(a => a.getAttribute('href'))), games);
    assert.equal(await page.getByRole('tab', { name: 'Игры', exact: true }).getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('.hp-feature').getAttribute('href'), '/cardgame');
    assert.equal(await page.locator('.hut-play a[href="/leaderboard"]').count(), 0, 'ranking removed only from Play');
    assert.deepEqual(await page.locator('.hp-tabs').getByRole('tab').allTextContents(), ['Игры', 'Команда', 'Награды']);
    assert.equal(await page.locator('.hp-cases').getAttribute('href'), '/cases?tab=shop', 'direct case shop showcase');
    assert.deepEqual(await page.locator('.hp-cases-trio > svg').evaluateAll(nodes => nodes.map(node => node.dataset.variant)), ['ice', 'power', 'legend']);
    assert.equal(await page.locator('.zone-case-entry, #zone-panel-career').count(), 0);
    const validateTiles = async () => {
      const problems = await page.locator('.hp-tile').evaluateAll(tiles => tiles.flatMap(tile => {
        const box = tile.getBoundingClientRect();
        const parts = [...tile.querySelectorAll('.hp-emblem, .hp-copy, .hp-arrow')].map(el => el.getBoundingClientRect());
        const errors = [];
        if (box.width < 44 || box.height < 44) errors.push('small target');
        for (const b of parts) if (b.left < box.left || b.right > box.right || b.top < box.top || b.bottom > box.bottom) errors.push('content outside tile');
        for (let a = 0; a < parts.length; a++) for (let b = a + 1; b < parts.length; b++) {
          const x = parts[a], y = parts[b];
          if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) errors.push('overlap');
        }
        return errors.map(error => tile.textContent + ': ' + error);
      }));
      assert.deepEqual(problems, [], 'tile icons, text and arrows never overlap');
      assert.equal(await page.locator('.hp-emblem [data-icon="dot"]').count(), 0, 'all icons resolve to real artwork');
    };
    await validateTiles();
    assert.equal(await page.getByRole('tab').first().evaluate(el => getComputedStyle(el).fontSize), page.viewportSize().width <= 360 ? '13px' : '14px', 'hub tabs use the arena mode-bar type');
    await shot(`play-${width}`);
    await tab('Команда'); await layout(); await validateTiles();
    assert.deepEqual(await page.locator('.hp-panel a').evaluateAll(links => links.map(a => a.getAttribute('href'))), ['/team', '/battles', '/club-base']);
    await shot(`play-team-${width}`);
    await tab('Награды'); await layout(); await validateTiles();
    assert.deepEqual(await page.locator('.hp-panel a').evaluateAll(links => links.map(a => a.getAttribute('href'))), ['/cases', '/play/wheel', '/play/activities']);
    assert.equal(await page.locator('.hut-play a[href="/cases?tab=shop"]').count(), 1, 'shop appears only in the showcase');
    await shot(`play-rewards-${width}`);
    await page.locator('.main-content').evaluate(el => { el.scrollTop = el.scrollHeight; });
    const lastLink = await page.locator('a[href="/play/activities"]').boundingBox();
    const fixedNav = await page.locator('.bottom-nav').boundingBox();
    assert.ok(lastLink.y + lastLink.height <= fixedNav.y + 1, 'last hub action reachable above nav');
    await shot(`play-bottom-${width}`);
    await tab('Игры'); await page.locator('.hp-feature').click();
    await page.locator('.cg-command').waitFor();
    assert.equal(await clubNavigation().locator('[aria-current=page]').innerText(), 'Клуб');
    assert.equal(await page.locator('.card-match:visible').count(), 0, 'default club overview does not open a match');
    await page.locator('.cg-command-links').getByRole('link', { name: /Империя/ }).click();
    await ready(); await images(); await layout();
    await shot(`manager-owned-${width}`);
    await tab('Клубы'); await visibleCount(5); await layout();
    await page.getByRole('combobox').selectOption('КХЛ'); await visibleCount(3);
    await page.getByLabel('В продаже', { exact: true }).check(); await visibleCount(1);
    assert.equal(await tile('Авангард').count(), 1);
    await page.getByLabel('Название', { exact: true }).fill('нет такого клуба'); await visibleCount(0);
    await page.getByRole('heading', { name: 'Ничего не найдено' }).waitFor();
    await page.getByLabel('Название', { exact: true }).fill('аВаН'); await visibleCount(1);
    await page.getByRole('combobox').selectOption('Все');
    await page.getByLabel('Название', { exact: true }).fill(''); await page.getByLabel('В продаже', { exact: true }).uncheck();
    await shot(`manager-clubs-${width}`);
    await tile('Торонто Мейпл Лифс').getByRole('button', { name: /Купить/ }).click();
    await dialog().waitFor(); await layout(); await shot(`manager-purchase-${width}`);
    const modalBox = await dialog().boundingBox();
    assert.ok(Math.abs(modalBox.x + modalBox.width / 2 - width / 2) < 2, 'dialog horizontally centered');
    assert.ok(Math.abs(modalBox.y + modalBox.height / 2 - page.viewportSize().height / 2) < 2, 'dialog vertically centered');
    const beforeCancel = applied; await dialog().getByRole('button', { name: 'Закрыть', exact: true }).click();
    assert.equal(applied, beforeCancel, 'closing dialog does not purchase');
    await tab('Дома'); assert.equal(await tile('Пентхаус на набережной').getByRole('button').isDisabled(), true);
    await navigation().locator('a[href="/play"]').click();
    await page.locator('.hut-play .hp-head').waitFor(); await layout();
    results.push(`PASS ${width}px: hub links, centered fixed nav, assets, filters, empty results, purchase cancel, insufficient balance, layout`);
  }

  await go('/play');
  await tab('Игры');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByRole('tab', { name: 'Команда', exact: true }).getAttribute('aria-selected'), 'true');
  await page.keyboard.press('End');
  assert.equal(await page.getByRole('tab', { name: 'Награды', exact: true }).getAttribute('aria-selected'), 'true');
  assert.equal(new URL(page.url()).searchParams.get('tab'), 'rewards');
  await tab('Игры'); await page.locator('.hp-feature').click();
  await page.locator('.cg-command').waitFor();
  await clubNavigation().getByRole('link', { name: 'Империя', exact: true }).click(); await ready();
  await page.goBack(); await page.locator('.cg-command').waitFor();
  await page.goBack(); await page.locator('#zone-panel-games').waitFor();
  await go('/manager?tab=clubs&source=legacy#inventory'); await ready();
  assert.equal(new URL(page.url()).searchParams.get('estate'), 'clubs');
  assert.equal(new URL(page.url()).searchParams.get('source'), 'legacy');
  assert.equal(new URL(page.url()).hash, '#inventory');
  assert.equal(await page.locator('.manager-tabs [aria-selected=true]').innerText(), 'Клубы');
  await go('/play');
  await page.locator('.hp-cases').waitFor();
  assert.notEqual(await page.locator('.hp-cases').evaluate(el => getComputedStyle(el, '::after').animationName), 'none', 'case vault sheen animates');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.hp-tile').first().evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.equal(await page.locator('.hp-cases').evaluate(el => getComputedStyle(el, '::after').animationName), 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  results.push('PASS hub categories, link destinations, tile geometry, keyboard tabs, URL state, back navigation, case sheen and reduced motion');

  reset(); await page.setViewportSize({ width: 390, height: 844 }); failCatalog = true;
  await go('/manager'); await page.locator('.manager-error').waitFor(); await shot('manager-error');
  failCatalog = false; await page.getByRole('button', { name: 'Повторить', exact: true }).click(); await ready();
  await tab('Арена'); await tile('Ледовая арена ASA').getByRole('button').click();
  loseResponse = true;
  await confirm().evaluate(button => { button.click(); button.click(); });
  await dialog().getByRole('alert').waitFor(); assert.equal(operations.length, 1, 'double-click submits once');
  assert.equal(applied, 1); assert.equal(state.coins, 113000);
  await confirm().click(); await page.locator('.manager-message').waitFor();
  assert.deepEqual(operations[0], operations[1], 'retry uses same id, quote and version');
  assert.equal(applied, 1); assert.equal(state.assets[0].level, 1); assert.equal(state.history.length, 1);
  await tile('Ледовая арена ASA').getByText('Уровень 1 / 5').waitFor();
  assert.equal((await page.locator('.cg-wallet').innerText()).replace(/\s/g, ''), '113000', 'shared club balance updates once');
  await tab('Клубы'); await tile('Торонто Мейпл Лифс').getByRole('button').click();
  await confirm().click(); await dialog().waitFor({ state: 'hidden' });
  assert.equal(state.coins, 98000); assert.equal(state.clubs[1].mine, true);
  assert.notEqual(operations.at(-1).request_id, operations[0].request_id, 'new action has a fresh id');

  await tile('Сибирь').getByRole('button').click();
  const price = dialog().getByLabel('Цена в монетах ASA');
  for (const invalid of ['0', '1.5', '1000001']) {
    await price.fill(invalid); const count = operations.length; await confirm().click();
    await dialog().getByRole('alert').waitFor(); assert.equal(operations.length, count, 'invalid listing stays local');
  }
  await price.fill('25000'); loseResponse = true; await confirm().click();
  await dialog().getByRole('alert').waitFor(); assert.equal(await price.isDisabled(), true);
  const listingAttempt = clone(operations.at(-1)), listingCount = operations.length;
  await confirm().click(); await dialog().waitFor({ state: 'hidden' });
  assert.equal(operations.length, listingCount + 1);
  assert.deepEqual(operations.at(-1), listingAttempt); assert.equal(state.clubs[0].price, 25000);
  await tile('Сибирь').getByRole('button').click();
  await dialog().getByLabel('Цена в монетах ASA').fill('');
  loseResponse = true; await dialog().getByRole('button', { name: 'Снять с продажи', exact: true }).click();
  await dialog().getByRole('alert').waitFor();
  const removal = clone(operations.at(-1)), removalCount = operations.length; assert.equal(removal.price, 0);
  assert.equal(await confirm().innerText(), 'Повторить операцию');
  await confirm().click(); await dialog().waitFor({ state: 'hidden' });
  assert.equal(operations.length, removalCount + 1);
  assert.deepEqual(operations.at(-1), removal, 'lost cancellation response replays original zero-price operation');
  assert.equal(state.clubs[0].listed, false); assert.equal(state.coins, 98000);
  await tab('Моё'); assert.equal(await page.locator('.manager-history > div').count(), 4);
  await shot('manager-after-operations');
  results.push('PASS operations: initial error/retry, double-click lock, purchase/list/cancel lost-response deduplication, validation, balance and history');

  // A focus refresh started before a mutation must not overwrite its newer catalog.
  catalogDelay = true; await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  for (let i = 0; i < 30 && !delayedCatalog; i++) await page.waitForTimeout(20);
  assert.ok(delayedCatalog, 'held catalog request captured');
  await tab('Гараж'); await tile('Спортивный автомобиль').getByRole('button').click(); await confirm().click();
  await dialog().waitFor({ state: 'hidden' });
  await tile('Спортивный автомобиль').getByText('В твоей коллекции').waitFor();
  await delayedCatalog.route.fulfill({ json: delayedCatalog.json }); await page.waitForTimeout(150);
  assert.equal(await tile('Спортивный автомобиль').getByText('В твоей коллекции').count(), 1, 'old refresh cannot undo confirmed purchase');
  results.push('PASS stale catalog response ordering');
  reset(); state.assets.forEach(asset => { asset.level = 0; }); state.clubs.forEach(club => { club.mine = false; });
  await go('/manager'); await page.getByRole('heading', { name: 'Империя начинается с тебя' }).waitFor();
  await page.getByRole('button', { name: 'Построить арену', exact: true }).click();
  assert.equal(await page.getByRole('tab', { name: 'Арена', exact: true }).getAttribute('aria-selected'), 'true');
  await tile('Ледовая арена ASA').waitFor();
  results.push('PASS empty collection call to action');

  reset();
  state.assets = [
    ['arena', 'arena', 'Ледовая арена', 5], ['apartment', 'home', 'Апартаменты', 1],
    ['house', 'home', 'Дом у озера', 1], ['mansion', 'home', 'Особняк Summit', 1],
    ['city-car', 'car', 'City GT', 1], ['sport-car', 'car', 'Ice Sport', 1], ['super-car', 'car', 'Apex R', 1],
  ].map(([key, category, name, max_level]) => ({ key, category, name, max_level, level: 0, price: 100, capacity: null, description: 'Коллекция ASA' }));
  await go('/manager'); await tab('Арена');
  for (let level = 1; level <= 5; level++) {
    const before = applied;
    await tile('Ледовая арена').getByRole('button').click();
    assert.equal(await dialog().locator('.estate-art').getAttribute('data-level'), String(level), 'preview shows quoted next arena level');
    assert.equal(applied, before, 'preview never charges coins');
    await confirm().click(); await dialog().waitFor({ state: 'hidden' });
    await page.waitForFunction(level => document.querySelector('.empire-arena .estate-art')?.getAttribute('data-level') === String(level), level);
    await page.getByText(`Уровень ${level} / 5`, { exact: true }).waitFor();
    await shot(`arena-level-${level}`);
    await layout();
  }
  await tile('Ледовая арена').getByText('Максимальный уровень').waitFor();
  for (const [category, names, keys] of [
    ['Дома', ['Апартаменты', 'Дом у озера', 'Особняк Summit'], ['apartment', 'house', 'mansion']],
    ['Гараж', ['City GT', 'Ice Sport', 'Apex R'], ['city-car', 'sport-car', 'super-car']],
  ]) {
    await tab(category);
    for (let i = 0; i < names.length; i++) {
      await tile(names[i]).getByRole('button').click(); await confirm().click(); await dialog().waitFor({ state: 'hidden' });
      await tile(names[i]).getByText('В твоей коллекции').waitFor();
      const scene = page.locator(`.manager-scene [data-asset="${keys[i]}"]`);
      assert.equal(await scene.getAttribute('data-level'), '1');
      assert.equal(await scene.getAttribute('data-tier'), String(i + 1), 'highest owned model shown immediately');
      await layout();
    }
    await shot(`collection-${category === 'Дома' ? 'homes' : 'cars'}`);
  }
  await tab('Моё'); await shot('empire-complete');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.estate-reveal .estate-model').first().evaluate(el => getComputedStyle(el).animationName), 'none');
  await page.reload(); await ready();
  assert.equal(await page.locator('.manager-scene [data-asset="arena"]').getAttribute('data-level'), '5');
  assert.equal(await page.locator('.manager-scene [data-asset="mansion"]').getAttribute('data-tier'), '3');
  assert.equal(await page.locator('.manager-scene [data-asset="super-car"]').getAttribute('data-tier'), '3');
  results.push('PASS estate artwork: 5 confirmed arena levels, all 3 homes and cars, quoted previews, live city changes, reload and reduced motion');
  reset(); await go('/manager'); await tab('Арена');
  await tile('Ледовая арена ASA').getByRole('button').click();
  failCatalog = true;
  await confirm().click(); await dialog().waitFor({ state: 'hidden' });
  await page.locator('.manager-error').waitFor();
  assert.equal(await page.locator('.empire-arena .estate-art').getAttribute('data-level'), '1', 'receipt updates artwork even when the catalog refresh fails');
  assert.equal(await tile('Ледовая арена ASA').getByRole('button').isDisabled(), true, 'stale upgrade quote cannot be submitted');
  failCatalog = false; await page.getByRole('button', { name: 'Повторить', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('.manager-error'));
  assert.equal(await tile('Ледовая арена ASA').getByRole('button').isDisabled(), false);
  assert.equal(applied, 1, 'catalog retry never purchases again');
  results.push('PASS confirmed receipt stays visible during failed catalog refresh; next purchase waits for refreshed quote');
  assert.deepEqual(unexpected, [], 'only expected mocked API endpoints');
  assert.deepEqual(errors, [], 'no page exceptions');
  results.push('Mode: full App');
  fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ results, errors, unexpected }, null, 2));
  console.log(results.join('\n')); console.log(`Screenshots: ${output}`);
})().catch(async error => {
  console.error(error); console.error({ errors, unexpected });
  if (page) await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => {});
  process.exitCode = 1;
}).finally(async () => { await browser?.close(); });
