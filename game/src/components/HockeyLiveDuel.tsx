import { useCallback, useEffect, useRef, useState } from 'react';
import { Angry, Check, Coins, Copy, Flame, Frown, Handshake, Radio, Send, Sparkles, ThumbsUp, type LucideIcon } from 'lucide-react';
import { liveApi, type LiveEvent, type LiveLobby, type LiveRoom } from '../api/hockeyCompete';
import { CrestOf } from './HockeyLeague';
import { haptic } from './HockeyMotion';
import { flyCoins } from './CoinFlight';
import { money } from './HockeyUi';
import '../hm6-compete.css';

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const EMOTE: Record<string, { Icon: LucideIcon; label: string }> = {
  gg: { Icon: Handshake, label: 'Хорошая игра' }, wow: { Icon: Sparkles, label: 'Вот это да' }, fire: { Icon: Flame, label: 'Огонь' },
  clap: { Icon: ThumbsUp, label: 'Красиво' }, sad: { Icon: Frown, label: 'Обидно' }, angry: { Icon: Angry, label: 'Злюсь' },
};
const onlyDigits = (s: string) => s.replace(/\D/g, '').slice(0, 10);

function eventLine(e: LiveEvent, me: string, opp: string): { text: string; tone: string } | null {
  const who = e.side === 'me' ? me : e.side === 'opp' ? opp : '';
  switch (e.kind) {
    case 'goal': return { text: `Гол! ${e.scorer}${e.assist ? ` (${e.assist})` : ''} · ${who}`, tone: e.side === 'me' ? 'good' : 'bad' };
    case 'save': return { text: `Сейв: ${e.goalie} берёт бросок ${e.shooter}`, tone: '' };
    case 'shot': return { text: `Бросок мимо: ${e.shooter} · ${who}`, tone: '' };
    case 'hit': return { text: `Силовой приём: ${e.player} · ${who}`, tone: '' };
    case 'penalty': return { text: `Удаление: ${e.player} · ${who}`, tone: 'warn' };
    case 'period': return { text: `Конец ${e.period ?? ''} периода`, tone: 'mark' };
    case 'ot': return { text: 'Овертайм: до первой шайбы', tone: 'mark' };
    case 'shootout': return { text: `Буллит: ${e.shooter} · ${e.scored ? 'гол' : 'мимо'} · ${who}`, tone: e.scored ? (e.side === 'me' ? 'good' : 'bad') : '' };
    case 'final': return { text: 'Финальная сирена', tone: 'mark' };
    default: return null;
  }
}

// The stake a player types: any whole number up to what he has. No cap of ours.
function StakeInput({ value, onChange, coins, id }: { value: string; onChange: (v: string) => void; coins: number; id: string }) {
  const n = Number(value || 0);
  return (
    <div className="hm6c-stakein">
      <label htmlFor={id}>Ставка, ₳ с каждого</label>
      <input id={id} inputMode="numeric" pattern="[0-9]*" placeholder="0" value={value} onChange={e => onChange(onlyDigits(e.target.value))} aria-describedby={`${id}-hint`} />
      <div className="hm6c-chips" role="group" aria-label="Быстрый выбор ставки">
        {[0, 100, 500].filter(v => v <= coins).map(v => <button key={v} type="button" aria-pressed={n === v} onClick={() => onChange(v ? String(v) : '')}>{v ? money(v) : 'Без ставки'}</button>)}
        {coins > 0 && <button type="button" aria-pressed={n === coins} onClick={() => onChange(String(Math.floor(coins)))}>Всё</button>}
      </div>
      <small id={`${id}-hint`} className={n > coins ? 'bad' : undefined}>{n > coins ? `У вас ${money(coins)} ₳: больше поставить нельзя` : `У вас ${money(coins)} ₳`}</small>
    </div>
  );
}

function Side({ s, ready, mine }: { s: LiveRoom['me'] | null; ready?: boolean; mine?: boolean }) {
  return (
    <div className={`hm6c-vs-side${mine ? ' me' : ''}`}>
      {s ? <CrestOf c={s.crest} size={52} /> : <span className="hm6c-vs-empty" aria-hidden="true" />}
      <b>{s ? s.name : 'Ждём друга'}</b>
      <small>{s ? s.owner : 'по коду комнаты'}</small>
      {s && ready !== undefined && <em className={ready ? 'ready' : undefined}>{ready ? <><Check size={12} aria-hidden="true" /> готов</> : 'не готов'}</em>}
    </div>
  );
}

