// @ts-nocheck
// Vendored from e-champ-durak@1.4.3 and e-champ@2.11.0 (Apache-2.0).
// Modified: flattened modules to browser ESM; server shells replaced by local-only shims.
// See ATTRIBUTION.md and LICENSE-APACHE-2.0.txt. Rule methods otherwise retained.

import { LocalPlay, LocalAction, ArrayHelper } from './local-shell';

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */
const SUITS = Object.freeze([
    'diamonds',
    'hearts',
    'clubs',
    'spades'
]);

const SUIT_COLOR_MAP = Object.freeze({
    diamonds: 'red',
    hearts: 'red',
    clubs: 'black',
    spades: 'black'
});

const COLOR_SUIT_MAP = Object.freeze({
    red: Object.freeze([
        'diamonds',
        'hearts'
    ]),
    black: Object.freeze([
        'clubs',
        'spades'
    ])
});

export class Card {

    static isSameRank (cards) {
        for (const card of cards) {
            if (card.rank !== cards[0].rank) {
                return false;
            }
        }
        return true;
    }

    static getSuits () {
        return SUITS;
    }

    static getSuitColorMap () {
        return SUIT_COLOR_MAP;
    }

    static getColorSuitMap () {
        return COLOR_SUIT_MAP;
    }

    constructor (rank, suit) {
        this.rank = rank;
        this.suit = suit;
        this.faced = false; // was visible to all players
        this.color = SUIT_COLOR_MAP[suit];
        this.data = Object.freeze({rank, suit});
    }

    serialize () {
        return this.data;
    }

    toString () {
        return `${this.rank} ${this.suit}`;
    }
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */
export class CardSet {

    constructor () {
        this.clear();
    }

    isEmpty () {
        return !this.cards.length;
    }

    has (card) {
        return this.cards.includes(card);
    }

    hasRank (rank) {
        for (const card of this.cards) {
            if (card.rank === rank) {
                return true;
            }
        }
    }

    count () {
        return this.cards.length;
    }

    get (index) {
        return this.cards[index];
    }

    find (rank, suit) {
        for (const card of this.cards) {
            if (card.rank === rank && card.suit === suit) {
                return card;
            }
        }
    }

    add (data) {
        if (data instanceof CardSet) {
            this.cards.push(...data.cards);
        } else if (Array.isArray(data)) {
            this.cards.push(...data);
        } else if (data) {
            this.cards.push(data);
        }
    }

    clear () {
        this.cards = [];
    }

    remove (card) {
        const index = this.cards.indexOf(card);
        if (index !== -1) {
            return this.cards.splice(index, 1);
        }
    }

    splice () {
        return this.cards.splice.apply(this.cards, arguments);
    }

    forEach () {
        return this.cards.forEach(...arguments);
    }

    map () {
        return this.cards.map(...arguments);
    }

    shuffle () {
        ArrayHelper.shuffle(this.cards);
    }

    serialize () {
        const cards = [];
        for (const card of this.cards) {
            cards.push(card.data);
        }
        return cards;
    }

    [Symbol.iterator] () {
        return this.cards[Symbol.iterator]();
    }

    getLowestBySuit (suit) {
        let lowestCard = null;
        let lowestRank = Number.MAX_SAFE_INTEGER;
        for (const card of this.cards) {
            if (card.suit === suit && card.rank < lowestRank) {
                lowestCard = card;
                lowestRank = card.rank;
            }
        }
        return lowestCard;
    }

