// Full app, local API fixtures; no traffic or mutations reach a real account.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5177';
const dev = !process.env.PRODUCTION_BUILD;
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/game-refresh');
let browser;
(async () => {
  fs.mkdirSync(out, { recursive:true });
  browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_PATH || undefined });
  for (const width of [320,390]) {
    const { page, context, errors } = await openHub(browser, { width, tab:'squad', reduced:true });
    await page.setViewportSize({ width, height:width===320?568:844 });
    const requests = [];
    page.on('request', r => { if (r.url().includes('/api/')) requests.push(new URL(r.url()).pathname); });
    await page.route('**/api/wheel/status', r => r.fulfill({ json:{free_available:true,spin_cost:150} }));
    await page.route('**/api/cases/status', r => r.fulfill({ json:{can_open_daily:false,bonus_case_opens:0} }));
    await page.route('**/api/cases/shop', r => r.fulfill({ json:{products:[],coins:1000} }));
    async function layout(name) {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name+' page fits');
      const overflow = await page.locator('.lgc-hm button,.g8-page button,.hp-tabs button').evaluateAll(buttons => buttons.filter(b => { const r=b.getBoundingClientRect(); return r.width>0&&(r.left<0||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+1); }).map(b=>b.textContent));
      assert.deepEqual(overflow,[],name+' buttons fit');
      await page.screenshot({ path:path.join(out,`${name}-${width}.png`),fullPage:true });
    }
    await page.evaluate(() => { history.pushState({}, '', '/play'); dispatchEvent(new PopStateEvent('popstate')); });
    await page.locator('.hp-tabs').waitFor().catch(async e => { console.error(errors, await page.locator('body').innerText()); throw e; });
    await layout('play');
    assert.equal(await page.getByRole('button',{name:/Задания/}).count(),0);
    await page.getByRole('tab',{name:'Награды',exact:true}).click();
    await page.locator('.h7-rewards').waitFor();
    assert.ok(!requests.some(p=>p.includes('/quests')),'removed quests do not request API');
    assert.doesNotMatch(await page.locator('.h7-rewards').innerText(),/Задания|рутину/);
    await page.addInitScript(() => { Math.random = () => 0.001; });
    await page.goto(base+'/play/hangman');
    await page.locator('.lgc-hm-key').first().waitFor();
    assert.equal(await page.locator('.lgc-hm-key').count(),32);
    assert.ok(await page.locator('.lgc-hm-key').first().evaluate(e=>e.getBoundingClientRect().height>=44));
    await layout('hangman');
    await page.getByRole('button',{name:'Показать подсказку',exact:true}).click();
    assert.match(await page.locator('.lgc-hm-hint').innerText(),/Штрафной бросок/);
    await page.getByRole('button',{name:'буква Я',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'буква Я, нет в слове',exact:true}).isDisabled(),true,'last keyboard row is reachable above navigation');
    for (const letter of 'булит') await page.getByRole('button',{name:`буква ${letter.toUpperCase()}`,exact:true}).click();
    await page.locator('.lgc-hm[data-state=win]').waitFor();
    assert.equal(await page.locator('.lgc-hm-streak b').textContent(),'1');
    await page.getByRole('button',{name:'Следующее слово'}).click();
    // A deterministic RNG still picks another word without getting stuck in a while loop.
    await page.getByRole('button',{name:'Показать подсказку',exact:true}).click();
    assert.match(await page.locator('.lgc-hm-hint').innerText(),/Положение/);
    for (const letter of 'бвгежзк') await page.getByRole('button',{name:`буква ${letter.toUpperCase()}`,exact:true}).click();
    await page.locator('.lgc-hm[data-state=loss]').waitFor();
    assert.match(await page.locator('.lgc-hm-result').innerText(),/офсайд/);
    await layout('hangman-result');
    await page.goto(base+'/play/goalie');
    await page.locator('.g8-canvas').waitFor();
    if (dev) {
      await page.waitForFunction(()=>!!window.__g8);
      const times = await page.evaluate(async()=>{ const {goalieFlight}=await import('/src/components/goalie/engine.ts'); return Array.from({length:20},(_,n)=>['easy','normal','hard'].map(l=>goalieFlight(n,l))); });
      for(let i=0;i<20;i++){ assert.ok(times[i][0]>times[i][1]&&times[i][1]>times[i][2]); if(i) assert.ok(times[i][1]<=times[i-1][1]); }
    }
    await page.getByRole('button',{name:/^Юниор/}).click();
    assert.match(await page.locator('.g8-speed').innerText(),/1,30/);
    await layout('goalie');
    await page.getByRole('button',{name:'Начать серию',exact:true}).click();
    if (dev) assert.equal(await page.evaluate(()=>window.__g8.sim().shot.ms),1300);
    assert.equal(await page.locator('.g8-levels button:disabled').count(),3);
    await page.getByRole('button',{name:'Баттерфляй',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Встать',exact:true}).getAttribute('aria-pressed'),'true');
    assert.ok(await page.locator('.g8-stage').evaluate(e=>e.getBoundingClientRect().top>=-1),'whole rink stays visible during play on a short phone');
    await layout('goalie-in-play');
    await page.goto(base+'/play/goalie');
    await page.locator('.g8-canvas').waitFor();
    assert.equal(await page.getByRole('button',{name:/^Юниор/}).getAttribute('aria-pressed'),'true');
    await page.getByRole('button',{name:/^НХЛ/}).click();
    assert.match(await page.locator('.g8-speed').innerText(),/0,80/);
    await page.getByRole('button',{name:'Начать серию',exact:true}).click();
    if (dev) assert.equal(await page.evaluate(()=>window.__g8.sim().shot.ms),800);
    await page.goto(base+'/play/penalty');
    await page.locator('.g8-canvas').waitFor();
    assert.equal(await page.locator('.g8-attempts > span').count(),5);
    assert.equal(await page.getByRole('button',{name:/^Профи/}).getAttribute('aria-pressed'),'true','independent saved difficulty');
    await layout('shootout');
    await page.getByRole('button',{name:'Бросок в «паутину»',exact:true}).click();
    await page.waitForFunction(()=>document.querySelectorAll('.g8-attempts > span:not([data-result=waiting])').length===1);
    await page.locator('.g8-actions button:enabled').first().waitFor();
    assert.equal(await page.locator('.g8-levels button:disabled').count(),3,'cannot reset an unfinished series by changing difficulty');
    await layout('shootout-in-play');
    assert.deepEqual(errors,[],'browser errors');
    await context.close();
  }
  console.log('PASS: Play without daily quests; Hangman hint/win/loss/restart; goalie three real difficulty curves, persistence and controls; shootout scoreboard and shot; mobile320/390.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();});
