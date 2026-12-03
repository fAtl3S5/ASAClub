import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, ChartNoAxesCombined, RotateCw, Swords } from 'lucide-react';
import HutGameHead from '../components/HutGameHead';
import ChessPiece from '../components/ChessPiece';
import { api, ChessState } from '../api/client';
import '../components/chess-experience.css';

type Athlete = { tg_id: number; profile_name: string; username: string | null; total_xp?: number };
type LobbyAction = { kind: 'send' | 'accept' | 'decline' | 'cancel'; id?: number; opponent?: number; previousIds?: number[]; confirmed?: boolean };

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Не удалось загрузить данные. Попробуй ещё раз.';
}

function boundedRequest<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Сервер не ответил вовремя. Обнови данные.')), 15000);
    request.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

function requireList<T>(value: T[]): T[] {
  if (!Array.isArray(value)) throw new Error('Сервер вернул неполный ответ. Обнови данные.');
  return value;
}

// Coalesce polls; forced refreshes invalidate older responses, including after mutations.
function useLobbyResource<T>(request: () => Promise<T>, enabled = true, delay = 0) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const live = useRef(false);
  const version = useRef(0);
  const inFlight = useRef<Promise<T | undefined> | null>(null);
  const invalidate = useCallback(() => { version.current += 1; inFlight.current = null; }, []);
  const load = useCallback((fresh = false): Promise<T | undefined> => {
    if (!live.current || !enabled) return Promise.resolve(undefined);
    if (inFlight.current && !fresh) return inFlight.current;
    const current = ++version.current;
    setLoading(true); setError('');
    const result = boundedRequest(Promise.resolve().then(request)).then(value => {
      if (!live.current || current !== version.current) return undefined;
      setData(value);
      return value;
    }).catch(error => {
      if (live.current && current === version.current) setError(errorMessage(error));
      return undefined;
    }).finally(() => {
      if (live.current && current === version.current) { inFlight.current = null; setLoading(false); }
    });
    inFlight.current = result;
    return result;
  }, [request, enabled]);
  useEffect(() => {
    live.current = true;
    setData(null); setError(''); setLoading(enabled);
    const timer = enabled ? window.setTimeout(() => { void load(); }, delay) : undefined;
    return () => { live.current = false; invalidate(); window.clearTimeout(timer); };
  }, [load, enabled, delay, invalidate]);
  return { data, loading, error, load, invalidate };
}

function LoadError({ message, retry, label }: { message: string; retry: () => void; label: string }) {
  return <div className="chess-error" role="alert">
    <p className="ah-error">{message}</p>
    <button className="hg-icon" aria-label={label} title="Повторить" onClick={retry}><RotateCw size={16} /></button>
  </div>;
}

const STAKES = [0, 10, 25, 50, 100];
const CLOCKS = [
  { label: 'Без часов', on: false, base: 0, inc: 0 },
  { label: '5 мин', on: true, base: 5, inc: 0 },
  { label: '10 мин', on: true, base: 10, inc: 0 },
  { label: '10 + 5', on: true, base: 10, inc: 5 },
];

