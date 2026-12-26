import { api } from '../../../services/api';

// Manage Website → Log (CMS API: ChangeLogController, /api/v1/website/changes, script 66).

export type Verdict = 'better' | 'worse' | 'same' | 'too-little';
export interface Stat { impressions: number; clicks: number; position?: number | null }
export interface SiteChange {
  changeId: string; kind: 'page-text' | 'pull-request' | 'undo'; path?: string | null; url?: string | null; title: string; why?: string | null;
  byName: string; automatic: boolean; changed: string[]; pullNumber?: number | null; undoneAt?: string | null; undoneBy?: string | null;
  canUndo: boolean; undoNote?: string | null; indexNowAt?: string | null; indexNowNote?: string | null;
  before?: Stat | null; after?: Stat | null; verdict?: Verdict | null; measureOn?: string | null; createdAt: string;
}
export interface SiteChanges { site: string; automaticToday: number; dailyLimit: number; better: number; worse: number; same: number; waiting: number; items: SiteChange[] }

export const changeLogService = {
  list: async (site: string, days = 60): Promise<{ data: SiteChanges; canUndo: boolean }> => {
    const r = await api.get('/website/changes', { params: { site, days } });
    return { data: r.data.data, canUndo: Boolean(r.data.canUndo) };
  },
  undo: async (id: string): Promise<{ message?: string }> => ({ message: (await api.post(`/website/changes/${id}/undo`)).data.message }),
};

export const logError = (e: unknown): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || (e instanceof Error ? e.message : 'Something went wrong. Try again.');

export const VERDICT: Record<Verdict, { label: string; cls: string }> = {
  better: { label: 'Better', cls: 'dp-ok' },
  worse: { label: 'Worse', cls: 'dp-bad' },
  same: { label: 'About the same', cls: 'dp-wait' },
  'too-little': { label: 'Too few searches to tell', cls: 'dp-wait' },
};

export const KIND: Record<SiteChange['kind'], string> = { 'page-text': 'Page text', 'pull-request': 'Code', undo: 'Undo' };

export const fig = (s?: Stat | null) => (s ? `${s.impressions.toLocaleString('en-IN')} shown · ${s.clicks} clicks · position ${s.position ?? '–'}` : '–');
