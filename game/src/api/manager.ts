import { request } from './client';
export type Asset = { key: string; name: string; category: 'arena' | 'home' | 'car'; description: string; level: number; max_level: number; price: number | null; capacity: number | null };
export type Franchise = { code: string; name: string; league: string; price: number | null; mine: boolean; owned: boolean; listed: boolean; version: number };
export type ManagerOperation = { request_id: string; action: 'asset' | 'buy' | 'list'; key: string; version: number; price: number };
export type ManagerReceipt = { request_id: string; label: string; action: string; spent: number; coins: number; level: number | null; listing_price: number | null; at?: string };
export type ManagerState = { coins: number; assets: Asset[]; clubs: Franchise[]; history: ManagerReceipt[] };
export const managerApi = {
  catalog: () => request<ManagerState>('/api/manager'),
  operate: (body: ManagerOperation) => request<ManagerReceipt>('/api/manager/operation', { method: 'POST', body: JSON.stringify(body) }),
};
