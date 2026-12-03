// Equip every player house and vehicle through the real UI with a local mocked API.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5176';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '..', '.visual-check');
const groups = [
  ['house', 'Дом', [['cottage', 'Коттедж'], ['loft', 'Лофт'], ['villa', 'Вилла'], ['chalet', 'Шале'],
    ['penthouse', 'Пентхаус'], ['cube', 'Дом-куб'], ['mansion', 'Особняк'], ['castle', 'Замок']]],
  ['car', 'Гараж', [['hatch', 'Хэтчбек'], ['sedan', 'Седан'], ['pickup', 'Пикап'], ['suv', 'Внедорожник'],
    ['sports', 'Спорткар'], ['retro', 'Ретро-кабриолет'], ['supercar', 'Суперкар'], ['limo', 'Лимузин'], ['hyper', 'Гиперкар'], ['heli', 'Вертолёт']]],
];

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  try {
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'play', coins: 100000, reduced: true });
    for (const [, , items] of groups) for (const [id] of items) st.cosmeticsOwned.add(id);
    st.equipped.house = 'cottage'; st.equipped.car = 'hatch';
    const data = JSON.parse(fs.readFileSync(path.join(out, 'manager-base-fixture.json'), 'utf8'));
    await context.route('**/api/hockey/base', r => r.fulfill({ json: data }));
    const shaderErrors = [];
    page.on('console', m => { if (m.type() === 'error' && /shader|webgl/i.test(m.text())) shaderErrors.push(m.text()); });
    await page.getByRole('button', { name: /База и раздевалка/ }).click();
    await page.locator('[data-act="open-city"]').click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.warm === '1', null, { timeout: 90000 });
    const results = [];
    for (const [slot, tab, items] of groups) {
      await page.getByRole('navigation', { name: 'Объекты клуба' }).getByRole('button', { name: tab, exact: true }).click();
      for (const [id, name] of items) {
        await page.locator('.hcity-dock [data-act="more"]').click();
        const row = page.locator('.hut-shop-rows li').filter({ has: page.locator('strong', { hasText: new RegExp(`^${name}$`) }) });
        if (st.equipped[slot] !== id) await row.getByRole('button', { name: 'Выбрать', exact: true }).click();
        await row.locator('.hut-shop-state').waitFor();
        assert.equal(st.equipped[slot], id, 'equipped id is saved');
        await page.locator('.hcity-sheet').getByRole('button', { name: 'Закрыть', exact: true }).click();
        await page.waitForFunction(({ slot, id }) => document.querySelector('.hut-campus-canvas')?.dataset.levels.includes(`${slot}:${id}`), { slot, id });
        const geometry = await page.evaluate(slot => {
          const group = window.__campus.scene.children.find(g => g.userData.spot === slot);
          if (!group) return null;
          let meshes = 0, vertices = 0, invalid = 0;
          group.traverse(o => {
            if (!o.isMesh) return; meshes++;
            const pos = o.geometry.getAttribute('position'); vertices += pos?.count || 0;
            if (pos) for (const x of pos.array) if (!Number.isFinite(x)) invalid++;
          });
          return { meshes, vertices, invalid };
        }, slot);
        assert.ok(geometry && geometry.vertices > 0, `${id}: model exists`);
        assert.equal(geometry.invalid, 0, `${id}: finite geometry`);
        results.push({ id, ...geometry });
        if (['castle', 'heli'].includes(id)) await page.screenshot({ path: path.join(out, `property-${id}-in-city.png`) });
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(shaderErrors, []);
    console.log(JSON.stringify({ ok: true, results, errors, shaderErrors }, null, 2));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
