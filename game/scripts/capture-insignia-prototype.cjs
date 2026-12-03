// Render the supplied reference offline. No demo interactions reach real APIs.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const root = path.resolve(__dirname, '../../../codex-handoff');
const out = path.resolve(__dirname, '../.visual-check/insignia/reference');
const origin = 'http://127.0.0.1:18889';
let browser;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 1050 } });
  await page.addInitScript(() => {
    window.__resources = {
      'https://unpkg.com/react@18.3.1/umd/react.production.min.js': '/react.js',
      'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js': '/react-dom.js',
    };
  });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const name = decodeURIComponent(url.pathname).slice(1) || 'ASA GAME Prototype v8.dc.html';
    const runtime = name === 'react.js' ? '../node_modules/react/umd/react.production.min.js' : name === 'react-dom.js' ? '../node_modules/react-dom/umd/react-dom.production.min.js' : null;
    const file = runtime ? path.resolve(__dirname, runtime) : path.resolve(root, name);
    if (!runtime && !file.startsWith(root + path.sep)) return route.abort();
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ path: file, contentType: types[path.extname(file)] || 'text/plain' });
  });
  page.on('pageerror', error => console.error(error.message));
  await page.goto(origin);
  const aside = page.locator('aside');
  await aside.getByRole('button', { name: 'Главная', exact: true }).waitFor();
  await page.waitForTimeout(2200);
  for (const [key, name] of [['home','Главная'],['functions','Функции'],['play','Играть'],['shop','Магазин'],['ai','ASA AI'],['profile','Профиль'],['leaderboard','Рейтинг'],['routine','Рутина'],['career','Путь игрока']]) {
    await aside.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(800);
    const phone = page.locator('div').filter({ has: page.locator('header') });
    const inner = await page.locator('div').evaluateAll(nodes => nodes.findIndex(el => el.style.borderRadius === '46px'));
    if (inner < 0) throw new Error('Reference viewport not found');
    await page.locator('div').nth(inner).screenshot({ path: path.join(out, key + '.png') });
  }
  await browser.close();
  console.log('Reference captures: ' + out);
})().catch(async error => { console.error(error); await browser?.close(); process.exitCode = 1; });
