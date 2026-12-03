import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { CSSProperties } from 'react';
import { BatteryCharging, CalendarCheck, Copy, Dumbbell, Moon, RefreshCw, Route, Trash2, Wrench, Brain, type LucideIcon } from 'lucide-react';
import { asaAiApi, AsaAiError, type AsaAiConfig, type AsaAiConversation, type AsaAiMessage, type AsaAiProvider, type AsaAiTurn } from '../api/asaAi';
import Icon from '../components/Icon';
import { AiMark, Arrow, Chevron, Glyph, HaiState, Spin } from '../components/HaiKit';
import './asa-ai.css';
import '../asa-hut-theme.css';
import '../hut-ai.css';
import '../hut-ai-polish.css';
import SportHeader from '../components/SportHeader';

type Operation = {
  body: AsaAiMessage;
  phase: 'sending' | 'uncertain' | 'pending';
  conversationId: string | null;
  view: number;
  startedAt: number;
};
const prompts = ['Как подготовиться к тренировке?', 'Как наладить режим сна?', 'Как справиться с волнением перед игрой?'];
const promptIcons: [LucideIcon, string][] = [[Dumbbell, '#f1c75b'], [Moon, '#a98aff'], [Brain, '#63d2ff']];
const toolIcons = new Map<string, [LucideIcon, string]>([['program', [CalendarCheck, '#63d2ff']], ['recovery', [BatteryCharging, '#55e0bd']], ['constructor', [Wrench, '#f1c75b']], ['path', [Route, '#ff8296']]]);
const toolIcon = (name: string): [LucideIcon, string] => toolIcons.get(name) ?? [Route, '#ff8296'];
const AiEmblem = ({ icon: Glyph2, color }: { icon: LucideIcon; color: string }) => <span className="ai-emblem" aria-hidden="true" style={{ '--gc': color } as CSSProperties}><Glyph2 size={22} strokeWidth={1.8} data-ico={(Glyph2 as { displayName?: string }).displayName} /></span>;
const oldTools = [
  { to: '/program', title: 'Моя программа', icon: 'program' },
  { to: '/recovery', title: 'Оценить готовность', icon: 'recovery' },
  { to: '/constructor', title: 'Собрать тренировку', icon: 'constructor' },
  { to: '/career', title: 'Выбрать следующий шаг', icon: 'path' },
];
const rise = (i: number) => ({ '--i': i } as CSSProperties);
const errorText = (error: unknown) => error instanceof AsaAiError ? error.message : 'Не удалось выполнить запрос. Попробуйте ещё раз.';
const localReset = (iso: string) => new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function AsaAI() {
  const [config, setConfig] = useState<AsaAiConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState('');
  const [accessError, setAccessError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [conversation, setConversation] = useState<AsaAiConversation | null>(null);
  const [loading, setLoading] = useState(false);
  const [conversationError, setConversationError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState('');
  const [consentProvider, setConsentProvider] = useState<AsaAiProvider | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [reload, setReload] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState<string | null>(null);
  const [flash, setFlash] = useState(0);
  const lifecycle = useRef<AbortController | null>(null);
  const configSequence = useRef(0);
  const selection = useRef<{ id: string | null; version: number }>({ id: null, version: 0 });
  const operationRef = useRef<Operation | null>(null);
  const deleteRef = useRef<string | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const historyButton = useRef<HTMLButtonElement>(null);
  const historyPanel = useRef<HTMLElement>(null);
  const details = useRef<HTMLDetailsElement>(null);

  const updateOperation = useCallback((value: Operation | null) => {
    operationRef.current = value;
    setOperation(value);
  }, []);

  const guardError = useCallback((error: unknown) => {
    if (error instanceof AsaAiError && (error.status === 401 || error.status === 403)) {
      setAccessError(error.message);
      setConsentProvider(null);
      setConfig(null);
      setConversation(null);
    }
  }, []);

  const refreshConfig = useCallback(async () => {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    const sequence = ++configSequence.current;
    setConfigLoading(true);
    try {
      const value = await asaAiApi.config(signal);
      if (signal.aborted || sequence !== configSequence.current) return;
      setConfig(value);
      setConsentProvider(previous => previous === value.provider ? previous : null);
      setConfigError('');
      setAccessError('');
    } catch (error) {
      if (signal.aborted || sequence !== configSequence.current) return;
      setConfigError(errorText(error));
      guardError(error);
    } finally {
      if (!signal.aborted && sequence === configSequence.current) setConfigLoading(false);
    }
  }, [guardError]);

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    void refreshConfig();
    return () => {
      controller.abort();
      // Bodies exist only for the mounted page; history is always fetched from the server.
      operationRef.current = null;
    };
  }, [refreshConfig]);

  const reconcile = useCallback((value: AsaAiConversation) => {
    const current = operationRef.current;
    if (!current) return;
    const turn = value.turns.find(item => item.id === current.body.request_id);
    if (!turn) return;
    if (turn.status === 'pending') {
      if (current.phase !== 'pending' || current.conversationId !== value.id) updateOperation({ ...current, phase: 'pending', conversationId: value.id });
    } else {
      updateOperation(null);
      void refreshConfig();
      if (selection.current.id !== value.id) setNotice('Ответ в другом диалоге готов. Он доступен в истории.');
    }
  }, [refreshConfig, updateOperation]);

  // Each selection owns its GET and timer; a stale response cannot replace the current chat.
  useEffect(() => {
    if (!selectedId || accessError) return;
    const controller = new AbortController();
    const version = selection.current.version;
    let timer: number | undefined;
    let hadPending = false;
    const current = () => !controller.signal.aborted && selection.current.version === version;
    setLoading(true);
    setConversationError('');
    const read = async () => {
      try {
        const value = await asaAiApi.conversation(selectedId, controller.signal);
        if (!current()) return;
        setConversation(value);
        setConversationError('');
        reconcile(value);
        const pending = value.turns.some(turn => turn.status === 'pending');
        if (hadPending && !pending) void refreshConfig();
        hadPending = pending;
        if (pending) timer = window.setTimeout(read, 3000);
      } catch (error) {
        if (!current()) return;
        setConversationError(errorText(error));
        guardError(error);
        if (error instanceof AsaAiError && [404, 410].includes(error.status)
          && operationRef.current?.phase === 'pending' && operationRef.current.conversationId === selectedId) updateOperation(null);
        if (!(error instanceof AsaAiError) || error.ambiguous) timer = window.setTimeout(read, 3000);
      } finally {
        if (current()) setLoading(false);
      }
    };
    void read();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [selectedId, reload, accessError, guardError, reconcile, refreshConfig, updateOperation]);

  // Reconcile a known pending request even while the user reads another conversation.
  useEffect(() => {
    if (operation?.phase !== 'pending' || !operation.conversationId || operation.conversationId === selectedId || accessError) return;
    const controller = new AbortController();
    let timer: number | undefined;
    const read = async () => {
      try {
        const value = await asaAiApi.conversation(operation.conversationId!, controller.signal);
        if (controller.signal.aborted) return;
        reconcile(value);
      } catch (error) {
        if (controller.signal.aborted) return;
        guardError(error);
        if (error instanceof AsaAiError && [404, 410].includes(error.status)) { updateOperation(null); setNotice(error.message); return; }
      }
      if (!controller.signal.aborted && operationRef.current?.phase === 'pending') timer = window.setTimeout(read, 3000);
    };
    timer = window.setTimeout(read, 3000);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [operation?.phase, operation?.conversationId, selectedId, accessError, guardError, reconcile, updateOperation]);

  const pending = conversation?.turns.some(turn => turn.status === 'pending') ?? false;
  useEffect(() => {
    if (!operation && !pending) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [operation, pending]);

  useEffect(() => {
    const node = transcript.current;
    if (node && stickToBottom.current) node.scrollTop = node.scrollHeight;
  }, [conversation, operation, selectedId, historyOpen]);

  useEffect(() => {
    if (historyOpen) historyPanel.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [historyOpen]);

  function selectConversation(id: string | null) {
    selection.current = { id, version: selection.current.version + 1 };
    setSelectedId(id);
    setConversation(null);
    setConversationError('');
    setLoading(Boolean(id));
    setDraft('');
    setCopied(null);
    setHistoryOpen(false);
    setReload(value => value + 1);
    stickToBottom.current = true;
    if (!id) textarea.current?.focus();
    else historyButton.current?.focus();
  }

  async function dispatch(current: Operation) {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    const sending = { ...current, phase: 'sending' as const, startedAt: Date.now() };
    updateOperation(sending);
    setNotice('');
    try {
      const result = await asaAiApi.send(current.body, signal);
      if (signal.aborted || operationRef.current?.body.request_id !== current.body.request_id) return;
      const sameView = selection.current.version === current.view || selection.current.id === result.conversation_id;
      updateOperation(result.turn.status === 'pending' ? { ...sending, phase: 'pending', conversationId: result.conversation_id } : null);
      if (sameView) {
        selection.current.id = result.conversation_id;
        setSelectedId(result.conversation_id);
        setConversation(previous => ({ id: result.conversation_id, title: previous?.title || current.body.content,
          turns: [...(previous?.id === result.conversation_id ? previous.turns.filter(turn => turn.id !== result.turn.id) : []), result.turn] }));
        setReload(value => value + 1);
        stickToBottom.current = true;
      } else setNotice('Сообщение сохранено в другом диалоге. Откройте его в истории.');
      void refreshConfig();
    } catch (error) {
      if (signal.aborted || operationRef.current?.body.request_id !== current.body.request_id) return;
      guardError(error);
      if (!(error instanceof AsaAiError) || error.ambiguous) {
        updateOperation({ ...sending, phase: 'uncertain' });
      } else {
        updateOperation(null);
        if (selection.current.version === current.view && !(error instanceof AsaAiError && error.status === 410)) setDraft(current.body.content);
        setNotice(errorText(error));
      }
      void refreshConfig();
    }
  }

  const consent = Boolean(config?.provider && consentProvider === config.provider);
  const maxLength = Math.min(config?.max_message_length ?? 2000, 2000);
  const canSend = Boolean(config?.ready && config.provider && config.remaining > 0 && consent
    && !accessError && !configError && !configLoading && !operation && !pending && !loading && !conversationError && !deleting);

  function send(content: string) {
    const text = content.trim();
    if (!canSend || operationRef.current || !text || Array.from(text).length > maxLength || !config?.provider) return;
    const current: Operation = {
      body: Object.freeze({ conversation_id: selection.current.id, request_id: crypto.randomUUID(), content: text, consent: true, provider: config.provider }),
      phase: 'sending', conversationId: selection.current.id, view: selection.current.version, startedAt: Date.now(),
    };
    setDraft('');
    setFlash(value => value + 1);
    stickToBottom.current = true;
    void dispatch(current);
  }

  function submit(event: FormEvent) { event.preventDefault(); send(draft); }

  async function removeConversation(id: string) {
    if (deleteRef.current || operationRef.current || !window.confirm('Удалить диалог и сообщения из ASA? Удаление данных у ИИ-провайдера не гарантируется.')) return;
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    deleteRef.current = id;
    setDeleting(id);
    try {
      await asaAiApi.delete(id, signal);
      if (signal.aborted) return;
      if (selection.current.id === id) selectConversation(null);
      setConfig(previous => previous ? { ...previous, conversations: previous.conversations.filter(item => item.id !== id) } : previous);
      setNotice('Диалог удалён из ASA.');
    } catch (error) {
      if (signal.aborted) return;
      guardError(error);
      setNotice(errorText(error));
    } finally {
      if (!signal.aborted) {
        deleteRef.current = null;
        setDeleting(null);
        void refreshConfig();
      }
    }
  }

  async function copyReply(turn: AsaAiTurn) {
    const signal = lifecycle.current?.signal;
    try {
      await navigator.clipboard.writeText(turn.assistant ?? '');
      if (!signal?.aborted) { setCopied(turn.id); setNotice('Ответ скопирован.'); }
    } catch { if (!signal?.aborted) setNotice('Не удалось скопировать. Выделите текст ответа и скопируйте вручную.'); }
  }

  const draftLength = Array.from(draft).length;
  const operationHere = operation && (operation.view === selection.current.version || (operation.conversationId && operation.conversationId === selectedId));
  const optimistic = operationHere && operation.phase !== 'pending' && !conversation?.turns.some(turn => turn.id === operation.body.request_id);
  const waitingLong = operation && now - operation.startedAt >= 90_000;
  const closeHistory = () => { setHistoryOpen(false); historyButton.current?.focus(); };
  const sendingHere = Boolean(operation && operation.phase === 'sending' && operationHere);
  const typing = <><span className="hai-dots" aria-hidden="true"><i /><i /><i /></span>Готовим ответ...</>;

  return <section className="asa-ai insignia-page asa-hut hut-ai" aria-label="Чат ASA AI" onKeyDown={event => {
    if (event.key === 'Escape') {
      if (historyOpen) closeHistory();
      if (details.current?.open) { details.current.open = false; details.current.querySelector('summary')?.focus(); }
    }
  }}>
    <SportHeader />
    <header className="asa-ai-header">
      <div className="asa-ai-brand ah-rise" data-ready={config ? String(config.ready) : undefined}><AiMark size={36} busy={Boolean(operation || pending)} /><div><h1>ASA AI</h1><span>{config?.provider ?? 'Помощник ASA'}</span></div></div>
      <div className="asa-ai-actions ah-rise" style={rise(1)}>
        <button ref={historyButton} type="button" className="asa-ai-icon" title="История диалогов" aria-label="История диалогов" aria-expanded={historyOpen} aria-controls="asa-ai-history" onClick={() => { if (historyOpen) closeHistory(); else { setHistoryOpen(true); void refreshConfig(); } }}><Icon name="clock" size={20} tone="ice" /></button>
        <button type="button" className="asa-ai-icon" title="Новый чат" aria-label="Новый чат" onClick={() => selectConversation(null)}><Icon name="plus" size={22} /></button>
        <details className="asa-ai-menu" ref={details}>
          <summary className="asa-ai-icon" title="Инструменты ASA" aria-label="Инструменты ASA"><Icon name="cards" size={20} tone="ice" /></summary>
          <nav aria-label="Инструменты подготовки">{oldTools.map(({ to, title, icon }) => <Link key={to} to={to}><AiEmblem icon={toolIcon(icon)[0]} color={toolIcon(icon)[1]} /><span>{title}</span><Chevron size={16} /></Link>)}</nav>
        </details>
      </div>
    </header>
    <div className="asa-ai-meta ah-rise" style={rise(2)}><span className="asa-ai-title">{conversation?.title || 'Новый чат'}</span><span className="asa-ai-budget" data-low={config ? String(config.remaining <= 3) : undefined} title={config ? `Сброс ${localReset(config.reset_at)} (00:00 UTC). Учитываются и неудачные попытки.` : undefined}><Icon name="bolt" size={13} tone={config && config.remaining <= 3 ? 'gold' : 'ice'} />{config ? `${config.remaining} / ${config.daily_limit} сегодня` : 'Лимит: 20 в день'}</span></div>
    <div className={'asa-ai-body' + (historyOpen ? ' has-history' : '')}>
      {historyOpen && <aside ref={historyPanel} id="asa-ai-history" className="asa-ai-history" aria-label="История диалогов">
        <div className="asa-ai-history-heading"><h2><Icon name="clock" size={18} tone="ice" />История</h2><button className="asa-ai-icon" type="button" title="Обновить историю" aria-label="Обновить историю" disabled={configLoading} onClick={() => void refreshConfig()}><Glyph icon={RefreshCw} size={18} /></button><button className="asa-ai-icon" type="button" title="Закрыть историю" aria-label="Закрыть историю" onClick={closeHistory}><Icon name="close" size={20} /></button></div>
        {configLoading && <p role="status"><Spin size={16} />Обновляем историю...</p>}
        {configError && <p role="alert">{configError}</p>}
        {!configLoading && !configError && !config?.conversations.length && <p className="hai-history-empty"><Icon name="coach" size={40} />Пока нет диалогов. Задай первый вопрос.</p>}
        <ul>{config?.conversations.map(item => <li key={item.id}>
          <button className="asa-ai-history-item" aria-current={selectedId === item.id ? 'true' : undefined} disabled={deleting === item.id} onClick={() => selectConversation(item.id)}><span>{item.title || 'Диалог'}</span><time dateTime={item.updated_at}>{new Date(item.updated_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</time></button>
          <button className="asa-ai-icon asa-ai-delete" type="button" title="Удалить диалог" aria-label={`Удалить диалог: ${item.title}`} disabled={Boolean(operation || deleting || (selectedId === item.id && pending))} onClick={() => void removeConversation(item.id)}><Glyph icon={Trash2} size={18} /></button>
        </li>)}</ul>
      </aside>}
      <div className="asa-ai-transcript" ref={transcript} role="log" aria-label="Сообщения диалога" aria-live="polite" aria-relevant="additions text" tabIndex={0} onScroll={event => {
        const node = event.currentTarget;
        stickToBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 60;
      }}>
        {accessError ? <div className="asa-ai-alert hai-alert-card" role="alert"><Icon name="lock" size={40} /><div><p>{accessError}</p><Link className="asa-ai-text-button" to="/profile">Проверить возраст в профиле<Chevron size={16} /></Link></div></div>
          : configLoading && !config ? <HaiState tone="loading">Подключаемся к ASA AI...</HaiState>
          : configError && !config ? <HaiState tone="error" icon={<Icon name="close" size={48} tone="coral" detail="full" />} title="Нет связи с ASA AI"
              action={<button type="button" className="ah-btn sm line" onClick={() => void refreshConfig()}><Glyph icon={RefreshCw} size={16} />Повторить подключение</button>}>{configError}</HaiState>
          : !selectedId && !optimistic && !config?.ready ? <div className="asa-ai-empty"><HaiState icon={<Icon name="gear" size={48} />} title="Подключение настраивается"
              action={<button type="button" className="ah-btn sm line" data-loading={configLoading || undefined} disabled={configLoading} onClick={() => void refreshConfig()}>{configLoading ? <Spin size={16} /> : <Glyph icon={RefreshCw} size={16} />}Проверить подключение</button>}>ASA AI пока не может отвечать. История диалогов доступна.</HaiState></div>
          : !selectedId && !optimistic ? <div className="asa-ai-empty">
            <div className="asa-ai-welcome ah-rise" style={rise(2)}><AiMark size={44} /><div><h2>С чего начнём?</h2><small>Тренировки, сон, питание и настрой перед игрой</small></div></div>
            <div className="asa-ai-prompts">{prompts.map((prompt, i) => <button key={prompt} type="button" className="ah-rise" style={rise(3 + i)} onClick={() => { setDraft(prompt); textarea.current?.focus(); }}><AiEmblem icon={promptIcons[i][0]} color={promptIcons[i][1]} /><span>{prompt}</span><Chevron size={16} /></button>)}</div>
            <p className="hai-tools-title ah-rise" style={rise(6)} aria-hidden="true">Подготовка атлета</p>
            <nav className="ip-ai-tools" aria-label="Подготовка атлета">{oldTools.map(({ to, title, icon }, i) => <Link className="ip-row ah-rise" style={rise(7 + i)} key={to} to={to}><AiEmblem icon={toolIcon(icon)[0]} color={toolIcon(icon)[1]} /><span className="ip-row-copy"><b>{title}</b></span></Link>)}</nav>
          </div> : null}
        {loading && !conversation && <p className="asa-ai-status" role="status"><Spin size={16} />Загружаем диалог...</p>}
        {!accessError && conversation?.turns.map(turn => <article className="asa-ai-turn" key={turn.id}>
          <div className="asa-ai-user"><span className="asa-ai-speaker">Вы</span><p>{turn.user}</p></div>
          <div className="asa-ai-reply" data-pending={turn.status === 'pending' || undefined}><div className="asa-ai-reply-heading"><span className="hai-who"><AiMark size={22} busy={turn.status === 'pending'} /><span className="asa-ai-speaker">ASA AI</span></span>{turn.status === 'completed' && turn.assistant !== null && <button className="asa-ai-icon" title={copied === turn.id ? 'Скопировано' : 'Скопировать ответ'} aria-label={copied === turn.id ? 'Скопировано' : 'Скопировать ответ'} onClick={() => void copyReply(turn)}>{copied === turn.id ? <Icon name="tick" size={18} className="hai-tick" /> : <Glyph icon={Copy} size={18} />}</button>}</div>
            {turn.status === 'completed' && <p>{turn.assistant ?? 'Сервер вернул пустой ответ.'}</p>}
            {turn.status === 'pending' && <p className="asa-ai-status">{now - Date.parse(turn.created_at) < 90_000 ? typing : 'Ответ задерживается. Проверяем состояние на сервере.'}</p>}
            {turn.status === 'failed' && <div className="asa-ai-failure"><p>{turn.error || 'Не удалось подготовить ответ.'}</p><button className="asa-ai-text-button" disabled={!canSend} onClick={() => send(turn.user)}><Glyph icon={RefreshCw} size={16} />Отправить заново</button><small>Новая попытка использует дневной лимит.</small></div>}
          </div>
        </article>)}
        {optimistic && !accessError && <article className="asa-ai-turn"><div className="asa-ai-user"><span className="asa-ai-speaker">Вы</span><p>{operation.body.content}</p></div><p className="asa-ai-status">{operation.phase === 'uncertain' ? 'Получение сообщения сервером ещё не подтверждено.' : waitingLong ? 'Проверяем результат отправки...' : <><Spin size={16} />Отправляем сообщение...</>}</p></article>}
        {conversationError && <div className="asa-ai-alert"><p>{conversationError}</p><button className="asa-ai-text-button" onClick={() => setReload(value => value + 1)}><Glyph icon={RefreshCw} size={16} />Обновить диалог</button></div>}
      </div>
    </div>
    <form className="asa-ai-composer" onSubmit={submit}>
      <div className="asa-ai-composer-context">
      {operation?.phase === 'uncertain' && <div className="asa-ai-reconcile" role="status"><p>Результат отправки неизвестен. Проверка повторит исходный запрос в {operation.body.provider} без второго ответа.</p><button type="button" className="asa-ai-text-button" disabled={Boolean(accessError)} onClick={() => { if (operationRef.current?.phase === 'uncertain') void dispatch(operationRef.current); }}><Glyph icon={RefreshCw} size={16} />Проверить отправку</button></div>}
      {operation && !operationHere && operation.phase !== 'uncertain' && <p className="asa-ai-notice" role="status">{waitingLong ? 'Проверяем состояние ответа в другом диалоге.' : 'Сообщение обрабатывается в другом диалоге.'}</p>}
      {notice && <p className="asa-ai-notice" role="status">{notice}</p>}
      {configError && config && <p className="asa-ai-alert" role="alert">{configError} <button type="button" className="asa-ai-text-button" disabled={configLoading} onClick={() => void refreshConfig()}>Обновить</button></p>}
      {config?.remaining === 0 && <p className="asa-ai-notice">Лимит исчерпан. Сброс {localReset(config.reset_at)} по местному времени (00:00 UTC).</p>}
      {config && !config.ready && selectedId && <p className="asa-ai-notice">Подключение настраивается. Отправка пока недоступна.</p>}
      {config?.provider && config.ready && !accessError && <label className="asa-ai-consent"><input type="checkbox" checked={consent} onChange={event => setConsentProvider(event.target.checked ? config.provider : null)} /><span>Отправлять сообщение и последние 10 реплик в {config.provider}. Дневники и профиль не передаются. ИИ может ошибаться — это не врач, без диагнозов и дозировок.</span></label>}
      </div>
      <div className="asa-ai-input-row"><textarea ref={textarea} aria-label="Сообщение ASA AI" aria-describedby="asa-ai-count" rows={2} value={draft} disabled={Boolean(accessError || !config?.ready)} placeholder="Сообщение ASA AI" onChange={event => setDraft(event.target.value)} onKeyDown={event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) { event.preventDefault(); send(draft); }
      }} /><button type="submit" className="asa-ai-send" title="Отправить сообщение" aria-label="Отправить сообщение" data-loading={sendingHere || undefined} disabled={!canSend || !draft.trim() || draftLength > maxLength}>{flash > 0 && <span key={flash} className="hai-send-flash" aria-hidden="true" />}{sendingHere ? <Spin size={18} /> : <Arrow dir="up" size={22} />}</button></div>
      <div className="asa-ai-composer-footer"><span>{config?.provider ? `Провайдер: ${config.provider}` : 'Подключение настраивается'}</span><span id="asa-ai-count" className={draftLength > maxLength ? 'asa-ai-over-limit' : ''}>{draftLength} / {maxLength}</span></div>
    </form>
  </section>;
}
