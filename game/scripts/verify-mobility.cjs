const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const layout = require('./measurement-layout.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(os.tmpdir(), 'asa-mobility-verification');
fs.mkdirSync(out, { recursive: true });
let browser;

(async () => {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  page.setDefaultTimeout(15000);
  // A generated test pattern exercises Chromium's decoder without external media.
  const fixture = Buffer.from(await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 180;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(20);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const chunks = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const done = new Promise(resolve => { recorder.onstop = resolve; });
    recorder.start();
    for (let frame = 0; frame < 12; frame++) {
      ctx.fillStyle = '#36bc68'; ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#f4d055'; ctx.fillRect(frame * 12, 20, 40, 140);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    recorder.stop(); await done;
    stream.getTracks().forEach(track => track.stop());
    return [...new Uint8Array(await new Blob(chunks).arrayBuffer())];
  }));
  assert.ok(fixture.length > 200);
  await page.addInitScript(() => {
    sessionStorage.setItem('tg_init_data', 'offline-fixture');
    window.mobilityBlobs = new Set();
    const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = blob => { const url = create(blob); window.mobilityBlobs.add(url); return url; };
    URL.revokeObjectURL = url => { window.mobilityBlobs.delete(url); revoke(url); };
  });
  const errors = [], saves = [], videoKeys = [];
  let failSave = false, failHistory = false, failCatalogue = false, videoMode = 'ok', unavailable = false;
  const history = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin !== new URL(base).origin) return route.fulfill({ body: '' });
    if (!p.startsWith('/api/')) return route.continue();
    const reply = json => route.fulfill({ json });
    if (p === '/api/me') return reply({ tg_id: 1, profile_name: 'Атлет', age: 25 });
    if (p.endsWith('/access')) return reply({ today: '2026-10-18', min_age: 0 });
    if (p.endsWith('/mobility/videos')) {
      if (failCatalogue) return route.fulfill({ status: 503, json: { detail: 'Список недоступен' } });
      return reply(Object.fromEntries(['ankle', 'thoracic', 'shoulder', 'hip', 'flexion'].map(key => [key, !unavailable])));
    }
    if (p.includes('/mobility/video/')) {
      assert.equal(req.headers()['x-init-data'], 'offline-fixture');
      videoKeys.push(p.split('/').pop());
      if (videoMode === 'http-error') return route.fulfill({ status: 503, json: { detail: 'Видео временно недоступно' } });
      if (videoMode === 'json') return reply({ ok: true });
      return route.fulfill({ contentType: 'video/webm', body: videoMode === 'decode-error' ? Buffer.from('invalid-media') : fixture });
    }
    if (p.endsWith('/mobility/history')) return failHistory ? route.fulfill({ status: 503, json: { detail: 'История недоступна' } }) : reply(history);
    if (p.endsWith('/mobility') && req.method() === 'POST') {
      saves.push(req.postDataJSON());
      if (failSave) { failSave = false; return route.fulfill({ status: 503, json: { detail: 'Сохранение недоступно' } }); }
      await new Promise(resolve => setTimeout(resolve, 150));
      history.unshift({ date: '2026-10-18', score_100: 57.1, category: 'Результат теста' });
      return reply({ ok: true, total: 12, score_100: 57.1, category: 'Результат теста', asymmetry: true });
    }
    if (req.method() !== 'GET') throw new Error('Unexpected write: ' + p);
    return reply([]);
  });
  const go = async () => {
    await page.goto(base + '/mobility');
    await page.locator('.mobility-test').first().waitFor();
    await page.locator('.asa-session-splash').waitFor({ state: 'hidden' });
    await page.getByText('Проверяем видео...', { exact: true }).first().waitFor({ state: 'hidden' });
  };
  const tab = name => page.locator('.state-tabs').getByRole('button', { name, exact: true }).click();
  const first = () => page.locator('.mobility-test').first();
  const verifyPlayback = async (video = page.locator('video').first()) => {
    await video.evaluate(video => video.readyState >= 2 ? Promise.resolve() : new Promise(resolve => video.addEventListener('loadeddata', resolve, { once: true })));
    assert.equal(await video.evaluate(async video => {
      video.muted = true; await video.play();
      await new Promise(resolve => video.requestVideoFrameCallback(resolve));
      const canvas = document.createElement('canvas'); canvas.width = 1; canvas.height = 1;
      const ctx = canvas.getContext('2d'); ctx.drawImage(video, 0, 0, 1, 1);
      const pixel = ctx.getImageData(0, 0, 1, 1).data;
      video.pause();
      return video.videoWidth === 320 && pixel[1] > 100;
    }), true, 'decoded video renders a nonblank frame');
  };

  await go();
  assert.equal(await page.locator('.mobility-test').count(), 5);
  assert.equal(await page.locator('.mobility-tests select').count(), 7);
  await page.getByRole('button', { name: 'Получить результат', exact: true }).click();
  assert.equal(saves.length, 0);
  await page.locator('.mobility-test h3').first().click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await layout(page);
    await page.locator('.main-content').evaluate(el => { el.scrollTop = 0; });
    await page.screenshot({ path: path.join(out, `entry-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await first().getByRole('button', { name: 'Видео-инструкция', exact: true }).click();
  await verifyPlayback();
  const link = first().getByRole('link', { name: 'Открыть видео: Голеностоп' });
  assert.match(await link.getAttribute('href'), /^blob:/);
  assert.equal(await link.getAttribute('href'), await first().locator('video').getAttribute('src'));
  const popupReady = page.waitForEvent('popup');
  await link.click(); const popup = await popupReady; await popup.close();
  const count = videoKeys.length;
  await first().getByRole('button', { name: 'Скрыть видео' }).click();
  assert.equal(await page.locator('video').count(), 0);
  await first().getByRole('button', { name: 'Видео-инструкция', exact: true }).click();
  await verifyPlayback();
  assert.equal(videoKeys.length, count, 'reopening reuses the authenticated media');
  for (const group of (await page.locator('.mobility-test').all()).slice(1)) {
    await group.getByRole('button', { name: 'Видео-инструкция', exact: true }).click();
    await group.locator('video').waitFor();
    await verifyPlayback(group.locator('video'));
  }
  assert.deepEqual(videoKeys, ['ankle', 'thoracic', 'shoulder', 'hip', 'flexion']);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 }); await layout(page);
    await page.locator('.main-content').evaluate(el => { el.scrollTop = 0; });
    await page.screenshot({ path: path.join(out, `video-${width}.png`), fullPage: true });
  }
  await tab('История');
  assert.equal(await page.evaluate(() => window.mobilityBlobs.size), 0, 'media URLs released on unmount');
  await tab('Запись');
  for (const mode of ['http-error', 'json', 'decode-error']) {
    videoMode = mode;
    await first().getByRole('button', { name: /Видео-инструкция|Повторить загрузку видео/, exact: true }).click();
    await first().getByRole('alert').waitFor();
    videoMode = 'ok';
    await first().getByRole('button', { name: 'Повторить загрузку видео', exact: true }).click();
    await verifyPlayback();
    await tab('История'); await tab('Запись');
  }
  unavailable = true; await go();
  assert.equal(await page.getByText('Видео пока не добавлено', { exact: true }).count(), 5);
  assert.equal(await page.getByRole('button', { name: 'Видео-инструкция', exact: true }).count(), 0);
  unavailable = false; failCatalogue = true; await go();
  await page.getByRole('alert').filter({ hasText: 'Список недоступен' }).waitFor();
  await first().getByRole('button', { name: 'Видео-инструкция', exact: true }).click(); await verifyPlayback();
  failCatalogue = false;
  await page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
  await page.getByRole('alert').waitFor({ state: 'hidden' });
  for (const select of await page.locator('.mobility-tests select').all()) await select.selectOption('2');
  await page.locator('[name=ankle_score]').selectOption('0');
  failSave = true;
  await page.getByRole('button', { name: 'Получить результат', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Сохранение недоступно' }).waitFor();
  assert.equal(await page.locator('[name=ankle_score]').inputValue(), '0');
  await page.getByRole('button', { name: 'Получить результат', exact: true }).evaluate(button => { button.click(); button.click(); });
  await page.getByRole('status').filter({ hasText: 'Тест сохранён' }).waitFor();
  assert.equal(saves.length, 2, 'one failed request and one successful request; no duplicate save');
  assert.equal(saves[1].ankle_score, 0);
  assert.equal(Object.keys(saves[1]).length, 7);
  assert.equal(await page.locator('.mobility-breakdown > div').count(), 7);
  assert.equal(await page.evaluate(() => window.mobilityBlobs.size), 0);
  await layout(page);
  await page.screenshot({ path: path.join(out, 'saved.png'), fullPage: true });
  await tab('История'); await page.locator('.health-record').waitFor(); await layout(page);
  await tab('Динамика'); await page.locator('.state-plot svg').waitFor(); await layout(page);
  await go(); failHistory = true; await go(); await tab('История');
  await page.getByRole('alert').filter({ hasText: 'История недоступна' }).waitFor();
  failHistory = false;
  await page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
  await page.locator('.health-record').waitFor();
  await tab('Запись');
  await page.getByRole('button', { name: 'Тело и сила', exact: true }).click();
  await page.waitForURL('**/functions/body');
  assert.deepEqual(errors, []);
  console.log('PASS: five original media keys, decoded playback, separate-open link, retry/error/missing states, URL cleanup, seven scores, save/reload/history/trend, duplicate-submit lock, mobile/desktop bounds. All API/media traffic mocked. Screenshots: ' + out);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
