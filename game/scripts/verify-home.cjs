/* Home structure and readability check. All APIs are browser fixtures; no real athlete data. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = path.join(__dirname, '../.visual-check/home');
fs.mkdirSync(OUT, { recursive: true });
let browser;
(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  await page.addInitScript(() => { try { sessionStorage.setItem('asa.home.form', '1'); } catch {} });
  page.on('pageerror', error => errors.push(error.message));
  const user = { tg_id: 1, profile_name: 'Александр Соколов', username: 'athlete', role: 'student', photo_id: null, current_rank: 'Игрок основы', total_xp: 2450, coins: 1280, streak_days: 12, team_name: 'Сибирь', position: 'Нападающий', daily_case_opened: false, achievements: [
    { key: 'streak_7', name: 'Без пропусков', description: '7 дней подряд' }, { key: 'first_match', name: 'Первый матч', description: 'Первый результат' }] };
  const blocks = ['Утро', 'Вечер'].map((title, i) => ({ key: i ? 'evening' : 'morning', title, state: i ? 'active' : 'passed', complete: i === 0, done_count: i === 0 ? 8 : 6, total: i === 0 ? 14 : 12, tasks: [0, 1, 2].map(j => ({ key: title + j, done: i === 0 || j < 2 })) }));
  const requests = [];
  let mode = 'normal';
  let serverScore = {};
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(BASE).origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    requests.push(url.pathname);
    const fail = () => route.fulfill({ status: 503, json: { detail: 'Тестовая ошибка' } });
    if (url.pathname === '/api/shop-collection/pet/feed') return route.fulfill({ json: { appearance: { pack_key: null, theme: null, pet_owned: true, pet_key: 'hockey_robot', pet_name: 'Шайба', pet_equipped: true, pet_last_fed_at: '2026-10-13T12:00:00', pet_next_feed_at: '2026-10-13T16:00:00', pet_can_feed: false, pet_bond_xp: 10, pet_bond_level: 1, pet_level_xp: 10, pet_next_level_xp: 50, pet_mood: 'рад', pet_skin_key: null, pet_accessory_key: null, pet_bowl_key: null } } });
    if (mode === 'failure' && url.pathname !== '/api/me' && url.pathname !== '/api/ranks') return fail();
    if (url.pathname === '/api/health-records') {
      assert.equal(url.searchParams.get('days'), '0');
      return route.fulfill({ json: { items: mode === 'empty' ? [] : [1, 2].map(id => ({ id, day: '2026-10-03', request_id: String(id), data: { kind: 'hydration', amount_ml: 250 }, result: {} })), truncated: false } });
    }
    const data = {
      '/api/me': user,
      '/api/me/stats': { series: Array.from({ length: 7 }, (_, i) => ({ date: '2026-10-0' + (i + 1), active: i < 5 })) },
      '/api/ranks': [{ name: 'Новичок', xp_required: 0 }, { name: 'Игрок основы', xp_required: 2000 }, { name: 'Лидер раздевалки', xp_required: 3000 }],
      '/api/routine/today': mode === 'empty' ? { date: '2026-10-06', blocks: [], chest_available: false, chest_claimed: false, total_tasks: 0, done_tasks: 0, pct: 0 } : { date: '2026-10-06', blocks, chest_available: true, chest_claimed: false, total_tasks: 26, done_tasks: 14, pct: 54, ...serverScore },
      '/api/play/activity': mode === 'empty' ? [] : [{ id: 1, reason: 'Выполнена утренняя рутина', xp: 25, coins: 25, created_at: '2026-10-06T08:00:00Z' }],
      '/api/leaderboard': mode === 'empty' ? [] : [{ rank: 3, tg_id: 1, profile_name: 'A', total_xp: 2450 }],
      '/api/shop-collection': { appearance: { pack_key: null, theme: null, pet_owned: true, pet_key: 'hockey_robot', pet_name: 'Шайба', pet_equipped: true, pet_last_fed_at: null, pet_next_feed_at: null, pet_can_feed: true, pet_bond_xp: 0, pet_bond_level: 1, pet_level_xp: 0, pet_next_level_xp: 50, pet_mood: 'ждёт внимания', pet_skin_key: 'pet_skin_neon', pet_accessory_key: 'pet_accessory_visor', pet_bowl_key: 'pet_bowl_aurora' } },
    };
    if (url.pathname.startsWith('/api/routine/metric-history/')) {
      assert.equal(url.searchParams.get('limit'), '0');
      const values = { weight: [74, 73, 72], height: [184, 184, 184], sleep: [8, 7.5, 8], pulse: [58, 60, 61], steps: [8500, 7100, 6400], feelings: [8, 7, 8], recovery: [88, 74, 62], mobility: [78, 64, 52] }[url.pathname.split('/').pop()];
      return route.fulfill({ json: mode === 'empty' ? [] : values.map((value, i) => ({ date: '2026-10-0' + (3 - i), value })) });
    }
    if (url.pathname.includes('/history')) return route.fulfill({ json: mode === 'empty' ? [] : [62, 74, 88].map((score, i) => ({ date: '2026-10-0' + (i + 1), score, score_100: score - 10 })) });
    return route.fulfill({ json: data[url.pathname] ?? [] });
  });
  const order = ['#home-title', '.hm-athlete', '.hm-wallet', '.ins-primary', '.hm-secondary', '.hm-series-details', '#form-title'];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(BASE + '/home');
    await page.locator('.hm-achievements-button').waitFor();
    await page.locator('.hm-cta-copy small').getByText('14 из 26 · 54% выполнено', { exact: true }).waitFor();
    if (await page.locator('.hm-form-toggle[aria-expanded="false"]').count()) await page.locator('.hm-form-toggle').click();
    await page.locator('.hm-form-preview .fs-line').first().waitFor();
    await page.locator('#asa-startup').waitFor({ state: 'detached' });
    await page.locator('.asa-session-splash').waitFor({ state: 'detached' });
    await page.evaluate(() => document.fonts.ready);
    const tops = [];
    for (const selector of order) tops.push((await page.locator(selector).first().boundingBox()).y);
    if (width < 740) for (let i = 1; i < tops.length; i++) assert.ok(tops[i] > tops[i - 1], 'order ' + order[i] + ' @' + width);
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'no horizontal scroll @' + width);
    const offsets = await page.locator('.hm-wallet a').evaluateAll(links => links.map(link => {
      const cell = link.getBoundingClientRect(), value = link.querySelector('strong').getBoundingClientRect();
      return { dx: Math.abs(value.x + value.width / 2 - cell.x - cell.width / 2), y: value.y + value.height / 2 };
    }));
    assert.ok(Math.max(...offsets.map(offset => offset.y)) - Math.min(...offsets.map(offset => offset.y)) <= 1, 'wallet numbers aligned @' + width);
    assert.equal(await page.locator('.hm .metric-section, #career-heading, .hm-path-next').count(), 0);
    assert.equal(await page.getByText('Первые шаги', { exact: true }).count(), 0);
    assert.equal(await page.getByText('Ежедневный чек-ин', { exact: true }).count(), 0);
    assert.equal(await page.locator('.hm a[href="/routine"]').count(), 1);
    assert.equal(await page.locator('.hm-wallet .hm-stat-art svg.si').count(), 3);
    const companion = page.getByRole('button', { name: 'Компаньон Шайба. Поздороваться' });
    await companion.waitFor();
    const companionBox = await companion.boundingBox();
    assert.ok(companionBox.height >= 100 && companionBox.height <= 116, 'compact 3D companion @' + width);
    const companionDock = await page.locator('.appearance-pet--live').boundingBox();
    const playerCard = await page.locator('.hm-athlete').boundingBox();
    assert.ok(companionDock.width >= playerCard.width * .9, 'companion uses the available row @' + width);
    await page.locator('.appearance-pet-actor .companion-art svg').waitFor();
    assert.equal(await companion.locator('img').count(), 0, 'companion is vector art, not a flat image @' + width);
    assert.equal(await page.locator('.appearance-pet-track, .appearance-pet-runner').count(), 0, 'old companion window removed @' + width);
    assert.equal(await page.locator('.appearance-pet--live').evaluate(el => getComputedStyle(el).borderTopWidth), '1px');
    assert.equal(await page.locator('.hm-form-preview .fs-line').count(), 4);
    for (const selector of ['.hm-achievements-button', '.ins-primary']) {
      const box = await page.locator(selector).boundingBox();
      assert.ok(box.height >= 44 && box.height <= (selector === '.ins-primary' ? 114 : 76), 'compact accessible CTA ' + selector);
    }
    for (const selector of ['.hm-secondary','.hm-series-details']) {
      const rect = await page.locator(selector).boundingBox();
      assert.ok(rect.x >= 14 && rect.x + rect.width <= width - 14,'mobile side gutters: '+selector);
    }
    for (const button of await page.locator('.hm-secondary a').all()) {
      assert.ok(await button.evaluate(el => {
        const text = el.querySelector('span'), icon = el.querySelector('svg');
        const bounds = text.getBoundingClientRect(), frame = el.getBoundingClientRect();
        return text.scrollWidth <= text.clientWidth + 1 && bounds.right <= frame.right - 6
          && bounds.left >= icon.getBoundingClientRect().right;
      }), 'secondary actions have no clipped or overlapping labels @' + width);
    }
    const track = page.locator('.hm-xp-track');
    const fillRatio = await track.evaluate(el => el.firstElementChild.getBoundingClientRect().width / el.clientWidth);
    assert.ok(Math.abs(fillRatio - Number(await track.getAttribute('aria-valuenow')) / 100) < .02,'rank fill reflects progress');
    if (width < 740) {
      const routine = await page.locator('.ins-primary').boundingBox();
      const form = await page.locator('#form-title').boundingBox();
      assert.ok(form.y > routine.y + routine.height, 'form follows routine');
    }
    // Production-style short captions remain readable on narrow screens.
    const tiny = await page.locator('.hm').evaluate(root => [...root.querySelectorAll('b, small, p, span, strong, h1, h2')]
      .filter(el => el.childElementCount === 0 && el.textContent.trim() && el.getClientRects().length && !el.closest('svg, .metric-dates, .sport-chart'))
      .filter(el => parseFloat(getComputedStyle(el).fontSize) < 10).map(el => el.className + ':' + el.textContent.trim()).slice(0, 5));
    assert.deepEqual(tiny, [], 'font size @' + width);
    await page.screenshot({ path: path.join(OUT, `home-${width}.png`), fullPage: true });
    await page.locator('.hm-form-preview').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(OUT, `home-form-${width}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 900 });
  assert.match(await page.locator('.hm-cta-copy small').innerText(), /54%/);
  assert.equal(await page.getByRole('progressbar', { name: 'Прогресс ранга' }).getAttribute('aria-valuenow'), '45');
  assert.match(await page.locator('.hm-leaderboard-button').innerText(), /Место #3/);
  assert.ok(!requests.some(url => /\/career|\/recovery\/history|\/mobility\/history/.test(url)), 'Home does not load removed sections');
  assert.equal(await page.locator('.hm-chest-note').count(), 0);
  assert.equal((await page.locator('.hm-name').textContent()).trim(), 'Александр');
  assert.deepEqual(await page.locator('.hm-wallet a').evaluateAll(links => links.map(link => link.getAttribute('href'))), ['/stats/xp', '/stats/coins', '/stats/streak']);
  assert.equal(await page.locator('.ins-xp-total').getAttribute('href'), '/stats/xp');
  assert.equal(await page.locator('.ins-header-balance').first().getAttribute('href'), '/stats/coins');
  await page.getByRole('button', { name: /Открыть все ранги/ }).click();
  await page.locator('dialog.rank-sheet').waitFor();
  assert.equal(await page.locator('.rs-item').count(), 3);
  assert.equal(await page.locator('.rs-item.is-current b').innerText(), 'Игрок основы');
  assert.equal(await page.locator('.rs-item.is-locked').count(), 1);
  assert.ok(await page.locator('dialog.rank-sheet').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.keyboard.press('Escape');
  await page.locator('dialog.rank-sheet').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.className || ''), 'hm-rank');
  assert.equal(await page.locator('.ins-primary').getAttribute('href'), '/routine');
  assert.equal(await page.locator('.hm-achievements-button').getAttribute('href'), '/profile?tab=awards');
  assert.equal(await page.locator('.hm-activity-row').count(), 0);
  await page.getByRole('link', { name: 'Открыть дашборд', exact: true }).click();
  await page.waitForURL(/\/form$/);
  await page.getByRole('heading', { name: 'Вся динамика атлета' }).waitFor();
  await page.locator('.fs-records').first().waitFor();
  assert.equal(await page.locator('.fs-line').count(), 8);
  assert.equal(await page.locator('[data-metric="recovery"] .fs-value').innerText(), '88 /100');
  assert.equal(await page.locator('[data-metric="mobility"] .fs-value').innerText(), '78 /100');
  assert.equal(await page.locator('.fs-card').first().locator('.fs-value').innerText(), '74 кг');
  assert.equal(await page.locator('.bottom-nav .active').innerText(), 'Главная');
  assert.equal(await page.locator('.metric-section, .fs-journal, .fs-activity').count(), 0);
  assert.ok(!requests.includes('/api/health-records'), 'no measurement journals on form');
  for (const metric of ['weight', 'height', 'sleep', 'pulse', 'steps', 'feelings', 'recovery', 'mobility']) {
    const card = page.locator(`[data-metric="${metric}"]`);
    await card.locator('summary').click();
    assert.equal(await card.locator('tbody tr').count(), 3);
    assert.equal(await card.locator('tbody tr').first().locator('time').innerText(), '03.10.2026');
    await card.locator('summary').click();
  }
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'form no overflow @' + width);
    await page.locator('.main-content').evaluate(el => { el.scrollTop = 0; });
    await page.screenshot({ path: path.join(OUT, `form-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 900 });
  mode = 'failure';
  await page.reload();
  await page.getByRole('alert').filter({ hasText: 'Часть замеров недоступна.' }).waitFor();
  mode = 'normal';
  await page.getByRole('button', { name: 'Повторить', exact: true }).click();
  await page.locator('.fs-line').first().waitFor();
  mode = 'empty';
  await page.reload();
  await page.getByText('Пока нет замеров', { exact: true }).first().waitFor();
  assert.equal(await page.locator('.fs-line').count(), 8);
  assert.equal(await page.locator('.fs-line--empty').count(), 8);
  assert.equal(await page.locator('.fs-line--empty .fs-empty-stroke').count(), 8);
  await page.locator('.fs-grid').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(OUT, 'form-empty-390.png') });
  mode = 'normal';
  serverScore = { pct: 4, done_tasks: 1, total_tasks: 26, chest_available: false };
  await page.goto(BASE + '/home');
  await page.getByText('1 из 26 · 4% выполнено', { exact: true }).waitFor();
  serverScore = {};
  mode = 'empty';
  user.profile_name = 'Константин Оченьдлиннаяфамилияхоккеиста';
  user.achievements = [];
  user.daily_case_opened = true;
  const ownName = user.profile_name;
  user.profile_name = null;
  await page.goto(BASE + '/home');
  await page.getByRole('link', { name: 'Укажи своё имя в карточке' }).waitFor();
  assert.equal((await page.locator('.hm-name').textContent()).trim(), 'атлет');
  user.profile_name = ownName;
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(BASE + '/home');
  assert.equal(await page.locator('.hm-activity').count(), 0);
  await page.locator('.hm-achievements-button').waitFor();
  assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.screenshot({ path: path.join(OUT, 'home-empty-320.png'), fullPage: true });
  mode = 'failure';
  await page.reload();
  await page.getByText('Рутина временно недоступна.').waitFor();
  mode = 'normal';
  await page.getByRole('button', { name: 'Повторить' }).first().click();
  await page.getByText('14 из 26 · 54% выполнено', { exact: true }).waitFor();
  await page.goto(BASE + '/play?entry=menu#tgWebAppVersion=7.10&tgWebAppData=query_id%3Dfixture');
  await page.locator('#home-title').waitFor();
  assert.equal(new URL(page.url()).pathname, '/home');
  assert.equal(new URL(page.url()).search, '?entry=menu');
  assert.match(new URL(page.url()).hash, /tgWebAppData=query_id%3Dfixture/);
  await page.locator('.bottom-nav a[href="/play"]').click();
  await page.waitForURL(url => url.pathname === '/play');
  await page.reload();
  await page.locator('#home-title').waitFor();
  assert.equal(new URL(page.url()).pathname, '/home');
  await page.locator('.ice-backdrop').waitFor();
  assert.equal(await page.locator('.ice-backdrop').evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  assert.equal(await page.locator('.ice-backdrop img, .ice-backdrop-texture').count(), 0);
  const canvasState = () => page.locator('.ice-backdrop-canvas').evaluate(canvas => {
    const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let hash = 0, lit = 0;
    for (let i = 0; i < pixels.length; i += 16) {
      hash = (Math.imul(hash,31) + pixels[i] + pixels[i+1] * 2 + pixels[i+2] * 3) >>> 0;
      if (pixels[i] + pixels[i+1] + pixels[i+2] > 55) lit++;
    }
    return { hash,lit,width:canvas.width,height:canvas.height };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('.ice-backdrop-canvas[data-motion="animated"]').waitFor();
  const liveCompanion = page.getByRole('button', { name: 'Компаньон Шайба. Поздороваться' });
  await page.locator('.appearance-pet-actor .companion-art').waitFor();
  await page.getByRole('button', { name: 'Покормить Шайба' }).click();
  await page.getByText('рад', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Шайба уже сыт' }).isDisabled(), true);
  await liveCompanion.click();
  await page.waitForFunction(() => ['signature','turn','wave','hop','celebrate'].includes(document.querySelector('.appearance-pet--live')?.dataset.trick), null, { timeout: 1500 });
  await page.waitForFunction(() => ['signature','turn','wave','hop','celebrate'].includes(document.querySelector('.appearance-pet-actor .companion-3d')?.dataset.companionState));
  await page.waitForTimeout(120);
  const beforeMotion = await canvasState();
  assert.ok(beforeMotion.lit > 100, 'abstract background is nonblank');
  await page.mouse.move(310, 120);
  await page.waitForTimeout(300);
  assert.notEqual((await canvasState()).hash,beforeMotion.hash);
  const beforeScroll = (await canvasState()).hash;
  await page.locator('.main-content').evaluate(el => { el.scrollTop += 200; });
  await page.waitForTimeout(250);
  assert.notEqual((await canvasState()).hash,beforeScroll);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.ice-backdrop-canvas[data-motion="still"]').waitFor();
  const still = (await canvasState()).hash;
  await page.mouse.move(50,300);
  await page.waitForTimeout(250);
  assert.equal((await canvasState()).hash,still,'reduced motion must stop the canvas');
  assert.deepEqual(errors, []);
  console.log('PASS: compact Home controls, stationary frameless companion with bowl and idle actions, darker animated abstract canvas (no athlete), eight real or empty check-in charts and text histories; no duplicate dynamics/journals/games; 320/390/768/1440, empty/error/retry, reduced motion. ' + OUT);
  await browser.close();
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode = 1; });
