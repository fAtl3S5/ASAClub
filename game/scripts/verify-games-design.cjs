// Full app, local fixtures only. No game/economy request reaches a live backend.
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/games-design');
fs.mkdirSync(out, { recursive: true });
const cards = ['Иван Соколов', 'Александр Морозов', 'Никита Волков', 'Михаил Орлов', 'Артём Лавров', 'Максим Белов'].map((name, i) => ({
  id: i + 1, name, position: i === 5 ? 'GK' : i > 2 ? 'DEF' : 'FW', rarity: i < 2 ? 'epic' : 'rare', rarity_label: i < 2 ? 'Эпическая' : 'Редкая',
  rating: 82 + i, eff_rating: 82 + i, level: 2, max_level: 10, count: 2, nationality: 'RU', photo_url: null, price_coins: 250, in_pack: true,
}));
const strength = { attack: 84, defense: 86, goalie: 87, ovr: 85, filled: 6, skaters: 5, has_gk: true };
const slots = ['l1lw', 'l1c', 'l1rw', 'l1ld', 'l1rd', 'g1'].map((key, i) => ({ key, label: key.toUpperCase(), pos: cards[i].position, dpos: ['LW', 'C', 'RW', 'D', 'D', 'G'][i], card: cards[i] }));
const prizes = Array.from({ length: 8 }, (_, i) => ({ key: `coins_${(i + 1) * 25}`, label: `${(i + 1) * 25} монет`, glyph: i === 7 ? 'gem' : 'coin', type: 'coins', color: ['#2862cb', '#3976a9', '#7f4aab', '#a87c26'][i % 4] }));
const boardState = { variant: 'russian', history: [], turn: 'white', result: null, reason: null,
  pieces: [...Array.from({ length: 12 }, (_, i) => ({ square: i + 1, color: 'white', king: false })), ...Array.from({ length: 12 }, (_, i) => ({ square: i + 21, color: 'black', king: false }))],
  legal: [[9, 13], [10, 13], [10, 14], [11, 14], [11, 15], [12, 15], [12, 16]].map(steps => ({ steps, captures: [] })),
};
let browser, match = null, spins = 0, starts = 0, periods = 0;
const errors = [], unknown = [];
(async () => {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    const ok = json => route.fulfill({ json });
    if (p.startsWith('/api/') || ['fetch', 'xhr'].includes(req.resourceType())) {
      if (p === '/api/me') return ok({ tg_id: 1, profile_name: 'Атлет ASA', coins: 2400, total_xp: 1860, current_rank: 'Новичок', streak_days: 12, achievements: [] });
      if (p === '/api/ranks') return ok([{ name: 'Новичок', xp_required: 0 }]);
      if (p === '/api/economy') return ok({ crystals: { available: false, balance: null } });
      if (p === '/api/checkers/training') return ok(boardState);
      if (p === '/api/chess') return ok([]);
      if (p === '/api/chess/stats') return ok({ me: { tg_id: 1, pve_wins: 4, pve_games: 7, pvp_wins: 2, pvp_games: 3, total: 6 }, rows: [] });
      if (p === '/api/chess/bot-result') return ok({ ok: true });
      if (p === '/api/cardgame/starter') return ok({ available: false, claimed: true });
      if (p === '/api/cardgame/matches/current') return ok({ match, ready: true, coins: 2400, energy: 8, energy_max: 10, next_energy_at: null });
      if (p === '/api/cardgame/matches' && req.method() === 'POST') {
        starts++;
        match = { id: 'fixture', difficulty: 'medium', period: 0, status: 'active', my: strength, opp: { name: 'Северные звёзды', ovr: 84 }, roster: cards.map((card, i) => ({ ...card, slot: slots[i].key })), score: [0, 0], shots: [0, 0], stamina: 100, periods: [], opponent_tactic: 'balanced', initial_tactic: 'balanced', athletic_boost_pct: 0, reward: null, energy: 7, energy_max: 10, next_energy_at: null, coins: 2400 };
        return ok(match);
      }
      if (p === '/api/cardgame/matches/fixture/period') {
        const body = req.postDataJSON(); periods++;
        assert.equal(body.period, match.period + 1);
        match.period++; match.score[0]++; match.shots[0] += 7; match.stamina -= 18;
        match.periods.push({ period: match.period, tactic: body.tactic, opponent_tactic: 'balanced', tempo: body.tempo, goals: [1, 0], shots: [7, 4], xg: [1.3, .7], stamina: match.stamina, events: [{ minute: match.period * 20, side: 'home', kind: 'goal', x: 94, y: 50 }] });
        if (match.period === 3) { match.status = 'completed'; match.reward = { result: 'win', reward_coins: 28, coin_capped: false, card_drop: null }; }
        return ok(match);
      }
      if (p === '/api/cardgame/collection') return ok({ coins: 2400, cards });
      if (p === '/api/cardgame/catalog') return ok(cards);
      if (p === '/api/cardgame/squad') return ok({ slots, strength, ready: true, tactic: 'balanced', tactics: [] });
      if (p === '/api/cardgame/packs') return ok([{ key: 'base', name: 'Стартовый пак', price: 250, n: 3, weights: { common: 60, rare: 30, epic: 9, legend: 1 } }]);
      if (p === '/api/cardgame/craft/info') return ok({ cost: 100, recipes: [] });
      if (p === '/api/cardgame/energy') return ok({ energy: 8, energy_max: 10, next_energy_at: null });
      if (p === '/api/cardgame/battle/preview') return ok({ ready: true, mode: 'pvp', opponent_label: 'Атлет ASA', my_ovr: 85, opp_ovr: 82, win_chance: 55, athletic_boost_pct: 0 });
      if (p === '/api/cardgame/cup/status') return ok({ runs_left: 2, daily_limit: 2, titles: 0, ready: true, win_bonus: 100, rounds: [] });
      if (p === '/api/cardgame/career') return ok({ stage: 1, opponent_name: 'Сибирь', opponent_ovr: 80, my_ovr: 85, reward_coins: 25, energy: 8, energy_max: 10, next_energy_at: null, ready: true });
      if (p === '/api/cardgame/league/standings') return ok({ season: '2026-10', days_left: 12, divisions: [], my: { rank: 5, points: 120, division: 'Серебро', emoji: '', next_name: 'Золото', to_next: 80, wins: 4, losses: 2, draws: 1 }, standings: [], prev_champions: [], season_rewards: {} });
      if (['/api/cardgame/achievements', '/api/cardgame/pvp-leaderboard', '/api/cardgame/history', '/api/cardgame/sets'].includes(p)) return ok([]);
      if (p === '/api/cardtrade/list') return ok({ incoming: [], outgoing: [] });
      if (p === '/api/manager' && req.method() === 'GET') return ok({ coins: 2400, assets: [
        { key: 'arena', category: 'arena', name: 'Ледовая арена ASA', description: 'Домашний лёд команды', level: 1, max_level: 5, price: 24000, capacity: 1500 },
      ], clubs: [], history: [] });
      if (p === '/api/wheel/status') return ok({ prizes, free_available: true, next_free_at: null, spin_cost: 150, coins: 2400 });
      if (p === '/api/wheel/spin') { spins++; return ok({ ok: true, prize_index: 2, prize: prizes[2], reward_text: '+75 монет', coins: 2475, free_available: false, next_free_at: null, spin_cost: 150 }); }
      if (p === '/api/cases/status') return ok({ can_open_daily: true, daily_opened: false, gift_case_available: true, bonus_case_opens: 1, pity_counter: 2, routine_pct: 100, routine_unlock_pct: 50 });
      if (p === '/api/cases/shop') return ok({ coins: 2400, products: ['ice', 'power', 'legend'].map((key, i) => ({ key, name: `${key.toUpperCase()} кейс`, description: 'Монеты и предметы коллекции', accent: ['cyan', 'violet', 'gold'][i], price: [250, 600, 1200][i], min_prize: 50, max_prize: 1500, inventory: 1 })) });
      unknown.push(`${req.method()} ${p}`); return route.fulfill({ status: 404, json: { detail: 'Unmocked' } });
    }
    if (url.origin !== new URL(base).origin) return route.fulfill({ body: '', contentType: 'text/plain' });
    return route.continue();
  });
  const go = async (route, selector) => { await page.goto(base + route); await page.locator(selector).first().waitFor(); await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash')); await page.waitForTimeout(180); };
  const clubNavigation = () => page.getByRole('navigation', { name: 'Хоккейный клуб' });
  const clubTab = async (label, key) => {
    await clubNavigation().getByRole('link', { name: label, exact: true }).click();
    await page.waitForURL(url => url.pathname === '/cardgame' && url.searchParams.get('tab') === key);
    assert.equal(await clubNavigation().locator('[aria-current=page]').innerText(), label);
  };
  const check = async name => {
    const sizes = await page.evaluate(() => {
      const root = document.querySelector('.main-content');
      return { scroll: root.scrollWidth, client: root.clientWidth, doc: document.documentElement.scrollWidth, width: innerWidth };
    });
    assert.ok(sizes.scroll <= sizes.client + 1 && sizes.doc <= sizes.width + 1, `${name} horizontal overflow ${JSON.stringify(sizes)}`);
    assert.equal((await page.locator('.bottom-nav [aria-current="page"]').innerText()).toLocaleLowerCase('ru'), 'играть');
    const nav = await page.locator('.bottom-nav').boundingBox();
    assert.ok(Math.abs(nav.y + nav.height - page.viewportSize().height) < 1, 'navigation stays pinned');
    if (await page.locator('.airhockey-rink canvas').count()) {
      const colors = await page.locator('canvas').evaluate(canvas => {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        const values = new Set();
        for (let i = 0; i < data.length; i += 64) values.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
        return values.size;
      });
      assert.ok(colors > 30, 'rink and paddles render at every viewport');
    }
    await page.screenshot({ path: path.join(out, `${name}.png`) });
  };
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 900 });
    for (const [route, selector, name] of [
      ['/play/checkers', '.checkers-token', 'checkers'], ['/play/durak', '.durak-hand .durak-card', 'durak'],
      ['/play/seabattle', '.seabattle-cell', 'seabattle'], ['/play/airhockey', 'canvas', 'airhockey'],
      ['/chess', '.chess-lobby', 'chess-lobby'], ['/cardgame', '.cg-command .cg-next-action:enabled', 'club'],
      ['/cardgame?tab=battle', '.cm-tempos', 'cardgame'], ['/manager', '.manager-embedded .manager-item', 'empire'],
      ['/cases?tab=shop', '.case-product', 'cases'], ['/play/wheel', '.wheel-stage', 'wheel'],
    ]) {
      await go(route, selector);
      if (name === 'club') {
        assert.equal(await clubNavigation().locator('[aria-current=page]').innerText(), 'Клуб');
        assert.equal(await page.locator('.card-match:visible').count(), 0, 'default route opens the club overview');
        assert.equal(await clubNavigation().getByRole('link').count(), 9);
      }
      if (name === 'cardgame') assert.equal(await clubNavigation().locator('[aria-current=page]').innerText(), 'Матч');
      if (name === 'empire') {
        assert.equal(new URL(page.url()).pathname, '/cardgame');
        assert.equal(new URL(page.url()).searchParams.get('tab'), 'empire');
        assert.equal(await page.locator('.manager-header').count(), 0);
        assert.equal(await page.locator('.cg-wallet').count(), 1);
      }
      if (name === 'cases') assert.deepEqual(await page.locator('.case-product-art > svg').evaluateAll(nodes => nodes.map(node => node.dataset.variant)), ['ice', 'power', 'legend']);
      await check(`${name}-${width}`);
    }
    await go('/chess/bot/1', '.chess-color-choice');
    await page.getByRole('button', { name: 'Белые', exact: true }).click();
    await page.locator('.chess-piece-art').first().waitFor();
    assert.equal(await page.locator('.chess-piece-art').count(), 32);
    const board = await page.locator('.chess-board-surface').boundingBox();
    assert.ok(Math.abs(board.width - board.height) < 1, 'square chess board');
    await check(`chess-${width}`);
    await page.locator('[data-square=e2]').click();
    await page.locator('[data-square=e4]').click();
    await page.waitForFunction(() => document.querySelector('[data-square=e2]')?.getAttribute('aria-label')?.includes('пусто'));
    await page.waitForFunction(() => document.querySelector('.chess-board-status')?.textContent === 'Твой ход');
    assert.match(await page.locator('[data-square=e4]').getAttribute('aria-label'), /Пешка, белые/);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await go('/play/durak', '.durak-hand .durak-card');
  for (let turn = 0; turn < 12; turn++) {
    await page.waitForFunction(() => !document.querySelector('.durak-status')?.textContent.includes('Компьютер делает'));
    const moves = page.locator('.durak-hand .durak-card:enabled');
    if (await moves.count()) await moves.first().click(); else await page.locator('.durak-primary:enabled').click();
  }
  await check('durak-in-play');
  await page.getByRole('button', { name: 'Новая партия', exact: true }).click();
  await page.getByRole('button', { name: 'Продолжить текущую', exact: true }).click();
  assert.equal(await page.locator('.durak-reset').count(), 0);
  await go('/play/seabattle', '.seabattle-cell');
  await page.getByRole('button', { name: 'Случайная расстановка', exact: true }).click();
  assert.equal(await page.locator('.seabattle-cell.has-ship').count(), 17);
  await page.getByRole('button', { name: 'В бой', exact: true }).click();
  await page.locator('.seabattle-ocean').first().locator('.seabattle-cell:enabled').first().click();
  await page.waitForTimeout(750);
  assert.ok(await page.locator('.seabattle-ocean').first().locator('.shot-hit, .shot-miss, .is-sunk').count());
  await check('seabattle-in-play');
  await go('/cardgame', '.cg-command');
  await page.locator('.cg-next-action:enabled').waitFor();
  assert.match(await page.locator('.cg-next-action').innerText(), /К матчу/);
  await page.getByRole('button', { name: 'Как играть', exact: true }).click();
  await page.getByRole('dialog', { name: 'Как играть в хоккейный менеджер' }).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.cg-guide-dialog').count(), 0);
  await page.locator('.cg-command-links').getByRole('link', { name: /^Команда/ }).click();
  assert.equal(await clubNavigation().locator('[aria-current=page]').innerText(), 'Состав');
  await clubTab('Клуб', 'club');
  await page.locator('.cg-next-action:enabled').click();
  await page.waitForURL(url => url.searchParams.get('tab') === 'battle');
  await page.locator('.card-match .cm-primary').click();
  await page.locator('.cm-scoreboard').waitFor();
  await check('cardgame-match');
  await clubTab('Клуб', 'club');
  await page.getByRole('button', { name: /Продолжить матч/ }).click();
  await page.locator('.cm-scoreboard').waitFor();
  assert.equal(starts, 1, 'returning from the club resumes the existing match');
  for (let n = 1; n <= 3; n++) {
    await page.getByRole('button', { name: `Сыграть ${n}-й период`, exact: true }).click();
    if (n === 1) {
      await page.getByRole('button', { name: 'Сыграть 2-й период', exact: true }).waitFor();
      await clubTab('Империя', 'empire'); await page.locator('.manager-embedded .manager-item').waitFor();
      assert.equal(await page.locator('.card-match:visible').count(), 0);
      await clubTab('Матч', 'battle');
      await page.getByRole('button', { name: 'Сыграть 2-й период', exact: true }).waitFor();
      assert.equal(starts, 1); assert.equal(periods, 1, 'empire navigation does not replay a period');
    }
  }
  await page.locator('.cm-result').waitFor(); assert.equal(starts, 1); assert.equal(periods, 3);
  await check('cardgame-result');
  for (const [tab, key] of [['Состав', 'squad'], ['Коллекция', 'collection'], ['Магазин', 'shop'], ['Лига', 'league'], ['История', 'history'], ['Карьера', 'career'], ['Империя', 'empire']]) {
    await clubTab(tab, key);
    await page.waitForTimeout(350);
    await check(`cardgame-${key}`);
  }
  await go('/play/wheel', '.wheel-stage');
  await page.getByRole('button', { name: 'Бесплатный прокрут' }).evaluate(button => { button.click(); button.click(); });
  await page.getByRole('button', { name: 'Показать результат' }).click();
  await page.locator('.wheel-result').waitFor(); assert.equal(spins, 1);
  assert.match(await page.locator('.wheel-result').innerText(), /75 монет/);
  assert.equal(await page.locator('.wheel-prizes li[aria-current=true]').count(), 1);
  await check('wheel-result');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('/chess/bot/1', '.chess-color-choice'); await page.getByRole('button', { name: 'Белые', exact: true }).click();
  assert.equal(await page.locator('.chess-piece').first().evaluate(el => getComputedStyle(el).transitionDuration), '0s');

  let starterAvailable = true, starterClaims = 0;
  await page.route('**/api/cardgame/starter', route => route.fulfill({ json: { available: starterAvailable, claimed: !starterAvailable } }));
  await page.route('**/api/cardgame/starter/claim', async route => {
    starterClaims++; starterAvailable = false;
    await new Promise(resolve => setTimeout(resolve, 150));
    await route.fulfill({ json: { ok: true, cards } });
  });
  await go('/cardgame', '.cg-next-action:enabled');
  assert.match(await page.locator('.cg-next-action').innerText(), /Забрать стартовый набор/);
  await page.locator('.cg-next-action').evaluate(button => { button.click(); button.click(); });
  await page.getByRole('button', { name: 'К составу', exact: true }).click();
  assert.equal(starterClaims, 1, 'starter has a double-click guard');
  assert.equal(await clubNavigation().locator('[aria-current=page]').innerText(), 'Состав');
  await clubTab('Клуб', 'club');
  await page.locator('.cg-next-action:enabled').waitFor();
  assert.doesNotMatch(await page.locator('.cg-next-action').innerText(), /Забрать/);
  assert.deepEqual(errors, [], 'browser errors'); assert.deepEqual([...new Set(unknown)], [], 'all API traffic mocked');
  console.log(`PASS: 10 game screens at 320/390/768/1280, chess moves, durak turns, naval shots, 3 hockey periods preserved across club tabs, 9 club routes, legacy empire redirect, starter single claim, wheel single award, reduced motion. Screenshots: ${out}`);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
