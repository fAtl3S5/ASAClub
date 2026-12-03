// Run miniapp/backend/scripts/export_manager_visual_fixtures.py first.
// Local Vite + Playwright smoke; BASE_URL, PLAYWRIGHT_MODULE and CHROME_PATH are portable overrides.
// All API calls are intercepted by openHub and the local locker fixture. Nothing reaches a real account.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');

const base = (process.env.BASE_URL || 'http://127.0.0.1:5177').replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), 'Use a local Vite server');
const out = path.join(__dirname, '..', '.visual-check');
const fixture = JSON.parse(fs.readFileSync(path.join(out, 'manager-locker-fixture.json'), 'utf8'));
const HOST = '.lk-kit-preview[data-renderer="illustrated"]';
const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

// Validate the saved document against exported real server rules, including ownership.
function validateDesign(design, state) {
  assert.ok(design && typeof design === 'object', 'Design is an object');
  const rules = state.kit_rules, owned = new Set(state.kit_options.filter(o => o.owned).map(o => o.id));
  const allowed = (entries, id, label) => {
    const entry = entries.find(e => e.id === id);
    assert.ok(entry, `${label}: unknown value ${id}`);
    assert.ok(!entry.option || owned.has(entry.option), `${label}: premium option is not owned`);
  };
  for (const rule of rules.pieces) {
    const piece = design[rule.id];
    assert.ok(piece && typeof piece === 'object', `${rule.id}: missing piece`);
    allowed(rule.templates, piece.template, `${rule.id}/template`);
    allowed(rules.finishes, piece.finish, `${rule.id}/finish`);
    for (const field of rule.colors) allowed(rules.palette, piece[field], `${rule.id}/${field}`);
  }
  assert.ok(rules.logo.includes(design.jersey.logo), 'Valid crest placement');
  assert.ok(rules.fonts.some(f => f.id === design.number_font), 'Valid number font');
  assert.ok(rules.captain.includes(design.captain), 'Valid captain patch');
  assert.equal(typeof design.name_on_back, 'boolean', 'Name visibility is boolean');
  assert.ok(Number.isInteger(design.number) && design.number >= rules.number[0] && design.number <= rules.number[1], 'Valid player number');
}

async function start(browser, width, failedAssets = []) {
  const { page, context, errors } = await openHub(browser, { width, tab: 'squad', reduced: true, coins: 50000 });
  page.setDefaultTimeout(15000);
  const state = structuredClone(fixture), writes = [], invalidWrites = [], imageResponses = [];
  state.coins = 50000;
  await context.addInitScript(() => {
    const qa = window.__kitQa = { text: [], images: [], rafScheduled: 0, rafExecuted: 0 };
    const originalRaf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => {
      qa.rafScheduled++;
      return originalRaf(time => { qa.rafExecuted++; callback(time); });
    };
    for (const name of ['fillText', 'strokeText']) {
      const original = CanvasRenderingContext2D.prototype[name];
      CanvasRenderingContext2D.prototype[name] = function (text, ...args) {
        qa.text.push(String(text));
        return original.call(this, text, ...args);
      };
    }
    const originalDraw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement && image.naturalWidth >= 500 && image.naturalHeight >= 500 && !qa.images.includes(image.currentSrc || image.src))
        qa.images.push(image.currentSrc || image.src);
      return originalDraw.call(this, image, ...args);
    };
  });
  await context.route('**/api/hockey/locker**', async route => {
    const req = route.request(), url = new URL(req.url());
    if (req.method() === 'GET') return route.fulfill({ json: state });
    const write = { method: req.method(), path: url.pathname, body: req.postDataJSON() };
    writes.push(write);
    if (req.method() !== 'PUT' || url.pathname !== '/api/hockey/locker/kit')
      return route.fulfill({ status: 409, json: { detail: 'Unexpected write during kit QA' } });
    try { validateDesign(write.body?.design, state); }
    catch (error) {
      invalidWrites.push(error.message);
      return route.fulfill({ status: 422, json: { detail: error.message } });
    }
    // Keep the request in flight long enough to exercise the duplicate-submit guard.
    await new Promise(resolve => setTimeout(resolve, 180));
    state.kit = structuredClone(write.body.design);
    return route.fulfill({ json: { ok: true, kit: state.kit } });
  });
  for (const url of failedAssets) await context.route(url, route => route.abort('failed'));
  // The illustration is now the explicit fallback when the 3D model cannot be loaded.
  await context.route('**/hockey/kit/hockey-player.glb*', route => route.abort('failed'));
  page.on('response', response => {
    if (response.request().resourceType() === 'image' && response.ok()) imageResponses.push(response.url());
  });
  await page.goto(`${base}/locker?open=kit&tier=0&still=1`);
  await page.waitForFunction(() => document.querySelector('.lk-kit-preview[data-renderer="3d"]')?.dataset.status === 'error', null, { timeout: 30000 });
  await page.getByRole('button', { name: 'Показать рисунок формы', exact: true }).click();
  await page.locator(HOST).waitFor();
  return { page, context, errors, state, writes, invalidWrites, imageResponses };
}

