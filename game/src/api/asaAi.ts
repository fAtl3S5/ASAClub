export type AsaAiProvider = 'OpenAI' | 'Anthropic';
export type AsaAiSummary = { id: string; title: string; updated_at: string };
export type AsaAiConfig = {
  ready: boolean;
  provider: AsaAiProvider | null;
  daily_limit: number;
  remaining: number;
  reset_at: string;
  max_message_length: number;
  conversations: AsaAiSummary[];
  min_age: number;
};
export type AsaAiTurn = {
  id: string;
  user: string;
  assistant: string | null;
  status: 'pending' | 'completed' | 'failed';
  error: string | null;
  created_at: string;
};
export type AsaAiConversation = { id: string; title: string; turns: AsaAiTurn[] };
export type AsaAiMessage = Readonly<{
  conversation_id: string | null;
  request_id: string;
  content: string;
  consent: true;
  provider: AsaAiProvider;
}>;
export type AsaAiReceipt = { conversation_id: string; turn: AsaAiTurn };

export class AsaAiError extends Error {
  constructor(public status: number, detail?: string) {
    if (status === 401) detail = 'Откройте приложение заново из Telegram.';
    super(detail || (status === 401 ? 'Откройте приложение заново из Telegram.'
      : status === 403 ? 'Нет доступа к чату. Проверьте вход через Telegram.'
      : status === 409 ? 'Диалог занят или достигнут лимит диалогов либо сообщений.'
      : status === 410 ? 'Этот запрос относится к удалённому диалогу.'
      : status === 429 ? 'Дневной лимит исчерпан.'
      : status === 404 ? 'Диалог недоступен. Обновите историю.'
      : status === 400 || status === 422 ? 'Запрос отклонён. Проверьте сообщение и согласие.'
      : 'Не удалось получить ответ сервера. Проверьте соединение.'));
  }
  get ambiguous() { return this.status === 0 || this.status === 408 || this.status >= 500; }
}

function initData(): string {
  if (window.parent !== window) return window.Telegram?.WebApp?.initData || '';
  const sdk = window.Telegram?.WebApp?.initData;
  if (sdk) return sdk;
  const hash = new URLSearchParams(window.location.hash.slice(1)).get('tgWebAppData');
  if (hash) return hash;
  // Read existing authentication only; never persist chat data.
  try { const value = sessionStorage.getItem('asa-club-game-init'); if (value) return value; } catch { /* storage unavailable */ }
  try { return localStorage.getItem('asa-club-game-init') || ''; } catch { return ''; }
}

function isTurn(value: unknown): value is AsaAiTurn {
  if (!value || typeof value !== 'object') return false;
  const turn = value as AsaAiTurn;
  return typeof turn.id === 'string' && typeof turn.user === 'string'
    && (turn.assistant === null || typeof turn.assistant === 'string')
    && ['pending', 'completed', 'failed'].includes(turn.status)
    && (turn.error === null || typeof turn.error === 'string') && typeof turn.created_at === 'string';
}

async function request<T>(path: string, signal: AbortSignal, valid: (value: T) => boolean, body?: AsaAiMessage, method = 'GET'): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  const timeout = window.setTimeout(abort, method === 'POST' ? 90_000 : 15_000);
  try {
    const response = await fetch(`${import.meta.env.VITE_API_BASE ?? ''}/api/asa-ai${path}`, {
      method, signal: controller.signal, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Init-Data': initData() },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new AsaAiError(response.status, typeof data?.detail === 'string' ? data.detail : undefined);
    }
    const value: T = await response.json();
    if (!value || !valid(value)) throw new AsaAiError(0);
    return value;
  } catch (error) {
    if (error instanceof AsaAiError) throw error;
    throw new AsaAiError(0);
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}

export const asaAiApi = {
  config: (signal: AbortSignal) => request<AsaAiConfig>('', signal, value =>
    typeof value.ready === 'boolean' && [null, 'OpenAI', 'Anthropic'].includes(value.provider)
    && Number.isInteger(value.daily_limit) && value.daily_limit >= 0
    && Number.isInteger(value.remaining) && value.remaining >= 0 && typeof value.reset_at === 'string'
    && Number.isInteger(value.max_message_length) && value.max_message_length > 0
    && typeof value.min_age === 'number' && Array.isArray(value.conversations)
    && value.conversations.every(item => typeof item.id === 'string' && typeof item.title === 'string' && typeof item.updated_at === 'string')),
  conversation: (id: string, signal: AbortSignal) => request<AsaAiConversation>(`/conversations/${encodeURIComponent(id)}`, signal,
    value => value.id === id && typeof value.title === 'string' && Array.isArray(value.turns) && value.turns.every(isTurn)),
  send: (body: AsaAiMessage, signal: AbortSignal) => request<AsaAiReceipt>('/messages', signal,
    value => typeof value.conversation_id === 'string' && (!body.conversation_id || value.conversation_id === body.conversation_id)
      && isTurn(value.turn) && value.turn.id === body.request_id && value.turn.user === body.content, body, 'POST'),
  delete: (id: string, signal: AbortSignal) => request<{ deleted: true }>(`/conversations/${encodeURIComponent(id)}`, signal,
    value => value.deleted === true, undefined, 'DELETE'),
};
