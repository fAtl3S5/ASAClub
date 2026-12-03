// Local-only regression for the complete achievement collection and reward dialog.
// All account APIs are intercepted by openHub and the in-memory routes below.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.BASE_URL ||= 'http://127.0.0.1:5177';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { openHub, hOverflow } = require('./verify-hockey.cjs');
const base = process.env.BASE_URL;
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Local Vite only');
const out = path.resolve(process.env.SHOT_DIR || '.visual-check/achievements');
fs.mkdirSync(out, { recursive: true });

// Read the real catalogue without importing backend dependencies or connecting to a database.
const catalogue = fs.readFileSync(path.join(__dirname, '../../backend/hockey_achievements.py'), 'utf8');
const rows = [...catalogue.matchAll(/^\s*"(\w+)": \("(\w+)", "([^"]+)", "([^"]+)", "\w+", ([\d_]+), ([\d_]+)\),/gm)];
assert.equal(rows.length, 52, 'Exercise the entire current backend catalogue');
const gems = Object.fromEntries([...catalogue.split('CRYSTALS:')[1].split('\n}')[0].matchAll(/"(\w+)": (\d+)/g)].map(m => [m[1], Number(m[2])]));
const groups = [['club', 'Клуб'], ['arena', 'Арена и база'], ['fans', 'Болельщики'], ['life', 'Жизнь атлета'],
  ['season', 'Сезон'], ['cards', 'Коллекция'], ['market', 'Рынок']].map(([id, title]) => ({ id, title }));
const makeItems = () => rows.map(([_, id, group, title, about, rawTarget, rawReward], index) => {
  const target = Number(rawTarget.replaceAll('_', '')), coins = Number(rawReward.replaceAll('_', ''));
  const unlocked = index < 3 || index % 7 === 0;
  return { id, group, title, about, target, current: unlocked ? target : index % 3 === 0 ? Math.floor(target * .4) : 0,
    reward: { coins, crystals: gems[id] || 0 }, unlocked, claimed: index > 2 && unlocked };
});

async function dialogBounds(dialog, label) {
  const result = await dialog.evaluate(el => {
    const panel = el.getBoundingClientRect(), footer = el.querySelector('.lk-dialog-footer')?.getBoundingClientRect();
    const body = el.querySelector('.lk-dialog-body');
    return { top: panel.top, bottom: panel.bottom, left: panel.left, right: panel.right, footerBottom: footer?.bottom,
      viewport: visualViewport.height, width: innerWidth, bodyOverflow: body.scrollWidth - body.clientWidth };
  });
  assert.ok(result.top >= 0 && result.bottom <= result.viewport + 1, `${label}: dialog within viewport ${JSON.stringify(result)}`);
  assert.ok(result.footerBottom <= result.viewport - 30, `${label}: footer above 34px safe area ${JSON.stringify(result)}`);
  assert.ok(result.left >= 0 && result.right <= result.width + 1 && result.bodyOverflow <= 1, `${label}: no horizontal overflow`);
  return result;
}

