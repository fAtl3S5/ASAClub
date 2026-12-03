// UI contract tests with an in-memory API fixture. Never connects to athlete data.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const pw = process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const { chromium } = require(pw);
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const out = path.join(__dirname, '../.visual-check');
fs.mkdirSync(out, { recursive: true });
const samples = {
  daily: { sleep_hours: 8, energy: 7, fatigue: 3, mood: 8 },
  body: { weight_kg: 80, steps: 8000, source: 'Garmin' },
  hydration: { amount_ml: 250 },
  cardio: { pulse: 60, hrv: 70, source: 'WHOOP', method: 'RMSSD', context: 'sleep' },
  lab: { name: 'Ферритин', category: 'Биохимия', laboratory: 'Лаборатория', value: 50, unit: 'нг/мл', low: 20, high: 100 },
  supplement: { name: 'Запись из назначения', category: 'Мой курс', per_serving: 100, unit: 'мг', planned: 1, taken: 1, schedule: 'Утро' },
  caffeine: { name: 'Кофе', per_serving: 80, servings: 2, cost: 200 },
  tobacco: { name: 'Дневная запись', unit: 'сигареты', quantity: 1, cost: 20 },
  pain: { region: 'knee', side: 'left', intensity: 3 },
  strength: { exercise: 'Присед', method: 'epley', weight: 100, reps: 5 },
  bodyfat: { method: 'navy', sex: 'male', height: 177.8, weight: 80, waist: 91.44, neck: 40.64 },
  energy: { method: 'katch', sex: 'male', age: 30, height: 180, weight: 80, fat_percent: 20, activity: '1.55' },
  meal: { name: 'Порция', grams: 200, protein: 10, fat: 5, carbs: 20 },
};
const results = { strength: {value:116.7,epley:116.7,brzycki:112.5}, bodyfat:{value:19.4,fat_mass:15.5,lean_mass:64.5}, energy:{value:1752,tdee:2716}, lab:{status:'within'}, supplement:{planned_amount:100,taken_amount:100}, caffeine:{total_mg:160}, meal:{protein_g:20,fat_g:10,carbs_g:40,kcal:330} };
let browser;
(async () => {
  browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH || undefined});
  const page = await browser.newPage({viewport:{width:390,height:900}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  const records = [];
  let id = 0, denied = false, failSave = false;
  await page.route('https://telegram.org/**', route => route.fulfill({body:'',contentType:'text/javascript'}));
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (!p.startsWith('/api/')) return route.continue();
    if (p === '/api/me') return route.fulfill({json:{tg_id:1,profile_name:'Тестовый атлет',age:25,coins:0,total_xp:0}});
    if (p === '/api/health-records/access') return route.fulfill({status:denied?403:200,json:denied?{detail:'Нет доступа к данным. Войди через Telegram.'}:{min_age:0,today:'2026-10-06'}});
    if (p.startsWith('/api/health-records')) {
      if (req.method() === 'GET') return route.fulfill({json:{items:records.filter(r=>r.data.kind===url.searchParams.get('kind')),truncated:false}});
      if (req.method() === 'DELETE') { records.splice(records.findIndex(r=>r.id===Number(p.split('/').pop())),1); return route.fulfill({json:{ok:true}}); }
      const body = req.postDataJSON(), result = results[body.data.kind] || {};
      if (p.endsWith('/calculate')) return route.fulfill({json:{result}});
      if (failSave) { failSave = false; return route.fulfill({status:503,json:{detail:'Проверка повтора'}}); }
      let record = records.find(r=>r.request_id===body.request_id);
      if (req.method() === 'PUT') { record = {...body,id:Number(p.split('/').pop()),result}; records[records.findIndex(r=>r.id===record.id)] = record; }
      else if (!record) { record = {...body,id:++id,result}; records.push(record); }
      return route.fulfill({json:record});
    }
    return route.fulfill({json:[]});
  });
  const go = async kind => { await page.goto(base + (['strength','bodyfat'].includes(kind)?'/'+kind:'/health/'+kind)); await page.locator('.health-form').waitFor(); };
  const fill = async values => {
    for (const [name,value] of Object.entries(values)) {
      const field = page.locator('.health-form [name="'+name+'"]');
      if (await field.evaluate(el=>el.tagName==='SELECT')) await field.selectOption(String(value));
      else await field.fill(String(value));
    }
  };
  const overflow = async () => {
    assert.equal(await page.evaluate(()=>{ const e=document.querySelector('.main-content'); return e.scrollWidth>e.clientWidth+1; }),false);
    const nav = await page.locator('.bottom-nav').boundingBox();
    assert.equal(Math.round(nav.y+nav.height),900);
  };
  for (const [kind,values] of Object.entries(samples)) {
    await go(kind); await fill(values);
    if (await page.getByRole('button',{name:'Рассчитать',exact:true}).count()) {
      await page.getByRole('button',{name:'Рассчитать',exact:true}).click();
      await page.locator('.health-form .health-results dd').first().waitFor();
      assert.equal(records.filter(r=>r.data.kind===kind).length,0);
    }
    await page.getByRole('button',{name:'Сохранить запись',exact:true}).click();
    await page.getByText('Запись сохранена',{exact:true}).waitFor();
    assert.equal(records.filter(r=>r.data.kind===kind).length,1,kind);
    {
      assert.equal(await page.getByRole('button',{name:'Сохранить запись',exact:true}).count(),0);
      await page.locator('.state-tabs').getByRole('button',{name:'История',exact:true}).click();
    }
    await page.locator('.health-record').waitFor();
    await overflow();
  }
  // CRUD and failed request recovery.
  await go('hydration');
  await page.getByRole('button',{name:'История',exact:true}).click();
  await page.getByRole('button',{name:'Редактировать запись'}).click();
  await fill({amount_ml:500});
  await page.getByRole('button',{name:'Сохранить изменения'}).click();
  await page.getByText('Запись сохранена',{exact:true}).waitFor();
  assert.equal(records.find(r=>r.data.kind==='hydration').data.amount_ml,500);
  await page.getByRole('button',{name:'История',exact:true}).first().click();
  await page.getByRole('button',{name:'Удалить запись'}).click();
  await page.getByText('В этом периоде записей пока нет.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Запись',exact:true}).click();
  await fill({amount_ml:300}); failSave = true;
  await page.getByRole('button',{name:'Сохранить запись',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'Проверка повтора'}).waitFor();
  await page.getByRole('button',{name:'Сохранить запись',exact:true}).click();
  await page.getByText('Запись сохранена',{exact:true}).waitFor();
  assert.equal(records.filter(r=>r.data.kind==='hydration').length,1);
  await page.getByRole('button',{name:'Новая запись',exact:true}).click();
  await fill({amount_ml:200});
  await page.getByRole('button',{name:'Сохранить запись',exact:true}).click();
  await page.getByRole('button',{name:'Динамика',exact:true}).click();
  await page.locator('.state-trend-reading strong').filter({hasText:'500'}).waitFor();
  // Separate incompatible HRV metrics.
  await go('cardio'); await fill({...samples.cardio,method:'SDNN',hrv:50});
  await page.getByRole('button',{name:'Сохранить запись',exact:true}).click();
  await page.getByText('Запись сохранена',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Динамика',exact:true}).click();
  await page.locator('.state-series-option').filter({hasText:'SDNN'}).waitFor({state:'attached'});
  assert.equal(await page.locator('.state-series-option').count(),3);
  await go('pain');
  await page.locator('.pain-map [role="button"]').first().click();
  assert.equal(await page.locator('[name="region"]').inputValue(),'head');
  // Responsive populated forms, charts, and assets.
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900});
    for (const kind of ['lab','bodyfat','pain','cardio']) {
      await go(kind);
      await page.getByRole('button',{name:'История',exact:true}).click();
      await page.locator('.health-record').first().waitFor();
      await page.evaluate(()=>document.fonts.ready); await overflow();
      await page.screenshot({path:path.join(out,'health-'+kind+'-'+width+'.png')});
    }
  }
  // Authentication errors must not render an editable form; retry after signing in.
  denied = true; await page.goto(base+'/health/lab');
  await page.getByRole('alert').waitFor(); assert.equal(await page.locator('.health-form').count(),0);
  denied = false; await page.getByRole('button',{name:'Повторить',exact:true}).click();
  await page.locator('.health-form').waitFor();
  // Own cognitive exercises: early tap and zero-score number round.
  await page.setViewportSize({width:390,height:900});
  await page.goto(base+'/health/cognitive');
  await page.getByRole('button',{name:'Начать',exact:true}).click();
  await page.locator('.reaction-target').click();
  await page.getByText('Слишком рано.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Память чисел',exact:true}).click();
  await page.getByRole('button',{name:'Начать',exact:true}).click();
  await page.getByLabel('Какое число было показано?').fill('0');
  await page.getByRole('button',{name:'Проверить',exact:true}).click();
  await page.getByRole('button',{name:'Сохранить результат',exact:true}).click();
  await page.getByRole('button',{name:'Сохранено',exact:true}).waitFor();
  assert.equal(records.find(r=>r.data.kind==='cognitive').data.score,0);
  await overflow(); await page.screenshot({path:path.join(out,'health-cognitive-390.png')});
  assert.deepEqual(errors,[]);
  console.log('PASS: 13 journal forms, preview/save, edit/delete, retry, daily totals, HRV separation, pain map, 16 responsive checks, authentication gate, cognitive result. Mock API; formulas and ownership covered by backend tests.');
  await browser.close();
})().catch(async e=>{console.error(e);await browser?.close();process.exitCode=1;});
