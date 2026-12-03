// Local full-app regression: intermission actions must remain tappable in the Telegram viewport.
// Every API request uses an in-memory fixture; no games or rewards are written to a server.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { openHub, SQUAD_PLAYERS } = require('./verify-hockey.cjs');
assert(['127.0.0.1', 'localhost'].includes(new URL(process.env.BASE_URL).hostname));
const output = path.join(__dirname, '../.visual-check/match-intermission');
const slots = SQUAD_PLAYERS.map((player, i) => ({ player, slot: i < 12 ? `F${i + 1}` : i < 18 ? `D${i - 11}` : i < 20 ? `G${i - 17}` : 'RES' }));

function matchFixture() {
  const st = { period: 0, tactic: 'balanced', goalie: 'start', timeoutUsed: false, failNext: false, requests: [] };
  const numbers = { goals: 1, shots: 10, saves: 9, hits: 4, penalties: 0 };
  const period = () => ({
    match_id: 81, period: st.period, next_period: st.period + 1, done: false,
    events: [
      ...Array.from({ length: 14 }, (_, i) => ({ minute: (st.period - 1) * 20 + i + 1, period: st.period,
        kind: 'save', side: i % 2 ? 'me' : 'opp', shooter: 'Игрок', goalie: 'Вратарь', score: [st.period, st.period] })),
      { minute: st.period * 20, period: st.period, kind: 'period', side: null, score: [st.period, st.period] },
    ],
    score: [st.period, st.period], ot: st.period > 3, so: false, period_stats: null, periods: [],
    totals: { me: numbers, opp: numbers }, tactic: st.tactic, goalie: st.goalie,
    timeout_used: st.timeoutUsed, timeout_active: false, tired: st.period > 1 ? 12 : 0,
    goalies: { start: { name: 'Основной вратарь', rating: 82, conceded: 1, penalty: 0 },
      backup: { name: 'Запасной вратарь', rating: 81, conceded: 0, penalty: 0 } },
    home: true, opponent: { name: 'Северные Лисята', style: 'attack', strength: { attack: 47, defense: 45, goalie: 49 },
      crest: { emblem: 'fox', crest: 'shield', color1_hex: '#e67e22', color2_hex: '#1a2a6c', initials: 'СЛС' } }, applied: [],
  });
  const route = async route => {
    const request = route.request(), pathname = new URL(request.url()).pathname;
    const body = request.postDataJSON();
    st.requests.push({ pathname, body });
    if (pathname.endsWith('/start')) {
      assert.equal(st.period, 0, 'one start request');
      st.period = 1; st.tactic = body.tactic;
      return route.fulfill({ json: period() });
    }
    assert.equal(pathname, '/api/hockey/ladder/match/81/next');
    assert.equal(body.period, st.period + 1, 'continues the expected period only');
    if (st.failNext) {
      st.failNext = false;
      return route.fulfill({ status: 503, json: { detail: 'Связь прервалась. Попробуйте продолжить ещё раз.' } });
    }
    st.period = body.period;
    if (body.decision.tactic) st.tactic = body.decision.tactic;
    if (body.decision.goalie) st.goalie = body.decision.goalie;
    if (body.decision.timeout) st.timeoutUsed = true;
    return route.fulfill({ json: period() });
  };
  return { st, route };
}

async function assertTappable(locator, safeBottom, label) {
  await locator.waitFor({ state: 'visible' });
  const geometry = await locator.evaluate((button, safeBottom) => {
    const r = button.getBoundingClientRect();
    const viewport = window.Telegram?.WebApp?.viewportHeight || innerHeight;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * .75);
    return { top: r.top, bottom: r.bottom, height: r.height, left: r.left, right: r.right,
      viewport, width: innerWidth, hit: !!hit && button.contains(hit), safeBottom };
  }, safeBottom);
  assert(geometry.height >= 44, `${label}: tap target at least44px ${JSON.stringify(geometry)}`);
  assert(geometry.top >= 0 && geometry.bottom <= geometry.viewport - safeBottom + 1,
    `${label}: fully above bottom safe area ${JSON.stringify(geometry)}`);
  assert(geometry.left >= 0 && geometry.right <= geometry.width + 1, `${label}: within phone width`);
  assert(geometry.hit, `${label}: receives taps without a scroll ${JSON.stringify(geometry)}`);
}

