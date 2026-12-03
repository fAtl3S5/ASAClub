// Offline browser fixtures; persistence and timezone behavior are covered by backend tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(BASE).hostname));
const OUT = path.join(__dirname, '../.visual-check/checkin');
const keys = ['sleep', 'weight', 'height', 'pulse', 'steps', 'feelings', 'recovery', 'mobility'];
const labels = ['Записать сон', 'Записать вес', 'Записать рост', 'Записать пульс', 'Записать шаги', 'Самочувствие', 'Замер восстановления', 'Тест мобильности'];
let browser;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 900 } });
  const errors = [], values = {}, custom = [];
  let failSave = false;
  let failHistory = false, failRead = false, holdSave = false, releaseSave, saveStarted, metricWrites = 0;
  page.on('pageerror', error => errors.push(error.message));
  const snapshot = () => {
    const tasks = keys.map((key, i) => ({ key, label: labels[i], required: true, action: key, confirm: i < 6 ? 'tracker' : 'auto', done: values[key] != null, value: values[key] ?? null }));
    const done = tasks.filter(t => t.done).length;
    tasks.push({ key: 'teeth', label: 'Чистка зубов', confirm: 'manual', done: false });
    return { date: '2026-10-09', msk_time: '08:00', streak: 3, total_tasks: 27, done_tasks: done, pct: Math.round(done / 27 * 100), total_blocks: 2, blocks_done: 0, hidden_items: [], blocks: [
      { key: 'morning', title: 'Утро', state: 'active', total: 9, done_count: done, tasks: [...tasks, ...custom.filter(t => t.block === 'morning').map(t => ({ ...t, value: values[t.key], done: values[t.key] != null }))] },
      { key: 'evening', title: 'Вечер', state: 'active', total: 1, done_count: 0, tasks: [{ key: 'reading', label: 'Чтение', confirm: 'manual', done: false }, ...custom.filter(t => t.block === 'evening').map(t => ({ ...t, value: values[t.key], done: values[t.key] != null }))] },
    ] };
  };
  await page.route('**/*', async route => {
    const url = new URL(route.request().url()), p = url.pathname;
    if (url.origin !== new URL(BASE).origin) return route.abort();
    if (!p.startsWith('/api/')) return route.continue();
    const ok = json => route.fulfill({ json });
    if (p === '/api/me') return ok({ tg_id: 1, age: 22, role: 'student', profile_name: 'Атлет', coins: 100, total_xp: 100, achievements: [] });
    if (p === '/api/health-records/access') return ok({ today: '2026-10-09' });
    if (p === '/api/shop-collection') return ok({ appearance: null });
    if (p === '/api/routine/today' && failRead) return route.fulfill({ status: 503, json: { detail: 'Рутина временно недоступна' } });
    if (p === '/api/routine/today' || p === '/api/routine/reorder') return ok(snapshot());
    if (p === '/api/routine/item/hide') return route.fulfill({ status: 503, json: { detail: 'Не удалось скрыть пункт' } });
    if (p === '/api/routine/custom') {
      const body = route.request().postDataJSON(), id = custom.length + 1, key = `custom_${id}`;
      custom.push({ ...body, key, custom_id: id, custom: true, confirm: body.kind === 'manual' ? 'manual' : 'tracker', action: key });
      return ok({ ok: true, id });
    }
    if (p.startsWith('/api/routine/custom/') && route.request().method() === 'PATCH') {
      Object.assign(custom.find(t => t.custom_id === Number(p.split('/').pop())), route.request().postDataJSON());
      return ok({ ok: true });
    }
    if (p.startsWith('/api/routine/metric-history/')) {
      if (failHistory) return route.fulfill({ status: 503, json: { detail: 'История недоступна' } });
      const key = p.split('/').pop();
      return ok(values[key] == null ? [] : [{ date: '2026-10-09', value: values[key] }]);
    }
    if (p === '/api/routine/metric') {
      metricWrites++;
      if (holdSave) await new Promise(resolve => { releaseSave = resolve; saveStarted(); });
      if (failSave) return route.fulfill({ status: 503, json: { detail: 'Не удалось сохранить' } });
      const body = route.request().postDataJSON();
      values[body.metric] = body.value;
      return ok({ ok: true, ...snapshot() });
    }
    if (p === '/api/measurements/recovery' && route.request().method() === 'POST') {
      values.recovery = 82;
      return ok({ ok: true, score: 82, verdict: 'Результат теста', flags: [], xp_gained: 10, coins_gained: 10 });
    }
    if (p === '/api/measurements/mobility' && route.request().method() === 'POST') {
      values.mobility = 66.7;
      return ok({ ok: true, score_100: 66.7, total: 14, category: 'Результат теста', asymmetry: false });
    }
    return ok([]);
  });
  const task = key => page.locator(`[data-task-key="${key}"]`);
  await page.goto(BASE + '/routine');
  await page.locator('.ip-task').first().waitFor();
  await page.locator('#asa-startup').waitFor({ state: 'detached' });
  await page.locator('.asa-session-splash').waitFor({ state: 'detached' });
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.deepEqual(await page.locator('[data-required="true"]').evaluateAll(nodes => nodes.map(n => n.dataset.taskKey)), keys);
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.screenshot({ path: path.join(OUT, `routine-${width}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole('button', { name: 'Настроить рутину' }).click();
  assert.equal(await page.locator('[data-required="true"] .ip-task-order, [data-required="true"] .ip-icon-button').count(), 0);
  assert.ok(await task('teeth').getByRole('button', { name: 'Поднять пункт' }).isDisabled());
  await task('teeth').getByRole('button', { name: 'Скрыть пункт' }).click();
  await page.getByRole('alert').filter({ hasText: 'Не удалось скрыть пункт' }).waitFor();
  assert.ok(await task('teeth').isVisible(), 'Failed layout write keeps the existing task');
  failRead = true;
  await page.getByRole('button', { name: 'Обновить рутину' }).click();
  await page.getByRole('alert').filter({ hasText: 'Рутина временно недоступна' }).waitFor();
  assert.ok(await task('teeth').isVisible(), 'Failed refresh preserves last known routine');
  failRead = false;
  await page.getByRole('button', { name: 'Обновить рутину' }).click();
  await page.getByRole('alert').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Готово', exact: true }).click();
  await page.getByRole('button', { name: 'Начать чек-ин', exact: false }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Сколько часов ты спал?' }).inputValue(), '', 'No invented measurement defaults');
  assert.ok(await page.getByRole('button', { name: 'Сохранить и продолжить', exact: true }).isDisabled());
  await page.getByLabel('Лёг спать', { exact: true }).fill('23:00');
  await page.getByLabel('Проснулся', { exact: true }).fill('23:00');
  assert.equal(await page.getByRole('textbox', { name: 'Сколько часов ты спал?' }).inputValue(), '0', 'Equal times are not a 24-hour sleep');
  await page.getByLabel('Проснулся', { exact: true }).fill('07:15');
  assert.equal(await page.getByRole('textbox', { name: 'Сколько часов ты спал?' }).inputValue(), '8.25');
  await page.getByRole('textbox', { name: 'Сколько часов ты спал?' }).fill('8');
  await page.getByRole('button', { name: 'Сохранить и продолжить', exact: true }).click();
  await page.getByRole('textbox', { name: 'Твой вес сегодня' }).waitFor();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.getByRole('button', { name: 'Добавить свой пункт', exact: true }).click();
  await page.getByLabel('Название', { exact: true }).fill('Пробежка');
  await page.getByRole('button', { name: 'Число', exact: true }).click();
  await page.getByLabel('Единица измерения').fill('км');
  await page.screenshot({ path: path.join(OUT, 'personal-parameter-390.png') });
  await page.getByRole('button', { name: 'Сохранить пункт' }).click();
  await page.locator('.routine-item-editor').waitFor({ state: 'detached' });
  await task('custom_1').locator('.ip-task').click();
  await page.getByRole('textbox', { name: 'Пробежка', exact: true }).fill('2.125');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await task('custom_1').getByText('Записано: 2.125 км', { exact: true }).waitFor();
  await task('custom_1').locator('.ip-task').click();
  assert.equal(await page.getByRole('textbox', { name: 'Пробежка', exact: true }).inputValue(), '2.125', 'Opening a saved metric preserves precision');
  await page.locator('.routine-measure-history > summary').click();
  await page.locator('.routine-measure-history .fs-records > summary').click();
  await page.locator('.routine-measure-history td').getByText('2,125', { exact: true }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.locator('.routine-measure-dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.screenshot({ path: path.join(OUT, `measurement-history-${width}.png`) });
  }
  await page.keyboard.press('Escape');
  await page.locator('.routine-measure-dialog').waitFor({ state: 'detached' });
  assert.ok(await task('custom_1').locator('.ip-task').evaluate(el => el === document.activeElement), 'Dialog restores focus');
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole('button', { name: 'Настроить рутину' }).click();
  await page.getByRole('button', { name: 'Изменить пункт «Пробежка»' }).click();
  await page.getByLabel('Название', { exact: true }).fill('Вечерний бег');
  await page.getByLabel('Часть дня', { exact: true }).selectOption('evening');
  await page.getByRole('button', { name: 'Сохранить пункт' }).click();
  await page.locator('.routine-item-editor').waitFor({ state: 'detached' });
  await task('custom_1').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Готово', exact: true }).click();
  await page.getByRole('button', { name: /^Вечерняя/ }).click();
  await task('custom_1').getByText('Вечерний бег', { exact: true }).waitFor();
  await page.getByRole('button', { name: /^Утренняя/ }).click();
  failHistory = true;
  await task('steps').locator('.ip-task').click();
  await page.getByRole('alert').filter({ hasText: 'История замеров недоступна' }).waitFor();
  await page.getByRole('textbox', { name: 'Шаги за вчера' }).fill('1234');
  failHistory = false;
  await page.getByRole('button', { name: 'Повторить', exact: true }).click();
  await page.getByText('Первый замер', { exact: true }).waitFor();
  assert.equal(await page.getByRole('textbox', { name: 'Шаги за вчера' }).inputValue(), '1234', 'History retry does not replace typed input');
  await page.keyboard.press('Escape');
  await task('feelings').locator('.ip-task').click();
  await page.setViewportSize({ width: 320, height: 700 });
  assert.equal(await page.locator('.routine-measure-scale button').count(), 10);
  await page.getByRole('button', { name: '7', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: '7', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.ok(await page.locator('.routine-measure-dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.screenshot({ path: path.join(OUT, 'measurement-scale-320.png') });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 900 });
  await task('weight').locator('.ip-task').click();
  const input = page.getByRole('textbox', { name: 'Твой вес сегодня' });
  await input.fill('');
  assert.ok(await page.getByRole('button', { name: 'Сохранить', exact: true }).isDisabled());
  await input.fill('82abc');
  assert.ok(await page.getByRole('button', { name: 'Сохранить', exact: true }).isDisabled());
  await input.fill('82,4');
  failSave = true;
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await page.getByText('Не удалось сохранить', { exact: true }).waitFor();
  assert.equal(values.weight, undefined);
  failSave = false;
  holdSave = true;
  const started = new Promise(resolve => { saveStarted = resolve; });
  const writesBefore = metricWrites;
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await started;
  assert.ok(await page.getByRole('button', { name: 'Закрыть', exact: true }).isDisabled());
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('.routine-measure-dialog').isVisible(), 'Cannot dismiss pending save');
  await page.locator('.routine-measure-dialog form').evaluate(form => form.requestSubmit());
  assert.equal(metricWrites, writesBefore + 1, 'Duplicate submit is ignored');
  releaseSave(); holdSave = false;
  await page.locator('.routine-measure-dialog').waitFor({ state: 'detached' });
  assert.equal(values.weight, 82.4);
  assert.equal(await task('weight').locator('.ip-task').getAttribute('aria-pressed'), 'true');
  await page.reload();
  await task('weight').getByText('Записано: 82.4 кг', { exact: true }).waitFor();
  await task('mobility').locator('.ip-task').click();
  await page.locator('.mobility-tests select').first().waitFor();   // the screen loads on demand
  for (const select of await page.locator('.mobility-tests select').all()) await select.selectOption('2');
  await page.getByRole('button', { name: 'Получить результат', exact: true }).click();
  await page.getByRole('button', { name: 'Вернуться к рутине', exact: true }).click();
  await task('mobility').getByText(/Результат: 66.7\/100/).waitFor();
  await task('recovery').locator('.ip-task').click();
  for (const [name, value] of Object.entries({ morning_pulse:60, norm_pulse:62, wellbeing:7, pulse_before_genchi:60, pulse_after_genchi:65, genchi_sec:30, bolt_sec:30 })) await page.locator('[name="'+name+'"]').fill(String(value));
  await page.getByRole('button', { name: 'Рассчитать и сохранить', exact: true }).click();
  await page.getByRole('button', { name: 'Вернуться к рутине', exact: true }).click();
  await task('recovery').getByText(/Результат: 82\/100/).waitFor();
  await page.getByRole('button', { name: /^Вечерняя/ }).click();
  assert.equal(await page.locator('[data-required="true"]').count(), 0);
  await page.getByRole('button', { name: /^Утренняя/ }).click();
  assert.equal(await page.locator('[data-required="true"]').count(), 8);
  await page.locator('.routine-stats-link').click();
  await page.waitForURL(/\/form$/);
  await page.locator('[data-metric="weight"] .fs-value').getByText('82,4', { exact: false }).waitFor();
  assert.equal(await page.locator('.fs-line:not(.fs-line--empty)').count(), 4);
  assert.equal(await page.locator('.fs-line--empty').count(), 4);
  assert.deepEqual(errors, []);
  console.log('PASS: 8 required tasks; guided check-in; layout/read/history/save failures and retry; decimal precision; sleep calculation; pending-save guard; focus restore; all-time form; 320-1440px layouts.');
  await browser.close();
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode = 1; });
