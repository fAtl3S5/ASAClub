// Local-only browser checks. Every API request is intercepted; no real purchases.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/shop');
let browser;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [], unexpected = [], writes = [], receipts = new Map();
  page.on('pageerror', error => errors.push(error.message));
  let coins = 10000, freeze = false, pending = null, lostResponse = false, failCatalog = false;
  const appearance = { pack_key: null, theme: null, pet_owned: false, pet_key: null, pet_name: null, pet_equipped: false, pet_last_fed_at: null, pet_next_feed_at: null, pet_can_feed: false, pet_bond_xp: 0, pet_bond_level: 0, pet_level_xp: 0, pet_next_level_xp: 50, pet_mood: null, pet_skin_key: null, pet_accessory_key: null, pet_bowl_key: null };
  const products = ['ice', 'storm', 'aurora'].map((theme, i) => ({ key: 'pack_' + theme, title: theme.toUpperCase(), description: 'Рамка, фон и оформление значка.', kind: 'pack', theme, price_coins: [300,450,600][i], owned: false, equipped: false }));
  [['hockey_robot','Хоккейный робот',750],['polar_bear','Полярный страж',1200],['cyber_husky','Хаски Вольт',950],['snow_owl','Полярная сова',1050],['arctic_fox','Арктическая лиса',900],['goalie_penguin','Пингвин Блок',1000],['orbit_drone','Дрон Пульс',1150],['northern_lynx','Северная рысь',1300]].forEach(([key,title,price_coins]) => products.push({ key, title, description: 'Живой компаньон ASA.', kind: 'pet', theme: null, price_coins, owned: false, equipped: false }));
  [['pet_skin_neon','Раскраска NEON','pet_skin','skin','neon',350],['pet_skin_royal','Раскраска ROYAL','pet_skin','skin','royal',500],['pet_skin_crimson','Раскраска IMPULSE','pet_skin','skin','crimson',650],['pet_accessory_visor','Визор капитана','pet_accessory','accessory','visor',300],['pet_accessory_medal','Медаль чемпиона','pet_accessory','accessory','medal',450],['pet_accessory_captain','Знак капитана','pet_accessory','accessory','captain',550],['pet_bowl_titanium','Миска TITANIUM','pet_bowl','bowl','titanium',250],['pet_bowl_aurora','Миска AURORA','pet_bowl','bowl','aurora',400],['pet_bowl_champion','Миска CHAMPION','pet_bowl','bowl','champion',700]].forEach(([key,title,kind,slot,visual,price_coins]) => products.push({ key, title, description: 'Предмет для выбранного компаньона.', kind, slot, visual, theme: null, price_coins, owned: false, equipped: false }));
  const items = [{ item_key: 'freeze', title: 'Заморозка стрика', price_coins: 100, purchase_type: 'streak_freeze' }, { item_key: 'expert', title: 'Консультация специалиста', price_coins: 50, purchase_type: 'expert' }, { item_key: 'title', title: 'Своя подпись', price_coins: 100, purchase_type: 'title' }].map(item => ({ ...item, menu_kind: 'item', menu_parent: null, link_url: null, action: 'none' }));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    const ok = data => route.fulfill({ json: data });
    if (p.startsWith('/api/')) {
      if (req.method() === 'GET') {
        if (p === '/api/me') return ok({ tg_id: 7, profile_name: 'Алексей Соколов', current_rank: 'Снайпер', coins, total_xp: 12480, streak_days: 17, streak_freeze_active: freeze, profile_cover: null });
        if (p === '/api/ranks') return ok([{ name: 'Снайпер', xp_required: 10000 }]);
        if (p === '/api/economy') return ok({ crystals: { balance: null, available: false }, purchases_enabled: false });
        if (p === '/api/hockey/crystals') return ok({ balance: 7, history: [], refill_cost: 1, season: [] });
        if (p === '/api/shop/items') return failCatalog ? route.fulfill({ status: 503, json: { detail: 'Каталог временно недоступен' } }) : ok(items);
        if (p === '/api/premium/discounts') return ok({ coins, coins_per_100: 1000, step_rub: 100, max_discount_rub: 500, steps: [100,200,300,400,500].map(rub => ({ rub, coins: rub * 10 })), can_request: !pending, pending, active_until: null });
        if (p === '/api/premium/discounts/mine') return ok([{ id: 1, discount_rub: 100, status: 'issued', coins_spent: 1000, promo_code: 'ASA-TEST-ONLY', created_at: '2026-10-06T00:00:00Z' }]);
        if (p === '/api/shop/history') return ok([{ id: 1, item_type: 'streak_freeze', price_paid: 100, purchased_at: '2026-10-06T00:00:00' }]);
        if (p === '/api/shop-collection') return ok({ coins, products, appearance });
        if (p === '/api/shop-collection/pet/leaderboard') return ok(appearance.pet_bond_xp ? [{ rank: 1, user_id: 7, athlete_name: 'Алексей Соколов', pet_key: appearance.pet_key, pet_name: appearance.pet_name, bond_xp: appearance.pet_bond_xp, level: appearance.pet_bond_level }] : []);
        if (p === '/api/charity/access') return ok({ user_id: 7, is_admin: false });
        if (p === '/api/charity') return ok({ coins, campaigns: [] });
        if (p === '/api/charity/mine') return ok({ items: [], next_cursor: null });
      }
      if (req.method() === 'POST') {
        const body = req.postDataJSON() || {}; writes.push({ p, body });
        if (p === '/api/shop/buy/freeze' || p === '/api/shop-collection/buy' || p === '/api/premium/discounts/request') {
          assert.match(body.request_id, /^[a-f0-9-]{36}$/i);
          let result = receipts.get(body.request_id);
          if (!result) {
            if (p.includes('/shop/buy')) { coins -= 100; freeze = true; result = { ok: true, action: 'streak_freeze', coins_left: coins, price_paid: 100 }; }
            else if (p.includes('shop-collection')) { const product = products.find(x => x.key === body.product_key); coins -= product.price_coins; product.owned = true; if (product.kind === 'pet') { appearance.pet_owned = true; appearance.pet_key = appearance.pet_key || product.key; appearance.pet_name = appearance.pet_name || 'Шайба'; appearance.pet_can_feed = true; appearance.pet_bond_level = 1; appearance.pet_mood = 'ждёт внимания'; } result = { request_id: body.request_id, coins, owned: true, appearance }; }
            else { coins -= body.discount_rub * 10; pending = { id: 9, discount_rub: body.discount_rub, coins_spent: body.discount_rub * 10 }; result = { ok: true, id: 9, coins_left: coins }; }
            receipts.set(body.request_id, result);
          }
          if (lostResponse) { lostResponse = false; return route.abort('failed'); }
          return ok(result);
        }
        if (p === '/api/shop-collection/equip') { appearance.pack_key = body.product_key; appearance.theme = body.product_key?.replace('pack_', '') || null; products.filter(x => x.kind === 'pack').forEach(x => x.equipped = x.key === body.product_key); return ok({ appearance }); }
        if (p === '/api/shop-collection/pet') { if ('product_key' in body) appearance.pet_key = body.product_key; if ('name' in body) appearance.pet_name = body.name; if ('equipped' in body) appearance.pet_equipped = body.equipped; products.filter(x => x.kind === 'pet').forEach(x => x.equipped = appearance.pet_equipped && x.key === appearance.pet_key); return ok({ appearance }); }
        if (p === '/api/shop-collection/pet/feed') { appearance.pet_can_feed = false; appearance.pet_bond_xp += 10; appearance.pet_bond_level = 1; appearance.pet_level_xp = appearance.pet_bond_xp; appearance.pet_next_level_xp = 50; appearance.pet_mood = 'рад'; appearance.pet_last_fed_at = '2026-10-13T12:00:00'; appearance.pet_next_feed_at = '2026-10-13T16:00:00'; return ok({ appearance }); }
        if (p === '/api/shop-collection/pet/gear') { appearance['pet_' + body.slot + '_key'] = body.product_key; products.filter(x => x.slot === body.slot).forEach(x => x.equipped = x.key === body.product_key); return ok({ appearance }); }
      }
      unexpected.push(`${req.method()} ${p}`); return route.fulfill({ status: 404, json: { detail: 'Unexpected API' } });
    }
    if (url.origin === new URL(base).origin) return route.continue();
    return route.fulfill({ body: '', contentType: 'text/plain' });
  });
  const go = async suffix => {
    await page.goto(base + '/shop' + suffix);
    await page.getByRole('heading', { name: 'Магазин', exact: true }).waitFor();
    await page.locator('#asa-startup').waitFor({ state: 'detached' });
    await page.locator('.asa-session-splash').waitFor({ state: 'detached' });
  };
  const shot = async name => {
    await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name + ' overflow');
    assert.match(await page.locator('.store-page').evaluate(el => getComputedStyle(el).fontFamily), /Golos Text/, name + ' arena body font');
    assert.equal(await page.locator('.store-tabs button[aria-current]').evaluate(el => getComputedStyle(el).color), 'rgb(255, 255, 255)', name + ' selected tab');
    for (const card of await page.locator('.store-service').all()) {
      assert.ok(await card.evaluate(el => {
        const copy = el.querySelector('div'), price = el.querySelector('button');
        const a = copy.getBoundingClientRect(), b = price.getBoundingClientRect();
        // Compact cards put the price above the copy; they must simply not overlap.
        return copy.scrollWidth <= copy.clientWidth + 1 && (a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top);
      }), name + ' service label and price do not overlap');
      assert.ok(await card.locator('h3').evaluate(el => el.scrollWidth <= el.clientWidth + 1), name + ' full service title fits');
      assert.ok(await card.locator('button').evaluate(el => el.getBoundingClientRect().height >= 44), name + ' price touch target');
    }
    assert.ok(await page.locator('.hr-shop-head').evaluate(el => {
      const title = el.querySelector('h1').getBoundingClientRect(), wallet = el.querySelector('.hr-shop-wallet').getBoundingClientRect();
      return title.right <= wallet.left || title.bottom <= wallet.top;
    }), name + ' store heading and wallet do not overlap');
    if (await page.locator('.store-books').count()) {
      assert.equal(await page.locator('.store-books').evaluate(el => getComputedStyle(el).color), 'rgb(234, 242, 250)', 'readable media label after lazy CSS');
    }
  };
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 860 });
    await go(''); await page.locator('.store-service').first().waitFor(); await shot('store-' + width);
    for (const tab of ['style','pet','good']) { await go('?tab=' + tab); await page.waitForTimeout(250); await shot(tab + '-' + width); }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await go('');
  await page.getByRole('button', { name: 'Заморозка стрика: 100 монет' }).click();
  await page.getByRole('button', { name: 'Подтвердить покупку', exact: true }).click();
  await page.getByText('Стрик защищён на 24 часа.').waitFor();
  assert.equal(coins, 9900); assert.equal(freeze, true);
  await page.getByRole('button', { name: 'Мои покупки', exact: true }).click();
  await page.getByText('ASA-TEST-ONLY').waitFor(); await shot('history'); await page.keyboard.press('Escape');
  // The subscription discount block was removed from the shop on purpose.
  assert.equal(await page.getByRole('button', { name: 'Получить скидку', exact: true }).count(), 0);
  await go('?tab=style');
  await page.locator('.store-product').first().getByRole('button', { name: '300 монет', exact: true }).click();
  lostResponse = true;
  await page.getByRole('button', { name: 'Подтвердить покупку', exact: true }).click();
  await page.getByRole('dialog').getByRole('alert').waitFor();
  assert.equal(coins, 9600);
  await page.getByRole('button', { name: 'Подтвердить покупку', exact: true }).click();
  await page.locator('.store-product').first().getByRole('button', { name: 'Выбрать набор' }).click();
  await page.locator('.store-product').first().getByRole('button', { name: 'Снять', exact: true }).waitFor();
  assert.equal(coins, 9600); assert.equal(appearance.pack_key, 'pack_ice');
  const retryWrites = writes.filter(x => x.p === '/api/shop-collection/buy'); assert.equal(retryWrites[0].body.request_id, retryWrites[1].body.request_id);
  // Full companion purchases, names and all equipment are covered by verify-companion-store.cjs.
  await go('?tab=pet'); await page.locator('.pc-pet-tile').last().waitFor();
  assert.equal(await page.locator('.pc-pet-tile').count(),8);
  assert.equal(await page.locator('canvas').count(),0,'catalog does not start eight renderers');
  await page.locator('.pc-pet-tile').first().click();
  await page.getByRole('dialog').locator('.pc-live .companion-art > svg').waitFor();
  assert.equal(await page.getByRole('dialog').locator('canvas').count(), 0, 'companion detail keeps the lightweight vector preview');
  await page.getByRole('button',{name:'Закрыть',exact:true}).click();
  failCatalog = true; await go(''); await page.getByText('Каталог временно недоступен').waitFor();
  failCatalog = false; await page.getByRole('button', { name: 'Повторить', exact: true }).click(); await page.locator('.store-service').first().waitFor();
  assert.deepEqual(errors, []); assert.deepEqual(unexpected, []);
  console.log(JSON.stringify({ ok: true, viewports: [320,390,1280], tabs: 4, tests: ['freeze','no discount block','promo history','lost-response retry same UUID','pack equip','compact eight-pet catalog','detail vector preview','catalog retry','no overflow','full title and price touch targets','no pageerrors'], writes: writes.length, output: out }));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
