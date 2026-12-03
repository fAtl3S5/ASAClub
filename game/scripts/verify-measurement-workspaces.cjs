const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const out = path.join(require('node:os').tmpdir(), 'asa-body-tools-verification');
fs.mkdirSync(out, { recursive:true });
const {chromium} = require(path.join(require('node:os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const layout = require('./measurement-layout.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
let browser;
(async()=>{
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:320,height:900}});
  page.setDefaultTimeout(12000);
  const errors=[],habits=[],mobility=[],records=[],bodyfat=[],strength=[],bodySaves=[],strengthSaves=[];
  let failSave=false,failHistory=false,posts=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),p=u.pathname;
    if(u.origin!==new URL(base).origin)return route.fulfill({body:''});
    if(!p.startsWith('/api/'))return route.continue();
    const reply=json=>route.fulfill({json});
    if(p==='/api/me')return reply({tg_id:1,profile_name:'Атлет',age:25});
    if(p.endsWith('/access'))return reply({today:'2026-10-18',min_age:0});
    if(p.endsWith('/mobility/videos'))return reply({ankle:true,thoracic:false,shoulder:false,hip:false,flexion:false});
    if(p.includes('/mobility/video/'))return route.fulfill({status:503,json:{detail:'Видео недоступно'}});
    if(p.endsWith('/history'))return failHistory?route.fulfill({status:503,json:{detail:'История недоступна'}}):reply(p.includes('bodyfat')?bodyfat:p.includes('strength')?strength:p.includes('habits')?habits:mobility);
    if(req.method()==='POST'){
      posts++;if(failSave){failSave=false;return route.fulfill({status:503,json:{detail:'Сохранение недоступно'}});}
      const data=req.postDataJSON();
      if(p.endsWith('/bodyfat')){bodySaves.push(data);await new Promise(resolve=>setTimeout(resolve,120));bodyfat.unshift({date:'2026-10-18',body_fat:22.5,category:'Приемлемый'});return reply({ok:true,body_fat_percent:22.5,category:'Приемлемый',fat_mass_kg:15.2,lean_mass_kg:52.3,rfm:22.5,navy:23});}
      if(p.endsWith('/strength')){strengthSaves.push(data);await new Promise(resolve=>setTimeout(resolve,120));strength.unshift({date:'2026-10-18',exercise:data.exercise,one_rm:112.5,weight:data.working_weight,reps:data.reps});return reply({ok:true,one_rm:112.5,epley:115,brzycki:110,relative_strength:data.body_weight?1.5:null});}
      if(p.endsWith('/habits')){habits.unshift({...data,date:'2026-10-18',score:82,category:'Хороший день'});return reply({ok:true,total_score:82,category:'Хороший день',breakdown:{sleep:20,water:15,activity:15}});}
      if(p.endsWith('/mobility')){mobility.unshift({date:'2026-10-18',score_100:66.7,category:'Результат'});return reply({ok:true,total:14,score_100:66.7,category:'Результат',asymmetry:false});}
      if(p==='/api/health-records'){const row={...data,id:records.length+1,result:{}};records.push(row);return reply(row);}
    }
    if(p==='/api/health-records')return reply({items:records,truncated:false});
    return reply([]);
  });
  const go=async route=>{await page.goto(base+route);await page.locator('.state-tabs').waitFor();await page.locator('.asa-session-splash').waitFor({state:'hidden'});};
  const tab=name=>page.locator('.state-tabs').getByRole('button',{name,exact:true}).click();
  await go('/habits');await page.getByRole('button',{name:'Сохранить день',exact:true}).click();assert.equal(posts,0);
  for(const [key,value] of Object.entries({sleep_hours:7.5,sleep_quality:8,calories:2500,protein:140,water_liters:0,steps:0,energy:8,fatigue:3}))await page.locator('[name='+key+']').fill(String(value));
  await page.getByLabel('Тренировка выполнена').check();await page.locator('[name=workout_type]').fill('Лёд');
  await page.getByText('Комментарий',{exact:true}).click();await page.locator('[name=comment]').fill('Проверка записи');
  failSave=true;await page.getByRole('button',{name:'Сохранить день',exact:true}).click();await page.getByRole('alert').waitFor();
  assert.equal(await page.locator('[name=sleep_hours]').inputValue(),'7.5');
  await page.getByRole('button',{name:'Сохранить день',exact:true}).click();await page.getByText('День сохранён',{exact:true}).waitFor();
  assert.equal(habits[0].water_liters,0);assert.equal(habits[0].comment,'Проверка записи');await layout(page);
  await go('/habits');await tab('История');await page.locator('.health-record').waitFor();await layout(page);
  await tab('Динамика');await page.locator('.state-plot svg').waitFor();await layout(page);
  await go('/mobility');const before=posts;
  await page.getByRole('button',{name:'Получить результат',exact:true}).click();assert.equal(posts,before,'all tests require an explicit score');
  await page.getByRole('button',{name:'Видео-инструкция',exact:true}).click();await page.getByRole('button',{name:'Повторить загрузку видео',exact:true}).waitFor();
  for(const select of await page.locator('.mobility-tests select').all())await select.selectOption('2');
  await page.getByRole('button',{name:'Получить результат',exact:true}).click();await page.getByText('Тест сохранён',{exact:true}).waitFor();await layout(page);
  await go('/mobility');await tab('История');await page.locator('.health-record').waitFor();await tab('Динамика');await page.locator('.state-plot svg').waitFor();
  failHistory=true;await go('/mobility');await tab('История');await page.getByRole('alert').waitFor();failHistory=false;
  await page.getByRole('button',{name:'Повторить загрузку',exact:true}).click();await page.locator('.health-record').waitFor();
  // Full cognitive results, not just route entry. Use deterministic tile selection.
  await go('/health/cognitive?game=sequence');await page.evaluate(()=>{Math.random=()=>0;});
  await page.getByRole('button',{name:'Начать',exact:true}).click();await page.getByRole('button',{name:'Клетка 2',exact:true}).click();
  await page.getByRole('button',{name:'Сохранить результат',exact:true}).click();await page.getByRole('button',{name:'Сохранено',exact:true}).waitFor();
  assert.equal(records[0].data.score,0);assert.equal(records[0].data.game,'sequence');
  await tab('История');await page.locator('.health-record').waitFor();await layout(page);
  await go('/health/cognitive?game=numbers');await page.getByRole('button',{name:'Начать',exact:true}).click();
  await page.getByLabel('Какое число было показано?').fill('0');await page.getByRole('button',{name:'Проверить',exact:true}).click();
  failSave=true;await page.getByRole('button',{name:'Сохранить результат',exact:true}).click();await page.getByRole('alert').waitFor();
  await page.getByRole('button',{name:'Сохранить результат',exact:true}).click();await page.getByRole('button',{name:'Сохранено',exact:true}).waitFor();
  assert.equal(records[1].data.game,'numbers');
  await go('/health/cognitive?game=reaction');await page.evaluate(()=>{Math.random=()=>0;});
  await page.getByRole('button',{name:'Начать',exact:true}).click();
  for(let i=0;i<5;i++){await page.locator('.reaction-target.is-go').waitFor();await page.waitForTimeout(130);await page.locator('.reaction-target.is-go').click();}
  await page.getByRole('button',{name:'Сохранить результат',exact:true}).click();await page.getByRole('button',{name:'Сохранено',exact:true}).waitFor();
  assert.equal(records[2].data.trials,5);assert.ok(records[2].data.score>=80);
  await tab('Динамика');await page.locator('.state-plot svg').waitFor();await layout(page);
  // Exercise the standalone components without changing production routes.
  const standalone=async(kind,returnTo='')=>{
    await page.goto(base+'/scripts/body-tools-preview.html?kind='+kind+'&returnTo='+encodeURIComponent(returnTo));
    await page.locator('.body-tool-page').waitFor();
    await page.getByText('Загружаем историю...',{exact:true}).waitFor({state:'hidden'});
  };
  const fillBody=async values=>{for(const [key,value] of Object.entries(values))await page.locator('[name='+key+']').fill(String(value));};
  const checkBodyLayout=async(name)=>{
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});await layout(page);
      const issues=await page.locator('.body-tool-page').evaluate(root=>{
        const bounds=root.getBoundingClientRect(),issues=[];
        for(const element of root.querySelectorAll('input,select,button,label,.body-fat-legend>div,.body-strength-zone>span')){
          if(!element.checkVisibility())continue;
          const box=element.getBoundingClientRect();
          if(box.left<bounds.left-1||box.right>bounds.right+1)issues.push('outside: '+element.textContent);
          if(element.matches('input,select,button')&&box.height<44)issues.push('small target: '+element.outerHTML.slice(0,80));
        }
        for(const input of root.querySelectorAll('input,select'))if(!input.labels?.length)issues.push('unlabelled: '+input.name);
        return issues;
      });
      assert.deepEqual(issues,[]);
      await page.locator('.main-content').evaluate(el=>{el.scrollTop=0;});
      await page.screenshot({path:path.join(out,name+'-'+width+'.png'),fullPage:true});
    }
  };
  await standalone('bodyfat');
  const beforeBody=posts;
  await page.getByRole('button',{name:'Рассчитать',exact:true}).click();assert.equal(posts,beforeBody);
  await page.getByRole('button',{name:'Женщина',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Женщина',exact:true}).getAttribute('aria-pressed'),'true');
  await fillBody({height_cm:165.5,weight_kg:67.5,waist_cm:75,neck_cm:32});
  await page.getByRole('button',{name:'Рассчитать',exact:true}).click();assert.equal(posts,beforeBody,'female hip is required');
  await fillBody({hip_cm:95.5,height_cm:-165});
  await page.getByRole('button',{name:'Рассчитать',exact:true}).click();assert.equal(posts,beforeBody,'negative measurements rejected');
  await fillBody({height_cm:165.5});
  await checkBodyLayout('bodyfat-entry');
  failSave=true;await page.getByRole('button',{name:'Рассчитать',exact:true}).click();await page.getByRole('alert').waitFor();
  assert.equal(await page.getByLabel('Обхват бёдер (см)',{exact:true}).inputValue(),'95.5');
  await page.getByRole('button',{name:'Рассчитать',exact:true}).evaluate(button=>{button.click();button.click();});
  await page.getByRole('status').filter({hasText:'Расчёт сохранён'}).waitFor();
  assert.equal(bodySaves.length,1);assert.equal(bodySaves[0].sex,'female');assert.equal(bodySaves[0].hip_cm,95.5);
  await checkBodyLayout('bodyfat-saved');
  await page.getByRole('button',{name:'Новый расчёт',exact:true}).click();
  assert.equal(await page.getByLabel('Рост (см)',{exact:true}).inputValue(),'165.5');
  await page.getByRole('button',{name:'Мужчина',exact:true}).click();assert.equal(await page.locator('[name=hip_cm]').count(),0);
  await page.getByRole('button',{name:'Рассчитать',exact:true}).click();await page.getByRole('status').filter({hasText:'Расчёт сохранён'}).waitFor();
  assert.equal(bodySaves[1].hip_cm,undefined);
  await page.getByText('Динамика жира',{exact:true}).waitFor();await page.setViewportSize({width:320,height:900});await layout(page);
  await standalone('bodyfat');assert.equal(await page.locator('.body-fat-history-row').count(),2);
  failHistory=true;await standalone('bodyfat');await page.getByRole('alert').waitFor();failHistory=false;
  await page.getByRole('button',{name:'Повторить загрузку истории',exact:true}).click();await page.locator('.body-fat-history-row').first().waitFor();
  await page.locator('.fn-back').click();await page.waitForURL('**/functions/body');
  await standalone('strength');
  const beforeStrength=posts;
  await page.getByRole('button',{name:'Рассчитать 1ПМ',exact:true}).click();assert.equal(posts,beforeStrength);
  await page.getByLabel('Упражнение',{exact:true}).selectOption('custom');
  await page.getByLabel('Название упражнения',{exact:true}).fill('   ');
  await fillBody({working_weight:72.5,reps:5});
  await page.getByRole('button',{name:'Рассчитать 1ПМ',exact:true}).click();assert.equal(posts,beforeStrength);
  const longExercise='Подтягивания с дополнительным весом и контролируемым опусканием';
  await page.getByLabel('Название упражнения',{exact:true}).fill(longExercise);
  for(const values of [{working_weight:0},{working_weight:72.5,reps:31},{reps:2.5},{reps:5,body_weight:-75}]){
    await fillBody(values);await page.getByRole('button',{name:'Рассчитать 1ПМ',exact:true}).click();assert.equal(posts,beforeStrength);
  }
  await fillBody({working_weight:72.25,body_weight:75});await checkBodyLayout('strength-entry');
  failSave=true;await page.getByRole('button',{name:'Рассчитать 1ПМ',exact:true}).click();await page.getByRole('alert').waitFor();
  assert.equal(await page.getByLabel('Рабочий вес (кг)',{exact:true}).inputValue(),'72.25');
  await page.getByRole('button',{name:'Рассчитать 1ПМ',exact:true}).evaluate(button=>{button.click();button.click();});
  await page.getByRole('status').filter({hasText:'Расчёт сохранён'}).waitFor();
  assert.equal(strengthSaves.length,1);assert.equal(strengthSaves[0].exercise,longExercise);assert.equal(strengthSaves[0].working_weight,72.25);
  assert.equal(await page.locator('.body-tool-form').count(),0,'saved result cannot be relabelled by changing inputs');
  await checkBodyLayout('strength-saved');
  await page.getByRole('button',{name:'Новый расчёт',exact:true}).click();
  await page.getByRole('button',{name:'Рассчитать 1ПМ',exact:true}).click();await page.getByRole('status').filter({hasText:'Расчёт сохранён'}).waitFor();
  await page.locator('.body-strength-chart-title').waitFor();await page.setViewportSize({width:320,height:900});await layout(page);
  await page.getByRole('button',{name:'Новый расчёт',exact:true}).click();
  await page.getByLabel('Упражнение',{exact:true}).selectOption('Жим лёжа');
  await fillBody({body_weight:''});
  await page.getByRole('button',{name:'Рассчитать 1ПМ',exact:true}).click();await page.getByRole('status').filter({hasText:'Расчёт сохранён'}).waitFor();
  assert.equal(strengthSaves[2].body_weight,undefined);assert.equal(strengthSaves[2].exercise,'Жим лёжа');
  await standalone('strength');await page.getByText(longExercise,{exact:true}).first().waitFor();
  failHistory=true;await standalone('strength');await page.getByRole('alert').waitFor();failHistory=false;
  await page.getByRole('button',{name:'Повторить загрузку истории',exact:true}).click();await page.getByText(longExercise,{exact:true}).first().waitFor();
  await standalone('strength','/routine');await page.locator('.fn-back').click();await page.waitForURL('**/routine');
  assert.deepEqual(errors,[]);
  console.log('PASS: habits + mobility validation, save/reload/history/charts, retries, video failure; all 3 cognitive games; standalone BodyFat/Strength required/decimal/range inputs, conditional fields, save/retry/double-submit, history reload, return navigation, 320/390/768/1440 layouts. All API traffic mocked. Screenshots: '+out);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();});
