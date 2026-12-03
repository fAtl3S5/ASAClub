// Local UI verification. All API calls and external traffic are intercepted.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5197';
const output = process.env.SHOT_DIR || path.join(__dirname, '../.visual-check/team-diplomacy');

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let isOwner = true;
    let fail = false;
    let mutations = 0;
    let relations = [];
    const teams = [{ id: 2, name: 'Северная звезда' }, { id: 3, name: 'КомандаСОченьДлиннымНазваниемБезПробелов' }];
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname.startsWith('/api/')) {
        let json = {};
        if (url.pathname === '/api/team/mine') json = {
          club: { id: 1, name: 'Сибирь', owner_name: 'Александр', owner_id: 1, treasury: 1000, team_ovr: 72,
            status: 'open', achievements: [], level: { level: 2, avg_xp: 300, next_level_xp: 600, slots: 22 } },
          member: { role: isOwner ? 'owner' : 'forward', role_label: isOwner ? 'Владелец' : 'Нападающий' },
          members: [], is_owner: isOwner, is_captain_or_above: isOwner, roles: [],
        };
        if (url.pathname === '/api/team/clubs' || url.pathname === '/api/team/logs') json = [];
        if (url.pathname === '/api/team/battle-status') json = { has_active_battle: false };
        if (url.pathname === '/api/team/club-tasks') json = { tasks: [] };
        if (url.pathname === '/api/team/announcements') json = { announcements: [], can_post: false };
        if (url.pathname === '/api/team/club-match/opponents') json = { opponents: [], battles_left: 3, daily_limit: 3 };
        if (url.pathname === '/api/team/club-match/history') json = { matches: [] };
        if (url.pathname === '/api/team/diplomacy') {
          if (fail) return route.fulfill({ status: 503, json: { detail: 'Временно недоступно' } });
          json = { club_id: 1, is_owner: isOwner, teams, relations };
        }
        if (url.pathname === '/api/team/diplomacy/offers') {
          const body = request.postDataJSON();
          mutations++;
          relations = [{ id: 1, club_low_id: 1, club_high_id: body.opponent_id, proposer_id: 1,
            kind: body.kind, version: body.expected_version + 1, status: 'pending', match_id: null }];
          json = relations[0];
        }
        if (/\/diplomacy\/\d+\/actions$/.test(url.pathname)) {
          mutations++;
          const body = request.postDataJSON();
          const row = relations[0];
          assert.equal(body.expected_version, row.version);
          if (body.action === 'revoke') assert.equal(body.confirm, true);
          row.version++;
          row.status = { withdraw: 'withdrawn', revoke: 'revoked', decline: 'declined', accept: row.kind === 'alliance' ? 'allied' : 'completed' }[body.action];
          if (row.status === 'completed') row.match = { id: 7, club_a_id: 2, club_b_id: 1, score_a: 1, score_b: 2 };
          json = row;
        }
        return route.fulfill({ json });
      }
      if (url.origin === base) return route.continue();
      return route.fulfill({ body: '', contentType: 'text/plain' });
    });
    const open = async () => {
      await page.goto(`${base}/scripts/team-diplomacy-preview.html`);
      await page.getByRole('button', { name: 'Дипломатия', exact: true }).click();
      await page.locator('.team-diplomacy[aria-busy=false]').waitFor();
    };
    const checkLayout = async () => {
      assert.deepEqual(await page.locator('.team-diplomacy').evaluate(root => [...root.querySelectorAll('*')].filter(el => {
        if (['OPTION', 'LEGEND'].includes(el.tagName)) return false;
        const box = el.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1);
      }).map(el => el.tagName + '.' + el.className)), []);
    };

    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: width > 500 ? 900 : 844 });
      await open();
      await page.getByLabel('Команда-соперник').selectOption('2');
      await page.getByRole('button', { name: 'Отправить предложение' }).click();
      await page.getByRole('button', { name: 'Отозвать', exact: true }).waitFor();
      await checkLayout();
      await page.locator('.team-diplomacy').screenshot({ path: path.join(output, `owner-${width}.png`), style: '.bottom-nav { visibility: hidden; }' });
      await page.getByRole('button', { name: 'Отозвать', exact: true }).click();
      await page.getByText('Союз · Предложение отозвано', { exact: true }).waitFor();
    }
    relations = [{ id: 1, club_low_id: 1, club_high_id: 3, proposer_id: 3, kind: 'alliance', status: 'allied', version: 5 }];
    await page.setViewportSize({ width: 320, height: 844 });
    await open();
    await page.getByRole('button', { name: 'Расторгнуть союз' }).click();
    const before = mutations;
    await page.getByRole('button', { name: 'Отмена', exact: true }).click();
    assert.equal(mutations, before);
    await page.getByRole('button', { name: 'Расторгнуть союз' }).click();
    await checkLayout();
    await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await page.getByText('Союз · Союз расторгнут', { exact: true }).waitFor();

    relations = [{ id: 1, club_low_id: 1, club_high_id: 2, proposer_id: 2, kind: 'war', status: 'pending', version: 9 }];
    await open();
    await page.getByRole('button', { name: 'Принять', exact: true }).click();
    assert.equal(relations[0].status, 'pending');
    await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await page.getByText('Счёт 2:1 · матч №7').waitFor();
    await page.locator('.main-content').evaluate(el => { el.scrollTop = el.scrollHeight; });
    const linkBox = await page.getByRole('button', { name: 'Клубные матчи и битвы' }).boundingBox();
    const navBox = await page.locator('.bottom-nav').boundingBox();
    assert.ok(linkBox && navBox && linkBox.y + linkBox.height <= navBox.y, 'Battle link must clear the fixed bottom navigation');
    await page.getByRole('button', { name: 'Клубные матчи и битвы' }).click();
    await page.getByRole('button', { name: /Клубные битвы/ }).waitFor();

    isOwner = false;
    await open();
    assert.equal(await page.getByRole('button', { name: 'Отправить предложение' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Принять', exact: true }).count(), 0);
    await page.getByText('Решения принимает владелец команды.').waitFor();
    await checkLayout();
    await page.locator('.team-diplomacy').screenshot({ path: path.join(output, 'member-320.png'), style: '.bottom-nav { visibility: hidden; }' });
    fail = true;
    await open();
    await page.getByRole('alert').filter({ hasText: 'Временно недоступно' }).waitFor();
    fail = false;
    relations = [];
    await page.getByRole('button', { name: 'Обновить отношения' }).click();
    await page.getByText('Союзов и вызовов пока нет.').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: 320/390/1280px, offers/withdraw, revoke confirmation, war consent/result, member permissions, error retry, battle link. API mocked; no external traffic.');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
