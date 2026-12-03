// Local UI checks with all API/external requests intercepted; no real initiatives.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const out = process.env.SHOT_DIR || path.join(__dirname, '../.visual-check/charity');

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let admin = false, coins = 100, lost = false, fail = false;
    let campaigns = [], entries = [], calls = [];
    const receipts = new Map();
    const fixture = () => ({ id: 1, title: 'Инициатива с проверенным бюджетом', description: 'Получатель и назначение средств: тестовая запись, только для проверки интерфейса.',
      status: 'active', budget_rub: 1000, cap_rub: 1000, rub_per_coin: 10, reserved_rub: 0, paid_rub: 0, coins_total: 0, version: 1, coins_available: 100 });
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (!url.pathname.startsWith('/api/')) return url.origin === base ? route.continue() : route.fulfill({ body: '' });
      const p = url.pathname;
      if (p === '/api/charity/access') return route.fulfill({ json: { user_id: admin ? 1 : 2, is_admin: admin } });
      if (request.method() === 'GET') {
        if (fail) return route.fulfill({ status: 503, json: { detail: 'Временно недоступно' } });
        if (p === '/api/charity') return route.fulfill({ json: { coins, campaigns } });
        const list = p.endsWith('/payments') ? entries.filter(e => e.action === 'payment')
          : p.endsWith('/mine') ? entries.filter(e => e.action === 'contribute') : entries;
        return route.fulfill({ json: { items: list, next_cursor: null } });
      }
      const body = request.postDataJSON();
      calls.push(body);
      if (receipts.has(body.request_id)) return route.fulfill({ json: receipts.get(body.request_id) });
      let c = campaigns[0], action, spent = 0, rubles = 0;
      if (p.endsWith('/contributions')) {
        if (body.expected_version !== c.version) return route.fulfill({ status: 409, json: { detail: 'Условия изменились' } });
        action = 'contribute'; spent = body.coins; rubles = spent * c.rub_per_coin;
        coins -= spent; c.coins_total += spent; c.reserved_rub += rubles; c.version++;
        c.coins_available = Math.floor((c.cap_rub - c.reserved_rub) / c.rub_per_coin);
      } else if (p.endsWith('/payments')) {
        action = 'payment'; rubles = body.amount_rub; c.paid_rub += rubles; c.version++;
      } else if (request.method() === 'PUT') {
        action = 'update'; Object.assign(c, body); c.version++;
      } else {
        action = 'create'; c = { ...fixture(), ...body, id: campaigns.length + 1 }; campaigns.push(c);
      }
      const result = { request_id: body.request_id, action, campaign: { ...c }, coins_spent: spent, amount_rub: rubles, proof_url: body.proof_url || null, balance: coins };
      receipts.set(body.request_id, result);
      entries.unshift({ id: entries.length + 1, campaign_id: c.id, action, coins: spent, amount_rub: rubles,
        proof_url: body.proof_url || null, created_at: '2026-10-06T00:00:00Z', user_id: admin ? 1 : 2, payload: body, result });
      if (lost) { lost = false; return route.abort('failed'); }
      return route.fulfill({ json: result });
    });
    const open = async () => {
      await page.goto(`${base}/scripts/charity-preview.html`);
      await page.getByText(/Ваш баланс:/).waitFor();
    };
    const layout = async () => {
      assert.deepEqual(await page.locator('.charity-section').evaluate(root => [...root.querySelectorAll('*')].filter(el => {
        if (el.closest('dialog:not([open])') || ['OPTION'].includes(el.tagName)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
      }).map(el => el.tagName + '.' + el.className)), []);
    };

    for (const width of [320, 390, 1280]) {
      campaigns = [fixture()]; coins = 100;
      await page.setViewportSize({ width, height: 900 });
      await open();
      assert.equal(await page.getByRole('button', { name: 'Создать инициативу' }).count(), 0);
      await page.getByLabel('Взнос, монет', { exact: true }).fill('10');
      const before = calls.length;
      await page.getByRole('button', { name: 'Поддержать', exact: true }).click();
      await page.getByRole('dialog').waitFor();
      assert.equal(calls.length, before);
      await layout();
      await page.screenshot({ path: path.join(out, `confirm-${width}.png`) });
      await page.getByRole('button', { name: 'Отмена', exact: true }).click();
      assert.equal(calls.length, before);
      await page.getByRole('button', { name: 'Поддержать', exact: true }).click();
      await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
      await page.getByRole('status').filter({ hasText: 'Списано 10 монет' }).waitFor();
      assert.equal(coins, 90); assert.equal(campaigns[0].paid_rub, 0);
      await page.locator('.charity-section').screenshot({ path: path.join(out, `athlete-${width}.png`), style: '.bottom-nav { visibility: hidden; }' });
    }

    campaigns = [fixture()]; coins = 100; lost = true;
    await open();
    await page.getByLabel('Взнос, монет', { exact: true }).fill('7');
    await page.getByRole('button', { name: 'Поддержать', exact: true }).click();
    await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await page.getByRole('button', { name: 'Повторить этот запрос' }).waitFor();
    const uuid = calls.at(-1).request_id;
    await open();
    await page.getByRole('button', { name: 'Повторить этот запрос' }).click();
    await page.getByRole('status').filter({ hasText: 'Списано 7 монет' }).waitFor();
    assert.equal(calls.at(-1).request_id, uuid);
    assert.equal(coins, 93);
    assert.equal(await page.evaluate(() => document.body.dataset.charityChanges), '1');
    await page.getByRole('button', { name: 'Мои взносы', exact: true }).click();
    await page.getByText(/Взнос монет · инициатива/).first().waitFor();

    admin = true;
    await page.setViewportSize({ width: 320, height: 900 });
    await open();
    await page.getByRole('button', { name: 'Создать инициативу' }).click();
    await page.getByLabel('Название', { exact: true }).fill('Новая тестовая инициатива');
    await page.getByLabel('Описание и получатель помощи').fill('Получатель указан только для локальной проверки');
    await page.getByLabel('Бюджет ASA, ₽').fill('500');
    await page.getByLabel('Лимит резерва, ₽').fill('500');
    await page.getByLabel('Рублей бюджета за 1 монету').fill('2');
    await page.getByLabel('Статус', { exact: true }).selectOption('active');
    await layout();
    await page.locator('.charity-editor').screenshot({ path: path.join(out, 'admin-editor-320.png'), style: '.bottom-nav { visibility: hidden; }' });
    await page.getByRole('button', { name: 'Создать инициативу', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Условия инициативы сохранены' }).waitFor();
    assert.equal(campaigns.length, 2);
    const card = page.locator('.charity-campaign').first();
    await card.getByRole('button', { name: 'Настроить', exact: true }).click();
    assert.equal(await page.getByLabel('Рублей бюджета за 1 монету').isDisabled(), true);
    await page.getByRole('button', { name: 'Отмена', exact: true }).click();
    await card.getByRole('button', { name: 'Записать перевод', exact: true }).click();
    await page.getByLabel('Фактически переведено, ₽').fill('40');
    await page.getByLabel('HTTPS-ссылка на подтверждение').fill('https://example.org/test-proof');
    await page.getByRole('button', { name: 'Подтвердить документом' }).click();
    await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Запись о выполненном переводе' }).waitFor();
    assert.equal(campaigns[0].paid_rub, 40);
    await card.getByRole('button', { name: 'Подтверждения переводов' }).click();
    await page.getByRole('link', { name: 'Подтверждение перевода' }).waitFor();
    await card.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Условия инициативы сохранены' }).waitFor();
    assert.equal(campaigns[0].status, 'closed');
    await page.getByRole('button', { name: 'Журнал', exact: true }).click();
    await page.getByText(/Подтверждение перевода · инициатива/).waitFor();
    await layout();

    admin = false; fail = true;
    await page.goto(`${base}/scripts/charity-preview.html`);
    await page.getByRole('alert').filter({ hasText: 'Временно недоступно' }).waitFor();
    fail = false; campaigns = [];
    await page.getByRole('button', { name: 'Обновить инициативы' }).click();
    await page.getByText(/Инициатив пока нет/).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: charity mobile/desktop, confirmation, lost-response retry after reload with same UUID, admin create/edit freeze/payment/proof/close/audit, empty/error states. All API calls mocked.');
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
