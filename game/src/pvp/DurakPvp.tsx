import { useState } from 'react';
import type React from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, Shield, Swords } from 'lucide-react';
import { HutResult } from '../components/HutGameHead';
import { CardFace } from '../pages/Durak';
import { cardId, cardLabel, sameCard, type Card, type Move } from '../games/durak/engine';
import { PvpBar, resultDetail, type PvpGameProps } from './PvpScreen';
import '../games/durak/durak.css';

/** Server view of a durak game from one seat: 0 = me, 1 = the opponent. */
export interface DurakPvpView {
  hand: Card[]; opponentCount: number; stock: number; discard: number; trump: Card;
  pairs: [Card, Card?][]; actor: 0 | 1 | null; attacker: 0 | 1; result: 'win' | 'loss' | 'draw' | null;
  moves: Move[]; event: string; opponentCards: Card[] | null;
}

const EVENTS: Record<string, string> = {
  pickUp: 'Карты со стола взяты в руку.', discard: 'Карты отправлены в отбой.', attack: 'На столе новая атака.',
  defend: 'Карта покрыта.', take: 'Защитник берёт — можно подкинуть ещё.', pass: 'Атака передана защите.',
};

/** «Подкидной» against another athlete: same table as the training, every action validated by the server. */
export default function DurakPvp({ state, act, resign, busy, receivedAt }: PvpGameProps<DurakPvpView>) {
  const view = state.view!;
  const [targetId, setTargetId] = useState('');
  const uncovered = view.pairs.filter(pair => !pair[1]).map(pair => pair[0]);
  const target = uncovered.find(card => cardId(card) === targetId) ?? uncovered[0];
  const isDefender = view.attacker === 1;
  const myTurn = state.status === 'active' && view.actor === 0 && !busy;
  const pass = myTurn ? view.moves.find(move => move.kind === 'pass') : undefined;
  const cardMove = (card: Card) => !myTurn ? undefined : view.moves.find(move => move.kind !== 'pass' && sameCard(move.card, card)
    && (move.kind !== 'defend' || (target && sameCard(move.target, target))));
  const canCover = view.moves.some(move => move.kind === 'defend' && target && sameCard(move.target, target));
  const tone = state.outcome ?? undefined;
  const status = state.status === 'finished' ? (tone === 'win' ? 'Вы победили!' : tone === 'loss' ? 'Вы — дурак' : 'Ничья')
    : busy ? 'Отправляем ход…' : view.actor !== 0 ? (isDefender ? 'Соперник атакует…' : 'Соперник отбивается…')
      : isDefender ? canCover ? `Покройте ${cardLabel(target)} или возьмите карты` : 'Эту карту нечем покрыть. Возьмите карты или выберите другую атаку.'
        : view.pairs.length ? uncovered.length ? 'Подкиньте карту или передайте ход' : 'Подкиньте карту или отправьте стол в отбой'
          : 'Ваш ход. Выберите карту для атаки';
  const backs = view.opponentCards ?? [];

  return <div className="durak-content pvp-durak-body">
    <PvpBar state={state} receivedAt={receivedAt} busy={busy} onResign={() => void resign()}
      mySub={`${state.status === 'finished' ? 'финал' : isDefender ? 'защита' : 'атака'} · ${view.hand.length} карт`}
      theirSub={`${state.status === 'finished' ? 'финал' : isDefender ? 'атака' : 'защита'} · ${view.opponentCount} карт`} />
    <div className="durak-deckline">
      <span className="durak-pile">Колода <b>{view.stock}</b></span>
      <section className="durak-opponent" aria-label={`У соперника ${view.opponentCount} карт`}>
        {backs.length ? <div className="pvp-durak-reveal">{backs.map(card => <span className="durak-card" key={cardId(card)}><CardFace card={card} /></span>)}</div>
          : <div className="durak-card-backs" aria-hidden="true">{Array.from({ length: Math.min(8, view.opponentCount) }, (_, i) =>
            <span key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>}
      </section>
      <span className="durak-pile pvp-durak-trump" aria-label={`Козырь: ${cardLabel(view.trump)}`}>Козырь <CardFace card={view.trump} /></span>
    </div>
    <div className="durak-status hg-status" data-tone={tone === 'draw' ? undefined : tone} role="status" aria-live="polite">
      {isDefender ? <Shield size={20} /> : <Swords size={20} />}<span>{status}</span>
    </div>
    {tone && <HutResult tone={tone} title={tone === 'win' ? 'Победа' : tone === 'loss' ? 'Вы — дурак' : 'Ничья'}
      detail={resultDetail(state) || (tone === 'win' ? 'Вы первым избавились от карт.' : tone === 'loss' ? `На руках осталось карт: ${view.hand.length}.` : 'Оба остались без карт в последнем бою.')}>
      <Link className={`durak-primary ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} to={{ search: '?mode=pvp' }}><RotateCcw size={18} />Новый вызов</Link>
    </HutResult>}
    <section className="durak-table" aria-label="Карты на столе">
      {view.pairs.length === 0 ? <p className="durak-empty">Стол свободен · отбой {view.discard}</p> : view.pairs.map(([attack, defense], index) =>
        <div className="durak-pair" key={cardId(attack)}>
          <small>Атака {index + 1}</small>
          <div className="durak-pair-cards">
            <button className="durak-card" aria-label={`Атака: ${cardLabel(attack)}${defense ? ', покрыта' : ''}`}
              disabled={!myTurn || !isDefender || !!defense} aria-pressed={!defense && !!target && sameCard(attack, target)}
              onClick={() => setTargetId(cardId(attack))}><CardFace card={attack} /></button>
            {defense ? <span className="durak-card durak-covered" aria-label={`Защита: ${cardLabel(defense)}`}><CardFace card={defense} /></span>
              : <span className="durak-card-slot" aria-label="Не покрыта"><Shield size={19} aria-hidden="true" /></span>}
          </div>
        </div>)}
    </section>
    <div className="durak-actions">
      <span>{EVENTS[view.event] ?? ''}</span>
      {state.status === 'active' && <button className={`durak-primary ah-btn ${isDefender ? 'line' : 'primary'}`} disabled={!pass}
        onClick={() => { if (pass) void act(pass); }}>{isDefender ? 'Взять карты' : uncovered.length ? 'Передать ход' : 'Бито'}</button>}
    </div>
    <section className="durak-hand-section" aria-label="Ваши карты">
      <div className="durak-hand-heading"><h2>Ваша рука</h2><span className="ah-num">{view.hand.length} карт</span></div>
      <div className="durak-hand">{view.hand.map(card => {
        const move = cardMove(card);
        return <button key={cardId(card)} className={`durak-card ${move ? 'durak-legal' : ''}`} disabled={!move}
          aria-label={`${cardLabel(card)}${move ? ', доступный ход' : ', сейчас нельзя сыграть'}`}
          onClick={() => { if (move) void act(move); }}><CardFace card={card} /></button>;
      })}</div>
    </section>
    <p className="game-training-note hg-note">Партия с атлетом · без ставок, XP и монет</p>
  </div>;
}