    getLowest () {
        let lowestCard = null;
        let lowestRank = Number.MAX_SAFE_INTEGER;
        for (const card of this.cards) {
            if (card.rank < lowestRank) {
                lowestCard = card;
                lowestRank = card.rank;
            }
        }
        return lowestCard;
    }
};

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class Deck extends CardSet {

    createCards (key, decks) {
        if (Array.isArray(decks?.[key])) {
            return this.createByData(decks[key]);
        }
        switch (key) {
            case '36': return this.createCardsByRange(6, 14);
            case '52': return this.createCardsByRange(2, 14);
        }
        throw new Error(`Invalid deck key: ${key}`);
    }

    createCardsByRange (min, max) {
        this.minRank = min;
        this.maxRank = max;
        this.clear();
        for (let rank = min; rank <= max; ++rank) {
            for (const suit of Card.getSuits()) {
                const card = this.createCard(rank, suit);
                this.add(card);
            }
        }
    }

    createByData (data) {
        this.minRank = Number.MAX_SAFE_INTEGER;
        this.maxRank = Number.MIN_SAFE_INTEGER;
        this.clear();
        for (const [rank, suit] of data) {
            if (rank < this.minRank) {
                this.minRank = rank;
            }
            if (rank > this.maxRank) {
                this.maxRank = rank;
            }
            const card = this.createCard(rank, suit);
            this.add(card);
        }
    }

    createCard () {
        return new Card(...arguments);
    }

    parseCards (items) {
        if (!Array.isArray(items)) {
            return false;
        }
        const result = [];
        for (const item of items) {
            const card = item ? this.find(item.rank, item.suit) : null;
            if (!card) {
                return false;
            }
            result.push(card);
        }
        return result;
    }

    parsePairs (items) {
        if (!Array.isArray(items)) {
            return false;
        }
        const result = [];
        for (const item of items) {
            if (!Array.isArray(item)) {
                return false;
            }
            let [attacking, defending] = item;
            if (!attacking || !defending) {
                return false;
            }
            attacking = this.find(attacking.rank, attacking.suit);
            defending = this.find(defending.rank, defending.suit);
            if (!attacking || !defending) {
                return false;
            }
            result.push([attacking, defending]);
        }
        return result;
    }
};

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class Discard extends CardSet {
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class Hand extends CardSet {

    constructor (player) {
        super();
        this.player = player;
        this.pos = player.pos;
    }

    isBot () {
        return this.player.isBot();
    }

    getData () {
        return this.player.getData();
    }

    clear () {
        super.clear();
        this.turned = false;
    }

    addWin () {
        return this.player.addWin();
    }

    addLosing () {
        return this.player.addLosing();
    }

    addDraw () {
        return this.player.addDraw();
    }

    serializeFacedCards () {
        const cards = [];
        for (const card of this.cards) {
            if (card.faced) {
                cards.push(card.data);
            }
        }
        return [this.count(), cards];
    }
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class Stock extends CardSet {

    getDealCards (num) {
        const counter = this.count();
        if (counter <= num) {
            num = counter;
        }
        return this.splice(-num, num).reverse();
    }

    shuffle ({maxOneColorSequence: max} = {}) {
        super.shuffle();
        if (max && this.checkOneColorSequence(max)) {
            this.shuffle();
        }
    }

    checkOneColorSequence (max) {
        let color = null;
        let counter = 0;
        for (let card of this) {
            if (card.color !== color) {
                color = card.color;
                counter = 1;
                continue;
            }
            counter += 1;
            if (counter > max) {
                return true;
            }
        }
    }
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */
export class Table {

    constructor () {
        this.clear();
    }

    isEmpty () {
        return !this.pairs.length;
    }

    isSameRank ({rank}) {
        for (const [attacking, defending] of this.pairs) {
            if (attacking.rank === rank) {
                return true;
            }
            if (defending?.rank === rank) {
                return true;
            }
        }
        return false;
    }

    isSameAttackingRank ({rank}) {
        for (const [attacking] of this.pairs) {
            if (attacking.rank === rank) {
                return true;
            }
        }
        return false;
    }

    hasOpenAttack () {
        for (const pair of this.pairs) {
            if (!pair[1]) {
                return true;
            }
        }
        return false;
    }

    hasAnyDefense () {
        for (const pair of this.pairs) {
            if (pair[1]) {
                return true;
            }
        }
        return false;
    }

    hasOnlyFullRanks () {
        if (this.pairs.length !== 4) {
            return false;
        }
        const attackingRank = this.pairs[0][0].rank;
        const defendingRank = this.pairs[0][1]?.rank;
        for (let i = 1; i < this.pairs.length; ++i) {
            const pair = this.pairs[i];
            if (pair[0].rank !== attackingRank) {
                return false;
            }
            if (defendingRank) {
                if (pair[1]?.rank !== defendingRank) {
                    return false;
                }
            } else if (pair[1]) {
                return false;
            }
        }
        return true;
    }

    getCards () {
        const cards = [];
        for (const [attacking, defending] of this.pairs) {
            cards.push(attacking);
            if (defending) {
                cards.push(defending);
            }
        }
        return cards;
    }

    getOpenAttacks () {
        const result = [];
        for (const [attacking, defending] of this.pairs) {
            if (!defending) {
                result.push(attacking);
            }
        }
        return result;
    }

    getPairByAttacking (card) {
        for (const pair of this.pairs) {
            if (card === pair[0]) {
                return pair;
            }
        }
    }

    countAttacks () {
        return this.pairs.length;
    }

    countOpenAttacks () {
        let counter = 0;
        for (const pair of this.pairs) {
            if (!pair[1]) {
                ++counter;
            }
        }
        return counter;
    }

    clear () {
        this.pairs = [];
    }

    attack (card) {
        this.pairs.push([card]);
        card.faced = true;
    }

    serialize () {
        return this.pairs.map(p => p[1]
            ? [p[0].data, p[1].data]
            : [p[0].data]);
    }
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class BaseAction extends LocalAction {

    constructor (config) {
        super(config);
        this.hand = this.play.hands[this.player.pos];
    }

    validateBase () {
        return this.validatePlayer()
            && this.validateActiveRound()
            && this.validateTurned();
    }

    validateActiveRound () {
        return this.play.finished
            ? this.setError('Round is over now')
            : true;
    }

    validateTurned () {
        return this.hand.turned
            ? this.setError('Player has already acted')
            : true;
    }
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class AttackAction extends BaseAction {

    validate () {
        if (!this.validateBase()) {
            return false;
        }
        const {play} = this;
        if (this.hand === play.defender) {
            return this.setError('Defender cannot attack');
        }
        const cards = play.deck.parseCards(this.data.cards);
        if (!cards || !cards.length) {
            return this.setError('Invalid cards');
        }
        for (const card of cards) {
            if (!this.hand.has(card)) {
                return this.setError(`Player has no card: ${card}`);
            }
        }
        if (play.table.countAttacks() + cards.length > play.getMaxAttacks()) {
            return this.setError('Too many attacks');
        }
        if (play.table.countOpenAttacks() + cards.length > play.defender.count()) {
            return this.setError('Not enough defender cards');
        }
        if (play.table.isEmpty()) {
            if (this.hand !== play.attacker) {
                return this.setError('Player cannot attack');
            }
            if (cards.length > 1 && !Card.isSameRank(cards)) {
                return this.setError('Attacking cards are not of the same rank');
            }
        } else if (play.options.siege) {
            if (this.hand !== play.getActiveAttacker()) {
                return this.setError(`Player cannot attack before the right neighbor`);
            }
            for (const card of cards) {
                if (!play.table.isSameRank(card)) {
                    return this.setError(`Card cannot attack: ${card}`);
                }
            }
        } else if (this.hand !== play.attacker) {
            return this.setError('Player cannot attack');
        } else {
            for (const card of cards) {
                if (!play.table.isSameAttackingRank(card)) {
                    return this.setError(`Card cannot attack: ${card}`);
                }
            }
        }
        this.cards = cards;
        return true;
    }

    execute () {
        const {play} = this;
        const data = [];
        for (const card of this.cards) {
            this.hand.remove(card);
            play.table.attack(card);
            data.push(card.data);
        }
        play.updateEmptyHands(this.hand);
        play.updateFacedCards();
        this.hand.turned = this.hand.isEmpty();
        if (play.isAttackLimit()) {
            for (const hand of play.hands) {
                hand.turned = true;
            }
        }
        play.defender.turned = false;
        play.changedDefendingCards = false;
        play.addEvent('attack', [this.hand.pos, data]);
        play.endTurn();
    }
};

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class DefendAction extends BaseAction {

    validate () {
        if (!this.validateBase()) {
            return false;
        }
        const {play} = this;
        const items = play.deck.parsePairs(this.data.pairs);
        if (!items || !items.length) {
            return this.setError('Invalid pairs');
        }
        if (this.hand !== play.defender) {
            return this.setError('Player cannot defend');
        }
        if (play.getActiveAttacker()) {
            return this.setError('Attack is not over yet');
        }
        for (const item of items) {
            const [attacking, defending] = item;
            const pair = play.table.getPairByAttacking(attacking);
            if (!pair) {
                return this.setError(`No attacking card: ${attacking}`);
            }
            if (pair[1]) {
                return this.setError(`Attacking card is already beaten: ${attacking}`);
            }
            if (!this.hand.has(defending)) {
                return this.setError(`Hand has no card: ${defending}`);
            }
            if (!play.canBeat(attacking, defending)) {
                return this.setError(`Defending card is weak: ${defending}`);
            }
            item.push(pair);
        }
        this.items = items;
        return true;
    }

    execute () {
        const data = [];
        for (const [attacking, defending, pair] of this.items) {
            this.hand.remove(defending);
            pair[1] = defending;
            data.push([attacking.data, defending.data]);
            defending.faced = true;
        }
        const {play} = this;
        play.changedDefendingCards = true;
        play.updateEmptyHands(this.hand);
        play.updateFacedCards();
        if (!play.table.hasOpenAttack()) {
            play.updateTurnedHands();
        }
        play.addEvent('defend', [this.hand.pos, data]);
        play.endTurn();
    }
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class PassAction extends BaseAction {

    validate () {
        if (!this.validateBase()) {
            return false;
        }
        const {play} = this;
        if (this.hand === play.defender) {
            if (play.getActiveAttacker()) {
                return this.setError('Attack is not over yet');
            }
            if (!play.table.hasOpenAttack()) {
                return this.setError('No attack to pass');
            }
        }
        if (this.hand === play.attacker && play.table.isEmpty()) {
            return this.setError('Attacker cannot pass without attack');
        }
        return true;
    }

    execute () {
        const {play} = this;
        play.addEvent('pass', [this.hand.pos]);
        if (this.hand === play.defender) {
            if (play.changedDefendingCards) {
                if (!play.options.stopAttackOnPickingUp) {
                    play.updateTurnedHands();
                }
            }
        }
        this.hand.turned = true;
        play.endTurn();
    }
}

/**
 * @copyright Copyright (c)2021 Maxim Khorin <maksimovichu@gmail.com>
 */

export class Durak extends LocalPlay {

    start () {
        super.start();
        this.deck = new Deck;
        //this.options.deck = 'test';
        //this.options.shuffle = false;
        this.deck.createCards(this.options.deck, this.game.decks);
        this.options.minRank = this.deck.minRank;
        this.options.maxRank = this.deck.maxRank;
        this.stock = new Stock;
        this.table = new Table;
        this.discard = new Discard;
        this.hands = this.room.players.map(this.createHand, this);
        this.botHands = this.hands.filter(hand => hand.isBot());
        this.round = 0;
        this.startRound();
    }

    createHand (player) {
        return new Hand(player);
    }

    startRound () {
        this.table.clear();
        this.discard.clear();
        this.hands.forEach(hand => hand.clear());
        this.stock.clear();
        this.stock.add(this.deck);
        if (this.options.shuffle) {
            this.stock.shuffle({
                maxOneColorSequence: this.options.maxOneColorSequenceFromStock
            });
        }
        this.setTrump();
        this.attacker = null;
        this.defender = null;
        this.finished = false;
        this.allCardsFaced = false;
        this.picked = false;
        this.emptyHands = [];
        this.events.clear();
        this.addEvent('round', {
            deck: this.deck.count(),
            options: this.options,
            players: this.hands.map(hand => hand.getData()),
            round: this.round,
            trump: this.trump?.serialize()
        });
        this.startTurn();
        this.update();
    }

    setTrump () {
        if (this.options.withoutTrump) {
            this.trump = null;
        } else {
            this.trump = this.stock.get(0);
            this.trump.faced = true;
        }
    }

    startTurn () {
        this.dealCards();
        if (this.getHandsWithCards().length < 2) {
            return this.endRound();
        }
        this.attacker = this.attacker
            ? this.getLeftSideHandWithCards(this.picked ? this.defender : this.attacker)
            : this.resolveRoundAttacker();
        this.defender = this.getLeftSideHandWithCards(this.attacker);
        this.picked = false;
        this.changedDefendingCards = false;
        this.updateTurnedHands();
        this.addEvent('turn', {
            attacker: this.attacker?.pos,
            defender: this.defender?.pos
        });
    }

    resolveRoundAttacker () {
        if (!this.roundLoser) {
            return (this.trump && this.getHandWithLowestTrump())
                || this.getHandWithLowestCard();
        }
        return this.options.attackLoser
            ? this.getRightSideHand(this.roundLoser)
            : this.getLeftSideHand(this.roundLoser);
    }

    getHandWithLowestTrump () {
        let lowestHand = null;
        let lowestRank = Number.MAX_SAFE_INTEGER;
        for (const hand of this.hands) {
            const card = hand.getLowestBySuit(this.trump.suit);
            if (card && card.rank < lowestRank) {
                lowestHand = hand;
                lowestRank = card.rank;
            }
        }
        return lowestHand;
    }

    getHandWithLowestCard () {
        let lowestHands = [];
        let lowestRank = Number.MAX_SAFE_INTEGER;
        for (const hand of this.hands) {
            const card = hand.getLowest();
            if (!card) {
            } else if (card.rank < lowestRank) {
                lowestHands = [hand];
                lowestRank = card.rank;
            } else if (card.rank === lowestRank) {
                lowestHands.push(hand);
            }
        }
        return ArrayHelper.random(lowestHands);
    }

    endRound () {
        const hands = this.getHandsWithCards();
        const empties = this.emptyHands.length;
        const loser = hands[0];
        const winner = loser || empties > 2 ? this.emptyHands[0] : null;
        const draw1 = loser ? null : this.emptyHands[empties - 1];
        const draw2 = loser ? null : this.emptyHands[empties - 2];
        winner?.addWin();
        loser?.addLosing();
        draw1?.addDraw();
        draw2?.addDraw();
        this.finished = true;
        this.roundLoser = loser;
        this.addEvent('end', {
            winner: winner?.pos,
            loser: loser?.pos,
            draw1: draw1?.pos,
            draw2: draw2?.pos,
            loserCards: loser?.serialize(),
        });
        this.hands.forEach(hand => hand.turned = false);
        this.botHands.forEach(this.setHandReady, this);
    }

    getHandsWithCards () {
        return this.hands.filter(hand => hand.count());
    }

    getLeftSideHandWithCards (current) {
        for (let i = 1; i < this.hands.length; ++i) {
            const hand = this.getHandByPos(current.pos + i);
            if (hand.count()) {
                return hand;
            }
        }
    }

    getActiveAttacker () {
        const hands = this.options.siege ? this.hands.length : 1;
        for (let i = 0; i < hands; ++i) {
            const hand = this.getHandByPos(this.attacker.pos + i);
            if (!hand.turned && hand !== this.defender && hand.count()) {
                return hand;
            }
        }
    }

    getLeftSideHand (hand) {
        return this.getHandByPos(hand.pos + 1);
    }

    getRightSideHand (hand) {
        return this.getHandByPos(hand.pos - 1);
    }

    getHandByPos (pos) {
        const index = (pos + this.hands.length) % this.hands.length;
        return this.hands[index];
    }

    dealCards () {
        const deals = [];
        const hands = this.sortHandsToDeal();
        for (const hand of hands) {
            const requires = this.countRequiredCards(hand);
            if (requires) {
                deals.push({cards: [], requires, hand});
            }
        }
        while (this.executeCardDeals(deals)) {}
        const result = [];
        for (const {cards, hand} of deals) {
            if (cards.length) {
                hand.add(cards);
                this.updateEmptyHands(hand);
                result.push([hand.pos, cards]);
            }
        }
        if (result.length) {
            this.updateFacedCards();
            this.addEvent('deal', result);
        }
    }

    executeCardDeals (deals) {
        let max = this.options.cardsDealtAtOnce;
        let dealt = false;
        for (const deal of deals) {
            const requires = deal.requires > max ? max : deal.requires;
            const cards = this.stock.getDealCards(requires);
            if (cards.length) {
                deal.requires -= cards.length;
                deal.cards.push(...cards);
                dealt = dealt || deal.requires;
            }
        }
        return dealt;
    }

    sortHandsToDeal () {
        const start = this.attacker ? this.attacker.pos : 0;
        const last = this.defender ? this.defender.pos : null;
        const hands = [];
        for (let i = 0; i < this.hands.length; ++i) {
            const pos = (start + i) % this.hands.length;
            if (pos !== last) {
                hands.push(this.hands[pos]);
            }
        }
        if (this.defender) {
            hands.push(this.defender);
        }
        return hands;
    }

    countRequiredCards (hand) {
        const value = this.options.defaultCardsInHand - hand.count();
        return value < 0 ? 0 : value;
    }

    countHandsWithCards () {
        return this.hands.length - this.emptyHands.length;
    }

    setHandReady (hand) {
        hand.turned = true;
        this.addEvent('ready', [hand.pos]);
    }

    isTrump (card) {
        return this.trump && card.suit === this.trump.suit;
    }

    canBeat (attacking, defending) {
        if (attacking.suit !== defending.suit) {
            return this.isTrump(defending);
        }
        if (attacking.rank < defending.rank) {
            return true;
        }
        return this.options.fallenAce
            && attacking.rank === this.deck.maxRank
            && defending.rank === this.deck.minRank
            && this.isTrump(attacking);
    }

    canDefend (attacking) {
        for (const defending of this.defender) {
            if (this.canBeat(attacking, defending)) {
                return true;
            }
        }
    }

    canDefendAll () {
        const attacks = this.table.getOpenAttacks();
        for (const attacking of attacks) {
            if (!this.canDefend(attacking)) {
                return false;
            }
        }
        return true;
    }

    isAttackLimit () {
        return this.table.countAttacks() === this.getMaxAttacks()
            || this.table.countOpenAttacks() === this.defender.count()
            || this.table.hasOnlyFullRanks();
    }

    getMaxAttacks () {
        return this.discard.count()
            ? this.options.maxAttacks
            : this.options.maxAttacksBeforeDiscard;
    }

    updateEmptyHands (hand) {
        const index = this.emptyHands.indexOf(hand);
        hand.isEmpty()
            ? index === -1 && this.emptyHands.push(hand)
            : index !== -1 && this.emptyHands.splice(index, 1);
    }

    updateFacedCards () {
        if (!this.allCardsFaced && this.stock.isEmpty()) {
            if (this.emptyHands.length + 2 === this.hands.length) {
                this.hands.forEach(card => card.faced = true);
                this.allCardsFaced = true;
            }
        }
    }

    updateTurnedHands () {
        const attacks = this.table.countAttacks();
        const openAttacks = this.table.countOpenAttacks();
        const fullAttack = openAttacks === this.defender.count()
            || attacks === this.getMaxAttacks()
            || this.table.hasOnlyFullRanks();
        for (const hand of this.hands) {
            hand.turned = hand.isEmpty()
                || (!this.options.siege && hand !== this.attacker && hand !== this.defender)
                || (hand === this.defender ? attacks && !openAttacks : fullAttack);
        }
    }

    endTurn () {
        if (this.isObviousRoundEnd()) {
            return this.endRound();
        }
        for (const hand of this.hands) {
            if (!hand.turned) {
                return false;
            }
        }
        if (this.table.countAttacks()) {
            this.table.hasOpenAttack()
                ? this.pickUpTable()
                : this.discardTable();
        }
        this.table.clear();
        this.startTurn();
        return true;
    }

    isObviousRoundEnd () {
        if (!this.stock.isEmpty()) {
            return false;
        }
        const hands = this.countHandsWithCards();
        if (hands > 1) {
            return false;
        }
        return hands === 0
            || this.defender.isEmpty()
            || this.defender.count() > this.table.countOpenAttacks()
            || !this.canDefendAll();
    }

    discardTable () {
        const cards = this.table.getCards();
        this.discard.add(cards);
        this.addEvent('discard');
    }

    pickUpTable () {
        this.picked = true;
        const cards = this.table.getCards();
        this.defender.add(cards);
        this.updateEmptyHands(this.defender);
        this.addEvent('pickUp', [this.defender.pos]);
    }

    updateBots () {
        if (this.isFinished()) {
            return;
        }
        if (!this.isAttackLimit()) {
            const attacker = this.getActiveAttacker();
            if (attacker) {
                return attacker?.isBot()
                    ? this.startBot(attacker)
                    : null;
            }
        }
        if (!this.defender.turned && this.defender.isBot()) {
            if (this.table.hasOpenAttack()) {
                this.startBot(this.defender);
            }
        }
    }

    startBot (hand) {
        const data = this.createSnapshot(hand);
        hand.player.createSolver(data);
    }

    createSnapshot (hand) {
        return {
            player: hand.pos,
            cards: hand.serialize(),
            attacker: this.attacker.pos,
            defender: this.defender.pos,
            hands: this.serializeHands(),
            table: this.table.serialize(),
            stock: this.stock.count(),
            trump: this.trump?.data,
            discard: this.discard.serialize(),
            options: {...this.options}
        };
    }

    serializeHands () {
        const result = [];
        for (const hand of this.hands) {
            const data = hand.serializeFacedCards();
            result.push(data);
        }
        return result;
    }
};