async function ready(page, view) {
  await page.waitForFunction(({ selector, view }) => {
    const host = document.querySelector(selector);
    return host?.dataset.status === 'ready' && (!view || host.dataset.view === view);
  }, { selector: HOST, view }, { timeout: 30000 });
}

async function snapshot(page, name) {
  await ready(page);
  const art = await page.locator(`${HOST} canvas`).evaluate(canvas => {
    const ctx = canvas.getContext('2d'), pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set(); let opaque = 0, samples = 0;
    for (let i = 0; i < pixels.length; i += 64) {
      samples++;
      if (pixels[i + 3] > 10) { opaque++; colors.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`); }
    }
    const host = canvas.closest('[data-renderer]');
    return { png: canvas.toDataURL('image/png').split(',')[1], width: canvas.width, height: canvas.height,
      colors: colors.size, opacity: opaque / samples, renderCount: Number(host.dataset.renderCount), view: host.dataset.view };
  });
  assert.ok(art.width >= 200 && art.height >= 200, `${name}: real canvas dimensions`);
  assert.ok(art.colors > 150 && art.opacity > .03, `${name}: detailed, nonblank illustration`);
  const buffer = Buffer.from(art.png, 'base64');
  const result = { ...art, hash: sha(buffer) }; delete result.png;
  if (name) fs.writeFileSync(path.join(out, `${name}.png`), buffer);
  return result;
}

async function changed(page, before, action, name) {
  await action();
  await page.waitForFunction(({ selector, count }) => Number(document.querySelector(selector)?.dataset.renderCount) > count,
    { selector: HOST, count: before.renderCount });
  const after = await snapshot(page, name);
  assert.notEqual(after.hash, before.hash, `${name}: preview pixels change`);
  return after;
}

async function selectPiece(page, name) {
  await editKitPiece(page, name);
  await ready(page);
}

// Settings pause the 3D renderer. Always close the actual dialog before reading preview pixels.
async function editKitPiece(page, name, panel = 'Рисунок', edit) {
  await page.getByRole('button', { name: `Настроить: ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `Настройка: ${name}`, exact: true });
  await dialog.waitFor();
  await dialog.getByRole('tablist', { name: 'Настройки элемента', exact: true }).getByRole('tab', { name: panel, exact: true }).click();
  if (edit) await edit(dialog);
  await dialog.getByRole('button', { name: 'На игроке', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
}

async function saveBlocked(page, writes, label) {
  const button = page.getByRole('button', { name: 'Сохранить: сначала купите выбранные премиум-опции', exact: true });
  assert.equal(await button.isDisabled(), true, `${label}: premium save disabled`);
  assert.deepEqual(writes, [], `${label}: choosing/previewing does not write`);
}

module.exports = { validateDesign, editKitPiece };

if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const results = []; let lastPage;
  try {
    let loadedAssets = [];
    for (const width of [320, 390]) {
      const session = await start(browser, width), { page, context, state, writes, errors, invalidWrites } = session;
      lastPage = page;
      await ready(page, 'front');
      assert.deepEqual(writes, [], 'Opening the designer never writes');
      const initial = await snapshot(page, `illustrated-kit-${width}-front`), pieces = [];
      const proDiagonal = state.kit_rules.pieces.find(p => p.id === 'jersey').templates.find(t => t.id === 'pro_diagonal');
      assert.ok(proDiagonal && !proDiagonal.premium && !proDiagonal.option, 'Reference diagonal is explicitly free in the server rules');
      assert.equal(await page.getByRole('button', { name: 'Как на образце', exact: true }).count(), 0, 'No obsolete preset action');
      const reference = await changed(page, initial, () => editKitPiece(page, 'Свитер', 'Рисунок', async dialog => {
        const button = dialog.getByRole('button', { name: `Шаблон «${proDiagonal.name}»`, exact: true });
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
      }), `illustrated-kit-${width}-free-diagonal`);
      assert.deepEqual(writes, [], 'Selecting a free pattern never autosaves');
      await page.locator('.lk-illustrated > .lk-sheet').evaluate(el => { el.scrollTop = 0; });
      await page.screenshot({ path: path.join(out, `illustrated-kit-${width}-reference-editor-front.png`) });
      await page.getByRole('button', { name: 'Показать спину формы', exact: true }).click();
      await ready(page, 'back');
      const referenceBack = await snapshot(page, `illustrated-kit-${width}-reference-back`);
      assert.notEqual(referenceBack.hash, reference.hash, 'Reference preset has a distinct back view');
      await page.screenshot({ path: path.join(out, `illustrated-kit-${width}-reference-editor-back.png`) });
      await page.getByRole('button', { name: 'Показать перед формы', exact: true }).click();
      await ready(page, 'front');
      const fullBeforeZoom = await snapshot(page);
      const zoomed = await changed(page, fullBeforeZoom, () => page.getByRole('button', { name: 'Рассмотреть выбранный элемент', exact: true }).click(),
        `illustrated-kit-${width}-zoom-jersey`);
      const helmetZoom = await changed(page, zoomed, () => selectPiece(page, 'Шлем'), `illustrated-kit-${width}-zoom-helmet`);
      const fullAfterZoom = await changed(page, helmetZoom, () => page.getByRole('button', { name: 'Показать весь комплект', exact: true }).click());
      assert.equal(fullAfterZoom.hash, fullBeforeZoom.hash, 'Returning from detail zoom restores the whole outfit without changes');
      for (const rule of state.kit_rules.pieces) {
        console.log(`Checking illustrated ${width}px ${rule.id}`);
        await selectPiece(page, rule.name);
        let before = await snapshot(page);
        const color = state.kit_rules.palette.find(c => c.id === 'green');
        const colored = await changed(page, before, () => editKitPiece(page, rule.name, 'Цвета', async dialog => {
          await dialog.getByRole('radiogroup', { name: 'Какой цвет меняем', exact: true }).getByRole('radio', { name: 'Основной', exact: true }).click();
          await dialog.getByRole('radiogroup', { name: 'Цвет: Основной', exact: true }).getByRole('radio', { name: color.name, exact: true }).click();
        }), `illustrated-kit-${width}-${rule.id}-color`);
        const originalTemplate = rule.templates.find(t => t.id === (rule.id === 'jersey' ? 'pro_diagonal' : state.kit[rule.id].template));
        const alternative = rule.templates.find(t => t.id !== originalTemplate.id);
        assert.ok(alternative, `${rule.id}: alternate pattern exists`);
        const patterned = await changed(page, colored, () => editKitPiece(page, rule.name, 'Рисунок', dialog => dialog.getByRole('button', {
          name: `Шаблон «${alternative.name}»${alternative.option ? ', премиум' : ''}`, exact: true,
        }).click()), `illustrated-kit-${width}-${rule.id}-pattern`);
        if (alternative.option) await saveBlocked(page, writes, `${rule.id} pattern`);
        await editKitPiece(page, rule.name, 'Рисунок', dialog => dialog.getByRole('button', { name: `Шаблон «${originalTemplate.name}»`, exact: true }).click());
        await ready(page);
        assert.equal(await hOverflow(page), 0, `${width}/${rule.id}: horizontal overflow`);
        pieces.push({ piece: rule.id, color: colored, pattern: patterned });
      }
      const paidDiagonal = state.kit_rules.pieces.find(p => p.id === 'jersey').templates.find(t => t.id === 'diagonal');
      assert.ok(paidDiagonal?.option, 'The original diagonal retains its premium ownership requirement');
      await editKitPiece(page, 'Свитер', 'Рисунок', async dialog => {
        await dialog.getByRole('button', { name: `Шаблон «${paidDiagonal.name}», премиум`, exact: true }).click();
        assert.equal(await dialog.getByRole('button', { name: 'Сохранить изменения формы', exact: true }).isDisabled(), true);
      });
      await saveBlocked(page, writes, 'Original premium diagonal');
      await editKitPiece(page, 'Свитер', 'Рисунок', dialog => dialog.getByRole('button', { name: `Шаблон «${proDiagonal.name}»`, exact: true }).click());
      // A premium colour and finish must stay blocked even when the other settings are free.
      await editKitPiece(page, 'Свитер', 'Цвета', dialog => dialog.getByRole('radiogroup', { name: 'Цвет: Основной', exact: true }).getByRole('radio', { name: 'Золото металлик, премиум', exact: true }).click());
      await saveBlocked(page, writes, 'Premium colour');
      await editKitPiece(page, 'Свитер', 'Цвета', dialog => dialog.getByRole('radiogroup', { name: 'Цвет: Основной', exact: true }).getByRole('radio', { name: 'Зелёный', exact: true }).click());
      await editKitPiece(page, 'Свитер', 'Материал', dialog => dialog.getByRole('radiogroup', { name: 'Покрытие', exact: true }).getByRole('radio', { name: 'Матовая, премиум', exact: true }).click());
      await saveBlocked(page, writes, 'Premium finish');
      await editKitPiece(page, 'Свитер', 'Материал', dialog => dialog.getByRole('radiogroup', { name: 'Покрытие', exact: true }).getByRole('radio', { name: 'Обычная', exact: true }).click());

      const frontBeforeBack = await snapshot(page);
      await page.evaluate(() => { window.__kitQa.text = []; });
      await page.getByRole('button', { name: 'Показать спину формы', exact: true }).click();
      await ready(page, 'back');
      const back = await snapshot(page, `illustrated-kit-${width}-back`);
      assert.notEqual(back.hash, frontBeforeBack.hash, 'Front and back of the same draft are different drawings');
      const text = await page.evaluate(() => window.__kitQa.text);
      assert.ok(text.includes(String(state.kit.number)), 'Back draws the actual player number');
      assert.ok(text.some(t => t.includes(state.player.name)), 'Back draws the player name');
      await changed(page, back, () => editKitPiece(page, 'Свитер', 'Надписи', async dialog => {
        assert.equal(await dialog.getByRole('textbox', { name: 'Номер на свитере', exact: true }).inputValue(), String(state.kit.number));
        assert.equal(await dialog.getByRole('checkbox', { name: 'Фамилия на спине', exact: true }).isChecked(), state.kit.name_on_back);
        await dialog.getByRole('textbox', { name: 'Номер на свитере', exact: true }).fill('77');
      }), `illustrated-kit-${width}-number`);
      const numbered = await snapshot(page);
      await changed(page, numbered, () => editKitPiece(page, 'Свитер', 'Надписи', dialog => dialog.getByRole('checkbox', { name: 'Фамилия на спине', exact: true }).uncheck()), `illustrated-kit-${width}-no-name`);
      await editKitPiece(page, 'Свитер', 'Надписи', dialog => dialog.getByRole('checkbox', { name: 'Фамилия на спине', exact: true }).check());
      await ready(page, 'back');
      assert.deepEqual(writes, [], 'All edits remain local until Save');

      const save = page.getByRole('button', { name: 'Сохранить форму', exact: true });
      assert.equal(await save.isEnabled(), true, 'Free edits can be saved');
      await save.evaluate(button => { button.click(); button.click(); });
      await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.getAttribute('aria-label') === 'Сохранить форму' && b.disabled));
      await page.locator('.lk-illustrated').getByText('Форма сохранена — она уже в раздевалке', { exact: true }).waitFor();
      assert.equal(writes.length, 1, 'Double submission saves exactly once');
      assert.deepEqual(invalidWrites, [], 'Saved kit passes the real exported rules');
      assert.equal(state.kit.number, 77);
      assert.equal(state.kit.jersey.template, 'pro_diagonal', 'Free reference diagonal saves without purchasing the old premium diagonal');
      for (const rule of state.kit_rules.pieces) assert.equal(state.kit[rule.id].primary, 'green', `${rule.id}: saved colour`);
      assert.equal(state.kit.name_on_back, true);

      // Allow finite UI transitions and the existing back peek timer to settle first.
      await page.waitForTimeout(3800);
      await ready(page);
      const idleBefore = await page.evaluate(selector => ({ count: Number(document.querySelector(selector).dataset.renderCount), raf: window.__kitQa.rafScheduled }), HOST);
      await page.waitForTimeout(550);
      const idleAfter = await page.evaluate(selector => ({ count: Number(document.querySelector(selector).dataset.renderCount), raf: window.__kitQa.rafScheduled }), HOST);
      assert.equal(idleAfter.count, idleBefore.count, 'Idle preview does not repaint');
      assert.ok(idleAfter.raf - idleBefore.raf <= 2, 'No permanent requestAnimationFrame loop');
      const assets = (await page.evaluate(() => window.__kitQa.images)).filter(url => /\/hockey\/kit\/player-(?:front|back)-neutral\.webp(?:\?|$)/.test(url));
      assert.ok(assets.some(url => url.includes('player-front-neutral.webp')), 'The actual high-resolution front image was drawn');
      assert.ok(assets.some(url => url.includes('player-back-neutral.webp')), 'The actual high-resolution back image was drawn');
      loadedAssets = [...new Set([...loadedAssets, ...assets])];
      assert.deepEqual(errors, [], `No runtime errors at ${width}px`);
      assert.equal(await hOverflow(page), 0, `${width}: editor fits horizontally`);
      const stageBefore = await page.locator(HOST).boundingBox();
      await page.locator('.lk-illustrated > .lk-sheet').evaluate(el => { el.scrollTop = el.scrollHeight; });
      assert.deepEqual(await page.locator(HOST).boundingBox(), stageBefore, 'Scrolling settings keeps the player in place');
      if (width === 320) {
        await page.locator('.lk-sheet').evaluate(el => { el.scrollTop = 0; });
        await page.screenshot({ path: path.join(out, 'illustrated-kit-320-editor.png') });
      }
      results.push({ width, initial, reference, referenceBack, back, pieces, writes: writes.length, idleBefore, idleAfter, assets });
      await context.close();
    }

    const failure = await start(browser, 320, loadedAssets.filter(url => url.includes('player-back-neutral.webp'))); lastPage = failure.page;
    await ready(failure.page, 'front');
    await failure.page.getByRole('button', { name: 'Показать спину формы', exact: true }).click();
    await failure.page.waitForFunction(selector => document.querySelector(selector)?.dataset.status === 'error', HOST, { timeout: 30000 });
    await failure.page.locator(HOST).getByRole('alert').waitFor();
    const failedCanvas = failure.page.locator(`${HOST} canvas`);
    if (await failedCanvas.isVisible()) {
      const opacity = await failedCanvas.evaluate(canvas => {
        const rgba = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let visible = 0; for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) visible++;
        return visible;
      });
      assert.equal(opacity, 0, 'Failed load never leaves a misleading stale illustration');
    }
    assert.deepEqual(failure.writes, [], 'Load failure never saves');
    assert.deepEqual(failure.errors, [], 'Load failure is handled without a runtime crash');
    await failure.page.screenshot({ path: path.join(out, 'illustrated-kit-320-load-failure.png') });
    for (const url of loadedAssets.filter(url => url.includes('player-back-neutral.webp'))) await failure.context.unroute(url);
    await failure.page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
    await ready(failure.page, 'back');
    await snapshot(failure.page, 'illustrated-kit-320-recovered-back');
    assert.deepEqual(failure.writes, [], 'Retrying an illustration never writes');
    assert.deepEqual(failure.errors, [], 'Retry succeeds without a runtime error');
    await failure.context.close();
    fs.writeFileSync(path.join(out, 'illustrated-kit-report.json'), JSON.stringify({ results, zoom: 'pass', loadFailure: 'pass', loadRecovery: 'pass' }, null, 2));
    console.log(JSON.stringify({ widths: [320, 390], pieces: 14, colourAndPatternChanges: 28, saves: 2, zoom: 'pass', loadFailure: 'pass', loadRecovery: 'pass', permanentRAF: false }, null, 2));
  } catch (error) {
    if (lastPage && !lastPage.isClosed()) await lastPage.screenshot({ path: path.join(out, 'illustrated-kit-failure.png') }).catch(() => {});
    fs.writeFileSync(path.join(out, 'illustrated-kit-report.json'), JSON.stringify({ results, error: error.stack }, null, 2));
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
