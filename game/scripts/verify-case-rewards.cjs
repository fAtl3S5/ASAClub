/* Real server odds + mocked authenticated responses; no live accounts or purchases. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:5177';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const backend = path.resolve(__dirname, '../../backend');
const py = spawnSync(process.env.PYTHON_EXE || 'python', ['-c', 'import asyncio,json; from routers import cases; print(json.dumps({"pools":asyncio.run(cases.case_pools(1)),"products":[cases._public_shop_product(k,v,0) for k,v in cases.CASE_SHOP.items()]}))'], {
  cwd: backend, encoding: 'utf8', env: { ...process.env, PYTHONPATH: backend, DATABASE_URL: 'sqlite+aiosqlite:///:memory:', BOT_TOKEN: '' },
});
assert.equal(py.status, 0, py.stderr);
const fixture = JSON.parse(py.stdout);
const { SQUAD_PLAYERS } = require('./verify-hockey.cjs');
const output = path.resolve(__dirname, '../.visual-check/case-rewards');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    for (const width of [320, 390]) {
      const height = width === 320 ? 568 : 844;
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
      const errors = [], receipts = new Map(); let balance = 10000, grants = 0;
      let crystalBalance = 2, crystalGrants = 0, loseCrystalResponse = true;
      page.on('pageerror', error => { errors.push(error.message); console.error('BROWSER', error.message); });
      await page.route('https://telegram.org/js/**', route => route.fulfill({ body: '', contentType: 'text/javascript' }));
      await page.route('**/api/**', async route => {
        const req = route.request(), endpoint = new URL(req.url()).pathname;
        if (!endpoint.startsWith('/api/')) return route.continue();
        const ok = json => route.fulfill({ json });
        if (endpoint === '/api/me') return ok({ tg_id: 1, coins: balance, profile_name: 'Тестовый атлет', total_xp: 0, achievements: [], current_rank: 'Новичок' });
        if (endpoint === '/api/economy') return ok({ crystals: { available: true, balance: 1 } });
        if (endpoint === '/api/cases/status') return ok({ can_open_daily: false, bonus_case_opens: 0, pity_counter: 0 });
        if (endpoint === '/api/cases/pools') return ok(fixture.pools);
        if (endpoint === '/api/cases/shop') return ok({ coins: balance, products: fixture.products });
        if (endpoint === '/api/hockey/crystals') return ok({ balance: crystalBalance, history: [], season: [0, 0, 0, 1, 3, 10], refill_cost: 2 });
        if (endpoint === '/api/shop-collection' || endpoint === '/api/referral') return ok(null);
        if (endpoint === '/api/cases/crystal/open') {
          const body = req.postDataJSON();
          if (!receipts.has(body.request_id)) {
            assert.ok(crystalBalance >= 2, 'retry must not charge the empty wallet');
            crystalBalance -= 2; crystalGrants++;
            receipts.set(body.request_id, { ok: true, case_key: 'crystal', prize_key: 'coins_300', prize_tier: 'epic',
              prize_label: '+300 монет', prize_emoji: '', coins_gained: 300, xp_gained: 0, coins_total: balance + 300,
              crystals_gained: 0, crystals_total: crystalBalance, card: null, skin: null });
          }
          if (loseCrystalResponse) { loseCrystalResponse = false; return route.fulfill({ status: 503, json: { detail: 'Ответ потерян после выдачи приза' } }); }
          return ok(receipts.get(body.request_id));
        }
        if (endpoint === '/api/cases/shop/buy-open') {
          const body = req.postDataJSON();
          if (receipts.has(body.request_id)) return ok(receipts.get(body.request_id));
          grants++;
          balance -= fixture.products.find(p => p.key === body.case_key).price;
          const legendary = body.case_key === 'legend';
          const p = { ...SQUAD_PLAYERS[0], ovr: 97, full_name_ru: 'Тестовый Чемпион' };
          const result = { ok: true, case_key: body.case_key, prize_key: legendary ? 'card_legendary' : 'crystal_1',
            prize_tier: legendary ? 'legendary' : 'epic', prize_label: legendary ? 'Тестовый Чемпион · 97 OVR' : '+1 кристалл',
            prize_emoji: '', coins_gained: 0, xp_gained: 0, coins_total: balance, crystals_gained: legendary ? 0 : 1,
            crystals_total: 2, inventory_left: 0, card: legendary ? { id: p.id, name: 'Тестовый Чемпион', rating: 97, collection: 'hockey', player: p } : null };
          receipts.set(body.request_id, result); return ok(result);
        }
        return ok([]);
      });
      await page.goto(base + '/cases?tab=shop');
      await page.waitForFunction(() => !document.querySelector('.asa-session-splash, #asa-startup'), null, { timeout: 90000 });
      const products = page.locator('.h7-shop-case');
      await products.first().getByRole('button', { name: /Купить и открыть/ }).waitFor();
      assert.equal(await products.count(), 3);
      const legend = products.nth(2);
      await legend.locator('summary').click();
      assert.match(await legend.innerText(), /0,1%/);
      assert.match(await legend.innerText(), /1.500 монет/);
      assert.equal(await legend.locator('.case-odds li').count(), fixture.pools.legend.length);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');
      await page.screenshot({ path: path.join(output, `odds-${width}.png`), fullPage: true });
      await legend.getByRole('button', { name: /Купить и открыть/ }).evaluate(button => { button.click(); button.click(); });
      await page.locator('.cr5-card-note').waitFor();
      assert.equal(grants, 1, 'double tap cannot grant twice');
      await page.locator('.cr5-card-glyph img').first().waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll('.cr5-card-glyph img')].every(img => img.complete));
      const claim = page.getByRole('button', { name: 'Забрать', exact: true });
      await claim.scrollIntoViewIfNeeded();
      const box = await claim.boundingBox();
      assert.ok(box.height >= 44 && box.y >= 0 && box.y + box.height <= height, 'claim is reachable on small phones');
      const picture = await page.locator('.cr5-card-glyph').boundingBox();
      assert.ok(picture.width > 100 && picture.x >= 0 && picture.x + picture.width <= width, 'real player card fits');
      await page.screenshot({ path: path.join(output, `player-${width}.png`) });
      await claim.click();
      await products.first().getByRole('button', { name: /Купить и открыть/ }).click();
      await page.locator('.case-crystal-amount').waitFor();
      assert.match(await page.locator('.cr5-balance').innerText(), /Кристаллы: 2/);
      await page.screenshot({ path: path.join(output, `crystal-${width}.png`) });
      await claim.click();
      await page.getByRole('tab', { name: 'Мои кейсы' }).click();
      assert.doesNotMatch(await page.locator('.h7-cases').innerText(), /Рутина|Ежедневный|За рутину/);
      await page.goto(base + '/crystals');
      const crystalShop = page.locator('.crystal-case');
      await crystalShop.locator('summary').click();
      assert.match(await crystalShop.innerText(), /0,05%/);
      await crystalShop.getByRole('button', { name: 'Открыть за 2 ◆' }).click();
      await crystalShop.getByRole('button', { name: 'Продолжить открытие' }).waitFor();
      assert.equal(crystalGrants, 1);
      const attempt = await page.evaluate(() => localStorage.getItem('asa:crystal-case:1'));
      assert.ok(attempt);
      await page.reload();
      await page.waitForFunction(() => !document.querySelector('.asa-session-splash, #asa-startup'));
      const resume = page.locator('.crystal-case').getByRole('button', { name: 'Продолжить открытие' });
      await resume.click();
      await page.locator('.cr5-name').filter({ hasText: '+300 монет' }).waitFor();
      assert.equal(crystalGrants, 1, 'reload recovers the same receipt at zero balance');
      assert.equal(await page.evaluate(() => localStorage.getItem('asa:crystal-case:1')), attempt);
      await page.getByRole('button', { name: 'Забрать', exact: true }).click();
      assert.equal(await page.evaluate(() => localStorage.getItem('asa:crystal-case:1')), null);
      assert.equal(await page.locator('.crystal-case').getByRole('button', { name: 'Открыть за 2 ◆' }).isDisabled(), true);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(`PASS ${width}px: exact odds, compensation, actual card, crystal balance, one purchase, no routine; paid crystal case recovers after response loss and reload without a second charge`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