export default function ChessLobby() {
  const navigate = useNavigate();
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [q, setQ] = useState('');
  const [opp, setOpp] = useState<Athlete | null>(null);
  const [stake, setStake] = useState(0);
  const [clockIdx, setClockIdx] = useState(0);
  const [color, setColor] = useState<'white' | 'black' | 'random'>('random');
  const [busy, setBusy] = useState<LobbyAction | null>(null);
  const busyRef = useRef(false);
  const [recovering, setRecovering] = useState(false);
  const recovery = useRef<LobbyAction | null>(null);
  const mounted = useRef(false);
  const actionVersion = useRef(0);

  const [statsPeriod, setStatsPeriod] = useState<'day' | 'week' | 'month'>('week');
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; actionVersion.current += 1; };
  }, []);

  const matchRequest = useCallback(async () => requireList(await api.chessMatches()), []);
  const matchList = useLobbyResource(matchRequest);
  const matches = matchList.data ?? [];
  const statsRequest = useCallback(async () => {
    const value = await api.chessStats(statsPeriod);
    if (!value?.me || !Array.isArray(value.rows)) throw new Error('Не удалось получить статистику.');
    return value;
  }, [statsPeriod]);
  const statsList = useLobbyResource(statsRequest);
  const stats = statsList.data;
  const athleteRequest = useCallback(async () => requireList(await api.leaderboard()) as unknown as Athlete[], []);
  const athleteList = useLobbyResource(athleteRequest, showForm && !opp && !q.trim());
  const searchRequest = useCallback(async () => requireList(await api.searchAthletes(q.trim())) as Athlete[], [q]);
  const searchList = useLobbyResource(searchRequest, showForm && !opp && !!q.trim(), 300);
  const opponents = q.trim() ? searchList : athleteList;
  const actionsDisabled = !!busy || recovering;

  const refreshMatches = useCallback(async (fresh = false) => {
    if (busyRef.current) return;
    const value = await matchList.load(fresh);
    if (!mounted.current || !value) return;
    const action = recovery.current;
    if (!action) return;
    recovery.current = null; setRecovering(false);
    if (action.kind === 'accept' && value.some(match => match.id === action.id && match.status === 'active')) {
      setErr(''); navigate(`/chess/${action.id}`);
    } else if (action.kind === 'send' && value.some(match =>
      match.i_am_challenger && match.opponent_id === action.opponent &&
      !action.previousIds?.includes(match.id) && (match.status === 'pending' || match.status === 'active'))) {
      setErr('');
      if (!action.confirmed) setMsg('Вызов отправлен');
      setShowForm(false); setOpp(null); setQ(''); setStake(0);
    }
  }, [matchList.load, navigate]);

  useEffect(() => {
    const timer = window.setInterval(() => { void refreshMatches(); }, 4000);
    return () => window.clearInterval(timer);
  }, [refreshMatches]);

  useEffect(() => {
    const reconnect = () => {
      if (document.visibilityState !== 'visible') return;
      void refreshMatches(true);
      void statsList.load(true); void athleteList.load(true); void searchList.load(true);
    };
    window.addEventListener('online', reconnect);
    window.addEventListener('focus', reconnect);
    document.addEventListener('visibilitychange', reconnect);
    return () => {
      window.removeEventListener('online', reconnect);
      window.removeEventListener('focus', reconnect);
      document.removeEventListener('visibilitychange', reconnect);
    };
  }, [refreshMatches, statsList.load, athleteList.load, searchList.load]);

  // Тик раз в секунду — для отсчёта дедлайна вызова (5 мин).
  const [, setNow] = useState(0);
  useEffect(() => { const iv = setInterval(() => setNow(n => n + 1), 1000); return () => clearInterval(iv); }, []);

  async function mutate(action: LobbyAction, request: () => Promise<{ ok: boolean; match_id?: number; message?: string }>) {
    if (busyRef.current || recovery.current) return;
    busyRef.current = true; setBusy(action); setErr(''); setMsg('');
    matchList.invalidate();
    const current = ++actionVersion.current;
    let confirmed = false;
    try {
      const result = await boundedRequest(Promise.resolve().then(request));
      if (!mounted.current || current !== actionVersion.current) return;
      if (result?.ok !== true || ((action.kind === 'send' || action.kind === 'accept') &&
        (!Number.isSafeInteger(result.match_id) || result.match_id! <= 0)) ||
        (action.kind === 'accept' && result.match_id !== action.id)) {
        throw new Error('Ответ не подтверждён. Проверяем состояние вызова.');
      }
      confirmed = true;
      if (action.kind === 'accept') { navigate(`/chess/${result.match_id}`); return; }
      if (action.kind === 'send') {
        setMsg(typeof result.message === 'string' && result.message ? result.message : 'Вызов отправлен');
        setShowForm(false); setOpp(null); setQ(''); setStake(0);
      }
    } catch (error) {
      if (mounted.current && current === actionVersion.current) setErr(errorMessage(error));
    } finally {
      if (mounted.current && current === actionVersion.current) {
        recovery.current = { ...action, confirmed }; setRecovering(true);
        busyRef.current = false; setBusy(null);
        await refreshMatches(true);
      }
    }
  }

  function sendChallenge() {
    if (!opp) return;
    const c = CLOCKS[clockIdx];
    void mutate({ kind: 'send', opponent: opp.tg_id, previousIds: matches.map(match => match.id) }, () => api.chessChallenge({
      opponent_tg_id: opp.tg_id, stake, has_clock: c.on, base_minutes: c.base, increment_seconds: c.inc, color,
    }));
  }
  const accept = (id: number) => mutate({ kind: 'accept', id }, () => api.chessAccept(id));
  const decline = (id: number) => mutate({ kind: 'decline', id }, () => api.chessDecline(id));
  const cancel = (id: number) => mutate({ kind: 'cancel', id }, () => api.chessCancel(id));

  const pending = matches.filter(m => m.status === 'pending');
  const incoming = pending.filter(m => !m.i_am_challenger);
  const outgoing = pending.filter(m => m.i_am_challenger);
  const active = matches.filter(m => m.status === 'active');
  const recent = matches.filter(m => m.status === 'finished').slice(0, 5);
  const other = (m: ChessState) => (m.i_am_challenger ? m.opponent_name : m.challenger_name);

  const LEVELS = [{ l: 1, n: 'Лёгкий', d: 'для разминки' }, { l: 2, n: 'Средний', d: 'держит темп' }, { l: 3, n: 'Сложный', d: 'без подарков' }];
  return (
    <div className="asa-hut hut-game hg-chess chess-lobby">
      <HutGameHead kicker="Тренировки и партии с атлетами" title="Шахматы"><span className="chess-head-art" aria-hidden="true"><ChessPiece type="n" color="w" /></span></HutGameHead>

      {err && <p className="ah-error" role="alert" style={{ marginBottom: 10 }} onClick={() => setErr('')}>{err}</p>}
      {matchList.error && <LoadError message={`Не удалось обновить партии. ${matchList.error}`}
        label="Повторить загрузку партий" retry={() => { void refreshMatches(true); }} />}
      {matchList.loading && !matchList.data && <p className="ah-note" role="status">Загружаем партии…</p>}
      {recovering && <p className="ah-note" role="status" style={{ marginBottom: 10 }}>
        {matchList.loading ? 'Проверяем состояние вызова…' : 'Обнови партии, чтобы продолжить.'}
      </p>}
      {msg && <p className="ah-ok" style={{ marginBottom: 10 }}>{msg}</p>}

      {/* Активные партии */}
      {active.length > 0 && (
        <>
          <div className="chess-section"><h2 className="ah-h2">Твои партии</h2><small className="ah-num">{active.length}</small></div>
          {active.map(m => (
            <button key={m.id} className={`ah-tile chess-match${m.is_my_turn ? ' lit' : ''}`} onClick={() => navigate(`/chess/${m.id}`)}>
              <Swords size={24} aria-hidden="true" />
              <span className="chess-match-copy">
                <b>против {other(m)}</b>
                <span data-turn={m.is_my_turn}>{m.is_my_turn ? 'Твой ход' : 'Ход соперника'}{m.stake_coins > 0 && <em> · банк {m.stake_coins * 2} ₳</em>}</span>
              </span>
              <span className="chess-match-go" aria-hidden="true">Играть ›</span>
            </button>
          ))}
        </>
      )}

      {/* Входящие вызовы */}
      {incoming.length > 0 && (
        <>
          <div className="chess-section"><h2 className="ah-h2">Входящие вызовы</h2></div>
          {incoming.map(m => (
            <div key={m.id} className="ah-tile gold chess-invite">
              <b>{m.challenger_name} зовёт на партию</b>
              <span>{m.stake_coins > 0 ? `Ставка ${m.stake_coins} ₳` : 'Без ставки'}{m.has_clock ? ' · с часами' : ''}</span>
              <div className="chess-row">
                <button className="ah-btn primary" disabled={actionsDisabled} onClick={() => accept(m.id)}>
                  {busy?.kind === 'accept' && busy.id === m.id ? 'Принимаем…' : 'Принять'}</button>
                <button className="ah-btn line" disabled={actionsDisabled} onClick={() => decline(m.id)}>
                  {busy?.kind === 'decline' && busy.id === m.id ? 'Отклоняем…' : 'Отклонить'}</button>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Исходящие вызовы (дедлайн ответа 5 мин) */}
      {outgoing.map(m => (
        <div key={m.id} className="ah-tile chess-outgoing">
          <div>
            Ждём ответа: <b>{m.opponent_name}</b>
            {m.expires_at && <em> · истекает через <span className="ah-num">{timeLeft(m.expires_at)}</span></em>}
          </div>
          <button className="ah-btn line" disabled={actionsDisabled} onClick={() => cancel(m.id)}>
            {busy?.kind === 'cancel' && busy.id === m.id ? 'Отменяем…' : 'Отменить'}</button>
        </div>
      ))}

      {/* Против бота */}
      <div className="chess-section"><h2 className="ah-h2">Против бота</h2><small>без XP и монет</small></div>
      <div className="chess-bot-levels">
        {LEVELS.map(b => (
          <button key={b.l} className="ah-tile" aria-label={b.n} onClick={() => navigate(`/chess/bot/${b.l}`)}>
            <span className="chess-pips" aria-hidden="true">{[1, 2, 3].map(n => <i key={n} data-on={n <= b.l} />)}</span>
            <b>{b.n}</b><small>{b.d}</small>
          </button>
        ))}
      </div>
      <p className="chess-mode-note">Тренировочные партии · без XP и монет</p>

      {/* Против атлета */}
      <div className="chess-section"><h2 className="ah-h2">Против атлета</h2></div>
      <p className="chess-mode-note" style={{ marginTop: 0 }}>Награда: от 10 полуходов, до 4 побед в сутки и одна победа над каждым соперником.</p>
      {!showForm ? (
        <button className="ah-btn primary wide" disabled={actionsDisabled} onClick={() => setShowForm(true)}>
          <Swords size={18} /> Вызвать атлета
        </button>
      ) : (
        <div className="ah-tile lit chess-form">
          {!opp ? (
            <>
              <input className="chess-search" aria-label="Найти соперника" placeholder="Найти по имени или @username" value={q}
                disabled={actionsDisabled} onChange={e => setQ(e.target.value)} autoFocus />
              <div className="chess-athletes">
                {opponents.error && <LoadError message={`${q.trim() ? 'Поиск недоступен.' : 'Список атлетов недоступен.'} ${opponents.error}`}
                  label={q.trim() ? 'Повторить поиск' : 'Повторить загрузку атлетов'} retry={() => { void opponents.load(true); }} />}
                {opponents.loading && <p className="ah-note" role="status">
                  {q.trim() ? 'Ищем соперников…' : 'Список атлетов загружается…'}
                </p>}
                {!opponents.loading && !opponents.error && opponents.data?.length === 0 && (
                  <p className="ah-note" style={{ textAlign: 'center' }}>
                    {q.trim() ? 'Никого не найдено' : 'Пока нет доступных атлетов'}
                  </p>
                )}
                {opponents.data?.map(a => (
                  <button key={a.tg_id} disabled={actionsDisabled} className="ah-btn" onClick={() => setOpp(a)}>
                    {a.profile_name}{a.username ? ` · @${a.username}` : ''}
                  </button>
                ))}
              </div>
              <button className="ah-btn line wide" disabled={actionsDisabled} onClick={() => setShowForm(false)}>Отмена</button>
            </>
          ) : (
            <>
              <div className="chess-opp"><span className="ah-kicker">Соперник</span><b>{opp.profile_name}</b>
                <button disabled={actionsDisabled} onClick={() => setOpp(null)} className="ah-btn line">сменить</button>
              </div>

              <div>
                <span className="ah-kicker">Ставка, ₳</span>
                <div className="ah-chips">
                  {STAKES.map(s => (
                    <button key={s} className="ah-chip" disabled={actionsDisabled} aria-pressed={stake === s} onClick={() => setStake(s)}>{s === 0 ? 'Бесплатно' : s}</button>
                  ))}
                </div>
              </div>

              <div>
                <span className="ah-kicker">Контроль времени</span>
                <div className="ah-chips">
                  {CLOCKS.map((c, i) => (
                    <button key={i} className="ah-chip" disabled={actionsDisabled} aria-pressed={clockIdx === i} onClick={() => setClockIdx(i)}>{c.label}</button>
                  ))}
                </div>
              </div>

              <div>
                <span className="ah-kicker">Твой цвет</span>
                <div className="ah-chips">
                  {([['white', 'Белые'], ['black', 'Чёрные'], ['random', 'Случайно']] as const).map(([v, l]) => (
                    <button key={v} className="ah-chip" disabled={actionsDisabled} aria-pressed={color === v} onClick={() => setColor(v)}>{l}</button>
                  ))}
                </div>
              </div>

              <button className="ah-btn gold wide" disabled={actionsDisabled} onClick={sendChallenge}>
                {busy?.kind === 'send' ? 'Отправляю…' : recovering ? 'Проверяем вызов…' : 'Отправить вызов'}
              </button>
            </>
          )}
        </div>
      )}

      {/* Недавние */}
      {recent.length > 0 && (
        <>
          <div className="chess-section"><h2 className="ah-h2">Недавние</h2></div>
          {recent.map(m => {
            const myId = m.i_am_challenger ? m.challenger_id : m.opponent_id;
            const res = !m.winner_id ? 'ничья' : m.winner_id === myId ? 'победа' : 'поражение';
            return (
              <div key={m.id} className="ah-tile chess-recent" data-res={res === 'победа' ? 'win' : res === 'поражение' ? 'loss' : 'draw'}>
                <span>против {other(m)}</span>
                <b>{res}</b>
              </div>
            );
          })}
        </>
      )}

      {/* Статистика: победы и матчи */}
      <details className="chess-statistics hg-rules">
      <summary><ChartNoAxesCombined size={18} /> Статистика (победы / матчи)</summary>
      <div className="ah-seg" role="group" aria-label="Период">
        {([['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц']] as const).map(([v, l]) => (
          <button key={v} aria-pressed={statsPeriod === v} onClick={() => setStatsPeriod(v)}>{l}</button>
        ))}
      </div>
      {statsList.loading && <p className="ah-note" role="status">Загружаем статистику…</p>}
      {statsList.error && <LoadError message={`Статистика недоступна. ${statsList.error}`}
        label="Повторить загрузку статистики" retry={() => { void statsList.load(true); }} />}
      {stats && (
        <div className="ah-tile chess-stats" style={{ padding: 0 }}>
          <div className="chess-stats-row" data-head>
            <span />
            <span>Атлет</span>
            <span><Bot size={11} /> PvE</span>
            <span><Swords size={11} /> PvP</span>
            <span>Побед</span>
          </div>
          <div className="chess-stats-row" data-me="true">
            <span />
            <span style={{ fontWeight: 700 }}>Ты</span>
            <span>{stats.me.pve_wins}<small> / {stats.me.pve_games}</small></span>
            <span>{stats.me.pvp_wins}<small> / {stats.me.pvp_games}</small></span>
            <span>{stats.me.total}</span>
          </div>
          <p className="chess-stats-note">формат: победы / всего матчей</p>
          {stats.rows.length === 0 && (
            <p className="ah-note" style={{ textAlign: 'center', padding: '10px 0' }}>Пока нет партий за этот период</p>
          )}
          {stats.rows.map((r, i) => (
            <div key={r.tg_id} className="chess-stats-row" data-me={r.tg_id === stats.me.tg_id}>
              <span className="ah-num" style={{ color: 'var(--hut-mute)' }}>{i + 1}</span>
              <span>{r.name}</span>
              <span>{r.pve_wins}<small> / {r.pve_games}</small></span>
              <span>{r.pvp_wins}<small> / {r.pvp_games}</small></span>
              <span>{r.total}</span>
            </div>
          ))}
        </div>
      )}
      </details>
    </div>
  );
}

function timeLeft(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return '0:00';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
