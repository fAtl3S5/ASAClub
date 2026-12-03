import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bot, Flag, Users } from 'lucide-react';
import HutGameHead from '../components/HutGameHead';
import PvpLobby from './PvpLobby';
import { clock, GAME_TITLES, opponentName, type PvpGameKind, type PvpState } from './api';
import { useCountdown, usePvpGame } from './usePvpGame';
import './pvp.css';

/** `?mode=pvp` shows the athlete lobby, `?match=ID` one game; no params = the training against AI. */
export function usePvpMode(): { pvp: boolean; match: number | null } {
  const [params] = useSearchParams();
  const raw = Number(params.get('match'));
  const match = Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  return { pvp: params.get('mode') === 'pvp' || match !== null, match };
}

/** «Против ИИ / С атлетом» — the same two tabs on every game. */
export function ModeSwitch({ pvp }: { pvp: boolean }) {
  const [, setParams] = useSearchParams();
  return <div className="ah-seg pvp-mode" role="group" aria-label="Режим игры">
    <button type="button" aria-pressed={!pvp} onClick={() => setParams({}, { replace: true })}><Bot size={16} aria-hidden="true" />Против ИИ</button>
    <button type="button" aria-pressed={pvp} onClick={() => setParams({ mode: 'pvp' }, { replace: true })}><Users size={16} aria-hidden="true" />С атлетом</button>
  </div>;
}

const REASONS: Record<string, string> = {
  rules: '', resign: 'Соперник сдался.', timeout: 'Время на ход истекло.', disconnect: 'Соперник не вернулся в игру.',
  abandoned: 'Партия брошена обоими игроками.', draw: '',
};

export function resultDetail(state: PvpState): string {
  if (state.result === 'resign') return state.outcome === 'loss' ? 'Вы сдались.' : 'Соперник сдался.';
  if (state.result === 'timeout') return state.outcome === 'loss' ? 'Ваше время на ход истекло.' : 'У соперника истекло время на ход.';
  if (state.result === 'disconnect') return state.outcome === 'loss' ? 'Вы не вернулись в игру вовремя.' : 'Соперник не вернулся в игру.';
  return REASONS[state.result ?? ''] ?? '';
}

/** Who plays whom, whose move it is, the move timer and the resign button. */
export function PvpBar({ state, receivedAt, mySub, theirSub, onResign, busy }: {
  state: PvpState; receivedAt: number; mySub?: string; theirSub?: string; onResign?: () => void; busy?: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const seconds = useCountdown(state.status === 'active' ? state.deadline : null, state.server_now, receivedAt);
  const active = state.status === 'active';
  const turn = !active ? '' : state.my_turn && state.opponent_turn ? 'Ходят оба' : state.my_turn ? 'Ваш ход' : state.opponent_turn ? 'Ход соперника' : '';
  return <>
    <div className="hg-score pvp-score" aria-label={`Вы против ${opponentName(state)}`}>
      <div className="hg-side" data-side="home" data-active={active && state.my_turn}>
        <span className="hg-side-copy"><span className="hg-side-name">Вы</span><span className="hg-side-sub">{mySub}</span></span>
      </div>
      <div className="hg-mid pvp-clock" aria-live="polite">
        <small>{turn || 'партия'}</small>
        <b className="ah-num" data-low={seconds !== null && seconds <= 30}>{seconds === null ? 'VS' : clock(seconds)}</b>
      </div>
      <div className="hg-side" data-side="away" data-active={active && state.opponent_turn}>
        <span className="hg-side-copy"><span className="hg-side-name">{opponentName(state)}</span><span className="hg-side-sub">{theirSub}</span></span>
      </div>
    </div>
    {active && onResign && <div className="pvp-resign">
      {!confirm ? <button className="ah-btn line" disabled={busy} onClick={() => setConfirm(true)}><Flag size={16} />Сдаться</button>
        : <div className="hg-confirm" role="group" aria-label="Сдаться?"><span>Сдаться? Победа уйдёт сопернику.</span>
          <button className="ah-btn gold" disabled={busy} onClick={() => { setConfirm(false); onResign(); }}>Сдаться</button>
          <button className="ah-btn line" onClick={() => setConfirm(false)}>Играть дальше</button></div>}
    </div>}
  </>;
}

export type PvpGameProps<V> = ReturnType<typeof usePvpGame<V>> & { state: PvpState<V> };

/** The athlete-mode page body: header with the mode switch, then the lobby or one match. */
export default function PvpScreen<V>({ game, kicker, className = '', children }: {
  game: PvpGameKind; kicker?: string; className?: string; children: (props: PvpGameProps<V>) => ReactNode;
}) {
  const { match } = usePvpMode();
  const [, setParams] = useSearchParams();
  return <section className={`asa-hut hut-game pvp-page pvp-${game} ${className}`}>
    <HutGameHead kicker={kicker ?? 'С атлетом · без наград'} title={GAME_TITLES[game]} />
    <ModeSwitch pvp />
    {match === null ? <PvpLobby game={game} onOpen={id => setParams({ match: String(id) })} />
      : <PvpMatch key={match} game={game} id={match} render={children} onBack={() => setParams({ mode: 'pvp' })} />}
  </section>;
}

function PvpMatch<V>({ game, id, render, onBack }: {
  game: PvpGameKind; id: number; render: (props: PvpGameProps<V>) => ReactNode; onBack: () => void;
}) {
  const props = usePvpGame<V>(game, id);
  const { state, error } = props;
  return <div className="pvp-match-page">
    <button className="pvp-back" onClick={onBack}>‹ К вызовам</button>
    {!state && !error && <p className="ah-note" role="status">Загружаем партию…</p>}
    {!state && error && <p className="ah-error" role="alert">{error}</p>}
    {state && state.status === 'pending' && <div className="ah-tile pvp-waiting">
      <b>Ждём ответа соперника</b><span>{state.is_open ? 'Открытый вызов увидят все атлеты.' : `Вызов отправлен: ${opponentName(state)}.`}</span></div>}
    {state && ['declined', 'cancelled', 'expired'].includes(state.status) && <div className="ah-tile pvp-waiting">
      <b>{state.status === 'declined' ? 'Вызов отклонён' : state.status === 'expired' ? 'Вызов истёк' : 'Вызов отменён'}</b>
      <button className="ah-btn primary" onClick={onBack}>К вызовам</button></div>}
    {state && (state.status === 'active' || state.status === 'finished') && state.view !== null && <>
      {error && <p className="ah-error" role="alert">{error}</p>}
      {render({ ...props, state })}
    </>}
  </div>;
}
