/* Generates lightweight product pictures from the exact game meshes. Run with the Vite dev server running. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
async function main() {
  const locker = JSON.parse(fs.readFileSync(path.join(root, '.visual-check/manager-locker-fixture.json'))).catalog.filter(item => item.place !== 'finish');
  const city = JSON.parse(fs.readFileSync(path.join(root, '.visual-check/manager-base-fixture.json'))).catalog;
  const cores = ['sponsor', 'training', 'bar', 'house', 'car'].map(id => ({ id, core: true }));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  try {
    await page.goto(`${process.env.BASE_URL || 'http://127.0.0.1:5177'}/tests/catalog-render.html`);
    await page.waitForFunction(() => typeof window.renderCatalog === 'function');
    const manifest = {};
    for (const [mode, items] of [['locker', locker], ['city', [...city, ...cores]]]) {
      const dir = path.join(root, 'public/assets/catalog', mode); fs.mkdirSync(dir, { recursive: true });
      manifest[mode] = [];
      for (const item of items) {
        const id = item.core ? `core-${item.id}` : item.id;
        const url = await page.evaluate(({ mode, item }) => window.renderCatalog(mode, item), { mode, item });
        fs.writeFileSync(path.join(dir, `${id}.webp`), Buffer.from(url.split(',')[1], 'base64')); manifest[mode].push(id);
      }
      console.log(`${mode}: ${manifest[mode].length} pictures`);
    }
    fs.writeFileSync(path.join(root, 'src/components/catalog-artwork.json'), JSON.stringify(manifest, null, 2) + '\n');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
