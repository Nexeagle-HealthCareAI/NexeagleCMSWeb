import { api } from '../../../services/api';

// Manage Website → Changes (CMS API: PullsController, /api/v1/website/pulls, script 64).

export type Checks = 'passed' | 'failed' | 'running' | 'none';

export interface PullRow {
  number: number; title: string; branch: string; base: string; author?: string | null; openedBy?: string | null;
  draft: boolean; checks: Checks; checksUrl?: string | null; mergeable?: boolean | null;
  changedFiles: number; additions: number; deletions: number; htmlUrl: string; headSha: string;
  createdAt: string; updatedAt: string; blocker?: string | null; guardNote?: string | null;
}
export interface PullFile { path: string; status: string; additions: number; deletions: number; patch?: string | null }
export interface PullDetail extends PullRow { body?: string | null; files: PullFile[] }
export interface PullDone { number: number; title: string; state: 'open' | 'merged' | 'closed'; openedBy?: string | null; finishedBy?: string | null; htmlUrl?: string | null; createdAt: string; finishedAt?: string | null }
export interface PullsOverview {
  site: string; repo: string; repoUrl: string; devBranch: string; devUrl: string; gitHubReady: boolean; problem?: string | null;
  openedToday: number; dailyLimit: number; open: PullRow[]; recent: PullDone[];
}

type Answer = { data: PullsOverview; canDeploy: boolean };
type Act = { message?: string };

export const pullService = {
  list: async (site: string): Promise<Answer> => {
    const r = await api.get('/website/pulls', { params: { site }, timeout: 60_000 });
    return { data: r.data.data, canDeploy: Boolean(r.data.canDeploy) };
  },
  get: async (site: string, number: number): Promise<PullDetail> => (await api.get(`/website/pulls/${number}`, { params: { site } })).data.data,
  merge: async (site: string, number: number): Promise<Act> => ({ message: (await api.post(`/website/pulls/${number}/merge`, null, { params: { site } })).data.message }),
  close: async (site: string, number: number): Promise<Act> => ({ message: (await api.post(`/website/pulls/${number}/close`, null, { params: { site } })).data.message }),
};

export const pullError = (e: unknown): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || (e instanceof Error ? e.message : 'Something went wrong. Try again.');

export const CHECKS: Record<Checks, { label: string; cls: string }> = {
  passed: { label: 'Build passed', cls: 'dp-ok' },
  failed: { label: 'Build failed', cls: 'dp-bad' },
  running: { label: 'Building', cls: 'dp-work' },
  none: { label: 'Not built yet', cls: 'dp-wait' },
};
