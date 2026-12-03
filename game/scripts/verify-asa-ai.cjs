// Run: node scripts/verify-asa-ai.cjs. All API and external requests are intercepted.
// A private Vite server has no proxy and rejects any API request missed by the mock.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const root = path.resolve(__dirname, '..');
const out = path.join(root, '.visual-check/asa-ai');
const firstId = '10000000-0000-4000-8000-000000000001';
const secondId = '10000000-0000-4000-8000-000000000002';

async function main() {
  const { createServer } = await import('vite');
  const { default: react } = await import('@vitejs/plugin-react');
  const server = process.env.BASE_URL ? null : await createServer({ root, configFile: false, envFile: false,
    define: { 'import.meta.env.VITE_API_BASE': '""' },
    plugins: [react(), { name: 'reject-real-api', configureServer(instance) {
      instance.middlewares.use((req, res, next) => {
        if (req.url.startsWith('/api/')) { res.statusCode = 503; res.end('Mock interception required'); }
        else next();
      });
    } }], server: { host: '127.0.0.1', port: 0 },
  });
  await server?.listen();
  const base = process.env.BASE_URL || `http://127.0.0.1:${server.httpServer.address().port}`;
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Only a local preview is allowed');
  fs.mkdirSync(out, { recursive: true });
  let browser;
  try {
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    let chats, receipts, posts, reads, remaining, ready, provider, denied, mode, rejectPost, deleteConflict, settleAfter, holdPost, holdGet, held, release;
    const turn = (user, assistant, status = 'completed') => ({ id: randomUUID(), user, assistant, status, error: status === 'failed' ? 'Не удалось получить ответ. Попытка учтена.' : null, created_at: new Date().toISOString() });
    const reset = () => {
      chats = new Map([
        [firstId, { id: firstId, title: 'Подготовка к тренировке', turns: [turn('Как подготовиться?', 'Начните с лёгкой разминки и постепенно увеличивайте нагрузку.')] }],
        [secondId, { id: secondId, title: 'Режим сна', turns: [turn('Когда ложиться?', 'Старайтесь придерживаться постоянного времени сна.')] }],
      ]);
      receipts = new Map(); posts = []; reads = []; remaining = 20; ready = true; provider = 'OpenAI'; denied = false;
      mode = 'completed'; rejectPost = 0; deleteConflict = false; settleAfter = 0; holdPost = false; holdGet = null; held = false; release = null;
    };
    reset();
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url()), p = url.pathname;
      if (!p.startsWith('/api/')) return url.origin === base ? route.continue() : route.fulfill({ body: '' });
      const reply = (json, status = 200) => route.fulfill({ json, status });
      if (!p.startsWith('/api/asa-ai')) return reply({});
      if (denied === 401) return reply({ detail: 'Missing X-Init-Data header' }, 401);
      if (denied) return reply({ detail: 'Нет доступа к чату.' }, 403);
      if (p === '/api/asa-ai') return reply({ ready, provider, daily_limit: 20, remaining, reset_at: new Date(Date.now() + 86400_000).toISOString(),
        max_message_length: 2000, min_age: 0, conversations: [...chats.values()].map(chat => ({ id: chat.id, title: chat.title, updated_at: new Date().toISOString() })) });
      if (p.endsWith('/messages')) {
        const body = request.postDataJSON(); posts.push(body);
        assert.deepEqual(Object.keys(body).sort(), ['consent', 'content', 'conversation_id', 'provider', 'request_id']);
        assert.equal(body.consent, true);
        if (rejectPost) return reply({ detail: rejectPost === 410 ? 'Диалог удалён. Начни новый диалог.' : 'В диалоге уже 100 сообщений. Начни новый.' }, rejectPost);
        if (receipts.has(body.request_id)) return reply(receipts.get(body.request_id));
        const id = body.conversation_id || randomUUID();
        const t = { ...turn(body.content, mode === 'pending' || mode === 'failed' ? null : 'Ответ проверки: <script>window.injected = true</script> **текст**', mode === 'failed' ? 'failed' : mode === 'pending' ? 'pending' : 'completed'), id: body.request_id };
        const chat = chats.get(id) || { id, title: body.content, turns: [] };
        chat.turns.push(t); chats.set(id, chat); remaining--;
        const receipt = { conversation_id: id, turn: t }; receipts.set(body.request_id, receipt);
        if (holdPost) { held = true; await new Promise(resolve => { release = resolve; }); }
        if (mode === 'lost') { mode = 'completed'; return route.abort('failed'); }
        if (mode === 'wrong-id') { mode = 'completed'; return reply({ ...receipt, turn: { ...t, id: randomUUID() } }); }
        return reply(receipt);
      }
      const id = p.split('/').at(-1);
      if (request.method() === 'DELETE') {
        if (deleteConflict) return reply({ detail: 'Дождись ответа, прежде чем удалить диалог' }, 409);
        chats.delete(id); return reply({ deleted: true });
      }
      reads.push({ id, at: Date.now() });
      const chat = chats.get(id);
      if (!chat) return reply({ detail: 'Диалог не найден' }, 404);
      if (holdGet === id) { held = true; await new Promise(resolve => { release = resolve; }); }
      if (settleAfter && reads.filter(read => read.id === id).length >= settleAfter) {
        chat.turns.forEach(t => { if (t.status === 'pending') { t.status = 'completed'; t.assistant = 'Отложенный ответ готов.'; } });
      }
      return reply(chat);
    });
    const open = async () => {
      await page.clock.setSystemTime(new Date());
      await page.goto(`${base}/asa-ai`);
      await page.locator('.asa-ai-budget').filter({ hasText: '20 / 20' }).waitFor();
    };
    const history = async () => { await page.getByRole('button', { name: 'История диалогов', exact: true }).click(); await page.getByRole('button', { name: 'Обновить историю' }).waitFor({ state: 'visible' }); };
    const select = async title => { await history(); await page.locator('.asa-ai-history-item').filter({ hasText: title }).click(); };
    const prepare = async (content = 'Тестовое сообщение') => { await page.getByRole('checkbox').check(); await page.getByRole('textbox').fill(content); };
    const send = () => page.getByRole('button', { name: 'Отправить сообщение', exact: true }).click();
    const leaveChat = async () => {
      await page.evaluate(() => { history.pushState({}, '', '/live-measure'); dispatchEvent(new PopStateEvent('popstate')); });
      await page.locator('.asa-ai').waitFor({ state: 'detached' });
    };
    const until = async predicate => { for (let i = 0; i < 100; i++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 25)); } assert.fail('Fixture condition did not settle'); };
    const layout = async () => {
      const value = await page.evaluate(() => {
        const main = document.querySelector('.main-content'), composer = document.querySelector('.asa-ai-composer');
        const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
        const sendBox = document.querySelector('.asa-ai-send').getBoundingClientRect();
        return { sendTop: sendBox.top, sendBottom: sendBox.bottom, composerTop: composer.getBoundingClientRect().top,
          outerScroll: main.scrollHeight - main.clientHeight, horizontal: main.scrollWidth - main.clientWidth,
          composerBottom: composer.getBoundingClientRect().bottom, navTop: nav.top,
          overflow: [...document.querySelectorAll('.asa-ai *')].filter(node => {
            if (node.closest('details:not([open])') && !node.closest('summary')) return false;
            const box = node.getBoundingClientRect();
            return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1);
          }).map(node => node.className) };
      });
      assert.ok(value.outerScroll <= 1, JSON.stringify(value));
      assert.ok(value.horizontal <= 1, JSON.stringify(value));
      assert.ok(value.composerBottom <= value.navTop + 1, JSON.stringify(value));
      assert.ok(value.sendTop >= value.composerTop && value.sendBottom <= value.composerBottom, JSON.stringify(value));
      assert.deepEqual(value.overflow, []);
      assert.match(await page.locator('.asa-ai').evaluate(el => getComputedStyle(el).fontFamily), /Golos Text/, 'arena body font');
      assert.equal(await page.locator('.asa-ai-input-row').evaluate(el => getComputedStyle(el).borderRadius), '0px', 'square-cut arena composer');
      for (const button of await page.locator('.asa-ai-prompts button').all()) {
        assert.equal(await button.evaluate(el => getComputedStyle(el).borderRadius), '0px', 'square-cut arena prompt');
        assert.ok(await button.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'prompt text fits');
      }
    };

    for (const [width, height] of [[320, 568], [390, 844], [1280, 900]]) {
      reset(); await page.setViewportSize({ width, height }); await open();
      const promptsFirst = 'Как подготовиться к тренировке?';
      await page.getByRole('button', { name: promptsFirst, exact: true }).click();
      assert.equal(posts.length, 0);
      assert.equal(await page.getByRole('textbox').inputValue(), promptsFirst);
      assert.equal(await page.getByRole('button', { name: 'Отправить сообщение', exact: true }).isDisabled(), true);
      await layout(); await page.screenshot({ path: path.join(out, `empty-${width}.png`) });
      await select('Подготовка к тренировке'); await page.getByText('Начните с лёгкой разминки и постепенно увеличивайте нагрузку.', { exact: true }).waitFor();
      await layout(); await page.screenshot({ path: path.join(out, `chat-${width}.png`) });
      await page.evaluate(() => document.documentElement.style.setProperty('--tg-safe-bottom', '24px'));
      await layout();
      await page.evaluate(() => document.documentElement.style.removeProperty('--tg-safe-bottom'));
      await history(); await layout(); await page.screenshot({ path: path.join(out, `history-${width}.png`) });
    }

    // Lost receipt: selection and new-chat actions never discard or alter the original body.
    reset(); mode = 'lost'; await open(); await prepare(); await send();
    await page.getByRole('button', { name: 'Проверить отправку' }).waitFor();
    const original = posts[0];
    await select('Режим сна'); await page.getByText('Старайтесь придерживаться постоянного времени сна.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Новый чат', exact: true }).click();
    await page.getByRole('button', { name: 'Проверить отправку' }).click();
    await page.getByText('Сообщение сохранено в другом диалоге. Откройте его в истории.', { exact: true }).waitFor();
    assert.deepEqual(posts[1], original); assert.equal(remaining, 19); assert.equal(receipts.size, 1);
    await select('Тестовое сообщение'); await page.locator('.asa-ai-reply p').filter({ hasText: '<script>' }).waitFor();
    assert.equal(await page.evaluate(() => window.injected), undefined);
    assert.equal(await page.locator('.asa-ai-reply script').count(), 0);
    await page.getByRole('button', { name: 'Скопировать ответ', exact: true }).click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), receipts.get(original.request_id).turn.assistant);
    assert.deepEqual(await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage).filter(key => key !== 'asa.insignia.startup') })), { local: [], session: [] });

    // Same text with the wrong receipt UUID is still ambiguous and must replay the same UUID.
    reset(); mode = 'wrong-id'; await open(); await prepare(); await send();
    await page.getByRole('button', { name: 'Проверить отправку' }).click();
    await page.locator('.asa-ai-reply p').filter({ hasText: '<script>' }).waitFor();
    assert.deepEqual(posts[1], posts[0]); assert.equal(remaining, 19);

    // Pending survives reload via server history; GET polls after 3 seconds, no new POST.
    reset(); chats.get(firstId).turns = [turn('Жду ответ', null, 'pending')]; settleAfter = 2;
    await open(); await select('Подготовка к тренировке'); await page.getByText('Готовим ответ...', { exact: true }).waitFor();
    const beforePoll = reads.length;
    await page.clock.fastForward(2999); assert.equal(reads.length, beforePoll);
    await page.clock.fastForward(2); await page.getByText('Отложенный ответ готов.', { exact: true }).waitFor();
    assert.equal(posts.length, 0);
    chats.get(firstId).turns = [turn('Снова жду', null, 'pending')]; settleAfter = 0;
    await page.reload(); await select('Подготовка к тренировке'); await page.getByText('Готовим ответ...', { exact: true }).waitFor();
    chats.get(firstId).turns[0].status = 'completed'; chats.get(firstId).turns[0].assistant = 'После перезагрузки';
    await page.clock.fastForward(3001); await page.getByText('После перезагрузки', { exact: true }).waitFor();
    assert.equal(posts.length, 0);

    // A failed server turn requires an explicit click and a fresh UUID, consuming another attempt.
    reset(); mode = 'failed'; await open(); await prepare(); await send();
    await page.getByRole('button', { name: 'Отправить заново' }).waitFor();
    await until(() => remaining === 19); mode = 'completed';
    await page.getByRole('button', { name: 'Отправить заново' }).click();
    await page.locator('.asa-ai-reply p').filter({ hasText: '<script>' }).waitFor();
    assert.notEqual(posts[0].request_id, posts[1].request_id); assert.equal(remaining, 18);

    // A 90-second transport timeout becomes an uncertain receipt, never a new attempt.
    reset(); holdPost = true; await open(); await prepare(); await send(); await until(() => held);
    await page.clock.fastForward(90_001); await page.getByRole('button', { name: 'Проверить отправку' }).waitFor();
    release(); await page.getByRole('button', { name: 'Проверить отправку' }).click();
    await page.locator('.asa-ai-reply p').filter({ hasText: '<script>' }).waitFor();
    assert.deepEqual(posts[0], posts[1]); assert.equal(remaining, 19);

    // Pending work is polled in the background without replacing the selected chat.
    reset(); mode = 'pending'; await open(); await prepare(); await send();
    await page.getByText('Готовим ответ...', { exact: true }).waitFor();
    const pendingId = receipts.get(posts[0].request_id).conversation_id;
    await select('Режим сна'); await page.getByText('Старайтесь придерживаться постоянного времени сна.', { exact: true }).waitFor();
    chats.get(pendingId).turns[0].status = 'completed'; chats.get(pendingId).turns[0].assistant = 'Фоновый ответ';
    await page.clock.fastForward(3001); await page.getByText('Ответ в другом диалоге готов. Он доступен в истории.', { exact: true }).waitFor();
    assert.equal(await page.locator('.asa-ai-title').textContent(), 'Режим сна'); assert.equal(posts.length, 1);

    // A late POST cannot navigate away from the history selection made while it was in flight.
    reset(); holdPost = true; await open(); await prepare('Долгий запрос'); await send(); await until(() => held);
    await select('Режим сна'); await page.getByText('Старайтесь придерживаться постоянного времени сна.', { exact: true }).waitFor();
    release(); await page.getByText('Сообщение сохранено в другом диалоге. Откройте его в истории.', { exact: true }).waitFor();
    assert.equal(await page.locator('.asa-ai-title').textContent(), 'Режим сна');

    // A stale history GET cannot overwrite a newer selection.
    reset(); holdGet = firstId; await open(); await select('Подготовка к тренировке'); await until(() => held);
    await select('Режим сна'); await page.getByText('Старайтесь придерживаться постоянного времени сна.', { exact: true }).waitFor();
    release(); await page.clock.fastForward(3001); assert.equal(await page.locator('.asa-ai-title').textContent(), 'Режим сна');

    // Provider changes revoke consent; disabled configuration still allows server history.
    reset(); await open(); await prepare(); provider = 'Anthropic'; await history();
    await page.locator('.asa-ai-brand').filter({ hasText: 'Anthropic' }).waitFor(); assert.equal(await page.getByRole('checkbox').isChecked(), false);
    ready = false; await page.getByRole('button', { name: 'Обновить историю' }).click();
    await page.locator('.asa-ai-history-item').filter({ hasText: 'Режим сна' }).click();
    await page.getByText('Старайтесь придерживаться постоянного времени сна.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('textbox').isDisabled(), true);

    // Length, quota reset display, and access guard.
    reset(); await open(); await prepare('я'.repeat(2001));
    assert.equal(await page.getByRole('button', { name: 'Отправить сообщение', exact: true }).isDisabled(), true);
    await page.getByRole('textbox').fill('😀'.repeat(2000)); assert.equal(await page.locator('#asa-ai-count').textContent(), '2000 / 2000');
    remaining = 0; await history(); await page.getByText(/Лимит исчерпан. Сброс/).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Отправить сообщение', exact: true }).isDisabled(), true);
    denied = true; await page.reload(); await page.getByRole('alert').filter({ hasText: 'Нет доступа' }).waitFor();
    assert.equal(await page.getByRole('textbox').isDisabled(), true);
    assert.equal(await page.getByRole('link', { name: 'Проверить возраст в профиле' }).getAttribute('href'), '/profile');

    denied = 401; await page.reload();
    await page.getByRole('alert').filter({ hasText: 'Откройте приложение заново из Telegram.' }).waitFor();
    assert.equal(await page.getByText('Missing X-Init-Data header', { exact: true }).count(), 0);
    assert.equal(await page.getByRole('textbox').isDisabled(), true);

    // Server 409 is definitive, while 410 ends replay without creating a new request.
    reset(); rejectPost = 409; await open(); await prepare(); await send();
    await page.getByText('В диалоге уже 100 сообщений. Начни новый.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Проверить отправку' }).count(), 0);
    reset(); mode = 'lost'; await open(); await prepare(); await send();
    await page.getByRole('button', { name: 'Проверить отправку' }).waitFor(); rejectPost = 410;
    await page.getByRole('button', { name: 'Проверить отправку' }).click();
    await page.getByText('Диалог удалён. Начни новый диалог.', { exact: true }).waitFor();
    assert.deepEqual(posts[0], posts[1]); assert.equal(await page.getByRole('button', { name: 'Проверить отправку' }).count(), 0);

    // Delete requires confirmation, exposes pending conflict, and removes only the confirmed chat.
    reset(); await open(); await history();
    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('button', { name: 'Удалить диалог: Режим сна', exact: true }).click(); assert.ok(chats.has(secondId));
    deleteConflict = true; page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Удалить диалог: Режим сна', exact: true }).click();
    await page.getByText('Дождись ответа, прежде чем удалить диалог', { exact: true }).waitFor(); assert.ok(chats.has(secondId));
    deleteConflict = false; page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Удалить диалог: Режим сна', exact: true }).click();
    await page.getByText('Диалог удалён из ASA.', { exact: true }).waitFor(); assert.ok(!chats.has(secondId));

    // Short viewport, long plain text, and narrow screens retain the composer above the nav.
    reset(); chats.get(firstId).turns[0].assistant = 'длинноеслово'.repeat(250);
    await page.setViewportSize({ width: 320, height: 400 }); await open(); await select('Подготовка к тренировке');
    await page.locator('.asa-ai-reply p').waitFor(); await layout();
    assert.ok((await page.locator('.asa-ai-transcript').boundingBox()).height >= 70);
    await page.screenshot({ path: path.join(out, 'short-320.png') });

    // Route unmount cancels polling and a late POST cannot change the remounted page.
    reset(); mode = 'pending'; await open(); await prepare(); await send(); await page.getByText('Готовим ответ...', { exact: true }).waitFor();
    await leaveChat();
    const readCount = reads.length; await page.clock.fastForward(6500); assert.equal(reads.length, readCount);
    reset(); holdPost = true; await open(); await prepare(); await send(); await until(() => held);
    await leaveChat();
    release(); await page.getByRole('link', { name: 'ASA AI', exact: true }).click();
    await page.getByText('С чего начнём?', { exact: true }).waitFor();
    assert.equal(await page.locator('.asa-ai-turn').count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: layouts 320/390/1280, lost/wrong receipt, pending reload/polling, failed retry, selection/unmount races, consent/provider, disabled history, limits/403/409/410, delete, copy, plain text, no storage.');
    console.log(`Screenshots: ${out}`);
  } finally {
    await browser?.close();
    await server?.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
