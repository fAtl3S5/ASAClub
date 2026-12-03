import { Durak, AttackAction, DefendAction, PassAction } from './vendor/core';

export type Suit = 'diamonds' | 'hearts' | 'clubs' | 'spades';
export type Card = { rank: number; suit: Suit };
export type Move = { kind: 'attack'; card: Card } | { kind: 'defend'; card: Card; target: Card } | { kind: 'pass' };
export type DurakView = {
  hand: Card[]; botCount: number; stock: number; discard: number; trump: Card;
  pairs: [Card, Card?][]; actor: 0 | 1 | null; attacker: 0 | 1;
  result: 'win' | 'loss' | 'draw' | null; moves: Move[]; lastEvent: string;
};

export const suitSymbol: Record<Suit, string> = { diamonds: '\u2666', hearts: '\u2665', clubs: '\u2663', spades: '\u2660' };
const suitName: Record<Suit, string> = { diamonds: 'бубны', hearts: 'червы', clubs: 'трефы', spades: 'пики' };
export const cardId = (card: Card) => `${card.rank}-${card.suit}`;
export const rankLabel = (rank: number) => ({ 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' }[rank] ?? String(rank));
export const cardLabel = (card: Card) => `${rankLabel(card.rank)} ${suitName[card.suit]}`;
export const sameCard = (a: Card, b: Card) => a.rank === b.rank && a.suit === b.suit;

// Delay the upstream early-end optimization until table resolution, so the final
// defense/take and a simultaneous empty-hand draw remain visible and actionable.
class TrainingDurak extends Durak {
  isObviousRoundEnd() { return false; }
}

export class DurakSession {
  readonly core: any;
  constructor() {
    const players = [0, 1].map(pos => ({
      pos, isBot: () => false, getData: () => ({ pos }),
      addWin() {}, addLosing() {}, addDraw() {},
    }));
    this.core = new TrainingDurak({
      room: { players }, game: { decks: {} },
      options: {
        deck: '36', defaultCardsInHand: 6, cardsDealtAtOnce: 6,
        maxAttacks: 6, maxAttacksBeforeDiscard: 6, shuffle: true,
        maxOneColorSequenceFromStock: 0, siege: true, transferable: false,
        stopAttackOnPickingUp: false, withoutTrump: false, fallenAce: false,
      },
    });
    this.core.start();
  }

  private action(actor: number, move: Move): any {
    const data = move.kind === 'attack' ? { cards: [move.card] }
      : move.kind === 'defend' ? { pairs: [[move.target, move.card]] } : {};
    const Action = move.kind === 'attack' ? AttackAction : move.kind === 'defend' ? DefendAction : PassAction;
    return new Action({ play: this.core, player: this.core.hands[actor].player, data });
  }

  actor(): 0 | 1 | null {
    if (this.core.finished) return null;
    const attacking = this.core.getActiveAttacker();
    if (attacking) return attacking.pos;
    if (!this.core.defender.turned) return this.core.defender.pos;
    return null;
  }

  legalMoves(actor: number): Move[] {
    if (actor !== this.actor()) return [];
    const candidates: Move[] = [{ kind: 'pass' }];
    for (const card of this.core.hands[actor].serialize() as Card[]) {
      candidates.push({ kind: 'attack', card });
      for (const target of this.core.table.getOpenAttacks() as Card[]) {
        candidates.push({ kind: 'defend', card, target: { rank: target.rank, suit: target.suit } });
      }
    }
    return candidates.filter(move => this.action(actor, move).validate());
  }

  play(actor: number, move: Move): boolean {
    if (actor !== this.actor()) return false;
    const action = this.action(actor, move);
    if (!action.validate()) return false;
    action.execute();
    return true;
  }

  chooseMove(actor: number): Move | undefined {
    const moves = this.legalMoves(actor);
    const value = (card: Card) => card.rank + (card.suit === this.core.trump.suit ? 20 : 0);
    // Only own legal cards, public table and trump inform this policy.
    const cards = moves.filter((move): move is Exclude<Move, { kind: 'pass' }> => move.kind !== 'pass');
    cards.sort((a, b) => value(a.card) - value(b.card));
    return cards[0] ?? moves[0];
  }

  view(): DurakView {
    const g = this.core;
    const end = [...g.history].reverse().find((event: any) => event.type === 'end');
    const result = !g.finished ? null : end?.data.loser === 0 ? 'loss' : end?.data.loser === 1 ? 'win' : 'draw';
    const messages: Record<string, string> = {
      pickUp: 'Карты со стола взяты в руку.', discard: 'Карты отправлены в отбой.',
      attack: 'На столе новая атака.', defend: 'Карта покрыта.', deal: 'Карты добраны из колоды.',
    };
    const event = [...g.history].reverse().find((entry: any) => messages[entry.type]);
    return {
      hand: g.hands[0].serialize().sort((a: Card, b: Card) =>
        Number(a.suit === g.trump.suit) - Number(b.suit === g.trump.suit) || a.suit.localeCompare(b.suit) || a.rank - b.rank),
      botCount: g.hands[1].count(), stock: g.stock.count(), discard: g.discard.count(),
      trump: g.trump.serialize(), pairs: g.table.serialize(), actor: this.actor(),
      attacker: g.attacker.pos, result, moves: this.legalMoves(0), lastEvent: event ? messages[event.type] : '',
    };
  }
}
