// Run with the standalone build path. No backend, no injected progress.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async () => {
  const b = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-zygote', '--single-process'],
  });
  try {
    const p = await b.newPage({ reducedMotion: 'reduce', viewport: { width: 375, height: 690 } }),
      errors = [];
    const snap = async (key) => {
      if (process.env.SCREENSHOTS)
        await p.screenshot({ path: process.env.SCREENSHOTS + '/hm-' + key + '.png' });
    };
    p.setDefaultTimeout(3800);
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.goto(pathToFileURL(process.argv[2]).href);
    const fit = async () =>
      assert.deepEqual(
        await p.evaluate(() =>
          document.querySelector('.zb').scrollWidth <= innerWidth
            ? []
            : [...document.querySelectorAll('.zb *')]
                .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
                .slice(0, 7)
                .map((el) => el.className + ' ' + el.getBoundingClientRect().right),
        ),
        [],
      );
    const click = async (t) => p.getByRole('button', { name: t, exact: true }).first().click();
    const act = async (sel) => p.locator(sel).first().click();
    const season = async (n) => {
      for (let i = 0; i < 16; i++) {
        if (n === 1)
          for (let k = 0; k < 2; k++) {
            await act('.zb-choice');
            await p.locator('.zb-reaction .zb-main').click();
          }
        await click('Доверить игру штабу');
        await click('Рассчитать матч');
        if (n === 1) {
          await act('.zb-phone>button');
          await act('.zb-phone>div button');
        }
        if (i === 6) {
          await p.reload();
          await fit();
        }
        if (i === 2) {
          await p.getByText('Карта бросков и разбор звеньев').click();
          await click('II');
          await fit();
          if (n === 2) {
            await p
              .getByText('Карта бросков и разбор звеньев')
              .evaluate((el) => el.scrollIntoView({ block: 'start' }));
            await snap('shots');
          }
        }
        if (n === 1) {
          assert.ok((await p.locator('.zb-whistle').innerText()).length > 70);
          assert.notEqual(await p.locator('.zb-next-game').innerText(), 'Следующая глава');
        }
        await act('.zb-next-game');
      }
      if (n === 1) {
        const art = new Set();
        for (let i = 0; i < 13; i++) {
          await p.locator('.zb-night').waitFor();
          if ([4, 6, 8].includes(i)) {
            await act('.zb-look');
            await p.locator('.zb-prop').waitFor();
            const prop = await p.locator('.zb-prop > div').boundingBox();
            const frame = await p.locator('.zb-frame').boundingBox();
            assert.ok(prop.y >= frame.y && prop.y + prop.height <= frame.y + frame.height);
            await fit();
            await click('Убрать');
          }
          art.add(await p.locator('[data-frame]').getAttribute('data-frame'));
          await act('.zb-choice');
          if (i === 7) await p.reload();
          await fit();
          await p.locator('.zb-reaction .zb-main').click();
        }
        assert.equal(art.size, 13);
      }
      await p.getByText('Продолжить карьеру').waitFor();
      await fit();
    };
    try {
      await click('Начать сезон');
      const photos = new Set();
      for (let i = 0; i < 48; i++) {
        await p.locator('.zb-choice').first().waitFor();
        const id = await p.locator('[data-frame]').getAttribute('data-frame');
        photos.add(id);
        await p.waitForFunction(
          (id) => document.querySelector('[data-print="' + id + '"] img')?.naturalWidth >= 1024,
          id,
        );
        const before = await p.locator('.zb-room').first().innerText();
        await fit();
        if ([0, 19, 22, 23, 32, 33, 37, 44].includes(i)) await snap('aug-' + i);
        if (i === 22) await p.locator('.zb-choice').nth(2).click();
        else await act('.zb-choice');
        if (i === 23) await p.reload();
        assert.equal(await p.locator('.zb-room').first().innerText(), before);
        assert.doesNotMatch(await p.locator('.zb-reaction .zb-main').innerText(), /Дальше/);
        if (i === 33) {
          await click('Меню сезона');
          await p.locator('.zb-file summary').click();
          await p.getByText('Карта дворов', { exact: true }).last().waitFor();
          await click('Закрыть');
        }
        await p.locator('.zb-reaction .zb-main').click();
      }
      assert.equal(photos.size, 48);
      await click('Заявить клуб');
      await click('Вызвать воспитанников');
      await season(1);
      await click('Продолжить карьеру');
      await snap('summer');
      for (const width of [320, 390, 768, 1440]) {
        await p.setViewportSize({ width, height: width === 320 ? 610 : 880 });
        for (const section of ['Состав', 'Турниры', 'Переговоры', 'Финансы', 'Штаб']) {
          await click(section);
          await fit();
        }
      }
      await p.setViewportSize({ width: 390, height: 844 });
      await click('Переговоры');
      await snap('market');
      await act('.zb-group button:first-child');
      await p.getByRole('button', { name: 'Подписать' }).first().click();
      await click('Финансы');
      await snap('ledger');
      await click('Штаб');
      await act('.zb-box .zb-row');
      await click('Начать чемпионат');
      await p.reload();
      await snap('club');
      await act('.zb-box .zb-row');
      await season(2);
      await snap('final');
      await click('Продолжить карьеру');
      await click('Турниры');
      await snap('museum');
      const state = await p.evaluate(() => JSON.parse(localStorage.getItem('asa.hm.board.v1:offline')));
      assert.equal(state.career.year, 3);
      assert.equal(state.career.archive.length, 2);
      assert.equal(state.career.archive[0].records.length, 16);
      assert.ok(state.career.firstChoices.length >= 80);
      await p.getByRole('button', { name: 'Меню сезона' }).click();
      const download = p.waitForEvent('download');
      await click('Скачать сохранение');
      const file = await (await download).path();
      await p
        .locator('input[type=file]')
        .setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
      await p.getByText(/Этот файл не подходит/).waitFor();
      await p.evaluate(() => localStorage.removeItem('asa.hm.board.v1:offline'));
      await p.reload();
      await p.locator('.zb-title').waitFor();
      await p.getByRole('button', { name: 'Меню сезона' }).click();
      await p.locator('input[type=file]').setInputFiles(file);
      await click('Восстановить карьеру');
      await p.reload();
      await p.getByText('Начать чемпионат').waitFor();
      assert.equal(
        await p.evaluate(() => JSON.parse(localStorage.getItem('asa.hm.board.v1:offline')).career.year),
        3,
      );
      await act('.zb-box .zb-row');
      await click('Начать чемпионат');
      await act('.zb-box .zb-row');
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await p.reload();
      await click('Выйти на лёд');
      await click('Играть');
      const flight = p.locator('.zb-flying');
      await flight.waitFor({ state: 'attached', timeout: 8500 });
      await click('Пауза');
      await p.waitForTimeout(110);
      const frame = () => flight.evaluate((el) => el.getAnimations()[0].currentTime);
      const paused = await frame();
      await p.waitForTimeout(210);
      assert.equal(await frame(), paused, 'the puck must freeze while the game is paused');
      const moved = await flight.evaluate((el) => {
        const anim = el.getAnimations()[0];
        if (!anim) return false;
        anim.pause();
        anim.currentTime = 0;
        const start = el.getCTM();
        anim.currentTime = 1900;
        const end = el.getCTM();
        return Math.hypot(start.e - end.e, start.f - end.f) > 0.1;
      });
      assert.ok((await p.locator('.zb-player .zb-skate').count()) >= 16);
      assert.equal(await p.locator('.zb-stride').count(), 0);
      assert.ok(moved, 'puck must move on the first pass');
      await click('Меню сезона');
      await p.getByRole('button', { name: /Движение и эффекты/ }).click();
      await p.locator('.zb-still .zb-resting').waitFor();
      assert.equal(await flight.isVisible(), false);
      assert.deepEqual(errors, []);
      console.log('PASS · two complete seasons, summer, market, archive, reload and mobile widths');
    } catch (e) {
      await snap('error');
      console.error((await p.locator('body').innerText()).slice(0, 460));
      throw e;
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
