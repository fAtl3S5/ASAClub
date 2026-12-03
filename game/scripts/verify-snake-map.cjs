// Real app, mocked account. Compare the playable area with the previous phone layout.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5177';
const dev = !process.env.PRODUCTION_BUILD;
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/snake-map');
let browser;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  for (const [width, height, previousArea] of [[320,568,218*288], [390,844,308*408], [430,932,371.75*493]]) {
    const { page, context, errors } = await openHub(browser, { width, tab: 'squad', reduced: true });
    await page.setViewportSize({ width, height });
    await page.goto(base + '/play/snake');
    await page.locator('.arc-sn-ice').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.querySelector('.arc-sn-ice').clientWidth !== 360);
    const size = await page.evaluate(() => {
      const ice = document.querySelector('.arc-sn-ice').getBoundingClientRect();
      const controls = document.querySelector('.arc-sn-controls').getBoundingClientRect();
      const nav = document.querySelector('nav.bottom-nav');
      const navTop = Math.min(nav.getBoundingClientRect().top, ...[...nav.querySelectorAll('*')].map(e => e.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>r.top));
      return { width: ice.width, height: ice.height, top: ice.top, bottom: controls.bottom, navTop, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    assert.ok(size.width * size.height > previousArea * 1.1, width + ': at least 10% more visible playing area');
    assert.ok(size.top >= 0 && size.bottom <= size.navTop - 4, width + ': rink and all arrows above navigation');
    assert.equal(size.overflow, false);
    assert.equal(await page.locator('.arc-sn-key').count(), 4);
    assert.ok(await page.locator('.arc-sn-key').evaluateAll(bs => bs.every(b => b.getBoundingClientRect().height >= 44)));
    await page.screenshot({ path: path.join(out, `snake-${width}.png`) });
    if (dev) await page.evaluate(() => { const s=window.__snake(); s.food={x:s.cur[0].x,y:s.cur[0].y-1}; });
    await page.getByRole('button', {name:'Начать',exact:true}).click();
    await page.getByRole('button', {name:'Пауза',exact:true}).click();
    if (dev) {
      assert.equal(await page.evaluate(()=>window.__snake().score),1,'puck collection and score survive bigger grid');
      assert.equal(await page.evaluate(()=>window.__snake().running),false);
      assert.equal(await page.evaluate(()=>localStorage.getItem('asa.snake.best')),'1');
    }
    await page.getByRole('button', {name:'Вправо',exact:true}).click();
    if (dev) await page.waitForFunction(()=>window.__snake().dir==='right');
    await page.getByRole('button', {name:'Пауза',exact:true}).click();
    const rink = await page.locator('.arc-sn-ice').boundingBox();
    await page.mouse.move(rink.x+rink.width/2,rink.y+rink.height/2);
    await page.mouse.down();
    await page.mouse.move(rink.x+rink.width/2,rink.y+rink.height/2+40,{steps:3});
    await page.mouse.up();
    if (dev) await page.waitForFunction(()=>window.__snake().dir==='down');
    await page.getByRole('button',{name:'Пауза',exact:true}).click();
    await page.setViewportSize({width,height:height+70});
    if (dev) assert.equal(await page.evaluate(()=>window.__snake().score),1,'resize keeps the game state');
    await page.getByRole('button',{name:'Играть',exact:true}).click();
    await page.getByRole('button',{name:'Ещё раз',exact:true}).waitFor();
    await page.getByRole('button',{name:'Ещё раз',exact:true}).click();
    await page.getByRole('button',{name:'Начать',exact:true}).waitFor();
    assert.deepEqual(errors,[],'browser errors');
    console.log(`PASS ${width}x${height}: rink ${size.width}x${size.height}, arrows fit, start/pause/buttons/swipe/collision/restart/resize`);
    await context.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();});
