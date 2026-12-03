// Mobile collection / shop / detail regression with mocked account data. No live account writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow, SQUAD_PLAYERS } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL.replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/premium-cards'); fs.mkdirSync(out, { recursive: true });
const tiers = ['bronze', 'silver', 'gold', 'elite', 'legend', 'icon'];
const players = tiers.map((tier, i) => ({ ...SQUAD_PLAYERS[i], id: `qa-${tier}`, latin_name: ['Wayne Gretzky','Connor McDavid','Auston Matthews','Sidney Crosby','Alexander Ovechkin','Pavel Datsyuk'][i], ovr: [65,75,83,88,96,99][i], special: tier === 'icon' ? 'icon' : null }));

async function layout(page, label) {
  const cards = await page.locator('.pc8').evaluateAll(cards => cards.map(card => {
    const center = element => { const r = element.getBoundingClientRect(); return r.left + r.width / 2; };
    const face = card.querySelector('.pc8-face'), photo = card.querySelector('.pc8-photo');
    const stats = [...card.querySelectorAll('.pc8-stats > span')].map(cell => {
      const r = cell.getBoundingClientRect();
      return [...cell.children].every(child => { const c = child.getBoundingClientRect(); return c.left >= r.left - 1 && c.right <= r.right + 1; });
    });
    return { delta: center(card) - center(card.parentElement), photoDelta: center(photo) - center(face), statsFit: stats.every(Boolean) };
  }));
  assert.ok(cards.length, `${label}: rendered cards`);
  assert.ok(cards.every(c => Math.abs(c.delta) < 1 && Math.abs(c.photoDelta) < 1 && c.statsFit), `${label}: centered portraits and readable stats ${JSON.stringify(cards)}`);
  assert.equal(await hOverflow(page), 0, `${label}: no horizontal overflow`);
  return cards.length;
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const report = [];
  try {
    for (const width of [320, 390, 768]) {
      const { page, context, errors, st } = await openHub(browser, { width, tab: 'collection', catalog: players, reduced: false });
      try {
        await page.locator('.pc8.c8t-legend').waitFor();
        const premium = page.locator('.pc8.c8t-legend').first(); await premium.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('.pc8.c8t-legend')?.dataset.motion === 'on');
        const before = await premium.locator('.pc8-insignia').evaluate(el => getComputedStyle(el).transform);
        await page.waitForTimeout(850);
        const after = await premium.locator('.pc8-insignia').evaluate(el => getComputedStyle(el).transform);
        assert.notEqual(before, after, 'Premium ornament visibly moves');
        assert.equal(await page.locator('.pc8:is(.c8t-bronze,.c8t-silver,.c8t-gold)').evaluateAll(cards => cards.flatMap(c => c.getAnimations({subtree:true})).filter(a => a.effect.getTiming().iterations === Infinity).length), 0, 'Ordinary cards have no decoration loop');
        await layout(page, `collection ${width}`);
        await page.screenshot({ path: path.join(out, `collection-${width}.png`), fullPage: true });
        // An out-of-view card must stop consuming animation frames.
        await premium.evaluate(el => { el.style.position='fixed'; el.style.top='200vh'; });
        await page.waitForFunction(() => document.querySelector('.pc8.c8t-legend')?.dataset.motion === 'off');
        assert.ok(await premium.evaluate(el => el.getAnimations({subtree:true}).every(a => a.playState === 'paused')), 'Offscreen decoration pauses');
        await premium.evaluate(el => { el.style.position=''; el.style.top=''; });
        await premium.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('.pc8.c8t-legend')?.dataset.motion === 'on');
        await page.emulateMedia({ reducedMotion:'reduce' });
        assert.equal(await premium.evaluate(el => el.getAnimations({subtree:true}).length), 0, 'Reduced-motion preference removes loops');
        await page.emulateMedia({ reducedMotion:'no-preference' });
        for (const attribute of ['data-lite', 'data-low-power']) {
          await page.evaluate(name => document.documentElement.setAttribute(name, '1'), attribute);
          assert.equal(await premium.evaluate(el => el.getAnimations({subtree:true}).length), 0, `${attribute}: no decorative animation`);
          await page.evaluate(name => document.documentElement.removeAttribute(name), attribute);
        }
        await premium.locator('..').click();
        await page.getByRole('dialog').waitFor();
        await layout(page, `detail ${width}`);
        await page.screenshot({ path: path.join(out, `detail-${width}.png`) });
        await page.keyboard.press('Escape');
        await page.goto(`${base}/cardgame?tab=shop&store=players`);
        await page.locator('.pc8.c8t-legend').waitFor();
        await layout(page, `shop ${width}`);
        await context.route(/\/api\/hockey\/market(?:\?|$)/, route => {
          const mine = new URL(route.request().url()).searchParams.has('mine');
          return route.fulfill({ json: { total: mine ? 0 : players.length, items: mine ? [] : players.map((p, i) => ({
            id:i+1, kind:'fixed', price:1000, seller:'Тестовый клуб', seller_is_me:false,
            player:{...p, owned:false}, created_at:'2026-11-15T00:00:00',
          })) } });
        });
        await page.goto(`${base}/cardgame?tab=market`);
        const marketLegend = page.locator('.hm7-lot-top.c8t-legend'); await marketLegend.waitFor();
        await marketLegend.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('.hm7-lot-top.c8t-legend')?.dataset.motion === 'on');
        assert.ok(await marketLegend.evaluate(el => el.getAnimations({subtree:true}).some(a => a.playState === 'running')), 'Premium market frame animates');
        assert.ok(await page.locator('.hm7-lot-top').evaluateAll(cards => cards.every(card => {
          const r=card.getBoundingClientRect(), image=card.querySelector('img')?.getBoundingClientRect();
          return !image || Math.abs(image.left+image.width/2-r.left-r.width/2)<1;
        })), 'Market portraits stay centered');
        assert.equal(await hOverflow(page), 0);
        await page.screenshot({path:path.join(out, `market-${width}.png`), fullPage:true});
        assert.deepEqual(errors, []); assert.deepEqual(st.writes, []);
        report.push({ width, centered: true, animated: true, offscreenPaused: true, reducedMotion: true, lowPower: true, writes: 0 });
      } finally { await context.close(); }
    }
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
