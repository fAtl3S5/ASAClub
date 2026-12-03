// Offline UI persistence fixtures; actual API persistence is covered by Python tests.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(path.join(require('node:os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const layout = require('./measurement-layout.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname,'../.visual-check/nutrition');
let browser;
(async () => {
  fs.mkdirSync(out,{recursive:true});
  browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:390,height:900}});
  page.setDefaultTimeout(10000);
  const errors = [], plans = [], bodies = [];
  const result = {ok:true,goal:'Поддержание',bmr:1780,tdee:2759,target_calories:2759,protein_g:144,fat_g:80,carbs_g:366,water_liters:2.8,
    sample_menu:[{name:'Завтрак после тренировки',calories:600,example:'Овсяная каша, творог и фрукты'}],
    ration:[{name:'Обед',kcal:700,protein:40,fat:20,carbs:90,items:[{product:'Длинное название продукта для проверки переноса текста',grams:200,kcal:300,p:20,f:5,c:15}]}],
    recommendations:['Учитывай состав продуктов.'],recovery_notes:['Сохраняй привычный режим.']};
  let failSave = false, failHistory = false, hold = false, release, started;
  page.on('pageerror',e => errors.push(e.message));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin !== new URL(base).origin) return route.fulfill({body:''});
    if (!p.startsWith('/api/')) return route.continue();
    const reply = json => route.fulfill({json});
    if (p === '/api/me') return reply({tg_id:1,age:25,profile_name:'Атлет'});
    if (p.endsWith('/access')) return reply({today:'2026-10-17',min_age:0});
    if (p === '/api/health-records') return reply({items:[],truncated:false});
    if (p === '/api/measurements/nutrition/history') return failHistory ? route.fulfill({status:503,json:{detail:'История недоступна'}}) : reply(plans);
    if (p === '/api/measurements/nutrition' && req.method() === 'POST') {
      const body = req.postDataJSON(); bodies.push(body);
      if (hold) await new Promise(resolve => { release = resolve; started(); });
      if (failSave) { failSave = false; return route.fulfill({status:503,json:{detail:'Повтори сохранение'}}); }
      if (body.age < 18) return reply({ok:true,mode:'journal',notice:'Доступен дневник питания.'});
      plans.unshift({...result,date:'2026-10-17',weight_kg:body.weight_kg,full:result}); return reply(result);
    }
    return reply([]);
  });
  const go = async route => {
    await page.goto(base + route); await page.locator('.state-tabs').waitFor();
    await page.locator('#asa-startup').waitFor({state:'hidden'});
    await page.locator('.asa-session-splash').waitFor({state:'hidden'});
    await page.evaluate(() => document.fonts.ready);
  };
  const tab = name => page.locator('.state-tabs').getByRole('button',{name,exact:true}).click();
  const fill = async values => { for (const [name,value] of Object.entries(values)) {
    const el = page.locator('[name="'+name+'"]');
    if (await el.evaluate(n => n.tagName === 'SELECT')) await el.selectOption(String(value)); else await el.fill(String(value));
  }};
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900});
    for (const route of ['/health/meal','/health/hydration','/health/energy','/nutrition']) {
      await go(route);
      if (route === '/nutrition') await page.getByText('Тренировки и состав тела',{exact:true}).click();
      if (route.endsWith('energy')) { await fill({method:'katch'}); await page.locator('[name=fat_percent]').waitFor(); }
      await layout(page);
      await page.screenshot({path:path.join(out,route.split('/').pop()+'-'+width+'.png'),fullPage:true});
      await tab('История'); await layout(page);
      await tab('Динамика'); await layout(page);
    }
  }
  await page.setViewportSize({width:320,height:900});
  await go('/nutrition');
  await page.getByRole('button',{name:'Рассчитать и сохранить',exact:true}).click();
  assert.equal(bodies.length,0,'empty form must not save');
  await fill({age:25,height_cm:180,weight_kg:80,allergies:'орехи',restrictions:'без свинины'});
  await page.getByText('Тренировки и состав тела',{exact:true}).click();
  await fill({trainings_per_week:0,body_fat_pct:20,position:'defender'});
  await page.getByLabel('Тренировки на льду',{exact:true}).check();
  failSave = true;
  await page.getByRole('button',{name:'Рассчитать и сохранить',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'Повтори сохранение'}).waitFor();
  assert.equal(await page.locator('[name=allergies]').inputValue(),'орехи');
  hold = true;
  const pending = new Promise(resolve => { started = resolve; });
  await page.getByRole('button',{name:'Рассчитать и сохранить',exact:true}).click(); await pending;
  await page.locator('form').evaluate(form => form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
  assert.equal(bodies.length,2,'duplicate submit blocked');
  release(); hold = false;
  await page.getByRole('status').filter({hasText:'План сохранён'}).waitFor();
  assert.equal(bodies[1].trainings_per_week,0);
  assert.equal(bodies[1].has_ice,true);
  assert.equal(bodies[1].allergies,'орехи');
  assert.equal(await page.locator('.nutrition-metrics > div').count(),7);
  await page.getByText('Продукты и порции',{exact:true}).click(); await layout(page);
  await page.screenshot({path:path.join(out,'saved-plan-320.png'),fullPage:true});
  await go('/nutrition'); await tab('История');
  await page.locator('.nutrition-history > details > summary').click();
  assert.equal(await page.locator('.nutrition-metrics > div').count(),7,'saved result survives reload');
  await layout(page);
  await tab('Динамика'); await page.locator('.state-plot svg').waitFor(); await layout(page);
  failHistory = true; await go('/nutrition'); await tab('История');
  await page.getByRole('alert').filter({hasText:'История недоступна'}).waitFor();
  failHistory = false; await page.getByRole('button',{name:'Повторить загрузку'}).click();
  await page.locator('.nutrition-history').waitFor();
  await tab('Запись'); await fill({age:14,height_cm:165,weight_kg:55});
  assert.equal(await page.locator('[name=goal] option').count(),1);
  await page.getByRole('button',{name:'Рассчитать и сохранить',exact:true}).click();
  await page.locator('.fn-nutrition-notice').waitFor(); assert.equal(plans.length,1);
  assert.deepEqual(errors,[]);
  console.log('PASS: 4 nutrition screens x 4 widths; 48 view layouts; plan validation, zero/optional fields, save failure/retry, duplicate-submit guard, saved result/history/dynamics, reload, history retry, minor journal. Offline fixtures.');
})().catch(e => {console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();});
