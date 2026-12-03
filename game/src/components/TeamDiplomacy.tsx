import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Handshake, RefreshCw, Send, ShieldOff, Swords, Undo2, X } from 'lucide-react';
import { diplomacy, type DiplomacyOverview, type RelationAction, type RelationKind, type TeamRelation } from '../api/diplomacy';
import './TeamDiplomacy.css';

const labels: Record<TeamRelation['status'], string> = {
  pending: 'Ожидает ответа', allied: 'Союз заключён', completed: 'Матч завершён',
  declined: 'Предложение отклонено', withdrawn: 'Предложение отозвано', revoked: 'Союз расторгнут',
};
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Не удалось выполнить действие';

export default function TeamDiplomacy({ onBattles }: { onBattles: () => void }) {
  const [data, setData] = useState<DiplomacyOverview | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState('');
  const [kind, setKind] = useState<RelationKind>('alliance');
  const [confirmation, setConfirmation] = useState<{ row: TeamRelation; action: RelationAction } | null>(null);
  const inFlight = useRef(false);
  const requestNumber = useRef(0);

  async function load() {
    const serial = ++requestNumber.current;
    setLoading(true);
    try {
      const next = await diplomacy.overview();
      if (serial === requestNumber.current) setData(next);
    } catch (e) {
      if (serial === requestNumber.current) setError(errorText(e));
    } finally {
      if (serial === requestNumber.current) setLoading(false);
    }
  }
  useEffect(() => { void load(); return () => { requestNumber.current++; }; }, []);

  async function mutate(operation: () => Promise<unknown>, success: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError(''); setMessage('');
    try { await operation(); setMessage(success); setConfirmation(null); }
    catch (e) { setError(errorText(e)); setConfirmation(null); }
    finally { await load(); inFlight.current = false; setBusy(false); }
  }
  function act(row: TeamRelation, action: RelationAction, confirmed = false) {
    if (!confirmed && (action === 'revoke' || (action === 'accept' && row.kind === 'war'))) {
      setConfirmation({ row, action }); return;
    }
    const success = action === 'accept' ? (row.kind === 'war' ? 'Матч завершён. Результат сохранён в истории битв.' : 'Союз заключён обеими командами.')
      : action === 'revoke' ? 'Союз расторгнут.' : action === 'withdraw' ? 'Предложение отозвано.' : 'Предложение отклонено.';
    void mutate(() => diplomacy.act(row, action, confirmed), success);
  }

  const teamName = (id: number) => data?.teams.find(t => t.id === id)?.name ?? 'Команда';
  const opponent = (r: TeamRelation) => r.club_low_id === data?.club_id ? r.club_high_id : r.club_low_id;
  const available = data?.teams.filter(t => !data.relations.some(r => opponent(r) === t.id && ['pending', 'allied'].includes(r.status))) ?? [];
  const ordered = [...(data?.relations ?? [])].sort((a, b) => {
    const priority = (r: TeamRelation) => r.status === 'pending' ? 0 : r.status === 'allied' ? 1 : 2;
    return priority(a) - priority(b);
  });
  const disabled = busy || loading;

  return <section className="team-diplomacy" aria-labelledby="diplomacy-heading" aria-busy={disabled}>
    <header className="team-diplomacy-heading">
      <h2 id="diplomacy-heading"><Handshake size={21} /> Дипломатия</h2>
      <button type="button" className="team-icon-button" title="Обновить отношения" aria-label="Обновить отношения"
        disabled={disabled} onClick={() => { setError(''); void load(); }}><RefreshCw size={18} /></button>
    </header>
    {error && <div role="alert" className="error-box">{error}</div>}
    {message && <p role="status" className="team-diplomacy-success">{message}</p>}
    {loading && !data && <p role="status">Загружаем отношения команд...</p>}
    {data && <>
      <div className="team-diplomacy-summary">
        <span><Handshake size={16} /> Союзы: {data.relations.filter(r => r.status === 'allied').length}</span>
        <span><Send size={16} /> Входящие: {data.relations.filter(r => r.status === 'pending' && r.proposer_id !== data.club_id).length}</span>
      </div>
      {!data.is_owner && <p className="team-diplomacy-note">Решения принимает владелец команды.</p>}
      {data.is_owner && <form className="team-diplomacy-offer" onSubmit={event => {
        event.preventDefault();
        const id = Number(target);
        if (!available.some(t => t.id === id)) return;
        const previous = data.relations.find(r => opponent(r) === id);
        void mutate(() => diplomacy.offer(id, kind, previous?.version ?? 0), 'Предложение отправлено владельцу команды.');
      }}>
        <label htmlFor="diplomacy-target">Команда-соперник</label>
        <select id="diplomacy-target" value={target} disabled={disabled} onChange={e => setTarget(e.target.value)} required>
          <option value="">Выберите команду</option>
          {available.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <fieldset disabled={disabled}>
          <legend>Предложение</legend>
          <label><input type="radio" name="relation-kind" checked={kind === 'alliance'} onChange={() => setKind('alliance')} /><Handshake size={17} /> Союз</label>
          <label><input type="radio" name="relation-kind" checked={kind === 'war'} onChange={() => setKind('war')} /><Swords size={17} /> Вызов на войну</label>
        </fieldset>
        {kind === 'war' && <p className="team-diplomacy-note">Один клубный матч после согласия соперника. Серверная симуляция по OVR, без ставок, наград и потери активов.</p>}
        <button type="submit" className="btn btn-cyan" disabled={disabled || !available.some(t => t.id === Number(target))}>
          <Send size={16} /> Отправить предложение
        </button>
        {!available.length && <p className="team-diplomacy-note">Нет команд для нового предложения.</p>}
      </form>}
      <div className="team-diplomacy-relations">
        {!ordered.length && <p className="team-diplomacy-note">Союзов и вызовов пока нет.</p>}
        {ordered.map(row => <article className="team-diplomacy-relation" key={row.id}>
          <div className="team-diplomacy-row">
            {row.kind === 'alliance' ? <Handshake size={22} /> : <Swords size={22} />}
            <div className="team-diplomacy-copy">
              <h3>{teamName(opponent(row))}</h3>
              <p>{row.kind === 'alliance' ? 'Союз' : 'Вызов на войну'} · {labels[row.status]}</p>
              {row.status === 'pending' && <p>{row.proposer_id === data.club_id ? 'Исходящее предложение' : 'Входящее предложение'}</p>}
            </div>
          </div>
          {row.match && <p className="team-diplomacy-score">Счёт {row.match.club_a_id === data.club_id ? row.match.score_a : row.match.score_b}:{row.match.club_a_id === data.club_id ? row.match.score_b : row.match.score_a} · матч №{row.match.id}</p>}
          {data.is_owner && <div className="team-diplomacy-actions">
            {row.status === 'pending' && row.proposer_id !== data.club_id && <>
              <button className="btn btn-cyan" disabled={disabled} onClick={() => act(row, 'accept')}><Check size={16} /> Принять</button>
              <button className="btn btn-ghost" disabled={disabled} onClick={() => act(row, 'decline')}><X size={16} /> Отклонить</button>
            </>}
            {row.status === 'pending' && row.proposer_id === data.club_id && <button className="btn btn-ghost" disabled={disabled} onClick={() => act(row, 'withdraw')}><Undo2 size={16} /> Отозвать</button>}
            {row.status === 'allied' && <button className="btn btn-ghost" disabled={disabled} onClick={() => act(row, 'revoke')}><ShieldOff size={16} /> Расторгнуть союз</button>}
          </div>}
          {confirmation?.row.id === row.id && <div className="team-diplomacy-confirm" role="group" aria-label="Подтверждение действия">
            <p>{confirmation.action === 'revoke' ? `Расторгнуть союз с «${teamName(opponent(row))}»?` : `Принять вызов «${teamName(opponent(row))}» и провести клубный матч?`}</p>
            <div className="team-diplomacy-actions">
              <button className="btn btn-cyan" disabled={disabled} onClick={() => act(confirmation.row, confirmation.action, true)}><Check size={16} /> Подтвердить</button>
              <button className="btn btn-ghost" disabled={disabled} onClick={() => setConfirmation(null)}><X size={16} /> Отмена</button>
            </div>
          </div>}
        </article>)}
      </div>
    </>}
    <button className="btn btn-ghost team-diplomacy-battles" onClick={onBattles}><Swords size={18} /> Клубные матчи и битвы <ArrowRight size={17} /></button>
  </section>;
}
