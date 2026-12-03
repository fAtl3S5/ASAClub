import { useEffect, useState } from 'react';
import { ChevronRight, Coins, Swords } from 'lucide-react';
import { pvpApi, type PvpResult, type PvpState, type Rival } from '../api/hockeyPlay';
import { CrestOf } from './HockeyLeague';
import { haptic, useCountUp } from './HockeyMotion';
import { flyCoins } from './CoinFlight';
import HutSheet from './HutSheet';
import { MatchPortal, MatchReplay } from './HockeyMatchScreen';
import { money } from './HockeyUi';
import '../hm6-compete.css';
import '../hm7-play.css';

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const onlyDigits = (s: string) => s.replace(/\D/g, '').slice(0, 10);
const SEEN = 'asa.hm7.incomingSeen';
const SHOWN = 5;

// «Принимаю ставки до N»: off by default. While it is off nobody can play this club for coins.
function StakeSettings({ value, onSaved }: { value: number; onSaved: (n: number) => void }) {
  const [on, setOn] = useState(value > 0);
  const [amount, setAmount] = useState(value > 0 ? String(value) : '');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const n = Number(amount || 0);
  const changed = (on ? n : 0) !== value;
  const save = async (next: number) => {
    setBusy(true); setNote('');
    try { const r = await pvpApi.saveStake(next); onSaved(r.stake_max); setNote(r.stake_max ? `Сохранено: до ${money(r.stake_max)} ₳` : 'Ставки выключены'); }
    catch (e) { setNote(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="hm6c-stakeset">
      <div className="hm6c-switchrow">
        <span><b>Принимаю ставки, пока меня нет</b><small>{value > 0 ? `Сейчас: до ${money(value)} ₳ за матч` : 'Сейчас выключено: твой клуб вызывают без монет'}</small></span>
        <button type="button" role="switch" aria-checked={on} aria-label="Принимать ставки, пока меня нет" className="hm6c-switch" disabled={busy}
          onClick={() => { const next = !on; setOn(next); if (!next && value > 0) void save(0); }}><i /></button>
      </div>
      {on && (
        <>
          <div className="hm6c-join">
            <label className="hm6c-sr" htmlFor="hm6c-stake-max">Принимаю ставки до, ₳</label>
            <input id="hm6c-stake-max" inputMode="numeric" pattern="[0-9]*" placeholder="до, ₳" value={amount} onChange={e => setAmount(onlyDigits(e.target.value))} />
            <button type="button" className="hk-btn primary hm6c-btn" disabled={busy || n <= 0 || !changed} onClick={() => void save(n)}>Сохранить</button>
          </div>
          <p className="hm6c-note">Другой атлет сможет вызвать твой клуб со ставкой не больше этой суммы. Ты ставишь столько же. Если клуб проиграет, монеты спишутся без тебя; если выиграет, придёт ставка соперника без комиссии. Один соперник вызывает не чаще двух раз в день.</p>
        </>
      )}
      {note && <p className="hm6c-note" role="status">{note}</p>}
    </div>
  );
}

// Against other athletes (PvP), two things only. «Играть на рейтинг»: one button, the server finds a club close in
// rating, the match is played by the engine and shown here; the rating and the place on this very card change as soon
// as it ends. «Вызвать атлета»: a chosen club, his saved line-up plays even if he is not online; no rating, a stake
// only if he allowed stakes. The weekly tournament and the «both online» duel have no entry here any more.
export function PvpPanel({ onChanged }: { onChanged?: () => void }) {
  const [list, setList] = useState<PvpState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | 'rating' | null>(null);
  const [match, setMatch] = useState<PvpResult | null>(null);      // being shown on the arena
  const [result, setResult] = useState<PvpResult | null>(null);    // its result card
  const [staking, setStaking] = useState<Rival | null>(null);
  const [amount, setAmount] = useState('');
  const [all, setAll] = useState(false);
  const [stakes, setStakes] = useState(false);
  const [seen] = useState<string>(() => { try { return localStorage.getItem(SEEN) ?? ''; } catch { return ''; } });

  const load = () => pvpApi.get().then(l => {
    setList(l); setError('');
    // the newest result is remembered: next time only later ones are marked as new
    if (l.incoming[0]) { try { localStorage.setItem(SEEN, l.incoming[0].at); } catch { /* fine */ } }
  }).catch(e => setError(errText(e)));
  useEffect(() => { void load(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (who: number | 'rating', fn: () => Promise<PvpResult>) => {
    if (busy !== null) return;
    setBusy(who); setError(''); setStaking(null); setResult(null); haptic('medium');
    try { setMatch(await fn()); }
    catch (e) { setError(errText(e)); }
    finally { setBusy(null); }
  };
  // the match has been watched (or skipped): the result card, and the numbers on this screen are the new ones
  const finish = () => {
    const r = match;
    if (!r) return;
    setMatch(null); setResult(r);
    setList(l => (l ? { ...l, rating: r.rating, place: r.place, coins: r.coins, ...(r.rated ? { left: r.left } : { challenge_left: r.left }) } : l));
    haptic(r.won ? 'success' : 'light');
    if (r.stake && r.stake.coins > 0) flyCoins(r.stake.coins);
    onChanged?.();
    void load();
  };
  const rating = useCountUp(list ? list.rating : null);
  const fee = list?.stake_fee ?? 8;
  const n = Number(amount || 0);
  const cap = staking?.stake_max ?? 0;

  if (!list) {
    return error
      ? <p className="p7-note bad" role="alert">{error} <button type="button" className="p7-link" onClick={() => void load()}>Повторить</button></p>
      : <p className="p7-note">Ищем соперников…</p>;
  }
  const players = all ? list.players : list.players.slice(0, SHOWN);
  const noRivals = list.rivals === 0;

  return (
    <div className="p7-stack" aria-label="Против атлетов">
      {match && <MatchPortal><MatchReplay me={match.me} opp={match.opponent} events={match.events} kicker={match.rated ? 'Матч на рейтинг' : 'Вызов'} onClose={finish} /></MatchPortal>}
      {result && (
        <HutSheet title={result.won ? 'Победа!' : 'Поражение'} onClose={() => setResult(null)}>
          <div className={`p7-result ${result.won ? 'won' : 'lost'}`} aria-live="polite">
            <div className="p7-result-teams">
              <span><CrestOf c={result.me.crest} size={52} /><small>{result.me.name}</small></span>
              <b className="hk-num">{result.score[0]}:{result.score[1]}</b>
              <span><CrestOf c={result.opponent.crest} size={52} /><small>{result.opponent.name}</small></span>
            </div>
            {(result.ot || result.so) && <p className="p7-dim">{result.so ? 'Решили буллиты' : 'Решил овертайм'}</p>}
            {result.rated ? (
              <ul className="p7-result-sum">
                <li><span>Рейтинг</span><b className={`hk-num ${result.delta >= 0 ? 'plus' : 'minus'}`}>{result.delta > 0 ? '+' : ''}{result.delta}</b></li>
                <li><span>Теперь</span><b className="hk-num">{result.rating}</b></li>
                <li><span>Место в академии</span><b className="hk-num">{result.place}</b></li>
              </ul>
            ) : <p className="p7-dim">Это был вызов: рейтинг не меняется. {result.opponent.owner} увидит счёт, когда зайдёт в игру.</p>}
            {result.stake && <p className={`p7-result-stake ${result.stake.coins > 0 ? 'plus' : 'minus'}`}>Ставка {money(result.stake.amount)} ₳: {result.stake.coins > 0 ? `+${money(result.stake.coins)} ₳ (комиссия ${money(result.stake.fee)} ₳)` : `−${money(-result.stake.coins)} ₳`}</p>}
            <button type="button" className="p7-cta" onClick={() => setResult(null)}>Дальше</button>
          </div>
        </HutSheet>
      )}

      <section className="p7-card p7-rating" aria-label="Матч на рейтинг">
        <div className="p7-rating-top">
          <div><span className="p7-kick">Мой рейтинг</span><b className="p7-rating-num hk-num" aria-live="polite">{rating.shown === null ? list.rating : Math.round(rating.shown)}</b></div>
          <span className="p7-rating-place">Место <b className="hk-num">{list.place}</b> в академии</span>
        </div>
        <button type="button" className="p7-cta red" disabled={busy !== null || list.left <= 0 || noRivals} onClick={() => void run('rating', pvpApi.rating)}>
          <Swords size={20} aria-hidden="true" />{busy === 'rating' ? 'Ищем соперника…' : list.left <= 0 ? 'На сегодня всё' : 'Играть на рейтинг'}
        </button>
        <p className="p7-dim">
          {noRivals ? 'Пока нет других клубов. Позови друга в игру, и сыграете.'
            : list.left <= 0 ? `Сегодня сыграно ${list.daily} матчей из ${list.daily}. Завтра можно снова.`
              : `Соперника подберём по рейтингу. Победа +${list.win}, поражение −${list.loss}. Очки и место обновятся сразу после матча. Сегодня осталось матчей: ${list.left} из ${list.daily}.`}
        </p>
      </section>
      {error && <p className="p7-note bad" role="alert">{error}</p>}

      <section className="p7-card" aria-label="Вызвать атлета">
        <div className="p7-row-between"><b className="p7-h">Вызвать атлета</b><span className="p7-dim">осталось {list.challenge_left} из {list.challenges}</span></div>
        <p className="p7-dim">Атлет может быть не в сети: сыграет его сохранённый состав, а счёт он увидит позже. Рейтинг здесь не меняется.</p>
        {list.players.length === 0 && <p className="p7-dim">Пока нет других клубов.</p>}
        <ul className="p7-rivals">
          {players.map(p => {
            const off = busy !== null || list.challenge_left <= 0 || p.challenge_left <= 0;
            return (
              <li key={p.tg_id}>
                <span className="p7-rival-crest"><CrestOf c={p.crest} size={36} /></span>
                <span className="p7-rival-who"><b>{p.name}</b><small>{p.owner}{p.friend ? ' · друг' : ''} · рейтинг {p.rating}</small></span>
                {p.stake_max > 0 && (
                  <button type="button" className="p7-coin" disabled={off} aria-label={`Вызвать ${p.name} на ставку до ${p.stake_max} монет`}
                    onClick={() => { setAmount(String(Math.max(1, Math.floor(p.stake_max / 2)))); setStaking(p); }}><Coins size={18} aria-hidden="true" /></button>
                )}
                <button type="button" className="p7-call" disabled={off} onClick={() => void run(p.tg_id, () => pvpApi.challenge(p.tg_id))}>
                  {busy === p.tg_id ? 'Играем…' : p.challenge_left <= 0 ? 'Завтра' : 'Вызвать'}
                </button>
              </li>
            );
          })}
        </ul>
        {list.players.length > SHOWN && !all && <button type="button" className="p7-quiet" onClick={() => setAll(true)}>Показать всех: {list.players.length}</button>}
      </section>

      {list.incoming.length > 0 && (
        <section className="p7-card" aria-label="Тебя вызывали">
          <b className="p7-h">Тебя вызывали</b>
          <ul className="p7-incoming">
            {list.incoming.map(m => (
              <li key={m.id} className={m.won ? 'w' : 'l'}>
                <CrestOf c={m.crest} size={28} />
                <span><b>{m.club}</b><small>{m.rated ? 'матч на рейтинг' : 'вызов'}{m.at > seen ? ' · новое' : ''}</small></span>
                <b className="hk-num">{m.score[0]}:{m.score[1]}{m.ot ? ' ОТ' : ''}</b>
              </li>
            ))}
          </ul>
          <p className="p7-dim">Счёт с твоей стороны. Играл твой сохранённый состав; твой рейтинг от этих матчей не меняется.</p>
        </section>
      )}

      <button type="button" className="p7-rowbtn" onClick={() => setStakes(true)}>
        <Coins size={18} aria-hidden="true" />
        <span><b>Ставки в вызове</b><small>{list.settings.stake_max > 0 ? `Принимаю до ${money(list.settings.stake_max)} ₳` : 'Выключены: меня вызывают без монет'}</small></span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>

      {stakes && (
        <HutSheet title="Ставки в вызове" onClose={() => setStakes(false)}>
          <div className="p7-sheet">
            <StakeSettings value={list.settings.stake_max} onSaved={v => setList(l => (l ? { ...l, settings: { stake_max: v } } : l))} />
            {list.stake_log.length > 0 && (
              <>
                <b className="p7-h">Матчи на ставку</b>
                <ul className="hm6c-recent">
                  {list.stake_log.map(s => (
                    <li key={s.id} className={s.won ? 'w' : 'l'}>
                      <span>{s.mine ? 'Ты вызвал' : 'Тебя вызвал'}: {s.club}</span>
                      <b className="hk-num">{s.coins > 0 ? '+' : '−'}{money(Math.abs(s.coins))} ₳</b>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </HutSheet>
      )}

      {staking && (
        <HutSheet title="Вызов на ставку" onClose={() => setStaking(null)}>
          <div className="hm6c-stakesheet">
            <p className="hm6c-stakesheet-who"><CrestOf c={staking.crest} size={40} /><span><b>{staking.name}</b><small>{staking.owner} · принимает ставки до {money(cap)} ₳</small></span></p>
            <div className="hm6c-stakein">
              <label htmlFor="hm6c-duel-stake">Твоя ставка, ₳</label>
              <input id="hm6c-duel-stake" inputMode="numeric" pattern="[0-9]*" placeholder="0" value={amount} onChange={e => setAmount(onlyDigits(e.target.value))} />
              <div className="hm6c-chips" role="group" aria-label="Быстрый выбор ставки">
                {[0.25, 0.5, 1].map(k => { const v = Math.max(1, Math.floor(cap * k)); return <button key={k} type="button" aria-pressed={n === v} onClick={() => setAmount(String(v))}>{k === 1 ? `Максимум ${money(v)}` : money(v)}</button>; })}
              </div>
              <small className={n > cap ? 'bad' : undefined}>{n > cap ? `Не больше ${money(cap)} ₳: столько разрешил владелец клуба, и столько есть у обоих` : `У тебя ${money(list.coins)} ₳`}</small>
            </div>
            <ul className="hm6c-stakesheet-sum">
              <li><span>Ставит каждый</span><b className="hk-num">{money(n)} ₳</b></li>
              <li><span>Победа</span><b className="hk-num plus">+{money(n - Math.round(n * fee / 100))} ₳</b></li>
              <li><span>Поражение</span><b className="hk-num minus">−{money(n)} ₳</b></li>
              <li><span>Комиссия с выигрыша</span><b className="hk-num">{fee}%</b></li>
            </ul>
            <button type="button" className="hm6c-go" disabled={n <= 0 || n > cap} onClick={() => void run(staking.tg_id, () => pvpApi.challenge(staking.tg_id, n))}>Вызвать на ставку <small>{money(n)} ₳ · рейтинг не меняется</small></button>
            <p className="hm6c-note">Ничьих нет: если счёт равный, решает овертайм. Монеты списываются и выплачиваются сразу после матча.</p>
          </div>
        </HutSheet>
      )}
    </div>
  );
}

// the old name, for anything that still imports it
export const DuelPanel = PvpPanel;
