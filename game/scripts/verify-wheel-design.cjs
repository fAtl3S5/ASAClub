// Full App with in-memory outcomes. No API request reaches a backend.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = (process.env.BASE_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), 'Use a local frontend');
const output = process.env.SHOT_DIR || path.join(__dirname, '../.visual-check/wheel-design');
const prizes = [
  ['c20', '+20 ₳', 'coin', 'coins', 20], ['c50', '+50 ₳', 'coin', 'coins', 50],
  ['c80', '+80 ₳', 'coin', 'coins', 80], ['c120', '+120 ₳', 'coin', 'coins', 120],
  ['card_r', 'Карта Редкая', 'card', 'card_rare', 0], ['c200', '+200 ₳', 'coin', 'coins', 200],
  ['c300', '+300 ₳', 'coin', 'coins', 300], ['c500', '+500 ₳', 'coin', 'coins', 500],
  ['card_e', 'Карта Эпик', 'card', 'card_epic', 0], ['c1000', '+1000 ₳', 'gem', 'coins', 1000],
  ['jackpot', 'ДЖЕКПОТ 1500 ₳', 'gem', 'jackpot', 1500], ['c15', '+15 ₳', 'coin', 'coins', 15],
].map(([key, label, glyph, type, amount], index) => ({ key, label, glyph, type, amount, color: index % 2 ? '#19b4e8' : '#235be5' }));
let browser;
const errors = [], unexpected = [], results = [];

