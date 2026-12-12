// Play the five optional jobs and the two human-controlled rushes. No injected state.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    headless: true,
    args: ['--disable-dev-shm-usage', '--no-sandbox', '--no-zygote', '--single-process'],
  });
  const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: 'reduce',
    }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(7500);
  const button = (name) => p.getByRole('button', { name, exact: true }).first().tap();
  const tap = (q, i = 0) => p.locator(q).nth(i).tap();
  const snapshot = async (name) => {
    if (process.env.SCREENSHOTS) await p.screenshot({ path: process.env.SCREENSHOTS + '/' + name + '.png' });
  };
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('asa.hm.board.v1:offline')));
  const answer = async (i = 0) => {
    await tap('.zb-choice', i);
    await tap('.zb-reaction button');
  };
  const task = async (kind, steps) => {
    await tap('.zb-work-open');
    await tap('.zb-check button', 1);
    await p.locator('.zb-work-error').waitFor();
    await tap('.zb-check button', 0);
    for (const [q, i] of steps) await tap(q, i);
    await p.locator('.zb-work').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await snapshot('task-' + kind);
    assert.ok(await p.evaluate(() => document.querySelector('.zb').scrollWidth <= innerWidth));
    await tap('.zb-check button', 1);
    await p.locator('.zb-work-success').waitFor();
    const before = await state();
    assert.ok(before.flags.includes('job-' + kind));
    await p.reload();
    await tap('.zb-work-open');
    await p.locator('.zb-work-success').waitFor();
    assert.deepEqual((await state()).stats, before.stats);
  };
  try {
    await p.goto(pathToFileURL(process.argv[2]).href);
    await button('Начать сезон');
    for (let i = 0; i < 48; i++) {
      if (i === 2)
        await task('route', [
          ['.zb-pin', 2],
          ['.zb-pin', 0],
          ['.zb-pin', 1],
        ]);
      if (i === 14) await task('sync', Array(3).fill(['.zb-shuttle button', 0]));
      if (i === 35) {
        await p.setViewportSize({ width: 320, height: 610 });
        await task('bus', [
          ['.zb-grid button', 0],
          ['.zb-grid button', 1],
        ]);
        await p.setViewportSize({ width: 390, height: 844 });
      }
      await answer();
    }
    await button('Заявить клуб');
    await button('Вызвать воспитанников');
    for (let week = 0; week < 16; week++) {
      if (week === 4)
        await task('tickets', [
          ['.zb-stubs button', 0],
          ['.zb-stubs button', 3],
        ]);
      await answer();
      if (week === 9)
        await task('sound', [
          ['.zb-mixer button', 0],
          ['.zb-mixer button', 2],
        ]);
      if (week === 7 || week === 9) assert.equal(await p.locator('.zb-choice').count(), 3);
      await answer(week === 7 || week === 9 ? 2 : 0);
      if (week === 0) {
        await p.emulateMedia({ reducedMotion: 'no-preference' });
        await p.reload();
        await button('Выйти на лёд');
        await button('Играть');
        for (const speed of ['1×', '2×', '4×']) await button(speed);
        for (const gate of [12, 20, 40, 48, 57]) {
          if (gate === 12 || gate === 48) {
            await p.locator('.zb-rush').waitFor({ timeout: 15000 });
            const m = (await state()).match;
            assert.equal(m.tick, gate);
            const lane =
              (m.face +
                (gate === 12 ? 1 : 2) +
                m.us +
                2 * m.them +
                ['even', 'press', 'counter'].indexOf(m.rival)) %
              3;
            await tap('.zb-target', lane);
            if (gate === 12) await snapshot('attack');
            await button('Отдать пас');
            if (gate === 12) {
              await button('Пауза');
              await p.reload();
              await button('Играть');
            }
            await p.waitForFunction(
              (t) => JSON.parse(localStorage.getItem('asa.hm.board.v1:offline')).match.tick > t,
              gate,
            );
            const pass = (await state()).match.events[gate];
            assert.ok(pass.shot && pass.opened && pass.home && pass.to === lane);
          } else {
            await p.locator('.zb-live > .zb-box > strong').waitFor({ timeout: 16000 });
            assert.equal((await state()).match.tick, gate);
            if (gate === 57) {
              await p.locator('.zb-sixth select').selectOption('14');
              assert.equal((await state()).match.extra, 14);
              await p.locator('.zb-sixth').scrollIntoViewIfNeeded();
              await snapshot('last-minute');
            }
            await tap('.zb-live > .zb-box > button', gate === 57 ? 1 : 2);
            if (gate === 57) assert.equal(await p.locator('[data-side="1"] .zb-goalie').count(), 0);
          }
        }
        await button('К итогам матча');
        const before = await state();
        await tap('.zb-cinema > .zb-row');
        await button('0,25×');
        await button('Пауза');
        const slider = p.getByLabel('Момент повтора');
        await slider.fill('1100');
        const position = () =>
          p.locator('.zb-review .zb-flying').evaluate((el) => [el.getCTM().e, el.getCTM().f]);
        const first = await position();
        await slider.fill('2750');
        assert.notDeepEqual(first, await position());
        await p.locator('.zb-review').evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await snapshot('reel');
        await button('Пуск');
        await button('1×');
        await p.getByText('Заново', { exact: true }).waitFor();
        await button('Заново');
        assert.deepEqual(await state(), before);
      } else {
        await button('Доверить игру штабу');
        await button('Рассчитать матч');
      }
      await tap('.zb-next-game');
    }
    assert.ok((await state()).flags.includes('truth'));
    for (let j = 0; j < 13; j++) {
      if (j === 9) assert.match(await p.locator('.zb-room').innerText(), /бухгалтер Громова/);
      await answer();
    }
    await p.getByText('Продолжить карьеру').waitFor();
    await snapshot('end-new');
    assert.deepEqual(errors, []);
    console.log(
      'PASS · 5 optional actions, reload, two live rushes, empty net, alternate evidence route and final hearing',
    );
  } catch (err) {
    console.error(errors, (await p.locator('body').innerText()).slice(-460));
    await snapshot('failed');
    throw err;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
