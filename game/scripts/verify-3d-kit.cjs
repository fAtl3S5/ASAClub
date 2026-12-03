// Local browser regression for the actual GLB player and its explicit illustrated fallback.
// All account APIs are mocked. Export manager-locker-fixture.json with the backend helper first.
// BASE_URL, PLAYWRIGHT_MODULE, CHROME_PATH override the local environment.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const { validateDesign, editKitPiece } = require('./verify-illustrated-kit.cjs');
const base = process.env.BASE_URL.replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), 'Local servers only');
const out = path.join(__dirname, '..', '.visual-check');
const fixture = JSON.parse(fs.readFileSync(path.join(out, 'manager-locker-fixture.json'), 'utf8'));
const HOST = '.lk-kit-preview[data-renderer="3d"]';
const MODEL = '**/hockey/kit/hockey-player.glb*';
const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');
const onlyMotion = process.env.ONLY_MOTION === '1';

async function start(browser, width, { reduced = true, lowEnd = false, failModel = false, delayModel = false, preserveFrame = true } = {}) {
  const { page, context, errors } = await openHub(browser, { width, tab: 'squad', reduced, coins: 50000 });
  page.setDefaultTimeout(20000);
  const state = structuredClone(fixture), writes = [], invalidWrites = [], modelResponses = [], rendererErrors = [];
  page.on('console', message => { if (message.type() === 'error' && /WebGLProgram|VALIDATE_STATUS|Shader Error|shader.*(?:error|failed)/i.test(message.text())) rendererErrors.push(message.text()); });
  state.coins = 50000;
  await context.addInitScript(({preserveFrame,lowEnd}) => {
    // Keep the last WebGL frame readable for pixel checks. This is test instrumentation, not production behaviour.
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options, ...rest) {
      return getContext.call(this, type, preserveFrame && /webgl/.test(type) ? { ...options, preserveDrawingBuffer: true } : options, ...rest);
    };
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => lowEnd ? 2 : 8 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => lowEnd ? 2 : 8 });
    window.__kitQa = { text: [] };
    for (const name of ['fillText', 'strokeText']) {
      const original = CanvasRenderingContext2D.prototype[name];
      CanvasRenderingContext2D.prototype[name] = function (text, ...args) { window.__kitQa.text.push(String(text)); return original.call(this, text, ...args); };
    }
  }, {preserveFrame,lowEnd});
  await context.route('**/api/hockey/locker**', async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() === 'GET') return route.fulfill({ json: state });
    const write = { method: request.method(), path: url.pathname, body: request.postDataJSON() }; writes.push(write);
    if (write.method !== 'PUT' || write.path !== '/api/hockey/locker/kit') return route.fulfill({ status: 409, json: { detail: 'Unexpected write during QA' } });
    try { validateDesign(write.body?.design, state); }
    catch (error) { invalidWrites.push(error.message); return route.fulfill({ status: 422, json: { detail: error.message } }); }
    await new Promise(resolve => setTimeout(resolve, 180));
    state.kit = structuredClone(write.body.design);
    return route.fulfill({ json: { ok: true, kit: state.kit } });
  });
  let releaseModel, modelRequested;
  const pendingModel = new Promise(resolve => { releaseModel=resolve; });
  const modelRequest = new Promise(resolve => { modelRequested=resolve; });
  if (delayModel) await context.route(MODEL, async route => { modelRequested(); await pendingModel; await route.continue(); });
  if (failModel) await context.route(MODEL, route => route.abort('failed'));
  page.on('response', response => { if (response.url().includes('hockey-player.glb') && response.ok()) modelResponses.push(response.url()); });
  await page.goto(`${base}/locker?open=kit`);
  await page.locator(HOST).waitFor();
  return { page, context, errors, state, writes, invalidWrites, modelResponses, rendererErrors, releaseModel, modelRequest };
}
async function ready(page) {
  await page.waitForFunction(selector => document.querySelector(selector)?.dataset.status === 'ready', HOST, { timeout: 45000 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.waitForFunction(selector => Number(document.querySelector(selector)?.dataset.renderCount) > 0, HOST);
}
async function telemetry(page) {
  return page.locator(HOST).evaluate(el => ({ count: Number(el.dataset.renderCount), time: Number(el.dataset.animationTime), azimuth: Number(el.dataset.azimuth), motion: el.dataset.motion }));
}
async function snapshot(page, name) {
  await ready(page);
  const result = await page.locator(`${HOST} canvas`).evaluate(canvas => {
    const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height;
    const ctx = copy.getContext('2d'); ctx.drawImage(canvas, 0, 0);
    const data = ctx.getImageData(0, 0, copy.width, copy.height).data, colours = new Set();
    let opaque = 0, samples = 0;
    for (let i = 0; i < data.length; i += 64) { samples++; if (data[i + 3] > 10) { opaque++; colours.add(`${data[i]},${data[i+1]},${data[i+2]}`); } }
    return { png: copy.toDataURL('image/png').split(',')[1], width:copy.width, height:copy.height, colours:colours.size, coverage:opaque/samples };
  });
  assert.ok(result.width>=200 && result.height>=200, `${name}: readable WebGL frame`);
  assert.ok(result.colours>100 && result.coverage>.015, `${name}: detailed nonblank geometry`);
  const bytes = Buffer.from(result.png, 'base64'); delete result.png;
  if (name) fs.writeFileSync(path.join(out, `${name}.png`), bytes);
  return { ...result, ...await telemetry(page), hash:sha(bytes) };
}
async function changed(page, action, name) {
  const before = await snapshot(page);
  await action();
  await page.waitForFunction(({selector,count})=>Number(document.querySelector(selector)?.dataset.renderCount)>count,{selector:HOST,count:before.count});
  const after = await snapshot(page, name);
  assert.notEqual(after.hash, before.hash, `${name}: visible pixels changed`);
  return after;
}
async function piece(page, name) {
  await editKitPiece(page, name);
  await ready(page);
}
async function blocked(page, writes, label) {
  assert.equal(await page.getByRole('button',{name:'Сохранить: сначала купите выбранные премиум-опции',exact:true}).isDisabled(),true,label);
  assert.equal(writes.length,0,`${label}: edits never write`);
}
async function drag(page, from, to) {
  const box = await page.locator(`${HOST} canvas`).boundingBox();
  const y=box.y+box.height*.48;
  await page.mouse.move(box.x+box.width*from,y); await page.mouse.down();
  await page.mouse.move(box.x+box.width*to,y,{steps:18}); await page.mouse.up();
}
async function touchDrag(page, from, to) {
  const box=await page.locator(`${HOST} canvas`).boundingBox(), cdp=await page.context().newCDPSession(page);
  const y=box.y+box.height*.48;
  try {
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width*from,y,id:1}]});
    for(let i=1;i<=18;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+box.width*(from+(to-from)*i/18),y,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } finally { await cdp.detach(); }
}
async function idle(page, label) {
  await page.waitForTimeout(150);
  const before=await telemetry(page); await page.waitForTimeout(550); const after=await telemetry(page);
  assert.equal(after.count,before.count,`${label}: no idle render loop`);
  assert.equal(after.time,before.time,`${label}: animation clock stops`);
  return {before,after};
}
async function animated(page, label) {
  const before = await telemetry(page);
  await page.waitForFunction(({selector,count,time}) => {
    const host = document.querySelector(selector);
    return Number(host?.dataset.renderCount) > count && Number(host?.dataset.animationTime) > time;
  }, {selector:HOST,count:before.count,time:before.time}, {timeout:10000});
  const after = await telemetry(page);
  assert.ok(after.time > before.time && after.count > before.count, `${label}: ${JSON.stringify({before,after})}`);
  return {before,after};
}
async function darkUI(page) {
  const bright = await page.locator('.lk-illustrated').evaluate(root => [...root.querySelectorAll('.lk-sheet,.lk-kit-actions,.lk-reference,.lk-seg button,.lk-template > button,.lk-item')].filter(el => {
    const c = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number);
    return c && (c[3]??1)>.6 && c[0]*.2126+c[1]*.7152+c[2]*.0722>170;
  }).map(el=>el.className));
  assert.deepEqual(bright,[],'No white control panels');
}

