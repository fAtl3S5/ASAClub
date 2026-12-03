// Full App verification. Every API request is intercepted; mutations exist only in memory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = (process.env.BASE_URL || 'http://127.0.0.1:5176').replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), 'Use a local Vite server');
const output = process.env.SHOT_DIR || path.join(__dirname, '../.visual-check/unified-manager');
const clone = value => JSON.parse(JSON.stringify(value));
const cards = ['Иван Соколов', 'Александр Морозов', 'Никита Волков', 'Михаил Орлов', 'Артём Лавров', 'Максим Белов'].map((name, index) => ({
  id: index + 1, name, position: index === 5 ? 'GK' : index > 2 ? 'DEF' : 'FW', rarity: 'rare', rarity_label: 'Редкая',
  rating: 82 + index, eff_rating: 82 + index, level: 1, max_level: 10, count: 1, nationality: 'RU', photo_url: null, price_coins: 250, in_pack: true,
}));
const strength = { attack: 84, defense: 86, goalie: 87, ovr: 85, filled: 6, skaters: 5, has_gk: true };
const slots = ['l1lw', 'l1c', 'l1rw', 'l1ld', 'l1rd', 'g1'].map((key, i) => ({ key, label: key.toUpperCase(), pos: cards[i].position, dpos: ['LW', 'C', 'RW', 'D', 'D', 'G'][i], card: cards[i] }));
const tabs = { club: 'Клуб', battle: 'Матч', squad: 'Состав', collection: 'Коллекция', shop: 'Магазин', league: 'Лига', history: 'История', career: 'Карьера', empire: 'Империя' };
let browser;
const errors = [], unknown = [], results = [];

