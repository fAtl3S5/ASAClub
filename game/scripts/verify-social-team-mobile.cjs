// Local account fixtures only: no requests or messages reach a real bot.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL;
const out = path.join(__dirname, '../.visual-check/social-team'); fs.mkdirSync(out, { recursive: true });

async function setup(browser, width) {
  const s = await openHub(browser, { width, tab: 'play', reduced: true });
  const st = { owner: true, failMine: false, failBattle: false, failBase: false, failBuilders: false, conflict: false, writes: [], reads: [] };
  const baseState = { club_name: 'Северные волки', club_color: '#2f69e5', treasury: 10000, can_upgrade: true, is_head: true, version: 1, poll_seconds: 1.5, battle_boost_pct: 1, battle_boost_max_pct: 40,
    people: [{ tg_id: 1, name: 'Александр', can_build: true, is_head: true, is_me: true }], events: [],
    buildings: ['palace', 'gym', 'pool', 'arena', 'med', 'scout', 'canteen', 'park'].map((key, i) => ({ key, name: ['Ледовый дворец', 'Тренировочный зал', 'Бассейн', 'Трибуны', 'Медцентр', 'Скауты', 'Столовая', 'Парк'][i], emoji: '', desc: 'Здание помогает всей команде.', bonus: '+1% к XP в битве', level: i === 0 ? 1 : 0, max: 5, next_cost: 400 })) };
  const member = { tg_id: 2, profile_name: 'Иван Соколов', role: 'forward', role_label: 'Нападающий', total_xp: 280, ovr: 74, is_owner: false };
  const builders = [{ tg_id: 1, name: 'Александр', is_head: true, is_me: true, can_build: true, role_label: 'Глава' }, { tg_id: 2, name: 'Иван Соколов', is_head: false, is_me: false, can_build: false, role_label: 'Нападающий' }];
  const club = { id: 1, name: 'Северные волки', logo_photo_id: null, treasury: 10000, owner_id: 1, owner_name: 'Александр', created_at: '2026-11-01T10:00:00', team_ovr: 76, description: '', status: 'open', min_xp: 0, color: '#2f69e5', emblem: '🐺', achievements: [], level: { level: 2, avg_xp: 300, npc_count: 0, effective_xp: 600, next_level_xp: 800, slots: 22 } };
  const battle = { teams_count: 2, need_teams: 2, needs_team: false, auto: true, next_battle_at: null,
    battle: { id: 1, title: 'Недельная битва', status: 'active', ends_at: new Date(Date.now() + 86400000).toISOString(), reward_xp: 200, reward_coins: 500, reward_crystals: 1, my_gained: 90,
      factions: [{ key: '1', place: 1, label: club.name, color: club.color, emblem: club.emblem, tag: null, is_mine: true, count: 2, score: 200, xp_score: 200, bonus_points: 0, avg_score: 100, base_boost: 1.01 }, { key: '2', place: 2, label: 'Сибирь', color: '#ff4c6b', emblem: '🦅', tag: null, is_mine: false, count: 2, score: 180, xp_score: 180, bonus_points: 0, avg_score: 90, base_boost: 1 }],
      top_contributors: [{ tg_id: 1, name: 'Александр', is_me: true, gained: 90, team_label: club.name }] } };
  await s.context.route(/\/api\/(team|battles)(\/|$)/, async route => {
    const req = route.request(), p = new URL(req.url()).pathname;
    if (req.method() !== 'GET') {
      const body = req.postData() ? req.postDataJSON() : null; st.writes.push({ path: p, body });
      if (p === '/api/team/base/leave') return route.fulfill({ json: { ok: true } });
      if (p === '/api/team/base/builders/2') { assert(st.owner); builders[1].can_build = body.can_build; return route.fulfill({ json: { ok: true, tg_id: 2, can_build: body.can_build } }); }
      if (p === '/api/team/base/upgrade') {
        assert(st.owner && baseState.can_upgrade); const b = baseState.buildings.find(x => x.key === body.building); assert.equal(body.expect_level, b.level);
        b.level++; baseState.version++; baseState.battle_boost_pct++;
        if (st.conflict) { st.conflict = false; return route.fulfill({ status: 409, json: { detail: 'Это здание уже улучшил другой участник. Казна не списана.', state: baseState } }); }
        baseState.treasury -= b.next_cost;
        return route.fulfill({ json: { ok: true, level: b.level, treasury: baseState.treasury, version: baseState.version } });
      }
      return route.fulfill({ status: 409, json: { detail: `Unexpected QA mutation ${p}` } });
    }
    st.reads.push(p);
    const fail = p === '/api/team/mine' && st.failMine || p === '/api/battles/current' && st.failBattle || p === '/api/team/base' && st.failBase || p === '/api/team/base/builders' && st.failBuilders;
    if (fail) return route.fulfill({ status: 503, json: { detail: 'Временная ошибка соединения' } });
    let json;
    if (p === '/api/team/mine') json = { club, member: { role: st.owner ? 'owner' : 'forward', role_label: st.owner ? 'Глава' : 'Нападающий' }, members: [{ ...member, tg_id: 1, profile_name: 'Александр', is_owner: true }, member], is_owner: st.owner, is_captain_or_above: st.owner, roles: [] };
    else if (p === '/api/team/clubs') json = [{ ...club, level: 2, rank: 1, member_count: 2, total_xp: 600 }];
    else if (p === '/api/team/logs') json = [];
    else if (p === '/api/team/base') json = { ...baseState, is_head: st.owner };
    else if (p === '/api/team/base/live') json = Number(new URL(req.url()).searchParams.get('since')) < baseState.version ? { changed: true, ...baseState, is_head: st.owner } : { changed: false, version: baseState.version, can_upgrade: baseState.can_upgrade, people: baseState.people };
    else if (p === '/api/team/base/builders') json = { is_head: st.owner, members: builders };
    else if (p === '/api/battles/current') json = battle;
    else if (p === '/api/battles/tasks') json = { tasks: [], missions: [], is_member: true };
    else if (p === '/api/team/battle-stake') json = { battle: null, last_result: null };
    else if (p === '/api/team/club-tasks') json = { tasks: [{ key: 'matches', name: 'Клубные матчи', target: 3, progress: 1, complete: false, claimed: false, reward_coins: 100 }] };
    else if (p === '/api/team/announcements') json = { can_post: st.owner, announcements: [{ id: 1, text: 'Тренировка команды в субботу', author: 'Александр', created_at: null, reactions: [] }] };
    else if (p === '/api/team/board') json = { open_clubs: [], recent_transfers: [] };
    else if (p === '/api/team/specialists') json = { catalog: [], hired_count: 0, slots: 2, total_boost_pct: 0, max_boost_pct: 20, treasury: 10000, level: 2 };
    else if (p === '/api/team/diplomacy') json = { club_id: 1, is_owner: st.owner, teams: [{ id: 2, name: 'Сибирь' }], relations: [] };
    else throw new Error(`Missing QA fixture: ${p}`);
    return route.fulfill({ json });
  });
  return { ...s, st, baseState };
}

