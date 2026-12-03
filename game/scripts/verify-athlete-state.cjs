// Offline contracts for the four athlete-state screens. No live athlete data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const measurementLayout = require('./measurement-layout.cjs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/athlete-state');
let browser;
(async () => {
  fs.mkdirSync(out, { recursive:true });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport:{ width:390, height:900 } });
  page.setDefaultTimeout(10000);
  const errors = [], saves = [], recoverySaves = [];
  let failSave = false, failHistory = false, failDelete = false, empty = false, id = 200;
  let holdSave = false, releaseSave, saveStarted;
  const records = [], recovery = [];
  for (let day = 1; day <= 6; day++) {
    const date = '2026-10-0' + day;
    recovery.unshift({ date, score:55 + day * 4, wellbeing:5 + day % 4 });
    records.push({ id:++id, day:date, data:{ kind:'daily', sleep_hours:6 + day / 3, energy:5 + day % 5, fatigue:7 - day, mood:7 }, result:{} });
    records.push({ id:++id, day:date, data:{ kind:'cardio', source:'WHOOP', method:'RMSSD', context:'sleep', pulse:67 - day, hrv:42 + day * 4 }, result:{} });
    records.push({ id:++id, day:date, data:{ kind:'pain', region:'knee', side:'left', intensity:7 - day, note:'После тренировки' }, result:{} });
  }
  records.push({ id:++id, day:'2026-10-06', data:{ kind:'cardio', source:'WHOOP', method:'SDNN', context:'sleep', hrv:54 }, result:{} });
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', dialog => dialog.accept());
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin !== new URL(base).origin) return route.fulfill({ contentType:'text/javascript', body:'' });
    if (!p.startsWith('/api/')) return route.continue();
    const reply = json => route.fulfill({ json });
    if (p === '/api/me') return reply({ tg_id:1, profile_name:'Атлет', coins:120, total_xp:200 });
    if (p === '/api/economy') return reply({ crystals:{ balance:0 }, royal_pass:{ active:false } });
    if (p === '/api/health-records/access') return reply({ min_age:0, today:'2026-10-09' });
    if (p === '/api/measurements/recovery/history' || p === '/api/health-records' && req.method() === 'GET') {
      if (failHistory) return route.fulfill({ status:503, json:{ detail:'История временно недоступна' } });
      if (p.endsWith('/history')) return reply(empty ? [] : recovery);
      assert.equal(url.searchParams.get('days'), '0', 'Athlete-state history uses all dates');
      return reply({ items:empty ? [] : records.filter(r => r.data.kind === url.searchParams.get('kind')), truncated:false });
    }
    if (p === '/api/measurements/recovery' && req.method() === 'POST') {
      const data = req.postDataJSON(); recoverySaves.push(data);
      if (holdSave) await new Promise(resolve => { releaseSave = resolve; saveStarted(); });
      if (failSave) { failSave = false; return route.fulfill({ status:503, json:{ detail:'Повторите сохранение' } }); }
      recovery.unshift({ date:'2026-10-09', score:82, wellbeing:data.wellbeing });
      return reply({ ok:true, score:82, verdict:'Результат', flags:[] });
    }
    if (p.startsWith('/api/health-records') && ['POST','PUT','DELETE'].includes(req.method())) {
      const key = Number(p.split('/').pop());
      if (req.method() === 'DELETE') {
        if (failDelete) return route.fulfill({ status:503, json:{ detail:'Не удалось удалить запись' } });
        records.splice(records.findIndex(r => r.id === key),1); return reply({ ok:true });
      }
      const body = req.postDataJSON(); saves.push(body);
      if (holdSave) await new Promise(resolve => { releaseSave = resolve; saveStarted(); });
      if (failSave) { failSave = false; return route.fulfill({ status:503, json:{ detail:'Повторите сохранение' } }); }
      const row = { ...body, id:req.method() === 'PUT' ? key : ++id, result:{} };
      if (req.method() === 'PUT') records[records.findIndex(r => r.id === key)] = row; else records.push(row);
      return reply(row);
    }
    return reply([]);
  });
  const go = async kind => {
    await page.goto(base + (kind === 'recovery' ? '/recovery' : '/health/' + kind));
    await page.locator('.state-tabs').waitFor();
    await page.locator('.asa-session-splash, #asa-startup').waitFor({ state:'detached' });
    await page.evaluate(() => document.fonts.ready);
  };
  const tab = name => page.locator('.state-tabs').getByRole('button', { name, exact:true }).click();
  const fill = async values => {
    for (const [key, value] of Object.entries(values)) {
      const el = page.locator('[name="' + key + '"]');
      if (await el.evaluate(node => node.tagName === 'SELECT')) await el.selectOption(String(value)); else await el.fill(String(value));
    }
  };
  const layout = async () => {
    await measurementLayout(page);
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'no horizontal overflow');
    for (const el of await page.locator('.state-tabs button').all()) assert.ok((await el.boundingBox()).height >= 44);
    assert.ok(await page.locator('.ice-backdrop-canvas').evaluate(el => Number(getComputedStyle(el).opacity) <= .3));
    assert.equal(await page.locator('.athlete-state-page .fn-emblem filter').count(),0);
  };
  await page.goto(base + '/functions/state');
  await page.locator('.fc-tool-link').first().waitFor();
  assert.equal(await page.locator('.fc-tool-link').count(),4);
  for (const path of ['/recovery','/health/daily','/health/cardio','/health/pain']) {
    await page.locator(`.fc-tool-link[href="${path}"]`).click();
    await page.locator('.state-tabs').waitFor();
    assert.equal(new URL(page.url()).pathname,path);
    await page.locator('.fn-back').click();
    await page.waitForURL('**/functions/state');
  }
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({ width, height:900 });
    for (const kind of ['recovery','daily','cardio','pain']) {
      await go(kind); await layout();
      await page.screenshot({ path:path.join(out,kind+'-entry-'+width+'.png') });
      await tab('Динамика'); await page.locator('.state-plot svg').waitFor(); await layout();
      await page.screenshot({ path:path.join(out,kind+'-dynamics-'+width+'.png') });
      assert.equal(await page.locator('.state-chart-stats > div').count(),3);
      if (kind === 'cardio') {
        assert.equal(await page.locator('.state-series-option').count(),3,'HRV methods remain separate');
        await page.locator('.state-series-menu summary').click();
        await page.getByRole('button',{ name:/RMSSD/ }).click();
        assert.match(await page.locator('.state-series-menu summary').innerText(),/RMSSD/);
        assert.equal(await page.locator('.state-series-menu').getAttribute('open'),null);
      }
      await page.getByRole('slider',{ name:'Дата на графике' }).fill('0');
      assert.match(await page.getByRole('slider',{ name:'Дата на графике' }).getAttribute('aria-valuetext'),/1 окт/);
      await tab('История'); await page.locator('.health-record').first().waitFor(); await layout();
      await page.screenshot({ path:path.join(out,kind+'-history-'+width+'.png') });
    }
  }
  await page.setViewportSize({ width:390, height:900 });
  await go('daily');
  await fill({ sleep_hours:8, energy:7, fatigue:3, mood:8 });
  await page.getByRole('slider',{ name:'Шкала: Усталость, 1–10' }).fill('4');
  assert.equal(await page.locator('[name="fatigue"]').inputValue(),'4');
  failSave = true;
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await page.getByRole('alert').waitFor();
  assert.equal(await page.locator('[name="energy"]').inputValue(),'7');
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await page.getByRole('status').filter({ hasText:'Запись сохранена' }).waitFor();
  assert.equal(saves[0].request_id,saves[1].request_id,'failed request retries the same identity');
  assert.equal(await page.getByRole('button',{ name:'Сохранить запись', exact:true }).count(),0, 'Saved result replaces the form');
  await page.locator('.state-completion').waitFor();
  await page.screenshot({ path:path.join(out,'daily-saved-390.png') });
  await tab('История');
  await page.getByRole('button',{ name:'Редактировать запись' }).first().click();
  assert.equal(await page.getByRole('button',{ name:'Запись', exact:true }).getAttribute('aria-pressed'),'true');
  await fill({ energy:9 });
  await page.getByRole('button',{ name:'Сохранить изменения', exact:true }).click();
  await page.getByRole('status').filter({ hasText:'Запись сохранена' }).waitFor();
  await tab('История');
  const count = await page.locator('.health-record').count();
  failDelete = true;
  await page.getByRole('button',{ name:'Удалить запись' }).first().click();
  await page.getByRole('alert').filter({ hasText:'Не удалось удалить запись' }).waitFor();
  assert.equal(await page.locator('.health-record').count(),count,'Failed delete preserves history');
  failDelete = false;
  await page.getByRole('button',{ name:'Удалить запись' }).first().click();
  await page.waitForFunction(expected => document.querySelectorAll('.health-record').length === expected,count-1);
  await go('cardio'); await page.getByRole('button',{ name:'WHOOP', exact:true }).click();
  assert.equal(await page.locator('[name="source"]').inputValue(),'WHOOP');
  const beforeEmpty = saves.length;
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await page.getByRole('alert').filter({ hasText:'Внеси пульс или HRV' }).waitFor();
  assert.equal(saves.length,beforeEmpty,'Empty cardio never sent');
  await fill({ hrv:48.125, method:'RMSSD', context:'rest' });
  failSave = true;
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await page.getByRole('alert').filter({ hasText:'Повторите сохранение' }).waitFor();
  assert.equal(await page.locator('[name="hrv"]').inputValue(),'48.125');
  holdSave = true;
  const started = new Promise(resolve => { saveStarted = resolve; });
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await started;
  assert.ok(await page.locator('.state-tabs button').first().isDisabled());
  await page.locator('.health-form').evaluate(form => form.requestSubmit());
  releaseSave(); holdSave = false;
  await page.locator('.state-completion').waitFor();
  assert.equal(saves.length,beforeEmpty+2,'No duplicate submit while saving');
  assert.equal(saves.at(-1).request_id,saves.at(-2).request_id);
  await page.getByRole('button',{ name:'Новая запись', exact:true }).click();
  assert.equal(await page.locator('[name="hrv"]').inputValue(),'','New entry starts blank');
  await fill({ pulse:62, source:'Garmin', context:'rest' });
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await page.locator('.state-completion').waitFor();
  await page.getByRole('button',{ name:'Посмотреть динамику', exact:true }).click();
  await page.locator('.state-trend').waitFor();
  await go('cardio'); await tab('История');
  await page.locator('.health-record dd').getByText('Garmin',{ exact:true }).waitFor();
  await go('pain');
  await page.getByRole('button',{ name:'Колено, слева', exact:true }).focus(); await page.keyboard.press('Enter');
  assert.equal(await page.locator('[name="region"]').inputValue(),'knee');
  await fill({ side:'left' });
  const leftX = await page.locator('.pain-map .selected .pain-marker').getAttribute('cx');
  await fill({ side:'right' });
  assert.notEqual(await page.locator('.pain-map .selected .pain-marker').getAttribute('cx'),leftX);
  await fill({ side:'both', intensity:0 });
  assert.equal(await page.locator('.pain-map .selected .pain-marker').count(),2);
  failSave = true;
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await page.getByRole('alert').filter({ hasText:'Повторите сохранение' }).waitFor();
  assert.equal(await page.locator('[name="intensity"]').inputValue(),'0');
  await page.getByRole('button',{ name:'Сохранить запись', exact:true }).click();
  await page.locator('.state-completion').waitFor();
  assert.equal(saves.at(-1).data.intensity,0);
  await page.screenshot({ path:path.join(out,'pain-saved-390.png') });
  await go('pain'); await tab('История');
  await page.locator('.health-record').filter({ hasText:'С обеих сторон' }).waitFor();
  await page.getByRole('button',{ name:'Редактировать запись' }).first().click();
  await fill({ region:'back', side:'center', intensity:3 });
  await page.getByText('Вид со спины',{ exact:true }).waitFor();
  await tab('История'); await page.getByRole('searchbox').fill('Колено');
  assert.ok(await page.locator('.health-record').count() > 0, 'search accepts translated region labels');
  await go('recovery');
  await page.getByRole('button',{ name:'Рассчитать и сохранить' }).click();
  assert.equal(recoverySaves.length,0,'empty form never sent');
  await fill({ morning_pulse:60, norm_pulse:62, wellbeing:8, genchi_sec:0, bolt_sec:0 });
  await page.getByRole('button',{ name:'Рассчитать и сохранить' }).click();
  assert.equal(recoverySaves.length,0,'both pre/post pulse required');
  await fill({ pulse_before_genchi:62, pulse_after_genchi:65 }); failSave = true;
  await page.getByRole('button',{ name:'Рассчитать и сохранить' }).click(); await page.getByRole('alert').waitFor();
  assert.equal(await page.locator('[name="morning_pulse"]').inputValue(),'60');
  await page.getByRole('button',{ name:'Рассчитать и сохранить' }).click();
  await page.getByRole('meter').waitFor();
  assert.equal(await page.getByRole('meter').getAttribute('aria-valuenow'),'82');
  assert.equal(recoverySaves[1].genchi_sec,0,'zero values remain valid');
  await page.screenshot({ path:path.join(out,'recovery-result-390.png') });
  await page.getByRole('button',{ name:'Новый замер', exact:true }).click();
  assert.equal(await page.locator('[name="morning_pulse"]').inputValue(),'');
  failHistory = true;
  await go('recovery'); await tab('История'); await page.getByRole('alert').waitFor();
  failHistory = false; await page.getByRole('button',{ name:'Повторить загрузку' }).click();
  await page.locator('.health-record').first().waitFor();
  for (const kind of ['daily','cardio','pain']) {
    failHistory = true;
    await go(kind); await tab('История');
    await page.getByRole('alert').filter({ hasText:'История временно недоступна' }).waitFor();
    failHistory = false;
    await page.getByRole('button',{ name:'Повторить загрузку' }).click();
    await page.locator('.health-record').first().waitFor();
    await page.locator('.fn-back').click();
    await page.waitForURL('**/functions/state');
  }
  empty = true;
  for (const kind of ['daily','cardio','pain','recovery']) {
    await go(kind); await tab('Динамика'); await page.getByText('Пока нет динамики',{ exact:true }).waitFor();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: 4 category routes; 48 responsive views; save/edit/delete and retry; duplicate-save guard; pulse-only and HRV-only; all-time history; pain sides and zero; recovery reset; chart dates; errors/empty states. Offline fixtures.');
  await browser.close();
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode=1; });
