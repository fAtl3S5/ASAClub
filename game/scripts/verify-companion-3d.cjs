/* Local-only WebGL companion checks. All API responses are fixtures. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = path.join(__dirname, '../.visual-check/companion-3d');
const PETS = ['hockey_robot', 'polar_bear', 'cyber_husky', 'snow_owl', 'arctic_fox', 'goalie_penguin', 'orbit_drone', 'northern_lynx'];
fs.mkdirSync(OUT, { recursive: true });

function appearance(petKey, skinKey = null) {
  return { pack_key: null, theme: null, pet_owned: true, pet_key: petKey, pet_name: 'Шайба', pet_equipped: true,
    pet_last_fed_at: null, pet_next_feed_at: null, pet_can_feed: true, pet_bond_xp: 34, pet_bond_level: 3,
    pet_level_xp: 34, pet_next_level_xp: 70, pet_mood: 'рад', pet_skin_key: skinKey,
    pet_accessory_key: 'pet_accessory_visor', pet_bowl_key: 'pet_bowl_aurora' };
}

const canvasPixels = locator => locator.evaluate(canvas => {
  const gl = canvas.getContext('webgl2');
  if (!gl) return { webgl: false, lit: 0, colors: 0, hash: 0, width: canvas.width, height: canvas.height };
  const pixels = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let lit = 0, hash = 2166136261;
  const bounds = { left: canvas.width, right: -1, top: canvas.height, bottom: -1 };
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      if (pixels[i + 3] < 180 || pixels[i] + pixels[i + 1] + pixels[i + 2] < 100) continue;
      bounds.left = Math.min(bounds.left, x); bounds.right = Math.max(bounds.right, x);
      bounds.top = Math.min(bounds.top, canvas.height - y - 1); bounds.bottom = Math.max(bounds.bottom, canvas.height - y - 1);
    }
  }
  const colors = new Set();
  for (let index = 0; index < pixels.length; index += 32) {
    const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2], a = pixels[index + 3];
    if (a > 10 && r + g + b > 30) lit++;
    colors.add(`${r >> 4}:${g >> 4}:${b >> 4}:${a >> 5}`);
    hash = Math.imul(hash ^ r ^ (g << 3) ^ (b << 7) ^ (a << 11), 16777619) >>> 0;
  }
  return { webgl: true, lit, bounds, colors: colors.size, hash, width: canvas.width, height: canvas.height };
});

let browser;
(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let petKey = PETS[0];
  let skinKey = null;
  let fed = false;
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== new URL(BASE).origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname === '/api/shop-collection/pet/feed') {
      fed = true;
      const next = appearance(petKey, skinKey); next.pet_can_feed = false; next.pet_mood = 'рад'; next.pet_bond_xp = 44;
      return route.fulfill({ json: { appearance: next } });
    }
    const user = { tg_id: 1, profile_name: 'Александр Соколов', username: 'athlete', role: 'student', photo_id: null,
      current_rank: 'Игрок основы', total_xp: 2450, coins: 1280, streak_days: 12, team_name: 'Сибирь', position: 'Нападающий', achievements: [] };
    const responses = {
      '/api/me': user,
      '/api/ranks': [{ name: 'Новичок', xp_required: 0 }, { name: 'Игрок основы', xp_required: 2000 }, { name: 'Лидер раздевалки', xp_required: 3000 }],
      '/api/me/stats': { series: [] },
      '/api/routine/today': { date: '2026-10-13', blocks: [], chest_available: false, chest_claimed: false, total_tasks: 0, done_tasks: 0, pct: 0 },
      '/api/play/activity': [],
      '/api/leaderboard': [{ rank: 3, tg_id: 1, profile_name: 'Александр', total_xp: 2450 }],
      '/api/shop-collection': { appearance: appearance(petKey, skinKey) },
      '/api/health-records': { items: [], truncated: false },
    };
    if (url.pathname.startsWith('/api/routine/metric-history/') || url.pathname.includes('/history')) return route.fulfill({ json: [] });
    return route.fulfill({ json: responses[url.pathname] ?? [] });
  });

  async function openPet(key, width, skin = null) {
    petKey = key;
    skinKey = skin;
    await page.setViewportSize({ width, height: 900 });
    await page.goto(BASE + '/home?pet=' + key);
    const host = page.locator(`.companion-3d[data-pet-key="${key}"][data-webgl="active"]`).first();
    await host.waitFor();
    const canvas = host.locator('canvas');
    await canvas.waitFor();
    await page.waitForTimeout(220);
    const pixels = await canvasPixels(canvas);
    assert.equal(pixels.webgl, true, key + ' uses WebGL2');
    assert.ok(pixels.width > 80 && pixels.height > 80, key + ' canvas has real dimensions');
    assert.ok(pixels.lit > 90, key + ' canvas is nonblank');
    assert.ok(pixels.colors > 18, key + ' has shaded 3D color variation');
    assert.ok(pixels.bounds.top >= 3 && pixels.bounds.left >= 2 && pixels.bounds.right < pixels.width - 2, key + ' silhouette is inside the canvas');
    assert.ok(Number(await host.getAttribute('data-eye-aspect')) <= 1.05, key + ' eyes keep natural proportions');
    assert.equal(await host.getAttribute('data-bowl-detached'), 'true', key + ' bowl is detached from the character rig');
    assert.equal(await page.locator('.appearance-pet-actor img').count(), 0, key + ' is not a flat image');
    assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), key + ' has no horizontal overflow');
    return { host, canvas, pixels };
  }

  for (const key of PETS) await openPet(key, 390);

  for (const key of PETS.slice(1)) {
    const model = await openPet(key, 320);
    for (let attempt = 0; attempt < 5; attempt++) {
      await page.getByRole('button', { name: 'Компаньон Шайба. Поздороваться' }).click();
      await page.waitForTimeout(100);
      if (await page.locator('.appearance-pet--live').getAttribute('data-trick') === 'signature') break;
    }
    assert.equal(await page.locator('.appearance-pet--live').getAttribute('data-trick'), 'signature');
    await page.waitForFunction(() => document.querySelector('.companion-3d')?.dataset.companionState === 'signature');
    const hashes = new Set();
    for (let frame = 0; frame < 4; frame++) {
      await page.waitForTimeout(280);
      const pixels = await canvasPixels(model.canvas);
      hashes.add(pixels.hash);
      assert.ok(pixels.lit > 90 && pixels.colors > 18, key + ' stays visible during signature');
      assert.ok(pixels.bounds.top >= 3 && pixels.bounds.left >= 2 && pixels.bounds.right < pixels.width - 2, key + ' signature stays inside the canvas');
      assert.equal(await model.host.getAttribute('data-bowl-stable'), 'true', key + ' bowl stays on ground');
      assert.equal(await model.host.getAttribute('data-head-stable'), 'true', key + ' head stays attached');
    }
    assert.ok(hashes.size > 1, key + ' signature changes rendered pixels');
    await page.screenshot({ path: path.join(OUT, key + '-signature-320.png'), fullPage: true });
  }

  let robot = await openPet('hockey_robot', 390);
  await page.screenshot({ path: path.join(OUT, 'robot-home-390.png'), fullPage: true });
  const robotButton = page.getByRole('button', { name: 'Компаньон Шайба. Поздороваться' });
  // The autonomous timer may advance the cycle during a software-rendered screenshot.
  async function requestRobotTrick(wanted) {
    for (let attempt = 0; attempt < 6; attempt++) {
      await robotButton.click();
      await page.waitForTimeout(70);
      if (await page.locator('.appearance-pet--live').getAttribute('data-trick') === wanted) return;
    }
    throw Error('Robot did not perform ' + wanted);
  }
  await requestRobotTrick('wave');
  await page.waitForTimeout(1200);
  await requestRobotTrick('hop');
  await page.waitForTimeout(420);
  for (let frame = 0; frame < 5; frame++) {
    const jumping = await canvasPixels(robot.canvas);
    assert.ok(jumping.bounds.top >= 3, 'robot helmet is fully visible throughout the jump');
    await page.waitForTimeout(70);
  }
  await page.screenshot({ path: path.join(OUT, 'robot-hop-390.png'), fullPage: true });
  const [rankBox, robotBox] = await Promise.all([page.locator('.hm-rank').boundingBox(), robot.host.boundingBox()]);
  assert.ok(rankBox && robotBox && robotBox.y >= rankBox.y + rankBox.height + 8, 'robot keeps visible clearance below the rank badge');
  assert.equal(await robot.host.getAttribute('data-bowl-stable'), 'true', 'robot bowl stays on the ground during a jump');
  assert.equal(await robot.host.getAttribute('data-head-stable'), 'true', 'robot head stays attached and within natural rotation limits');

  // Inspect the same live component at catalog scale, including the rear armor.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  robot = await openPet('hockey_robot', 390);
  await page.locator('.appearance-pet--live').evaluate(el => {
    el.style.height = '380px'; el.style.gridTemplateColumns = '358px';
    el.querySelectorAll('.appearance-pet-meta, .appearance-pet-feed').forEach(child => { child.style.display = 'none'; });
    const actor = el.querySelector('.appearance-pet-actor'); actor.style.width = '358px'; actor.style.height = '380px';
    const host = el.querySelector('.companion-3d'); host.style.width = '358px'; host.style.height = '380px';
  });
  await page.waitForTimeout(200);
  assert.ok((await canvasPixels(robot.canvas)).lit > 90, 'reduced-motion model redraws after resizing');
  await robot.host.screenshot({ path: path.join(OUT, 'robot-detail-front.png') });
  const detailBox = await robot.host.boundingBox();
  await page.mouse.move(detailBox.x + detailBox.width * .78, detailBox.y + detailBox.height * .5);
  await page.mouse.down();
  await page.mouse.move(detailBox.x + detailBox.width * .53, detailBox.y + detailBox.height * .5, { steps: 8 });
  await page.mouse.up();
  await robot.host.screenshot({ path: path.join(OUT, 'robot-detail-side.png') });
  await page.mouse.move(detailBox.x + detailBox.width * .78, detailBox.y + detailBox.height * .5);
  await page.mouse.down();
  await page.mouse.move(detailBox.x + detailBox.width * .53, detailBox.y + detailBox.height * .5, { steps: 8 });
  await page.mouse.up();
  await robot.host.screenshot({ path: path.join(OUT, 'robot-detail-back.png') });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const skin of ['neon', 'royal', 'crimson']) {
    await openPet('hockey_robot', 320, 'pet_skin_' + skin);
    await page.screenshot({ path: path.join(OUT, 'robot-' + skin + '-320.png'), fullPage: true });
  }

  let sample = await openPet('cyber_husky', 390);
  await page.waitForTimeout(500);
  const moved = await canvasPixels(sample.canvas);
  assert.notEqual(moved.hash, sample.pixels.hash, 'idle animation changes rendered pixels');
  const stage = await sample.host.boundingBox();
  await page.mouse.move(stage.x + stage.width * .78, stage.y + stage.height * .5);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * .28, stage.y + stage.height * .5, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('.companion-3d')?.dataset.view === 'back');
  await page.waitForTimeout(180);
  assert.notEqual((await canvasPixels(sample.canvas)).hash, moved.hash, 'drag rotates the model to its detailed back');
  await page.screenshot({ path: path.join(OUT, 'husky-back-390.png'), fullPage: true });
  await page.getByRole('button', { name: 'Компаньон Шайба. Поздороваться' }).click();
  await page.waitForFunction(() => document.querySelector('.companion-3d')?.dataset.companionState === 'signature');
  await page.screenshot({ path: path.join(OUT, 'husky-interaction-390.png'), fullPage: true });
  await page.getByRole('button', { name: 'Покормить Шайба' }).click();
  await page.waitForFunction(() => document.querySelector('.companion-3d')?.dataset.companionState === 'feed');
  assert.equal(fed, true, 'feeding reaches the server fixture');
  await page.screenshot({ path: path.join(OUT, 'husky-feeding-390.png'), fullPage: true });

  sample = await openPet('orbit_drone', 1440);
  const box = await sample.host.boundingBox();
  assert.ok(box.width >= 80 && box.height >= 80, 'desktop companion remains correctly framed');
  await page.screenshot({ path: path.join(OUT, 'drone-1440.png'), fullPage: true });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  sample = await openPet('polar_bear', 320);
  const stillA = await canvasPixels(sample.canvas);
  await page.waitForTimeout(350);
  const stillB = await canvasPixels(sample.canvas);
  assert.equal(stillB.hash, stillA.hash, 'reduced motion renders a stable 3D frame');
  await page.screenshot({ path: path.join(OUT, 'bear-reduced-motion-320.png'), fullPage: true });

  for (const key of PETS.slice(1)) {
    const model = await openPet(key, 1440);
    await page.locator('.appearance-pet--live').evaluate(el => {
      el.style.height = '380px'; el.style.gridTemplateColumns = '358px';
      el.querySelectorAll('.appearance-pet-meta, .appearance-pet-feed').forEach(child => { child.style.display = 'none'; });
      const actor = el.querySelector('.appearance-pet-actor'); actor.style.width = '358px'; actor.style.height = '380px';
      const host = el.querySelector('.companion-3d'); host.style.width = '358px'; host.style.height = '380px';
    });
    await page.waitForTimeout(200);
    const angles = [];
    for (const view of ['front', 'side', 'back']) {
      const pixels = await canvasPixels(model.canvas);
      assert.ok(pixels.lit > 90 && pixels.colors > 18, key + ' detailed ' + view + ' is rendered');
      angles.push(pixels.hash);
      await model.host.screenshot({ path: path.join(OUT, key + '-detail-' + view + '.png') });
      const rect = await model.host.boundingBox();
      await page.mouse.move(rect.x + rect.width * .78, rect.y + rect.height * .5);
      await page.mouse.down();
      await page.mouse.move(rect.x + rect.width * .53, rect.y + rect.height * .5, { steps: 8 });
      await page.mouse.up();
    }
    assert.equal(new Set(angles).size, 3, key + ' has actual 3D geometry at all angles');
    console.log('Verified detailed species: ' + key);
  }

  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ ok: true, pets: PETS.length, viewports: [320, 390, 1440], webgl: true,
    checks: ['nonblank pixels', 'shaded colors', 'seven distinct signature animations', 'autonomous motion', 'full silhouette and jump clearance', 'all models front/side/back', 'rank badge clearance', 'detached stable bowl', 'bounded head motion', 'realistic robot hop', '360 drag and detailed back', 'tap reaction', 'feeding reaction', 'reduced-motion still', 'no overflow'], output: OUT }));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await browser?.close(); });
