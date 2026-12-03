import { useCallback, useEffect, useRef, useState } from 'react';
import { Globe2, RotateCw, Swords, UserPlus } from 'lucide-react';
import { api } from '../api/client';
import { clock, opponentName, pvpApi, type PvpAthlete, type PvpGameKind, type PvpLobbyData, type PvpSummary } from './api';

function errorText(error: unknown) {
  return error instanceof Error && error.message ? error.message : 'Не удалось связаться с сервером.';
}

function useTick(active: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(() => setN(n => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
}

function left(s: PvpSummary, receivedAt: number): string | null {
  if (!s.deadline) return null;
  const offset = new Date(s.server_now).getTime() - receivedAt;
  return clock(Math.max(0, Math.round((new Date(s.deadline).getTime() - Date.now() - offset) / 1000)));
}

const RESULT: Record<string, string> = { win: 'победа', loss: 'поражение', draw: 'ничья' };

/** Invitations, open challenges and running games for one game type. Same look as the chess lobby. */
export default function PvpLobby({ game, onOpen }: { game: PvpGameKind; onOpen: (id: number) => void }) {
  const [data, setData] = useState<PvpLobbyData | null>(null);
  const [receivedAt, setReceivedAt] = useState(Date.now());
  const [loadError, setLoadError] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState('');
  const [athletes, setAthletes] = useState<PvpAthlete[] | null>(null);
  const [athleteError, setAthleteError] = useState('');
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const load = useCallback(async () => {
    try {
      const value = await pvpApi.lobby(game);
      if (!mounted.current) return;
      if (!value || !Array.isArray(value.games) || !Array.isArray(value.open)) throw new Error('Сервер вернул неполный ответ.');
      setData(value); setReceivedAt(Date.now()); setLoadError('');
    } catch (error) {
      if (mounted.current) setLoadError(errorText(error));
    }
  }, [game]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 4000);
    const wake = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); };
  }, [load]);

  useEffect(() => {
    if (!picking) return undefined;
    let stale = false;
    setAthleteError('');
    const timer = window.setTimeout(async () => {
      try {
        const list = q.trim() ? await api.searchAthletes(q.trim()) : await api.leaderboard();
        if (!stale) setAthletes((Array.isArray(list) ? list : []) as unknown as PvpAthlete[]);
      } catch (error) { if (!stale) setAthleteError(errorText(error)); }
    }, q.trim() ? 300 : 0);
    return () => { stale = true; window.clearTimeout(timer); };
  }, [picking, q]);

  async function run(key: string, action: () => Promise<unknown>, after?: (value: any) => void) {
    if (busy) return;
    setBusy(key); setErr(''); setMsg('');
    try {
      const value = await action();
      if (!mounted.current) return;
      after?.(value);
    } catch (error) {
      if (mounted.current) setErr(errorText(error));
    } finally {
      if (mounted.current) { setBusy(null); void load(); }
    }
  }

  const games = data?.games ?? [];
  const active = games.filter(g => g.status === 'active');
  const incoming = games.filter(g => g.status === 'pending' && !g.i_am_challenger);
  const outgoing = games.filter(g => g.status === 'pending' && g.i_am_challenger);
  const recent = games.filter(g => g.status === 'finished').slice(0, 5);
  const open = data?.open ?? [];
  useTick(incoming.length + outgoing.length + open.length + active.length > 0);
  const challengeOpen = () => run('open', () => pvpApi.challenge(game, null), v => setMsg(v?.message || 'Открытый вызов создан'));
  const challenge = (a: PvpAthlete) => run(`send-${a.tg_id}`, () => pvpApi.challenge(game, a.tg_id), v => {
    setMsg(v?.message || 'Вызов отправлен'); setPicking(false); setQ('');
  });
  const acceptGame = (id: number) => run(`accept-${id}`, () => pvpApi.accept(game, id), () => onOpen(id));

  return <div className="pvp-lobby">
    <p className="pvp-free"><Swords size={15} aria-hidden="true" /> Игра на интерес: без ставок, XP и монет.</p>
    {err && <p className="ah-error" role="alert" onClick={() => setErr('')}>{err}</p>}
    {msg && <p className="ah-ok" role="status">{msg}</p>}
    {loadError && <div className="pvp-error" role="alert"><p className="ah-error">Лобби не обновилось. {loadError}</p>
      <button className="hg-icon" aria-label="Обновить лобби" title="Повторить" onClick={() => void load()}><RotateCw size={16} /></button></div>}
    {!data && !loadError && <p className="ah-note" role="status">Загружаем вызовы…</p>}

    {active.length > 0 && <>
      <div className="pvp-section"><h2 className="ah-h2">Твои партии</h2><small className="ah-num">{active.length}</small></div>
      {active.map(g => <button key={g.id} className={`ah-tile pvp-match${g.my_turn ? ' lit' : ''}`} onClick={() => onOpen(g.id)}>
        <Swords size={22} aria-hidden="true" />
        <span className="pvp-match-copy"><b>против {opponentName(g)}</b>
          <span data-turn={g.my_turn}>{game === 'airhockey' ? 'Матч идёт — подключайся' : g.my_turn ? 'Твой ход' : 'Ход соперника'}
            {g.deadline && <em> · {left(g, receivedAt)}</em>}</span></span>
        <span className="pvp-go" aria-hidden="true">Играть ›</span>
      </button>)}
    </>}

    {incoming.length > 0 && <>
      <div className="pvp-section"><h2 className="ah-h2">Тебя вызывают</h2></div>
      {incoming.map(g => <div key={g.id} className="ah-tile gold pvp-invite">
        <b>{g.challenger_name} зовёт сыграть</b>
        <span>Ответить нужно за <span className="ah-num">{left(g, receivedAt)}</span></span>
        <div className="pvp-row">
          <button className="ah-btn primary" disabled={!!busy} onClick={() => acceptGame(g.id)}>{busy === `accept-${g.id}` ? 'Принимаем…' : 'Принять'}</button>
          <button className="ah-btn line" disabled={!!busy} onClick={() => run(`decline-${g.id}`, () => pvpApi.decline(game, g.id))}>Отклонить</button>
        </div>
      </div>)}
    </>}

    {outgoing.map(g => <div key={g.id} className="ah-tile pvp-outgoing">
      <div>{g.is_open ? <>Открытый вызов · ждём <b>любого атлета</b></> : <>Ждём ответа: <b>{g.opponent_name}</b></>}
        <em> · ещё <span className="ah-num">{left(g, receivedAt)}</span></em></div>
      <button className="ah-btn line" disabled={!!busy} onClick={() => run(`cancel-${g.id}`, () => pvpApi.cancel(game, g.id))}>
        {busy === `cancel-${g.id}` ? 'Отменяем…' : 'Отменить'}</button>
    </div>)}

    {open.length > 0 && <>
      <div className="pvp-section"><h2 className="ah-h2">Открытые вызовы</h2><small>{open.length}</small></div>
      {open.map(g => <div key={g.id} className="ah-tile pvp-outgoing" data-open="true">
        <div><Globe2 size={14} aria-hidden="true" /> <b>{g.challenger_name}</b> ищет соперника
          <em> · <span className="ah-num">{left(g, receivedAt)}</span></em></div>
        <button className="ah-btn primary" disabled={!!busy} onClick={() => acceptGame(g.id)}>{busy === `accept-${g.id}` ? '…' : 'Играть'}</button>
      </div>)}
    </>}

    <div className="pvp-section"><h2 className="ah-h2">Новая партия</h2></div>
    {!picking ? <div className="pvp-row">
      <button className="ah-btn primary" disabled={!!busy} onClick={() => setPicking(true)}><UserPlus size={18} /> Вызвать атлета</button>
      <button className="ah-btn line" disabled={!!busy || outgoing.some(g => g.is_open)} onClick={challengeOpen}>
        <Globe2 size={18} /> {busy === 'open' ? 'Создаём…' : 'Открытый вызов'}</button>
    </div> : <div className="ah-tile lit pvp-form">
      <input className="pvp-search" aria-label="Найти соперника" placeholder="Найти по имени или @username" value={q}
        onChange={e => setQ(e.target.value)} autoFocus />
      <div className="pvp-athletes">
        {athleteError && <p className="ah-error">{athleteError}</p>}
        {!athletes && !athleteError && <p className="ah-note" role="status">Список атлетов загружается…</p>}
        {athletes?.length === 0 && <p className="ah-note">Никого не найдено</p>}
        {athletes?.map(a => <button key={a.tg_id} className="ah-btn" disabled={!!busy} onClick={() => challenge(a)}>
          {a.profile_name}{a.username ? ` · @${a.username}` : ''}{busy === `send-${a.tg_id}` ? ' — отправляем…' : ''}</button>)}
      </div>
      <button className="ah-btn line wide" onClick={() => { setPicking(false); setQ(''); }}>Отмена</button>
    </div>}
    <p className="pvp-hint">Личный вызов ждёт ответа 5 минут, открытый — 10. {game === 'airhockey'
      ? 'Матч идёт в реальном времени: если соперник пропадёт больше чем на 20 секунд, победа засчитается тебе.'
      : `На ход даётся ${Math.round((data?.turn_timeout_sec ?? 180) / 60)} минуты, иначе поражение по времени.`}</p>

    {recent.length > 0 && <>
      <div className="pvp-section"><h2 className="ah-h2">Недавние</h2></div>
      {recent.map(g => <button key={g.id} className="ah-tile pvp-recent" data-res={g.outcome ?? 'draw'} onClick={() => onOpen(g.id)}>
        <span>против {opponentName(g)}</span><b>{RESULT[g.outcome ?? 'draw']}</b>
      </button>)}
    </>}
  </div>;
}