async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const [width, height] of [[320, 568], [390, 844]]) {
      const { page, context, errors } = await openHub(browser, { width, tab: 'season', slots });
      page.setDefaultTimeout(12000);
      await page.setViewportSize({ width, height });
      const fixture = matchFixture(), { st } = fixture;
      await context.route('**/api/hockey/ladder/match/**', fixture.route);
      await page.evaluate(height => {
        window.Telegram ||= {};
        // The real SDK exposes viewportHeight as read-only. A plain bridge fixture
        // must be installed before the match mounts, so viewport changes are genuine.
        window.Telegram.WebApp = { viewportHeight: height, initData: '', initDataUnsafe: {},
          ready() {}, expand() {}, onEvent() {}, offEvent() {},
          BackButton: { show() {}, hide() {}, onClick() {}, offClick() {} },
          HapticFeedback: { impactOccurred() {}, notificationOccurred() {}, selectionChanged() {} } };
        document.documentElement.style.setProperty('--tg-safe-top', '0px');
        document.documentElement.style.setProperty('--tg-safe-bottom', '0px');
        dispatchEvent(new Event('asa:viewport-changed'));
      }, height);
      await page.getByRole('button', { name: /^Сезон/ }).click();
      await page.getByRole('button', { name: /Играть матч/ }).click();
      const prematch = page.getByRole('dialog', { name: 'Перед матчем', exact: true });
      await prematch.waitFor();
      await prematch.getByRole('button', { name: /^Начать матч/ }).click();
      const match = page.getByRole('dialog', { name: 'Матч', exact: true });
      const skip = () => match.getByRole('button', { name: /^К перерыву:/ });
      const resume = number => match.getByRole('button', { name: number > 3 ? 'Играть овертайм' : `Играть ${number}-й период`, exact: true });
      await assertTappable(skip(), 0, `skip ${width}`);
      await skip().click();
      await match.getByText('Перерыв после 1-го периода', { exact: true }).waitFor();
      await assertTappable(resume(2), 0, `first break ${width}`);
      await page.screenshot({ path: path.join(output, `first-break-${width}.png`) });

      // Telegram chrome shrinks the visible surface while an intermission is already open.
      const viewportHeight = height - 100;
      await page.evaluate(viewportHeight => {
        window.Telegram.WebApp.viewportHeight = viewportHeight;
        document.documentElement.style.setProperty('--tg-safe-top', '92px');
        document.documentElement.style.setProperty('--tg-safe-bottom', '34px');
        dispatchEvent(new Event('asa:viewport-changed'));
      }, viewportHeight);
      await page.waitForFunction(h => {
        const r = document.querySelector('.hm6m.is-live').getBoundingClientRect();
        return r.bottom <= h + 1;
      }, viewportHeight, { timeout: 10000 });
      await assertTappable(resume(2), 34, `shortened Telegram ${width}`);
      const board = await match.locator('.p7m-board').boundingBox();
      assert(board.y >= 92, 'scoreboard clears Telegram top controls');
      await page.screenshot({ path: path.join(output, `telegram-break-${width}.png`) });

      // Tactical controls can scroll independently; the continue button stays put.
      const attack = match.getByRole('radio', { name: /^Атака/ });
      await attack.scrollIntoViewIfNeeded(); await attack.click();
      assert.equal(await attack.getAttribute('aria-checked'), 'true');
      const goalie = match.getByRole('button', { name: /^Вратарь:/ });
      await goalie.scrollIntoViewIfNeeded(); await goalie.click();
      assert.equal(await goalie.getAttribute('aria-pressed'), 'true');
      const timeout = match.getByRole('button', { name: /Тайм-аут, 1 раз/ });
      await timeout.scrollIntoViewIfNeeded(); await timeout.click();
      await assertTappable(resume(2), 34, `after tactical scroll ${width}`);
      assert.equal(await match.evaluate(el => el.scrollTop), 0, 'only the inner content scrolls');
      await page.screenshot({ path: path.join(output, `tactics-${width}.png`) });

      st.failNext = true;
      await resume(2).click();
      await match.getByRole('alert').waitFor();
      await assertTappable(resume(2), 34, `network retry ${width}`);
      await resume(2).click();
      await skip().waitFor();
      assert.equal(st.period, 2);
      assert.deepEqual(st.requests.filter(r => r.body.period === 2).map(r => r.body.decision), [
        { tactic: 'attack', goalie: 'backup', timeout: true }, { tactic: 'attack', goalie: 'backup', timeout: true },
      ], 'retry preserves all intermission decisions');
      await skip().click();
      await match.getByText('Перерыв после 2-го периода', { exact: true }).waitFor();
      await assertTappable(resume(3), 34, `second break ${width}`);
      await page.screenshot({ path: path.join(output, `second-break-${width}.png`) });
      await resume(3).click();
      await skip().waitFor();
      assert.equal(st.period, 3);
      assert.deepEqual(st.requests.at(-1).body, { period: 3, decision: {} }, 'unchanged decisions do not spend timeout again');
      await skip().click();
      await match.getByText('Ничья, впереди овертайм', { exact: true }).waitFor();
      await assertTappable(resume(4), 34, `overtime ${width}`);
      await page.screenshot({ path: path.join(output, `overtime-${width}.png`) });
      await resume(4).click(); await skip().waitFor();
      assert.equal(st.period, 4);
      assert.deepEqual(st.requests.at(-1).body, { period: 4, decision: {} });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      assert.deepEqual(errors, [], `browser errors at${width}: ${errors.join('; ')}`);
      console.log(JSON.stringify({ width, height, shortenedHeight: viewportHeight, ok: true, requests: st.requests.length }));
      await context.close();
    }
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
