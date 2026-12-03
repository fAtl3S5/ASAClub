import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// Real Web Audio regression checks against the four shipped recordings. No bot/backend requests.
// PLAYWRIGHT_MODULE_PATH and CHROME_PATH can point to a bundled runtime/browser.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const server = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)),
  configFile: false, envFile: false, optimizeDeps: { noDiscovery: true, include: [] },
  server: { host: '127.0.0.1', port: 0, hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH,
    args: ['--autoplay-policy=user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const failures = [];
  const fileRequests = [];
  let failFile = '', holdFile = '', releaseDownload = null, downloadHeld = null;
  page.on('pageerror', error => failures.push(error.message));
  await page.route('**/audio/club/**', async route => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    fileRequests.push(name);
    if (name === holdFile) {
      await new Promise(resolve => { releaseDownload = resolve; downloadHeld?.(); });
      holdFile = '';
    }
    if (name === failFile) return route.fulfill({ status: 503, body: 'offline fixture' });
    return route.continue();
  });
  await page.addInitScript(() => {
    const NativeAudioContext = window.AudioContext;
    const nativeConnect = AudioNode.prototype.connect;
    window.audioContexts = [];
    window.decodedDurations = [];
    window.startedBuffers = [];
    const nativeStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.startedBuffers.push(this.buffer?.duration ?? 0);
      return nativeStart.apply(this, args);
    };
    window.AudioContext = class extends NativeAudioContext {
      constructor(...args) {
        super(...args);
        this.testMeter = this.createAnalyser();
        this.testMeter.fftSize = 1024;
        nativeConnect.call(this.testMeter, this.destination);
        window.audioContexts.push(this);
      }
      async decodeAudioData(bytes) {
        const buffer = await super.decodeAudioData(bytes);
        window.decodedDurations.push(buffer.duration);
        return buffer;
      }
    };
    AudioNode.prototype.connect = function (destination, ...args) {
      // Meter the actual destination signal, including master mute and independent preview output.
      return nativeConnect.call(this, destination === this.context.destination && this.context.testMeter
        ? this.context.testMeter : destination, ...args);
    };
    localStorage.setItem('hk-sound-prefs', JSON.stringify({ sfx: false, arena: false, music: false, volume: 0 }));
  });
  const base = server.resolvedUrls.local[0];
  await page.route('**/audio-preview-test', route => route.fulfill({ contentType: 'text/html', body: `
    <html><body><button id="h">Horn</button><button id="o">Organ</button><button id="r">Rock</button>
    <button id="c">Chant</button><button id="stop">Stop</button><button id="goal">Match goal</button>
    <script type="module">
      window.hk = await import('/src/components/HockeySound.ts');
      for (const id of ['h', 'o', 'r', 'c']) document.getElementById(id).onclick = async () => {
        window.result = await hk.clubJinglePreview.play(id);
      };
      document.getElementById('stop').onclick = () => hk.clubJinglePreview.stop();
      document.getElementById('goal').onclick = () => hk.clubGoalJingle('h');
    </script></body></html>` }));
  await page.goto(`${base}audio-preview-test`);
  await page.waitForFunction(() => !!window.hk);
  assert.equal(await page.evaluate(() => window.audioContexts.length), 0, 'no sound context before interaction');
  assert.equal(fileRequests.length, 0, 'no recording downloads on app import');
  await page.evaluate(() => window.hk.clubJinglePreview.preload());
  await page.waitForFunction(() => performance.getEntriesByType('resource').filter(entry => entry.name.includes('/audio/club/')).length === 4);
  assert.equal(await page.evaluate(() => window.audioContexts.length), 0, 'appearance prefetch does not activate sound');
  const preferences = await page.evaluate(() => localStorage.getItem('hk-sound-prefs'));
  const peak = () => page.evaluate(async () => {
    let value = 0;
    for (let i = 0; i < 20; i += 1) {
      for (const context of window.audioContexts) {
        const samples = new Float32Array(context.testMeter.fftSize);
        context.testMeter.getFloatTimeDomainData(samples);
        for (const sample of samples) value = Math.max(value, Math.abs(sample));
      }
      await new Promise(resolve => setTimeout(resolve, 16));
    }
    return value;
  });
  const play = async id => {
    await page.evaluate(() => { window.result = null; });
    await page.locator(`#${id}`).tap();
    await page.waitForFunction(() => window.result !== null);
    const result = await page.evaluate(() => window.result);
    assert.equal(result.ok, true, JSON.stringify(result));
    return result;
  };
  const stop = async () => { await page.locator('#stop').tap(); await page.waitForTimeout(100); };
  for (const code of ['h', 'o', 'r', 'c']) {
    const result = await play(code);
    assert.equal(result.durationMs, await page.evaluate(() => Math.ceil(window.decodedDurations.at(-1) * 1000)), 'duration comes from decoded recording');
    const signal = await peak();
    assert.ok(signal > 0.002, `${code}: real output audible with saved arena off / volume zero`);
    assert.ok(signal < 0.99, `${code}: recording preview does not clip`);
    await stop();
    assert.equal(await peak(), 0, `${code}: stop silences every scheduled note`);
  }
  assert.equal(fileRequests.length, 4, 'all previews reuse prefetched bytes');
  assert.deepEqual([...fileRequests].sort(), ['chant-v2.mp3', 'horn-v3.mp3', 'organ-v3.mp3', 'rock-v2.mp3'],
    'new horn/organ recordings bypass old shared-fanfare cache while rock and crowd keep their versions');
  assert.equal(await page.evaluate(() => window.decodedDurations.length), 4, 'one decode per recording');
  assert.equal(await page.evaluate(() => localStorage.getItem('hk-sound-prefs')), preferences, 'preview preserves game sound settings');
  await page.locator('#goal').tap();
  assert.equal(await peak(), 0, 'automatic match goal still follows mute');
  console.log('PASS all four previews produce audio, stop cancels future notes, match mute and saved preferences preserved');

  await page.evaluate(async () => { await window.audioContexts[0].suspend(); });
  await play('r');
  assert.ok(await peak() > 0.002, 'a real tap resumes a suspended context');
  await play('c');
  await play('o');
  assert.equal(await page.evaluate(() => window.hk.soundDebug().preview), 'o');
  await stop();
  assert.equal(await peak(), 0, 'replacement preview leaves no overlapping old audio');
  assert.equal(fileRequests.length, 4, 'repeated playback reuses cached recordings');
  assert.equal(await page.evaluate(() => window.decodedDurations.length), 4, 'repeated playback reuses decoded buffers');

  await page.evaluate(async () => {
    const context = window.audioContexts[0];
    await context.suspend();
    window.resumeOriginal = context.resume.bind(context);
    context.resume = () => new Promise(resolve => { window.releaseResume = resolve; });
    window.pendingPreview = window.hk.clubJinglePreview.play('h');
    window.hk.clubJinglePreview.stop();
    await window.resumeOriginal();
    window.releaseResume();
    window.cancelledResult = await window.pendingPreview;
    context.resume = window.resumeOriginal;
  });
  assert.equal(await page.evaluate(() => window.cancelledResult.cancelled), true, 'late resume cannot start a cancelled preview');
  assert.equal(await peak(), 0);
  await play('h');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(100);
  assert.equal(await peak(), 0, 'backgrounding immediately stops preview');
  assert.equal(await page.evaluate(() => window.hk.soundDebug().preview), null);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await peak(), 0, 'returning to page does not replay sample');
  console.log('PASS suspended-context resume, rapid replacement, delayed-start cancellation and hidden-page cleanup');

  await page.evaluate(async () => {
    const context = window.audioContexts[0];
    await context.suspend();
    context.resume = () => Promise.reject(new Error('browser-blocked'));
  });
  await page.evaluate(() => { window.result = null; });
  await page.locator('#h').tap();
  await page.waitForFunction(() => window.result !== null);
  const blocked = await page.evaluate(() => window.result);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.error, 'blocked playback returns an actionable error instead of claiming success');
  assert.equal(await peak(), 0);
  assert.equal(await page.evaluate(() => window.hk.soundDebug().preview), null);
  assert.deepEqual(failures, []);
  console.log('PASS blocked playback returns an error; no JavaScript errors');

  const reload = async () => {
    await page.reload();
    await page.waitForFunction(() => !!window.hk);
  };
  const hold = name => {
    holdFile = name;
    return new Promise(resolve => { downloadHeld = resolve; });
  };
  failFile = 'horn-v3.mp3';
  await reload();
  await page.locator('#h').tap();
  await page.waitForFunction(() => !!window.result);
  const unavailable = await page.evaluate(() => window.result);
  assert.equal(unavailable.ok, false);
  assert.match(unavailable.error, /загрузить запись/);
  assert.equal(await peak(), 0, 'failed download is silent');
  failFile = '';
  await play('h');
  assert.ok(await peak() > 0.002, 'retry recovers after transient download failure');
  await stop();

  await reload();
  let held = hold('organ-v3.mp3');
  await page.locator('#o').tap();
  await held;
  await stop();
  releaseDownload();
  await page.waitForFunction(() => !!window.result);
  assert.equal(await page.evaluate(() => window.result.cancelled), true, 'stop cancels an in-flight download start');
  assert.equal(await peak(), 0);

  await reload();
  await page.locator('#stop').tap(); // real gesture; no sound
  await page.evaluate(() => window.hk.soundPrefs.set({ arena: true, volume: 0.8 }));
  held = hold('horn-v3.mp3');
  await page.locator('#goal').tap();
  await held;
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  releaseDownload();
  await page.waitForFunction(() => window.decodedDurations.length === 1);
  assert.equal(await peak(), 0, 'goal downloaded after leaving page is never replayed on return');
  await page.locator('#goal').tap();
  assert.ok(await peak() > 0.002, 'automatic goal uses recording when game sound is enabled');
  await page.evaluate(() => window.hk.soundPrefs.set({ arena: false }));
  await page.waitForTimeout(100);
  assert.equal(await peak(), 0, 'muting arena stops a playing goal recording');

  await reload();
  await page.locator('#stop').tap();
  await page.evaluate(() => window.hk.soundPrefs.set({ arena: true, volume: 0.8 }));
  held = hold('horn-v3.mp3');
  await page.locator('#goal').tap();
  await held;
  await page.evaluate(() => window.hk.soundPrefs.set({ volume: 0 }));
  releaseDownload();
  await page.waitForFunction(() => window.decodedDurations.length === 1);
  assert.equal(await peak(), 0, 'goal checks current mute after asynchronous download');
  assert.deepEqual(failures, []);
  console.log('PASS file failure/retry, cancelled fetch, automatic-goal recording, current mute and visibility checks');

  await reload();
  await page.locator('#stop').tap();
  await page.evaluate(() => window.hk.soundPrefs.set({ arena: true, volume: 0.8 }));
  held = hold('horn-v3.mp3');
  await page.locator('#goal').tap();
  await held;
  await page.waitForFunction(() => window.startedBuffers.length === 1, null, { timeout: 2500 });
  assert.ok(await peak() > 0.002, 'slow download falls back to an audible horn promptly');
  assert.equal(await page.evaluate(() => window.startedBuffers[0]), 2, 'fallback is the existing short synthesised horn');
  await page.waitForTimeout(1800);
  assert.equal(await peak(), 0, 'fallback finishes before delayed recording arrives');
  releaseDownload();
  await page.waitForFunction(() => window.decodedDurations.length === 1);
  assert.equal(await peak(), 0, 'late MP3 never plays after fallback');
  assert.equal(await page.evaluate(() => window.startedBuffers.length), 1, 'only one celebration source was started');
  await page.locator('#goal').tap();
  assert.ok(await peak() > 0.002, 'next goal uses the now-cached recording');
  assert.equal(await page.evaluate(() => window.startedBuffers.length), 2);
  assert.ok(await page.evaluate(() => window.startedBuffers[1] > 3), 'next source is the full recording');
  await page.waitForTimeout(1400);
  assert.equal(await page.evaluate(() => window.startedBuffers.length), 2, 'successful sample cancels its fallback timer');
  await page.evaluate(() => window.hk.soundPrefs.set({ arena: false }));
  assert.deepEqual(failures, []);
  console.log('PASS slow automatic load plays one prompt fallback; late recording stays silent and the next goal reuses cache');
} finally {
  await browser?.close();
  await server.close();
}