// A focused follow-up mode for the short-screen receipt and Telegram BackButton integration.
async function verifyReceipts(browser) {
  const results = [];
  for (const [width, height] of [[320, 360], [320, 568], [390, 844]]) {
    const { context, page, errors } = await openHub(browser, { width, tab: 'play', reduced: true });
    try {
      await page.setViewportSize({ width, height });
      const items = makeItems(), writes = [];
      await context.route('https://telegram.org/js/telegram-web-app.js', route => route.fulfill({ contentType: 'application/javascript', body: '/* Local Telegram bridge */' }));
      await context.addInitScript(height => {
        const listeners = new Set(), events = {};
        window.__nativeBack = () => [...listeners].forEach(fn => fn());
        window.Telegram = { WebApp: { viewportHeight: height, initData: '', initDataUnsafe: {}, ready() {}, expand() {},
          onEvent(name, fn) { (events[name] ??= new Set()).add(fn); }, offEvent(name, fn) { events[name]?.delete(fn); },
          BackButton: { isVisible: false, show() { this.isVisible = true; }, hide() { this.isVisible = false; },
            onClick(fn) { listeners.add(fn); }, offClick(fn) { listeners.delete(fn); } } } };
        document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--tg-safe-bottom', '34px'));
      }, height);
      await context.route('**/api/hockey/achievements**', async route => {
        const req = route.request();
        if (req.method() === 'GET') return route.fulfill({ json: { groups, items, total: items.length,
          unlocked: items.filter(a => a.unlocked).length, to_claim: items.filter(a => a.unlocked && !a.claimed).length } });
        assert.equal(req.method(), 'POST');
        const match = new URL(req.url()).pathname.match(/^\/api\/hockey\/achievements\/(\w+)\/claim$/);
        assert.ok(match); writes.push(match[1]);
        const item = items.find(a => a.id === match[1]); assert.ok(item.unlocked && !item.claimed); item.claimed = true;
        return route.fulfill({ json: { ok: true, reward: item.reward, balance: 100000, balance_crystals: 50 } });
      });
      await page.goto(`${base}/cardgame?tab=achievements`);
      const cards = page.locator('.hm-achievements .hm7-ach-grid .hm7-ach');
      await cards.last().waitFor();
      await page.waitForFunction(() => !document.querySelector('.asa-session-splash'), null, { timeout: 90000 });
      const clipped = await cards.locator('.hm7-ach-name').evaluateAll(els => els.filter(el => el.scrollHeight > el.clientHeight + 1).map(el => el.textContent));
      assert.deepEqual(clipped, [], `All 52 titles fit at ${width}`);
      const trigger = cards.filter({ has: page.locator('.hm7-ach-name', { hasText: /^Основатель$/ }) });
      await trigger.click();
      let dialog = page.getByRole('dialog', { name: 'Основатель', exact: true }); await dialog.waitFor();
      await page.evaluate(() => window.__nativeBack());
      await dialog.waitFor({ state: 'detached' });
      assert.equal(new URL(page.url()).searchParams.get('tab'), 'achievements', 'Native back closes only the award dialog');
      assert.equal(await cards.count(), 52);
      assert.equal(await trigger.evaluate(el => document.activeElement === el), true, 'Native back restores the medal focus');
      assert.deepEqual(writes, []);
      await trigger.click(); await dialog.waitFor();
      await dialog.getByRole('button', { name: /^Забрать / }).click();
      await dialog.getByText('Награда получена', { exact: true }).waitFor();
      const bounds = await dialogBounds(dialog, `Receipt ${width}x${height}`);
      const receipt = await dialog.evaluate(el => {
        const body = el.querySelector('.lk-dialog-body').getBoundingClientRect();
        return [...el.querySelectorAll('.hm-ach-receipt > span:first-child, .hm-ach-receipt .coins')].map(node => {
          const r = node.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { text: node.textContent, top: r.top, bottom: r.bottom, bodyTop: body.top, bodyBottom: body.bottom,
            hittable: !!hit && (node === hit || node.contains(hit)) };
        });
      });
      assert.equal(receipt.length, 2);
      assert.ok(receipt.every(r => r.top >= r.bodyTop && r.bottom <= r.bodyBottom && r.hittable), `Receipt text and amount visible without scrolling: ${JSON.stringify(receipt)}`);
      await page.screenshot({ path: path.join(out, `receipt-${width}x${height}.png`) });
      assert.equal(await hOverflow(page), 0); assert.deepEqual(errors, []); assert.deepEqual(writes, ['founder']);
      results.push({ width, height, bounds, receipt, nativeBack: true, errors });
      console.log(JSON.stringify({ width, height, nativeBack: true, receiptInView: true, allTitlesFit: true }));
    } catch (error) {
      await page.screenshot({ path: path.join(out, `receipt-failure-${width}x${height}.png`) }).catch(() => {});
      throw error;
    } finally { await context.close(); }
  }
  fs.writeFileSync(path.join(out, 'receipt-report.json'), JSON.stringify({ ok: true, results }, null, 2));
}

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const results = []; let current;
  try {
    if (process.env.ONLY_RECEIPT) { await verifyReceipts(browser); return; }
    for (const [width, height] of [[320, 568], [390, 844], [1280, 900]]) {
      const { context, page, errors } = await openHub(browser, { width, tab: 'play', reduced: true }); current = page;
      const items = makeItems(), writes = [], otherWrites = [];
      let failClaim = false, failRefresh = false, claimDelay = 250, listReads = 0;
      await page.setViewportSize({ width, height });
      await context.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--tg-safe-bottom', '34px'));
      });
      page.on('request', req => {
        const p = new URL(req.url()).pathname;
        if (p.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method()) && !p.match(/^\/api\/hockey\/achievements\/\w+\/claim$/)) otherWrites.push(p);
      });
      await context.route('**/api/hockey/achievements**', async route => {
        const req = route.request(), p = new URL(req.url()).pathname;
        if (req.method() === 'GET') {
          listReads += 1;
          if (failRefresh) return route.fulfill({ status: 503, json: { detail: 'Не удалось обновить коллекцию: тест' } });
          return route.fulfill({ json: { groups, items, total: items.length, unlocked: items.filter(a => a.unlocked).length,
            to_claim: items.filter(a => a.unlocked && !a.claimed).length } });
        }
        const match = p.match(/^\/api\/hockey\/achievements\/(\w+)\/claim$/);
        assert.equal(req.method(), 'POST'); assert.ok(match, `Unexpected account mutation: ${p}`);
        writes.push(match[1]);
        await new Promise(resolve => setTimeout(resolve, claimDelay));
        if (failClaim) return route.fulfill({ status: 503, json: { detail: 'Не удалось забрать награду: тест' } });
        const item = items.find(a => a.id === match[1]);
        assert.ok(item?.unlocked && !item.claimed, 'No duplicate award reaches the mock backend');
        item.claimed = true;
        return route.fulfill({ json: { ok: true, reward: item.reward, coins: item.reward.coins, crystals: item.reward.crystals,
          balance: 100000 + item.reward.coins, balance_crystals: 50 + item.reward.crystals } });
      });
      await page.goto(`${base}/cardgame?tab=achievements`, { waitUntil: 'domcontentloaded' });
      const section = page.locator('.hm-achievements');
      await section.locator('.hm7-ach-grid .hm7-ach').last().waitFor();
      await page.waitForFunction(() => !document.querySelector('.asa-session-splash'), null, { timeout: 90000 });
      assert.equal(await section.getByRole('group', { name: 'Разделы достижений' }).count(), 0, 'No category switcher');
      for (const name of ['Все', ...groups.map(g => g.title)]) assert.equal(await section.getByRole('button', { name, exact: true }).count(), 0, `No category button ${name}`);
      const cards = section.locator('.hm7-ach-grid .hm7-ach');
      assert.equal(await cards.count(), items.length, 'All achievements remain available');
      const labels = await cards.evaluateAll(els => els.map(el => el.getAttribute('aria-label')));
      for (const item of items) assert.ok(labels.some(label => label?.startsWith(item.title)), `Available: ${item.id}`);
      assert.equal(await hOverflow(page), 0, `Collection overflow at ${width}`);
      const geometry = await cards.evaluateAll(els => els.map(el => {
        const r = el.getBoundingClientRect(), name = el.querySelector('.hm7-ach-name');
        return { w: r.width, h: r.height, overflow: el.scrollWidth - el.clientWidth,
          title: name.textContent, titleOverflow: name.scrollHeight - name.clientHeight };
      }));
      assert.ok(geometry.every(g => g.w >= 44 && g.h >= 44 && g.overflow <= 1), 'All cards are usable tap targets');
      assert.deepEqual(geometry.filter(g => g.titleOverflow > 1).map(g => g.title), [], 'All achievement names fit without truncation');
      await section.scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(out, `collection-${width}.png`) });
      const card = title => cards.filter({ has: page.locator('.hm7-ach-name', { hasText: new RegExp(`^${title}$`) }) });
      const open = async title => {
        const trigger = card(title); await trigger.click();
        const dialog = page.getByRole('dialog', { name: title, exact: true }); await dialog.waitFor();
        return { trigger, dialog };
      };

      // A distant locked medal stays reachable and its dialog returns focus on Escape.
      const locked = items.findLast(a => !a.unlocked);
      let { trigger, dialog } = await open(locked.title);
      assert.equal(await dialog.getByRole('button', { name: /^Забрать / }).count(), 0);
      await dialogBounds(dialog, `Locked ${width}`);
      await page.keyboard.press('Shift+Tab');
      assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true, 'Keyboard focus stays in dialog');
      await page.keyboard.press('Tab');
      assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true, 'Tab wraps inside dialog');
      await page.keyboard.press('Escape');
      assert.equal(await dialog.count(), 0);
      assert.equal(await trigger.evaluate(el => document.activeElement === el), true, 'Escape restores focus');

      ({ trigger, dialog } = await open('Основатель'));
      const initial = await dialogBounds(dialog, `Reward ${width}`);
      await page.screenshot({ path: path.join(out, `reward-${width}.png`) });
      await page.setViewportSize({ width, height: 360 });
      await page.waitForFunction(() => document.querySelector('.hm-ach-dialog')?.getBoundingClientRect().bottom <= visualViewport.height);
      const short = await dialogBounds(dialog, `Short viewport ${width}`);
      const claim = dialog.getByRole('button', { name: /^Забрать / });
      const claimBox = await claim.boundingBox();
      assert.ok(claimBox.y >= 0 && claimBox.y + claimBox.height <= 326, 'Claim button reachable with safe area');
      await claim.dblclick({ delay: 15 });
      await dialog.getByText('Награда получена', { exact: true }).waitFor();
      assert.deepEqual(writes, ['founder'], 'Double tap claims once');
      assert.equal(await dialog.getByRole('button', { name: /^Забрать / }).count(), 0);
      await dialogBounds(dialog, `Success ${width}`);
      await page.screenshot({ path: path.join(out, `collected-${width}.png`) });
      await dialog.getByRole('button', { name: 'К достижениям', exact: true }).click();
      assert.equal(await dialog.count(), 0);
      assert.equal(await trigger.evaluate(el => document.activeElement === el), true, 'Reward receipt returns focus');
      assert.ok(await trigger.getAttribute('aria-label').then(label => !/награда ждёт/i.test(label)), 'Claimed card updates');
      await page.setViewportSize({ width, height });

      if (width === 390) {
        // Failure keeps the same award retryable. Only a successful POST changes server state.
        failClaim = true;
        ({ dialog } = await open('Полный состав'));
        await dialog.getByRole('button', { name: /^Забрать / }).click();
        await dialog.getByRole('alert').filter({ hasText: 'Не удалось забрать награду: тест' }).waitFor();
        assert.equal(items.find(a => a.id === 'full_squad').claimed, false);
        assert.equal(await dialog.getByRole('button', { name: /^Забрать / }).isEnabled(), true);
        failClaim = false;
        await dialog.getByRole('button', { name: /^Забрать / }).click();
        await dialog.getByText('Награда получена', { exact: true }).waitFor();
        assert.deepEqual(writes, ['founder', 'full_squad', 'full_squad']);
        await dialog.getByRole('button', { name: 'К достижениям', exact: true }).click();

        // A received reward must remain claimed even if refreshing the collection fails.
        ({ dialog } = await open('Своя арена'));
        failRefresh = true;
        await dialog.getByRole('button', { name: /^Забрать / }).click();
        await dialog.getByText('Награда получена', { exact: true }).waitFor();
        await page.getByRole('alert').filter({ hasText: /обнов/i }).first().waitFor();
        const writesAfterSuccess = writes.length;
        await dialog.getByRole('button', { name: 'К достижениям', exact: true }).click();
        ({ dialog } = await open('Своя арена'));
        assert.equal(await dialog.getByRole('button', { name: /^Забрать / }).count(), 0, 'No duplicate claim after failed refresh');
        await page.keyboard.press('Escape');
        failRefresh = false;
        const refresh = page.getByRole('button', { name: /Обновить/i });
        if (await refresh.count()) await refresh.first().click();
        await page.waitForTimeout(300);
        assert.equal(writes.length, writesAfterSuccess, 'Refreshing cannot repeat an awarded purchase');
        assert.equal(items.find(a => a.id === 'own_arena').claimed, true);
      }
      assert.equal(await hOverflow(page), 0);
      assert.deepEqual(otherWrites, [], 'No unrelated account writes'); assert.deepEqual(errors, [], 'No browser exceptions');
      results.push({ width, height, cards: items.length, initial, short, writes, listReads, errors });
      console.log(JSON.stringify({ width, cards: items.length, shortViewport: true, claimWrites: writes.length, errors }));
      await context.close();
    }
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ ok: true, results }, null, 2));
    console.log(JSON.stringify({ ok: true, widths: results.map(r => r.width), achievements: rows.length, singleClaim: true, retry: true, failedRefresh: true, focus: true }));
  } catch (error) {
    if (current && !current.isClosed()) await current.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {});
    throw error;
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
