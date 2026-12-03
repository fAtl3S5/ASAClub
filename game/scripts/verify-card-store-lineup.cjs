// Real UI at phone sizes, with in-memory account fixtures only. No live purchases.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow, SQUAD_PLAYERS } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL.replace(/\/$/, '');
const out = path.join(__dirname, '../.visual-check/card-store-lineup');
fs.mkdirSync(out, { recursive: true });
const slots = SQUAD_PLAYERS.map((player, i) => ({ player, slot: i < 12 ? `F${i + 1}` : i < 18 ? `D${i - 11}` : i < 20 ? `G${i - 17}` : 'RES' }));
const top = { ...SQUAD_PLAYERS[0], id: 'qa-star-95', latin_name: 'Superstar One', owned: false, ovr: 95, price: 80000, price_crystals: 3 };
const second = { ...top, id: 'qa-star-99', latin_name: 'Superstar Two', ovr: 99, price: 100000, price_crystals: 5 };
const third = { ...top, id: 'qa-star-97', latin_name: 'Superstar Three', ovr: 97, price: 90000, price_crystals: 4 };

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const results = [];
  try {
    for (const [width, height] of [[320, 568], [390, 844]]) {
      process.env.VIEW_H = String(height);
      const { page, context, st, errors } = await openHub(browser, { width, tab: 'squad', slots, coins: 90000, crystals: 5, catalog: [top, second, third, ...SQUAD_PLAYERS] });
      try {
        await page.locator('.p7s-rink .p7s-slot').first().waitFor();
        const allFit = () => page.locator('.p7s-rink').evaluate(rink => {
          const r = rink.getBoundingClientRect();
          return [...rink.querySelectorAll('.p7s-slot')].every(slot => {
            const b = slot.getBoundingClientRect(), n = slot.querySelector('.p7s-name').getBoundingClientRect();
            return b.left >= r.left && b.right <= r.right && b.bottom <= r.bottom - 10 && n.bottom <= b.bottom - 2 && b.height >= 44;
          });
        });
        assert.ok(await allFit(), 'Every card, including goalie surname, fits inside ice and frame');
        const goalie = page.locator('.p7s-slot').filter({ has: page.locator('.p7s-photo.g') });
        await goalie.scrollIntoViewIfNeeded();
        await goalie.click();
        assert.equal(await goalie.getAttribute('aria-pressed'), 'true');
        const switcher = page.getByRole('button', { name: /Основной вратарь.*сменить/ });
        assert.ok(await switcher.evaluate(el => !el.closest('.p7s-rink')), 'Goalie switch has its own row');
        await switcher.click();
        await page.getByRole('button', { name: /Запасной вратарь.*сменить/ }).waitFor();
        assert.ok(await allFit(), 'Backup goalie also fits');
        assert.equal(await hOverflow(page), 0);
        await page.locator('.p7s-board').screenshot({ path: path.join(out, `lineup-${width}.png`) });
        await page.goto(`${base}/cardgame?tab=shop&store=players`);
        const card = page.getByRole('button', { name: /^Superstar One,/ });
        await card.waitFor();
        assert.match(await card.innerText(), /80\s*000/);
        assert.match(await card.innerText(), /или\s*3/);
        await page.screenshot({ path: path.join(out, `store-${width}.png`), fullPage: true });
        await card.click();
        const dialog = page.getByRole('dialog');
        const buy = dialog.getByRole('button', { name: /Купить за 80\s*000/ });
        let calls = 0;
        await context.route('**/api/hockey/buy/qa-star-95', async route => {
          calls += 1;
          if (calls === 1) {
            await new Promise(resolve => setTimeout(resolve, 200));
            return route.fulfill({ status: 503, json: { detail: 'Покупка временно недоступна. Попробуйте ещё раз.' } });
          }
          return route.fallback();
        });
        await buy.evaluate(button => { button.click(); button.click(); });
        await dialog.getByRole('alert').filter({ hasText: 'Покупка временно недоступна' }).waitFor();
        assert.equal(calls, 1, 'Repeated taps start one purchase');
        assert.equal(st.coins, 90000, 'Failed purchase takes no coins');
        await buy.click();
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(calls, 2);
        assert.equal(st.coins, 10000, 'Successful retry charges exactly the catalogue price');
        assert.equal(st.crystals, 5, 'Coin purchase keeps crystal wallet intact');
        await page.getByRole('button', { name: /^Superstar Two,/ }).click();
        const expensive = page.getByRole('dialog').getByRole('button', { name: /Купить за 100\s*000/ });
        assert.equal(await expensive.isDisabled(), true, 'Insufficient balance disables purchase');
        const gems = page.getByRole('dialog').getByRole('button', { name: 'Купить за 5 кристаллов' });
        assert.equal(await gems.isEnabled(), true, 'Crystal alternative works without enough coins');
        await gems.scrollIntoViewIfNeeded();
        assert.ok(await gems.evaluate(el => { const r = el.getBoundingClientRect(); return r.bottom <= innerHeight && r.height >= 44 && r.right <= innerWidth; }), 'Crystal purchase fits phone viewport');
        await page.screenshot({ path: path.join(out, `currency-choice-${width}.png`) });
        let crystalCalls = 0;
        await context.route('**/api/hockey/buy/qa-star-99', async route => {
          crystalCalls += 1;
          assert.equal(route.request().postDataJSON().currency, 'crystals');
          await new Promise(resolve => setTimeout(resolve, 150));
          // Simulate successful commit followed by a lost response: ownership read must recover it.
          st.crystals -= 5; st.bought.add(second.id);
          return route.fulfill({ status: 502, json: { detail: 'Ответ сервера потерян' } });
        });
        await gems.evaluate(button => { button.click(); button.click(); });
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        assert.equal(crystalCalls, 1, 'Double tap and lost response do not make a second mutation');
        assert.equal(st.crystals, 0);
        assert.equal(st.coins, 10000, 'Crystal purchase keeps coin wallet intact');
        await page.getByRole('button', { name: /^Superstar Three,/ }).click();
        assert.equal(await page.getByRole('dialog').getByRole('button', { name: /Купить за 90\s*000/ }).isDisabled(), true);
        assert.equal(await page.getByRole('dialog').getByRole('button', { name: 'Купить за 4 кристалла' }).isDisabled(), true);
        assert.match(await page.getByRole('dialog').innerText(), /Не хватает 80\s*000 ₳ или 4 крист/);
        assert.equal(await hOverflow(page), 0);
        assert.deepEqual(errors, []);
        results.push({ width, height, cardsFit: true, goalieSelectable: true, retry: true, chargedOnce: true, insufficientFunds: true, alternateCurrency: true, lostResponseRecovery: true });
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
})().catch(error => { console.error(error); process.exitCode = 1; });
