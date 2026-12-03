import { request } from './client';

// The new manager's tutorial (backend hockey_tutorial): six steps, each done for real on the server and paid once.
export type TutorialStepId = 'club' | 'cards' | 'line' | 'match' | 'base' | 'locker';
export type TutorialStep = { id: TutorialStepId; title: string; reward: number; done: boolean; claimed: boolean };
export type TutorialState = {
  status: 'active' | 'skipped' | 'done' | 'veteran';
  steps: TutorialStep[]; current: TutorialStepId | null;
  total_reward: number; earned: number; line_missing: string[];
};
export type TutorialClaim = TutorialState & { ok: boolean; paid: number; already: boolean; coins: number };

const post = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
export const tutorialApi = {
  get: () => request<TutorialState>('/api/hockey/tutorial'),
  claim: (step: TutorialStepId) => post<TutorialClaim>('/api/hockey/tutorial/claim', { step }),
  skip: () => post<TutorialState>('/api/hockey/tutorial/skip'),
  resume: () => post<TutorialState>('/api/hockey/tutorial/resume'),
};