(async () => {
  fs.mkdirSync(output, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  for (const width of [320, 390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: width === 320 ? 740 : 900 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    const state = { coins: 50000, starter: true, ready: false, stage: 2, energy: 8, match: null, arena: 0, history: [] };
    const writes = { claims: 0, squads: 0, starts: 0, periods: 0, careers: 0, estates: 0 };
    let heldStart = null, heldPeriod = null, holdStart = true, holdPeriod = false, failCatalog = false, loseCareerResponse = false, failCareer = false;
    const squad = () => ({ slots: slots.map(slot => ({ ...slot, card: state.ready ? slot.card : null })), strength: state.ready ? strength : { ...strength, filled: 0, ovr: 0 }, ready: state.ready, tactic: 'balanced', tactics: [] });
    const energy = () => ({ energy: state.energy, energy_max: 10, next_energy_at: null });
    const currentMatch = () => state.match ? { ...clone(state.match), coins: state.coins, ...energy() } : null;
    const career = () => ({ stage: state.stage, opponent_name: 'Сибирь', opponent_ovr: 80, my_ovr: 85, reward_coins: 25, ready: state.ready, ...energy() });
    const catalog = () => ({ coins: state.coins,
      assets: [{ key: 'arena', category: 'arena', name: 'Ледовая арена ASA', description: 'Домашний лёд твоей команды', level: state.arena, max_level: 5, price: state.arena ? 24000 : 12000, capacity: state.arena ? 1500 : 0 }],
      clubs: [{ code: 'SIB', name: 'Сибирь', league: 'КХЛ', mine: true, owned: true, listed: false, version: 1, price: null }, { code: 'TOR', name: 'Торонто Мейпл Лифс', league: 'НХЛ', mine: false, owned: false, listed: false, version: 0, price: 15000 }], history: state.history,
    });
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url()), p = url.pathname, method = req.method();
      const ok = json => route.fulfill({ json });
      if (p.startsWith('/api/') || ['fetch', 'xhr'].includes(req.resourceType()) || !['GET', 'HEAD'].includes(method)) {
        if (p === '/api/me') return ok({ tg_id: 1, profile_name: 'Атлет ASA', coins: state.coins, total_xp: 0, current_rank: 'Новичок', achievements: [] });
        if (p === '/api/ranks') return ok([{ name: 'Новичок', xp_required: 0 }]);
        if (p === '/api/economy') return ok({ crystals: { available: false, balance: null } });
        if (p === '/api/cardgame/starter') return ok({ available: state.starter, claimed: !state.starter });
        if (p === '/api/cardgame/starter/claim' && method === 'POST') { writes.claims++; assert.equal(state.starter, true); state.starter = false; return ok({ ok: true, cards }); }
        if (p === '/api/cardgame/collection') return ok({ coins: state.coins, cards: state.starter ? [] : cards });
        if (p === '/api/cardgame/squad' && method === 'GET') return ok(squad());
        if (p === '/api/cardgame/squad/auto' && method === 'POST') { writes.squads++; state.ready = true; return ok(squad()); }
        if (p === '/api/cardgame/matches/current') return ok({ match: currentMatch(), ready: state.ready, coins: state.coins, ...energy() });
        if (p === '/api/cardgame/matches' && method === 'POST') {
          writes.starts++; assert.equal(state.match, null); assert.equal(state.ready, true);
          assert.match(req.postDataJSON().request_id, /^[a-f0-9-]{36}$/i);
          state.energy--;
          state.match = { id: 'fixture', difficulty: 'medium', period: 0, status: 'active', my: strength, opp: { name: 'Северные звёзды', ovr: 84 }, roster: cards.map((card, i) => ({ ...card, slot: slots[i].key })), score: [0, 0], shots: [0, 0], stamina: 100, periods: [], opponent_tactic: 'balanced', initial_tactic: 'balanced', athletic_boost_pct: 0, reward: null };
          if (holdStart) { holdStart = false; heldStart = route; return; }
          return ok(currentMatch());
        }
        if (p === '/api/cardgame/matches/fixture/period' && method === 'POST') {
          const body = req.postDataJSON(); writes.periods++;
          assert.equal(body.period, state.match.period + 1);
          assert.match(body.request_id, /^[a-f0-9-]{36}$/i);
          state.match.period++; state.match.score[0]++; state.match.shots[0] += 7; state.match.stamina -= 18;
          state.match.periods.push({ period: state.match.period, tactic: body.tactic, opponent_tactic: 'balanced', tempo: body.tempo, goals: [1, 0], shots: [7, 4], xg: [1.3, .7], stamina: state.match.stamina, events: [{ minute: state.match.period * 20, side: 'home', kind: 'goal', x: 94, y: 50 }] });
          if (state.match.period === 3) { state.match.status = 'completed'; state.coins += 28; state.match.reward = { result: 'win', reward_coins: 28, coin_capped: false, card_drop: null }; }
          if (holdPeriod) { holdPeriod = false; heldPeriod = route; return; }
          return ok(currentMatch());
        }
        if (p === '/api/cardgame/career') return failCareer ? route.fulfill({ status: 503, json: { detail: 'Карьера временно недоступна' } }) : ok(career());
        if (p === '/api/cardgame/career/play' && method === 'POST') {
          writes.careers++; state.stage++; state.energy--; state.coins += 25;
          if (loseCareerResponse) { loseCareerResponse = false; return route.abort('failed'); }
          return ok({ ok: true, result: 'win', my_score: 3, opp_score: 1, my_ovr: 85, opp_ovr: 80, opponent_name: 'Сибирь', advanced: true, stage: state.stage, reward_coins: 25, coins: state.coins, card_drop: null, ...energy() });
        }
        if (p === '/api/manager' && method === 'GET') return failCatalog ? route.fulfill({ status: 503, json: { detail: 'Каталог временно недоступен' } }) : ok(catalog());
        if (p === '/api/manager/operation' && method === 'POST') {
          const body = req.postDataJSON(); writes.estates++;
          assert.deepEqual(Object.keys(body).sort(), ['action', 'key', 'price', 'request_id', 'version']);
          assert.equal(body.action, 'asset'); assert.equal(body.key, 'arena'); assert.equal(body.version, state.arena); assert.equal(body.price, 12000);
          assert.match(body.request_id, /^[a-f0-9-]{36}$/i);
          state.arena++; state.coins -= body.price; failCatalog = true;
          const receipt = { request_id: body.request_id, label: 'Ледовая арена ASA', action: 'asset', spent: body.price, coins: state.coins, level: state.arena, listing_price: null, at: '2026-10-18T12:00:00Z' };
          state.history.push(receipt); return ok(receipt);
        }
        if (p === '/api/cardgame/energy') return ok(energy());
        if (p === '/api/cardgame/battle/preview') return ok({ ready: state.ready, mode: 'pvp', opponent_label: 'Атлет ASA', my_ovr: 85, opp_ovr: 82, win_chance: 55, athletic_boost_pct: 0 });
        if (p === '/api/cardgame/cup/status') return ok({ runs_left: 2, daily_limit: 2, titles: 0, ready: state.ready, win_bonus: 100, rounds: [] });
        if (p === '/api/cardgame/catalog') return ok(cards);
        if (p === '/api/cardgame/packs') return ok([{ key: 'base', name: 'Стартовый пак', price: 250, n: 3, weights: {} }]);
        if (p === '/api/cardgame/craft/info') return ok({ cost: 100, recipes: [] });
        if (p === '/api/cardgame/league/standings') return ok({ season: '2026-10', days_left: 12, divisions: [], my: { rank: 5, points: 120, division: 'Серебро', emoji: '', next_name: 'Золото', to_next: 80, wins: 4, losses: 2, draws: 1 }, standings: [], prev_champions: [], season_rewards: {} });
        if (['/api/cardgame/achievements', '/api/cardgame/pvp-leaderboard', '/api/cardgame/history', '/api/cardgame/sets'].includes(p)) return ok([]);
        if (p === '/api/cardtrade/list') return ok({ incoming: [], outgoing: [] });
        unknown.push(`${method} ${p}`); return route.fulfill({ status: 501, json: { detail: 'Unmocked request blocked' } });
      }
      if (url.origin !== new URL(base).origin) return route.fulfill({ body: '', contentType: 'text/plain' });
      return route.continue();
    });
    const settle = async () => { await page.waitForFunction(() => !document.querySelector('#asa-startup, .asa-session-splash')); };
    const selected = async key => { await page.locator(`.cg-tabs a[aria-current="page"][href*="tab=${key}"]`).waitFor(); };
    const go = async route => { await page.goto(base + route); await page.locator('.cg-page').waitFor(); await settle(); };
    const nav = async key => { await page.locator('.cg-tabs').getByRole('link', { name: tabs[key], exact: true }).click(); await selected(key); };
    const balance = async expected => page.waitForFunction(value => Number(document.querySelector('.cg-wallet')?.textContent.replace(/\D/g, '')) === value, expected);
    const screenshot = async name => {
      await page.evaluate(() => { document.querySelector('.main-content')?.scrollTo(0, 0); window.scrollTo(0, 0); });
      const layout = await page.evaluate(() => {
        const root = document.querySelector('.main-content');
        const links = [...document.querySelectorAll('.cg-tabs a')].map(el => ({ text: el.textContent, ...(() => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; })() }));
        return { width: innerWidth, doc: document.documentElement.scrollWidth, client: root.clientWidth, scroll: root.scrollWidth, links };
      });
      assert.ok(layout.doc <= layout.width + 1 && layout.scroll <= layout.client + 1, `${name}: horizontal overflow ${JSON.stringify(layout)}`);
      assert.equal(layout.links.length, 9);
      for (const link of layout.links) assert.ok(link.x >= 0 && link.right <= width + 1 && link.height >= 40, `${name}: clipped navigation ${JSON.stringify(link)}`);
      assert.equal(await page.locator('.cg-page h1').count(), 1, 'One game header');
      assert.equal(await page.locator('.manager-header').count(), 0, 'No nested page header');
      await page.screenshot({ path: path.join(output, `${width}-${name}.png`), fullPage: true });
    };

    await go('/cardgame'); await selected('club'); await page.locator('.cg-next-action:enabled').waitFor(); await balance(50000);
    assert.match(await page.locator('.cg-next-action').innerText(), /Забрать стартовый набор/);
    await screenshot('club-starter');
    await page.locator('.cg-next-action').evaluate(el => { el.click(); el.click(); });
    await page.getByRole('button', { name: 'К составу', exact: true }).click(); await selected('squad');
    await nav('club'); await page.locator('.cg-next-action:enabled').waitFor();
    assert.match(await page.locator('.cg-next-action').innerText(), /Собрать команду/);
    await nav('squad');
    await page.getByRole('button', { name: 'Авто-состав', exact: true }).click();
    await page.getByRole('button', { name: 'Перейти к матчу', exact: true }).waitFor();
    await nav('club'); await page.locator('.cg-next-action:enabled').waitFor();
    assert.match(await page.locator('.cg-next-action').innerText(), /К матчу/);
    await screenshot('club-ready');
    await nav('battle');
    await page.getByRole('button', { name: 'Начать матч · 1 энергия', exact: true }).click();
    await nav('club');
    assert.ok(heldStart, 'Start request captured');
    await heldStart.fulfill({ json: currentMatch() }); heldStart = null;
    await page.getByRole('button', { name: /Продолжить матч/ }).waitFor();
    await nav('battle');
    await page.getByRole('group', { name: 'Тактика', exact: true }).getByRole('button', { name: 'Атака', exact: true }).click();
    await page.getByRole('group', { name: 'Темп', exact: true }).getByRole('button', { name: /Рывок/ }).click();
    await page.locator('.card-match').evaluate(el => { el.dataset.preserved = 'yes'; });
    await nav('squad'); await nav('collection'); await nav('battle');
    assert.equal(await page.locator('.card-match').getAttribute('data-preserved'), 'yes', 'Match DOM survives tabs');
    assert.equal(await page.getByRole('button', { name: 'Атака', exact: true }).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByRole('button', { name: /Рывок/ }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Сыграть 1-й период', exact: true }).click();
    await page.getByRole('button', { name: 'Сыграть 2-й период', exact: true }).waitFor();
    assert.equal(state.match.periods[0].tactic, 'attack'); assert.equal(state.match.periods[0].tempo, 'push');
    await page.reload(); await settle(); await page.getByRole('button', { name: 'Сыграть 2-й период', exact: true }).waitFor();
    await go('/cardgame'); await page.getByRole('button', { name: /Продолжить матч/ }).waitFor();
    await nav('battle'); await page.getByRole('button', { name: 'Сыграть 2-й период', exact: true }).waitFor();
    holdPeriod = true;
    await page.getByRole('button', { name: 'Сыграть 2-й период', exact: true }).click();
    await nav('empire'); assert.ok(heldPeriod, 'Period request captured');
    const stalePeriodReceipt = clone(currentMatch());
    await page.getByRole('tab', { name: 'Арена', exact: true }).click();
    await page.locator('.manager-buy').click();
    await page.getByRole('dialog').getByRole('button', { name: /Подтвердить покупку/ }).evaluate(el => { el.click(); el.click(); });
    await page.locator('.manager-error').waitFor(); await balance(38000);
    assert.equal(state.arena, 1); assert.equal(writes.estates, 1);
    assert.match(await page.locator('.manager-arena-level').innerText(), /Уровень 1/);
    failCatalog = false; await page.locator('.manager-error').getByRole('button', { name: /Повторить/ }).click();
    await page.locator('.manager-error').waitFor({ state: 'detached' });
    await screenshot('empire');
    await page.evaluate(() => {
      window.walletValues = [];
      new MutationObserver(() => window.walletValues.push(Number(document.querySelector('.cg-wallet')?.textContent.replace(/\D/g, '')))).observe(document.querySelector('.cg-wallet'), { subtree: true, childList: true, characterData: true });
    });
    await heldPeriod.fulfill({ json: stalePeriodReceipt }); heldPeriod = null;
    await nav('battle'); await page.getByRole('button', { name: 'Сыграть 3-й период', exact: true }).waitFor();
    await balance(38000); await screenshot('match');
    assert.ok(!(await page.evaluate(() => window.walletValues)).includes(50000), 'Late match receipt must never restore pre-purchase balance');
    await page.getByRole('button', { name: 'Сыграть 3-й период', exact: true }).click();
    await page.locator('.cm-result').waitFor(); await balance(38028);
    await nav('career'); await page.getByRole('button', { name: /Играть этап/ }).evaluate(el => { el.click(); el.click(); });
    await page.locator('.cg-career-result').waitFor(); await balance(38053);
    assert.match(await page.locator('.cg-view-heading').innerText(), /Этап 4/);
    await screenshot('career');
    await nav('club'); await page.goBack(); await selected('career');
    await page.reload(); await settle(); await selected('career');
    await page.waitForFunction(() => document.querySelector('.cg-view-heading')?.textContent.includes('Этап 4'));
    await balance(38053);
    loseCareerResponse = true;
    await page.getByRole('button', { name: /Играть этап/ }).evaluate(el => { el.click(); el.click(); });
    await page.getByRole('alert').filter({ hasText: 'Результат матча не подтверждён' }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Играть этап/ }).count(), 0, 'No retry of a non-idempotent play');
    assert.equal(await page.locator('.cg-career-result').count(), 0, 'Discard stale career result');
    await nav('club'); await nav('career');
    assert.equal(await page.getByRole('button', { name: /Играть этап/ }).count(), 0, 'Navigation cannot unlock an uncertain play');
    failCareer = true;
    await page.locator('.cg-career').getByRole('button', { name: 'Обновить', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Карьера временно недоступна' }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Играть этап/ }).count(), 0, 'Failed refresh keeps play locked');
    failCareer = false;
    await page.locator('.cg-career').getByRole('button', { name: 'Обновить', exact: true }).click();
    await page.getByRole('button', { name: /Играть этап/ }).waitFor();
    assert.match(await page.locator('.cg-career .cg-view-heading').innerText(), /Этап 5/);
    await balance(38078);
    assert.equal(writes.careers, 2, 'Refresh does not replay career mutation');
    for (const key of Object.keys(tabs)) {
      await go(`/cardgame?tab=${key}`); await selected(key);
      await balance(38078);
      if (key === 'squad') await page.locator('.cg-squad-slot').first().waitFor();
      if (key === 'empire') await page.locator('.manager-item').first().waitFor();
      if (key === 'battle') await page.locator('.cm-result').waitFor();
      if (key === 'career') await page.getByRole('button', { name: /Играть этап/ }).waitFor();
      await screenshot(`direct-${key}`);
    }
    await go('/manager?tab=arena'); await selected('empire');
    assert.equal(new URL(page.url()).pathname, '/cardgame'); assert.equal(new URL(page.url()).searchParams.get('estate'), 'arena');
    await page.locator('.manager-arena-level').waitFor(); assert.match(await page.locator('.manager-arena-level').innerText(), /Уровень 1/);
    await page.getByRole('tab', { name: 'Клубы', exact: true }).click();
    await page.reload(); await settle(); assert.equal(await page.getByRole('tab', { name: 'Клубы', exact: true }).getAttribute('aria-selected'), 'true');
    await page.goBack(); assert.equal(await page.getByRole('tab', { name: 'Арена', exact: true }).getAttribute('aria-selected'), 'true');
    await go('/cardgame?tab=unknown'); await selected('club');
    assert.deepEqual(writes, { claims: 1, squads: 1, starts: 1, periods: 3, careers: 2, estates: 1 });
    assert.equal(state.ready, true); assert.equal(state.starter, false); assert.equal(state.match.status, 'completed');
    results.push({ width, writes, coins: state.coins, stage: state.stage, arena: state.arena });
    await context.close();
  }
  assert.deepEqual(errors, [], 'No browser errors'); assert.deepEqual(unknown, [], 'All API requests mocked');
  console.log(JSON.stringify({ passed: true, results, screenshots: output }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
