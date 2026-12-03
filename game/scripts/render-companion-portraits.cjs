const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local render only');
const keys = ['hockey_robot','polar_bear','cyber_husky','snow_owl','arctic_fox','goalie_penguin','orbit_drone','northern_lynx'];
const variants = ['base', ...['neon','royal','crimson','solar','glacier','graphite'].map(v=>'pet_skin_'+v), ...['visor','medal','captain','scarf','headset','jetpack'].map(v=>'pet_accessory_'+v)];
const out = path.join(__dirname, '../public/art/companions/v2');
let browser;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  browser = await chromium.launch(); const page = await browser.newPage();
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(base).origin || url.pathname.startsWith('/api/')) return route.abort();
    if (url.pathname === '/portrait-render') return route.fulfill({ contentType:'text/html', body:'<!doctype html><html><body></body></html>' });
    return route.continue();
  });
  await page.goto(base + '/portrait-render');
  await page.evaluate(async () => {
    const { default: runtime } = await import('/@react-refresh');
    runtime.injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {}; window.$RefreshSig$ = () => type => type;
    window.__vite_plugin_react_preamble_installed__ = true;
  });
  for (const key of keys) {
    for (const variant of variants) {
      if (process.env.ONLY_VARIANT && process.env.ONLY_VARIANT !== variant) continue;
      const data = await page.evaluate(async ({ key, variant }) => (await import('/scripts/companion-portraits.ts')).portrait(key, variant), { key, variant });
      fs.writeFileSync(path.join(out, `${key}-${variant}.webp`), Buffer.from(data.image.split(',')[1], 'base64'));
    }
    console.log('Rendered ' + key);
  }
  for (const variant of ['titanium','aurora','champion','carbon','porcelain','pulse'].map(v=>'pet_bowl_'+v)) {
    if (process.env.ONLY_VARIANT && process.env.ONLY_VARIANT !== variant) continue;
    const data = await page.evaluate(async variant => (await import('/scripts/companion-portraits.ts')).portrait('hockey_robot', variant), variant);
    fs.writeFileSync(path.join(out, variant + '.webp'), Buffer.from(data.image.split(',')[1], 'base64'));
  }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
