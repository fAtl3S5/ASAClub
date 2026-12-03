/* Local-only startup checks. No backend, Telegram, or other external traffic escapes. */
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));

function gate() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function telegramStub() {
  window.__tgCalls = [];
  window.__tgEvents = {};
  const record = (name, value) => window.__tgCalls.push([name, value]);
  window.Telegram = { WebApp: {
    initData: 'synthetic-sdk-data', viewportStableHeight: 620,
    safeAreaInset: { top: 20, bottom: 12 }, contentSafeAreaInset: { top: 32 },
    isVersionAtLeast: () => true,
    setHeaderColor: value => record('header', value),
    setBackgroundColor: value => record('background', value),
    setBottomBarColor: value => record('bottom', value),
    ready: () => record('ready', !!document.getElementById('asa-startup')),
    expand: () => record('expand'), disableVerticalSwipes: () => record('swipes'),
    onEvent: (name, callback) => { window.__tgEvents[name] = callback; },
  } };
}

(async () => {
  const frontend = path.resolve(__dirname, '..');
  const { createServer } = await import('vite');
  const server = await createServer({ root: frontend, server: { host: '127.0.0.1', port: 0, hmr: false, open: false } });
  let browser;
  const results = [];
  const cleanupGates = [];
  const output = await fs.mkdtemp(path.join(os.tmpdir(), 'asa-startup-'));
  try {
    await server.listen();
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    browser = await chromium.launch({ headless: true });

    async function scenario(options = {}) {
      cleanupGates.push(options.moduleGate, options.sdkGate);
      const context = await browser.newContext({ viewport: { width: options.width || 390, height: 844 }, reducedMotion: options.reduced ? 'reduce' : 'no-preference', javaScriptEnabled: options.javascript !== false, serviceWorkers: 'block' });
      const page = await context.newPage();
      const api = [];
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.hostname === 'telegram.org' && url.pathname.endsWith('/telegram-web-app.js')) {
          if (options.sdkGate) await options.sdkGate.promise;
          if (options.sdk) return route.fulfill({ contentType: 'text/javascript', body: `(${telegramStub.toString()})();${options.sdkSuffix || ''}` });
          return route.abort('blockedbyclient');
        }
        if (url.origin !== origin) return route.abort('blockedbyclient');
        if (url.pathname.startsWith('/api/') || ['fetch', 'xhr'].includes(request.resourceType())) {
          api.push({ url: url.pathname, auth: request.headers()['x-init-data'] });
          return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Local startup fixture' }) });
        }
        if (url.pathname === '/src/main.tsx') {
          if (options.moduleGate) await options.moduleGate.promise;
          if (options.failModule) { options.failModule = false; return route.abort('failed'); }
          if (options.throwModule) return route.fulfill({ contentType: 'text/javascript', body: 'throw new Error("Synthetic module evaluation failure")' });
        }
        // Only same-origin static assets and navigation can reach the local Vite server.
        return route.continue();
      });
      if (options.seed) await context.addInitScript(value => {
        sessionStorage.setItem('tg_init_data', value);
        localStorage.setItem('tg_init_data', value);
      }, options.seed);
      await page.clock.install();
      await page.goto(`${origin}/home#tgWebAppData=${options.hash === undefined ? encodeURIComponent('synthetic-hash-data') : options.hash}`, { waitUntil: 'commit' });
      return { context, page, api, errors };
    }

    async function inspectSplash(page, width, name) {
      await page.locator('#asa-startup').waitFor({ state: 'visible' });
      await page.waitForFunction(() => document.querySelector('.asa-loading__logo').naturalWidth > 0);
      assert.equal(await page.locator('#root').innerHTML(), '');
      assert.equal(await page.locator('.asa-loading__logo').getAttribute('src'), '/brand/atlant-plate.svg');
      assert.equal(await page.locator('.asa-loading__logo').getAttribute('alt'), '');
      assert.equal(await page.locator('.asa-loading__wordmark').innerText(), 'ASA GAME');
      assert.equal(await page.locator('.asa-loading__logo').evaluate(el => el.clientWidth), 104);
      assert.equal(await page.locator('.asa-loading__rink').count(), 0, 'Legacy puck animation removed');
      assert.equal(await page.locator('.asa-loading__indicator').getAttribute('aria-hidden'), 'true');
      assert.equal(await page.locator('.asa-loading__indicator').evaluate(el => el.clientHeight), 3);
      assert.doesNotMatch(await page.locator('#asa-startup').innerText(), /\d+\s*%/);
      assert.equal(await page.locator('[role="progressbar"]').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const boxes = await page.locator('#asa-startup > img, #asa-startup > div, #asa-startup > .asa-loading__wordmark, #asa-startup[data-state="recovery"] > p, #asa-startup > button:visible').evaluateAll(elements => elements.map(element => {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, right: rect.right, top: rect.top, bottom: rect.bottom };
      }));
      for (let i = 0; i < boxes.length; i++) {
        assert.ok(boxes[i].x >= 0 && boxes[i].right <= width, 'Splash content fits viewport');
        if (i) assert.ok(boxes[i].top >= boxes[i - 1].bottom, 'Splash rows do not overlap');
      }
      await page.screenshot({ path: path.join(output, `${name}.png`), animations: 'disabled' });
    }

    async function committed(test) {
      await test.page.locator('#root .app').waitFor({ state: 'visible', timeout: 45000 });
      assert.equal(await test.page.locator('#asa-startup').count(), 0, 'HTML splash removed on first commit');
      await test.page.clock.fastForward(15000);
      assert.equal(await test.page.locator('#asa-startup-retry').count(), 0, 'Recovery cannot reappear after commit');
      assert.equal(test.errors.length, 0, test.errors.join('\n'));
    }

    for (const width of [320, 390, 1280]) {
      const moduleGate = gate();
      const test = await scenario({ width, moduleGate });
      await inspectSplash(test.page, width, `pre-react-${width}`);
      assert.equal(await test.page.locator('.asa-loading__indicator').evaluate(el => getComputedStyle(el, '::after').animationName), 'asa-initial-progress');
      const movement = await test.page.locator('.asa-loading__indicator').evaluate(el => {
        const animation = el.getAnimations({ subtree: true })[0];
        animation.pause();
        animation.currentTime = 300;
        const start = getComputedStyle(el, '::after').transform;
        animation.currentTime = 1300;
        const end = getComputedStyle(el, '::after').transform;
        animation.play();
        return { start, end };
      });
      assert.notEqual(movement.start, movement.end, 'Light indicator animates');
      assert.equal(await test.page.locator('#asa-startup-retry').isVisible(), false);
      assert.equal(await test.page.evaluate(() => sessionStorage.getItem('tg_init_data')), 'synthetic-hash-data');
      moduleGate.resolve();
      await committed(test);
      await test.page.locator('#root .main-content [role="alert"]').waitFor();
      assert.equal(new URL(test.page.url()).pathname, '/home', 'Home entry route');
      await test.page.screenshot({ path: path.join(output, `committed-${width}.png`) });
      assert.ok(test.api.length > 0, 'API traffic was intercepted');
      assert.ok(test.api.every(request => request.auth === 'synthetic-hash-data'), 'Hash auth survives SDK failure');
      await test.context.close();
      results.push(`PASS ${width}px: visible HTML before module; blocked SDK; commit cleanup; hash auth`);
    }

    {
      const moduleGate = gate();
      const test = await scenario({ moduleGate, reduced: true, width: 320 });
      await inspectSplash(test.page, 320, 'reduced-motion');
      assert.equal(await test.page.locator('.asa-loading__indicator').evaluate(element => getComputedStyle(element, '::after').animationName), 'none');
      assert.equal(await test.page.locator('.asa-loading__logo').evaluate(element => getComputedStyle(element).animationName), 'none');
      await test.page.clock.fastForward(12050);
      assert.equal(await test.page.locator('#asa-startup-retry').isVisible(), true);
      await inspectSplash(test.page, 320, 'long-load-retry');
      assert.match(await test.page.locator('#asa-startup-status').innerText(), /больше времени/);
      moduleGate.resolve();
      await committed(test);
      await test.context.close();
      results.push('PASS reduced motion; 12-second virtual timeout; no invented progress; later commit cleanup');
    }

    for (const mode of ['module-network', 'offline']) {
      const moduleGate = mode === 'offline' ? gate() : undefined;
      const test = await scenario({ failModule: mode === 'module-network', moduleGate });
      if (mode === 'offline') {
        await test.page.locator('#asa-startup').waitFor();
        await test.context.setOffline(true);
      }
      await test.page.locator('#asa-startup-retry').waitFor({ state: 'visible' });
      assert.equal(await test.page.locator('#asa-startup').getAttribute('data-state'), 'recovery');
      assert.equal(await test.page.locator('.asa-loading__indicator').evaluate(el => getComputedStyle(el, '::after').animationName), 'none', 'Recovery stops loading motion');
      await test.page.screenshot({ path: path.join(output, `${mode}-retry.png`) });
      if (mode === 'offline') await test.context.setOffline(false);
      moduleGate?.resolve();
      await Promise.all([
        test.page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
        test.page.getByRole('button', { name: 'Попробовать снова' }).click(),
      ]);
      await committed(test);
      await test.context.close();
      results.push(`PASS ${mode}: branded fallback and working retry`);
    }

    {
      const test = await scenario({ throwModule: true });
      await test.page.locator('#asa-startup-retry').waitFor({ state: 'visible' });
      assert.equal(await test.page.locator('#asa-startup').isVisible(), true);
      assert.ok(test.errors.some(error => error.includes('Synthetic module')));
      await test.context.close();
      results.push('PASS module evaluation failure keeps branded fallback');
    }

    for (const late of [false, true]) {
      const moduleGate = gate();
      const sdkGate = gate();
      const test = await scenario({ moduleGate, sdkGate, sdk: true });
      await test.page.locator('#asa-startup').waitFor();
      if (late) { moduleGate.resolve(); await committed(test); }
      sdkGate.resolve();
      await test.page.waitForFunction(() => window.__tgCalls?.some(call => call[0] === 'ready'));
      const calls = await test.page.evaluate(() => window.__tgCalls);
      for (const name of ['header', 'background', 'bottom']) assert.deepEqual(calls.find(call => call[0] === name), [name, '#0b0b0c']);
      assert.deepEqual(calls.find(call => call[0] === 'ready'), ['ready', !late]);
      assert.equal(await test.page.evaluate(() => localStorage.getItem('tg_init_data')), 'synthetic-sdk-data');
      await test.page.evaluate(() => {
        window.Telegram.WebApp.viewportStableHeight = 700;
        window.Telegram.WebApp.contentSafeAreaInset = { top: 46, bottom: 24 };
        window.__tgEvents.viewportChanged();
        window.__tgEvents.contentSafeAreaChanged();
      });
      assert.deepEqual(await test.page.evaluate(() => ['--tg-vh', '--tg-safe-top', '--tg-safe-bottom'].map(key => document.documentElement.style.getPropertyValue(key))), ['700px', '46px', '24px']);
      if (!late) { moduleGate.resolve(); await committed(test); }
      await test.context.close();
      results.push(`PASS ${late ? 'late' : 'early'} SDK: ready handover, native colors, auth cache, viewport and safe-area events`);
    }

    {
      const test = await scenario({ sdk: true, sdkSuffix: 'window.Telegram.WebApp.setHeaderColor = () => { throw new Error("Old client"); };', hash: '%broken', seed: 'synthetic-cached-data' });
      await committed(test);
      assert.ok(await test.page.evaluate(() => window.__tgCalls.some(call => call[0] === 'ready')));
      await test.context.close();
      const cached = await scenario({ hash: '%broken', seed: 'synthetic-cached-data' });
      await committed(cached);
      assert.ok(cached.api.length > 0 && cached.api.every(request => request.auth === 'synthetic-cached-data'));
      await cached.context.close();
      results.push('PASS throwing native method isolation; malformed hash preserves stored auth fallback');
    }

    {
      const test = await scenario({ javascript: false, width: 320 });
      await test.page.locator('noscript a').waitFor({ state: 'visible' });
      assert.equal(await test.page.locator('#asa-startup-status').isVisible(), false);
      const copy = await test.page.locator('noscript p').boundingBox();
      const link = await test.page.locator('noscript a').boundingBox();
      assert.ok(link.y >= copy.y + copy.height, 'Noscript refresh link does not overlap instructions');
      await test.page.screenshot({ path: path.join(output, 'noscript.png') });
      await test.context.close();
      results.push('PASS noscript branded instructions and refresh link');
    }
    console.log(results.join('\n'));
    console.log(`Screenshots: ${output}`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    cleanupGates.forEach(item => item?.resolve());
    await browser?.close();
    await server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
