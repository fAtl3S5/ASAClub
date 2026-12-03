import { request } from './client';

export type HealthRecord = {
  id: number; request_id: string; day: string;
  data: Record<string, string | number | null>;
  result: Record<string, number | string>;
};
export type RecordBody = { request_id: string; day: string; data: HealthRecord['data'] };
export const healthApi = {
  access: () => request<{ today: string; min_age: number }>('/api/health-records/access'),
  history: (kind: string, days: number) => request<{ items: HealthRecord[]; truncated: boolean }>(`/api/health-records?kind=${encodeURIComponent(kind)}&days=${days}`),
  calculate: (body: RecordBody) => request<{ result: HealthRecord['result'] }>('/api/health-records/calculate', { method: 'POST', body: JSON.stringify(body) }),
  save: (body: RecordBody, id?: number) => request<HealthRecord>('/api/health-records' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }),
  remove: (id: number) => request<{ ok: boolean }>('/api/health-records/' + id, { method: 'DELETE' }),
};
