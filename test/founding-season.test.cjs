const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { buildSync } = require('../game/node_modules/esbuild');

const root = path.join(__dirname, '../game');
const entry = buildSync({
  absWorkingDir: root,
  stdin: { contents: "export * from './src/story/engine'; export * from './src/story/storage'; export * from './src/story/script'; export * from './src/story/foundingProfile'; export * from './src/story/foundingSeason';", resolveDir: root },
  bundle: true, write: false, platform: 'node', format: 'cjs',
  define: { 'import.meta.env.BASE_URL': '"/game/"' },
}).outputFiles[0].text;
const loaded = { exports: {} };
new Function('module', 'exports', entry)(loaded, loaded.exports);
const { STORY, FOUNDING_SHOTS, defaultSave, storyPanel, resolveScene, managerStyle, shouldResumeStory, campaignEnding,
  loadStory, saveStory, restartStory, recordStoryMatch, completeStoryMission } = loaded.exports;

test('every founding scene is reachable and has its own illustration', () => {
  const seen = new Set();
  const illustrations = new Map();
  const checkPanel = (id, panel) => {
    assert.ok(panel, id);
    const bytes = readFileSync(path.join(root, 'public', panel.replace(/^\/game\//, '')));
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.equal(illustrations.has(hash), false, `${id} shares artwork with ${illustrations.get(hash)}`);
    illustrations.set(hash, id);
  };
  const visit = (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    if (id.startsWith('__')) {
      assert.ok(['__decline__', '__skip_editor__', '__ending__', '__finish__'].includes(id));
      if (id === '__ending__') { visit('season_end_win'); visit('season_end_bitter'); }
      return;
    }
    const scene = STORY[id];
    assert.ok(scene, id);
    assert.equal(scene.id, id);
    checkPanel(id, storyPanel(scene));
    for (const [index, art] of (FOUNDING_SHOTS[id] ?? []).entries()) {
      checkPanel(`${id} variant ${index + 1}`, storyPanel({ ...scene, panel: art.panel }));
    }
    const targets = [scene.next, scene.mission?.next, ...((scene.choices || []).map(c => c.next))].filter(Boolean);
    assert.ok(targets.length > 0, id);
    targets.forEach(visit);
  };
  visit(defaultSave().sceneId);
  assert.ok(Object.keys(STORY).filter(id => id.startsWith('season_')).every(id => seen.has(id)));
  assert.deepEqual(STORY.season_offer_job.choices.map(c => c.id), ['accept_job', 'decline_job']);
  assert.deepEqual(STORY.season_decline_tv.choices.map(c => c.next), ['__decline__']);
});

test('the phone pickup and walk to the office are playable beats in order', () => {
  const walk = from => {
    const ids = [];
    for (let id = `season_${from}`; id; id = resolveScene({ ...defaultSave(), sceneId: id }).scene.next) {
      assert.ok(ids.length < 20);
      ids.push(id.replace('season_', ''));
    }
    return ids;
  };
  assert.deepEqual(walk('tv'), ['tv', 'phone', 'pickup', 'hello', 'call_quiet', 'offer_job']);
  assert.match(storyPanel(STORY.season_phone), /campaign-ringing-call\.webp$/);
  assert.match(storyPanel(STORY.season_pickup), /campaign-lift-call\.webp$/);
  assert.match(STORY.season_pickup.text, /из кредитной организации звонят, что ли\? Алло\./);
  assert.deepEqual(walk('gear'), [
    'gear', 'morning', 'yard', 'name', 'guard', 'hall', 'bottles', 'trophy', 'office_door', 'interview_gear', 'interview_tactics',
  ]);
});

test('each of the eight gear combinations plays exactly its own inserts', () => {
  const items = ['cap', 'notes', 'skates'];
  for (let mask = 0; mask < 8; mask += 1) {
    const gear = items.filter((_, n) => mask & (1 << n));
    const shown = [];
    let turns = 0;
    for (let id = 'season_interview_gear'; id !== 'season_interview_tactics';) {
      assert.ok(turns++ < 4);
      const { scene, text } = resolveScene({ ...defaultSave(), sceneId: id, gear });
      if (id !== 'season_interview_gear') shown.push([id, text]);
      id = scene.next;
      assert.ok(id);
    }
    assert.deepEqual(shown.map(([id]) => id), gear.map(item => `season_gear_${item}`));
  }
});

test('interview reactions choose artwork, and profiles unlock a finale option', () => {
  const save = { ...defaultSave(), gear: ['cap', 'skates'], interview: ['analyst', 'bold', 'analyst'] };
  assert.match(resolveScene({ ...save, sceneId: 'season_gear_cap' }).text, /Кепка наша/);
  assert.match(resolveScene({ ...save, sceneId: 'season_gear_skates' }).text, /с коньками/);
  assert.equal(managerStyle(save.interview), 'analyst');
  assert.equal(managerStyle(['analyst', 'coach', 'bold']), 'balanced');
  assert.match(resolveScene({ ...save, sceneId: 'season_interview_result' }).text, /разобрался/);
  assert.match(resolveScene({ ...save, sceneId: 'season_tactics_reply' }).text, /за десять секунд/);
  assert.match(resolveScene({ ...save, sceneId: 'season_goal_reply' }).text, /Усатого за кассу/);
  assert.match(storyPanel(resolveScene({ ...save, sceneId: 'season_goal_reply' }).scene), /goal-playoffs\.webp$/);
  assert.match(storyPanel(resolveScene({ ...save, sceneId: 'season_interview_result' }).scene), /profile-plan\.webp$/);
  assert.deepEqual(resolveScene({
    ...save, sceneId: 'season_last_tactic', flags: { ...save.flags, manager_style: 'analyst' },
  }).choices.map(c => c.id), ['short_shifts', 'video_plan']);
  assert.equal(resolveScene({ ...save, sceneId: 'season_crisis' }).choices.some(c => c.id === 'repair'), false);
  assert.equal(resolveScene({
    ...save, sceneId: 'season_crisis', flags: { ...save.flags, money: 2 },
  }).choices.some(c => c.id === 'repair'), true);
});

test('winning, losing and unplayed finals have distinct art and a complete epilogue', () => {
  const save = { ...defaultSave(), flags: { ...defaultSave().flags, trust: 3, money: 2, form: 3, rep: 3 } };
  const results = [undefined, { opponent: 'Сокол', score: [3, 1], won: true }, { opponent: 'Сокол', score: [1, 2], won: false }];
  const shown = results.map(final => resolveScene({ ...save, sceneId: 'season_final_result', matches: { final } }));
  assert.deepEqual(shown.map(result => storyPanel(result.scene).split('/').pop()),
    ['campaign-no-final-score.webp', 'campaign-final-win.webp', 'campaign-final-loss.webp']);
  assert.doesNotMatch(shown[0].text, /\d:\d|Сокол/);
  assert.match(shown[1].text, /Сокол: 3:1 — выиграли/);
  assert.match(shown[2].text, /Сокол: 1:2 — проиграли/);
  const endings = results.map(final => campaignEnding({ ...save, sceneId: 'season_board_wait', matches: { final } }));
  assert.deepEqual(endings, ['bitter', 'win', 'bitter']);
  for (const ending of new Set(endings)) {
    const path = [];
    for (let id = `season_end_${ending}`; id; id = STORY[id].next) path.push(id);
    assert.deepEqual(path, ['end_' + ending, 'sponsor_close', 'shadow_close', 'end_sanya', 'kids_return', 'home_again', 'call_home', 'recap'].map(id => `season_${id}`));
  }
});

test('the epilogue follows the sponsor, investigation and arena decisions', () => {
  const scene = (suffix, history) => resolveScene({ ...defaultSave(), sceneId: `season_${suffix}`, history });
  assert.match(scene('sponsor_close', ['full_deal']).text, /Вычёркивает пункт о составе/);
  assert.match(storyPanel(scene('sponsor_close', ['counter_deal']).scene), /sponsor-banner\.webp$/);
  assert.match(scene('sponsor_close', ['no_deal']).text, /Роман больше не перезвонил/);
  assert.match(scene('shadow_close', ['witness']).text, /оригиналы накладных/);
  assert.match(scene('shadow_close', ['publish']).text, /забрала бумаги на проверку/);
  assert.match(storyPanel(scene('kids_return', ['repair']).scene), /junior-ice\.webp$/);
  assert.match(scene('kids_return', ['swap']).text, /Соседний каток/);
  assert.match(STORY.season_hello.text, /Академии ASA/);
});

test('sponsor and player decisions get a payoff; skipping the fixture does not invent a match', () => {
  const save = defaultSave();
  const report = history => resolveScene({ ...save, sceneId: 'season_friday_report', history }).text;
  assert.match(report(['full_deal']), /этот пункт договора надо менять/);
  assert.match(report(['counter_deal']), /два раза доставка/);
  assert.doesNotMatch(report(['no_deal']), /племянник/);
  const ending = { ...save, sceneId: 'season_end_sanya', flags: { ...save.flags, sanya_ally: true } };
  assert.match(resolveScene(ending).text, /лёд на понедельник/);
  assert.match(resolveScene({ ...ending, history: ['kirill_cover'] }).text, /Кирилл просил скинуть расписание/);
  assert.match(resolveScene({ ...ending, history: ['kirill_mornings'] }).text, /оставить утренний лёд/);
  assert.match(resolveScene({ ...ending, history: ['kirill_bench'] }).text, /вместе разобрать углы/);
  assert.match(resolveScene({ ...save, sceneId: 'season_bench_reply', history: ['forecheck'] }).text, /это прогулка/);
  assert.match(resolveScene({ ...ending, matches: { final: { opponent: 'Сокол', score: [3, 1], won: true } } }).text, /Лавка после игры/);
});

test('active campaign fixtures store one actual result and restore the intended scene', () => {
  const data = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key),
  } });
  try {
    const id = '111';
    const match = { opponent: 'Сокол', score: [3, 1], won: true };
    assert.equal(recordStoryMatch(id, match), false);
    saveStory(id, { ...defaultSave(), gear: ['notes'], status: 'mission', sceneId: 'season_final_match',
      mission: { route: '/cardgame?tab=season', returnScene: 'season_final_result', title: 'Решающий матч', hint: '', matchSlot: 'final' } });
    assert.equal(recordStoryMatch(id, match), true);
    assert.equal(recordStoryMatch(id, { ...match, score: [5, 0] }), false);
    assert.equal(loadStory('222').status, 'idle');
    const back = completeStoryMission(id);
    assert.equal(back.sceneId, 'season_final_result');
    assert.deepEqual(back.gear, ['notes']);
    assert.match(resolveScene(back).text, /Сокол: 3:1 — выиграли/);
    assert.equal(shouldResumeStory(back, true), true);
    saveStory(id, { ...back, status: 'paused' });
    const paused = loadStory(id);
    assert.equal(paused.status, 'paused');
    assert.equal(shouldResumeStory(paused, true), false);
    assert.equal(paused.sceneId, back.sceneId);
    assert.deepEqual(paused.matches.final, match);
    const restarted = restartStory(id, { ...paused, clubName: 'ASA', heroName: 'Глеб', lastChapter: 'finale',
      history: ['repair'], unlocks: ['badge_founder'], flags: { ...paused.flags, crisis: 'calc' } });
    const fresh = loadStory(id);
    assert.equal(fresh.status, 'playing');
    assert.equal(fresh.sceneId, defaultSave().sceneId);
    assert.equal(fresh.heroName, '');
    assert.equal(fresh.clubName, undefined);
    assert.equal(fresh.lastChapter, undefined);
    assert.equal(fresh.matches.final, undefined);
    assert.equal(fresh.flags.crisis, undefined);
    assert.deepEqual(fresh.gear, []);
    assert.deepEqual(fresh.history, []);
    assert.deepEqual(fresh.unlocks, ['badge_founder']);
    assert.equal(restarted.sceneId, fresh.sceneId);
    data.set(`asa.hm.story.v1:${id}`, JSON.stringify({ status: 'playing', sceneId: 'sponsor', clubName: 'ASA' }));
    assert.equal(loadStory(id).sceneId, 'sponsor');
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});
