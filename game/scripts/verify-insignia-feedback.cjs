/* Isolated reward components, real Cases flow, mocked shell snapshots and local-only API fixtures. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const { build } = require('esbuild');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, '.visual-check/insignia-feedback');
const prize = { ok: true, prize_key: 'xp_125', prize_tier: 'rare', prize_label: '125 XP', prize_emoji: '', coins_gained: 0, xp_gained: 125, coins_total: 73 };
const ranks = [{ name: 'Старт', xp_required: 0 }, { name: 'Атлет', xp_required: 100 }, { name: 'Мастер', xp_required: 200 }];
const failures = [];
let browser, server, origin;

async function run(name, test, options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: options.reduced ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const errors = [], requests = [];
  let response = prize, held, heldModule;
  await page.addInitScript(() => {
    window.__audio = { created: 0, notes: [], vibrations: [] };
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
    window.AudioContext = class {
      constructor() { window.__audio.created++; this.state = 'running'; this.currentTime = 0; this.destination = {}; }
      createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
      createOscillator() {
        const frequency = param();
        return { frequency, connect() {}, disconnect() {}, start() { window.__audio.notes.push(frequency.value); }, stop() { this.onended?.(); } };
      }
      resume() { return Promise.resolve(); }
    };
    Object.defineProperty(navigator, 'vibrate', { value: value => { window.__audio.vibrations.push(value); return true; } });
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/insignia-feedback-harness.js' && options.preReact) { heldModule = route; return; }
    if (!url.pathname.startsWith('/api/')) return route.continue();
    requests.push([route.request().method(), url.pathname]);
    if (url.pathname === '/api/ranks') return route.fulfill({ json: ranks });
    if (url.pathname === '/api/cases/status') return route.fulfill({ json: { can_open_daily: true, daily_opened: false, pity_counter: 0 } });
    if (url.pathname === '/api/cases/open') {
      if (options.hold) { held = route; return; }
      return route.fulfill({ json: response });
    }
    throw new Error('Unmocked API: ' + url.pathname);
  });
  try {
    await page.goto(origin, options.preReact ? {waitUntil:'commit'} : undefined);
    if (options.preReact) {
      await page.locator('#asa-startup').waitFor();
      assert.equal(await page.locator('#root').innerHTML(),'');
      assert.equal(await page.locator('.asa-loading__logo').evaluate(el=>el.clientWidth),120);
      assert.equal(await page.locator('.asa-loading__indicator').evaluate(el=>el.clientWidth),120);
      assert.equal(await page.locator('#asa-startup').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(3, 5, 7)');
      assert.equal(await page.locator('.asa-loading__wordmark').evaluate(el=>getComputedStyle(el).fontFamily),'"Russo One", sans-serif');
      await page.screenshot({path:path.join(OUT,'pre-react-390.png')});
      while (!heldModule) await new Promise(resolve=>setTimeout(resolve,10));
      options.preReact = false;
      await heldModule.continue();
    }
    await page.getByRole('button', { name: /Ежедневный сундук/ }).waitFor();
    await page.waitForFunction(() => window.__fixture);
    if (!name.startsWith('startup')) await page.locator('.asa-session-splash').waitFor({state:'detached'});
    const patch = async values => {
      await page.evaluate(value => window.__fixture.patch(value), values);
      await page.waitForTimeout(60);
    };
    const confirm = async (xpGained, extra = {}) => page.evaluate(award => window.__fixture.confirm(award),
      {id:String(Math.random()),playerId:1,source:'question',xpGained,...extra});
    await test({ page, requests, patch, confirm, respond: value => { response = value; }, release: async value => {
      await page.waitForFunction(() => document.querySelector('.prize-dialog'));
      while (!held) await new Promise(resolve => setTimeout(resolve, 10));
      await held.fulfill({ json: value });
    } });
    assert.deepEqual(errors, [], 'browser errors');
    assert.ok(requests.every(([method, url]) => method === 'GET' || url === '/api/cases/open'), 'no client-side player writes');
    console.log('PASS: ' + name);
  } catch (error) {
    failures.push(name + ': ' + error.stack + '\nBrowser: ' + errors.join('; '));
    console.error('FAIL: ' + name + ': ' + error.message + '; ' + errors.join('; '));
    await page.screenshot({ path: path.join(OUT, 'failure-' + name.replace(/[^a-z0-9]+/gi, '-') + '.png'), fullPage: true, timeout: 2000 }).catch(() => {});
  } finally { await context.close(); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const built = await build({
    stdin: { contents: `
      import React, {useLayoutEffect, useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import {BrowserRouter} from 'react-router-dom';
      import './src/sport.css';
      import './src/app.css';
      import './src/insignia.css';
      import Cases from './src/pages/Cases';
      import BrandLoading from './src/components/BrandLoading';
      import InsigniaFeedback, {SoundSetting} from './src/components/InsigniaFeedback';
      import {finishBootstrap} from './src/bootstrap';
      import {playInsigniaSound} from './src/lib/insigniaSound';
      import {confirmInsigniaAward} from './src/lib/insigniaFeedback';
      const listeners = new Set();
      let snapshot = {user: {tg_id: 1, total_xp: 10, coins: 73, current_rank: 'Старт'}, error: null};
      window.__fixture = {snapshot: () => snapshot, subscribe: f => {listeners.add(f); return () => listeners.delete(f)},
        patch: value => {snapshot = {...snapshot, ...value, user: value.user === null ? null : {...snapshot.user, ...value.user}}; listeners.forEach(f => f())},
        sound: playInsigniaSound, confirm: confirmInsigniaAward};
      function Harness() {
        const [feedback, setFeedback] = useState(true);
        const [loading, setLoading] = useState(false);
        window.__fixture.mount = setFeedback;
        window.__fixture.loading = setLoading;
        useLayoutEffect(finishBootstrap, []);
        return <div className="app app-sport"><main className="main-content" style={{padding:16}}>
          <SoundSetting/><button type="button" className="btn" id="action">Подтвердить</button>
          {loading ? <BrandLoading/> : <Cases/>}{feedback && <InsigniaFeedback/>}
        </main></div>;
      }
      createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><Harness/></BrowserRouter></React.StrictMode>);
    `, loader: 'tsx', resolveDir: ROOT },
    plugins: [{ name: 'mock-shell-only', setup(build) {
      build.onLoad({ filter: /[\\/]ShellPlayer\.tsx$/ }, () => ({ loader: 'tsx', resolveDir: ROOT,
        contents: `import {useSyncExternalStore} from 'react'; export function useShellPlayer(){return useSyncExternalStore(window.__fixture.subscribe, window.__fixture.snapshot);}` }));
    } }],
    bundle: true, write: false, outfile: 'insignia-feedback-harness.js', format: 'iife', jsx: 'automatic', loader: {'.woff2':'dataurl'},
    define: { 'import.meta.env.VITE_API_BASE': '""' }, logLevel: 'silent',
  });
  const js = built.outputFiles.find(file => file.path.endsWith('.js')).text;
  const css = built.outputFiles.find(file => file.path.endsWith('.css')).text;
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    .replace(/<script type="module"[^>]*><\/script>/, '<link rel="stylesheet" href="/insignia-feedback-harness.css"><script src="/insignia-feedback-harness.js"></script>');
  server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const isJs = pathname === '/insignia-feedback-harness.js', isCss = pathname === '/insignia-feedback-harness.css';
    const asset = path.resolve(ROOT, 'public', '.' + pathname);
    if (/^\/src\/assets\/fonts\/[a-z0-9-]+\.woff2$/.test(pathname)) {
      res.writeHead(200,{'Content-Type':'font/woff2'});
      return res.end(fs.readFileSync(path.join(ROOT,pathname)));
    }
    if (!isJs && !isCss && asset.startsWith(path.join(ROOT, 'public') + path.sep) && fs.existsSync(asset) && fs.statSync(asset).isFile()) {
      res.writeHead(200, { 'Content-Type': asset.endsWith('.png') ? 'image/png' : asset.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream' });
      return res.end(fs.readFileSync(asset));
    }
    res.writeHead(200, { 'Content-Type': isJs ? 'application/javascript' : isCss ? 'text/css' : 'text/html' });
    res.end(isJs ? js : isCss ? css : html);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true });
  await run('startup nonblocking once per session and gesture audio', async ({page, requests}) => {
    assert.equal(await page.locator('#asa-startup').count(), 0);
    assert.equal(await page.locator('.asa-session-splash').count(), 1);
    assert.ok(requests.some(([, url]) => url === '/api/cases/status'));
    assert.equal(await page.locator('.asa-session-splash').evaluate(el => getComputedStyle(el).pointerEvents), 'none');
    assert.equal(await page.evaluate(() => window.__audio.created), 0);
    await page.evaluate(() => window.__fixture.sound('win'));
    assert.equal(await page.evaluate(() => window.__audio.vibrations.length), 0);
    await page.screenshot({ path: path.join(OUT, 'startup-390.png') });
    await page.locator('.asa-session-splash').waitFor({ state: 'detached', timeout: 2200 });
    assert.ok(await page.evaluate(() => performance.now()) < 2600);
    await page.locator('#action').click();
    assert.equal(await page.evaluate(() => window.__audio.created), 1);
    await page.evaluate(() => window.__fixture.sound('coin'));
    assert.deepEqual(await page.evaluate(() => window.__audio.vibrations), [20]);
    await page.getByRole('switch', {name:'Звук'}).uncheck();
    const muted = await page.evaluate(() => [window.__audio.notes.length, window.__audio.vibrations.length]);
    await page.evaluate(() => window.__fixture.sound('error'));
    assert.deepEqual(await page.evaluate(() => [window.__audio.notes.length, window.__audio.vibrations.length]), muted);
    assert.equal(await page.evaluate(() => localStorage.getItem('asa.insignia.sound')), 'false');
    await page.reload();
    await page.locator('#action').waitFor();
    assert.equal(await page.locator('.asa-session-splash').count(), 0);
    assert.equal(await page.getByRole('switch', {name:'Звук'}).isChecked(), false);
  }, {preReact:true});
  await run('authoritative seven second reel and finite rare confetti', async ({page, requests}) => {
    await page.getByRole('button', {name:/Ежедневный сундук/}).click();
    await page.locator('.loot-track').waitFor();
    const started = Date.now();
    assert.equal(await page.locator('.loot-track').evaluate(el => getComputedStyle(el).transitionDuration), '6.8s');
    assert.equal(await page.locator('.loot-winner').getAttribute('data-prize-key'), prize.prize_key);
    assert.equal(await page.locator('.loot-item[data-prize-key]').count(), 1);
    await page.waitForTimeout(900);
    await page.screenshot({path:path.join(OUT,'reel-390.png')});
    await page.locator('.prize-result').waitFor({timeout:8000});
    assert.ok(Date.now() - started >= 6500 && Date.now() - started < 7800);
    assert.equal(await page.locator('.prize-result h3').innerText(), prize.prize_label);
    assert.equal(await page.locator('.prize-confetti i').count(), 32);
    assert.equal(requests.filter(([method])=>method==='POST').length, 1);
    await page.screenshot({path:path.join(OUT,'result-390.png')});
    await page.locator('.prize-confetti').waitFor({state:'detached',timeout:3000});
    assert.ok(await page.evaluate(() => window.__audio.notes.filter(note=>note===1400).length) > 5);
    assert.equal(await page.evaluate(() => window.__audio.notes.filter(note=>note===1046).length), 1);
  });
  await run('no presentation before response and double skip single reveal', async ({page, release, requests}) => {
    await page.getByRole('button', {name:/Ежедневный сундук/}).evaluate(el=>{el.click();el.click()});
    await page.getByText('Получаем результат…').waitFor();
    assert.equal(await page.locator('.loot-track,.prize-result,.prize-confetti').count(), 0);
    assert.equal(await page.getByRole('button',{name:'Закрыть',exact:true}).isDisabled(), true);
    await release(prize);
    await page.locator('.loot-track').waitFor();
    await page.getByRole('button',{name:'Показать результат'}).evaluate(el=>{el.click();el.click()});
    await page.locator('.prize-result').waitFor();
    assert.equal(await page.locator('.prize-confetti i').count(),32);
    assert.equal(requests.filter(([method])=>method==='POST').length,1);
    await page.waitForTimeout(350);
    assert.equal(await page.locator('.prize-result h3').innerText(),prize.prize_label);
  }, {hold:true});
  await run('reduced motion and outer close skip', async ({page, respond}) => {
    await page.getByRole('button',{name:/Ежедневный сундук/}).click();
    await page.locator('.prize-result').waitFor({timeout:1000});
    assert.equal(await page.locator('.loot-track,.prize-confetti').count(),0);
    assert.equal(await page.evaluate(()=>window.__audio.notes.filter(note=>note===1046).length),1);
    await page.getByRole('button',{name:'Отлично'}).click();
    await page.emulateMedia({reducedMotion:'no-preference'});
    respond({...prize,prize_tier:'common'});
    await page.getByRole('button',{name:/Ежедневный сундук/}).click();
    await page.locator('.loot-track').waitFor();
    await page.getByRole('button',{name:'Закрыть',exact:true}).click();
    await page.locator('.prize-result').waitFor();
    assert.equal(await page.locator('.prize-confetti').count(),0);
    assert.equal(await page.evaluate(()=>window.__audio.notes.filter(note=>note===1046).length),2);
  }, {reduced:true});
  await run('snapshot deltas corrections and promotion dedup', async ({page, patch, confirm}) => {
    await page.waitForTimeout(150);
    assert.equal(await page.locator('.insignia-xp-float,.prize-overlay--rank').count(),0);
    await page.locator('#action').click();
    await confirm(25);
    await patch({user:{total_xp:35}});
    assert.equal(await page.locator('.insignia-xp-float').innerText(),'+25 XP');
    await patch({user:{total_xp:35}});
    await page.locator('.insignia-xp-float').waitFor({state:'detached',timeout:1400});
    await patch({user:{total_xp:40}});
    assert.equal(await page.locator('.insignia-xp-float').count(),0,'no recent unconsumed pointer');
    await page.locator('#action').click();
    await confirm(25);
    await patch({user:{total_xp:20}});
    await patch({user:{total_xp:45}});
    assert.equal(await page.locator('.insignia-xp-float').count(),0,'no float for rebound');
    await confirm(55);
    await patch({user:{total_xp:100,current_rank:'Атлет'}});
    await page.locator('.prize-overlay--rank').waitFor();
    assert.equal(await page.locator('.insignia-rank-reward h3').innerText(),'Атлет');
    assert.doesNotMatch(await page.locator('.insignia-rank-reward').innerText(),/кристалл/);
    await page.waitForTimeout(700);
    await page.screenshot({path:path.join(OUT,'rank-390.png')});
    await page.getByRole('button',{name:'Отлично'}).click();
    await patch({user:{total_xp:70,current_rank:'Старт'}});
    await patch({user:{total_xp:100,current_rank:'Атлет'}});
    assert.equal(await page.locator('.prize-overlay--rank').count(),0);
    await page.evaluate(()=>window.__fixture.mount(false));
    await page.evaluate(()=>window.__fixture.mount(true));
    await page.waitForTimeout(150);
    assert.equal(await page.locator('.prize-overlay--rank').count(),0,'no initial promotion after remount');
    await patch({user:{tg_id:2,total_xp:250,current_rank:'Мастер'}});
    assert.equal(await page.locator('.prize-overlay--rank').count(),0,'no cross-account celebration');
  });
  await run('unconfirmed rank changes and delayed rank stay quiet', async ({page, patch, confirm}) => {
    await page.waitForTimeout(150);
    await patch({user:{total_xp:100,current_rank:'Атлет'}});
    assert.equal(await page.locator('.prize-overlay--rank,.insignia-xp-float').count(),0,'passive XP/rank refresh');
    await confirm(100);
    await patch({user:{current_rank:'Мастер'}});
    assert.equal(await page.locator('.prize-overlay--rank').count(),0,'rank-only/config change without XP');
    await patch({user:{tg_id:2,total_xp:10,current_rank:'Старт'}});
    await confirm(100,{playerId:2});
    await patch({user:{total_xp:110}});
    await patch({user:{current_rank:'Атлет'}});
    assert.equal(await page.locator('.prize-overlay--rank').count(),0,'conservative delayed-rank behavior');
  });
  await run('owned reward presentation defers rank and suppresses float', async ({page, patch, confirm}) => {
    await page.waitForTimeout(150);
    await page.getByRole('button',{name:/Ежедневный сундук/}).click();
    await page.locator('.loot-track').waitFor();
    await confirm(90,{ownPresentation:true,source:'case'});
    await patch({user:{total_xp:100,current_rank:'Атлет'}});
    assert.equal(await page.locator('.prize-overlay--rank,.insignia-xp-float').count(),0);
    await page.getByRole('button',{name:'Показать результат'}).click();
    await page.locator('.prize-result').waitFor();
    assert.equal(await page.locator('[aria-modal="true"]').count(),1);
    await page.getByRole('button',{name:'Отлично'}).click();
    await page.locator('.prize-overlay--rank').waitFor();
    assert.equal(await page.locator('[aria-modal="true"]').count(),1);
  });
  await run('responsive loading reel result and rank', async ({page, patch, confirm}) => {
    for (const width of [320,360,390,430,768]) {
      await page.setViewportSize({width,height:844});
      await page.evaluate(()=>window.__fixture.loading(true));
      await page.locator('#root .asa-loading__wordmark').waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
      await page.evaluate(()=>window.__fixture.loading(false));
      await page.getByRole('button',{name:/Ежедневный сундук/}).click();
      await page.locator('.loot-track').waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
      await page.getByRole('button',{name:'Показать результат'}).click();
      await page.locator('.prize-result').waitFor();
      const boxes = await page.locator('.prize-result,.prize-icon-button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,right:r.right,height:r.height}}));
      assert.ok(boxes.every(box=>box.x>=0 && box.right<=width && box.height>=44));
      await page.screenshot({path:path.join(OUT,`result-${width}.png`)});
      await page.getByRole('button',{name:'Отлично'}).click();
    }
    await page.setViewportSize({width:320,height:640});
    await confirm(90);
    await patch({user:{total_xp:100,current_rank:'Атлет'}});
    await page.locator('.prize-overlay--rank').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.waitForTimeout(700);
    await page.screenshot({path:path.join(OUT,'rank-320.png')});
  });
  await browser.close(); browser = null;
  await new Promise(resolve=>server.close(resolve)); server = null;
  if (failures.length) throw new Error(failures.join('\n\n'));
  console.log('8 scoped browser scenarios passed. Screenshots: ' + OUT);
})().catch(async error=>{
  console.error(error);
  await browser?.close();
  server?.close();
  process.exitCode=1;
});