async function testTeam(s, width) {
  const { page, st } = s;
  st.failMine = true; await page.goto(`${base}/team`);
  await page.getByRole('alert').waitFor(); st.failMine = false;
  await page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
  const tabs = page.getByRole('tablist', { name: 'Разделы команды' }); await tabs.waitFor();
  assert.equal(await tabs.getByRole('tab').count(), 7);
  const baseline = await tabs.evaluate(el => [...el.children].map(b => { const r = b.getBoundingClientRect(), p = el.getBoundingClientRect(); return { x: r.x - p.x, y: r.y - p.y, w: r.width, h: r.height, name: b.textContent }; }));
  assert(baseline.every(b => b.w >= 55 && b.h >= 44), JSON.stringify(baseline));
  for (const label of ['Состав', 'Битва', 'База', 'Цели', 'Чат', 'Управление', 'Союзы']) {
    await tabs.getByRole('tab', { name: label, exact: true }).click();
    assert.equal(await tabs.getByRole('tab', { name: label, exact: true }).getAttribute('aria-selected'), 'true');
    const after = await tabs.evaluate(el => [...el.children].map(b => { const r = b.getBoundingClientRect(), p = el.getBoundingClientRect(); return { x: r.x - p.x, y: r.y - p.y, w: r.width, h: r.height, name: b.textContent }; }));
    assert.deepEqual(after, baseline, `${label}: tabs never shift`); assert.equal(await hOverflow(page), 0);
    if (label === 'База') {
      await page.getByRole('button', { name: 'Кто может строить', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Кто может строить', exact: true });
      const toggle = dialog.getByRole('switch', { name: 'Может строить: Иван Соколов', exact: true });
      await toggle.click(); await page.waitForFunction(() => document.querySelector('[role="switch"]')?.getAttribute('aria-checked') === 'true');
      await page.keyboard.press('Escape');
    }
    if (label === 'Чат') {
      await page.getByText('Тренировка команды в субботу', { exact: true }).waitFor();
      await page.getByRole('button', { name: '+ Новое', exact: true }).click();
      assert.equal(await page.locator('textarea').count(), 1, 'Head can write an announcement');
      assert(await page.getByRole('button', { name: 'Опубликовать', exact: true }).isDisabled());
      await page.getByRole('button', { name: 'Отмена', exact: true }).click();
    }
    if (label === 'Управление') assert.equal(await page.getByRole('button', { name: 'Зарплаты игроков', exact: true }).count(), 1);
  }
  await tabs.getByRole('tab', { name: 'Состав', exact: true }).click(); await tabs.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(out, `team-owner-${width}.png`) });
  await tabs.getByRole('tab', { name: 'Состав', exact: true }).focus(); await page.keyboard.press('End');
  assert.equal(await tabs.getByRole('tab', { name: 'Союзы', exact: true }).getAttribute('aria-selected'), 'true');
  st.owner = false; await page.goto(`${base}/team`); await tabs.waitFor();
  await tabs.getByRole('tab', { name: 'Управление', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Зарплаты игроков', exact: true }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Удалить команду', exact: true }).count(), 0);
  await tabs.getByRole('tab', { name: 'База', exact: true }).click();
  st.failBuilders = true; await page.getByRole('button', { name: 'Посмотреть, кто может строить', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Кто может строить', exact: true }); await dialog.getByRole('alert').waitFor();
  st.failBuilders = false; await dialog.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
  await dialog.getByRole('switch').waitFor(); assert(await dialog.getByRole('switch').isDisabled());
  await page.keyboard.press('Escape');
  await tabs.getByRole('tab', { name: 'Чат', exact: true }).click();
  await page.getByText('Тренировка команды в субботу', { exact: true }).waitFor();
  assert.equal(await page.locator('textarea').count(), 0, 'Members read announcements and react; they cannot post as head');
  assert.equal(st.writes.filter(w => !w.path.endsWith('/leave') && !w.path.includes('/builders/')).length, 0, 'Navigation cannot send public chat messages or spend treasury');
}

async function testBattle(s, width) {
  const { page, st } = s; st.failBattle = true; await page.goto(`${base}/battles`);
  await page.getByRole('alert').waitFor(); st.failBattle = false;
  await page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
  const tabs = page.getByRole('tablist', { name: 'Разделы битвы' }); await tabs.waitFor();
  assert.equal(await tabs.getByRole('tab').count(), 3);
  for (const label of ['Таблица', 'Игроки', 'Правила']) { await tabs.getByRole('tab', { name: label, exact: true }).click(); assert.equal(await hOverflow(page), 0); }
  const columns = await page.locator('.tm7-steps').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(columns, 1, 'Battle rules have room for complete headings on phones');
  await page.getByText('+1 кристалл', { exact: true }).waitFor();
  assert.equal(st.reads.filter(p => p.includes('daily')).length, 0, 'No obsolete daily requests');
  await page.screenshot({ path: path.join(out, `battle-rules-${width}.png`) });
}

async function testBase(s, width) {
  const { page, st, baseState } = s; st.owner = true; baseState.can_upgrade = true; st.failBase = true;
  await page.goto(`${base}/club-base?tier=0`); await page.getByRole('alert').waitFor(); st.failBase = false;
  await page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
  const tile = page.locator('.hcb-tile').filter({ hasText: 'Тренировочный зал' }); await tile.click();
  const upgrade = page.getByRole('button', { name: 'Построить за 400 ₳ из казны', exact: true });
  await upgrade.click(); await page.getByRole('button', { name: 'Улучшить за 400 ₳ из казны', exact: true }).waitFor();
  assert.equal(baseState.buildings[1].level, 1); assert.equal(baseState.treasury, 9600);
  st.conflict = true; await page.getByRole('button', { name: 'Улучшить за 400 ₳ из казны', exact: true }).click();
  await page.getByText('Это здание уже улучшил другой участник. Казна не списана.', { exact: true }).waitFor();
  assert.equal(baseState.treasury, 9600); assert.equal(baseState.buildings[1].level, 2);
  baseState.can_upgrade = false;
  await page.getByRole('button', { name: 'Улучшить за 400 ₳ из казны', exact: true }).waitFor({ state: 'detached', timeout: 10000 });
  await tile.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(out, `base-live-permission-${width}.png`) });
  assert.equal(st.writes.filter(w => w.path === '/api/team/base/upgrade').length, 2, 'Only two deliberate builds');
}

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const width of [320, 390]) {
      const s = await setup(browser, width);
      try {
        if (!process.env.ONLY_BATTLE) await testTeam(s, width);
        await testBattle(s, width);
        if (!process.env.ONLY_BATTLE) await testBase(s, width);
        assert.deepEqual(s.errors, []);
        console.log(process.env.ONLY_BATTLE ? `PASS battle mobile ${width}px: retries, tabs, rule layout, reward text` : `PASS social team ${width}px: stable seven tabs, owner/member rights, retries, battle tabs, base upgrade/conflict/live permission`);
      }
      catch(error) { await s.page.screenshot({ path: path.join(out, `failure-${width}.png`) }); throw error; }
      finally { await s.context.close(); }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
