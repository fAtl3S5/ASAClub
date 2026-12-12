import { useDrill } from '../games/useDrill';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type React from 'react';
import { RotateCcw, Shield, Swords } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import { DurakSession, cardId, cardLabel, rankLabel, sameCard, suitSymbol, type Card } from '../games/durak/engine';
import '../games/durak/durak.css';
import PvpScreen, { ModeSwitch, usePvpMode } from '../pvp/PvpScreen';
import DurakPvp, { type DurakPvpView } from '../pvp/DurakPvp';

export function CardFace({ card }: { card: Card }) {
  return <span className={`durak-face ${card.suit === 'hearts' || card.suit === 'diamonds' ? 'durak-red' : ''}`}>
    <b className="durak-corner">{rankLabel(card.rank)}</b><span className="durak-suit" aria-hidden="true">{suitSymbol[card.suit]}</span>
    <b className="durak-corner durak-corner-bottom" aria-hidden="true">{rankLabel(card.rank)}</b>
  </span>;
}

function DurakTraining({ modeSwitch }: { modeSwitch: ReactNode }) {
  const [session, setSession] = useState(() => new DurakSession());
  const [revision, setRevision] = useState(0);
  const [targetId, setTargetId] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const view = useMemo(() => session.view(), [session, revision]);
  const uncovered = view.pairs.filter(pair => !pair[1]).map(pair => pair[0]);
  const target = uncovered.find(card => cardId(card) === targetId) ?? uncovered[0];
  const isDefender = view.attacker === 1;
  const pass = view.moves.find(move => move.kind === 'pass');
  const humanTurn = view.actor === 0 && !view.result;
  const cardMove = (card: Card) => view.moves.find(move => move.kind !== 'pass' && sameCard(move.card, card)
    && (move.kind !== 'defend' || (target && sameCard(move.target, target))));

  useEffect(() => {
    if (view.actor !== 1 || view.result) return;
    const timer = window.setTimeout(() => {
      const move = session.chooseMove(1);
      if (move && session.play(1, move)) setRevision(value => value + 1);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [session, revision, view.actor, view.result]);

  const resultText = view.result === 'win' ? 'Вы победили!' : view.result === 'loss' ? 'Победил компьютер' : 'Ничья';
  const canCover = view.moves.some(move => move.kind === 'defend' && target && sameCard(move.target, target));
  const status = view.result ? resultText : !humanTurn ? 'Компьютер делает ход...'
    : isDefender ? canCover ? `Покройте ${cardLabel(target)} или возьмите карты` : 'Эту карту нечем покрыть. Возьмите карты или выберите другую атаку.'
      : view.pairs.length ? uncovered.length ? 'Подкиньте карту или передайте ход' : 'Подкиньте карту или отправьте стол в отбой'
        : 'Ваш ход. Выберите карту для атаки';

  function newGame() {
    setSession(new DurakSession()); setRevision(0); setTargetId(''); setResetOpen(false);
  }

  const tone = view.result === 'win' ? 'win' : view.result === 'loss' ? 'loss' : view.result ? 'draw' : undefined;
  useDrill('durak', !!tone);
  return <div className="durak-page asa-hut hut-game hg-durak">
    <HutGameHead kicker="Подкидной · 36 карт" title="Дурак">
      <button className="hg-icon sport-icon-button" title="Новая партия" aria-label="Новая партия" onClick={() => view.result ? newGame() : setResetOpen(!resetOpen)}><RotateCcw size={19} /></button>
    </HutGameHead>
    {modeSwitch}
    {resetOpen && <div className="durak-reset hg-confirm" role="group" aria-label="Начать заново">
      <span>Начать новую партию?</span><button className="ah-btn gold" onClick={newGame}>Начать</button><button className="ah-btn line" onClick={() => setResetOpen(false)}>Продолжить текущую</button>
    </div>}
    <div className="durak-content">
      <div className="durak-stats hg-score">
        <span className="hg-side" data-side="home" data-active={humanTurn}>
          <span className="hg-side-copy"><span className="hg-side-name">Вы</span><span className="hg-side-sub">{view.result ? 'финал' : isDefender ? 'защита' : 'атака'}</span></span>
          <b className="hg-side-val">{view.hand.length}</b>
        </span>
        <span className="durak-trump hg-mid"><small>козырь</small><span aria-label={`Козырь: ${cardLabel(view.trump)}`}><CardFace card={view.trump} /></span></span>
        <span className="hg-side" data-side="away" data-active={view.actor === 1 && !view.result}>
          <span className="hg-side-copy"><span className="hg-side-name">Компьютер</span><span className="hg-side-sub">{view.result ? 'финал' : isDefender ? 'атака' : 'защита'}</span></span>
          <b className="hg-side-val">{view.botCount}</b>
        </span>
      </div>
      <div className="durak-deckline">
        <span className="durak-pile"><i className="durak-pile-art" aria-hidden="true" />Колода <b>{view.stock}</b></span>
        <section className="durak-opponent" aria-label={`У компьютера ${view.botCount} карт`}>
          <div className="durak-card-backs" aria-hidden="true">{Array.from({ length: Math.min(8, view.botCount) }, (_, i) => <span key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
        </section>
        <span className="durak-pile">Отбой <b>{view.discard}</b></span>
      </div>
      <div className={`durak-status hg-status ${view.result ? 'durak-result' : ''}`} data-tone={tone === 'draw' ? undefined : tone} role="status" aria-live="polite">
        {view.result ? <Shield size={20} /> : isDefender ? <Shield size={20} /> : <Swords size={20} />}
        <span>{status}</span>
      </div>
      {tone && <HutResult tone={tone} title={tone === 'win' ? 'Победа' : tone === 'loss' ? 'Вы — дурак' : 'Ничья'}
        detail={tone === 'win' ? 'Вы первым избавились от карт.' : tone === 'loss' ? `На руках осталось карт: ${view.hand.length}.` : 'Оба остались без карт в последнем бою.'}>
        <button className={`durak-primary ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} onClick={newGame}><RotateCcw size={18} />Ещё партия</button>
      </HutResult>}
      <section className="durak-table" aria-label="Карты на столе">
        {view.pairs.length === 0 ? <p className="durak-empty">Стол свободен</p> : view.pairs.map(([attack, defense], index) =>
          <div className="durak-pair" key={cardId(attack)}>
            <small>Атака {index + 1}</small>
            <div className="durak-pair-cards">
              <button className="durak-card" aria-label={`Атака: ${cardLabel(attack)}${defense ? ', покрыта' : ''}`}
                disabled={!humanTurn || !isDefender || !!defense} aria-pressed={!defense && !!target && sameCard(attack, target)}
                onClick={() => setTargetId(cardId(attack))}><CardFace card={attack} /></button>
              {defense ? <span className="durak-card durak-covered" aria-label={`Защита: ${cardLabel(defense)}`}><CardFace card={defense} /></span>
                : <span className="durak-card-slot" aria-label="Не покрыта"><Shield size={19} aria-hidden="true" /></span>}
            </div>
          </div>)}
      </section>
      <div className="durak-actions">
        <span>{view.lastEvent}</span>
        {!view.result && <button className={`durak-primary ah-btn ${isDefender ? 'line' : 'primary'}`} disabled={!pass} onClick={() => {
            if (pass && session.play(0, pass)) setRevision(value => value + 1);
          }}>{isDefender ? 'Взять карты' : uncovered.length ? 'Передать ход' : 'Бито'}</button>}
      </div>
      <section className="durak-hand-section" aria-label="Ваши карты">
        <div className="durak-hand-heading"><h2>Ваша рука</h2><span className="ah-num">{view.hand.length} карт</span></div>
        <div className="durak-hand">{view.hand.map(card => {
          const move = cardMove(card);
          return <button key={cardId(card)} className={`durak-card ${move ? 'durak-legal' : ''}`}
            disabled={!move} title={move ? isDefender ? `Покрыть: ${cardLabel(target)}` : 'Атаковать' : 'Сейчас нельзя сыграть'}
            aria-label={`${cardLabel(card)}${move ? ', доступный ход' : ', сейчас нельзя сыграть'}`}
            onClick={() => { if (move && session.play(0, move)) setRevision(value => value + 1); }}><CardFace card={card} /></button>;
        })}</div>
      </section>
      <p className="game-training-note hg-note">Тренировка · без XP и монет</p>
      <details className="durak-help hg-rules"><summary>Правила и подсказки</summary>
        <p>Подкидной дурак на двоих, без переводов. Раздаётся по 6 карт. Первым ходит обладатель младшего козыря; если козырей на руках нет, обладатель младшей карты.</p>
        <p>Для атаки нажмите карту в руке. Подкидывать можно только достоинства карт, уже лежащих на столе, не больше 6 атак и не больше, чем карт у защитника. «Передать ход» завершает текущую серию атак.</p>
        <p>При защите выберите непокрытую карту на столе, затем доступную карту в руке. Бьёт старшая карта той же масти или козырь. Козырь бьётся только старшим козырем. Доступные карты выделены голубой рамкой.</p>
        <p>Не хотите или не можете отбиться? Нажмите «Взять карты». После новых карт защиты атакующий может ещё подкинуть. Когда все карты покрыты, атакующий выбирает «Бито» или продолжает подкидывать.</p>
        <p>После боя добор до 6: сначала атакующий, затем защитник. Открытый козырь забирается последним. Отбившийся ходит следующим; взявший пропускает атаку. Когда колода пуста, первым избавившийся от карт выигрывает. Оба остались без карт в последнем бою? Ничья.</p>
        <p>Тренировочная партия не даёт XP или монет. При уходе со страницы партия сбрасывается.</p>
        <p><a href="/licenses/durak-seabattle-NOTICES.txt" target="_blank" rel="noreferrer">Авторы и лицензии</a> · <a href="/licenses/durak-APACHE-2.0.txt" target="_blank" rel="noreferrer">Apache 2.0</a></p>
      </details>
    </div>
  </div>;
}

/** «Против ИИ» — the local training above; «С атлетом» — lobby and server-judged games without rewards. */
export default function DurakPage() {
  const { pvp } = usePvpMode();
  if (pvp) return <PvpScreen<DurakPvpView> game="durak" className="hg-durak" kicker="Подкидной · с атлетом">{props => <DurakPvp {...props} />}</PvpScreen>;
  return <DurakTraining modeSwitch={<ModeSwitch pvp={false} />} />;
}
