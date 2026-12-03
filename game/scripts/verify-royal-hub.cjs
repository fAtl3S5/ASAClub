// Full app, local fixtures only: no live membership requests, purchases or rewards.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { openHub } = require('./verify-hockey.cjs');
const { createPassFixture } = require('./royal-pass-fixture.cjs');
const base = process.env.BASE_URL;
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/royal-season');

async function run() {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  try {
    for (const [width, height] of [[320,568],[390,844],[430,932]]) {
      const { page, context, errors } = await openHub(browser, { width, tab:'squad', reduced:true });
      await page.setViewportSize({width,height});
      await context.route('https://telegram.org/js/telegram-web-app.js', route=>route.fulfill({contentType:'application/javascript',body:'/* Local Telegram bridge fixture. */'}));
      await context.addInitScript(height=>{
        const events={};
        window.Telegram={WebApp:{viewportHeight:height,initData:'',initDataUnsafe:{},ready(){},expand(){},
          onEvent(name,fn){(events[name]??=new Set()).add(fn)},offEvent(name,fn){events[name]?.delete(fn)},
          BackButton:{show(){},hide(){},onClick(){},offClick(){}}}};
      },height);
      const fixture = createPassFixture(), {st} = fixture;
      let membershipLocked = false;
      await context.route('**/api/membership*', route => route.fulfill({json:{enforced:true,member:!membershipLocked,join_url:'https://t.me/example'}}));
      await context.route('**/api/membership/paywall', route => route.fulfill({json:{ok:true}}));
      await context.route('**/api/battlepass**', route => membershipLocked ? route.fulfill({status:403,json:{detail:'membership_required'}}) : fixture.route(route));
      const screenshot = async name => {
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), name+' fits viewport');
        await page.locator('.rp-page img,.rp-dialog img').evaluateAll(async images=>{
          await Promise.all(images.filter(img=>{const r=img.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;}).map(img=>img.decode()));
        });
        await page.screenshot({path:path.join(out,`${name}-${width}.png`),fullPage:true});
      };
      const navigate = async url => { await page.evaluate(url => { history.pushState({},'',url); dispatchEvent(new PopStateEvent('popstate')); },url); };
      const goPlay = async () => { await page.goto(base+'/home'); await page.locator('.hm-form-link').waitFor(); await navigate('/play'); };
      const reload = async () => { await page.goto(base+'/battlepass'); await page.locator('.rp-season-dates').waitFor(); };
      const paidTab = () => page.getByRole('tab',{name:/^Платный/}).click();
      const allLevels = async chapter => { await page.getByRole('button',{name:'Все уровни',exact:true}).click(); await page.getByRole('navigation',{name:'Уровни Royal Pass'}).getByRole('button',{name:chapter,exact:true}).click(); };
      const row = (level,paid=false) => page.locator(`li[aria-label="${paid?'Платный':'Бесплатный'} пасс, уровень ${level}"]`);
      const detail = level => page.getByRole('dialog',{name:`Награда · уровень ${level}`,exact:true});
      const closeReceipt = () => page.getByRole('button',{name:'Отлично!',exact:true}).click();
      const doubleClick = locator => locator.evaluate(button => {button.click();button.click();});
      await goPlay();
      const banner=page.getByRole('link',{name:'Royal Pass: бесплатные и платные награды сезона',exact:true});
      await banner.getByText('Уровень 10 из 30 · 850 XP',{exact:true}).waitFor();
      assert.match(await banner.innerText(),/3 месяца/);
      const box=await banner.boundingBox();assert(box.y>=0&&box.y+box.height<height-75,'Pass visible on first screen');
      assert.equal(await page.locator('.hp-grid .gi').count(),15);
      await screenshot('play');await banner.click();
      await page.locator('.rp-season-dates').waitFor();
      assert.match(await page.locator('.rp-season-dates').innerText(),/31 января 2027/);
      assert.equal(await page.getByRole('progressbar',{name:'Опыт до следующего уровня'}).getAttribute('aria-valuenow'),'63');
      await page.locator('.rp-season-art').evaluate(img=>img.decode());
      assert.equal(await page.locator('.rp-levels .rp-level').count(),1,'Ready rewards shown without scrolling through claimed levels');
      await screenshot('overview');
      await row(10).getByRole('button',{name:'Подробнее о награде уровня 10',exact:true}).click();
      await detail(10).waitFor();assert.match(await detail(10).innerText(),/75–84/);assert.match(await detail(10).innerText(),/300 монет/);
      const tgHeight=height-100;
      await page.evaluate(h=>{window.Telegram.WebApp.viewportHeight=h;document.documentElement.style.setProperty('--tg-safe-bottom','24px');window.dispatchEvent(new Event('asa:viewport-changed'));},tgHeight);
      await page.waitForFunction(h=>document.querySelector('.lk-dialog-layer')?.getBoundingClientRect().height<=h+1,tgHeight,{timeout:10000});
      const claim=detail(10).getByRole('button',{name:'Забрать награду',exact:true});
      const cb=await claim.boundingBox();assert(cb.y>=0&&cb.y+cb.height<=tgHeight-8&&cb.height>=44,'Claim footer reachable above Telegram safe area');
      await screenshot('reward-detail');await doubleClick(claim);
      await page.getByRole('dialog',{name:'Награда уровня 10 получена!',exact:true}).waitFor();
      assert(st.claimed.has(10));assert.equal(st.crystals,6);assert.equal(st.writes.filter(x=>x.includes('/claim/10')).length,1,'Repeated tap grants once');
      await closeReceipt();
      await page.evaluate(()=>{delete window.Telegram.WebApp.viewportHeight;document.documentElement.style.removeProperty('--tg-safe-bottom');window.dispatchEvent(new Event('asa:viewport-changed'));});
      await paidTab();assert.match(await page.locator('.rp-totals').innerText(),/27\s?000/);
      await page.getByRole('button',{name:/^Открыть платный пасс/}).click();
      const purchase=page.getByRole('dialog',{name:'Открыть платный Royal Pass',exact:true});
      await purchase.waitFor();assert(!st.premium);assert.match(await purchase.innerText(),/31 января 2027/);
      await screenshot('purchase');await doubleClick(purchase.getByRole('button',{name:/^Купить за/}));
      await purchase.waitFor({state:'hidden'});assert(st.premium);assert.equal(st.crystals,3);assert.equal(st.writes.filter(x=>x.includes('/unlock')).length,1);
      await row(10,true).getByRole('button',{name:'Подробнее о награде уровня 10',exact:true}).click();
      assert.match(await detail(10).innerText(),/90–94/);assert.match(await detail(10).innerText(),/нужен компаньон/);
      st.lost=true;const before=st.writes.length;await detail(10).getByRole('button',{name:'Забрать награду',exact:true}).click();
      await detail(10).waitFor({state:'hidden'});await page.locator('.rp-notice').filter({hasText:'статус получения подтверждён сервером'}).waitFor();
      assert(st.paid.has(10));assert.equal(st.crystals,4);assert.equal(st.writes.length,before+1,'Lost response recovers without issuing again');
      await allLevels('11–20');assert.match(await row(11,true).innerText(),/30 XP/);assert.equal(await row(11,true).getByRole('button',{name:'Забрать',exact:true}).count(),0);
      await screenshot('locked-levels');
      st.points=2400;st.claimed=new Set(Array.from({length:29},(_,i)=>i+1));st.paid=new Set(st.claimed);
      await reload();await paidTab();await allLevels('21–30');assert.match(await row(30,true).innerText(),/99 OVR/);
      await row(30,true).scrollIntoViewIfNeeded();await screenshot('final-reward');await row(30,true).getByRole('button',{name:'Забрать',exact:true}).click();
      await page.getByRole('dialog',{name:'Награда уровня 30 получена!',exact:true}).waitFor();assert.equal(st.cards.at(-1).rating,99);
      await screenshot('received');await closeReceipt();
      await page.getByRole('button',{name:/^Забрать все награды/}).click();await page.getByRole('dialog',{name:'Твои награды получены!',exact:true}).waitFor();await closeReceipt();
      assert.equal(await page.getByRole('button',{name:/^Забрать все награды/}).count(),0);
      st.season='2027-02-3m';st.start='2027-02-01T00:00:00Z';st.end='2027-05-01T00:00:00Z';st.now='2027-02-16T12:00:00Z';st.step=240;st.points=7200;st.paid.delete(30);st.compensate=true;
      await reload();assert.match(await page.locator('.rp-season-dates').innerText(),/30 апреля 2027/);await paidTab();await allLevels('21–30');
      const coinBefore=st.coins,cardBefore=st.cards.length;await row(30,true).getByRole('button',{name:'Забрать',exact:true}).click();
      const received=page.getByRole('dialog',{name:'Награда уровня 30 получена!',exact:true});await received.waitFor();
      assert.equal(st.coins-coinBefore,11000);assert.equal(st.cards.length,cardBefore);assert.match(await received.innerText(),/Компенсация/);assert.doesNotMatch(await received.innerText(),/Игрок тестовой коллекции/);await closeReceipt();
      st.premium=false;st.crystals=0;st.points=0;st.claimed.clear();st.paid.clear();await reload();await paidTab();
      await page.getByRole('button',{name:/^Открыть платный пасс/}).click();await purchase.waitFor();assert(await purchase.getByRole('button',{name:/^Купить за/}).isDisabled());assert.match(await purchase.innerText(),/Не хватает 3/);
      await purchase.getByRole('button',{name:'Закрыть',exact:true}).click();
      st.fail=true;await page.goto(base+'/battlepass');await page.getByRole('alert').waitFor();st.fail=false;
      await page.getByRole('button',{name:'Повторить загрузку',exact:true}).click();await page.locator('.rp-season-hero').waitFor();
      assert.equal(await page.getByRole('progressbar',{name:'Опыт до следующего уровня'}).getAttribute('aria-valuenow'),'0');
      membershipLocked=true;st.reads=0;await goPlay();await banner.waitFor();await page.waitForTimeout(300);
      assert.equal(st.reads,0);assert.equal(await page.locator('.member-gate').count(),0,'Passive banner preserves membership gate');
      await banner.click();await page.getByRole('dialog',{name:'Нужна подписка на Академию АСА'}).waitFor();
      assert.deepEqual(errors,[]);
      console.log(`PASS ${width}x${height}: season, ready filter, safe-area dialogs, double taps, purchase, lost response, claim-all, real 99 card, duplicate compensation, errors, membership gate`);
      await context.close();
    }
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
