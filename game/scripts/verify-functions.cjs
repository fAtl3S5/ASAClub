// Offline browser contract: no Telegram account, athlete data or live provider.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/functions');
const groups = { state: ['recovery','health/daily','health/cardio','health/pain'], nutrition: ['health/meal','health/hydration','health/energy','nutrition'], body: ['health/body','bodyfat','strength','mobility'], mind: ['health/cognitive?game=reaction','health/cognitive?game=sequence','health/cognitive?game=numbers'], health: ['habits','health/lab','health/supplement','health/caffeine','health/tobacco'] };
let browser;
(async () => {
  fs.mkdirSync(out, { recursive:true });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport:{ width:390, height:900 } });
  page.setDefaultTimeout(10000);
  const errors = [], requests = [], athleteImages = [];
  let age = 14;
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (p.endsWith('/asa-ice-athlete.png')) athleteImages.push(p);
    if (url.origin !== new URL(base).origin) return route.fulfill({ contentType:'text/javascript', body:'' });
    if (!p.startsWith('/api/')) return route.continue();
    requests.push([p, req.method()]);
    const reply = json => route.fulfill({ json });
    if (p === '/api/me') return reply({ tg_id:1, profile_name:'Атлет', age, coins:120, total_xp:200, streak_days:3 });
    if (p === '/api/economy') return reply({ crystals:{ balance:0 }, royal_pass:{ active:false } });
    if (p === '/api/health-records/access') return reply({ min_age:0, today:'2026-10-09' });
    if (p === '/api/health-records') return reply({ items:[], truncated:false });
    if (p === '/api/health-records/calculate') return reply({ result:{ notice:'Параметры можно сохранить в дневнике. Взрослые формулы не учитывают рост юного атлета.' } });
    if (p === '/api/measurements/nutrition' && req.method() === 'POST') return reply({ ok:true, mode:'journal', notice:'Для растущего атлета рацион составляют индивидуально с педиатром или спортивным диетологом.' });
    if (p.endsWith('/history')) return reply([]);
    return reply([]);
  });
  const layout = async () => {
    await page.locator('.asa-session-splash, #asa-startup').waitFor({ state:'detached' });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'horizontal overflow');
    assert.equal(await page.getByText(/18\+|от 18 лет|с 18 лет/).count(), 0);
    const nav = await page.locator('.bottom-nav').boundingBox();
    assert.equal(Math.round(nav.y + nav.height),900);
    assert.equal(await page.locator('.bottom-nav a.active').getAttribute('href'),'/functions');
  };
  for (const width of [320,390,430,1440]) {
    await page.setViewportSize({ width, height:900 });
    await page.goto(base + '/functions');
    await page.locator('.fc-category').last().waitFor();
    assert.equal(await page.locator('.fc-category').count(),5);
    assert.equal(await page.locator('.fc-category img').count(),0,'category photos removed');
    assert.equal(await page.locator('.fc-category-art > svg[data-icon]').count(),5,'current ASA artwork');
    assert.equal(await page.locator('.fc-category-art [data-icon=dot]').count(),0,'all artwork resolves');
    for (const icon of await page.locator('.fc-category-art > svg').all()) {
      const bounds = await icon.boundingBox();
      assert.ok(Math.abs(bounds.width - 28) < 1,'category icon width');
      assert.ok(Math.abs(bounds.height - 28) < 1,'category icons do not stretch');
    }
    await layout();
    assert.ok(await page.locator('.ice-backdrop-canvas').evaluate(el => Number(getComputedStyle(el).opacity) <= .3), 'backdrop must stay subdued');
    for (const card of await page.locator('.fc-category').all()) {
      const box = await card.boundingBox();
      assert.ok(box.height >= 70 && box.height <= 130, 'compact category height at '+width);
      assert.ok(await card.evaluate(el => {
        const bounds = el.getBoundingClientRect();
        return [...el.querySelectorAll('h3,.fc-category-count')].every(text => {
          const rect = text.getBoundingClientRect();
          return rect.left >= bounds.left && rect.right <= bounds.right && rect.bottom <= bounds.bottom;
        });
      }), 'category copy fits at '+width);
    }
    assert.ok(await page.locator('.ice-backdrop-canvas').evaluate(canvas => {
      const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      let lit = 0;
      for (let i=0;i<pixels.length;i+=16) if (pixels[i]+pixels[i+1]+pixels[i+2]>55) lit++;
      return canvas.width >= innerWidth && canvas.height >= innerHeight && lit > 100;
    }), 'nonblank full-size abstract backdrop at '+width);
    await page.screenshot({ path:path.join(out,'categories-'+width+'.png'), fullPage:true });
    await page.locator('.fc-category').last().scrollIntoViewIfNeeded();
    await page.screenshot({ path:path.join(out,'categories-bottom-'+width+'.png') });
    for (const [id, urls] of Object.entries(groups)) {
      await page.locator('.fc-category[href="/functions/'+id+'"]').click();
      await page.locator('.fc-tool-link').last().waitFor();
      assert.deepEqual(await page.locator('.fc-tool-link').evaluateAll(els => els.map(el => el.getAttribute('href'))),urls.map(url => '/' + url));
      assert.equal(await page.locator('.fc-tool-link .fn-emblem > svg.lucide').count(),urls.length);
      const icons = await page.locator('.fc-tool-link .fn-emblem > svg').evaluateAll(els => els.map(el => el.innerHTML));
      assert.equal(new Set(icons).size,icons.length);
      assert.equal(await page.locator('.fn-emblem :is(filter,use,linearGradient)').count(),0,'no inflated/glossy icon rendering');
      for (const icon of await page.locator('.fn-emblem > svg').all()) {
        assert.equal(await icon.getAttribute('viewBox'),'0 0 24 24');
        assert.equal(await icon.getAttribute('preserveAspectRatio'),'xMidYMid meet');
        const bounds = await icon.boundingBox();
        assert.equal(bounds.width,26,'consistent icon width');
        assert.equal(bounds.height,26,'icons must not stretch');
        assert.ok(await icon.evaluate(el => {
          const svg = el.getBoundingClientRect(), holder = el.parentElement.getBoundingClientRect();
          return Math.abs((svg.left+svg.right)-(holder.left+holder.right)) < 1
            && Math.abs((svg.top+svg.bottom)-(holder.top+holder.bottom)) < 1;
        }), 'optically centered icon frame');
      }
      for (const button of await page.locator('.fc-tool-link').all()) {
        const box = await button.boundingBox();
        assert.ok(box.height >= 72 && box.height <= 110, 'compact, touch-friendly tool at '+width);
        assert.ok(await button.evaluate(el => {
          const style = getComputedStyle(el);
          const text = el.querySelector('.fc-tool-copy');
          const arrow = el.lastElementChild.getBoundingClientRect();
          return style.borderBottomStyle === 'solid' && text.scrollWidth <= text.clientWidth + 1
            && text.getBoundingClientRect().right <= arrow.left;
        }), 'compact tool rows and non-overlapping text');
      }
      await layout();
      await page.screenshot({ path:path.join(out,id+'-'+width+'.png'), fullPage:true });
      {
        for (const url of urls) {
          await page.locator('.fc-tool-link[href="/'+url+'"]').click();
          await page.locator('.fn-measure-heading h1').waitFor();
          await require('./measurement-layout.cjs')(page);
          assert.equal(await page.locator('.state-tabs button').count(),3,'all tools have a consistent workspace');
          await layout();
          if (url.includes('?game=')) {
            const title = await page.locator('.fn-measure-heading h1').innerText();
            assert.equal(await page.getByRole('button',{ name:title, exact:true }).getAttribute('aria-pressed'),'true');
          }
          if (width === 390) await page.screenshot({ path:path.join(out,url.replace(/[^a-z]/g,'-')+'.png'), fullPage:true });
          await page.locator('.fn-tool-top .fn-back').click();
          await page.waitForURL('**/functions/'+id);
        }
      }
      await page.locator('.fc-group > .fc-back').click();
    }
  }
  await page.setViewportSize({ width:390, height:900 });
  await page.goto(base+'/health/cognitive?game=numbers');
  await page.getByRole('button',{ name:'Начать', exact:true }).click();
  await page.locator('.memory-number').waitFor();
  await page.getByRole('button',{ name:'Последовательность', exact:true }).click();
  await page.getByRole('button',{ name:'Начать', exact:true }).waitFor();
  await page.goBack();
  await page.getByRole('heading',{ name:'Память чисел', exact:true }).waitFor();
  await page.waitForTimeout(2300);
  assert.equal(await page.locator('.memory-number').count(),0,'old game timer leaked');
  await page.goto(base+'/nutrition');
  await page.locator('[name=age]').fill('14');
  await page.locator('[name=height_cm]').fill('165');
  await page.locator('[name=weight_kg]').fill('55');
  assert.equal(await page.locator('[name=goal] option').count(),1);
  await page.getByRole('button',{ name:'Рассчитать и сохранить',exact:true }).click();
  await page.locator('.fn-nutrition-notice').waitFor();
  assert.equal(await page.locator('.fn-nutrition-notice a').getAttribute('href'),'/health/meal');
  age = null;
  await page.goto(base+'/health/lab');
  await page.locator('.health-form').waitFor();
  await layout();
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto(base+'/functions');
  assert.equal(await page.locator('.fc-category').first().evaluate(el => getComputedStyle(el).transitionDuration),'0s');
  assert.equal(await page.locator('.fc-category').first().evaluate(el => getComputedStyle(el).transform),'none');
  assert.equal(await page.locator('.fc-category').first().evaluate(el => getComputedStyle(el,'::after').animationName),'none');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.locator('.fc-category').first().hover();
  assert.equal(await page.locator('.fc-category').first().evaluate(el => getComputedStyle(el).transform),'none','catalog does not tilt or move');
  await page.mouse.move(0,0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(athleteImages,[],'Functions must not load the old hockey-player backdrop');
  console.log('PASS: 5 compact categories, 20 tools, ASA category artwork, 320/390/430/1440px, all tool navigation, cognitive deep links/back/timer cancellation, young nutrition journal, unknown age, reduced motion. Full App, offline fixtures.');
  await browser.close();
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode=1; });
