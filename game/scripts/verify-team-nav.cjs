// Local-only UI regression: four compact team cards, base spacing, store tutorial and motion.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5177';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Local QA only');
const output = path.resolve(process.env.SHOT_DIR || '.visual-check/team-nav');
const baseFixture = JSON.parse(fs.readFileSync(path.join(__dirname, '../.visual-check/manager-base-fixture.json'), 'utf8'));
fs.mkdirSync(output, { recursive: true });
const report = { ok: false, layouts: [], tutorials: [], motion: null };

async function cardsTutorial(browser, width) {
  const { context, page, errors, st } = await openHub(browser, { width, tab: 'play', starter: false, reduced: true });
  const writes = [], steps = [];
  const tutorial = { status: 'active', current: 'cards', total_reward: 600, earned: 100, line_missing: [],
    steps: ['club', 'cards', 'line', 'match', 'base', 'locker'].map((id, index) => ({ id, title: id, reward: 100, done: index < 1, claimed: index < 1 })) };
  await context.route('**/api/hockey/tutorial**', route => route.fulfill({ json: tutorial }));
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) writes.push(request.url());
  });
  const spotlight = async (selector, click = true) => {
    await page.waitForFunction(selector => {
      const target = document.querySelector(selector), ring = document.querySelector('.hm6-spot[data-step="cards"] .hm6-ring');
      if (!target || !ring) return false;
      const t = target.getBoundingClientRect(), r = ring.getBoundingClientRect();
      return t.width > 0 && r.left <= t.left && r.top <= t.top && r.right >= t.right - 1 && r.bottom >= t.bottom - 1
        && r.width < t.width + 16 && r.height < t.height + 16;
    }, selector, { timeout: 15000 });
    const target = await page.locator(selector).evaluate(el => {
      const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { label: el.textContent, top: r.top, bottom: r.bottom, viewportHeight: innerHeight, hit: !!hit && el.contains(hit) };
    });
    assert.ok(target.hit && target.top >= 0 && target.bottom <= target.viewportHeight, `Usable tutorial target: ${JSON.stringify(target)}`);
    assert.equal(await page.locator('.hm6-coach').count(), 0, 'Tutorial keeps its target');
    steps.push({ selector, ...target, tip: await page.locator('.hm6-tip-text').textContent() });
    if (click) await page.locator(selector).click();
  };
  try {
    // An earlier perk visit must not strand a new player after entering the store.
    await page.goto(`${base}/cardgame?tab=play&store=perks`);
    await spotlight('.hut-modes a[href*="tab=shop"]');
    await page.waitForURL(url => url.searchParams.get('tab') === 'shop');
    const packs = page.getByRole('group', { name: 'Разделы магазина' }).getByRole('button', { name: 'Паки', exact: true });
    if (await packs.getAttribute('aria-pressed') !== 'true') await spotlight('.hut-store-tabs .hk-choice:first-child');
    await spotlight('.hk-pack[aria-label="Стартовый набор"] .hk-btn', false);
    assert.ok(steps[0].tip.includes('Магазин'));
    assert.equal(st.starterClaimed, false, 'Navigation never claims the pack');
    assert.deepEqual(writes, []); assert.deepEqual(errors, []);
    await page.screenshot({ path: path.join(output, `cards-tutorial-${width}.png`) });
    return { width, steps, writes: 0, errors };
  } catch (error) {
    await page.screenshot({ path: path.join(output, `cards-tutorial-failure-${width}.png`) }).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const width of (process.env.ONLY_MOTION || process.env.ONLY_TUTORIAL ? [] : [320, 390, 1280])) {
      const { context, page, errors } = await openHub(browser, { width, tab: 'play', starter: false, reduced: true });
      const writes = [];
      page.on('request', request => {
        if (new URL(request.url()).pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) writes.push(request.url());
      });
      await context.route('**/api/hockey/base', route => route.fulfill({ json: baseFixture }));
      try {
        const nav = page.getByRole('navigation', { name: 'Управление командой' });
        await nav.waitFor();
        assert.equal(await nav.getByRole('button').count(), 4);
        await nav.scrollIntoViewIfNeeded();
        const geometry = await nav.locator('.hm-team-action').evaluateAll(cards => cards.map(el => {
          const r = el.getBoundingClientRect(), title = el.querySelector('b').getBoundingClientRect(), note = el.querySelector('small').getBoundingClientRect();
          return { id: el.dataset.tile, x: r.x, y: r.y, w: r.width, h: r.height, title: title.y-r.y, note:note.y-r.y, innerOverflow: el.scrollWidth>el.clientWidth+1 };
        }));
        assert.deepEqual(geometry.map(g => g.id), ['squad', 'base', 'achievements', 'perks']);
        assert.ok(geometry.every(g => !g.innerOverflow && g.h >= 44 && g.h <= 180), 'Compact cards fit their contents');
        assert.equal(new Set(geometry.map(g => Math.round(g.y))).size, width >= 900 ? 1 : 2, 'No separate fifth row');
        for (const g of geometry) {
          assert.ok(Math.abs(g.w-geometry[0].w)<1);
          assert.ok(Math.abs(g.h-geometry[0].h)<1);
          assert.ok(Math.abs(g.title-geometry[0].title)<1);
          assert.ok(Math.abs(g.note-geometry[0].note)<1);
        }
        assert.equal(await hOverflow(page),0);
        assert.equal(await nav.getAttribute('data-animate'),'false');
        assert.equal(await nav.locator('.hm-team-action').first().evaluate(el => getComputedStyle(el,'::after').animationName),'none');
        await nav.getByRole('button',{name:'Состав',exact:true}).focus();
        assert.equal(await nav.getByRole('button',{name:'Состав',exact:true}).evaluate(el => el.matches(':focus-visible')),true);
        await nav.getByRole('button',{name:'Состав',exact:true}).evaluate(el=>el.blur());
        await nav.screenshot({ path:path.join(output,`team-nav-${width}.png`) });
        let mapGap;
        for (const [tile, tab] of [['squad','squad'],['base','base'],['achievements','achievements']]) {
          await nav.locator(`[data-tile='${tile}']`).click();
          await page.waitForURL(url => url.searchParams.get('tab')===tab);
          await page.locator('.hk-club').waitFor();
          if (tab === 'base') {
            const section = page.getByRole('region', { name: 'База и раздевалка', exact: true });
            await section.locator('.hb9-destinations').waitFor();
            await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.ready === '1', null, { timeout: 90000 });
            mapGap = await section.evaluate(el => el.querySelector('.hb9-destinations').getBoundingClientRect().top - el.querySelector('.hut-campus').getBoundingClientRect().bottom);
            assert.ok(mapGap >= 12 && mapGap <= 16, `Map-to-cards gap: ${mapGap}px`);
            assert.equal(await section.locator('.hb9-destination').count(), 2);
            assert.equal(await hOverflow(page), 0);
            await section.screenshot({ path: path.join(output, `base-gap-${width}.png`) });
          }
          await page.getByRole('button',{name:'Назад: моя команда',exact:true}).click();
          await nav.waitFor();
        }
        // The perk shortcut wins over an earlier packs URL; packs remain in the store.
        await page.goto(`${base}/cardgame?tab=play&store=packs`);
        await nav.waitFor();
        await nav.locator('[data-tile="perks"]').click();
        await page.waitForURL(url => url.searchParams.get('tab') === 'shop' && url.searchParams.get('store') === 'perks');
        const store = page.getByRole('group', { name: 'Разделы магазина' });
        await store.waitFor();
        assert.equal(await store.getByRole('button', { name: 'Перки', exact: true }).getAttribute('aria-pressed'), 'true');
        await store.getByRole('button', { name: 'Паки', exact: true }).click();
        await page.locator('.hk-pack[aria-label="Стартовый набор"]').waitFor();
        assert.equal(await store.getByRole('button', { name: 'Паки', exact: true }).getAttribute('aria-pressed'), 'true');
        assert.deepEqual(writes, []); assert.deepEqual(errors, []);
        const result = { width, geometry, mapGap, transitions: 5, writes: 0, errors };
        report.layouts.push(result);
        console.log(JSON.stringify(result));
      } finally { await context.close(); }
    }
    for (const width of (process.env.ONLY_MOTION ? [] : [320, 390, 1280])) {
      const result = await cardsTutorial(browser, width);
      report.tutorials.push(result);
      console.log(JSON.stringify({ width, tutorialTargets: result.steps.length, writes: 0 }));
    }
    const { context, page } = await openHub(browser,{width:390,tab:'play',reduced:false});
    try {
      await context.addInitScript(() => {
        Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>8});
        Object.defineProperty(navigator,'deviceMemory',{get:()=>8});
      });
      await page.goto(`${base}/cardgame?tab=play`);
      const nav = page.locator('.hm-team-nav');
      await nav.waitFor();
      await nav.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('.hm-team-nav')?.dataset.animate==='true');
      console.log('Motion visible: enabled');
      assert.equal(await nav.locator('.hm-team-action').first().evaluate(el=>getComputedStyle(el,'::after').animationName),'hm-team-shine');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>document.querySelector('.hm-team-nav')?.dataset.animate==='false');
      console.log('Motion reduced preference: disabled');
      assert.equal(await nav.locator('.hm-team-action').first().evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.setViewportSize({width:390,height:200});
      await page.locator('.hut-top').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('.hm-team-nav')?.dataset.animate==='false');
      await page.setViewportSize({width:390,height:800});
      await nav.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('.hm-team-nav')?.dataset.animate==='true');
      await page.evaluate(() => { document.documentElement.dataset.lowPower='1'; });
      assert.equal(await nav.locator('.hm-team-action').first().evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
      console.log('Motion: visible on, offscreen paused, reduced-motion disabled, low-power disabled');
      report.motion = { visible: true, offscreenPaused: true, reducedMotionDisabled: true, lowPowerDisabled: true };
    } finally { await context.close(); }
    report.ok = true;
  } finally {
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
