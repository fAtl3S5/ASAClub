/* XP / coins / streak statistics screen. All APIs are browser fixtures; no real athlete data. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = path.join(__dirname, '../.visual-check/player-stats');
fs.mkdirSync(OUT, { recursive: true });
let browser;
(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const requests = [];
  let fail = false, empty = false;
  const series = days => { const count = days || 30; return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(2026, 9, 6) - (count - 1 - i) * 864e5).toISOString().slice(0, 10);
    const earned = empty ? 0 : (i % 5 === 0 ? 0 : 10 + i);
    return { date, earned, spent: !empty && i === count - 2 ? 40 : 0, active: earned > 0 };
  });
  };
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(BASE).origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname === '/api/me/stats') {
      requests.push(url.search);
      if (fail) return route.fulfill({ status: 503, json: { detail: 'Статистика временно недоступна' } });
      const metric = url.searchParams.get('metric'), days = Number(url.searchParams.get('days'));
      const s = series(days).map(item => ({ ...item, spent: metric === 'coins' ? item.spent : 0 }));
      const earned = s.reduce((sum, item) => sum + item.earned, 0), spent = s.reduce((sum, item) => sum + item.spent, 0), span = s.length;
      return route.fulfill({ json: { metric, days: span, today: '2026-10-06', balance: { xp: 4120, coins: 1280, streak: 12 }, series: s,
        summary: { earned, spent, net: earned - spent, average: earned / span, best_day: earned ? { date: s[s.length - 1].date, earned: s[s.length - 1].earned } : null, active_days: s.filter(item => item.active).length },
        streak: { current: 12, best: 20, freeze_active: true, best_active_run: 4 },
        sources: metric === 'streak' || !earned ? [] : [{ name: 'Тренировка принята', value: earned * .7 }, { name: '<b>Рутина</b> 🌅', value: earned * .3 }],
        recent: metric === 'streak' || !earned ? [] : [{ id: 2, reason: 'Покупка книги: Хоккей', xp: 0, coins: -40, created_at: '2026-10-05T18:00:00' }, { id: 1, reason: 'Тренировка принята', xp: 20, coins: 20, created_at: '2026-10-05T08:00:00' }] } });
    }
    return route.fulfill({ json: url.pathname === '/api/me' ? { tg_id: 1, total_xp: 4120, coins: 1280, streak_days: 12, achievements: [] } : [] });
  });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const metric of ['xp', 'coins', 'streak']) {
      await page.goto(BASE + '/stats/' + metric);
      await page.locator('.ps-hero strong').waitFor();
      await page.locator('#asa-startup').waitFor({ state: 'detached' });
      await page.locator('.asa-session-splash').waitFor({ state: 'detached' });
      assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), metric + width);
      assert.equal(await page.locator('.bottom-nav .active').innerText(), 'Главная');
      if (metric === 'streak') {
        await page.locator('.ps-days li span').first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        const offsets = await page.locator('.ps-days li:not(.is-blank)').evaluateAll(cells => cells.map(cell => {
          const box = cell.getBoundingClientRect(), range = document.createRange();
          range.selectNodeContents(cell.querySelector('span'));
          const text = range.getBoundingClientRect();
          return { dx: Math.abs(text.x + text.width / 2 - box.x - box.width / 2), dy: Math.abs(text.y + text.height / 2 - box.y - box.height / 2), square: Math.abs(box.width - box.height) };
        }));
        assert.ok(offsets.every(offset => offset.dx <= 1 && offset.dy <= 2 && offset.square <= 1), 'calendar dates centered in squares @' + width + ': ' + JSON.stringify(offsets));
      }
      await page.screenshot({ path: path.join(OUT, `${metric}-${width}.png`), fullPage: true });
    }
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(BASE + '/stats/xp');
  await page.locator('.ps-hero strong').waitFor();
  assert.equal((await page.locator('.ps-hero strong').innerText()).replace(/\s/g, ''), '4120XP');
  assert.equal(await page.locator('.ps-bars svg g').count(), 30);
  await page.locator('.ps-bars svg').focus();
  await page.keyboard.press('ArrowLeft');
  assert.match(await page.locator('.ps-readout span').innerText(), /5 октября/);
  assert.equal(await page.locator('.ps-sources li').nth(1).locator('b').innerText(), 'Рутина');
  assert.ok(requests.includes('?metric=xp&days=0'));
  await page.getByRole('link', { name: 'Монеты', exact: true }).click();
  await page.locator('.ps-bar-down').first().waitFor();
  assert.equal(await page.locator('.ps-recent strong.is-minus').innerText(), '−40 ₳');
  await page.getByRole('link', { name: 'Стрик' }).click();
  await page.locator('.ps-days').waitFor();
  assert.equal(await page.locator('.ps-days li.is-today').count(), 1);
  assert.equal(await page.locator('.ps-kpi').nth(3).locator('b').innerText(), 'Активна');
  empty = true;
  await page.goto(BASE + '/stats/coins');
  await page.getByText('За этот период нет записей.', { exact: false }).waitFor();
  fail = true;
  await page.reload();
  await page.getByText('Статистика временно недоступна').waitFor();
  fail = false; empty = false;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await page.locator('.ps-bars').waitFor();
  await page.goto(BASE + '/stats/money');
  await page.waitForURL(/\/stats\/xp$/);
  assert.deepEqual(errors, []);
  console.log('PASS: all-time stats XP/coins/streak at 320/390/768/1440; keyboard chart, sources, spending, calendar, empty/error/retry, invalid route. ' + OUT);
  await browser.close();
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode = 1; });