// A live duel with a friend: open a room and give the code (or call a friend from the list), both press «Готов»,
// and the same match plays on both phones at the same moment. The room is asked about once a second.
export function LiveDuelBlock({ onChanged, initialCode }: { onChanged?: () => void; initialCode?: string }) {
  const [lobby, setLobby] = useState<LiveLobby | null>(null);
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stake, setStake] = useState('');
  const [code, setCode] = useState(initialCode ?? '');
  const [copied, setCopied] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [bubble, setBubble] = useState<{ id: number; emote: string; mine: boolean } | null>(null);
  const [edit, setEdit] = useState(false);
  const offset = useRef(0);          // server clock minus this phone's clock, ms
  const seen = useRef(0);            // last reaction id shown
  const settled = useRef('');        // the room whose result has been announced

  const take = useCallback((r: LiveRoom) => {
    offset.current = new Date(r.now).getTime() - Date.now();
    const fresh = r.reactions.filter(x => x.id > seen.current);
    if (fresh.length) {
      seen.current = fresh[fresh.length - 1].id;
      const theirs = fresh.filter(x => !x.mine).pop();
      if (theirs) setBubble({ ...theirs });
    }
    setRoom(r);
  }, []);
  const loadLobby = useCallback(() => liveApi.lobby().then(l => { setLobby(l); if (l.room) take(l.room); }).catch(e => setError(errText(e))), [take]);
  useEffect(() => { void loadLobby(); }, [loadLobby]);

  // the lobby looks for invitations now and then; a room is asked about once a second while something can change
  const live = room && ['waiting', 'lobby', 'countdown', 'live', 'done'].includes(room.status);   // done: reactions still come
  const roomCode = room?.code;
  const isDone = room?.status === 'done';
  useEffect(() => {
    if (!live || !roomCode) {
      if (room) return;
      const id = window.setInterval(() => { if (!document.hidden) void loadLobby(); }, 5000);
      return () => window.clearInterval(id);
    }
    let stop = false;
    const id = window.setInterval(() => {
      if (document.hidden || stop) return;
      liveApi.get(roomCode, seen.current).then(r => { if (!stop) take(r); }).catch(() => undefined);
    }, isDone ? 2500 : 1000);
    return () => { stop = true; window.clearInterval(id); };
  }, [live, roomCode, room === null, isDone, loadLobby, take]);   // eslint-disable-line react-hooks/exhaustive-deps

  // the room's clock, from the server's start time
  const startAt = room?.start_at;
  useEffect(() => {
    if (!startAt) return;
    const t0 = new Date(startAt).getTime();
    const tick = () => setElapsed((Date.now() + offset.current - t0) / 1000);
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [startAt]);

  useEffect(() => {
    if (!bubble) return;
    const id = window.setTimeout(() => setBubble(null), 2600);
    return () => window.clearTimeout(id);
  }, [bubble]);

  useEffect(() => {
    if (room?.status !== 'done' || !room.result || settled.current === room.code) return;
    settled.current = room.code;
    haptic(room.result.won ? 'success' : 'light');
    if (room.result.stake && room.result.stake.coins > 0) flyCoins(room.result.stake.coins);
    onChanged?.();
  }, [room, onChanged]);

  const run = async (fn: () => Promise<LiveRoom>) => {
    if (busy) return;
    setBusy(true); setError(''); haptic('medium');
    try { take(await fn()); setEdit(false); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  const leave = async () => {
    if (!room) return;
    setBusy(true); setError('');
    try { await liveApi.leave(room.code); } catch { /* the room may be gone already */ }
    setRoom(null); seen.current = 0; setBusy(false); onChanged?.();
    void loadLobby();
  };
  const back = () => { setRoom(null); seen.current = 0; setStake(''); void loadLobby(); };
  const react = (emote: string) => {
    if (!room) return;
    setBubble({ id: Date.now(), emote, mine: true });
    liveApi.react(room.code, emote).catch(() => undefined);
  };
  const copy = async () => {
    if (!room) return;
    try { await navigator.clipboard.writeText(room.code); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setError('Не получилось скопировать: продиктуйте код другу.'); }
  };
  const share = () => {
    if (!room) return;
    const text = `Вызываю на дуэль в ASA Game. Раздел «Лига» → PvP → «С другом», код комнаты: ${room.code}`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(`${window.location.origin}${window.location.pathname}?tab=season&duel=${room.code}`)}&text=${encodeURIComponent(text)}`;
    if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(url); else window.open(url, '_blank', 'noopener');
  };

  const head = (
    <header className="hm6c-head">
      <span className="hm5-ico shield" aria-hidden="true"><Radio size={24} /></span>
      <div>
        <span className="hm6c-kicker">Оба в сети · один матч на двоих</span>
        <h2 className="hm6c-title">Дуэль с другом</h2>
      </div>
    </header>
  );

  if (!lobby) {
    return <section className="hk-section hm6c-card" aria-label="Дуэль с другом">{head}
      {error ? <p className="hk-error" role="alert">{error} <button type="button" className="hm5-retry" onClick={() => { setError(''); void loadLobby(); }}>Повторить</button></p> : <p className="hm6c-note">Загружаем…</p>}</section>;
  }

  // ── no room: open one, join one, call a friend ──
  if (!room) {
    const n = Number(stake || 0);
    const tooMuch = n > lobby.coins;
    return (
      <section className="hk-section hm6c-card hm6c-live" aria-label="Дуэль с другом">
        {head}
        {error && <p className="hk-error" role="alert">{error}</p>}
        {!lobby.has_club && <p className="hm6c-note">Чтобы играть, нужен свой клуб.</p>}

        {lobby.invites.length > 0 && (
          <div className="hm6c-invites">
            <h3 className="hm6c-kicker">Вас зовут</h3>
            <ul>
              {lobby.invites.map(i => (
                <li key={i.code}>
                  <CrestOf c={i.from.crest} size={36} />
                  <span><b>{i.from.name}</b><small>{i.from.owner}{i.stake ? ` · ставка ${money(i.stake)} ₳` : ' · без ставки'}</small></span>
                  <button type="button" className="hk-btn primary hm6c-btn" disabled={busy || !lobby.has_club} onClick={() => void run(() => liveApi.join(i.code))}>Войти</button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="hm6c-pane">
          <h3 className="hm6c-kicker">Открыть комнату</h3>
          <StakeInput id="hm6c-new-stake" value={stake} onChange={setStake} coins={lobby.coins} />
          {n > 0 && !tooMuch && <p className="hm6c-note">Соперник должен принять ставку. Тогда у обоих удержат по {money(n)} ₳, победитель получит {money(2 * n - Math.round(n * lobby.fee_percent / 100))} ₳ (комиссия {lobby.fee_percent}% с выигрыша). Со ставкой дуэль идёт и в рейтинг: ±20.</p>}
          <button type="button" className="hm6c-go" disabled={busy || !lobby.has_club || tooMuch} onClick={() => void run(() => liveApi.create(n))}>
            {busy ? 'Открываем…' : <>Открыть комнату <small>получить код</small></>}
          </button>
        </div>

        <form className="hm6c-pane" onSubmit={e => { e.preventDefault(); if (code.trim()) void run(() => liveApi.join(code.trim())); }}>
          <h3 className="hm6c-kicker">Войти по коду</h3>
          <div className="hm6c-join">
            <label className="hm6c-sr" htmlFor="hm6c-code">Код комнаты</label>
            <input id="hm6c-code" value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="КОД" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
            <button type="submit" className="hk-btn primary hm6c-btn" disabled={busy || code.length < 6 || !lobby.has_club}>Войти</button>
          </div>
        </form>

        <div className="hm6c-pane">
          <h3 className="hm6c-kicker">Позвать друга</h3>
          {lobby.friends.length === 0 ? <p className="hm6c-note">Друзей пока нет. Добавьте их в разделе «Друзья» или просто дайте код комнаты кому угодно.</p> : (
            <ul className="hm6c-friends">
              {lobby.friends.map(f => (
                <li key={f.tg_id}>
                  <CrestOf c={f.crest} size={32} />
                  <span><b>{f.name}</b><small>{f.club ?? 'пока без клуба'}</small></span>
                  <button type="button" className="hk-btn line hm6c-btn" disabled={busy || !f.has_club || !lobby.has_club || tooMuch} onClick={() => void run(() => liveApi.create(n, f.tg_id))}>Позвать</button>
                </li>
              ))}
            </ul>
          )}
          <p className="hm6c-note">Комната живёт {lobby.ttl_minutes} минут. Друг увидит вызов здесь же, когда откроет «С другом».</p>
        </div>

        {lobby.recent.length > 0 && (
          <div className="hm6c-pane">
            <h3 className="hm6c-kicker">Последние дуэли</h3>
            <ul className="hm6c-recent">
              {lobby.recent.map(r => (
                <li key={r.code} className={r.won ? 'w' : 'l'}>
                  <CrestOf c={r.opp?.crest} size={26} /><span>{r.opp?.name ?? 'Клуб'}</span>
                  {r.stake > 0 && <small>{r.won ? '+' : '−'}{money(r.stake)} ₳</small>}
                  <b className="hk-num">{r.score[0]}:{r.score[1]}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  // ── a room that was closed ──
  if (room.status === 'cancelled' || room.status === 'expired') {
    return (
      <section className="hk-section hm6c-card hm6c-live" aria-label="Дуэль с другом">
        {head}
        <p className="hm6c-banner out"><span><b>{room.status === 'expired' ? 'Комната закрылась по времени' : 'Комната закрыта'}</b>Матч не начался. Удержанная ставка вернулась обоим.</span></p>
        <button type="button" className="hm6c-go" onClick={back}>К дуэлям</button>
      </section>
    );
  }

  const st = room.stake;
  const host = room.role === 'host';
  const coins = room.coins ?? 0;

  // ── before the start: the code, the stake, «Готов» ──
  if (room.status === 'waiting' || room.status === 'lobby') {
    const offered = st.state === 'offered';
    return (
      <section className="hk-section hm6c-card hm6c-live" aria-label="Комната дуэли">
        {head}
        {error && <p className="hk-error" role="alert">{error}</p>}
        <div className="hm6c-vs">
          <Side s={room.me} ready={room.status === 'lobby' ? room.me.ready : undefined} mine />
          <b className="hm6c-vs-mid">VS</b>
          <Side s={room.opp} ready={room.opp ? room.opp.ready : undefined} />
          {bubble && EMOTE[bubble.emote] && (() => { const { Icon, label } = EMOTE[bubble.emote]; return (
            <span key={bubble.id} className={`hm6c-bubble${bubble.mine ? ' mine' : ''}`} role="status"><Icon size={18} aria-hidden="true" />{label}</span>); })()}
        </div>

        {room.status === 'waiting' && (
          <div className="hm6c-code">
            <span className="hm6c-kicker">{room.invited ? `Вызов отправлен: ${room.invited.name}` : 'Код комнаты'}</span>
            <b className="hm6c-code-num" aria-label={`Код комнаты ${room.code.split('').join(' ')}`}>{room.code}</b>
            <div className="hm6c-code-acts">
              <button type="button" className="hk-btn line hm6c-btn" onClick={() => void copy()}><Copy size={16} aria-hidden="true" /> {copied ? 'Скопирован' : 'Скопировать'}</button>
              <button type="button" className="hk-btn line hm6c-btn" onClick={share}><Send size={16} aria-hidden="true" /> В Telegram</button>
            </div>
            <p className="hm6c-note">{room.invited ? 'Друг увидит вызов в «Лига» → PvP → «С другом».' : 'Друг вводит код в «Лига» → PvP → «С другом» → «Войти по коду».'} Ждём, комната обновляется сама.</p>
          </div>
        )}

        <div className={`hm6c-stake ${st.state}`}>
          <span className="hm5-ico" aria-hidden="true"><Coins size={22} /></span>
          {st.state === 'held' ? (
            <p><b>Ставка удержана: {money(st.amount)}&nbsp;₳ с каждого</b><span>Победитель получит {money(st.prize)} ₳ (комиссия {st.fee_percent}%: {money(st.fee)} ₳). Дуэль идёт в рейтинг: ±20.</span></p>
          ) : offered ? (
            <p><b>{host ? 'Вы предложили' : `${room.opp?.name ?? 'Соперник'} предлагает`} ставку {money(st.amount)}&nbsp;₳</b>
              <span>{host ? (room.opp ? 'Ждём, примет ли соперник.' : 'Соперник увидит её, когда войдёт.') : `У каждого удержат ${money(st.amount)} ₳, победитель получит ${money(st.prize)} ₳ (комиссия ${st.fee_percent}%). У вас ${money(coins)} ₳.`}</span></p>
          ) : (
            <p><b>{st.state === 'declined' ? (host ? 'Соперник отказался от ставки' : 'Вы отказались от ставки') : 'Без ставки'}</b><span>Дуэль на интерес: монеты и рейтинг не меняются.{host ? ' Можно предложить ставку.' : ''}</span></p>
          )}
          <div className="hm6c-stake-acts">
            {offered && !host && (
              <>
                <button type="button" className="hk-btn primary hm6c-btn" disabled={busy || coins < st.amount} onClick={() => void run(() => liveApi.accept(room.code, st.amount))}>Принять {money(st.amount)} ₳</button>
                <button type="button" className="hk-btn line hm6c-btn" disabled={busy} onClick={() => void run(() => liveApi.decline(room.code))}>Отказаться</button>
              </>
            )}
            {st.state === 'held' && <button type="button" className="hk-btn line hm6c-btn" disabled={busy} onClick={() => void run(() => liveApi.cancelStake(room.code))}>Снять ставку и вернуть монеты</button>}
            {host && st.state !== 'held' && !edit && <button type="button" className="hk-btn line hm6c-btn" disabled={busy} onClick={() => { setStake(st.amount ? String(st.amount) : ''); setEdit(true); }}>{st.amount ? 'Изменить ставку' : 'Предложить ставку'}</button>}
          </div>
          {offered && !host && coins < st.amount && <p className="hm6c-note bad">Не хватает монет на эту ставку: откажитесь, и хозяин комнаты назовёт другую.</p>}
          {host && edit && (
            <div className="hm6c-stake-edit">
              <StakeInput id="hm6c-room-stake" value={stake} onChange={setStake} coins={coins} />
              <div className="hm6c-stake-acts">
                <button type="button" className="hk-btn primary hm6c-btn" disabled={busy || Number(stake || 0) > coins} onClick={() => void run(() => liveApi.offer(room.code, Number(stake || 0)))}>Предложить</button>
                <button type="button" className="hk-btn line hm6c-btn" onClick={() => setEdit(false)}>Отмена</button>
              </div>
            </div>
          )}
        </div>

        {room.status === 'lobby' && (
          <>
            <button type="button" className={`hm6c-go${room.me.ready ? ' on' : ''}`} disabled={busy || offered} onClick={() => void run(() => liveApi.ready(room.code, !room.me.ready))}>
              {offered ? 'Сначала решите со ставкой' : room.me.ready ? <>Готов <small>ждём соперника · отменить</small></> : <>Готов <small>матч начнётся, когда готовы оба</small></>}
            </button>
            <div className="hm6c-emotes" role="group" aria-label="Реакции">
              {room.emotes.filter(e => EMOTE[e]).map(e => { const { Icon, label } = EMOTE[e]; return <button key={e} type="button" aria-label={label} onClick={() => react(e)}><Icon size={22} /></button>; })}
            </div>
          </>
        )}
        <button type="button" className="hk-btn line wide hm6c-btn hm6c-leave" disabled={busy} onClick={() => void leave()}>{host ? 'Закрыть комнату' : 'Выйти из комнаты'}</button>
        <p className="hm6c-note">До старта можно выйти: ставка вернётся обоим. После старта результат остаётся в силе.</p>
      </section>
    );
  }

  // ── the match: the same events for both, by the server's clock ──
  const events = (room.events ?? []).filter(e => e.t <= elapsed);
  const done = room.status === 'done' && !!room.result;
  const board = done && room.result ? room.result.score : (events.slice().reverse().find(e => e.score)?.score ?? [0, 0]);
  const minute = Math.max(0, Math.min(65, Math.floor(elapsed)));
  const shootout = events.some(e => e.kind === 'shootout');
  const clock = elapsed < 0 ? '' : shootout ? 'Буллиты' : minute > 60 ? `Овертайм · ${minute}′` : `${Math.min(3, Math.floor(Math.max(0, minute - 1) / 20) + 1)}-й период · ${Math.min(60, minute)}′`;
  const lines = events.map(e => ({ e, line: eventLine(e, room.me.name, room.opp?.name ?? 'Соперник') })).filter(x => x.line).slice(-6).reverse();
  const tally = events.slice().reverse().find(e => e.tally)?.tally;

  return (
    <section className="hk-section hm6c-card hm6c-live" aria-label="Матч дуэли">
      <div className={`hm6c-board${done ? (room.result?.won ? ' won' : ' lost') : ''}`}>
        <div className="hm6c-board-side"><CrestOf c={room.me.crest} size={44} /><b>{room.me.name}</b><small>{room.home ? 'дома' : 'в гостях'}</small></div>
        <div className="hm6c-board-mid">
          <b className="hk-num hm6c-board-score" aria-live="polite" aria-label={`Счёт ${board[0]}:${board[1]}`}>{board[0]}<i>:</i>{board[1]}</b>
          <span className="hm6c-board-clock">{done ? (room.result?.so ? 'По буллитам' : room.result?.ot ? 'В овертайме' : 'Матч окончен') : clock}</span>
          {tally && !done && <span className="hm6c-board-tally hk-num">буллиты {tally[0]}:{tally[1]}</span>}
        </div>
        <div className="hm6c-board-side"><CrestOf c={room.opp?.crest} size={44} /><b>{room.opp?.name}</b><small>{room.home ? 'в гостях' : 'дома'}</small></div>
        {bubble && EMOTE[bubble.emote] && (() => { const { Icon, label } = EMOTE[bubble.emote]; return (
          <span key={bubble.id} className={`hm6c-bubble${bubble.mine ? ' mine' : ''}`} role="status"><Icon size={18} aria-hidden="true" />{label}</span>); })()}
      </div>

      {room.status === 'countdown' || elapsed < 0 ? (
        <div className="hm6c-count" role="status" aria-live="assertive">
          <b className="hk-num" key={Math.ceil(-elapsed)}>{Math.max(1, Math.ceil(-elapsed))}</b>
          <span>Команды выходят на лёд. Матч начнётся у обоих одновременно.</span>
        </div>
      ) : (
        <>
          {/* the 3D stage of the match goes into this slot (round 6, «match3d»); empty, it takes no room */}
          <div className="hm6-stage-slot hm6c-stage" />
          {!done && <span className="hm6c-progress" aria-hidden="true"><i style={{ width: `${Math.min(100, (elapsed / Math.max(1, room.duration)) * 100)}%` }} /></span>}
          {done && room.result && (
            <div className={`hm6c-result ${room.result.won ? 'won' : 'lost'}`} role="status">
              <b>{room.result.won ? 'Победа' : 'Поражение'}</b>
              <ul>
                {room.result.stake
                  ? <li className={room.result.stake.coins > 0 ? 'plus' : 'minus'}><span>Ставка {money(room.result.stake.amount)} ₳</span><b className="hk-num">{room.result.stake.coins > 0 ? '+' : '−'}{money(Math.abs(room.result.stake.coins))} ₳</b></li>
                  : <li><span>Ставка</span><b>не было</b></li>}
                {room.result.stake && room.result.stake.coins > 0 && <li><span>Комиссия {st.fee_percent}%</span><b className="hk-num">{money(room.result.stake.fee)} ₳</b></li>}
                <li className={room.result.rating > 0 ? 'plus' : room.result.rating < 0 ? 'minus' : undefined}><span>Рейтинг</span><b className="hk-num">{room.result.rating > 0 ? '+' : ''}{room.result.rating || 'без изменений'}</b></li>
                <li><span>Броски</span><b className="hk-num">{room.result.stats.me.shots} : {room.result.stats.opp.shots}</b></li>
                {room.coins !== null && <li><span>Монет теперь</span><b className="hk-num">{money(room.coins)} ₳</b></li>}
              </ul>
            </div>
          )}
          <ol className="hm6c-feed" aria-label="Ход матча">
            {lines.length === 0 && <li className="mark">Вбрасывание в центре</li>}
            {lines.map(({ e, line }) => <li key={e.t} className={line!.tone || undefined}><span className="hk-num">{e.kind === 'shootout' ? 'Б' : `${Math.min(65, e.minute)}′`}</span>{line!.text}</li>)}
          </ol>
        </>
      )}

      <div className="hm6c-emotes" role="group" aria-label="Реакции">
        {room.emotes.filter(e => EMOTE[e]).map(e => { const { Icon, label } = EMOTE[e]; return <button key={e} type="button" aria-label={label} onClick={() => react(e)}><Icon size={22} /></button>; })}
      </div>
      {done ? <button type="button" className="hm6c-go" onClick={back}>К дуэлям <small>сыграть ещё</small></button>
        : <p className="hm6c-note">Матч идёт у обоих по одним часам сервера. Если выйти и вернуться, он продолжится с того же места.</p>}
    </section>
  );
}
