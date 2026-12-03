const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/seabattle-art');
fs.mkdirSync(out, { recursive: true });
const ownFleet = [
  { type: 'aircraft_carrier', name: 'Авианосец', x: 1, y: 1, length: 5, direction: 'hor' },
  { type: 'battleship', name: 'Линкор', x: 10, y: 2, length: 4, direction: 'vert' },
  { type: 'destroyer', name: 'Эсминец', x: 2, y: 4, length: 3, direction: 'hor' },
  { type: 'submarine', name: 'Подлодка', x: 5, y: 6, length: 3, direction: 'vert' },
  { type: 'cruiser', name: 'Катер', x: 9, y: 10, length: 2, direction: 'hor' },
];
const letters = 'АБВГДЕЖЗИК';
const errors = [], unknown = [], screenshots = [];
let browser;

(async () => {
  browser = await chromium.launch({ headless: true });
  for (const width of [320, 390, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: width < 740 ? 844 : 1000 },
      isMobile: width < 740, hasTouch: width < 740, reducedMotion: 'reduce', serviceWorkers: 'block' });
    // Все запросы данных перехватываются до локального прокси и внешних сервисов.
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (url.pathname.startsWith('/api/') || ['fetch', 'xhr'].includes(req.resourceType()) || !['GET', 'HEAD'].includes(req.method())) {
        if (url.pathname === '/api/me') return route.fulfill({ json: { tg_id: 1, profile_name: 'Атлет ASA', coins: 0, total_xp: 0, current_rank: 'Новичок', streak_days: 0, achievements: [] } });
        if (url.pathname === '/api/ranks') return route.fulfill({ json: [{ name: 'Новичок', xp_required: 0 }] });
        if (url.pathname === '/api/economy') return route.fulfill({ json: { crystals: { available: false, balance: null } } });
        unknown.push(`${req.method()} ${url.pathname}`);
        return route.fulfill({ status: 404, json: {} });
      }
      if (url.origin !== new URL(base).origin) return route.fulfill({ contentType: req.resourceType() === 'script' ? 'text/javascript' : 'text/plain', body: '' });
      return route.continue();
    });
    await context.routeWebSocket('**/*', socket => {
      const url = new URL(socket.url());
      if (url.host === new URL(base).host) socket.connectToServer();
      else socket.close();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push(error.message));
    const cell = (region, x, y) => region.getByRole('button', { name: new RegExp(`^${letters[x - 1]}${y}:`) });
    const own = page.getByRole('region', { name: 'Ваш флот', exact: true });
    const enemy = page.getByRole('region', { name: 'Поле соперника', exact: true });
    const rotate = page.getByRole('button', { name: 'Повернуть выбранный корабль', exact: true });
    const screenshot = async (name, target = page) => {
      await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash'));
      await page.mouse.move(0, 0);
      const file = `${name}-${width}.png`;
      await target.screenshot({ path: path.join(out, file) });
      screenshots.push(file);
    };
    const layout = async () => {
      const result = await page.evaluate(() => {
        const root = document.querySelector('.main-content');
        const names = [...document.querySelectorAll('.seabattle-ship-name')];
        return { overflow: root.scrollWidth > root.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1,
          clippedNames: names.filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).length };
      });
      assert.deepEqual(result, { overflow: false, clippedNames: 0 }, `${width}: вёрстка без обрезки`);
    };
    const aligned = async (region, fleet) => {
      assert.equal(await region.locator('.seabattle-ship-overlay').count(), fleet.length);
      for (const ship of fleet) {
        const vertical = ship.direction === 'vert';
        const first = await cell(region, ship.x, ship.y).boundingBox();
        const last = await cell(region, ship.x + (vertical ? 0 : ship.length - 1), ship.y + (vertical ? ship.length - 1 : 0)).boundingBox();
        const art = region.locator(`.seabattle-ship-overlay:has([data-ship-type="${ship.type}"])`);
        const box = await art.boundingBox();
        assert.ok(first && last && box);
        assert.ok(Math.abs(box.x - first.x) < 1 && Math.abs(box.y - first.y) < 1 &&
          Math.abs(box.x + box.width - last.x - last.width) < 1 && Math.abs(box.y + box.height - last.y - last.height) < 1,
        `${width}: ${ship.name} занимает всю длину своих клеток`);
        assert.equal(await art.evaluate(el => getComputedStyle(el).pointerEvents), 'none');
      }
    };
    const hiddenEnemy = async (revealed = []) => {
      assert.equal(await enemy.locator('.seabattle-ship-overlay').count(), revealed.length, 'Раскрыты только потопленные корабли');
      assert.deepEqual(await enemy.locator('[data-ship-type]').evaluateAll(ships => ships.map(ship => ship.getAttribute('data-ship-type')).sort()),
        revealed.map(ship => ship.type).sort(), 'Рисунки остальных кораблей отсутствуют');
      assert.equal(await enemy.locator('.has-ship').count(), revealed.reduce((sum, ship) => sum + ship.length, 0));
      assert.equal(await enemy.locator('.has-ship:not(.is-sunk)').count(), 0, 'Непотопленные корабли полностью скрыты');
      assert.equal(await enemy.getByRole('button', { name: /корабль/ }).count(), 0, 'Подписи не раскрывают флот');
    };

    await page.goto(base + '/play/seabattle');
    await own.locator('.seabattle-cell').first().waitFor();
    await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash'));
    assert.equal(await page.locator('.seabattle-fleet .seabattle-ship-art').count(), 5);
    assert.equal(await page.getByRole('button', { name: 'В бой', exact: true }).isDisabled(), true);
    await cell(own, 10, 10).click();
    assert.equal(await own.locator('.has-ship').count(), 0, 'Выход за поле запрещён');
    await rotate.click();
    await cell(own, 1, 1).focus();
    await page.keyboard.press('Enter');
    await aligned(own, [{ ...ownFleet[0], direction: 'vert' }]);
    await page.getByRole('button', { name: /^Авианосец,/ }).click();
    await rotate.click();
    await aligned(own, [ownFleet[0]]);
    await cell(own, 1, 2).click();
    await aligned(own, [{ ...ownFleet[0], y: 2 }]);
    await page.getByRole('button', { name: /^Авианосец,/ }).click();
    await cell(own, 1, 1).click();

    for (const ship of ownFleet.slice(1)) {
      await page.getByRole('button', { name: new RegExp(`^${ship.name},`) }).click();
      const desired = ship.direction === 'vert' ? 'Вертикально' : 'Горизонтально';
      if (await page.locator('.seabattle-tools > span').innerText() !== desired) await rotate.click();
      if (ship.type === 'battleship') {
        await cell(own, 1, 1).click();
        assert.equal(await own.locator('.has-ship').count(), 5, 'Пересечение запрещено');
      }
      await cell(own, ship.x, ship.y).click();
    }
    await page.getByRole('button', { name: /^Катер,/ }).focus();
    assert.equal(await own.locator('.placement-valid, .placement-invalid').count(), 0, 'Предпросмотр очищается после ухода фокуса');
    assert.equal(await own.locator('.has-ship').count(), 17);
    await aligned(own, ownFleet);
    await layout();
    const raster = await page.locator('.seabattle-fleet .seabattle-ship-art').evaluateAll(async svgs => {
      const counts = [];
      for (const svg of svgs) {
        const img = new Image();
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
        await img.decode();
        const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 48;
        const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, 240, 48);
        const data = ctx.getImageData(0, 0, 240, 48).data;
        let pixels = 0; const colors = new Set();
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 100) { pixels++; colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`); }
        counts.push({ pixels, colors: colors.size });
      }
      return counts;
    });
    assert.ok(raster.every(item => item.pixels > 500 && item.colors > 30), 'Все пять рисунков заполнены и различимы');
    await page.locator('.main-content').evaluate(el => { el.scrollTop = 0; });
    await screenshot('расстановка');
    await screenshot('флот', own);

    // Детерминизм только в тестовом браузере; расстановка и выстрелы идут через обычный интерфейс.
    const enemyFleet = await page.evaluate(async () => {
      const { randomFleet, FLEET } = await import('/src/games/seabattle/engine.ts');
      Math.random = () => 0;
      return randomFleet(() => 0).map(ship => ({ ...FLEET.find(item => item.type === ship.type),
        x: ship.coords.x, y: ship.coords.y, direction: ship.direction }));
    });
    await page.getByRole('button', { name: 'В бой', exact: true }).click();
    await hiddenEnemy();
    const fireAt = async (x, y, turn, ended = false) => {
      const target = cell(enemy, x, y);
      await target.click();
      assert.equal(await target.isDisabled(), true, 'Повторный выстрел запрещён');
      assert.equal(await enemy.locator('button:enabled').count(), 0, 'Во время хода бота поле заблокировано');
      if (!ended) {
        assert.equal(await enemy.locator('.seabattle-ship-overlay').count(), await enemy.locator('.shot-sunk').count(),
          'Корпус появляется сразу после потопления, до хода бота');
        await page.waitForFunction(n => document.querySelectorAll('.seabattle-ocean:last-child .seabattle-shot-mark').length === n, turn);
        await enemy.locator('button:enabled').first().waitFor();
      }
    };
    await fireAt(10, 10, 1);
    assert.match(await cell(enemy, 10, 10).getAttribute('aria-label'), /мимо/);
    await fireAt(1, 1, 2);
    assert.match(await cell(enemy, 1, 1).getAttribute('aria-label'), /попадание/);
    assert.equal(await cell(own, 1, 1).locator('.seabattle-shot-mark .lucide-x').count(), 1);
    await aligned(own, ownFleet);
    await hiddenEnemy();
    await screenshot('попадания', own);
    await fireAt(10, 9, 3);
    await fireAt(10, 8, 4);
    for (let x = 2; x <= 5; x++) {
      await fireAt(x, 1, x + 3);
      await hiddenEnemy(x < 5 ? [] : [enemyFleet[0]]);
    }
    assert.equal(await enemy.locator('.is-sunk .lucide-anchor').count(), 1, 'Один якорь не закрывает корпус');
    assert.equal(await enemy.getByRole('button', { name: /потоплен/ }).count(), 5, 'Статус всех клеток сохранён');
    assert.equal(await own.locator('.seabattle-ship-overlay[data-sunk="true"]').count(), 1);
    await aligned(enemy, [enemyFleet[0]]);
    assert.equal(await enemy.locator('.seabattle-ship-overlay[data-sunk="true"]').count(), 1);
    await screenshot('раскрыт-один-корабль', enemy);
    await screenshot('потоплен-флот', own);
    await layout();

    if (width === 390 || width === 1280) {
      const remaining = enemyFleet.slice(1).flatMap(ship => Array.from({ length: ship.length }, (_, i) =>
        [ship.x + (ship.direction === 'hor' ? i : 0), ship.y + (ship.direction === 'vert' ? i : 0)]));
      for (let i = 0; i < remaining.length; i++) {
        await fireAt(...remaining[i], i + 9, i === remaining.length - 1);
        if (i === 0) await hiddenEnemy([enemyFleet[0]]);
      }
      assert.match(await page.getByRole('status').innerText(), /Победа/);
      assert.equal(await enemy.locator('.seabattle-ship-overlay[data-sunk="true"]').count(), 5);
      assert.equal(await enemy.locator('.is-sunk').count(), 17);
      assert.equal(await enemy.locator('button:enabled').count(), 0);
      await aligned(enemy, enemyFleet);
      await screenshot('победа', enemy);
      await page.getByRole('button', { name: 'Ещё игра', exact: true }).click();
    } else {
      await page.getByRole('button', { name: 'Новая игра', exact: true }).click();
      await page.getByRole('button', { name: 'Продолжить текущую', exact: true }).click();
      assert.equal(await own.locator('.seabattle-ship-overlay').count(), 5);
      await page.getByRole('button', { name: 'Новая игра', exact: true }).click();
      await page.getByRole('button', { name: 'Начать', exact: true }).click();
    }
    assert.equal(await page.locator('.seabattle-ship-overlay').count(), 0, 'Новая игра очищает рисунки');
    await page.getByRole('button', { name: 'Случайная расстановка', exact: true }).click();
    assert.equal(await own.locator('.has-ship').count(), 17);
    assert.equal(await own.locator('.seabattle-ship-overlay').count(), 5);
    await page.getByRole('button', { name: 'Очистить поле', exact: true }).click();
    assert.equal(await own.locator('.seabattle-ship-overlay').count(), 0);
    await cell(own, 1, 1).focus();
    await page.keyboard.press('Tab');
    assert.ok(await cell(own, 2, 1).evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'), 'Фокус клавиатуры виден');
    await context.close();
    console.log(`ПРОЙДЕНО: ${width} px, цельные корпуса, границы, поворот, клавиатура, попадания, потопление, скрытый флот, сброс.`);
  }
  assert.deepEqual(errors, [], 'Ошибки браузера');
  assert.deepEqual([...new Set(unknown)], [], 'Непредусмотренные запросы');
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ viewports: [320, 390, 768, 1280], screenshots, errors, unknown }, null, 2));
  console.log(`ПРОЙДЕНО: снимки и отчёт в ${out}`);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
