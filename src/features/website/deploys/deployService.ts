import { api } from '../../../services/api';

// Manage Website → Deploys (CMS API: DeploysController, /api/v1/website/deploys, script 63).

export type Env = 'dev' | 'prod';
export type DeployKind = 'push' | 'redeploy' | 'promote' | 'rollback' | 'auto-rollback';
export type DeployStatus = 'starting' | 'queued' | 'running' | 'waiting' | 'success' | 'failed' | 'cancelled';

export interface GitCommit { sha: string; title: string; author?: string | null; at?: string | null }

export interface DeployRow {
  deployId: string; env: Env; kind: DeployKind; status: DeployStatus;
  sha?: string | null; imageTag?: string | null; commitTitle?: string | null; runUrl?: string | null;
  checkStatus?: 'ok' | 'retry' | 'failed' | null; checkNote?: string | null; note?: string | null; byName?: string | null;
  startedAt: string; finishedAt?: string | null;
}

export interface DeployEnv { env: Env; branch: string; url: string; live?: DeployRow | null; running?: DeployRow | null; rollbackTo?: DeployRow | null; head?: GitCommit | null }

export interface DeployOverview {
  site: string; repo: string; repoUrl: string; gitHubReady: boolean; problem?: string | null; autoRollback: boolean;
  dev: DeployEnv; prod: DeployEnv; toPromote: GitCommit[]; recent: DeployRow[];
}

type Answer = { data: DeployOverview; canDeploy: boolean };
const answer = (r: { data: { data: DeployOverview; canDeploy?: boolean } }): Answer => ({ data: r.data.data, canDeploy: Boolean(r.data.canDeploy) });
type Act = { data: DeployRow; message?: string };
const act = (r: { data: { data: DeployRow; message?: string } }): Act => ({ data: r.data.data, message: r.data.message });

export const deployService = {
  overview: async (site: string) => answer(await api.get('/website/deploys', { params: { site } })),
  refresh: async (site: string) => answer(await api.post('/website/deploys/refresh', null, { params: { site }, timeout: 120_000 })),
  redeploy: async (site: string, env: Env) => act(await api.post('/website/deploys/redeploy', { site, env })),
  promote: async (site: string) => act(await api.post('/website/deploys/promote', { site, env: 'prod' })),
  rollback: async (site: string, env: Env, imageTag?: string) => act(await api.post('/website/deploys/rollback', { site, env, imageTag })),
};

export const deployError = (e: unknown): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || (e instanceof Error ? e.message : 'Something went wrong. Try again.');

export const KIND: Record<DeployKind, string> = {
  push: 'Push', redeploy: 'Redeploy', promote: 'Promote', rollback: 'Rollback', 'auto-rollback': 'Automatic rollback',
};
export const STATUS: Record<DeployStatus, { label: string; cls: string }> = {
  starting: { label: 'Starting', cls: 'dp-wait' },
  queued: { label: 'Queued', cls: 'dp-wait' },
  running: { label: 'Deploying', cls: 'dp-work' },
  waiting: { label: 'Waiting for approval in GitHub', cls: 'dp-warn' },
  success: { label: 'Live', cls: 'dp-ok' },
  failed: { label: 'Failed', cls: 'dp-bad' },
  cancelled: { label: 'Cancelled', cls: 'dp-wait' },
};
export const CHECK: Record<string, { label: string; cls: string }> = {
  ok: { label: 'Check passed', cls: 'dp-ok' },
  retry: { label: 'Check failed once, trying again', cls: 'dp-warn' },
  failed: { label: 'Check failed', cls: 'dp-bad' },
};

export const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
export const short = (sha?: string | null) => (sha ? sha.slice(0, 7) : '');
