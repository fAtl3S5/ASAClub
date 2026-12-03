import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('./engine.ts', import.meta.url))], bundle: true, write: false, platform: 'node', format: 'cjs' });
const module = { exports: {} };
new Function('module', 'exports', 'require', outputFiles[0].text)(module, module.exports, require);
const { DurakSession, cardId } = module.exports;

function conservation(session) {
  const g = session.core;
  const cards = [...g.stock.cards, ...g.discard.cards, ...g.hands.flatMap(hand => hand.cards), ...g.table.getCards()];
  assert.equal(cards.length, 36);
  assert.equal(new Set(cards.map(cardId)).size, 36);
  assert.ok(g.table.countAttacks() <= 6);
  for (const [attack, defense] of g.table.pairs) if (defense) assert.ok(g.canBeat(attack, defense));
}
function fixture(human, bot, stock = []) {
  const session = new DurakSession(), g = session.core;
  const card = ([rank, suit]) => g.deck.find(rank, suit);
  g.hands[0].cards = human.map(card); g.hands[1].cards = bot.map(card);
  g.stock.cards = stock.map(card); g.table.clear();
  const used = new Set([...g.hands[0].cards, ...g.hands[1].cards, ...g.stock.cards]);
  g.discard.cards = g.deck.cards.filter(c => !used.has(c));
  g.trump = g.deck.find(14, 'spades'); g.attacker = g.hands[0]; g.defender = g.hands[1];
  g.emptyHands = []; g.finished = false; g.history = []; g.updateTurnedHands();
  return session;
}
const attack = card => ({ kind: 'attack', card: { rank: card[0], suit: card[1] } });
const pass = { kind: 'pass' };
const defense = (target, card) => ({ kind: 'defend', target: { rank: target[0], suit: target[1] }, card: { rank: card[0], suit: card[1] } });

const initial = new DurakSession();
assert.equal(initial.view().stock, 24); assert.equal(initial.view().hand.length, 6); assert.equal(initial.view().botCount, 6);
assert.equal(initial.core.stock.cards[0], initial.core.trump);
assert.equal(initial.play(1 - initial.actor(), pass), false);
assert.equal(initial.play(initial.actor(), attack([2, 'spades'])), false);
conservation(initial);
const trumpRules = fixture([[6, 'clubs']], [[7, 'hearts']]).core;
assert.ok(trumpRules.canBeat({ rank: 14, suit: 'hearts' }, { rank: 6, suit: 'spades' }));
assert.equal(trumpRules.canBeat({ rank: 6, suit: 'spades' }, { rank: 14, suit: 'hearts' }), false);
assert.ok(trumpRules.canBeat({ rank: 6, suit: 'spades' }, { rank: 7, suit: 'spades' }));
assert.equal(trumpRules.canBeat({ rank: 7, suit: 'spades' }, { rank: 6, suit: 'spades' }), false);

let s = fixture([[6, 'clubs'], [9, 'diamonds']], [[7, 'clubs'], [10, 'hearts']]);
assert.ok(s.play(0, attack([6, 'clubs'])));
assert.equal(s.play(0, attack([9, 'diamonds'])), false, 'unmatched rank must not attack');
assert.ok(s.play(0, pass));
assert.equal(s.play(1, defense([6, 'clubs'], [10, 'hearts'])), false, 'off-suit nontrump cannot defend');
assert.ok(s.play(1, defense([6, 'clubs'], [7, 'clubs'])));
assert.ok(s.play(0, pass));
assert.equal(s.core.attacker.pos, 1); assert.equal(s.core.table.countAttacks(), 0); conservation(s);

s = fixture([[6, 'clubs'], [9, 'diamonds']], [[7, 'hearts'], [10, 'hearts']]);
assert.ok(s.play(0, attack([6, 'clubs']))); assert.ok(s.play(0, pass)); assert.ok(s.play(1, pass));
assert.equal(s.core.hands[1].count(), 3); assert.equal(s.core.attacker.pos, 0); conservation(s);

s = fixture([[6, 'clubs'], [6, 'diamonds'], [9, 'diamonds']], [[7, 'hearts']]);
assert.ok(s.play(0, attack([6, 'clubs'])));
assert.equal(s.play(0, attack([6, 'diamonds'])), false, 'cannot exceed defender hand');
assert.ok(s.play(1, pass)); conservation(s);

s = fixture([[6, 'clubs']], [[7, 'clubs']]);
assert.ok(s.play(0, attack([6, 'clubs']))); assert.ok(s.play(1, defense([6, 'clubs'], [7, 'clubs'])));
assert.equal(s.view().result, 'draw'); conservation(s);
s = fixture([[6, 'clubs']], [[7, 'hearts']]);
assert.ok(s.play(0, attack([6, 'clubs']))); assert.ok(s.play(1, pass)); assert.equal(s.view().result, 'win'); conservation(s);

s = fixture([[6, 'clubs']], [[7, 'clubs']], [[14, 'spades']]);
assert.ok(s.play(0, attack([6, 'clubs']))); assert.ok(s.play(1, defense([6, 'clubs'], [7, 'clubs'])));
assert.equal(s.core.hands[0].get(0).rank, 14, 'last trump draws to attacker first');
assert.equal(s.view().result, 'loss'); conservation(s);

let seed = 812947;
const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const originalRandom = Math.random;
Math.random = random;
let totalMoves = 0;
try {
  for (let game = 0; game < 200; game++) {
    s = new DurakSession(); let steps = 0;
    while (!s.core.finished && steps++ < 10000) {
      conservation(s);
      const actor = s.actor(), moves = s.legalMoves(actor);
      assert.ok(moves.length, `stuck game ${game}`);
      const move = game % 2 ? moves[Math.floor(random() * moves.length)] : s.chooseMove(actor);
      assert.ok(s.play(actor, move));
    }
    assert.ok(s.core.finished, `move limit game ${game}`); conservation(s); totalMoves += steps;
  }
} finally { Math.random = originalRandom; }
console.log(`Durak: rules, take/discard, trump draw, win/loss/draw, conservation; 200 games / ${totalMoves} moves passed.`);
