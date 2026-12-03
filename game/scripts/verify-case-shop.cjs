/* Local-only shop flow. Every authenticated request is intercepted. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = (process.env.BASE_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/case-shop');
fs.mkdirSync(out, { recursive: true });
let browser;

(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [], calls = [], receipts = new Map();
  let coins = 2000, inventory = { ice: 1, power: 0, legend: 0 }, loseResponse = true, appliedBuys = 0, appliedOpens = 0;
  let rejectPurchase = false, failCatalog = false, rejectAuth = false, holdNextCatalog = false, heldCatalog, heldOpening;
  const products = () => ['ice', 'power', 'legend'].map((key, i) => ({ key, name: key.toUpperCase() + ' кейс', description: ['Быстрый старт и шанс усилить баланс', 'Больше редких и эпических дропов', 'Максимальный шанс на крупный джекпот'][i], price: [250, 600, 1200][i], accent: ['cyan', 'violet', 'gold'][i], inventory: inventory[key], min_prize: [50, 100, 300][i], max_prize: [1500, 3000, 5000][i] }));
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (!['fetch', 'xhr'].includes(req.resourceType())) return route.continue();
    const ok = value => route.fulfill({ json: value });
    if (url.pathname === '/api/me') return ok({ tg_id: 1, profile_name: 'Тестовый атлет', total_xp: 900, social_xp: 900, workout_xp: 0, coins, streak_days: 4, achievements: [], current_rank: 'Новичок' });
    if (url.pathname === '/api/ranks') return ok([{ name: 'Новичок', xp_required: 0 }]);
    if (url.pathname === '/api/economy') return ok({ crystals: { available: false, balance: null } });
    if (url.pathname === '/api/cases/status') return ok({ can_open_daily: false, daily_opened: false, gift_case_available: false, streak_case_7_available: false, streak_case_14_available: false, streak_case_30_available: false, pity_counter: 0, checkin_done: false, question_done: false, bonus_case_opens: 0, routine_pct: 20, routine_unlock_pct: 50 });
    if (url.pathname === '/api/cases/shop' && req.method() === 'GET') {
      if (holdNextCatalog) { holdNextCatalog = false; heldCatalog = route; return; }
      if (failCatalog) return route.fulfill({ status: 503, json: { detail: 'Каталог временно недоступен' } });
      return ok({ coins, products: products() });
    }
    if (['/api/cases/shop/buy-open', '/api/cases/shop/open'].includes(url.pathname)) {
      const body = req.postDataJSON(); calls.push({ path: url.pathname, body });
      const buying = url.pathname.endsWith('/buy-open');
      if (rejectAuth) return route.fulfill({ status: 401, json: { detail: 'Сессия истекла' } });
      if (rejectPurchase && buying) return route.fulfill({ status: 400, json: { detail: 'Недостаточно монет для покупки кейса' } });
      let response = receipts.get(body.request_id);
      if (!response) {
        if (buying) { coins -= products().find(p => p.key === body.case_key).price; appliedBuys++; }
        else { assert.ok(inventory[body.case_key] > 0); inventory[body.case_key]--; appliedOpens++; }
        coins += 100;
        response = { ok: true, action: buying ? 'buy_open' : 'open', case_key: body.case_key, request_id: body.request_id, prize_key: 'coins_100', prize_tier: 'rare', prize_label: '+100 монет', prize_emoji: '', coins_gained: 100, xp_gained: 0, coins_total: coins, inventory_left: inventory[body.case_key] };
        receipts.set(body.request_id, response);
      }
      if (loseResponse) { loseResponse = false; heldOpening = route; return; }
      return ok(response);
    }
    assert.notEqual(url.pathname, '/api/cases/shop/buy', 'UI must buy AND open atomically');
    return ok([]);
  });
  const ready = async () => {
    await page.locator('.case-product').first().waitFor();
    await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash'));
  };
  const buy = () => page.locator('.case-product').first().getByRole('button', { name: /Купить и открыть/ });
  const finish = async () => {
    await page.getByRole('button', { name: 'Показать результат' }).click();
    await page.getByRole('heading', { name: '+100 монет' }).waitFor();
    await page.getByRole('button', { name: 'Забрать' }).click();
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  };
  await page.goto(base + '/cases?tab=shop'); await ready();
  assert.equal(await page.locator('.case-product').count(), 3);
  assert.equal(await page.locator('.case-product-art .asa-case-artwork').count(), 3);
  const artIds = await page.locator('.asa-case-artwork [id]').evaluateAll(nodes => nodes.map(node => node.id));
  assert.equal(new Set(artIds).size, artIds.length, 'artwork gradients have unique IDs');
  assert.notEqual(await page.locator('.case-product').first().evaluate(el => getComputedStyle(el, '::before').animationName), 'none');
  await buy().evaluate(button => { button.click(); button.click(); });
  await page.locator('.case-opening .asa-case-artwork[data-opened=true]').waitFor();
  await page.waitForTimeout(850);
  const artBox = await page.locator('.case-opening .asa-case-artwork').boundingBox();
  const lidBox = await page.locator('.case-opening .asa-case-artwork__lid').boundingBox();
  assert.ok(lidBox.y >= artBox.y && lidBox.x >= artBox.x && lidBox.x + lidBox.width <= artBox.x + artBox.width, 'opened lid stays inside artwork');
  await page.screenshot({ path: path.join(out, 'opening-390.png'), fullPage: true });
  assert.ok(heldOpening, 'one opening is pending');
  await heldOpening.abort('failed');
  await page.getByRole('button', { name: 'Продолжить открытие' }).waitFor();
  assert.equal(calls.length, 1, 'double click sends one POST');
  assert.equal(await buy().isDisabled(), true, 'unknown outcome blocks another purchase');
  assert.equal(inventory.ice, 1, 'instant opening leaves old inventory untouched');
  await page.reload(); await ready();
  rejectAuth = true;
  await page.getByRole('button', { name: 'Продолжить открытие' }).click();
  await page.getByRole('alert').filter({ hasText: 'Сессия истекла' }).waitFor();
  assert.notEqual(await page.evaluate(() => localStorage.getItem('asa:case-attempt:1')), null, 'auth failure cannot discard an unresolved receipt');
  assert.equal(await buy().isDisabled(), true);
  rejectAuth = false;
  await page.reload(); await ready();
  await page.getByRole('button', { name: 'Продолжить открытие' }).click(); await finish();
  assert.equal(appliedBuys, 1); assert.equal(coins, 1850); assert.equal(calls.length, 3);
  assert.equal(calls[0].body.request_id, calls[1].body.request_id, 'reload retry preserves receipt');
  assert.equal(calls[0].body.request_id, calls[2].body.request_id, 'auth recovery preserves receipt');
  assert.equal(await page.evaluate(() => localStorage.getItem('asa:case-attempt:1')), null);
  failCatalog = true;
  await page.locator('.case-product').first().getByRole('button', { name: /Из инвентаря/ }).click(); await finish();
  assert.equal(appliedOpens, 1); assert.equal(inventory.ice, 0); assert.equal(coins, 1950);
  assert.equal(await page.getByRole('button', { name: /Из инвентаря/ }).count(), 0, 'receipt updates inventory even when refresh fails');
  failCatalog = false;
  await page.getByRole('button', { name: 'Обновить магазин' }).click();
  await page.waitForFunction(() => !document.querySelector('.error-box'));

  rejectPurchase = true;
  await buy().click(); await page.getByRole('alert').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('asa:case-attempt:1')), null, 'confirmed rejection releases attempt');
  assert.equal(await page.getByRole('button', { name: 'Продолжить открытие' }).count(), 0);

  await page.evaluate(() => localStorage.setItem('asa:case-attempt:1', JSON.stringify({ kind: 'buy_open', key: 'ice', requestId: crypto.randomUUID() })));
  holdNextCatalog = true;
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash'));
  await page.getByRole('button', { name: 'Продолжить открытие' }).click();
  await page.getByRole('alert').filter({ hasText: 'Недостаточно монет' }).waitFor();
  await page.waitForFunction(() => document.querySelector('.case-buy') && !document.querySelector('.case-buy').disabled);
  assert.ok(heldCatalog);
  await heldCatalog.fulfill({ json: { coins: 1, products: products() } });
  await page.waitForTimeout(100);
  assert.ok((await page.locator('.case-balance').innerText()).replace(/\s/g, '').includes(String(coins)), 'invalidated catalog cannot overwrite balance');
  rejectPurchase = false; failCatalog = true;
  await buy().click(); await finish(); await page.getByRole('alert').waitFor();
  assert.ok((await page.locator('.case-balance').innerText()).replace(/\s/g, '').includes(String(coins)), 'receipt updates balance even if catalog refresh fails');
  failCatalog = false;
  await page.getByRole('button', { name: 'Обновить магазин' }).click();
  await page.waitForFunction(() => !document.querySelector('.error-box'));

  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + '/cases?tab=shop'); await ready();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const violations = await page.locator('.case-product').evaluateAll(items => items.flatMap(item => {
      const box = item.getBoundingClientRect();
      return [...item.querySelectorAll('button, h3, p, small')].filter(el => {
        const r = el.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1 || el.scrollWidth > el.clientWidth + 2;
      }).map(el => el.textContent);
    }));
    assert.deepEqual(violations, [], `product text stays inside at ${width}px`);
    await page.screenshot({ path: path.join(out, `shop-${width}.png`), fullPage: true });
  }
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await ready();
  assert.equal(await page.locator('.case-product').first().evaluate(el => getComputedStyle(el, '::before').animationName), 'none');
  assert.equal(await page.locator('.case-product-art svg').first().evaluate(el => el.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length), 0);
  assert.deepEqual(errors, []);
  console.log(`PASS: instant opening, double click, lost response + reload/auth recovery, stale catalog race, inventory, rejected purchase, refresh failure, artwork, 4 viewports, reduced motion. ${out}`);
  await browser.close();
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode = 1; });
