import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let library;
try { library = require.resolve('battleships-engine'); }
catch { library = createRequire(fileURLToPath(new URL('../../../.visual-check/durak-seabattle/package.json', import.meta.url))).resolve('battleships-engine'); }
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('./engine.ts', import.meta.url))], bundle: true, write: false,
  platform: 'node', format: 'cjs', alias: { 'battleships-engine': library } });
const module = { exports: {} };
new Function('module', 'exports', 'require', outputFiles[0].text)(module, module.exports, require);
const { boardFor, placeShip, randomFleet, newSeaGame, startBattle, fire, chooseBotShot, key, CELLS } = module.exports;
let seed = 99241;
const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
assert.equal(placeShip([], { type: 'aircraft_carrier', coords: { x: 8, y: 1 }, direction: 'hor' }), null);
assert.equal(placeShip([], { type: 'cruiser', coords: { x: 1.5, y: 1 }, direction: 'hor' }), null);
const edge = placeShip([], { type: 'cruiser', coords: { x: 9, y: 10 }, direction: 'hor' });
assert.ok(edge); assert.equal(boardFor(edge).takenCells.size, 2);
assert.equal(placeShip(edge, { type: 'submarine', coords: { x: 8, y: 10 }, direction: 'hor' }), null);
assert.equal(startBattle(newSeaGame()).phase, 'setup');
assert.deepEqual(newSeaGame().enemy, []);
assert.throws(() => boardFor(edge, [{ coords: { x: 9, y: 10 }, outcome: 'hit' }, { coords: { x: 9, y: 10 }, outcome: 'hit' }]));

let totalShots = 0;
for (let game = 0; game < 50; game++) {
  const fleet = randomFleet(random), board = boardFor(fleet);
  assert.equal(board.ships.size, 5); assert.equal(board.takenCells.size, 17);
  const setup = { ...newSeaGame(), player: fleet };
  let state = startBattle(setup);
  const first = { x: 1, y: 1 };
  assert.equal(fire(state, 'bot', first), state, 'wrong turn rejected');
  state = fire(state, 'player', first);
  assert.equal(fire(state, 'player', first), state, 'repeated click rejected');
  let count = 1;
  while (state.phase === 'battle' && count++ < 201) {
    const shots = state.turn === 'player' ? state.playerShots : state.botShots;
    const snapshot = JSON.stringify(shots);
    const coords = chooseBotShot(shots, random);
    assert.ok(coords); assert.ok(!shots.some(shot => key(shot.coords) === key(coords)));
    assert.equal(JSON.stringify(shots), snapshot);
    state = fire(state, state.turn, coords);
  }
  assert.notEqual(state.phase, 'battle');
  const winnersShots = state.phase === 'win' ? state.playerShots : state.botShots;
  assert.equal(winnersShots.filter(shot => shot.outcome !== 'miss').length, 17);
  assert.equal(winnersShots.filter(shot => shot.outcome === 'sunk').length, 5);
  assert.equal(fire(state, state.turn, first), state, 'finished game locked');
  totalShots += count;
}
const feedback = Object.freeze([{ coords: Object.freeze({ x: 5, y: 5 }), outcome: 'hit' }]);
assert.equal(Math.abs(chooseBotShot(feedback, () => 0).x - 5) + Math.abs(chooseBotShot(feedback, () => 0).y - 5), 1);
assert.equal(chooseBotShot(CELLS.map(coords => ({ coords, outcome: 'miss' }))), null);
console.log(`SeaBattle: placement, bounds, overlap, repeat shots, turn gates, sink/endgame and public-only targeting; 50 games / ${totalShots} shots passed.`);
