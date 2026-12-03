import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { api, ChessDrawClaim, ChessState } from '../api/client';
import ChessBoard from '../components/ChessBoard';
import HutGameHead, { HutResult } from '../components/HutGameHead';

type Color = 'w' | 'b';
type Action = 'move' | 'claim' | 'offer' | 'accept' | 'decline' | 'resign';
type IntendedMove = { id: number; ply: number; uci: string };

const claimNames: Record<ChessDrawClaim, string> = {
  threefold: 'троекратное повторение', fifty_moves: 'правило 50 ходов',
};
const claimLabel = (claims: ChessDrawClaim[]) => claims.map(claim => claimNames[claim]).join(', ');
const statusOrder = (status: string) => status === 'pending' ? 0 : status === 'active' ? 1 : 2;

function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function ChessGame() {
  const navigate = useNavigate();
  const { id } = useParams();
  const matchId = Number(id);
  const matchIdRef = useRef(matchId);
  matchIdRef.current = matchId;
  const [match, setMatch] = useState<ChessState | null>(null);
  const matchRef = useRef<ChessState | null>(null);
  const [err, setErr] = useState('');
  const [syncError, setSyncError] = useState('');
  const [needsSync, setNeedsSync] = useState(false);
  const needsSyncRef = useRef(false);
  const [intended, setIntended] = useState<IntendedMove | null>(null);
  const [, setTick] = useState(0);
  const syncRef = useRef<{ at: number; w: number; b: number }>({ at: Date.now(), w: 0, b: 0 });
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const alive = useRef(false);
  const revision = useRef(0);
  const refreshRef = useRef<(rejoin?: boolean) => Promise<void>>(async () => {});
  const rejoinPending = useRef(false);

  function apply(m: ChessState, token: number) {
    if (!alive.current || token !== revision.current || m.id !== matchIdRef.current) return false;
    const previous = matchRef.current;
    if (previous && (m.ply < previous.ply || statusOrder(m.status) < statusOrder(previous.status))) return false;
    matchRef.current = m;
    setMatch(m);
    setIntended(value => value && value.id === m.id && value.ply === m.ply
      && m.status === 'active' && m.is_my_turn && m.draw_claims?.moves[value.uci]?.length ? value : null);
    syncRef.current = { at: Date.now(), w: m.white_ms, b: m.black_ms };
    return true;
  }

  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    let reading: number | null = null;
    ++revision.current;
    matchRef.current = null;
    setMatch(null); setErr(''); setSyncError(''); setIntended(null);
    busyRef.current = false; setBusy(false);
    needsSyncRef.current = true; setNeedsSync(true); rejoinPending.current = false;

    async function refresh(rejoin = false) {
      if (cancelled || matchIdRef.current !== matchId || !Number.isSafeInteger(matchId) || matchId <= 0) return;
      if (rejoin) {
        needsSyncRef.current = true; setNeedsSync(true);
        if (busyRef.current) { rejoinPending.current = true; return; }
        ++revision.current;
      }
      if (busyRef.current || reading === revision.current) return;
      const token = revision.current;
      reading = token;
      try {
        const m = await api.chessMatch(matchId);
        if (!cancelled && apply(m, token)) {
          needsSyncRef.current = false; setNeedsSync(false); setSyncError('');
        }
      } catch (e: any) {
        if (!cancelled && token === revision.current) {
          needsSyncRef.current = true; setNeedsSync(true); setSyncError(e.message);
        }
      } finally { if (reading === token) reading = null; }
    }
    refreshRef.current = refresh;
    if (Number.isSafeInteger(matchId) && matchId > 0) void refresh();
    else setSyncError('Партия не найдена');
    const iv = setInterval(() => {
      if (!matchRef.current || statusOrder(matchRef.current.status) < 2) void refresh();
    }, 1500);
    const rejoin = () => { if (document.visibilityState !== 'hidden') void refresh(true); };
    const offline = () => {
      // Invalidate reads made before disconnect, but never detach a pending write.
      if (!busyRef.current) ++revision.current;
      else rejoinPending.current = true;
      needsSyncRef.current = true; setNeedsSync(true); setSyncError('Связь потеряна');
    };
    window.addEventListener('online', rejoin);
    window.addEventListener('focus', rejoin);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', rejoin);
    return () => {
      cancelled = true; alive.current = false; ++revision.current; clearInterval(iv);
      window.removeEventListener('online', rejoin);
      window.removeEventListener('focus', rejoin);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', rejoin);
    };
  }, [matchId]);

  // Тик часов
  useEffect(() => {
    if (!match?.has_clock || match.status !== 'active') return;
    const iv = setInterval(() => setTick(t => t + 1), 300);
    return () => clearInterval(iv);
  }, [match?.has_clock, match?.status]);

  if ((err || syncError) && !match) return <div className="asa-hut hut-game hg-chess">
    <HutGameHead kicker="Шахматы · партия с атлетом" title="Партия" back="/chess" backLabel="К шахматам" />
    <div role="alert" className="chess-error"><p className="ah-error">{err || syncError}</p><button className="ah-btn line" onClick={() => {
      setErr(''); void refreshRef.current(true);
    }}>Повторить</button></div></div>;
  if (!match || match.id !== matchId) return <div className="loading"><div className="spinner" /><span>Загрузка партии…</span></div>;

  const myColor = (match.my_color || 'w') as Color;
  const myId = match.i_am_challenger ? match.challenger_id : match.opponent_id;
  const lastUci = match.moves.length ? match.moves[match.moves.length - 1] : null;
  const lastMove = lastUci ? { from: lastUci.slice(0, 2), to: lastUci.slice(2, 4) } : null;
  const canAct = match.status === 'active' && !busy && !needsSync;
  const canMove = match.is_my_turn && canAct && !intended;
  const currentClaims = match.status === 'active' && match.is_my_turn ? match.draw_claims?.current ?? [] : [];

  // Живые часы
  let wMs = syncRef.current.w, bMs = syncRef.current.b;
  if (match.has_clock && match.status === 'active') {
    const dt = Date.now() - syncRef.current.at;
    if (match.turn === 'w') wMs = Math.max(0, wMs - dt); else bMs = Math.max(0, bMs - dt);
  }

  function selectMove(uci: string) {
    const latest = matchRef.current;
    if (!canMove || busyRef.current || needsSyncRef.current || latest?.id !== matchIdRef.current || latest.ply !== match?.ply) return;
    if (latest.draw_claims?.moves[uci]?.length) setIntended({ id: latest.id, ply: latest.ply, uci });
    else void act('move', uci, latest.ply);
  }

  async function act(action: Action, uci?: string, expectedPly?: number) {
    const latest = matchRef.current;
    if (!alive.current || busyRef.current || needsSyncRef.current || !latest || latest.id !== matchIdRef.current
      || latest.id !== match?.id || latest.status !== 'active') return;
    if ((action === 'move' || action === 'claim') && (!latest.is_my_turn || (expectedPly !== undefined && latest.ply !== expectedPly))) return;
    if (action === 'claim' && !(uci ? latest.draw_claims?.moves[uci]?.length : latest.draw_claims?.current.length)) return;
    busyRef.current = true; setBusy(true); const token = ++revision.current; setErr('');
    const isCurrent = () => alive.current && token === revision.current && latest.id === matchIdRef.current;
    try {
      const r = await (action === 'move' ? api.chessMove(latest.id, uci!, latest.ply)
        : action === 'claim' ? api.chessDrawClaim(latest.id, latest.ply, uci)
        : action === 'offer' ? api.chessDrawOffer(latest.id)
        : action === 'accept' ? api.chessDrawAccept(latest.id)
        : action === 'decline' ? api.chessDrawDecline(latest.id) : api.chessResign(latest.id));
      if (!isCurrent()) return;
      if ('id' in r) apply(r, token);
      else apply(await api.chessMatch(latest.id), token);
      if (isCurrent()) setIntended(null);
    } catch (e: any) {
      if (!isCurrent()) return;
      setErr(e.message);
      // A lost response may still have committed. Refresh, never replay the write.
      try {
        const m = await api.chessMatch(latest.id);
        if (apply(m, token)) { needsSyncRef.current = false; setNeedsSync(false); setSyncError(''); }
      } catch (refreshError: any) {
        if (isCurrent()) { needsSyncRef.current = true; setNeedsSync(true); setSyncError(refreshError.message); }
      }
    } finally {
      if (isCurrent()) {
        busyRef.current = false; setBusy(false);
        if (rejoinPending.current) { rejoinPending.current = false; void refreshRef.current(true); }
      }
    }
  }

  const topName = myColor === 'w' ? match.black_name : match.white_name;
  const botName = myColor === 'w' ? match.white_name : match.black_name;
  const topMs = myColor === 'w' ? bMs : wMs;
  const botMs = myColor === 'w' ? wMs : bMs;
  const topTurn = match.turn !== myColor;

  const active = match.status === 'active';
  const finished = match.status === 'finished';
  const terminal = statusOrder(match.status) === 2;
  let resultText = '';
  let tone: 'win' | 'loss' | 'draw' = 'draw';
  let resultDetail = '';
  if (finished) {
    if (!match.winner_id) resultText = 'Ничья';
    else if (match.winner_id === myId) { resultText = 'Победа'; tone = 'win'; }
    else { resultText = 'Поражение'; tone = 'loss'; }
    const rmap: Record<string, string> = { checkmate: 'мат', resign: 'сдача', timeout: 'по времени', stalemate: 'пат' };
    if (match.result && rmap[match.result]) resultDetail = rmap[match.result][0].toUpperCase() + rmap[match.result].slice(1);
    if (match.stake_coins > 0) resultDetail += `${resultDetail ? ' · ' : ''}банк ${match.stake_coins * 2} ₳`;
  } else if (terminal) {
    resultText = match.status === 'cancelled' ? 'Партия отменена' : match.status === 'declined' ? 'Вызов отклонён' : 'Партия недоступна';
  }

  const ClockRow = ({ name, ms, active, color }: { name: string; ms: number; active: boolean; color: Color }) => (
    <div className="chess-player" data-active={active}>
      <span className="chess-player-mark" data-color={color} aria-hidden="true" />
      <span className="chess-player-name">{name}</span>
      {match.has_clock && (
        <span className="chess-player-clock" data-low={active && ms < 30000}>{fmt(ms)}</span>
      )}
    </div>
  );

  return (
    <div className="asa-hut hut-game hg-chess">
      <HutGameHead kicker="Шахматы · партия с атлетом" title="Партия" back="/chess" backLabel="К шахматам">
        {!terminal && match.stake_coins > 0 && <span className="hg-bank game-bank">Банк {match.stake_coins * 2} ₳</span>}
      </HutGameHead>

      {(err || syncError) && <div className="chess-error" role="alert">
        <p className="ah-error">{err || syncError}</p>
        <button className="hg-icon" disabled={busy} aria-label="Обновить партию" title="Обновить партию"
          onClick={() => { setErr(''); void refreshRef.current(true); }}><RefreshCw size={16} /></button>
      </div>}

      <ClockRow name={topName} ms={topMs} active={topTurn && active} color={myColor === 'w' ? 'b' : 'w'} />
      {(active || finished || match.status === 'pending') && <ChessBoard key={match.id} fen={match.fen} orientation={myColor} canMove={canMove} myColor={myColor}
        lastMove={lastMove} onMove={selectMove}
        statusLabel={finished ? 'Партия завершена' : match.status === 'pending' ? 'Ожидаем принятия вызова' : undefined} />}
      <ClockRow name={`${botName} (ты)`} ms={botMs} active={!topTurn && active} color={myColor} />

      {active && (
        <p className="chess-turn">
          {busy ? 'Ждём подтверждения…'
            : needsSync ? 'Восстанавливаем связь…' : match.is_my_turn ? 'Твой ход' : 'Ход соперника…'}
        </p>
      )}

      {/* Предложение ничьей от соперника */}
      {match.status === 'active' && match.draw_offer_by && match.draw_offer_by !== myId && (
        <div className="ah-tile lit chess-offer">
          <p>Соперник предлагает ничью</p>
          <div className="chess-row">
            <button className="ah-btn primary" disabled={!canAct || !!intended} onClick={() => void act('accept')}>Принять</button>
            <button className="ah-btn line" disabled={!canAct || !!intended} onClick={() => void act('decline')}>Отклонить</button>
          </div>
        </div>
      )}

      {intended && (
        <div role="group" aria-label="Ничья выбранным ходом" className="chess-claim">
          <p>Ничья: {claimLabel(match.draw_claims.moves[intended.uci])} · {intended.uci}</p>
          <div className="chess-row">
            <button className="ah-btn primary" disabled={!canAct} onClick={() => void act('claim', intended.uci, intended.ply)}>Заявить ничью</button>
            <button className="ah-btn line" disabled={!canAct} onClick={() => void act('move', intended.uci, intended.ply)}>Сделать ход</button>
            <button className="ah-btn" disabled={busy} onClick={() => setIntended(null)}>Отмена</button>
          </div>
        </div>
      )}
      {!intended && currentClaims.length > 0 && (
        <div className="chess-claim">
          <p>{claimLabel(currentClaims)}</p>
          <button className="ah-btn primary wide" disabled={!canAct}
            onClick={() => void act('claim', undefined, match.ply)}>Заявить ничью</button>
        </div>
      )}

      {terminal ? (
        finished ? <HutResult tone={tone} title={resultText} detail={resultDetail || undefined}>
          <button className={`ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} onClick={() => navigate('/chess')}>К списку партий</button>
        </HutResult> : <HutResult tone="loss" kicker="Шахматы" title={resultText}>
          <button className="ah-btn primary" onClick={() => navigate('/chess')}>К списку партий</button>
        </HutResult>
      ) : active ? (
        <div className="chess-row" style={{ marginTop: 8 }}>
          <button className="ah-btn line" disabled={!canAct || !!intended || (!!match.draw_offer_by && match.draw_offer_by === myId)}
            onClick={() => void act('offer')}>
            {match.draw_offer_by === myId ? 'Ничья предложена' : 'Предложить ничью'}
          </button>
          <button className="ah-btn danger" disabled={!canAct || !!intended}
            onClick={() => { if (window.confirm('Сдаться? Засчитается поражение.')) void act('resign'); }}>
            Сдаться
          </button>
        </div>
      ) : null}
    </div>
  );
}
