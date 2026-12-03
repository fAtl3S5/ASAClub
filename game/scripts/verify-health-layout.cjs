// Health-only regression checks. Every API response is an in-memory fixture.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const measurementLayout = require('./measurement-layout.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/health-layout');
const samples = {
  daily: { sleep_hours: 0, energy: 8, fatigue: 3, mood: 6 },
  cardio: { pulse: 62, hrv: 48.125, source: 'Garmin', method: 'RMSSD', context: 'rest' },
  pain: { region: 'knee', side: 'left', intensity: 0 },
  meal: { name: 'Порция после тренировки', grams: 200, protein: 10, fat: 5, carbs: 20 },
  hydration: { amount_ml: 350 },
  energy: { method: 'katch', sex: 'female', age: 25, height: 175, weight: 70, fat_percent: 20, activity: '1.55' },
  body: { weight_kg: 70, steps: 0, source: 'Apple Health' },
  bodyfat: { method: 'navy', sex: 'female', height: 175, weight: 70, waist: 75, neck: 34, hip: 95 },
  strength: { exercise: 'Присед', method: 'brzycki', weight: 100, reps: 5 },
};
const calculated = {
  meal: { protein_g: 20, fat_g: 10, carbs_g: 40, kcal: 330 },
  energy: { value: 1580, tdee: 2449 },
  bodyfat: { value: 24.5, fat_mass: 17.15, lean_mass: 52.85 },
  strength: { value: 112.5, epley: 116.7, brzycki: 112.5 },
};
const optionLabels = {
  method: { brzycki: 'Brzycki', navy: 'Navy (окружностный метод)', katch: 'Katch–McArdle' },
  region: { knee: 'Колено' },
  side: { left: 'Слева', right: 'Справа', both: 'С обеих сторон' },
  sex: { female: 'Женский' },
  context: { rest: 'В покое' },
  activity: { '1.55': '1,55 — умеренная' },
};
let browser;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(10000);
  const errors = [], records = [];
  let id = 0, holdSave = false, releaseSave;
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin !== new URL(base).origin) return route.fulfill({ body: '' });
    if (!p.startsWith('/api/')) return route.continue();
    const reply = json => route.fulfill({ json });
    if (p === '/api/me') return reply({ tg_id: 1, profile_name: 'Атлет', age: 25 });
    if (p.endsWith('/access')) return reply({ today: '2026-10-18', min_age: 0 });
    if (p === '/api/health-records/calculate') return reply({ result: calculated[req.postDataJSON().data.kind] || {} });
    if (p === '/api/health-records') {
      if (req.method() === 'GET') return reply({ items: records.filter(row => row.data.kind === url.searchParams.get('kind')), truncated: false });
      if (holdSave) await new Promise(resolve => { releaseSave = resolve; });
      const body = req.postDataJSON(), row = { ...body, id: ++id, result: calculated[body.data.kind] || {} };
      records.push(row);
      return reply(row);
    }
    return reply([]);
  });
  const go = async route => {
    await page.goto(base + route);
    await page.locator('.health-workspace').waitFor();
    await page.locator('.asa-session-splash, #asa-startup').waitFor({ state: 'detached' });
    await page.evaluate(() => document.fonts.ready);
  };
  const routeFor = kind => ['bodyfat', 'strength'].includes(kind) ? '/' + kind : '/health/' + kind;
  const fill = async values => {
    for (const [key, value] of Object.entries(values)) {
      const field = page.locator('[name="' + key + '"]');
      if (await field.evaluate(el => el.tagName === 'SELECT')) await field.selectOption(String(value));
      else await field.fill(String(value));
    }
  };
  const tab = name => page.locator('.state-tabs').getByRole('button', { name, exact: true }).click();
  const layout = async () => {
    await measurementLayout(page);
    const issues = await page.locator('.health-workspace').evaluate(root => {
      const issues = [];
      for (const button of root.querySelectorAll('button')) {
        if (!button.checkVisibility()) continue;
        const box = button.getBoundingClientRect();
        if (box.height < 44) issues.push('short target: ' + button.textContent);
        const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          if (!walker.currentNode.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(walker.currentNode);
          for (const text of range.getClientRects()) {
            if (text.left < box.left - 1 || text.right > box.right + 1 || text.top < box.top - 1 || text.bottom > box.bottom + 1)
              issues.push('text outside button: ' + button.textContent);
          }
        }
      }
      const paired = [...root.querySelectorAll('.state-date-sleep input')];
      if (paired.length === 2 && Math.abs(paired[0].getBoundingClientRect().top - paired[1].getBoundingClientRect().top) > 1)
        issues.push('date and sleep inputs misaligned');
      return issues;
    });
    assert.deepEqual(issues, [], page.url());
  };
  const reachable = async locator => {
    await locator.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert.ok(await locator.evaluate(el => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    }), 'target covered by another element: ' + await locator.getAttribute('aria-label'));
  };
  const assertDisplayed = async (container, row) => {
    const displayed = await container.locator('dd').allTextContents();
    for (const [key, value] of Object.entries(row.data)) {
      if (key === 'kind' || key === 'note') continue;
      const text = optionLabels[key]?.[value] ?? String(value);
      assert.ok(displayed.includes(text), key + ' missing from saved display: ' + value);
    }
    const results = await container.locator('.health-results dd').allTextContents();
    for (const value of Object.values(row.result)) assert.ok(results.includes(value.toLocaleString('ru-RU', { maximumFractionDigits: 3 })));
  };
  for (const [width, height] of [[320, 568], [390, 844], [768, 900], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const [kind, values] of Object.entries(samples)) {
      await go(routeFor(kind)); await fill(values); await layout();
      await page.screenshot({ path: path.join(out, kind + '-entry-' + width + '.png') });
      const save = page.getByRole('button', { name: 'Сохранить запись', exact: true });
      await reachable(save); await save.click();
      await page.locator('.state-completion').waitFor(); await layout();
      const savedHeading = await page.locator('.state-saved-heading').boundingBox();
      assert.ok(savedHeading.y >= 0 && savedHeading.y + savedHeading.height < height - 70, 'saved confirmation is in view');
      assert.deepEqual(records.at(-1).data, { kind, note: '', ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, key === 'activity' ? Number(value) : value])) });
      await assertDisplayed(page.locator('.state-completion'), records.at(-1));
      await page.screenshot({ path: path.join(out, kind + '-saved-' + width + '.png') });
      await go(routeFor(kind)); await tab('История');
      const record = page.locator('.health-record').first();
      await record.waitFor(); await assertDisplayed(record, records.at(-1)); await layout();
      await reachable(record.getByRole('button', { name: 'Редактировать запись' }));
      await tab('Динамика'); await page.locator('.state-plot svg').waitFor(); await layout();
      assert.ok(await page.locator('.main-content').evaluate(el => el.scrollTop < 1), 'tab change resets the previous view scroll');
    }
    for (const route of ['/recovery', '/nutrition']) {
      await go(route); await layout();
      await reachable(page.getByRole('button', { name: 'Рассчитать и сохранить', exact: true }));
    }
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await go('/health/pain');
  const targets = page.locator('.pain-map [role=button]');
  assert.equal(await targets.count(), 17, 'three center and seven paired regions always visible');
  const targetBounds = await targets.evaluateAll(nodes => nodes.map(el => {
    const hit = el.querySelector('.pain-hit').getBoundingClientRect();
    return { name: el.getAttribute('aria-label'), x: hit.x + hit.width / 2, y: hit.y + hit.height / 2, radius: hit.width / 2 };
  }));
  for (const [i, a] of targetBounds.entries()) {
    assert.ok(a.radius * 2 >= 24, 'small touch area: ' + a.name);
    for (const b of targetBounds.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.radius + b.radius, 'overlapping pain targets: ' + a.name + ' / ' + b.name);
  }
  for (const target of await targets.all()) {
    const region = await target.getAttribute('data-region'), side = await target.getAttribute('data-side');
    await reachable(target); await target.click();
    assert.equal(await page.locator('[name=region]').inputValue(), region);
    assert.equal(await page.locator('[name=side]').inputValue(), side);
    assert.equal(await target.getAttribute('aria-pressed'), 'true');
    assert.equal(await targets.count(), 17);
  }
  for (const side of ['left', 'right', 'both']) {
    const target = page.locator('.pain-map [data-region=knee][data-side=' + (side === 'both' ? 'left' : side) + ']');
    await reachable(target); await target.focus(); await page.keyboard.press(side === 'right' ? ' ' : 'Enter');
    if (side === 'both') await fill({ side });
    await fill({ intensity: 0 });
    assert.equal(await page.locator('.pain-map .selected').count(), side === 'both' ? 2 : 1);
    const save = page.getByRole('button', { name: 'Сохранить запись', exact: true });
    await reachable(save); holdSave = true; await save.click();
    await page.waitForFunction(() => [...document.querySelectorAll('.pain-map [role=button]')].every(el => el.getAttribute('aria-disabled') === 'true' && el.tabIndex === -1));
    await targets.first().dispatchEvent('click');
    assert.equal(await page.locator('[name=region]').inputValue(), 'knee', 'disabled target cannot change the pending save');
    assert.ok(releaseSave); releaseSave(); holdSave = false;
    await page.locator('.state-completion').waitFor();
    assert.equal(records.at(-1).data.side, side); assert.equal(records.at(-1).data.intensity, 0);
    await assertDisplayed(page.locator('.state-completion'), records.at(-1));
    await go('/health/pain'); await tab('История');
    await assertDisplayed(page.locator('.health-record').first(), records.at(-1));
    await tab('Запись');
  }
  assert.deepEqual(errors, []);
  console.log('PASS: 9 health forms at 320x568/390/768/1440; saved fields/results and reload/history/dynamics; Recovery/Nutrition small-screen actions; button text, target reachability, aligned inputs; all 17 pain targets, no hit overlap, left/right/both keyboard save and reload, disabled state. Offline fixtures.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
