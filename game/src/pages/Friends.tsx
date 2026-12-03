import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Gift, Search, Swords, UserMinus, UserPlus, X } from 'lucide-react';
import { api, type FriendBrief, type FriendlyPreview, type FriendsOverview } from '../api/client';
import Icon from '../components/Icon';
import './social.css';

const CASES: Record<string, string> = { ice: 'ICE', power: 'POWER', legend: 'LEGEND' };
type Found = Awaited<ReturnType<typeof api.friendSearch>>['items'][number];

function Person({ p, children }: { p: FriendBrief; children?: React.ReactNode }) {
  const initials = p.name.split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase();
  return <li className="sf-person">
    <span className="sf-ava">{p.photo ? <img src={p.photo} alt="" /> : initials}</span>
    <span className="sf-name"><b>{p.name}</b><small>{p.username ? `@${p.username}` : p.rank || 'Атлет ASA'}</small></span>
    <span className="sf-actions">{children}</span>
  </li>;
}

export default function Friends() {
  const navigate = useNavigate();
  const [data, setData] = useState<FriendsOverview | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Found[] | null>(null);
  const [giftFor, setGiftFor] = useState<FriendBrief | null>(null);
  const [notice, setNotice] = useState('');
  const [match, setMatch] = useState<{ friend: FriendBrief; view: FriendlyPreview | null; result: { score: [number, number]; ot: boolean; won: boolean } | null } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.friends().then(setData).catch(e => setError(e instanceof Error ? e.message : 'Не удалось загрузить'));
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (q.trim().replace('@', '').length < 2) { setFound(null); return; }
    const t = setTimeout(() => api.friendSearch(q).then(r => setFound(r.items)).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q]);

  async function act(job: () => Promise<unknown>, done?: string) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try { await job(); if (done) setNotice(done); await load(); if (q) setFound((await api.friendSearch(q)).items); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не получилось'); }
    finally { setBusy(false); }
  }

  async function openMatch(friend: FriendBrief) {
    setError(''); setMatch({ friend, view: null, result: null });
    try { setMatch({ friend, view: await api.friendlyPreview(friend.tg_id), result: null }); }
    catch (e) { setMatch(null); setError(e instanceof Error ? e.message : 'Не удалось открыть матч'); }
  }
  async function playMatch() {
    if (!match || busy) return;
    setBusy(true); setError('');
    try { const r = await api.friendlyPlay(match.friend.tg_id); setMatch({ friend: match.friend, view: r, result: { score: r.score, ot: r.ot, won: r.won } }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Матч не состоялся'); }
    finally { setBusy(false); }
  }

  return <div className="sf-page fade-in">
    <header className="sf-head"><button type="button" className="sf-back" aria-label="Назад" onClick={() => navigate(-1)}><Icon name="chevron" size={16} detail="lite" style={{ transform: 'rotate(180deg)' }} /></button><h1>Друзья</h1></header>
    <label className="sf-search"><Search size={17} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Найти по нику или имени" aria-label="Поиск атлета" /></label>
    {notice && <p className="sf-notice" role="status">{notice}</p>}
    {error && <p className="state-error" role="alert">{error}</p>}

    {found && <section className="sf-block"><h2>Результаты</h2>
      {found.length === 0 ? <p className="sf-muted">Никого не нашли. Проверь написание ника.</p> : <ul>{found.map(p => <Person key={p.tg_id} p={p}>
        {p.relation === 'friend' ? <small className="sf-muted">друг</small>
          : p.relation === 'outgoing' ? <small className="sf-muted">заявка отправлена</small>
          : p.relation === 'incoming' ? <button type="button" disabled={busy} onClick={() => act(() => api.friendAccept(p.tg_id), `${p.name} теперь в друзьях`)}><Check size={15} />Принять</button>
          : <button type="button" disabled={busy} onClick={() => act(() => api.friendRequest(p.tg_id), 'Заявка отправлена')}><UserPlus size={15} />Добавить</button>}
      </Person>)}</ul>}
    </section>}

    {data && data.incoming.length > 0 && <section className="sf-block"><h2>Заявки в друзья ({data.incoming.length})</h2>
      <ul>{data.incoming.map(p => <Person key={p.tg_id} p={p}>
        <button type="button" disabled={busy} onClick={() => act(() => api.friendAccept(p.tg_id), `${p.name} теперь в друзьях`)}><Check size={15} />Принять</button>
        <button type="button" className="ghost" aria-label={`Отклонить ${p.name}`} disabled={busy} onClick={() => act(() => api.friendRemove(p.tg_id))}><X size={15} /></button>
      </Person>)}</ul></section>}

    <section className="sf-block"><h2>Мои друзья{data ? ` (${data.friends.length})` : ''}</h2>
      {!data ? <p className="sf-muted">Загрузка…</p> : data.friends.length === 0
        ? <p className="sf-muted">Пока никого. Найди друга по нику выше и отправь заявку.</p>
        : <ul>{data.friends.map(p => <Person key={p.tg_id} p={p}>
            <button type="button" disabled={busy} onClick={() => void openMatch(p)}><Swords size={15} />Матч</button>
            <button type="button" disabled={busy} onClick={() => { setGiftFor(p); setError(''); }}><Gift size={15} />Подарить</button>
            <button type="button" className="ghost" aria-label={`Удалить ${p.name} из друзей`} disabled={busy} onClick={() => { if (window.confirm(`Удалить ${p.name} из друзей?`)) void act(() => api.friendRemove(p.tg_id)); }}><UserMinus size={15} /></button>
          </Person>)}</ul>}
    </section>

    {data && data.outgoing.length > 0 && <section className="sf-block"><h2>Ждут ответа</h2>
      <ul>{data.outgoing.map(p => <Person key={p.tg_id} p={p}><button type="button" className="ghost" disabled={busy} onClick={() => act(() => api.friendRemove(p.tg_id))}>Отменить</button></Person>)}</ul></section>}

    {match && <div className="sf-sheet" role="dialog" aria-modal="true" aria-label={`Матч с ${match.friend.name}`}>
      <div className="sf-sheet-box">
        <header><h3>Товарищеский матч</h3><button type="button" className="sf-back" aria-label="Закрыть" onClick={() => setMatch(null)}><X size={16} /></button></header>
        {!match.view ? <p className="sf-muted">Загрузка…</p> : <>
          <p className="sf-muted">{match.view.me.name} против {match.view.friend.name}. Без энергии, монет и рейтинга: просто сравнить клубы.</p>
          <table className="sf-versus"><thead><tr><th /><th>{match.view.me.name}</th><th>{match.view.friend.name}</th></tr></thead><tbody>
            {([['attack', 'Атака'], ['defense', 'Защита'], ['goalie', 'Вратарь']] as const).map(([k, t]) => <tr key={k}><th scope="row">{t}</th><td>{match.view!.me.strength[k]}</td><td>{match.view!.friend.strength[k]}</td></tr>)}
          </tbody></table>
          {match.result && <p className={`sf-score ${match.result.won ? 'win' : 'loss'}`} role="status">{match.result.won ? 'Победа' : 'Поражение'} {match.result.score[0]}:{match.result.score[1]}{match.result.ot ? ' (ОТ)' : ''}</p>}
          <button type="button" className="sf-play" disabled={busy || match.view.left <= 0} onClick={() => void playMatch()}>{busy ? 'Играем…' : match.result ? 'Реванш' : 'Играть'}</button>
          <p className="sf-muted">Сегодня осталось матчей: {match.view.left} из 5.</p>
        </>}
        {error && <p className="state-error" role="alert">{error}</p>}
      </div>
    </div>}

    {giftFor && data && <div className="sf-sheet" role="dialog" aria-modal="true" aria-label={`Подарок для ${giftFor.name}`}>
      <div className="sf-sheet-box">
        <header><h3>Подарок для {giftFor.name}</h3><button type="button" className="sf-back" aria-label="Закрыть" onClick={() => setGiftFor(null)}><X size={16} /></button></header>
        <p className="sf-muted">Кейс из твоего запаса уйдёт другу. Один подарок в день.</p>
        {!data.gift.can_send && <p className="state-error">Сегодня подарок уже отправлен. Следующий можно завтра.</p>}
        <ul className="sf-cases">{Object.keys(CASES).map(k => <li key={k}><span><b>{CASES[k]} кейс</b><small>в запасе: {data.gift.cases[k] ?? 0}</small></span>
          <button type="button" disabled={busy || !data.gift.can_send || !(data.gift.cases[k] > 0)} onClick={() => act(async () => { await api.friendGift(giftFor.tg_id, k); setGiftFor(null); }, `Подарок отправлен: ${giftFor.name} получил ${CASES[k]} кейс`)}>Подарить</button></li>)}</ul>
        <p className="sf-muted">Нет кейса? Его можно купить в магазине за монеты.</p>
      </div>
    </div>}
  </div>;
}
