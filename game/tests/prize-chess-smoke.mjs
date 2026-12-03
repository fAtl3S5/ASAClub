import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

// Set PLAYWRIGHT_MODULE_PATH to a bundled Playwright package when not installed locally.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = path.join(process.env.TEMP || root, 'asa-prize-chess-smoke');
await mkdir(artifacts, { recursive: true });
const server = await createServer({ root, configFile: false, envFile: false, plugins: [react()],
  cacheDir: path.join(artifacts, `vite-cache-${process.pid}`),
  optimizeDeps: { entries: ['tests/prize-chess.html'] },
  define: { 'import.meta.env.VITE_API_BASE': '""' },
  server: { host: '127.0.0.1', port: 5198, strictPort: false, hmr: false },
});
await server.listen();
const base = server.resolvedUrls.local[0];
if (process.argv.includes('--serve')) {
  console.log(`Offline fixtures: ${base}tests/prize-chess.html?mode=cases`);
} else {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(base).origin || url.pathname.startsWith('/api/')) return route.abort();
      return route.continue();
    });
    const visit = mode => page.goto(`${base}tests/prize-chess.html?${mode}`, { waitUntil: 'networkidle' });
    const calls = () => page.evaluate(() => window.prizeChessTest.calls);
    const flag = values => page.evaluate(values => Object.assign(window.prizeChessTest.flags, values), values);
    const twice = locator => locator.evaluate(button => { button.click(); button.click(); });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const readyToMove = () => page.waitForFunction(() => document.querySelector('.chess-board-status')?.textContent === 'Твой ход');
    const game = async (query = '') => { await visit(`mode=game${query}`); await readyToMove(); };
    const chessState = async patch => {
      await page.evaluate(patch => { window.prizeChessTest.setState(patch); window.dispatchEvent(new Event('focus')); }, patch);
    };
    const move = async (from, to) => { await page.locator(`[data-square=${from}]`).click(); await page.locator(`[data-square=${to}]`).click(); };
    const release = async kind => page.evaluate(kind => {
      const test = window.prizeChessTest;
      test.flags[kind === 'poll' ? 'holdPoll' : 'holdWrite'] = false;
      test[kind === 'poll' ? 'releasePolls' : 'releaseWrites']();
    }, kind);
    const emptySquare = async square => assert.match(await page.locator(`[data-square=${square}]`).getAttribute('aria-label'), /пусто/);

    if (!process.argv.includes('--pvp-only')) {

    await visit('mode=cases');
    await twice(page.getByRole('button', { name: /Ежедневный сундук/ }));
    await page.locator('.loot-track').waitFor();
    assert.equal(await page.locator('.loot-winner [data-prize-kind=coins]').count(), 1);
    await page.screenshot({ path: path.join(artifacts, 'cases-reel-mobile.png') });
    await page.waitForFunction(() => {
      const track = document.querySelector('.loot-track');
      return track && getComputedStyle(track).transitionDuration === '0s';
    });
    const offset = await page.evaluate(() => {
      const prize = document.querySelector('[data-prize-key="test-server-prize"]').getBoundingClientRect();
      const reel = document.querySelector('.loot-window').getBoundingClientRect();
      return Math.abs(prize.x + prize.width / 2 - reel.x - reel.width / 2);
    });
    assert.ok(offset < 1, `server prize landing off-center: ${offset}`);
    await page.getByRole('heading', { name: 'Серверный приз: 75 монет' }).waitFor();
    assert.equal(await page.locator('.prize-result [data-prize-kind=coins]').count(), 1);
    assert.equal(await page.locator('.prize-result').evaluate(element => /\p{Extended_Pictographic}/u.test(element.textContent)), false);
    await page.screenshot({ path: path.join(artifacts, 'cases-result-mobile.png') });
    assert.equal((await calls()).open, 1);
    assert.equal(await overflow(), false);
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    console.log('PASS cases: exact server landing, double-click guard, Escape');

    await visit('mode=cases');
    await flag({ failStatus: true });
    await page.getByRole('button', { name: /Ежедневный сундук/ }).click();
    await page.getByRole('button', { name: 'Показать результат' }).click();
    await page.getByRole('heading', { name: 'Серверный приз: 75 монет' }).waitFor();
    assert.equal((await calls()).open, 1);
    await page.getByRole('button', { name: 'Отлично' }).click();
    assert.equal(await page.getByRole('button', { name: /Ежедневный сундук/ }).isDisabled(), true);
    await flag({ failStatus: false });
    await page.getByRole('button', { name: 'Обновить статус' }).click();
    await page.waitForFunction(() => !document.querySelector('.case-card').disabled);
    await flag({ failOpen: true });
    await page.getByRole('button', { name: /Ежедневный сундук/ }).click();
    await page.getByRole('alert').filter({ hasText: 'Результат открытия не подтверждён' }).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal((await calls()).open, 2);
    console.log('PASS cases: skip, refresh failure preserves prize, request failure has no invented result');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('mode=cases');
    const before = (await calls()).caseStatus;
    await page.getByRole('button', { name: /Ежедневный сундук/ }).click();
    await page.getByRole('heading', { name: 'Серверный приз: 75 монет' }).waitFor();
    await page.waitForTimeout(120);
    assert.equal((await calls()).open, 1);
    assert.equal((await calls()).caseStatus, before + 1);
    console.log('PASS cases: reduced motion adds no requests');

    for (const [variant, label, kind] of [['xp', '+20 XP', 'xp'], ['card', 'Карта игрока: Александр', 'card'], ['unknown', 'Особая награда сервера', 'gift']]) {
      await visit(`mode=cases&prize=${variant}`);
      await page.getByRole('button', { name: /Ежедневный сундук/ }).click();
      await page.getByRole('heading', { name: label, exact: true }).waitFor();
      assert.equal(await page.locator(`.prize-result [data-prize-kind=${kind}]`).count(), 1);
      assert.equal((await calls()).open, 1);
    }
    console.log('PASS prize glyphs: coins/XP/card/fallback preserve server labels without system emoji');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await visit('mode=wheel');
    await twice(page.getByRole('button', { name: 'Бесплатный прокрут' }));
    await page.getByRole('button', { name: 'Показать результат' }).waitFor();
    await page.getByRole('button', { name: 'Показать результат' }).click();
    await page.locator('.wheel-result').waitFor();
    assert.equal((await calls()).spin, 1); assert.equal((await calls()).coins, 1);
    // Skipping must snap the rotor to the same server-selected sector.
    await page.waitForTimeout(100);
    const angle = await page.locator('.wheel-rotor').evaluate(element => {
      const matrix = new DOMMatrix(getComputedStyle(element).transform);
      return (Math.atan2(matrix.b, matrix.a) * 180 / Math.PI + 360) % 360;
    });
    assert.ok(Math.abs(angle - 247.5) < .1);
    await page.screenshot({ path: path.join(artifacts, 'wheel-mobile.png') });
    assert.equal(await overflow(), false);
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    console.log('PASS wheel: server sector, single request/callback, skip and close');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('mode=wheel');
    const wheelBefore = (await calls()).wheelStatus;
    for (const index of [0, 3, 7]) {
      await flag({ index });
      await page.getByRole('button', { name: 'Бесплатный прокрут' }).click();
      await page.locator('.wheel-result').waitFor();
    }
    assert.equal((await calls()).spin, 3);
    assert.equal((await calls()).wheelStatus, wheelBefore);
    await flag({ mismatch: true });
    await page.getByRole('button', { name: 'Бесплатный прокрут' }).click();
    await page.getByRole('alert').filter({ hasText: 'Список призов обновился' }).waitFor();
    assert.equal(await page.locator('.wheel-result').count(), 1);
    console.log('PASS wheel: reduced motion, repeat spins, changed-catalog honest result');

    await visit('mode=wheel');
    await flag({ failSpin: true });
    await page.getByRole('button', { name: 'Бесплатный прокрут' }).click();
    await page.getByRole('alert').filter({ hasText: 'Результат прокрута не подтверждён' }).waitFor();
    assert.equal(await page.locator('.wheel-result').count(), 0);
    await flag({ failSpin: false });
    await page.getByRole('button', { name: 'Обновить статус' }).click();
    await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(button => button.textContent.includes('Бесплатный прокрут')).disabled);
    console.log('PASS wheel: network failure and status-only retry');

    await visit('mode=board');
    await page.locator('[data-square=e2]').click();
    assert.equal(await page.locator('[data-square=e2]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-square=e4]').click();
    assert.deepEqual((await calls()).moves, ['e2e4']);
    await page.locator('[data-square=e7]').focus();
    await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    assert.deepEqual((await calls()).moves, ['e2e4', 'e7e5']);
    await page.locator('[data-square=g1]').click();
    await page.evaluate(() => window.setBoardCanMove(false));
    await page.locator('[data-square=f3]').click();
    assert.equal((await calls()).moves.length, 2);
    await page.screenshot({ path: path.join(artifacts, 'chess-mobile.png') });
    assert.equal(await overflow(), false);
    console.log('PASS chess: legal selection, keyboard moves, stale selection cannot move');

    await visit(`mode=board&fen=${encodeURIComponent('4k3/P7/8/8/8/8/8/4K3 w - - 0 1')}`);
    await page.locator('[data-square=a7]').click(); await page.locator('[data-square=a8]').click();
    await page.getByRole('button', { name: 'Конь', exact: true }).click();
    assert.deepEqual((await calls()).moves, ['a7a8n']);
    console.log('PASS chess: underpromotion');
    }

    await game();
    await flag({ failMove: true });
    await page.locator('[data-square=e2]').click(); await page.locator('[data-square=e4]').click();
    await page.getByText('Ход не подтверждён', { exact: false }).waitFor();
    assert.equal(await page.locator('.chess-board-surface').count(), 1);
    await flag({ failMove: false });
    await page.waitForTimeout(150);
    await page.locator('[data-square=e2]').click(); await page.locator('[data-square=e4]').click();
    assert.equal((await calls()).moves.length, 2);
    console.log('PASS PvP: failed move retains board and supports retry');

    // Exercise the real client serializers without sending any backend traffic.
    await game();
    const wire = [];
    const wireHandler = async route => {
      wire.push({ path: new URL(route.request().url()).pathname, method: route.request().method(), body: route.request().postDataJSON() });
      await route.fulfill({ json: await page.evaluate(() => window.prizeChessTest.state()) });
    };
    await page.route('**/api/chess/**', wireHandler);
    await page.evaluate(async () => {
      const { chessClient } = window.prizeChessTest;
      await chessClient.move(9, 'e2e4', 12);
      await chessClient.move(9, 'd2d4');
      await chessClient.claim(9, 12);
      await chessClient.claim(9, 12, 'a7a8n');
    });
    await page.unroute('**/api/chess/**', wireHandler);
    assert.deepEqual(wire, [
      { path: '/api/chess/9/move', method: 'POST', body: { uci: 'e2e4', expected_ply: 12 } },
      { path: '/api/chess/9/move', method: 'POST', body: { uci: 'd2d4' } },
      { path: '/api/chess/9/draw/claim', method: 'POST', body: { expected_ply: 12 } },
      { path: '/api/chess/9/draw/claim', method: 'POST', body: { expected_ply: 12, uci: 'a7a8n' } },
    ]);
    console.log('PASS PvP client: exact claim/move endpoint and expected_ply/optional UCI bodies');

    for (const [reason, label] of [['threefold', 'троекратное повторение'], ['fifty_moves', 'правило 50 ходов']]) {
      await game();
      await chessState({ stake_coins: 10, draw_claims: { current: [reason], moves: {} } });
      await page.getByText(label, { exact: true }).waitFor();
      assert.equal(await page.getByText('Банк: 20 ₳', { exact: true }).count(), 1);
      const claim = page.getByRole('button', { name: 'Заявить ничью', exact: true });
      await claim.waitFor();
      await flag({ holdPoll: true, holdWrite: true });
      await page.waitForFunction(() => window.prizeChessTest.calls.heldPolls > 0);
      await twice(claim);
      await page.getByRole('button', { name: 'Предложить ничью', exact: true }).evaluate(button => button.click());
      assert.equal((await calls()).writes.length, 1);
      assert.equal(await page.getByRole('button', { name: 'К списку партий' }).count(), 0);
      await release('write');
      await page.getByRole('button', { name: 'К списку партий' }).waitFor();
      await release('poll');
      await page.waitForTimeout(150);
      assert.equal(await page.getByRole('button', { name: 'К списку партий' }).count(), 1);
      assert.equal(await page.getByText('Ничья', { exact: true }).count(), 1);
      assert.equal(await page.locator('.chess-board-status').textContent(), 'Партия завершена');
      assert.equal(await page.getByText(/Банк:|Ничья · ничья|Ход белых|Ход чёрных/).count(), 0);
      assert.deepEqual((await calls()).writes, [{ id: 1, action: 'claim', expected_ply: 0, uci: undefined }]);
      assert.equal((await calls()).maxWrites, 1);
      await emptySquare('e4');
      if (reason === 'threefold') {
        // Even a later read of an older active replica cannot reopen a terminal board.
        await chessState({ status: 'active', result: null, is_my_turn: true });
        await page.waitForTimeout(150);
        assert.equal(await page.getByRole('button', { name: 'К списку партий' }).count(), 1);
      }
    }
    console.log('PASS PvP claims: both current reasons, no invented result/move, single write, stale polls cannot reopen terminal game');

    for (const [result, winner_id, label] of [['checkmate', 1, 'Победа · мат'], ['resign', 2, 'Поражение · сдача'], ['stalemate', null, 'Ничья · пат']]) {
      await game();
      await chessState({ status: 'finished', result, winner_id, stake_coins: 10 });
      await page.getByText(label, { exact: true }).waitFor();
      assert.equal(await page.locator('.chess-board-status').textContent(), 'Партия завершена');
      assert.equal(await page.getByText(/Банк:|Ход белых|Ход чёрных/).count(), 0);
    }
    console.log('PASS PvP terminal labels: draw is not duplicated, meaningful reasons remain, no active turn or bank');

    await game();
    await flag({ holdPoll: true });
    await page.waitForFunction(() => window.prizeChessTest.calls.heldPolls > 0);
    await move('e2', 'e4');
    await page.waitForFunction(() => document.querySelector('[data-square=e4]')?.getAttribute('aria-label').includes('Пешка'));
    await release('poll');
    await page.waitForTimeout(150);
    await emptySquare('e2');
    assert.deepEqual((await calls()).writes, [{ id: 1, action: 'move', uci: 'e2e4', expected_ply: 0 }]);
    console.log('PASS PvP polling: pre-move snapshot cannot overwrite confirmed position');

    const intendedClaims = { current: [], moves: { e2e4: ['threefold'] } };
    await game();
    await chessState({ draw_claims: intendedClaims });
    await readyToMove();
    await move('e2', 'e4');
    await page.getByRole('group', { name: 'Ничья выбранным ходом' }).waitFor();
    assert.equal((await calls()).writes.length, 0);
    await emptySquare('e4');
    await page.getByRole('button', { name: 'Отмена', exact: true }).click();
    await readyToMove();
    await move('e2', 'e4');
    await page.getByRole('button', { name: 'Сделать ход', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[data-square=e4]')?.getAttribute('aria-label').includes('Пешка'));
    assert.deepEqual((await calls()).writes, [{ id: 1, action: 'move', uci: 'e2e4', expected_ply: 0 }]);
    console.log('PASS PvP intended claim: selection sends nothing; cancel and normal play remain available');

    await game();
    await chessState({ draw_claims: intendedClaims });
    await readyToMove();
    await move('e2', 'e4');
    await flag({ failAction: true });
    await page.getByRole('button', { name: 'Заявить ничью', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Ход не подтверждён' }).waitFor();
    await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(button => button.textContent === 'Заявить ничью')?.disabled);
    await emptySquare('e4');
    assert.equal(await page.getByRole('button', { name: 'К списку партий' }).count(), 0);
    await flag({ failAction: false });
    await twice(page.getByRole('button', { name: 'Заявить ничью', exact: true }));
    await page.getByRole('button', { name: 'К списку партий' }).waitFor();
    await emptySquare('e4');
    assert.deepEqual((await calls()).writes.map(({ action, expected_ply, uci }) => ({ action, expected_ply, uci })), [
      { action: 'claim', expected_ply: 0, uci: 'e2e4' }, { action: 'claim', expected_ply: 0, uci: 'e2e4' },
    ]);
    assert.deepEqual((await calls()).moves, []);
    console.log('PASS PvP intended claim: rejection is retryable; accepted claim does not execute intended move');

    await game();
    await chessState({ draw_claims: intendedClaims });
    await readyToMove();
    await move('e2', 'e4');
    await page.evaluate(() => { window.prizeChessTest.move('e2e4'); window.prizeChessTest.move('e7e5'); });
    await page.getByRole('button', { name: 'Заявить ничью', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Позиция изменилась' }).waitFor();
    await readyToMove();
    assert.equal(await page.getByRole('group', { name: 'Ничья выбранным ходом' }).count(), 0);
    await move('d2', 'd4');
    await page.waitForFunction(() => window.prizeChessTest.calls.writes.length === 2);
    assert.equal((await calls()).writes[1].expected_ply, 2);
    console.log('PASS PvP stale intent: server rejection refreshes position and clears old selection');

    await game(`&fen=${encodeURIComponent('4k3/P7/8/8/8/8/8/4K3 w - - 0 1')}`);
    await move('a7', 'a8');
    await page.getByRole('button', { name: 'Конь', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[data-square=a8]')?.getAttribute('aria-label').includes('Конь'));
    assert.deepEqual((await calls()).writes, [{ id: 1, action: 'move', expected_ply: 0, uci: 'a7a8n' }]);
    // Deliberately injected metadata verifies opaque UCI handling, not chess draw legality.
    await game(`&fen=${encodeURIComponent('4k3/P7/8/8/8/8/8/4K3 w - - 0 1')}`);
    await chessState({ draw_claims: { current: [], moves: { a7a8r: ['threefold'] } } });
    await readyToMove();
    await move('a7', 'a8');
    await page.getByRole('button', { name: 'Ладья', exact: true }).click();
    await page.getByRole('button', { name: 'Заявить ничью', exact: true }).click();
    await page.getByRole('button', { name: 'К списку партий' }).waitFor();
    await emptySquare('a8');
    assert.equal((await calls()).writes[0].uci, 'a7a8r');
    console.log('PASS PvP promotion: selected promotion suffix preserved by moves and server-advertised claims');

    await game();
    await chessState({ is_my_turn: false, turn: 'b', draw_claims: { current: ['threefold'], moves: { e2e4: ['threefold'] } } });
    await page.waitForFunction(() => document.querySelector('.chess-board-status')?.textContent !== 'Твой ход');
    assert.equal(await page.getByRole('button', { name: /Заявить ничью/ }).count(), 0);
    await move('e2', 'e4');
    assert.equal((await calls()).writes.length, 0);
    console.log('PASS PvP eligibility: claim controls unavailable outside current player turn');

    await game();
    await page.evaluate(() => window.prizeChessTest.move('e2e4'));
    await chessState({ my_color: 'b', i_am_challenger: false, draw_claims: { current: [], moves: { e7e5: ['threefold'] } } });
    await page.getByText('Михаил (ты)', { exact: true }).waitFor();
    await readyToMove();
    await move('e7', 'e5');
    await page.getByRole('button', { name: 'Заявить ничью', exact: true }).click();
    await page.getByRole('button', { name: 'К списку партий' }).waitFor();
    await emptySquare('e5');
    assert.deepEqual((await calls()).writes, [{ id: 1, action: 'claim', uci: 'e7e5', expected_ply: 1 }]);
    console.log('PASS PvP black player: orientation and intended claim use the server ply without playing the move');

    await game();
    await flag({ loseWriteResponse: true });
    await move('e2', 'e4');
    await page.getByRole('alert').filter({ hasText: 'Ответ потерян' }).waitFor();
    await page.waitForFunction(() => document.querySelector('[data-square=e4]')?.getAttribute('aria-label').includes('Пешка'));
    assert.equal((await calls()).writes.length, 1);
    await emptySquare('e2');
    console.log('PASS PvP lost write response: re-fetch confirms committed move without automatic replay');

    await game();
    await flag({ holdWrite: true });
    await twice(page.getByRole('button', { name: 'Предложить ничью', exact: true }));
    await flag({ holdPoll: true });
    await release('write');
    await page.waitForFunction(() => window.prizeChessTest.calls.heldPolls > 0);
    await move('e2', 'e4');
    assert.equal((await calls()).writes.length, 1);
    await release('poll');
    await page.getByRole('button', { name: 'Ничья предложена', exact: true }).waitFor();
    await readyToMove();
    assert.equal((await calls()).maxWrites, 1);
    console.log('PASS PvP action lock: includes follow-up read for draw-offer acknowledgement');

    await game();
    await flag({ failMove: true, failMatch: true });
    await move('e2', 'e4');
    await page.getByRole('alert').waitFor();
    await page.waitForTimeout(200);
    await move('e2', 'e4');
    assert.equal((await calls()).writes.length, 1);
    assert.equal(await page.locator('.chess-board-surface').count(), 1);
    await page.evaluate(() => {
      const test = window.prizeChessTest;
      test.move('e2e4'); test.move('e7e5');
      test.flags.failMove = false; test.flags.failMatch = false;
      window.dispatchEvent(new Event('online'));
    });
    await readyToMove();
    await emptySquare('e2');
    await move('g1', 'f3');
    assert.equal((await calls()).writes[1].expected_ply, 2);
    console.log('PASS PvP reconnect: failed write/read retains board, blocks stale writes, online refresh uses latest ply');

    await game();
    await flag({ holdPoll: true });
    await page.waitForFunction(() => window.prizeChessTest.calls.heldPolls > 0);
    await page.evaluate(() => {
      const test = window.prizeChessTest;
      test.move('e2e4'); test.move('e7e5'); test.flags.holdPoll = false;
      window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online'));
    });
    await readyToMove();
    await release('poll');
    await page.waitForTimeout(150);
    await emptySquare('e2');
    await emptySquare('e7');
    console.log('PASS PvP reconnect: in-flight pre-disconnect poll cannot replace rejoined position');

    await game();
    await flag({ holdWrite: true });
    await move('e2', 'e4');
    await page.waitForFunction(() => window.prizeChessTest.calls.heldWrites === 1);
    const readsBeforeRejoin = (await calls()).matches.length;
    await page.evaluate(() => { window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online')); });
    await release('write');
    await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(button => button.textContent === 'Предложить ничью')?.disabled);
    await emptySquare('e2');
    assert.equal((await calls()).writes.length, 1);
    assert.ok((await calls()).matches.length > readsBeforeRejoin);
    assert.equal(await page.getByRole('alert').count(), 0);
    console.log('PASS PvP pending reconnect: waits for write, then refreshes without losing action lock or replaying');

    await game();
    await flag({ holdWrite: true });
    await move('e2', 'e4');
    await page.waitForFunction(() => window.prizeChessTest.calls.heldWrites === 1);
    await page.evaluate(() => { window.prizeChessTest.setState({ white_name: 'Вторая партия' }, 2); window.navigateChess(2); });
    await page.getByText('Вторая партия (ты)', { exact: true }).waitFor();
    await readyToMove();
    await release('write');
    await page.waitForTimeout(150);
    await emptySquare('e4');
    await move('d2', 'd4');
    await page.waitForFunction(() => document.querySelector('[data-square=d4]')?.getAttribute('aria-label').includes('Пешка'));
    assert.deepEqual((await calls()).writes.map(({ id, uci }) => ({ id, uci })), [{ id: 1, uci: 'e2e4' }, { id: 2, uci: 'd2d4' }]);
    await emptySquare('e4');
    console.log('PASS PvP navigation: late write from previous game ignored; next move uses latest game ID');

    await visit('mode=game&status=pending');
    await page.getByText('Ожидаем принятия вызова', { exact: true }).waitFor();
    assert.equal(await page.locator('.chess-board-status').textContent(), 'Ожидаем принятия вызова');
    assert.equal(await page.getByRole('button', { name: /Предложить ничью|Сдаться|Заявить ничью/ }).count(), 0);
    assert.equal(await page.getByText('Твой ход', { exact: true }).count(), 0);
    await page.evaluate(() => window.prizeChessTest.setState({ status: 'active' }));
    await readyToMove();
    await move('e2', 'e4');
    assert.equal((await calls()).writes[0].uci, 'e2e4');
    console.log('PASS PvP pending deep link: no active controls, polling transitions into playable game');

    for (const [status, label] of [['cancelled', 'Партия отменена'], ['declined', 'Вызов отклонён']]) {
      await visit(`mode=game&status=${status}`);
      await page.getByText(label, { exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: /Предложить ничью|Сдаться|Заявить ничью/ }).count(), 0);
      assert.equal(await page.getByText('Твой ход', { exact: true }).count(), 0);
      assert.equal(await page.locator('.chess-player[data-active=true]').count(), 0);
      assert.equal(await page.getByRole('button', { name: 'К списку партий' }).count(), 1);
      const reads = (await calls()).matches.length;
      await page.waitForTimeout(1700);
      assert.equal((await calls()).matches.length, reads);
      assert.equal((await calls()).writes.length, 0);
    }
    console.log('PASS PvP cancelled/declined deep links: status and navigation only, no active turn/actions/poll loop');

    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await game();
      await chessState({ stake_coins: 10, draw_claims: { current: ['threefold', 'fifty_moves'], moves: intendedClaims.moves } });
      await page.getByRole('button', { name: /Заявить ничью/ }).waitFor();
      assert.equal(await overflow(), false, `current claim overflows at ${width}`);
      await page.screenshot({ path: path.join(artifacts, `chess-claim-current-${width}.png`) });
      await move('e2', 'e4');
      await page.getByRole('group', { name: 'Ничья выбранным ходом' }).waitFor();
      assert.equal(await overflow(), false, `intended claim overflows at ${width}`);
      await page.screenshot({ path: path.join(artifacts, `chess-claim-intended-${width}.png`) });
      await page.getByRole('button', { name: 'Заявить ничью', exact: true }).click();
      await page.getByText('Ничья', { exact: true }).waitFor();
      assert.equal(await page.locator('.chess-board-status').textContent(), 'Партия завершена');
      assert.equal(await page.getByText(/Банк:/).count(), 0);
      assert.equal(await overflow(), false, `terminal result overflows at ${width}`);
      await page.screenshot({ path: path.join(artifacts, `chess-draw-terminal-${width}.png`) });
    }
    console.log('PASS PvP draw controls: 320/390/1280 widths without horizontal overflow');

    if (!process.argv.includes('--pvp-only')) {
    await visit('mode=bot');
    await page.getByRole('button', { name: 'Чёрные', exact: false }).click();
    await page.waitForFunction(() => document.querySelector('.chess-board-status')?.textContent === 'Твой ход');
    assert.equal((await calls()).botReports, 0);
    await page.screenshot({ path: path.join(artifacts, 'chess-bot-mobile.png') });
    console.log('PASS bot: black orientation and opening move');

    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const mode of ['cases', 'wheel', 'board', 'lobby']) {
        await visit(`mode=${mode}`);
        assert.equal(await overflow(), false, `${mode}: horizontal overflow at ${width}`);
        await page.screenshot({ path: path.join(artifacts, `${mode}-${width}.png`) });
      }
    }
    }
    assert.deepEqual(errors, []);
    console.log(`PASS responsive 320/390/1280, zero page errors. Screenshots: ${artifacts}`);
  } finally {
    await browser?.close();
    await server.close();
  }
}
