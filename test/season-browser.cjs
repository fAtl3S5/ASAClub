// Optional real-browser regression checks. Build Club and Game before running.
// Install Playwright separately; set PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE if needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createHmac } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { createServer } = require('../server.cjs');
const listen = (server) =>
  new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)),
  );
const close = (server) =>
  new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });

(async () => {
  const server = createServer(),
    base = await listen(server);
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}),
    // Test the city controls even on low-end devices without WebGL. Use an accelerated browser for the 3D scene.
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--no-zygote',
      '--single-process',
      ...(process.env.TEST_ICE_ENTRY
        ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        : process.env.TEST_CITY_WEBGL === '1'
          ? []
          : ['--disable-webgl']),
    ],
  });
  const errors = [],
    resources = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('https://telegram.org/**', (route) => route.fulfill({ body: '' }));
    // Signed synthetic Telegram identity against a local stub, never a real Game account.
    const token = '123:ui-test-only',
      gameToken = '456:ui-test-only';
    const p = new URLSearchParams({
      auth_date: String(Math.floor(Date.now() / 1000)),
      user: JSON.stringify({ id: 999000001, first_name: 'UI Test' }),
    });
    const check = [...p]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => k + '=' + v)
      .join('\n');
    p.set(
      'hash',
      createHmac('sha256', createHmac('sha256', 'WebAppData').update(token).digest())
        .update(check)
        .digest('hex'),
    );
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'asa-club-smoke-'));
    resources.push(() => fs.rmSync(dist, { recursive: true, force: true }));
    const mock = `<script>window.Telegram={WebApp:{initData:${JSON.stringify(p.toString())},colorScheme:'dark',themeParams:{},get viewportStableHeight(){return innerHeight},safeAreaInset:{top:24,bottom:20},contentSafeAreaInset:{top:20},ready(){},expand(){},onEvent(){},offEvent(){},setHeaderColor(){},setBackgroundColor(){},isVersionAtLeast(){return false},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}};</script>`;
    fs.writeFileSync(
      path.join(dist, 'index.html'),
      fs
        .readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8')
        .replace('<script src="https://telegram.org/js/telegram-web-app.js?65"></script>', mock),
    );
    fs.copyFileSync(path.join(__dirname, '../dist/preview.html'), path.join(dist, 'preview.html'));
    const club = {
      created: false,
      name: '',
      city: '',
      emblem: 'wolf',
      emblems: ['wolf'],
      colors: { navy: '#01002A', ice: '#29D4EE' },
      color1: 'navy',
      color2: 'ice',
      color1_hex: '#01002A',
      color2_hex: '#29D4EE',
    };
    let writes = 0;
    const upstream = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/api/me') {
        res.writeHead(200);
        res.end(
          JSON.stringify({
            tg_id: 999000001,
            profile_name: 'UI Test',
            username: 'ui_test',
            current_rank: 'Новичок',
            social_xp: 0,
            workout_xp: 0,
            coins: 0,
            streak_days: 0,
            achievements: [],
          }),
        );
      } else if (req.url === '/api/hockey/club' && req.method === 'GET') res.end(JSON.stringify(club));
      else if (req.url === '/api/hockey/club' && req.method === 'PUT') {
        let body = '';
        req.on('data', (d) => (body += d));
        req.on('end', () => {
          writes++;
          Object.assign(club, JSON.parse(body), { created: true });
          res.end(JSON.stringify(club));
        });
      } else if (req.url === '/api/hockey/squad')
        res.end(JSON.stringify({ slots: [], valid: false, errors: [] }));
      else if (req.url === '/api/hockey/arena' && req.method === 'GET')
        res.end(
          JSON.stringify({
            name: 'Лёд ' + club.name,
            level: 1,
            max_level: 5,
            capacity: 500,
            bonuses: { items: [], total: { attack: 3, defense: 2, goalie: 1 } },
            next_cost: 200,
            ticket_income: 40,
            buildings: [],
            cosmetics: {},
            slots: [],
            equipped: {},
          }),
        );
      else if (req.url === '/api/hockey/base' && req.method === 'GET')
        res.end(
          JSON.stringify({
            grid: 32,
            taken: [],
            catalog: [],
            categories: [],
            objects: [],
            max_objects: 24,
            coins: 0,
          }),
        );
      else if (req.url.startsWith('/api/hockey/players?'))
        res.end(
          JSON.stringify({
            total: 1,
            items: [{ id: '42', full_name_ru: 'Тестовый игрок', position: 'C', ovr: 86 }],
          }),
        );
      else {
        res.writeHead(503);
        res.end('{"detail":"Local fixture: backend not simulated"}');
      }
    });
    const upstreamUrl = await listen(upstream);
    resources.push(() => close(upstream));
    const gameServer = createServer({
      dist,
      telegram: { token },
      season: { dir: dist },
      game: { upstream: upstreamUrl, clubToken: token, gameToken, botUrl: 'https://t.me/ASAGAMETEST4_bot' },
    });
    const gameBase = await listen(gameServer);
    resources.push(() => close(gameServer));
    page.setDefaultTimeout(6500);
    await page.addInitScript(() => {
      if (parent === window && !localStorage.getItem('asa-club-telegram-v1:999000001'))
        localStorage.setItem(
          'asa-club-telegram-v1:999000001',
          JSON.stringify({ productVersion: 1, access: { plan: 'none' } }),
        );
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(gameBase + '/#16');
    const el = page.locator('#asa-game-frame');
    await el.waitFor();
    assert.equal(await el.getAttribute('src'), '/game/cardgame');
    const frame = page.frameLocator('#asa-game-frame');
    const click = async (t) => frame.getByText(t, { exact: true }).first().click();
    const snap = async (name) => {
      if (!process.env.SCREENSHOTS) return;
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(process.env.SCREENSHOTS, 'zb-' + name + '.png') });
    };
    try {
      await frame.locator('.zb-title').waitFor();
      await page.waitForTimeout(1200);
      await snap('embedded');
      if (process.env.TEST_ICE_ENTRY) {
        page.setDefaultTimeout(16000);
        const launch = page.getByRole('button', { name: 'Быстрый матч', exact: true });
        const ready = async () => {
          await frame.locator('.ice-stage.showing canvas[data-ice=ready]').waitFor();
          assert.equal(
            await frame.locator('.ice-stage .ice-diagram').evaluate((el) => getComputedStyle(el).opacity),
            '0',
          );
          assert.equal(
            await frame.locator('.ice-stage .ice-world').evaluate((el) => getComputedStyle(el).position),
            'absolute',
          );
        };
        const leave = () => frame.getByRole('button', { name: 'Выйти из быстрого матча' }).click();
        const checkpoint = () => page.evaluate(() => localStorage.getItem('asa.hm.board.v1:999000001'));
        const before = await checkpoint();
        await launch.click();
        await ready();
        await snap('quick-entry');
        await frame.getByRole('button', { name: 'Камера · Эфир' }).click();
        await frame.getByRole('button', { name: 'Камера · У борта' }).waitFor();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await frame.getByText('Включить 3D на этот матч').waitFor();
        assert.equal(await frame.locator('.ice-stage.showing').count(), 0);
        await frame.getByText('Включить 3D на этот матч').click();
        await ready();
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await leave();
        await frame.locator('.zb-title').waitFor();
        assert.equal(await checkpoint(), before);
        Object.assign(club, { created: true, name: 'Вымпел', city: 'Омск' });
        await page.evaluate(() => {
          const key = 'asa-club-telegram-v1:999000001';
          const s = JSON.parse(localStorage.getItem(key));
          s.access.plan = 'full';
          s.started = true;
          localStorage.setItem(key, JSON.stringify(s));
        });
        await page.goto(gameBase + '/?nav=full#4');
        await page.locator('#bottom-nav [data-value="16"]').click();
        await frame.locator('.asa-daily').waitFor();
        await snap('club-ice');
        await page.locator('.club-ice-strip [data-action="ice-career"]').click();
        await frame.locator('.zb-title').waitFor();
        await page.goto(gameBase + '/?asaIce=1');
        await ready();
        await frame.getByText('Вымпел', { exact: false }).first().waitFor();
        await snap('quick-team');
        for (const n of ['1×', '2×', '4×']) await click(n);
        await frame.getByText('К итогам матча', { exact: true }).waitFor({ timeout: 90000 });
        await click('К итогам матча');
        await frame.locator('.zb-cinema > .zb-row').first().click();
        await ready();
        await snap('friendly-replay');
        await click('Ещё матч');
        await frame.locator('.zb-live').waitFor();
        await ready();
        await frame.getByRole('button', { name: 'Автотренер' }).click();
        assert.equal(
          await frame.getByRole('button', { name: 'Автотренер' }).getAttribute('aria-pressed'),
          'false',
        );
        await leave();
        await frame.locator('.asa-daily').waitFor();
        assert.equal(await checkpoint(), before);
        assert.equal(writes, 0);
        assert.deepEqual(errors, []);
        console.log('PASS · free and full Club entries, own team, direct URL, auto, replay, no writes');
        return;
      }
      let outage = false;
      await page.route('**/api/club/season', async (route) => {
        if (!outage && route.request().method() === 'PUT') {
          outage = true;
          // Simulate a committed write whose acknowledgement never reached the browser.
          await route.fetch();
          await route.abort();
        } else await route.continue();
      });
      await click('Начать сезон');
      const surface = frame.locator('.zb-frame canvas');
      await surface.waitFor();
      const before = await surface.evaluate((el) => el.toDataURL());
      await page.waitForTimeout(360);
      assert.ok(before !== (await surface.evaluate((el) => el.toDataURL())));
      for (let i = 0; i < 48; i++) {
        assert.equal(await frame.locator('.zb-frame').count(), 1);
        if (i === 9) {
          assert.equal(await surface.count(), 1);
          await frame.getByRole('button', { name: 'Осмотреться' }).click();
          await frame.getByText('В блокноте · 1 из 6').waitFor();
          await frame.getByRole('button', { name: 'Скрыть деталь' }).click();
          await frame.getByRole('button', { name: 'Меню сезона' }).click();
          await frame.getByRole('button', { name: /Движение и эффекты/ }).click();
          await click('Вернуться');
        }
        await frame.locator('.zb-choice').first().click();
        await frame.locator('.zb-reaction .zb-main').click();
      }
      await frame.locator('#hk-club-name').fill('Снежные волки');
      await frame.locator('#hk-club-city').fill('Новосибирск');
      await snap('editor');
      await click('Продолжить');
      await click('Продолжить');
      await click('Создать команду');
      await frame.getByText('Только воспитанники').waitFor();
      await click('Добавить игроков из коллекции');
      for (let i = 0; i < 2; i++) {
        await frame.locator('.zb-choice').first().click();
        await frame.locator('.zb-reaction .zb-main').click();
      }
      await click('Состав');
      await frame.getByText('Тестовый игрок').waitFor();
      assert.equal(writes, 1);
      const sync = () =>
        page.waitForFunction(() => {
          const key = 'asa.hm.board.v1:999000001';
          const local = JSON.parse(localStorage.getItem(key));
          const remote = JSON.parse(localStorage.getItem(key + ':sync'));
          return local?.stamp && local.stamp === remote?.stamp;
        });
      await sync();
      assert.ok(outage);
      await page.reload();
      await frame.getByText('Выйти на лёд').waitFor();
      await snap('hostoffice');
      // A second browser with the same signed identity but no local saves.
      const second = await chromium.launch({
        headless: true,
        executablePath: process.env.CHROMIUM_EXECUTABLE,
        args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-zygote', '--single-process'],
      });
      try {
        const clean = await second.newPage({ viewport: { width: 1280, height: 800 } });
        clean.setDefaultTimeout(8000);
        clean.on('pageerror', (e) => errors.push(e.message));
        await clean.route('https://telegram.org/**', (r) => r.fulfill({ body: '' }));
        await clean.addInitScript(() =>
          localStorage.setItem(
            'asa-club-telegram-v1:999000001',
            JSON.stringify({ productVersion: 1, access: { plan: 'none' } }),
          ),
        );
        await clean.goto(gameBase + '/#16');
        const f = clean.frameLocator('#asa-game-frame');
        // A second device must also continue the unfinished mandatory debut.
        await f.getByText('Выйти на лёд').waitFor();
        const other = await clean.evaluate(() =>
          JSON.parse(localStorage.getItem('asa.hm.board.v1:999000001')),
        );
        assert.equal(other.club, 'Снежные волки');
        assert.equal(other.crew[0].id, 'card:42');
        await f
          .getByRole('button', { name: /Видеозал/ })
          .first()
          .click();
        await clean.waitForFunction(() => {
          const key = 'asa.hm.board.v1:999000001';
          const local = JSON.parse(localStorage.getItem(key));
          return (
            local.keys.includes('video') &&
            local.stamp === JSON.parse(localStorage.getItem(key + ':sync')).stamp
          );
        });
        await frame
          .getByRole('button', { name: /Скаутская сеть/ })
          .first()
          .click();
        await frame
          .getByText(/На другом устройстве есть изменения/)
          .first()
          .waitFor();
        await page.reload();
        await frame.getByText('Две версии карьеры').waitFor();
        await frame
          .getByRole('button', { name: /Сервер ASA Club/ })
          .first()
          .click();
        await frame.getByText('Выйти на лёд').waitFor();
        assert.deepEqual(
          await page.evaluate(() => JSON.parse(localStorage.getItem('asa.hm.board.v1:999000001')).keys),
          ['video'],
        );
        console.log('PASS · cross-browser transfer, divergent saves and explicit conflict resolution');
      } finally {
        await second.close();
      }
      const data = await page.evaluate(() => JSON.parse(localStorage.getItem('asa.hm.board.v1:999000001')));
      assert.equal(data.crew[0].power, 86);
      assert.equal(data.club, 'Снежные волки');
      assert.ok(data.flags.includes('debutClub'));
      await frame.getByRole('button', { name: 'Меню сезона' }).click();
      await frame.getByText('К списку игр').waitFor();
      await click('Вернуться');
      const act = (sel) => frame.locator(sel).first().click();
      for (let i = 0; i < 16; i++) {
        if (i > 0)
          for (let k = 0; k < 2; k++) {
            await act('.zb-choice');
            await frame.locator('.zb-reaction .zb-main').click();
          }
        await click('Доверить игру штабу');
        await click('Рассчитать матч');
        if (i === 0) {
          await frame.locator('.zb-phone').waitFor();
          const saved = await page.evaluate(() =>
            JSON.parse(localStorage.getItem('asa.hm.board.v1:999000001')),
          );
          assert.equal(saved.history[0].venue.attack, 3);
          assert.equal(saved.history[0].venue.name, 'Лёд ' + data.club);
        }
        await act('.zb-phone>button');
        await act('.zb-phone>div button');
        await act('.zb-next-game');
      }
      for (let i = 0; i < 13; i++) {
        await act('.zb-choice');
        await frame.locator('.zb-reaction .zb-main').click();
      }
      await frame.getByRole('button', { name: 'В хоккейный менеджер' }).waitFor();
      await sync();
      await snap('final-route');
      await click('В хоккейный менеджер');
      for (let i = 0; i < 2; i++) {
        if (i === 1) await page.reload();
        await frame.locator('[data-tile="base"]').waitFor();
        await frame.locator('a[href*="career=1"]').waitFor();
        for (const label of ['Коллекция', 'Рынок', 'Магазин'])
          await frame.getByText(label, { exact: true }).first().waitFor();
        assert.equal(await frame.locator('.zb').count(), 0);
        assert.equal(await frame.locator('#asa-club-progress-banner').isVisible(), false);
        assert.equal(club.name, data.club);
      }
      await snap('manager-after-story');
      if (process.env.TEST_CITY_WEBGL === '1') page.setDefaultTimeout(45000);
      await act('[data-tile="base"]');
      if (process.env.TEST_CITY_WEBGL !== '1') await frame.locator('.hut-campus-canvas.fallback').waitFor();
      await snap('city-preview');
      await act('[data-act="open-city"]');
      await snap('city-open');
      await act('[data-act="city-menu"]');
      await frame.getByRole('tab', { name: 'Город', exact: true }).click();
      await frame.locator('#hb5-pane').getByText('Стройка', { exact: true }).waitFor();
      await frame.locator('#hb5-pane').getByText('Земля', { exact: true }).waitFor();
      await snap('city-from-story');
      await frame.getByRole('tab', { name: 'Арена', exact: true }).click();
      await frame
        .locator('#hb5-pane')
        .getByText('Лёд ' + data.club, { exact: true })
        .waitFor();
      const upgrade = frame.getByRole('button', { name: /Расширить арену/ });
      await upgrade.waitFor();
      assert.ok(await upgrade.isDisabled(), 'The narrative budget cannot pay for real arena upgrades');
      await snap('arena-from-story');
      await page.reload();
      await frame.locator('[data-tile="base"]').waitFor();
      console.log(
        'PASS · full campaign to club, city management, arena, collection, market and shop, reload',
      );
      await frame.locator('a[href*="career=1"]').click();
      await click('Продолжить отдельно в «За бортом»');
      await frame.getByText('Начать чемпионат').waitFor();
      await sync();
      await page.reload();
      await frame.locator('[data-tile="base"]').waitFor();
      await frame.locator('a[href*="career=1"]').click();
      await frame.getByText('Начать чемпионат').waitFor();
      await act('.zb-box .zb-row');
      await click('Начать чемпионат');
      await act('.zb-box .zb-row');
      await frame.getByText('Выйти на лёд').waitFor();
      await frame.getByText('ASA Club · разбор тренировки').click();
      await frame.getByText('Узнать об ASA Club').click();
      await page.getByText('Доступ и подписка', { exact: true }).first().waitFor();
      assert.equal(writes, 1);
      assert.deepEqual(errors, []);
      console.log(
        'PASS: signed iframe, unpaid access, new club, collection snapshot, automatic resume, voluntary Club link',
      );
    } catch (e) {
      console.log(errors, await page.locator('body').innerText());
      console.log(
        (
          await frame
            .locator('body')
            .innerText({ timeout: 1000 })
            .catch(() => '')
        ).slice(0, 1200),
      );
      await snap('error');
      throw e;
    }
  } finally {
    await browser.close();
    for (const release of resources.reverse()) await release();
    await close(server);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
