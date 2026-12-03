import { request } from './client';

export type CampaignStatus = 'draft' | 'active' | 'closed';
export type CampaignSettings = {
  title: string; description: string; status: CampaignStatus;
  budget_rub: number; cap_rub: number; rub_per_coin: number;
};
export type CharityCampaign = CampaignSettings & {
  id: number; version: number; coins_total: number; reserved_rub: number; paid_rub: number; coins_available: number;
};
export type CharityAccess = { user_id: number; is_admin: boolean };
export type CharityState = { coins: number; campaigns: CharityCampaign[] };
export type CharityReceipt = {
  request_id: string; action: string; campaign: CharityCampaign; coins_spent: number;
  amount_rub: number; proof_url: string | null; balance: number;
};
type Versioned = { request_id: string; expected_version: number };
export type CharityCommand =
  | { action: 'create'; body: CampaignSettings & { request_id: string } }
  | { action: 'update'; campaign_id: number; body: CampaignSettings & Versioned }
  | { action: 'contribute'; campaign_id: number; body: Versioned & { coins: number } }
  | { action: 'payment'; campaign_id: number; body: Versioned & { amount_rub: number; proof_url: string } };
export type CharityEntry = {
  id: number; campaign_id: number; action: string; coins: number; amount_rub: number;
  proof_url: string | null; created_at: string; user_id?: number; request_id?: string;
  payload?: Record<string, unknown>; result?: CharityReceipt;
};
export type CharityPage = { items: CharityEntry[]; next_cursor: number | null };

export class CharityError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

function initData(): string {
  if (window.parent !== window) return window.Telegram?.WebApp?.initData || '';
  const sdk = window.Telegram?.WebApp?.initData;
  if (sdk) return sdk;
  const hash = new URLSearchParams(window.location.hash.slice(1)).get('tgWebAppData');
  if (hash) return hash;
  // The existing read client persists initData while loading /access.
  try { const value = sessionStorage.getItem('asa-club-game-init'); if (value) return value; } catch { /* unavailable storage */ }
  try { return localStorage.getItem('asa-club-game-init') || ''; } catch { return ''; }
}

// Preserve HTTP status for mutations: an uncertain response must keep the same UUID.
async function mutate(command: CharityCommand): Promise<CharityReceipt> {
  const path = command.action === 'create' ? '/campaigns'
    : `/campaigns/${command.campaign_id}${command.action === 'contribute' ? '/contributions' : command.action === 'payment' ? '/payments' : ''}`;
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.VITE_API_BASE ?? ''}/api/charity${path}`, {
      method: command.action === 'update' ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Init-Data': initData() },
      body: JSON.stringify(command.body),
    });
  } catch { throw new CharityError('Нет связи с сервером. Результат запроса пока неизвестен.', 0); }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new CharityError(typeof data?.detail === 'string' ? data.detail
      : response.status === 422 ? 'Проверьте заполнение полей и целые значения сумм.'
      : `Не удалось выполнить запрос (${response.status}).`, response.status);
  }
  if (!data || data.request_id !== command.body.request_id) throw new CharityError('Ответ не подтверждён. Повторите тот же запрос.', 0);
  return data;
}

export const charityApi = {
  access: () => request<CharityAccess>('/api/charity/access'),
  list: () => request<CharityState>('/api/charity'),
  entries: (source: 'mine' | 'audit' | number, before?: number) => request<CharityPage>(
    `/api/charity/${typeof source === 'number' ? `campaigns/${source}/payments` : source}${before ? `?before_id=${before}` : ''}`),
  mutate,
};
