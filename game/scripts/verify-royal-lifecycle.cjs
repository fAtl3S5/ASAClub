// Local-only API lifecycle checks. No real purchases, rewards or account requests.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { openHub } = require('./verify-hockey.cjs');
const { createPassFixture } = require('./royal-pass-fixture.cjs');
const base = process.env.BASE_URL;
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));

const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
async function bounded(promise, label) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label + ' timed out')), 10_000);
    })]);
  } finally { clearTimeout(timer); }
}
function nextSeason(st) {
  Object.assign(st, { season: '2027-02-3m', start: '2027-02-01T00:00:00Z', end: '2027-05-01T00:00:00Z',
    now: '2027-02-01T00:00:01Z', step: 240, points: 0, premium: false, claimed: new Set(), paid: new Set() });
}

async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const { context, page, errors } = await openHub(browser, { width: 390, tab: 'squad', reduced: true });
  let fixture = createPassFixture(), heldRead = null, rotateOnRead = false;
  try {
    page.setDefaultTimeout(12_000);
    await context.route('https://telegram.org/js/telegram-web-app.js', route => route.fulfill({ contentType: 'application/javascript', body: '/* Local fixture. */' }));
    await context.route('**/api/membership*', route => route.fulfill({ json: { enforced: true, member: true } }));
    await context.route('**/api/battlepass**', async route => {
      if (route.request().method() === 'GET') {
        if (heldRead) {
          const hold = heldRead; heldRead = null;
          const snapshot = fixture.view(); fixture.st.reads++;
          hold.arrived.resolve();
          await hold.release.promise;
          await route.fulfill({ json: snapshot });
          hold.finished.resolve();
          return;
        }
        if (rotateOnRead && fixture.st.writes.length) { nextSeason(fixture.st); rotateOnRead = false; }
      }
      return fixture.route(route);
    });
    const reload = async () => {
      await page.goto(base + '/battlepass');
      await page.locator('.rp-season-dates').waitFor();
    };
    const purchase = () => page.getByRole('dialog', { name: 'Открыть платный Royal Pass', exact: true });
    const openPurchase = async () => {
      await page.getByRole('tab', { name: /^Платный/ }).click();
      await page.getByRole('button', { name: /^Открыть платный пасс/ }).click();
      await purchase().waitFor();
    };
    const newSeasonNotice = async () => {
      await page.locator('.rp-notice').filter({ hasText: 'Начался новый сезон Royal Pass' }).waitFor();
      assert.match(await page.locator('.rp-season-dates').innerText(), /30 апреля 2027/);
      assert.equal(await page.locator('.rp-access').innerText(), 'Бесплатный');
      assert.doesNotMatch(await page.locator('.rp-notice').innerText(), /Платный Royal Pass открыт|Платный пасс открыт/);
    };

    // A refresh can start in the same event turn as a tap, before disabled buttons paint.
    // Its old response is released only after the mutation and authoritative read finish.
    for (const action of ['claim', 'unlock']) {
      fixture = createPassFixture();
      await reload();
      if (action === 'unlock') await openPurchase();
      const button = action === 'claim'
        ? page.locator('li[aria-label="Бесплатный пасс, уровень 10"]').getByRole('button', { name: 'Забрать', exact: true })
        : purchase().getByRole('button', { name: /^Купить за/ });
      await button.waitFor();
      assert.equal(await button.isDisabled(), false);
      const hold = { arrived: deferred(), release: deferred(), finished: deferred() };
      heldRead = hold;
      await button.evaluate(button => {
        const original = Date.now;
        Date.now = () => original() + 61_000;
        window.dispatchEvent(new Event('focus'));
        document.dispatchEvent(new Event('visibilitychange'));
        button.click();
        Date.now = original;
      });
      await bounded(hold.arrived.promise, 'Delayed refresh request');
      try {
        if (action === 'claim') {
          await page.getByRole('dialog', { name: 'Награда уровня 10 получена!', exact: true }).waitFor();
          await page.waitForFunction(() => !document.querySelector('.rp-claim-all'));
        } else {
          await purchase().waitFor({ state: 'hidden' });
          await page.locator('.rp-access').filter({ hasText: 'Платный открыт' }).waitFor();
        }
        // Initial + held refresh + post-mutation refresh. Focus and visibility are deduplicated.
        await page.waitForFunction(() => !document.querySelector('.rp-button:disabled')?.textContent?.includes('Получаем'));
        assert.equal(fixture.st.writes.length, 1, action + ' makes one mutation');
        assert.equal(fixture.st.reads, 3, action + ' uses a single refresh plus one reconciliation');
      } finally {
        hold.release.resolve();
        await bounded(hold.finished.promise, 'Released stale response');
      }
      // Allow the released JSON response and React commit, then inspect user-visible state.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      if (action === 'claim') {
        await page.getByRole('button', { name: 'Отлично!', exact: true }).click();
        assert.equal(await page.locator('.rp-claim-all').count(), 0, 'stale GET cannot restore a claimed reward');
        assert(fixture.st.claimed.has(10)); assert.equal(fixture.st.crystals, 6);
      } else {
        assert.equal(await page.locator('.rp-access').innerText(), 'Платный открыт', 'stale GET cannot close purchased access');
        assert.equal(fixture.st.crystals, 2); assert(fixture.st.premium);
      }
      console.log('PASS delayed stale GET after ' + action + ': one write, deduplicated reads, current state retained');
    }

    fixture = createPassFixture(); await reload(); await openPurchase();
    nextSeason(fixture.st);
    const crystalsBefore = fixture.st.crystals;
    const staleResponse = page.waitForResponse(response => response.url().includes('/api/battlepass/unlock'));
    await purchase().getByRole('button', { name: /^Купить за/ }).click();
    assert.equal((await staleResponse).status(), 409);
    await purchase().waitFor({ state: 'hidden' }); await newSeasonNotice();
    assert.equal(fixture.st.crystals, crystalsBefore); assert.equal(fixture.st.writes.length, 1); assert.equal(fixture.st.premium, false);
    console.log('PASS stale season confirmation: 409, no crystal charge, new season shown');

    fixture = createPassFixture(); await reload(); await openPurchase(); rotateOnRead = true;
    await purchase().getByRole('button', { name: /^Купить за/ }).click();
    await purchase().waitFor({ state: 'hidden' }); await newSeasonNotice();
    assert.equal(fixture.st.crystals, 2, 'the confirmed old-season purchase is charged once');
    assert.equal(fixture.st.writes.length, 1); assert.equal(fixture.st.premium, false);
    console.log('PASS successful purchase followed by season rollover: accurate notice, no automatic renewal');

    fixture = createPassFixture(); fixture.st.now = '2027-01-31T23:59:58Z';
    let timerReads = 0;
    const timerRoute = async route => {
      if (route.request().method() === 'GET' && ++timerReads === 2) nextSeason(fixture.st);
      return fixture.route(route);
    };
    await context.route('**/api/battlepass**', timerRoute);
    await reload();
    await newSeasonNotice();
    assert.equal(timerReads, 2, 'boundary timer requests exactly one new season');
    assert.equal(fixture.st.writes.length, 0, 'boundary refresh never purchases or claims');
    await context.unroute('**/api/battlepass**', timerRoute);
    console.log('PASS season boundary timer: automatic GET refresh, no mutation');
    assert.deepEqual(errors, []);
  } finally {
    if (heldRead) heldRead.release.resolve();
    await context.close(); await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
