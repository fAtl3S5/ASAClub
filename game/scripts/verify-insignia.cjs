// Browser fixtures only: never contact a real bot, database, wallet or AI provider.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/insignia');
let browser;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [], consoleErrors = [], unexpected = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !message.text().includes('503')) consoleErrors.push(message.text()); });
  let mode = 'normal', openings = 0;
  const user = { tg_id: 1, username: 'athlete', profile_name: 'Александр Соколов', role: 'student', age: 22, height: 184, weight: 82, tz_offset: 3, total_xp: 2450, workout_xp: 2000, social_xp: 450, coins: 1280, streak_days: 12, current_rank: 'Игрок основы', achievements: [], team_name: 'Сибирь', position: 'Нападающий', photo_id: null, daily_case_opened: false };
  const ranks = [{ name: 'Новичок', xp_required: 0 }, { name: 'Игрок основы', xp_required: 2000 }, { name: 'Лидер', xp_required: 3000 }];
  const economy = { status: 'planned', purchases_enabled: false, payment_provider: 'telegram_stars', invoice_currency: 'XTR', crystals: { balance: null, available: false, earnable: false, transferable: false, cash_out: false }, royal_pass: { status: 'planned', active: false, seasons: [], expires_at: null }, history: [], products: [] };
  const blocks = ['Утро','Вечер'].map((title, i) => ({ key: i ? 'evening' : 'morning', title, icon: 'routine', complete: i === 0, state: i ? 'active' : 'passed', done_count: i === 0 ? 2 : 0, total: 2, tasks: [0,1].map(j => ({ key: 't' + i + j, label: ['Разминка','Дневник'][j], done: i === 0, xp: 10, coins: 5, kind: 'check', type: 'check', icon: 'check', hidden: false })) }));
  const routine = { date: '2026-10-07', msk_time: '12:10', pct: 33, total_tasks: 26, done_tasks: 2, blocks_done: 1, total_blocks: 2, blocks, chest_available: false, chest_claimed: false, free_chest_available: false, unlock_pct: 50, streak: 12 };
  const career = { claimed: 1, total: 3, coins: 1280, chapters: [{ title: 'Начало пути', key: 'first', stages: [0,1,2].map(i => ({ key: 'stage' + i, title: ['Создай карточку','Выполни рутину','Первый матч'][i], desc: 'Прогресс атлета', reward: 50, claimed: i === 0, claimable: false, locked: i > 1, progress: i === 0 ? 1 : 0, target: 1 })) }] };
  const series = [1,2,3,4,5,6,7].map((d, i) => ({ date: '2026-10-0' + d, active: i < 3, earned: i < 3 ? 20 : 0, spent: 0 }));
  const fixture = {
    '/api/me': user, '/api/ranks': ranks, '/api/economy': economy,
    '/api/routine/today': routine, '/api/routine/achievements': { current_streak: 12, best_streak: 18, total_days: 32, unlocked_count: 1, achievements: [] },
    '/api/career': career, '/api/battlepass': { season: 'Текущий сезон', points: 90, level: 1, max_level: 10, next_at: 160, claimable: 0, levels: [] },
    '/api/checkin-calendar': { ladder: [], claimed_today: false, current_day: 0, next_day: 1, streak: 12 },
    '/api/quests/today': { done_count: 0, total: 0, quests: [] },
    '/api/play/activity': [{ id: 1, reason: 'Рутина дня', xp: 20, coins: 10, created_at: '2026-10-07T08:00:00Z' }],
    '/api/leaderboard': [1,2,3,4].map((n,i) => ({ rank: n, tg_id: n, profile_name: ['Александр Соколов','Илья Петров','Максим Новиков','Артём Волков'][i], total_xp: 2450 - i * 100, streak_days: 12 - i, current_rank: 'Игрок основы', refs_count: 0 })),
    '/api/my-rank-position': { position: 1, total: 4, total_xp: 2450 }, '/api/athlete-of-month': { athlete: null },
    '/api/profile/routine-rankings': { daily: [], weekly: [], monthly: [] }, '/api/profile/feed': [],
    '/api/shop/items': [{ item_key: 'freeze', title: 'Заморозка стрика', price_coins: 100, purchase_type: 'streak_freeze', menu_kind: 'item', menu_parent: null, action: 'none', link_url: null }],
    '/api/shop/history': [], '/api/shop-collection': { coins: 1280, products: [], appearance: null },
    '/api/profile/pinned-achievements': [],
    '/api/cases/shop': { coins: 1280, products: [] },
    '/api/premium/discounts': { coins: 1280, coins_per_100: 1000, step_rub: 100, max_discount_rub: 500, steps: [{ rub: 100, coins: 1000 }], can_request: true, pending: null, active_until: null }, '/api/premium/discounts/mine': [],
    '/api/charity/access': { user_id: 1, is_admin: false }, '/api/charity': { coins: 1280, campaigns: [] }, '/api/charity/mine': { items: [], next_cursor: null },
    '/api/asa-ai': { ready: false, provider: null, daily_limit: 20, remaining: 20, max_message_length: 2000, min_age: 18, conversations: [] },
  };
  await page.route('**/*', async route => {
    const url = new URL(route.request().url()), p = url.pathname;
    if (url.origin !== new URL(base).origin) {
      if (url.hostname === 'telegram.org' && url.pathname.startsWith('/js/telegram-web-app')) return route.fulfill({ contentType: 'application/javascript', body: '// Telegram SDK is intentionally absent in this offline fixture.' });
      unexpected.push(url.origin + p); return route.abort();
    }
    if (!p.startsWith('/api/')) return route.continue();
    const ok = value => route.fulfill({ json: value });
    if (mode === 'loading' && p === '/api/me') { await new Promise(resolve => setTimeout(resolve, 2500)); return ok(user); }
    if (mode === 'error' && ['/api/me','/api/routine/today'].includes(p)) return route.fulfill({ status: 503, json: { detail: 'Тестовая ошибка сети' } });
    if (p === '/api/cases/status') return ok({ daily_opened: openings > 0, can_open_daily: openings === 0, routine_pct: 60, routine_unlock_pct: 50, pity_counter: 0, bonus_case_opens: 0, streak_case_7_available: false, streak_case_14_available: false, streak_case_30_available: false, gift_case_available: false });
    if (p === '/api/cases/open') {
      assert.equal(route.request().method(), 'POST'); openings++; user.daily_case_opened = true;
      return ok({ ok: true, prize_key: 'coins_100', prize_label: '100 монет от сервера', prize_tier: 'rare', coins_gained: 100, xp_gained: 0, coins_total: 1380, total_xp: 2450 });
    }
    if (p === '/api/me/stats') return ok({ metric: url.searchParams.get('metric'), days: 7, today: '2026-10-07', balance: { xp: user.total_xp, coins: user.coins, streak: user.streak_days }, series: mode === 'empty' ? [] : series, summary: { earned: 60, spent: 0, net: 60, average: 9, best_day: null, active_days: 3 }, streak: { current: 12, best: 18, best_active_run: 3, freeze_active: false }, sources: [], recent: [] });
    if (p.startsWith('/api/routine/metric-history/')) return ok(mode === 'empty' ? [] : [72,74,73].map((value,i) => ({ date: '2026-10-0' + (i + 1), value })));
    if (p.includes('/history')) return ok(mode === 'empty' ? [] : [62,74,88].map((score,i) => ({ date: '2026-10-0' + (i + 1), score, score_100: score - 10 })));
    if (mode === 'empty' && p === '/api/play/activity') return ok([]);
    if (mode === 'empty' && p === '/api/career') return ok({ claimed: 0, total: 0, chapters: [] });
    if (p in fixture) return ok(fixture[p]);
    unexpected.push(p); return ok([]);
  });
  const routes = ['/home','/functions','/play','/shop','/asa-ai','/profile','/leaderboard','/routine','/career'];
  const go = async pathname => {
    await page.goto(base + pathname);
    await page.locator('.bottom-nav').waitFor();
    await page.locator('#asa-startup').waitFor({ state: 'detached' });
    await page.locator('.asa-session-splash').waitFor({ state: 'detached' });
    if (pathname === '/play') {
      await page.waitForURL(/\/home$/);
      await page.locator('.bottom-nav a[href="/play"]').click();
      await page.waitForURL(/\/play$/);
    }
    await page.waitForTimeout(750);
    await page.evaluate(() => document.fonts.ready);
  };
  for (const width of [320,360,390,430,768,1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const pathname of width === 390 ? routes : ['/home','/functions','/play']) {
      await go(pathname);
      assert.deepEqual(errors, [], pathname + width + ' render errors');
      assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), pathname + width + ' overflow');
      const emoji = await page.locator('.app').evaluate(root => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = [];
        while (walker.nextNode()) if (/\p{Extended_Pictographic}/u.test(walker.currentNode.textContent)) found.push(walker.currentNode.textContent.trim());
        return found;
      });
      assert.deepEqual(emoji, [], pathname + ' UI emoji');
      assert.equal(await page.locator('.bottom-nav a').count(), 5);
      assert.equal(await page.locator('.bottom-nav a.active').count(), 1);
      const nav = await page.locator('.bottom-nav').boundingBox();
      assert.equal(Math.round(nav.y + nav.height), 900);
      for (const link of await page.locator('.bottom-nav a, .sport-header a').all()) {
        const box = await link.boundingBox(); assert.ok(box.height >= 44, pathname + ' tap target');
      }
      assert.ok((await page.locator('body').evaluate(el => getComputedStyle(el).fontFamily)).includes('Onest'), 'production system font');
      assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(7, 8, 14)', 'production background');
      assert.deepEqual(await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return ['--surface', '--surface2', '--blue', '--cyan', '--gold'].map(key => style.getPropertyValue(key).trim());
      }), ['#161719', '#202225', '#2f69e5', '#5a88eb', '#ffb800'], 'verified production palette');
      assert.equal(await page.locator('.play-btn-circle').evaluate(el => getComputedStyle(el).borderRadius), '22px', 'brand play key plate');
      if (pathname === '/profile') {
        assert.deepEqual(await page.locator('.player-edit-button').evaluate(el => {
          const style = getComputedStyle(el);
          return [style.borderRadius, style.clipPath, style.color];
        }), ['12px', 'none', 'rgb(255, 255, 255)'], 'profile matches the rounded production controls');
      }
      if (pathname === '/home') {
        assert.equal(await page.locator('.hm-xp-track i').count(), 1);
        assert.equal(await page.getByRole('progressbar', { name: 'Прогресс ранга' }).getAttribute('aria-valuenow'), '45');
        assert.match(await page.locator('.hm-cta-copy small').innerText(), /33%/);
        assert.equal(await page.locator('.ins-week-grid .is-active').count(), 3);
        assert.equal(await page.locator('.ins-header-balance').last().getAttribute('aria-label'), 'Кристаллы пока недоступны');
        for (const img of await page.locator('.hm-module img').all()) await img.evaluate(el => el.decode());
      }
      await page.screenshot({ path: path.join(out, pathname.slice(1) + '-' + width + '.png') });
    }
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await go('/home');
  await page.getByRole('button', { name: /Открыть все ранги/ }).click();
  await page.locator('dialog.rank-sheet').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog.rank-sheet').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement.className), 'hm-rank');
  await page.getByRole('link', { name: 'Моя карточка игрока', exact: true }).click();
  await page.locator('.ip-athlete-line').waitFor();
  await page.getByRole('link', { name: 'Главная', exact: true }).click();
  await page.locator('#home-title').waitFor();
  assert.equal(new URL(page.url()).pathname, '/home');
  assert.equal(await page.locator('.classic-profile').count(), 0);
  mode = 'empty'; await go('/home'); assert.equal(await page.locator('.hm-activity').count(), 0);
  await page.screenshot({ path: path.join(out, 'home-empty.png') });
  mode = 'error'; await go('/home'); await page.getByRole('alert').first().waitFor();
  await page.screenshot({ path: path.join(out, 'home-error.png') });
  mode = 'normal'; await page.getByRole('button', { name: /Повторить/ }).first().click(); await page.locator('#home-title').waitFor();
  mode = 'loading'; await page.goto(base + '/home'); await page.getByText('Загружаем профиль', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(out, 'home-loading.png') });
  await page.locator('#home-title').waitFor(); mode = 'normal';
  await go('/cases');
  await page.getByRole('button', { name: /Ежедневный (сундук|кейс)/ }).click();
  await page.getByRole('dialog').waitFor();
  await page.screenshot({ path: path.join(out, 'case-opening.png') });
  await page.getByRole('heading', { name: '100 монет от сервера' }).waitFor({ timeout: 12000 });
  assert.equal(openings, 1);
  await page.screenshot({ path: path.join(out, 'case-result.png') });
  await page.getByRole('button', { name: /^(Отлично|Забрать)$/ }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('/home');
  assert.equal(await page.locator('.ins-primary').evaluate(el => getComputedStyle(el, '::after').animationName), 'none');
  await page.evaluate(() => document.documentElement.style.setProperty('--tg-safe-bottom', '24px'));
  assert.ok(await page.locator('.bottom-nav').evaluate(el => parseFloat(getComputedStyle(el).paddingBottom) >= 24));
  await page.screenshot({ path: path.join(out, 'reduced-motion-safe-area.png') });
  assert.deepEqual(errors, []);
  assert.deepEqual(consoleErrors, []);
  assert.deepEqual([...new Set(unexpected)], [], 'fixture every used endpoint');
  await browser.close();
  console.log('PASS: production-inspired theme, 9 screens; 320/360/390/430/768/1440; offline fixtures, rank segments, navigation, no UI emoji, empty/error/loading/retry, authoritative case, reduced motion, safe area and clean console. ' + out);
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode = 1; });
