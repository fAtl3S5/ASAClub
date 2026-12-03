/* Mock-only browser regression suite. No app server, backend, .env, or Telegram credentials. */
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { mkdir } = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');

async function main() {
  const { createServer } = await import('vite');
  const { default: react } = await import('@vitejs/plugin-react');
  const root = path.resolve(__dirname, '..');
  const artifacts = path.join(os.tmpdir(), 'asa-media-store');
  await mkdir(artifacts, { recursive: true });
  const fixtureId = path.join(root, '__media_fixture.jsx').replaceAll('\\', '/');
  const fixture = `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter, Routes, Route } from 'react-router-dom';
    import Books from '/src/pages/Books.tsx';
    import Films from '/src/pages/Films.tsx';
    import Navigation from '/src/components/Navigation.tsx';
    import '/src/app.css';
    import '/src/sport.css';
    const kind = new URLSearchParams(location.search).get('kind') || 'books';
    createRoot(document.getElementById('root')).render(<React.StrictMode>
      <MemoryRouter initialEntries={['/' + kind]}><div className="app app-sport">
        <main className="main-content"><Routes><Route path="/books" element={<Books />} />
          <Route path="/films" element={<Films />} />
          <Route path="*" element={<h1>Тестовая страница магазина</h1>} /></Routes></main>
        <Navigation /></div></MemoryRouter></React.StrictMode>);
  `;
  const server = await createServer({ root, configFile: false, envFile: false,
    cacheDir: path.join(artifacts, `vite-cache-${process.pid}`),
    plugins: [{ name: 'isolated-media-fixture',
      resolveId(id) { if (id === '/__media_fixture.jsx') return fixtureId; },
      load(id) { if (id === fixtureId) return fixture; },
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (req.url.startsWith('/api/')) { res.statusCode = 503; res.end('Mock interception required'); return; }
          if (!req.url.startsWith('/__media_test')) { next(); return; }
          const html = await server.transformIndexHtml(req.url, '<!doctype html><html lang="ru"><head><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Media fixture</title></head><body><div id="root"></div><script type="module" src="/__media_fixture.jsx"></script></body></html>');
          res.setHeader('Content-Type', 'text/html'); res.end(html);
        });
      },
    }, react()],
    optimizeDeps: { entries: [], include: ['react', 'react-dom/client', 'react-router-dom', 'lucide-react'] },
    define: { 'import.meta.env.VITE_API_BASE': '""' },
    server: { host: '127.0.0.1', port: 5199, strictPort: false, hmr: false },
  });
  let browser;
  let groups = 0;
  const pass = name => { groups++; console.log(`PASS ${name}`); };
  try {
    await server.listen();
    const base = server.resolvedUrls.local[0];
    const origin = new URL(base).origin;
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 320, height: 740 }, serviceWorkers: 'block' });
    const errors = [], escapedRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    let state;
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    const reset = (kind, overrides = {}) => {
      state = { kind, coins: 200, calls: { list: 0, me: 0, buy: 0, send: 0 },
        listFail: false, meFail: false, buyFail: false, ambiguous: false, sendFail: false, sendFalse: false,
        refreshFail: false, readDelay: 40, actionDelay: 220,
        items: [
          { id: 1, title: kind === 'books' ? 'Сила привычки' : 'За пределами результата', price_coins: 15.5, owned: false, has_audio: true, description: kind === 'films' ? 'История команды: подготовка, решающий сезон и путь к общей цели.' : undefined },
          { id: 2, title: kind === 'books' ? 'Психология победы' : 'Игра продолжается', price_coins: 50, owned: true, has_audio: false, description: kind === 'films' ? 'Спортивный документальный фильм о стойкости и выборе.' : undefined },
          { id: 3, title: 'Восстановление и развитие: практические материалы для спортсменов', price_coins: 70, owned: false, has_audio: true, description: kind === 'films' ? 'Подготовка и восстановление.\nНовый взгляд на привычный тренировочный процесс.' : undefined },
          { id: 4, title: 'Сверхдлинноенеразрывноеназваниедляпроверкиадаптивности', price_coins: 1200, owned: false, has_audio: false, description: kind === 'films' ? 'Оченьдлинноенеразрывноеописаниематериала' : undefined },
        ], ...overrides };
    };
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== origin) { escapedRequests.push(url.origin); await route.abort(); return; }
      if (!url.pathname.startsWith('/api/')) { await route.continue(); return; }
      const current = state;
      const json = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
      if (url.pathname === '/api/me' && req.method() === 'GET') {
        current.calls.me++; await delay(current.readDelay);
        return current.meFail ? json({ detail: 'Баланс недоступен' }, 503) : json({ coins: current.coins });
      }
      if (url.pathname === `/api/${current.kind}` && req.method() === 'GET') {
        current.calls.list++; await delay(current.readDelay);
        return current.listFail ? json({ detail: 'Каталог недоступен' }, 503) : json(current.items);
      }
      const buy = url.pathname.match(/^\/api\/(books|films)\/buy\/(\d+)$/);
      if (buy && req.method() === 'POST') {
        assert.equal(buy[1], current.kind); current.calls.buy++; await delay(current.actionDelay);
        if (current.buyFail) return json({ detail: 'Недостаточно монет на сервере' }, 400);
        const item = current.items.find(item => item.id === Number(buy[2]));
        assert.ok(item && !item.owned, 'duplicate purchase reached mock');
        item.owned = true;
        current.coins = 181.25; // Not local subtraction or the buy response: a separate wallet change occurred.
        if (current.refreshFail) { current.meFail = true; current.listFail = true; }
        if (current.ambiguous) return route.abort('connectionreset');
        return json({ ok: true, price_paid: item.price_coins, coins_left: 184.5 });
      }
      const send = url.pathname.match(/^\/api\/(books|films)\/(\d+)\/send$/);
      if (send && req.method() === 'POST') {
        assert.equal(send[1], current.kind); current.calls.send++; await delay(current.actionDelay);
        assert.ok(current.items.find(item => item.id === Number(send[2]))?.owned);
        if (current.sendFail) return json({ detail: 'Файл временно недоступен' }, 502);
        return json({ ok: true, sent: !current.sendFalse });
      }
      escapedRequests.push(`${req.method()} ${url.pathname}`); await route.abort();
    });
    const visit = async (kind, overrides) => {
      reset(kind, overrides);
      await page.goto(`${base}__media_test?kind=${kind}`, { waitUntil: 'networkidle' });
    };
    const card = id => page.locator(`[data-item-id="${id}"]`);
    const twice = locator => locator.evaluate(node => { node.focus(); node.click(); node.click(); });
    const ready = () => page.waitForFunction(() => document.querySelector('.media-results')?.getAttribute('aria-busy') === 'false');
    const checkLayout = async () => {
      const problems = await page.evaluate(() => {
        const problems = [];
        for (const node of document.querySelectorAll('.media-store, .media-store article, .media-store h3, .media-store button, .media-confirm[open], .media-confirm[open] button')) {
          const r = node.getBoundingClientRect();
          if (r.left < -1 || r.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1) problems.push(node.className || node.tagName);
        }
        return problems;
      });
      assert.deepEqual(problems, [], 'horizontal overflow or clipped text');
      assert.equal(await page.locator('.media-item .media-item').count(), 0);
      assert.ok(await page.locator('.media-item').evaluateAll(items => items.every(item => parseFloat(getComputedStyle(item).borderRadius) <= 8)));
    };

    for (const kind of ['books', 'films']) {
      await visit(kind);
      await ready();
      assert.equal(await page.locator('.media-item').count(), 4);
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: width > 600 ? 900 : 740 });
        await checkLayout();
        await page.screenshot({ path: path.join(artifacts, `${kind}-${width}.png`) });
        if (width === 320) {
          await card(4).scrollIntoViewIfNeeded();
          await checkLayout();
          await page.screenshot({ path: path.join(artifacts, `${kind}-320-bottom.png`) });
          await page.locator('.main-content').evaluate(node => { node.scrollTop = 0; });
        }
      }
      assert.ok(await page.locator('.media-brand').evaluate(img => img.complete && img.naturalWidth > 0));
      assert.equal(await page.getByRole('navigation').getByRole('link').count(), 5);
      await page.getByRole('button', { name: /Моя библиотека/ }).click();
      assert.equal(await page.locator('.media-item').count(), 1);
      assert.equal(await page.getByRole('button', { name: /^Купить:/ }).count(), 0);
      await page.getByRole('button', { name: /^Каталог/ }).click();
      if (kind === 'books') {
        await page.getByRole('checkbox', { name: 'С аудио' }).check();
        assert.equal(await page.locator('.media-item').count(), 2);
        await page.getByRole('checkbox', { name: 'С аудио' }).uncheck();
      }
      await page.getByRole('searchbox').fill('несуществующее');
      await page.getByRole('heading', { name: 'Ничего не найдено' }).waitFor();
      await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
      assert.equal(await page.locator('.media-item').count(), 4);
      pass(`${kind}: catalog/library/search/audio, 320/390/1280 layouts and assets`);

      await page.setViewportSize({ width: 320, height: 740 });
      const opener = card(1).getByRole('button');
      await twice(opener);
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      assert.equal(state.calls.buy, 0, 'opening confirmation must not buy');
      assert.equal(await page.getByRole('button', { name: 'Отмена', exact: true }).evaluate(node => node === document.activeElement), true);
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab');
        assert.ok(await dialog.evaluate(node => node.contains(document.activeElement)));
      }
      await checkLayout();
      await page.screenshot({ path: path.join(artifacts, `${kind}-confirm-320.png`) });
      await page.keyboard.press('Escape');
      assert.equal(await dialog.count(), 0);
      assert.ok(await opener.evaluate(node => node === document.activeElement));
      await opener.click();
      await page.getByRole('button', { name: 'Отмена', exact: true }).click();
      assert.equal(state.calls.buy, 0);
      pass(`${kind}: confirmation, cancel, Escape, focus trap/restore`);

      await opener.click();
      const before = { ...state.calls };
      await twice(dialog.getByRole('button', { name: /^Купить за/ }));
      await page.keyboard.press('Escape');
      assert.equal(await dialog.count(), 1, 'pending payment stays visible');
      await dialog.waitFor({ state: 'hidden' });
      await page.getByRole('status').filter({ hasText: 'Покупка подтверждена' }).waitFor();
      assert.ok(await card(1).getByRole('button').evaluate(node => node === document.activeElement));
      assert.equal(state.calls.buy, 1);
      assert.equal(state.calls.me, before.me + 1);
      assert.equal(state.calls.list, before.list + 1);
      assert.equal(state.calls.send, 0, 'purchase must not imply send or repeat bot delivery');
      assert.match(await page.locator('.media-wallet').innerText(), /181,25/);
      assert.equal(await card(1).getByRole('button', { name: /^(Читать|Смотреть):/ }).count(), 1);
      await twice(card(1).getByRole('button'));
      await page.getByRole('status').filter({ hasText: 'сервер подтвердил отправку' }).waitFor();
      assert.equal(state.calls.send, 1);
      pass(`${kind}: singleflight purchase/send, server balance refetch, honest notices`);

      state.sendFail = true;
      await card(2).getByRole('button').click();
      await page.getByRole('alert').filter({ hasText: 'Не удалось отправить' }).waitFor();
      assert.equal(await page.getByRole('status').filter({ hasText: 'сервер подтвердил отправку' }).count(), 0);
      state.sendFail = false; state.sendFalse = true;
      await card(2).getByRole('button').click();
      await page.getByRole('alert').filter({ hasText: 'Сервер не подтвердил отправку' }).waitFor();
      state.sendFalse = false;
      await card(2).getByRole('button').click();
      await page.getByRole('status').filter({ hasText: 'сервер подтвердил отправку' }).waitFor();
      pass(`${kind}: delivery failure and negative sent flag, explicit retry`);

      await visit(kind, { coins: 2 });
      await card(1).getByRole('button').click();
      assert.equal(await dialog.getByRole('button', { name: /^Купить за/ }).isDisabled(), true);
      await dialog.getByText('Не хватает 13,5 ₳').waitFor();
      await page.keyboard.press('Escape');
      assert.equal(state.calls.buy, 0);
      await visit(kind, { buyFail: true });
      await card(1).getByRole('button').click();
      await dialog.getByRole('button', { name: /^Купить за/ }).click();
      await dialog.waitFor({ state: 'hidden' });
      await page.getByRole('alert').filter({ hasText: 'Недостаточно монет на сервере' }).waitFor();
      assert.equal(await card(1).getByRole('button', { name: /^Купить:/ }).count(), 1);
      assert.equal(await page.getByRole('status').filter({ hasText: 'Покупка подтверждена' }).count(), 0);
      assert.equal(state.calls.buy, 1);
      pass(`${kind}: insufficient balance and server rejection, no false ownership`);

      await visit(kind, { ambiguous: true });
      await card(1).getByRole('button').click();
      await dialog.getByRole('button', { name: /^Купить за/ }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(state.calls.buy, 1);
      assert.equal(await card(1).getByRole('button', { name: /^(Читать|Смотреть):/ }).count(), 1);
      assert.match(await page.locator('.media-wallet').innerText(), /181,25/);
      pass(`${kind}: lost purchase response reconciles server ownership without retry`);

      await visit(kind, { refreshFail: true });
      await card(1).getByRole('button').click();
      await dialog.getByRole('button', { name: /^Купить за/ }).click();
      await dialog.waitFor({ state: 'hidden' });
      await page.getByRole('status').filter({ hasText: 'Покупка подтверждена' }).waitFor();
      await page.getByRole('alert').filter({ hasText: 'Баланс не обновлён' }).waitFor();
      assert.equal(await card(1).getByRole('button', { name: /^(Читать|Смотреть):/ }).count(), 1);
      assert.equal(await card(3).getByRole('button').isDisabled(), true);
      state.meFail = false; state.listFail = false;
      await page.getByRole('button', { name: 'Повторить загрузку' }).click();
      await ready();
      assert.equal(await card(3).getByRole('button').isDisabled(), false);
      assert.equal(state.calls.buy, 1);
      pass(`${kind}: refresh failure preserves confirmed purchase, blocks further spend`);

      await visit(kind, { listFail: true });
      await page.getByRole('alert').filter({ hasText: 'Каталог не обновлён' }).waitFor();
      assert.equal(await page.getByRole('heading', { name: 'Каталог пополняется' }).count(), 0);
      state.listFail = false;
      await page.getByRole('button', { name: 'Повторить загрузку' }).click();
      await ready();
      await visit(kind, { meFail: true });
      assert.equal(await page.locator('.media-item').count(), 4);
      assert.equal(await card(1).getByRole('button').isDisabled(), true);
      assert.equal(await card(2).getByRole('button').isDisabled(), false);
      await visit(kind, { items: [] });
      await page.getByRole('heading', { name: 'Каталог пополняется' }).waitFor();
      await page.getByRole('button', { name: /Моя библиотека/ }).click();
      await page.getByRole('heading', { name: 'В библиотеке пока пусто' }).waitFor();
      await page.getByRole('button', { name: 'Открыть каталог' }).click();
      await page.getByRole('heading', { name: 'Каталог пополняется' }).waitFor();
      pass(`${kind}: catalog/balance failure, retry, empty catalog/library`);

      await visit(kind, { actionDelay: 700 });
      await card(1).getByRole('button').click();
      const reads = state.calls.me;
      await dialog.getByRole('button', { name: /^Купить за/ }).click();
      // Simulate an external route transition while the native dialog makes the page inert.
      await page.getByRole('link', { name: 'Назад в магазин' }).evaluate(node => node.click());
      await page.getByRole('heading', { name: 'Тестовая страница магазина' }).waitFor();
      await delay(800);
      assert.equal(state.calls.buy, 1);
      assert.equal(state.calls.me, reads, 'unmounted page must not initiate a refetch');
      assert.equal(await dialog.count(), 0);
      pass(`${kind}: unmount during purchase cleans modal and ignores late result`);
    }

    await page.emulateMedia({ reducedMotion: 'reduce' });
    reset('books', { readDelay: 1500 });
    await page.goto(`${base}__media_test?kind=books`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('status').filter({ hasText: 'Загружаем книги' }).waitFor();
    assert.equal(await page.locator('.media-state .media-spin').evaluate(node => getComputedStyle(node).animationName), 'none');
    await page.getByRole('link', { name: 'Назад в магазин' }).click();
    await page.getByRole('heading', { name: 'Тестовая страница магазина' }).waitFor();
    await delay(1600);
    assert.equal(await page.locator('.media-item').count(), 0);
    pass('reduced motion, loading, unmount with pending reads');
    assert.deepEqual(errors, []);
    assert.deepEqual(escapedRequests, [], 'unexpected/remote request was blocked');
    console.log(`${groups} groups passed. Screenshots: ${artifacts}`);
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
