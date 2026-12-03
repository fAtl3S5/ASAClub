import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import Icon from '../Icon';
import { emitCoinBurst, useAnimatedNumber } from './shopFx';
import { charityApi, CharityError, type CampaignSettings, type CampaignStatus, type CharityAccess, type CharityCampaign, type CharityCommand, type CharityEntry, type CharityPage, type CharityState } from '../../api/charity';
import './CharitySection.css';

const money = (n: number) => `${n.toLocaleString('ru-RU')} ₽`;
const count = (n: number) => n.toLocaleString('ru-RU');
const statuses: Record<CampaignStatus, string> = { draft: 'Черновик', active: 'Принимает взносы', closed: 'Закрыта' };
const actions: Record<string, string> = { create: 'Создание', update: 'Изменение условий', contribute: 'Взнос монет', payment: 'Подтверждение перевода' };
const errorText = (e: unknown) => e instanceof Error ? e.message : 'Не удалось загрузить данные';
const settings = (c: CharityCampaign): CampaignSettings => ({ title: c.title, description: c.description, status: c.status,
  budget_rub: c.budget_rub, cap_rub: c.cap_rub, rub_per_coin: c.rub_per_coin });

function Entries({ source, revision }: { source: 'mine' | 'audit' | number; revision: number }) {
  const [page, setPage] = useState<CharityPage>({ items: [], next_cursor: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const serial = useRef(0);
  const load = useCallback(async (before?: number) => {
    const id = ++serial.current;
    setLoading(true); setError('');
    try {
      const result = await charityApi.entries(source, before);
      if (id === serial.current) setPage(p => ({ ...result, items: before ? [...p.items, ...result.items] : result.items }));
    } catch (e) { if (id === serial.current) setError(errorText(e)); }
    finally { if (id === serial.current) setLoading(false); }
  }, [source]);
  useEffect(() => { void load(); return () => { serial.current++; }; }, [load, revision]);
  return <div className="charity-entries" aria-busy={loading}>
    {error && <div role="alert"><p>{error}</p><button type="button" onClick={() => void load()}><RefreshCw size={15} strokeWidth={1.9} /> Повторить загрузку</button></div>}
    {!loading && !error && !page.items.length && <p className="charity-muted">Записей пока нет.</p>}
    {page.items.map((entry: CharityEntry) => <article className="charity-entry" key={entry.id}>
      <strong>{actions[entry.action]} · инициатива №{entry.campaign_id}</strong>
      <p>{entry.coins > 0 && <>{count(entry.coins)} монет · </>}{entry.amount_rub > 0 && money(entry.amount_rub)}</p>
      <small>{new Date(entry.created_at).toLocaleString('ru-RU')}{entry.user_id !== undefined && ` · пользователь ${entry.user_id}`}</small>
      {entry.proof_url?.startsWith('https://') && <a href={entry.proof_url} target="_blank" rel="noopener noreferrer"><Icon name="arrow" size={15} style={{ transform: 'rotate(-45deg)' }} /> Подтверждение перевода</a>}
      {source === 'audit' && entry.result && <details><summary>Зафиксированные условия</summary>
        <p>{entry.result.campaign.title}</p><p className="charity-description">{entry.result.campaign.description}</p>
        <p>Бюджет {money(entry.result.campaign.budget_rub)} · лимит {money(entry.result.campaign.cap_rub)}</p>
        <p>1 монета = {money(entry.result.campaign.rub_per_coin)} резерва · {statuses[entry.result.campaign.status]}</p>
        <p>Резерв {money(entry.result.campaign.reserved_rub)} · переведено {money(entry.result.campaign.paid_rub)}</p>
      </details>}
    </article>)}
    {loading && <p role="status">Загрузка записей...</p>}
    {page.next_cursor && <button disabled={loading} onClick={() => void load(page.next_cursor!)}><Icon name="chevron" size={15} style={{ transform: 'rotate(90deg)' }} /> Ещё записи</button>}
  </div>;
}

function Balance({ coins }: { coins: number }) {
  const shown = useAnimatedNumber(coins);
  return <div className="charity-balance"><Icon name="wallet" size={18} tone="gold" /><span>Ваш баланс: <strong>{count(shown ?? coins)} монет</strong></span></div>;
}

function CampaignEditor({ campaign, disabled, onSubmit, onClose }: {
  campaign: CharityCampaign | null; disabled: boolean; onSubmit: (command: CharityCommand) => void; onClose: () => void;
}) {
  const [form, setForm] = useState<CampaignSettings>(campaign ? settings(campaign)
    : { title: '', description: '', budget_rub: 0, cap_rub: 0, rub_per_coin: 0, status: 'draft' });
  const funded = !!campaign?.coins_total;
  return <form className="charity-editor" onSubmit={e => {
    e.preventDefault();
    const request_id = crypto.randomUUID();
    onSubmit(campaign ? { action: 'update', campaign_id: campaign.id, body: { ...form, request_id, expected_version: campaign.version } }
      : { action: 'create', body: { ...form, request_id } });
  }}>
    <h3>{campaign ? 'Условия инициативы' : 'Новая инициатива'}</h3>
    <fieldset disabled={disabled}>
      <label>Название<input required minLength={2} maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
      <label>Описание и получатель помощи<textarea required minLength={5} maxLength={3000} rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
      <div className="charity-fields">
        <label>Бюджет ASA, ₽<input type="number" required min={funded ? campaign!.budget_rub : 0} max={1_000_000_000} step={1} value={form.budget_rub} onChange={e => setForm({ ...form, budget_rub: Number(e.target.value) })} /></label>
        <label>Лимит резерва, ₽<input type="number" required min={funded ? campaign!.cap_rub : 0} max={form.budget_rub} step={1} value={form.cap_rub} onChange={e => setForm({ ...form, cap_rub: Number(e.target.value) })} /></label>
        <label>Рублей бюджета за 1 монету<input type="number" required min={form.status === 'active' ? 1 : 0} max={1_000_000} step={1} disabled={funded} value={form.rub_per_coin} onChange={e => setForm({ ...form, rub_per_coin: Number(e.target.value) })} /></label>
        <label htmlFor="charity-campaign-status">Статус<select id="charity-campaign-status" aria-label="Статус" value={form.status} onChange={e => setForm({ ...form, status: e.target.value as CampaignStatus })}>
          {!funded && campaign?.status !== 'closed' && <option value="draft">Черновик</option>}
          {campaign?.status !== 'closed' && <option value="active">Принимает взносы</option>}
          <option value="closed">Закрыта</option>
        </select></label>
      </div>
      {funded && <p className="charity-muted">Курс зафиксирован первым взносом. Бюджет и лимит можно только увеличить.</p>}
      <div className="charity-actions"><button className="charity-primary" type="submit"><Icon name="tick" size={15} /> {campaign ? 'Сохранить условия' : 'Создать инициативу'}</button>
        <button type="button" onClick={onClose}><Icon name="close" size={15} /> Отмена</button></div>
    </fieldset>
  </form>;
}

function CampaignCard({ campaign: c, isAdmin, balance, disabled, revision, onConfirm, onEdit }: {
  campaign: CharityCampaign; isAdmin: boolean; balance: number; disabled: boolean; revision: number;
  onConfirm: (command: CharityCommand, title: string, description: string) => void; onEdit: () => void;
}) {
  const [coins, setCoins] = useState('');
  const [proofs, setProofs] = useState(false);
  const [payment, setPayment] = useState(false);
  const [amount, setAmount] = useState('');
  const [proof, setProof] = useState('');
  // A new version means the campaign changed (our own contribution/payment included): drop the typed amounts
  // so a stale, already-submitted payment form cannot be sent again as a second record.
  useEffect(() => { setCoins(''); setPayment(false); setAmount(''); setProof(''); }, [c.version]);
  const maxCoins = Math.min(1_000_000, c.coins_available, Math.floor(balance));
  const share = Math.max(0, Math.min(1, c.reserved_rub / Math.max(1, c.cap_rub)));
  const quick = [10, 50, 100].filter(n => n < maxCoins);
  return <article className={`charity-campaign is-${c.status}`} data-campaign={c.id}>
    <header><span className="charity-plate hr-row-icon" aria-hidden="true"><Icon name="heart" size={22} tone="coral" /></span><div><h3>{c.title}</h3><span className={`charity-status charity-status-${c.status}`}>{statuses[c.status]}</span></div></header>
    <p className="charity-description">{c.description}</p>
    <div className="charity-meter-head"><strong>{money(c.reserved_rub)}</strong><span>из {money(c.cap_rub)} · {Math.round(share * 100)}%</span></div>
    <div className="charity-meter" role="progressbar" aria-label={`Резерв инициативы ${c.title}`} aria-valuemin={0} aria-valuemax={Math.max(1, c.cap_rub)} aria-valuenow={c.reserved_rub}><i style={{ transform: `scaleX(${share})` }} /></div>
    <dl className="charity-totals">
      <div><dt>Бюджет ASA</dt><dd>{money(c.budget_rub)}</dd></div>
      <div><dt>Лимит резерва</dt><dd>{money(c.cap_rub)}</dd></div>
      <div><dt>Зарезервировано</dt><dd>{money(c.reserved_rub)}</dd></div>
      <div><dt>Переведено*</dt><dd>{money(c.paid_rub)}</dd></div>
    </dl>
    <p className="charity-muted charity-note">{c.rub_per_coin > 0 ? `1 монета = ${money(c.rub_per_coin)} резерва бюджета ASA.` : 'Курс ещё не задан.'} Резерв ещё не переведён получателю; *переведено — сумма, подтверждённая администратором документами.</p>
    {c.status === 'active' && c.coins_available > 0 && <form className="charity-donate" onSubmit={e => {
      e.preventDefault();
      const n = Number(coins);
      onConfirm({ action: 'contribute', campaign_id: c.id, body: { coins: n, expected_version: c.version, request_id: crypto.randomUUID() } },
        'Подтвердить взнос', `Будет списано ${count(n)} виртуальных монет. ASA зарезервирует ${money(n * c.rub_per_coin)} из своего бюджета для «${c.title}». Это не денежный перевод.`);
    }}>
      {quick.length > 0 && <div className="charity-quick" role="group" aria-label="Быстрый выбор взноса">{quick.map(n => <button type="button" key={n} aria-pressed={coins === String(n)} disabled={disabled} onClick={() => setCoins(String(n))}><Icon name="coin" size={13} tone="gold" />{n}</button>)}<button type="button" aria-pressed={coins === String(maxCoins)} disabled={disabled} onClick={() => setCoins(String(maxCoins))}>Макс</button></div>}
      <label>Взнос, монет<input type="number" inputMode="numeric" required min={1} max={maxCoins} step={1} value={coins} disabled={disabled || maxCoins < 1} onChange={e => setCoins(e.target.value)} /></label>
      <button type="submit" className="charity-primary" disabled={disabled || maxCoins < 1 || !coins}><Icon name="heart" size={16} tone="coral" /> Поддержать</button>
      {maxCoins < 1 && <p className="charity-muted">Недостаточно монет.</p>}
    </form>}
    {c.status === 'active' && c.coins_available === 0 && <p>Доступный лимит резерва исчерпан.</p>}
    <button type="button" className="charity-text-button" onClick={() => setProofs(v => !v)} aria-expanded={proofs}><Icon name="routine" size={15} /> Подтверждения переводов</button>
    {proofs && <Entries source={c.id} revision={revision} />}
    {isAdmin && <div className="charity-admin-actions">
      <button type="button" disabled={disabled} onClick={onEdit}><Icon name="gear" size={15} /> Настроить</button>
      {c.status !== 'closed' && <button type="button" disabled={disabled} onClick={() => onConfirm({ action: 'update', campaign_id: c.id,
        body: { ...settings(c), status: 'closed', expected_version: c.version, request_id: crypto.randomUUID() } }, 'Закрыть инициативу', 'Новые взносы прекратятся. Резерв и история сохранятся; записать выполненный перевод можно будет и после закрытия.')}><Icon name="close" size={15} /> Закрыть</button>}
      <button type="button" disabled={disabled || c.paid_rub >= c.reserved_rub} onClick={() => setPayment(v => !v)} aria-expanded={payment}><Icon name="tick" size={15} /> Записать перевод</button>
    </div>}
    {isAdmin && payment && <form className="charity-payment" onSubmit={e => {
      e.preventDefault();
      onConfirm({ action: 'payment', campaign_id: c.id, body: { amount_rub: Number(amount), proof_url: proof.trim(), expected_version: c.version, request_id: crypto.randomUUID() } },
        'Подтвердить выполненный перевод', `Записать перевод ${money(Number(amount))} по предоставленному документу? Эта запись не отправляет деньги и не может быть удалена из журнала.`);
    }}>
      <label>Фактически переведено, ₽<input type="number" required min={1} max={c.reserved_rub - c.paid_rub} step={1} value={amount} disabled={disabled} onChange={e => setAmount(e.target.value)} /></label>
      <label>HTTPS-ссылка на подтверждение<input type="url" required pattern="https://.*" maxLength={2048} value={proof} disabled={disabled} onChange={e => setProof(e.target.value)} /></label>
      <p className="charity-muted">Не размещайте персональные и платёжные реквизиты в публичном документе.</p>
      <button type="submit" disabled={disabled} className="charity-primary"><Icon name="tick" size={15} /> Подтвердить документом</button>
    </form>}
  </article>;
}

export default function CharitySection({ onChanged }: { onChanged?: () => void }) {
  const [access, setAccess] = useState<CharityAccess | null>(null);
  const [state, setState] = useState<CharityState | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<'initiatives' | 'mine' | 'audit'>('initiatives');
  const [editor, setEditor] = useState<CharityCampaign | 'new' | null>(null);
  const [confirmation, setConfirmation] = useState<{ command: CharityCommand; title: string; description: string } | null>(null);
  const [pending, setPending] = useState<CharityCommand | null>(null);
  const pendingRef = useRef<CharityCommand | null>(null);
  const flight = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const serial = useRef(0);
  const hydratedUser = useRef<number | null>(null);

  const load = useCallback(async () => {
    const id = ++serial.current;
    setLoading(true);
    try {
      const [rights, result] = await Promise.all([charityApi.access(), charityApi.list()]);
      if (id !== serial.current) return;
      setAccess(rights); setState(result);
      setEditor(current => current && current !== 'new' ? result.campaigns.find(c => c.id === current.id) ?? null : current);
      if (hydratedUser.current !== rights.user_id) {
        hydratedUser.current = rights.user_id;
        pendingRef.current = null; setPending(null); setConfirmation(null); setEditor(null); setView('initiatives');
        try {
          const stored = sessionStorage.getItem(`asa-charity-pending-${rights.user_id}`);
          const command: CharityCommand | null = stored ? JSON.parse(stored) : null;
          if (command?.body?.request_id && ['create', 'update', 'contribute', 'payment'].includes(command.action)) {
            pendingRef.current = command; setPending(command);
          }
        } catch { /* Storage is optional; current-page retries still keep their UUID. */ }
      }
    } catch (e) { if (id === serial.current) setError(errorText(e)); }
    finally { if (id === serial.current) setLoading(false); }
  }, []);
  useEffect(() => { void load(); return () => { serial.current++; }; }, [load]);
  useEffect(() => {
    if (confirmation && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!confirmation && dialog.current?.open) dialog.current.close();
  }, [confirmation]);

  function remember(command: CharityCommand | null) {
    pendingRef.current = command; setPending(command);
    if (access) try {
      const key = `asa-charity-pending-${access.user_id}`;
      if (command) sessionStorage.setItem(key, JSON.stringify(command)); else sessionStorage.removeItem(key);
    } catch { /* unavailable storage */ }
  }

  async function perform(command: CharityCommand) {
    if (flight.current || !access || (pendingRef.current && pendingRef.current.body.request_id !== command.body.request_id)) return;
    flight.current = true; setBusy(true); setError(''); setMessage(''); remember(command);
    let changed = false;
    try {
      const result = await charityApi.mutate(command);
      remember(null); setConfirmation(null); setEditor(null); setRevision(v => v + 1); changed = true;
      if (command.action === 'contribute') emitCoinBurst(() => document.querySelector(`[data-campaign="${command.campaign_id}"] .charity-donate .charity-primary`));
      setMessage(command.action === 'contribute' ? `Списано ${count(result.coins_spent)} монет. В бюджете ASA зарезервировано ${money(result.amount_rub)}.`
        : command.action === 'payment' ? 'Запись о выполненном переводе и подтверждение сохранены.' : 'Условия инициативы сохранены.');
    } catch (e) {
      setError(errorText(e)); setConfirmation(null);
      if (e instanceof CharityError && e.status >= 400 && e.status < 500) remember(null);
    } finally {
      await load(); flight.current = false; setBusy(false);
    }
    if (changed) onChanged?.();
  }

  const disabled = busy || loading || pending !== null;
  return <section className="charity-section" aria-labelledby="charity-heading">
    <header className="charity-heading"><h2 id="charity-heading"><Icon name="handshake" size={20} tone="coral" /> Благотворительность</h2>
      <button className="charity-icon" title="Обновить инициативы" aria-label="Обновить инициативы" disabled={busy || loading} onClick={() => { setError(''); void load(); }}><RefreshCw size={16} strokeWidth={1.9} /></button></header>
    <p className="charity-intro">Монеты ASA виртуальные и не являются деньгами: взнос направляет часть заранее выделенного бюджета ASA выбранной инициативе.</p>
    {error && <div className="charity-error" role="alert">{error}</div>}
    {message && <p className="charity-success" role="status">{message}</p>}
    {pending && <div className="charity-retry"><p>Есть запрос без подтверждённого результата. Повтор сохранит номер операции и не спишет монеты второй раз.</p>
      <button disabled={busy || loading} onClick={() => void perform(pending)}><RefreshCw size={15} strokeWidth={1.9} /> Повторить этот запрос</button></div>}
    {loading && !state && <p role="status">Загружаем инициативы...</p>}
    {state && access && <>
      <Balance coins={state.coins} />
      <div className="charity-tabs" role="group" aria-label="Разделы благотворительности">
        <button aria-pressed={view === 'initiatives'} onClick={() => setView('initiatives')}><Icon name="handshake" size={15} tone={view === 'initiatives' ? 'coral' : 'steel'} /> Инициативы</button>
        <button aria-pressed={view === 'mine'} onClick={() => setView('mine')}><Icon name="clock" size={15} tone={view === 'mine' ? 'ice' : 'steel'} /> Мои взносы</button>
        {access.is_admin && <button aria-pressed={view === 'audit'} onClick={() => setView('audit')}><Icon name="routine" size={15} tone={view === 'audit' ? 'ice' : 'steel'} /> Журнал</button>}
      </div>
      {view === 'mine' && <Entries source="mine" revision={revision} />}
      {view === 'audit' && access.is_admin && <Entries source="audit" revision={revision} />}
      {view === 'initiatives' && <>
        {access.is_admin && !editor && <button className="charity-create" disabled={disabled} onClick={() => setEditor('new')}><Icon name="plus" size={15} /> Создать инициативу</button>}
        {access.is_admin && editor && <CampaignEditor key={editor === 'new' ? 'new' : `${editor.id}-${editor.version}`} campaign={editor === 'new' ? null : editor}
          disabled={disabled} onSubmit={command => void perform(command)} onClose={() => setEditor(null)} />}
        {!state.campaigns.length && <p className="charity-empty">Инициатив пока нет. Взносы откроются после публикации условий и бюджета ASA.</p>}
        <div className="charity-campaigns">{state.campaigns.map(c => <CampaignCard key={c.id} campaign={c} isAdmin={access.is_admin}
          balance={state.coins} disabled={disabled} revision={revision} onEdit={() => setEditor(c)}
          onConfirm={(command, title, description) => setConfirmation({ command, title, description })} />)}</div>
      </>}
    </>}
    <dialog className="charity-dialog" ref={dialog} aria-labelledby="charity-confirm-title" onCancel={e => { if (busy) e.preventDefault(); else setConfirmation(null); }}>
      {confirmation && <><h3 id="charity-confirm-title">{confirmation.title}</h3><p>{confirmation.description}</p>
        <div className="charity-actions"><button className="charity-primary" disabled={disabled} onClick={() => void perform(confirmation.command)}><Icon name="tick" size={15} /> Подтвердить</button>
          <button disabled={busy} onClick={() => setConfirmation(null)}><Icon name="close" size={15} /> Отмена</button></div></>}
    </dialog>
  </section>;
}
