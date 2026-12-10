const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { buildSync } = require('../game/node_modules/esbuild');

const root = path.join(__dirname, '../game');
const entry = buildSync({
  absWorkingDir: root,
  stdin: { contents: "export * from './src/story/engine'; export * from './src/story/storage'; export * from './src/story/script'; export * from './src/story/foundingProfile';", resolveDir: root },
  bundle: true, write: false, platform: 'node', format: 'cjs',
  define: { 'import.meta.env.BASE_URL': '"/game/"' },
}).outputFiles[0].text;
const loaded = { exports: {} };
new Function('module', 'exports', entry)(loaded, loaded.exports);
const { STORY, defaultSave, storyPanel, resolveScene, managerStyle, shouldResumeStory,
  loadStory, saveStory, recordStoryMatch, completeStoryMission } = loaded.exports;

test('all new scenes are reachable, illustrated, and link to valid destinations', () => {
  const seen = new Set();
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
    const panel = storyPanel(scene);
    assert.ok(panel && existsSync(path.join(root, 'public', panel.replace(/^\/game\//, ''))), id);
    const targets = [scene.next, scene.mission?.next, ...((scene.choices || []).map(c => c.next))].filter(Boolean);
    assert.ok(targets.length > 0, id);
    targets.forEach(visit);
  };
  visit(defaultSave().sceneId);
  assert.ok(Object.keys(STORY).filter(id => id.startsWith('season_')).every(id => seen.has(id)));
  assert.deepEqual(STORY.season_offer_job.choices.map(c => c.id), ['accept_job', 'decline_job']);
  assert.deepEqual(STORY.season_decline_tv.choices.map(c => c.next), ['__decline__']);
});

test('gear reactions and interview profile change visible story and finale options', () => {
  const save = { ...defaultSave(), gear: ['cap', 'skates'], interview: ['analyst', 'bold', 'analyst'] };
  const gear = resolveScene({ ...save, sceneId: 'season_interview_gear' }).text;
  assert.match(gear, /Кепка наша/);
  assert.match(gear, /с коньками/);
  assert.doesNotMatch(gear, /ластиком/);
  assert.equal(managerStyle(save.interview), 'analyst');
  assert.equal(managerStyle(['analyst', 'coach', 'bold']), 'balanced');
  assert.match(resolveScene({ ...save, sceneId: 'season_interview_result' }).text, /разобрался/);
  assert.deepEqual(resolveScene({
    ...save, sceneId: 'season_last_tactic', flags: { ...save.flags, manager_style: 'analyst' },
  }).choices.map(c => c.id), ['short_shifts', 'video_plan']);
  assert.equal(resolveScene({ ...save, sceneId: 'season_crisis' }).choices.some(c => c.id === 'repair'), false);
  assert.equal(resolveScene({
    ...save, sceneId: 'season_crisis', flags: { ...save.flags, money: 2 },
  }).choices.some(c => c.id === 'repair'), true);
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
    data.set(`asa.hm.story.v1:${id}`, JSON.stringify({ status: 'playing', sceneId: 'sponsor', clubName: 'ASA' }));
    assert.equal(loadStory(id).sceneId, 'sponsor');
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});