async function main() {
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const results=[]; let lastPage;
  try {
    for (const width of onlyMotion ? [] : [320,390]) {
      const s=await start(browser,width); lastPage=s.page; const {page,state,writes,context,errors}=s;
      await ready(page); assert.equal(writes.length,0); assert.ok(s.modelResponses.length>0,'Real GLB loaded');
      assert.equal((await telemetry(page)).motion,'gentle','Reduced motion keeps restrained automatic movement');
      assert.equal(await page.getByRole('button',{name:/Остановить движения|Включить движения|Пауза|Оживить/}).count(),0,'No playback controls');
      const front=await snapshot(page,`3d-kit-${width}-front`);
      const side=await changed(page,()=>(width===320?touchDrag:drag)(page,.78,.38),`3d-kit-${width}-side`);
      assert.ok(Math.abs(side.azimuth-front.azimuth)>.35,'Pointer drag rotates the actual camera');
      const backDrag=await changed(page,()=>drag(page,.78,.38),`3d-kit-${width}-drag-back`);
      assert.ok(Math.abs(backDrag.azimuth)>1.2,'Second drag reaches the rear half');
      await page.getByRole('button',{name:'Вернуть ракурс спереди',exact:true}).click();
      await page.waitForFunction(selector=>Math.abs(Number(document.querySelector(selector)?.dataset.azimuth))<.01,HOST);
      assert.equal(await page.getByRole('button',{name:'Как на образце',exact:true}).count(),0,'No obsolete preset action');
      const pro=state.kit_rules.pieces.find(p=>p.id==='jersey').templates.find(t=>t.id==='pro_diagonal');
      const reference=await changed(page,()=>editKitPiece(page,'Свитер','Рисунок',dialog=>dialog.getByRole('button',{name:`Шаблон «${pro.name}»`,exact:true}).click()),`3d-kit-${width}-free-diagonal`);
      await changed(page,()=>page.getByRole('button',{name:'Показать спину формы',exact:true}).click(),`3d-kit-${width}-back`);
      assert.ok(Math.abs((await telemetry(page)).azimuth)>3,'Back button orbits behind the geometry');
      await page.getByRole('button',{name:'Показать перед формы',exact:true}).click();
      await changed(page,()=>page.getByRole('button',{name:'Рассмотреть выбранный элемент',exact:true}).click(),`3d-kit-${width}-jersey-detail`);
      await changed(page,()=>piece(page,'Шлем'),`3d-kit-${width}-helmet-detail`);
      await page.getByRole('button',{name:'Показать весь комплект',exact:true}).click();
      const pieces=[];
      for (const rule of state.kit_rules.pieces) {
        console.log(`3D ${width}px: ${rule.id}`);
        await piece(page,rule.name);
        const colour=await changed(page,()=>editKitPiece(page,rule.name,'Цвета',async dialog=>{
          await dialog.getByRole('radiogroup',{name:'Какой цвет меняем',exact:true}).getByRole('radio',{name:'Основной',exact:true}).click();
          await dialog.getByRole('radiogroup',{name:'Цвет: Основной',exact:true}).getByRole('radio',{name:'Зелёный',exact:true}).click();
        }),`3d-kit-${width}-${rule.id}-colour`);
        const original=rule.templates.find(t=>t.id===(rule.id==='jersey'?'pro_diagonal':state.kit[rule.id].template));
        const alternate=rule.templates.find(t=>t.id!==original.id);
        const pattern=await changed(page,()=>editKitPiece(page,rule.name,'Рисунок',dialog=>dialog.getByRole('button',{name:`Шаблон «${alternate.name}»${alternate.option?', премиум':''}`,exact:true}).click()),`3d-kit-${width}-${rule.id}-pattern`);
        if(alternate.option)await blocked(page,writes,`${rule.id} premium pattern`);
        await editKitPiece(page,rule.name,'Рисунок',dialog=>dialog.getByRole('button',{name:`Шаблон «${original.name}»`,exact:true}).click());
        pieces.push({piece:rule.id,colour,pattern});
      }
      const jersey=state.kit_rules.pieces.find(p=>p.id==='jersey');
      const paid=jersey.templates.find(t=>t.id==='diagonal');
      await editKitPiece(page,'Свитер','Рисунок',async dialog=>{
        await dialog.getByRole('button',{name:`Шаблон «${paid.name}», премиум`,exact:true}).click();
        assert.equal(await dialog.getByRole('button',{name:'Сохранить изменения формы',exact:true}).isDisabled(),true);
      }); await blocked(page,writes,'Paid diagonal stays gated');
      await editKitPiece(page,'Свитер','Рисунок',dialog=>dialog.getByRole('button',{name:`Шаблон «${pro.name}»`,exact:true}).click());
      await editKitPiece(page,'Свитер','Цвета',dialog=>dialog.getByRole('radiogroup',{name:'Цвет: Основной',exact:true}).getByRole('radio',{name:'Золото металлик, премиум',exact:true}).click()); await blocked(page,writes,'Premium colour');
      await editKitPiece(page,'Свитер','Цвета',dialog=>dialog.getByRole('radiogroup',{name:'Цвет: Основной',exact:true}).getByRole('radio',{name:'Зелёный',exact:true}).click());
      await editKitPiece(page,'Свитер','Материал',dialog=>dialog.getByRole('radiogroup',{name:'Покрытие',exact:true}).getByRole('radio',{name:'Матовая, премиум',exact:true}).click()); await blocked(page,writes,'Premium finish');
      await editKitPiece(page,'Свитер','Материал',dialog=>dialog.getByRole('radiogroup',{name:'Покрытие',exact:true}).getByRole('radio',{name:'Обычная',exact:true}).click());
      // Lettering opens the back view; restore the front so crest comparisons use the same camera.
      const frontLettering=async edit=>{
        await editKitPiece(page,'Свитер','Надписи',edit);
        await page.getByRole('button',{name:'Показать перед формы',exact:true}).click();
        await page.waitForFunction(selector=>Math.abs(Number(document.querySelector(selector)?.dataset.azimuth))<.01,HOST);
      };
      await changed(page,()=>frontLettering(dialog=>dialog.getByRole('radiogroup',{name:'Где герб',exact:true}).getByRole('radio',{name:'Без герба',exact:true}).click()),`3d-kit-${width}-no-crest`);
      await frontLettering(dialog=>dialog.getByRole('radiogroup',{name:'Где герб',exact:true}).getByRole('radio',{name:'На груди',exact:true}).click());
      await changed(page,()=>frontLettering(dialog=>dialog.getByRole('radiogroup',{name:'Нашивка капитана',exact:true}).getByRole('radio',{name:'Капитан «C»',exact:true}).click()),`3d-kit-${width}-captain`);
      await page.getByRole('button',{name:'Показать спину формы',exact:true}).click();
      await changed(page,()=>editKitPiece(page,'Свитер','Надписи',dialog=>dialog.getByRole('textbox',{name:'Номер на свитере',exact:true}).fill('77')),`3d-kit-${width}-number`);
      await changed(page,()=>editKitPiece(page,'Свитер','Надписи',dialog=>dialog.getByRole('checkbox',{name:'Фамилия на спине',exact:true}).uncheck()),`3d-kit-${width}-no-name`);
      await editKitPiece(page,'Свитер','Надписи',dialog=>dialog.getByRole('checkbox',{name:'Фамилия на спине',exact:true}).check());
      assert.equal(writes.length,0,'All previews remain local');
      const save=page.getByRole('button',{name:'Сохранить форму',exact:true});
      await save.evaluate(button=>{button.click();button.click();});
      await page.locator('.lk-illustrated').getByText('Форма сохранена — она уже в раздевалке',{exact:true}).waitFor();
      assert.equal(writes.length,1,'Duplicate clicks save exactly once'); assert.deepEqual(s.invalidWrites,[]);
      assert.equal(state.kit.number,77); assert.equal(state.kit.captain,'C'); assert.equal(state.kit.name_on_back,true);
      for(const rule of state.kit_rules.pieces)assert.equal(state.kit[rule.id].primary,'green');
      const gentle=await animated(page,'Reduced motion keeps gentle breathing');
      const stage=await page.locator(HOST).boundingBox(); await page.locator('.lk-illustrated > .lk-sheet').evaluate(el=>{el.scrollTop=el.scrollHeight;});
      assert.deepEqual(await page.locator(HOST).boundingBox(),stage,'Settings scroll keeps the player visible');
      assert.equal(await hOverflow(page),0); await darkUI(page); assert.deepEqual(errors,[]); assert.deepEqual(s.rendererErrors,[],'No shader compilation errors');
      await page.locator('.lk-illustrated > .lk-sheet').evaluate(el=>{el.scrollTop=0;});
      await page.screenshot({path:path.join(out,`3d-kit-${width}-editor.png`)});
      results.push({width,front,side,backDrag,reference,pieces,gentle,writes:writes.length});
      await context.close();
    }
    const motion=await start(browser,390,{reduced:false}); lastPage=motion.page; await ready(motion.page);
    await animated(motion.page,'The player actually animates');
    await editKitPiece(motion.page,'Свитер','Рисунок',async()=>{
      assert.equal(await motion.page.locator(HOST).getAttribute('data-active'),'false','Settings pause the background player');
      assert.equal((await telemetry(motion.page)).motion,'on','Automatic movement is retained');
      await idle(motion.page,'Open settings window');
    });
    assert.equal(await motion.page.locator(HOST).getAttribute('data-active'),'true','Closing settings resumes the player');
    await animated(motion.page,'Closing settings automatically resumes the player');
    assert.equal(await motion.page.getByRole('button',{name:/Остановить движения|Включить движения|Пауза|Оживить/}).count(),0,'No playback controls');
    await motion.page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
    await idle(motion.page,'Hidden tab');
    await motion.page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await animated(motion.page,'Returning to the tab resumes the player');
    await motion.page.emulateMedia({reducedMotion:'reduce'});
    await animated(motion.page,'Live reduced-motion preference retains gentle breathing');
    assert.equal((await telemetry(motion.page)).motion,'gentle');
    await motion.page.locator(HOST).evaluate(el=>{el.style.transform='translateX(-200vw)';});
    await idle(motion.page,'Offscreen player');
    await motion.page.locator(HOST).evaluate(el=>{el.style.transform='';});
    await animated(motion.page,'Returning onscreen resumes the player');
    assert.deepEqual(motion.errors,[]); assert.deepEqual(motion.rendererErrors,[]); await motion.context.close();
    const low=await start(browser,320,{reduced:false,lowEnd:true}); lastPage=low.page; await ready(low.page);
    await animated(low.page,'Low-end devices retain automatic movement');
    const resolution=await low.page.locator(`${HOST} canvas`).evaluate(canvas=>({width:canvas.width,cssWidth:canvas.getBoundingClientRect().width}));
    assert.ok(resolution.width/resolution.cssWidth<=1.26,'Low-end framebuffer is bounded');
    assert.equal(low.writes.length,0); assert.deepEqual(low.errors,[]); assert.deepEqual(low.rendererErrors,[]);
    await low.page.locator(HOST).screenshot({path:path.join(out,'3d-kit-low-end.png')}); await low.context.close();
    if(onlyMotion){
      fs.writeFileSync(path.join(out,'3d-kit-motion-report.json'),JSON.stringify({motion:'pass',settingsPauseResume:'pass',hiddenAndOffscreenResume:'pass',reducedMotion:'gentle',lowEnd:resolution,writes:motion.writes.length},null,2));
      console.log(JSON.stringify({motion:'pass',settingsPauseResume:'pass',hiddenAndOffscreenResume:'pass',reducedMotion:'gentle',lowEnd:resolution,writes:motion.writes.length}));
      return;
    }

    const interrupted=await start(browser,320,{delayModel:true}); lastPage=interrupted.page;
    await interrupted.modelRequest;
    await interrupted.page.locator(`${HOST} canvas`).evaluate(canvas=>canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true})));
    await interrupted.page.waitForFunction(selector=>document.querySelector(selector)?.dataset.status==='error',HOST);
    const pendingResponse=interrupted.page.waitForResponse(response=>response.url().includes('hockey-player.glb')&&response.ok());
    interrupted.releaseModel(); await (await pendingResponse).finished();
    await interrupted.page.waitForTimeout(1000);
    assert.equal(await interrupted.page.locator(HOST).getAttribute('data-status'),'error','A late GLB cannot erase context-loss recovery controls');
    await interrupted.page.getByRole('button',{name:'Повторить загрузку',exact:true}).click(); await ready(interrupted.page);
    await snapshot(interrupted.page,'3d-kit-320-context-recovered');
    assert.equal(await interrupted.page.locator(`${HOST} canvas`).count(),1,'Retry owns one canvas');
    assert.equal(interrupted.writes.length,0); assert.deepEqual(interrupted.errors,[]); await interrupted.context.close();

    const failure=await start(browser,320,{failModel:true}); lastPage=failure.page;
    await failure.page.waitForFunction(selector=>document.querySelector(selector)?.dataset.status==='error',HOST);
    await failure.page.screenshot({path:path.join(out,'3d-kit-320-load-failure.png')});
    await failure.context.unroute(MODEL); await failure.page.getByRole('button',{name:'Повторить загрузку',exact:true}).click();
    await ready(failure.page); await snapshot(failure.page,'3d-kit-320-recovered');
    assert.equal(failure.writes.length,0); assert.deepEqual(failure.errors,[]); await failure.context.close();
    const fallback=await start(browser,320,{failModel:true}); lastPage=fallback.page;
    const fallbackPro=fallback.state.kit_rules.pieces.find(p=>p.id==='jersey').templates.find(t=>t.id==='pro_diagonal');
    await editKitPiece(fallback.page,'Свитер','Рисунок',dialog=>dialog.getByRole('button',{name:`Шаблон «${fallbackPro.name}»`,exact:true}).click());
    await fallback.page.getByRole('button',{name:'Показать рисунок формы',exact:true}).click();
    await fallback.page.waitForFunction(()=>document.querySelector('.lk-kit-preview[data-renderer="illustrated"]')?.dataset.status==='ready');
    assert.equal(await fallback.page.locator(HOST).count(),0); assert.equal(fallback.writes.length,0); assert.deepEqual(fallback.errors,[]);
    await editKitPiece(fallback.page,'Свитер','Рисунок',async dialog=>{
      assert.equal(await dialog.getByRole('button',{name:`Шаблон «${fallbackPro.name}»`,exact:true}).getAttribute('aria-pressed'),'true','Fallback preserves the unsaved draft');
    });
    await fallback.page.screenshot({path:path.join(out,'3d-kit-320-illustrated-fallback.png')}); await fallback.context.close();
    fs.writeFileSync(path.join(out,'3d-kit-report.json'),JSON.stringify({results,motion:'pass',settingsPauseResume:'pass',contextLossDuringLoad:'pass',loadFailure:'pass',retry:'pass',fallback:'pass'},null,2));
    console.log(JSON.stringify({widths:[320,390],pieces:14,colourAndPatternChanges:28,actualOrbit:true,motion:'pass',settingsPauseResume:'pass',darkUI:true,saves:2,contextLossDuringLoad:'pass',retry:'pass',fallback:'pass'}));
  } catch(error) {
    if(lastPage&&!lastPage.isClosed())await lastPage.screenshot({path:path.join(out,'3d-kit-failure.png')}).catch(()=>{});
    fs.writeFileSync(path.join(out,onlyMotion?'3d-kit-motion-report.json':'3d-kit-report.json'),JSON.stringify({results,error:error.stack},null,2)); throw error;
  } finally { await browser.close(); }
}
module.exports={start,ready,telemetry,drag,touchDrag,HOST};
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
