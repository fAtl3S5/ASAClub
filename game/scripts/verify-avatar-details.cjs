// Local GPU checks for the detailed face, equipment patterns and real helmet protection.
// Uses exported test fixtures, no live account or database. Start Vite first.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5177';
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Local servers only');
const out = path.join(__dirname, '..', '.visual-check');
const fixture = JSON.parse(fs.readFileSync(path.join(out, 'manager-locker-fixture.json')));
fs.writeFileSync(path.join(out, 'avatar-detail-harness.html'), '<!doctype html><html><body style="margin:0"></body></html>');
fs.writeFileSync(path.join(out, 'avatar-detail-imports.ts'), "export * as THREE from 'three';\n");

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text()); });
    await page.goto(`${base}/.visual-check/avatar-detail-harness.html`);
    const report = await page.evaluate(async fixture => {
      const { THREE } = await import('/.visual-check/avatar-detail-imports.ts');
      const { loadHockeyAvatar } = await import('/src/components/locker/kitAvatar.ts');
      const { paintAvatarAtlas, AVATAR_TILE } = await import('/src/components/locker/kitAvatarAtlas.ts');
      const ctx = { hex: Object.fromEntries(fixture.kit_rules.palette.map(c => [c.id, c.hex])), club: fixture.club, name: 'ОРЛОВ' };
      const kit = structuredClone(fixture.kit), avatar = await loadHockeyAvatar(kit, ctx);
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#111b30'); scene.add(avatar.group);
      scene.add(new THREE.HemisphereLight(0xe7f3ff, 0x1e2940, 1.15));
      const key = new THREE.DirectionalLight(0xfff3e5, 2.7); key.position.set(-2.5, 4, 4); scene.add(key);
      const fill = new THREE.DirectionalLight(0xc5deff, 1.05); fill.position.set(3, 2, 1); scene.add(fill);
      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(900, 900); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
      document.body.append(renderer.domElement);
      const camera = new THREE.PerspectiveCamera(31, 1, .01, 20); camera.position.set(0, 1.74, .7); camera.lookAt(0, 1.74, 0);
      const copy = document.createElement('canvas'); copy.width = copy.height = 900;
      const g = copy.getContext('2d');
      const pixels = () => { renderer.render(scene, camera); g.drawImage(renderer.domElement, 0, 0); return g.getImageData(0, 0, 900, 900).data; };
      const variants = [];
      for (const template of ['classic', 'two_tone', 'visor', 'visor_pro', 'visor_tint', 'cage_pro']) {
        kit.helmet.template = template; avatar.updateKit(kit, ctx); avatar.animate(0, 0); pixels();
        variants.push({ template, visor: avatar.group.getObjectByName('ClearVisor').visible,
          cage: avatar.group.getObjectByName('FullCage').visible, calls: renderer.info.render.calls });
      }
      kit.helmet.template = 'visor'; avatar.updateKit(kit, ctx); avatar.animate(0, 0);
      const open = pixels(); avatar.animate(3.25, 0); const closed = pixels();
      let blinkPixels = 0;
      for (let y = 400; y < 465; y++) for (let x = 300; x < 600; x++) {
        const p = (y * 900 + x) * 4;
        if (Math.abs(open[p] - closed[p]) + Math.abs(open[p + 1] - closed[p + 1]) + Math.abs(open[p + 2] - closed[p + 2]) > 18) blinkPixels++;
      }
      avatar.animate(0, 0); camera.position.set(.7, 1.74, 0); camera.lookAt(0, 1.74, 0);
      const profile = pixels(); let holes = 0;
      for (let y = 550; y < 590; y++) for (let x = 370; x < 394; x++) {
        const p = (y * 900 + x) * 4;
        if (Math.abs(profile[p] - 17) < 3 && Math.abs(profile[p + 1] - 27) < 3 && Math.abs(profile[p + 2] - 48) < 3) holes++;
      }
      const side = renderer.domElement.toDataURL('image/png').split(',')[1];
      const canvas = document.createElement('canvas'), patterns = {};
      for (const [piece, templates] of Object.entries({ gloves: ['classic', 'pro', 'heritage', 'split', 'ice'],
        skates: ['classic', 'pro', 'speed', 'heritage', 'carbon_pro'], stick: ['classic', 'carbon', 'flame', 'tape', 'lightning', 'heritage'] })) {
        patterns[piece] = [];
        for (const template of templates) {
          kit[piece].template = template; paintAvatarAtlas(canvas, kit, ctx, 512);
          const tile = AVATAR_TILE[piece], bytes = canvas.getContext('2d').getImageData(tile % 4 * 128, Math.floor(tile / 4) * 128, 128, 128).data;
          const digest = await crypto.subtle.digest('SHA-256', bytes);
          patterns[piece].push({ template, hash: Array.from(new Uint8Array(digest)).map(n => n.toString(16).padStart(2, '0')).join('') });
        }
      }
      const textureSize = avatar.group.getObjectByName('DetailedFace').material.map.image.width;
      avatar.dispose(); renderer.dispose(); renderer.forceContextLoss();
      return { variants, blinkPixels, profileHoles: holes, textureSize, patterns, side };
    }, fixture);
    assert.deepEqual(errors, [], 'No shader or runtime errors');
    assert.equal(report.textureSize, 1024, 'Dedicated detailed face map');
    for (const item of report.variants) {
      assert.equal(item.visor, item.template.startsWith('visor')); assert.equal(item.cage, !item.visor);
      assert.ok(item.calls <= 6, 'Head details add only a few bounded draw calls');
    }
    assert.ok(report.blinkPixels > 300, 'Blink changes real eye pixels, even with body motion held fixed');
    assert.equal(report.profileHoles, 0, 'No background visible through the profile cheek');
    for (const [piece, patterns] of Object.entries(report.patterns)) assert.equal(new Set(patterns.map(p => p.hash)).size, patterns.length, `${piece}: each new pattern produces distinct painted pixels`);
    fs.writeFileSync(path.join(out, 'avatar-profile-verified.png'), Buffer.from(report.side, 'base64')); delete report.side;
    await page.close();

    // A failed face asset offers a working retry or an explicit 2D fallback.
    for (const action of ['retry', 'fallback']) {
      const { page, context } = await openHub(browser, { width: 390, tab: 'squad' });
      let requests = 0;
      await context.route('**/api/hockey/locker**', route => route.fulfill({ json: fixture }));
      await context.route('**/player-face-v2.webp*', route => ++requests === 1 ? route.abort('failed') : route.continue());
      await page.goto(`${base}/locker?open=kit`);
      await page.getByText('Не удалось открыть 3D-примерку', { exact: true }).waitFor({ timeout: 30000 });
      if (action === 'retry') {
        await page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
        await page.locator('[data-renderer="3d"][data-status="ready"]').waitFor({ timeout: 45000 });
        assert.equal(requests, 2, 'Retry repeats the failed face request');
      } else {
        await page.getByRole('button', { name: 'Показать рисунок формы', exact: true }).click();
        await page.locator('[data-renderer="illustrated"]').waitFor({ timeout: 30000 });
      }
      await context.close();
    }
    fs.writeFileSync(path.join(out, 'avatar-detail-report.json'), JSON.stringify({ ...report, assetRetry: 'pass', fallback: 'pass' }, null, 2));
    console.log(JSON.stringify({ variants: report.variants.length, blinkPixels: report.blinkPixels, profileHoles: report.profileHoles, equipmentPatterns: 16, assetRetry: 'pass', fallback: 'pass' }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
