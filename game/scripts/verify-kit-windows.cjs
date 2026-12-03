// Focused mobile regression for equipment windows. Every account request is mocked.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const { validateDesign } = require('./verify-illustrated-kit.cjs');
const base = process.env.BASE_URL;
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/kit-windows');
fs.mkdirSync(out, { recursive: true });
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '../.visual-check/manager-locker-fixture.json'), 'utf8'));
const host = '.lk-kit-preview[data-renderer="3d"]';

async function bounds(page, label) {
  const result = await page.locator('.lk-kit-window').evaluate(el => {
    const panel = el.getBoundingClientRect(), footer = el.querySelector('.lk-dialog-footer').getBoundingClientRect();
    const body = el.querySelector('.lk-dialog-body');
    return { top: panel.top, bottom: panel.bottom, left: panel.left, right: panel.right, footerBottom: footer.bottom,
      height: visualViewport.height, width: innerWidth, overflow: body.scrollWidth - body.clientWidth };
  });
  assert.ok(result.top >= 0 && result.bottom <= result.height + 1 && result.footerBottom <= result.height - 30, `${label}: footer above safe area ${JSON.stringify(result)}`);
  assert.ok(result.left >= 0 && result.right <= result.width && result.overflow <= 1, `${label}: no horizontal overflow`);
  return result;
}

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const results = []; let current;
  try {
    for (const [width, height] of [[320, 568], [390, 844]]) {
      const { context, page, errors } = await openHub(browser, { width, tab: 'squad', reduced: true }); current = page;
      await page.setViewportSize({ width, height });
      const state = structuredClone(fixture), writes = []; state.coins = 50000; state.crystals = 0;
      let failSave = false;
      await context.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--tg-safe-bottom', '34px'));
        Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
      });
      await context.route('**/api/hockey/locker**', async route => {
        const req = route.request();
        if (req.method() === 'GET') return route.fulfill({ json: state });
        const body = req.postDataJSON(), pathname = new URL(req.url()).pathname;
        writes.push({ pathname, body });
        await new Promise(resolve => setTimeout(resolve, pathname.endsWith('/buy-option') ? 800 : 200));
        if (pathname.endsWith('/buy-option')) {
          const option = state.kit_options.find(o => o.id === body.option_id);
          assert.ok(option && !option.owned); option.owned = true;
          state.coins -= option.price; state.crystals -= option.crystals;
          return route.fulfill({ json: { ok: true, owned: true, coins: state.coins, crystals: state.crystals } });
        }
        assert.equal(pathname, '/api/hockey/locker/kit'); validateDesign(body.design, state);
        if (failSave) return route.fulfill({ status: 409, json: { detail: 'Проверка ошибки сохранения' } });
        state.kit = structuredClone(body.design);
        return route.fulfill({ json: { ok: true, kit: state.kit } });
      });
      await page.goto(`${base}/locker?open=kit`);
      await page.waitForFunction(s => document.querySelector(s)?.dataset.status === 'ready', host, { timeout: 60000 });
      assert.equal(await page.getByRole('button', { name: 'Как на образце', exact: true }).count(), 0);
      assert.equal(await page.locator('.lk-sheet .lk-group').count(), 0, 'No inline customization wall');
      const items = page.getByRole('group', { name: 'Элементы формы', exact: true });
      assert.equal(await items.getByRole('button').count(), 7);
      await page.screenshot({ path: path.join(out, `main-${width}.png`) });
      const checked = [];
      for (const rule of state.kit_rules.pieces) {
        const trigger = page.getByRole('button', { name: `Настроить: ${rule.name}`, exact: true });
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: `Настройка: ${rule.name}`, exact: true });
        await dialog.waitFor();
        await page.waitForTimeout(80);
        checked.push({ piece: rule.id, ...await bounds(page, rule.name) });
        assert.equal(await dialog.getByRole('tab').count(), rule.id === 'jersey' ? 4 : 3);
        assert.equal(await dialog.locator('.lk-template').count(), rule.templates.length, `${rule.id}: all server options appear`);
        const addedFree = { jersey: 'chevron', socks: 'double_band', helmet: 'visor', gloves: 'heritage', skates: 'speed', stick: 'tape' }[rule.id];
        if (addedFree) {
          const template = rule.templates.find(t => t.id === addedFree);
          await dialog.getByRole('button', { name: `Шаблон «${template.name}»`, exact: true }).click();
        }
        if (['jersey', 'helmet', 'gloves'].includes(rule.id)) await page.screenshot({ path: path.join(out, `patterns-${rule.id}-${width}.png`) });
        await dialog.getByRole('tab', { name: 'Цвета', exact: true }).click();
        await dialog.getByRole('radiogroup', { name: 'Цвет: Основной', exact: true }).getByRole('radio', { name: 'Зелёный', exact: true }).click();
        await page.waitForFunction(() => document.querySelector('.lk-kit-window [aria-label="Зелёный"]')?.getAttribute('aria-checked') === 'true');
        if (rule.id === 'jersey') {
          await page.screenshot({ path: path.join(out, `colours-${width}.png`) });
          const lockedColor = state.kit_rules.palette.find(c => c.id === 'rose_metal');
          const colorRadio = dialog.getByRole('radio', { name: new RegExp(`^${lockedColor.name}, купить за `) });
          await colorRadio.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(out, `premium-colours-${width}.png`) });
          await colorRadio.click();
          const detail = page.getByRole('dialog', { name: state.kit_options.find(o => o.id === lockedColor.option).name, exact: true });
          await detail.waitFor();
          assert.match(await detail.innerText(), /Не хватает/);
          assert.equal(await detail.getByRole('button', { name: /^Купить за / }).isDisabled(), true);
          assert.equal(await detail.getByRole('button', { name: 'Примерить', exact: true }).isEnabled(), true, 'A color can be tried without funds');
          await page.keyboard.press('Escape');
        }
        await dialog.getByRole('button', { name: 'На игроке', exact: true }).click();
        assert.equal(await page.locator('.lk-kit-window').count(), 0);
        assert.equal(await trigger.evaluate(el => el === document.activeElement), true, 'Focus returns to selected item');
      }
      assert.equal(writes.length, 0, 'Changing options is local until explicit save');
      await page.getByRole('button', { name: 'Настроить: Свитер', exact: true }).click();
      let dialog = page.getByRole('dialog', { name: 'Настройка: Свитер', exact: true });
      await dialog.getByRole('tab', { name: 'Надписи', exact: true }).click();
      await dialog.getByRole('textbox', { name: 'Номер на свитере', exact: true }).fill('87');
      await page.setViewportSize({ width, height: 360 });
      await page.waitForFunction(() => document.querySelector('.lk-kit-window')?.getBoundingClientRect().bottom <= visualViewport.height);
      await page.waitForFunction(() => {
        const input = document.querySelector('.lk-kit-window input[aria-label="Номер на свитере"]');
        const body = input?.closest('.lk-dialog-body');
        if (!input || !body || document.activeElement !== input) return false;
        const field = input.getBoundingClientRect(), viewport = body.getBoundingClientRect();
        return field.top >= viewport.top && field.bottom <= viewport.bottom && input.contains(document.elementFromPoint(field.x + field.width / 2, field.y + field.height / 2));
      });
      const keyboard = await bounds(page, 'Short keyboard viewport');
      await dialog.getByRole('button', { name: 'Сохранить изменения формы', exact: true }).dblclick({ delay: 15 });
      await page.waitForTimeout(400);
      assert.equal(writes.length, 1, 'Double tap saves exactly once'); assert.equal(state.kit.number, 87);
      await page.setViewportSize({ width, height });
      await page.screenshot({ path: path.join(out, `lettering-${width}.png`) });
      await dialog.getByRole('tab', { name: 'Материал', exact: true }).click();
      const premium = state.kit_options.find(o => o.kind === 'finish' && !o.owned);
      const finish = state.kit_rules.finishes.find(f => f.id === premium.ref);
      await page.screenshot({ path: path.join(out, `materials-${width}.png`) });
      const lockedFinish = () => dialog.getByRole('radio', { name: new RegExp(`^${finish.name}, купить за `) });
      await lockedFinish().click();
      assert.equal(await page.locator('.lk-dialog-layer').count(), 2);
      assert.equal(writes.length, 1, 'Opening a paid material never purchases or saves it');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.lk-dialog-layer').count(), 1, 'Escape closes only upper detail window');
      assert.equal(await dialog.isVisible(), true);
      await lockedFinish().click();
      await page.getByRole('dialog', { name: premium.name, exact: true }).getByRole('button', { name: 'Примерить', exact: true }).click();
      assert.equal(await page.locator('.lk-dialog-layer').count(), 0, 'Trying from details reveals the player');
      assert.equal(await page.locator(host).getAttribute('data-active'), 'true');
      await page.getByRole('region', { name: 'Примерка', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Настроить: Свитер', exact: true }).click();
      await dialog.getByRole('tab', { name: 'Материал', exact: true }).click();
      await lockedFinish().click();
      await page.getByRole('dialog', { name: premium.name, exact: true }).getByRole('button', { name: /^Купить за / }).click();
      const focusIsUsable = () => {
        const panel = document.querySelector('.lk-kit-window'), active = document.activeElement;
        return panel?.contains(active) && !active.matches(':disabled') && !active.closest('[inert]');
      };
      await page.waitForFunction(focusIsUsable);
      await page.waitForFunction(() => !document.querySelector('.lk-kit-window fieldset')?.disabled);
      assert.equal(await page.evaluate(focusIsUsable), true, 'Focus survives disabled opener during nested purchase');
      assert.equal(state.kit_options.find(o => o.id === premium.id).owned, true);
      await dialog.getByRole('radio', { name: finish.name, exact: true }).click();
      failSave = true;
      await dialog.getByRole('button', { name: 'Сохранить изменения формы', exact: true }).click();
      await dialog.getByRole('alert').filter({ hasText: 'Проверка ошибки' }).waitFor();
      failSave = false;
      await dialog.getByRole('button', { name: 'Сохранить изменения формы', exact: true }).click();
      await page.waitForTimeout(400);
      assert.equal(state.kit.jersey.finish, finish.id);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.lk-dialog-layer').count(), 0);
      assert.ok(page.url().includes('/locker'));
      assert.deepEqual(errors, []); assert.equal(await hOverflow(page), 0);
      results.push({ width, height, checked, keyboard, writes: writes.length, errors });
      await context.close();
    }
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ ok: true, results }, null, 2));
    console.log(JSON.stringify({ ok: true, widths: results.map(r => r.width), pieces: 14, modalSaveAndPurchases: true, nestedEscape: true, keyboard: true }));
  } catch (error) {
    if (current && !current.isClosed()) await current.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {});
    throw error;
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
