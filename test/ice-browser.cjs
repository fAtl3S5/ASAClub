// Run with the standalone file. Synthetic team, no external services.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const { office, g } = require('./ice-fixture.cjs');
const { pathToFileURL } = require('node:url');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--no-zygote',
      '--single-process',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  });
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'no-preference',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const go = (n) => p.getByRole('button', { name: n, exact: true }).first().click();
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('asa.hm.board.v1:offline')));
  const stage = p.locator('canvas[data-ice=ready]');
  const shoot = async (name) => {
    if (process.env.SCREENSHOTS)
      await p.screenshot({ path: process.env.SCREENSHOTS + '/ice-' + name + '.png' });
  };
  const prepare = async (s) => {
    await p.evaluate((s) => localStorage.setItem('asa.hm.board.v1:offline', JSON.stringify(s)), s);
    await p.reload();
  };
  try {
    await p.goto(pathToFileURL(process.argv[2] || 'dist/hockey.html').href);
    const s = office(5);
    await prepare(s);
    await go('Выйти на лёд');
    await go('Играть');
    await stage.waitFor();
    await go('Пауза');
    const tick = (await read()).match.tick;
    for (const name of ['Эфир', 'У борта', 'Ворота', 'Сверху']) await go('Камера · ' + name);
    await go('Увеличить арену');
    await shoot('mobile');
    assert.equal((await read()).match.tick, tick);
    await p.setViewportSize({ width: 1366, height: 900 });
    await p.waitForTimeout(700);
    await shoot('wide');
    await p.setViewportSize({ width: 390, height: 844 });
    await go('Схема');
    await stage.waitFor({ state: 'detached' });
    await go('Арена 3D');
    await stage.waitFor();
    await go('Уменьшить арену');
    for (const speed of ['1×', '2×', '4×']) await go(speed);
    await go('Автотренер');
    await p.getByText('К итогам матча', { exact: true }).waitFor({ timeout: 90000 });
    const m = (await read()).match;
    assert.ok(m.tick >= 60 && m.tick <= 66);
    assert.equal(m.events.length, m.tick);
    await go('К итогам матча');
    await p.setViewportSize({ width: 1366, height: 900 });
    await p.locator('.zb-cinema > .zb-row').first().click();
    await stage.waitFor();
    const slider = p.getByLabel('Момент повтора');
    await slider.fill('2700');
    await p.locator('.zb-review').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(600);
    await shoot('desktop');
    await slider.fill('950');
    assert.equal(await slider.inputValue(), '950');
    assert.equal((await read()).history.length, 1);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await stage.waitFor({ state: 'detached' });
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await stage.waitFor();
    await stage.evaluate((el) => el.dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
    await go('Повторить 3D');
    await stage.waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS · WebGL2, cameras, pause, scheme, full autoplay, replay, reduced motion and recovery');
  } catch (e) {
    console.log(errors, (await p.locator('body').innerText()).slice(0, 300));
    throw e;
  } finally {
    await b.close();
  }
})();