(async () => {
  fs.mkdirSync(output, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  for (const [run, width] of [320, 390, 768, 1280].entries()) {
    const context = await browser.newContext({ viewport: { width, height: width === 320 ? 740 : 900 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    let bank = 50000, free = true, cost = 150, spins = 0, statusReads = 0, target = [0, 4, 8, 10][run];
    let held = null, hold = false, statusError = false, spinError = false, mismatch = false;
    const cooldown = new Date(Date.now() + 86400000).toISOString();
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url()), method = request.method(), p = url.pathname;
      const ok = json => route.fulfill({ json });
      if (p.startsWith('/api/') || ['fetch', 'xhr'].includes(request.resourceType()) || !['GET', 'HEAD'].includes(method)) {
        if (p === '/api/me' && method === 'GET') return ok({ tg_id: 1, profile_name: 'Атлет ASA', coins: bank, total_xp: 0, current_rank: 'Новичок', achievements: [] });
        if (p === '/api/ranks' && method === 'GET') return ok([{ name: 'Новичок', xp_required: 0 }]);
        if (p === '/api/economy' && method === 'GET') return ok({ crystals: { available: false, balance: null } });
        if (p === '/api/wheel/status' && method === 'GET') {
          statusReads++;
          return statusError ? route.fulfill({ status: 503, json: { detail: 'Unavailable' } }) : ok({ prizes, coins: bank, spin_cost: cost, free_available: free, next_free_at: free ? null : cooldown });
        }
        if (p === '/api/wheel/spin' && method === 'POST') {
          spins++;
          assert.deepEqual(request.postDataJSON(), {}, 'Outcome is never chosen by the frontend');
          const prize = prizes[target], wasPaid = !free;
          if (wasPaid) bank -= cost;
          bank += prize.amount; free = false;
          const response = { ok: true, prize_index: mismatch ? (target + 1) % prizes.length : target, prize, reward_text: prize.glyph === 'card' ? 'Карта добавлена в коллекцию' : `+${prize.amount} монет`, reward_coins: prize.amount, card_drop: prize.glyph === 'card' ? { id: 1, name: 'Иван Соколов', rating: 88, rarity: prize.type === 'card_epic' ? 'epic' : 'rare' } : null, was_paid: wasPaid, coins: bank, free_available: false, next_free_at: cooldown, spin_cost: cost };
          if (spinError) { spinError = false; return route.abort('failed'); }
          if (hold) { hold = false; held = { route, response }; return; }
          return ok(response);
        }
        unexpected.push(`${method} ${p}`); return route.fulfill({ status: 501, json: { detail: 'Unmocked request blocked' } });
      }
      if (url.origin !== new URL(base).origin) return route.fulfill({ body: '', contentType: 'text/plain' });
      return route.continue();
    });
    const ready = async () => {
      await page.locator('.wheel-stage').waitFor();
      await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash'));
      await page.locator('.wheel-spin-button:enabled').waitFor();
    };
    const spin = () => page.locator('.wheel-spin-button').click();
    const settled = () => page.locator('.wheel-arcade[data-phase=idle] .wheel-result').waitFor();
    const balance = () => page.waitForFunction(value => Number(document.querySelector('.wheel-credit b')?.textContent.replace(/\D/g, '')) === value, bank);
    const landing = async index => {
      await settled(); await balance();
      const data = await page.evaluate(index => {
        const rotor = document.querySelector('.wheel-rotor');
        const winner = document.querySelector('.wheel-sector.is-winning');
        const text = winner?.querySelector('.wheel-sector-copy');
        const svg = document.querySelector('.wheel-art');
        const point = text ? new DOMPoint(0, -130).matrixTransform(text.getScreenCTM()) : null;
        const center = new DOMPoint(200, 200).matrixTransform(svg.getScreenCTM());
        const angle = Number(rotor.dataset.rotation) + (index + .5) * 360 / Number(rotor.dataset.segments);
        const transform = new DOMMatrix(getComputedStyle(rotor).transform);
        return { error: ((angle % 360) + 360) % 360, index: winner?.dataset.index, point, center,
          actualAngle: ((Math.atan2(transform.b, transform.a) * 180 / Math.PI) + 360) % 360,
          targetAngle: Number(rotor.dataset.rotation) % 360 };
      }, index);
      assert.equal(Number(data.index), index);
      assert.ok(Math.min(data.error, 360 - data.error) < .001, `Target angle ${JSON.stringify(data)}`);
      assert.ok(Math.abs(data.actualAngle - data.targetAngle) < .01, 'Rendered rotor reached target');
      assert.ok(Math.abs(data.point.x - data.center.x) < .5 && data.point.y < data.center.y, 'Winning glyph is under the top pointer');
      assert.equal(await page.locator('.wheel-prizes li[aria-current=true]').count(), 1);
      assert.equal(await page.locator('.wheel-prizes li[aria-current=true] > span').textContent(), prizes[index].label);
      assert.match(await page.locator('.wheel-result').innerText(), new RegExp(prizes[index].label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    };
    const shot = async name => {
      await page.locator('.prize-dialog').evaluate(el => { el.scrollTop = 0; });
      await page.waitForTimeout(500);
      const layout = await page.evaluate(() => {
        const modal = document.querySelector('.prize-dialog'), art = document.querySelector('.wheel-art');
        const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        return { width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth, modal: box(modal), art: box(art), scroll: modal.scrollWidth, client: modal.clientWidth };
      });
      assert.ok(layout.documentWidth <= width + 1 && layout.scroll <= layout.client + 1, `No horizontal overflow: ${JSON.stringify(layout)}`);
      assert.ok(layout.modal.x >= 0 && layout.modal.right <= width + 1 && layout.modal.y >= 0 && layout.modal.bottom <= layout.height + 1);
      assert.ok(layout.art.x >= layout.modal.x && layout.art.right <= layout.modal.right + 1);
      assert.ok(Math.abs(layout.art.width - layout.art.height) < 1 && layout.art.width > 250, 'Wheel is square and readable');
      assert.equal(await page.locator('.wheel-sector-value').count(), prizes.length);
      await page.screenshot({ path: path.join(output, `${width}-${name}.png`) });
    };
    await page.goto(base + '/play/wheel'); await ready(); await shot('ready');
    const labels = await page.locator('.wheel-sector-value').allTextContents();
    assert.ok(labels.includes('Редкая') && labels.includes('Эпик') && labels.includes('1500'), 'Real prizes, not sector ordinals');
    await page.locator('.wheel-catalog summary').click();
    assert.equal(await page.getByText('Размер сектора не отражает вероятность выигрыша.', { exact: true }).isVisible(), true);
    assert.equal(await page.getByRole('list', { name: 'Призы колеса' }).getByRole('listitem').count(), 12);
    await shot('catalog'); await page.locator('.wheel-catalog summary').click();

    hold = true;
    await page.locator('.wheel-spin-button').evaluate(el => { el.click(); el.click(); });
    await page.locator('.wheel-arcade[data-phase=request]').waitFor();
    await page.waitForFunction(() => document.querySelector('.prize-icon-button')?.disabled);
    assert.equal(spins, 1); assert.ok(held);
    assert.equal(await page.locator('.wheel-result').count(), 0, 'No result before response');
    await page.keyboard.press('Escape'); assert.equal(await page.getByRole('dialog').count(), 1, 'Request cannot be dismissed');
    await held.route.fulfill({ json: held.response }); held = null;
    await page.locator('.wheel-arcade[data-phase=animation]').waitFor();
    const animation = await page.evaluate(async () => {
      const rotor = document.querySelector('.wheel-rotor'), host = document.querySelector('.wheel-arcade');
      const start = performance.now(), frames = []; let previous = 0, total = 0;
      await new Promise(resolve => {
        const sample = now => {
          const m = new DOMMatrix(getComputedStyle(rotor).transform), angle = Math.atan2(m.b, m.a) * 180 / Math.PI;
          total += ((angle - previous + 540) % 360) - 180; previous = angle;
          frames.push({ time: now - start, total });
          if (host.dataset.phase === 'idle' || now - start > 7500) resolve(); else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      return { frames, phase: host.dataset.phase };
    });
    assert.equal(animation.phase, 'idle', 'Natural spin completes');
    const frames = animation.frames;
    const at = time => frames.find(frame => frame.time >= time) || frames.at(-1);
    assert.ok(frames.at(-1).time > 4800 && frames.at(-1).time < 6800, 'Full natural spin duration');
    assert.ok(at(1600).total - at(1100).total > at(500).total - at(0).total, 'Spin accelerates');
    assert.ok(at(5100).total - at(4600).total < (at(2100).total - at(1600).total) / 3, 'Spin decelerates');
    await landing(target); assert.equal(spins, 1); await shot('natural-winner');

    target = (target + 3) % prizes.length;
    await spin(); await page.locator('.wheel-skip').waitFor();
    assert.equal(await page.locator('.wheel-result').count(), 0, 'Award presentation waits for landing');
    await page.getByRole('button', { name: 'Показать результат', exact: true }).click();
    await landing(target); assert.equal(spins, 2); await shot('skip-winner');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (target = 0; target < prizes.length; target++) {
      const before = spins;
      await spin(); await landing(target);
      assert.equal(spins, before + 1);
      assert.equal(await page.locator('.wheel-skip').count(), 0, 'Reduced motion skips spinning');
      assert.equal(await page.locator('.wheel-rotor').evaluate(el => getComputedStyle(el).transitionDuration), '0s');
      assert.equal(await page.locator('.wheel-arcade').evaluate(el => el.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length), 0);
    }
    await shot('reduced-motion');
    const beforeClose = spins;
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await page.waitForURL(url => url.pathname === '/play' && url.searchParams.get('tab') === 'rewards');
    await page.waitForFunction(() => document.body.style.overflow === '', null, { timeout: 5000 }).catch(() => undefined);   // the hub loads on demand
    assert.equal(await page.evaluate(() => document.body.style.overflow), '', 'Dialog releases body scroll');
    await page.getByRole('link', { name: /Колесо фортуны/ }).click(); await ready();
    assert.equal(await page.locator('.wheel-result').count(), 0, 'Reopen does not replay a previous award');
    assert.equal(spins, beforeClose); await balance();

    target = 1; spinError = true;
    await spin(); await page.getByRole('alert').waitFor();
    const afterError = spins;
    assert.equal(await page.locator('.wheel-spin-button').isDisabled(), true, 'Uncertain response locks further spins');
    await page.locator('.wheel-spin-button').evaluate(el => { el.click(); el.click(); }); assert.equal(spins, afterError);
    statusError = true;
    await page.getByRole('button', { name: 'Обновить статус', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Не удалось загрузить колесо' }).waitFor();
    assert.equal(await page.locator('.wheel-spin-button').isDisabled(), true);
    statusError = false; cost = 275;
    await page.getByRole('button', { name: 'Обновить статус', exact: true }).click(); await ready(); await balance();
    assert.equal((await page.locator('.wheel-spin-button').textContent()).trim(), 'Крутить за 275 ₳');
    assert.equal(spins, afterError, 'Refresh is read-only');

    mismatch = true; target = 10;
    const oldRotation = await page.locator('.wheel-rotor').getAttribute('data-rotation');
    await spin(); await page.getByRole('alert').filter({ hasText: 'Список призов обновился' }).waitFor();
    await settled(); await balance();
    assert.equal(await page.locator('.wheel-sector.is-winning').count(), 0, 'Mismatched catalog never highlights a false winner');
    assert.equal(await page.locator('.wheel-rotor').getAttribute('data-rotation'), oldRotation);
    assert.match(await page.locator('.wheel-result').innerText(), /ДЖЕКПОТ/);
    mismatch = false;
    await page.getByRole('button', { name: 'Обновить статус', exact: true }).click(); await ready();
    assert.equal(await page.locator('.wheel-sector.is-winning').count(), 0);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    target = 5; await spin(); await page.locator('.wheel-skip').waitFor();
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await landing(target); assert.equal(await page.getByRole('dialog').count(), 1, 'Close during spin first reveals the result');
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await page.getByRole('link', { name: /Колесо фортуны/ }).click(); await ready();
    target = 2; hold = true; await spin(); await page.locator('.wheel-arcade[data-phase=request]').waitFor();
    await page.goBack(); await page.waitForURL(url => url.pathname === '/play');
    assert.ok(held); await held.route.fulfill({ json: held.response }); held = null;
    assert.equal(await page.getByRole('dialog').count(), 0, 'Late response cannot reopen an unmounted wheel');
    await page.getByRole('link', { name: /Колесо фортуны/ }).click(); await ready(); await balance();
    assert.equal(await page.locator('.wheel-result').count(), 0);
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
    bank = 30;
    await page.getByRole('link', { name: /Колесо фортуны/ }).click();
    await page.getByText('Не хватает 245 ₳', { exact: true }).waitFor();
    assert.equal(await page.locator('.wheel-spin-button').isDisabled(), true);
    await shot('insufficient-funds');
    results.push({ width, spins, statusReads, naturalDurationMs: Math.round(frames.at(-1).time), checkedWinningIndices: prizes.length });
    await context.close();
  }
  assert.deepEqual(errors, [], 'No browser errors'); assert.deepEqual(unexpected, [], 'All API calls mocked');
  console.log(JSON.stringify({ passed: true, results, screenshots: output }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
