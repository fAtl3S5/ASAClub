// Local-only regression: club creation gates every manager route; identity changes persist.
// The complete backend comes from verify-hockey; this script overrides only club data in memory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL.replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Local mock QA only');
const out = path.resolve(process.env.SHOT_DIR || '.visual-check/club-onboarding');
fs.mkdirSync(out, { recursive: true });
const colours = { red: '#e53935', blue: '#1e88e5', green: '#43a047', gold: '#fdd835', purple: '#8e24aa', orange: '#ff7043',
  cyan: '#26c6da', white: '#eceff1', black: '#263238', navy: '#1a2a6c', teal: '#00897b', maroon: '#8e1b2b', silver: '#9eaab8' };
const clubOf = (created = false) => ({ created, name: created ? 'Северная Звезда' : '', city: created ? 'Новосибирск' : '',
  emblem: 'bear', crest: 'shield', color1: 'blue', color2: 'white', color1_hex: colours.blue, color2_hex: colours.white,
  emblems: ['shield', 'bolt', 'star', 'flame', 'crown', 'target', 'swords', 'trophy', 'bear', 'wolf', 'eagle', 'fox', 'bison', 'shark',
    'lynx', 'snowflake', 'mountain', 'anchor', 'rocket', 'gem', 'axe', 'sun', 'moon', 'pine', 'castle'],
  crests: ['shield', 'round', 'hex', 'diamond'], colors: colours });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function sandbox(browser, width) {
  // Bootstrap only installs the existing complete API mocks. Each tested entry reloads a clean document below.
  const hub = await openHub(browser, { width, tab: 'play', created: true, reduced: true });
  const { context, page, st } = hub;
  await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
  const state = { club: clubOf(), requests: [], puts: [], premature: [], confirmed: false, failGet: false, failPut: false,
    getDelay: 0, putDelay: 650, generation: 0 };
  await page.route('**/api/**', async route => {
    const req = route.request(), pathname = new URL(req.url()).pathname, method = req.method();
    state.requests.push({ pathname, method });
    // ShellPlayer reads the shared ASA wallet on every app route, including /play.
    const shellWallet = pathname === '/api/hockey/crystals' && method === 'GET';
    if (pathname.startsWith('/api/hockey/') && pathname !== '/api/hockey/club' && !shellWallet && !state.confirmed) {
      state.premature.push({ pathname, method });
    }
    if (pathname === '/api/hockey/club') {
      if (method === 'GET') {
        const generation = state.generation;
        if (state.getDelay) await wait(state.getDelay);
        if (state.failGet) return route.fulfill({ status: 503, json: { detail: 'Проверка: команда временно недоступна' } });
        if (generation === state.generation && state.club.created) state.confirmed = true;
        return route.fulfill({ json: state.club });
      }
      assert.equal(method, 'PUT');
      const body = req.postDataJSON(); state.puts.push(body);
      await wait(state.putDelay);
      if (state.failPut) return route.fulfill({ status: 409, json: { detail: 'Проверка: не удалось сохранить команду' } });
      state.club = { ...state.club, ...body, created: true, color1_hex: colours[body.color1], color2_hex: colours[body.color2] };
      st.created = true; st.clubName = body.name; state.confirmed = true;
      // Production PUT returns ClubInfo, not the catalogs; the editor must keep its catalogs.
      const { created, emblems, crests, colors, ...saved } = state.club;
      return route.fulfill({ json: saved });
    }
    if (pathname === '/api/hockey/club/looks') return route.fulfill({ json: { balance: 0, kinds: [], worn: {}, items: [] } });
    return route.fallback();
  });
  async function entry(url, { created = false, stale = false, failGet = false, getDelay = 0 } = {}) {
    state.generation += 1; state.club = clubOf(created); state.confirmed = false; state.failGet = failGet; state.failPut = false;
    state.getDelay = getDelay; state.puts = []; state.requests = []; state.premature = []; st.created = created;
    await page.evaluate(({ cached, stale }) => {
      localStorage.clear(); sessionStorage.clear();
      const init = new URLSearchParams({ user: JSON.stringify({ id: 1, first_name: 'Mock' }) }).toString();
      sessionStorage.setItem('tg_init_data', init); localStorage.setItem('tg_init_data', init);
      sessionStorage.setItem('asa.hm6.tutorial.intro', '1');
      if (stale) { localStorage.setItem('asa.hm.club:1', JSON.stringify(cached)); localStorage.setItem('asa.hm.club', JSON.stringify(cached)); }
    }, { cached: clubOf(true), stale });
    await page.goto(`${base}${url}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.querySelector('.asa-session-splash'), null, { timeout: 90000 });
  }
  return { ...hub, state, entry };
}

async function locked(page, state, label) {
  await page.getByRole('region', { name: 'Создание команды', exact: true }).waitFor();
  await page.waitForTimeout(120);
  assert.equal(await page.locator('.hk-club,.hut-modes,.hm-team-actions,.lkb-scene,.lk-kit-preview').count(), 0, `${label}: no manager content`);
  assert.deepEqual(state.premature, [], `${label}: no gameplay request before club confirmation`);
  assert.equal(await hOverflow(page), 0, `${label}: no horizontal overflow`);
}

async function choose(page, opener, dialogTitle, choice) {
  await page.getByRole('button', { name: opener }).click();
  const dialog = page.getByRole('dialog', { name: dialogTitle, exact: true });
  await dialog.waitFor();
  const rect = await dialog.evaluate(el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: innerWidth, height: visualViewport.height }; });
  assert.ok(rect.left >= 0 && rect.right <= rect.width + 1 && rect.top >= 0 && rect.bottom <= rect.height + 1, `Picker fits mobile viewport ${JSON.stringify(rect)}`);
  await dialog.getByRole('button', { name: choice, exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
}

async function fillCreation(page, state, width) {
  const editor = page.getByRole('region', { name: 'Создание команды', exact: true });
  await editor.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await editor.getByRole('alert').waitFor();
  assert.equal(state.puts.length, 0, 'Invalid name never saves');
  assert.equal(await page.locator('#hk-club-name').evaluate(el => el === document.activeElement), true);
  await page.locator('#hk-club-name').fill(`  Ледяные волки ${width}  `);
  await page.locator('#hk-club-city').fill('  Новосибирск  ');
  await page.screenshot({ path: path.join(out, `create-name-${width}.png`), fullPage: true });
  await editor.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await choose(page, /^Эмблема:.*Изменить$/, 'Эмблема', 'Волк');
  await choose(page, /^Форма герба:.*Изменить$/, 'Форма герба', 'Круг');
  await page.screenshot({ path: path.join(out, `create-emblem-${width}.png`), fullPage: true });
  await editor.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await choose(page, /^Основной цвет:.*Изменить$/, 'Основной цвет', 'Зелёный');
  await choose(page, /^Дополнительный цвет:.*Изменить$/, 'Дополнительный цвет', 'Зелёный');
  assert.equal(await editor.getByRole('button', { name: 'Создать команду', exact: true }).isDisabled(), true, 'Same colours cannot be submitted');
  await choose(page, /^Дополнительный цвет:.*Изменить$/, 'Дополнительный цвет', 'Золотой');
  assert.equal(await hOverflow(page), 0);
  assert.equal(state.puts.length, 0, 'Identity changes remain local until Create');
  assert.deepEqual(state.premature, []);
  await page.screenshot({ path: path.join(out, `create-colours-${width}.png`), fullPage: true });
}

async function createAndEdit(browser, width) {
  const qa = await sandbox(browser, width), { context, page, errors, state, entry } = qa;
  try {
    await entry('/cardgame?tab=shop', { getDelay: 250 });
    await locked(page, state, 'First launch');
    await page.reload(); await locked(page, state, 'Reload before creation');
    await fillCreation(page, state, width);
    state.failPut = true;
    await page.getByRole('button', { name: 'Создать команду', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'не удалось сохранить команду' }).waitFor();
    await locked(page, state, 'Failed creation');
    assert.equal(state.puts.length, 1);
    state.failPut = false; state.puts = [];
    await page.getByRole('button', { name: 'Создать команду', exact: true }).click();
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.hk-club').count(), 0, 'Pending save does not unlock manager');
    await page.locator('.hm-club-primary').evaluate(el => { el.click(); el.click(); });
    assert.equal(state.puts.length, 1, 'Repeated taps do not start a second PUT');
    await page.getByRole('navigation', { name: 'Управление командой' }).waitFor();
    assert.equal(new URL(page.url()).search, '?tab=play', 'New teams start at team home, not stale shop/deep link');
    assert.equal(state.puts.length, 1);
    assert.deepEqual(state.puts[0], { name: `Ледяные волки ${width}`, city: 'Новосибирск', emblem: 'wolf', crest: 'round', color1: 'green', color2: 'gold' });
    assert.deepEqual(state.premature, []);
    const clubGets = () => state.requests.filter(r => r.pathname === '/api/hockey/club' && r.method === 'GET').length;
    const beforeReload = clubGets(); state.confirmed = false;
    await page.reload();
    await page.getByRole('navigation', { name: 'Управление командой' }).waitFor();
    assert.ok(clubGets() > beforeReload, 'Reload checks authoritative club state');
    assert.equal(await page.getByRole('region', { name: 'Создание команды', exact: true }).count(), 0);
    assert.deepEqual(state.premature, []);
    assert.equal(await page.locator('.hm7-club b').textContent(), state.club.name);
    const crestBefore = await page.locator('.hm7-club .hk-crest-svg').evaluate(el => el.outerHTML);
    await page.getByRole('button', { name: /^Настройки команды/ }).click();
    const editor = page.getByRole('region', { name: 'Настройки команды', exact: true }); await editor.waitFor();
    assert.equal(await page.locator('#hk-club-name').inputValue(), state.club.name);
    await page.locator('#hk-club-name').fill(`  Полярные лисы ${width} `);
    await page.locator('#hk-club-city').fill('Омск');
    await editor.getByRole('navigation', { name: 'Настройки клуба' }).getByRole('button', { name: 'Эмблема', exact: true }).click();
    await choose(page, /^Эмблема:.*Изменить$/, 'Эмблема', 'Лиса');
    await choose(page, /^Форма герба:.*Изменить$/, 'Форма герба', 'Ромб');
    await editor.getByRole('navigation', { name: 'Настройки клуба' }).getByRole('button', { name: 'Цвета', exact: true }).click();
    await choose(page, /^Основной цвет:.*Изменить$/, 'Основной цвет', 'Фиолетовый');
    await choose(page, /^Дополнительный цвет:.*Изменить$/, 'Дополнительный цвет', 'Серебряный');
    const existingPuts = state.puts.length;
    await editor.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
    await editor.getByRole('status').filter({ hasText: 'Изменения сохранены' }).waitFor();
    assert.equal(state.puts.length, existingPuts + 1);
    assert.equal(state.club.name, `Полярные лисы ${width}`); assert.equal(state.club.emblem, 'fox');
    assert.equal(state.club.crest, 'diamond'); assert.equal(state.club.color1, 'purple'); assert.equal(state.club.color2, 'silver');
    await page.waitForFunction(name => document.querySelector('.hm7-club b')?.textContent === name, state.club.name);
    const crestAfter = await page.locator('.hm7-club .hk-crest-svg').evaluate(el => el.outerHTML);
    assert.notEqual(crestBefore, crestAfter, 'Header crest updates after save');
    assert.ok(crestAfter.includes(colours.purple) && crestAfter.includes(colours.silver));
    await page.screenshot({ path: path.join(out, `edit-saved-${width}.png`), fullPage: true });
    await editor.getByRole('button', { name: 'Вернуться к команде', exact: true }).click();
    await page.getByRole('navigation', { name: 'Управление командой' }).waitFor();
    await page.reload(); await page.getByRole('navigation', { name: 'Управление командой' }).waitFor();
    await page.getByRole('button', { name: /^Настройки команды/ }).click();
    await page.locator('#hk-club-name').waitFor();
    assert.equal(await page.locator('#hk-club-name').inputValue(), state.club.name);
    assert.equal(await page.locator('#hk-club-city').inputValue(), 'Омск');
    assert.equal(state.puts.length, existingPuts + 1, 'Reload and reopening do not write');
    assert.deepEqual(errors, []);
    return { width, creationPut: 1, failedCreationStayedLocked: true, editPut: 1, reloadPersisted: true, errors };
  } catch (error) {
    await page.screenshot({ path: path.join(out, `flow-failure-${width}.png`), fullPage: true }).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

async function routesAndFailures(browser) {
  const qa = await sandbox(browser, 390), { context, page, errors, state, entry } = qa;
  const paths = ['/cardgame?tab=play', '/cardgame?tab=shop', '/cardgame?tab=base', '/cardgame?tab=club',
    '/cardgame?tab=transfers', '/manager?tab=arena', '/locker?open=kit', '/house?room=kitchen'];
  const checked = [];
  try {
    for (const target of paths) {
      await entry(target); await locked(page, state, target);
      assert.equal(state.puts.length, 0); checked.push(target);
    }
    await entry('/locker?open=kit'); await locked(page, state, 'Leave during save');
    await page.locator('#hk-club-name').fill('Команда после выхода');
    await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
    await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
    state.putDelay = 1200;
    await page.getByRole('button', { name: 'Создать команду', exact: true }).click();
    await page.waitForTimeout(100);
    assert.equal(state.puts.length, 1);
    await page.getByRole('link', { name: 'Назад к играм', exact: true }).click();
    await page.waitForURL(url => url.pathname === '/play');
    await page.waitForTimeout(1400);
    assert.equal(new URL(page.url()).pathname, '/play', 'Late save response cannot navigate back after leaving');
    assert.equal(state.puts.length, 1); state.putDelay = 650;
    await entry('/cardgame?tab=shop', { stale: true, failGet: true });
    await page.getByRole('heading', { name: 'Не удалось загрузить команду', exact: true }).waitFor({ timeout: 20000 });
    assert.equal(await page.getByRole('region', { name: 'Создание команды', exact: true }).count(), 0, '503 cannot mean a new club');
    assert.equal(await page.locator('.hk-club').count(), 0, 'Stale created cache cannot bypass server failure');
    assert.deepEqual(state.premature, []); assert.equal(state.puts.length, 0);
    await page.screenshot({ path: path.join(out, 'authoritative-error-390.png'), fullPage: true });
    state.failGet = false;
    await page.getByRole('button', { name: 'Попробовать снова', exact: true }).click();
    await locked(page, state, 'Retry confirmed no club');
    await entry('/cardgame?tab=play', { created: true, getDelay: 500 });
    await page.getByRole('navigation', { name: 'Управление командой' }).waitFor();
    assert.deepEqual(state.premature, []);
    assert.equal(await page.getByRole('region', { name: 'Создание команды', exact: true }).count(), 0, 'Existing clubs skip creation');
    assert.equal(state.puts.length, 0); assert.deepEqual(errors, []);
    return { checked, staleCacheFailedClosed: true, retry: true, existingClubPreserved: true, lateSaveStaysOnGames: true };
  } catch (error) {
    await page.screenshot({ path: path.join(out, 'routes-failure.png'), fullPage: true }).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const report = { ok: false, flows: [], routes: null };
  try {
    for (const width of [320, 390]) { report.flows.push(await createAndEdit(browser, width)); console.log(`Club creation/edit ${width}: PASS`); }
    report.routes = await routesAndFailures(browser); report.ok = true;
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
