// Real canvas output for every server-advertised template, without a GPU or account writes.
// Export the isolated API fixture first: backend/scripts/export_manager_visual_fixtures.py.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:5177';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/kit-art');
fs.mkdirSync(out, { recursive: true });
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '../.visual-check/manager-locker-fixture.json'), 'utf8'));

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 850 }, deviceScaleFactor: 1 });
    await page.route(`${base}/__kit-art`, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body></body></html>' }));
    await page.goto(`${base}/__kit-art`);
    const results = await page.evaluate(async fixture => {
      const { paintThumb, paintKit } = await import('/src/components/locker/kitTemplates.ts');
      document.body.replaceChildren();
      const style = document.createElement('style');
      style.textContent = 'body{margin:0;padding:24px;background:#0d1c30;color:#e6efff;font:14px system-ui}h2{margin:18px 0 8px}section{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}figure{margin:0;padding:8px;background:linear-gradient(145deg,#29415d,#152b44);border:1px solid #7095c444;border-radius:14px;text-align:center}canvas{width:120px;height:120px;max-width:100%;display:block;margin:auto}figcaption{font-size:12px;min-height:32px}small{display:block;color:#8daaca}';
      document.head.append(style);
      const ctx = { name: 'СОКОЛОВ', hex: Object.fromEntries(fixture.kit_rules.palette.map(c => [c.id, c.hex])), club: fixture.club };
      const design = structuredClone(fixture.kit);
      for (const pd of Object.values(design)) if (typeof pd === 'object' && pd) Object.assign(pd, { primary: 'navy', secondary: 'white', accent: 'red' });
      const result = [];
      for (const rule of fixture.kit_rules.pieces) {
        const title = document.createElement('h2'); title.textContent = `${rule.name} · ${rule.templates.length}`; document.body.append(title);
        const section = document.createElement('section'); document.body.append(section);
        const painted = new Set(), textured = new Set();
        for (const tpl of rule.templates) {
          const candidate = { ...design, [rule.id]: { ...design[rule.id], template: tpl.id } };
          const c = document.createElement('canvas'); c.width = 224; c.height = 224; paintThumb(c, rule.id, candidate, ctx);
          const pixels = c.getContext('2d').getImageData(0, 0, 224, 224).data;
          let visible = 0; for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) visible++;
          const url = c.toDataURL(); const duplicate = painted.has(url); painted.add(url);
          if (['jersey', 'socks'].includes(rule.id)) {
            const textures = paintKit(candidate, ctx, .25); textured.add(textures[rule.id].toDataURL());
          }
          const figure = document.createElement('figure'), caption = document.createElement('figcaption');
          caption.textContent = tpl.name; const id = document.createElement('small'); id.textContent = tpl.id; caption.append(id);
          figure.append(c, caption); section.append(figure);
          result.push({ piece: rule.id, template: tpl.id, visible, duplicate });
        }
        if (['jersey', 'socks'].includes(rule.id)) result.push({ piece: rule.id, textures: textured.size, expected: rule.templates.length });
      }
      return result;
    }, fixture);
    for (const r of results) {
      if ('textures' in r) assert.equal(r.textures, r.expected, `${r.piece}: distinct 3D textures`);
      else { assert.ok(r.visible > 500, `${r.piece}/${r.template}: visible artwork`); assert.equal(r.duplicate, false, `${r.piece}/${r.template}: distinct thumbnail`); }
    }
    await page.screenshot({ path: path.join(out, 'catalogue.png'), fullPage: true });
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(results, null, 2));
    console.log(JSON.stringify({ ok: true, templates: results.filter(r => r.template).length, uniqueClothTextures: true }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
