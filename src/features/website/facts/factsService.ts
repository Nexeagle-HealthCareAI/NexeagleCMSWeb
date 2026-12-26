import { api } from '../../../services/api';

// Manage Website → Facts (CMS API: SiteFactsController, /api/v1/website/facts, script 67).

export type FactKind = 'text' | 'phone' | 'price';
export type SourceStatus = 'live' | 'not-listed' | 'submitted' | 'wrong';
export interface SiteFact { factId: string; key: string; label: string; kind: FactKind; value: string; product?: string | null; alsoAccept: string[]; isActive: boolean; updatedBy?: string | null; updatedAt: string }
export interface Finding { key: string; label: string; state: 'found' | 'missing' | 'clash'; seen?: string | null }
export interface FactSource {
  sourceId: string; kind: 'page' | 'directory'; name: string; url?: string | null; status: SourceStatus; note?: string | null;
  checkedAt?: string | null; checkHttp?: number | null; readProblem?: string | null; clashes: number; findings: Finding[]; updatedBy?: string | null;
}
export interface SiteFacts { site: string; facts: SiteFact[]; pages: FactSource[]; directories: FactSource[]; clashes: number; listedLive: number; notListed: number; lastCheckedAt?: string | null }
export interface FactSave { site: string; key: string; label?: string; kind?: FactKind; value: string; product?: string | null; alsoAccept?: string[]; isActive?: boolean }
export interface SourceSave { site: string; name: string; kind?: 'page' | 'directory'; url?: string | null; status?: SourceStatus; note?: string | null }

export const factsService = {
  get: async (site: string): Promise<{ data: SiteFacts; canEdit: boolean }> => {
    const r = await api.get('/website/facts', { params: { site } });
    return { data: r.data.data, canEdit: Boolean(r.data.canEdit) };
  },
  saveFact: async (f: FactSave) => (await api.post('/website/facts/fact', f)).data as { message?: string },
  saveSource: async (s: SourceSave) => (await api.post('/website/facts/source', s)).data as { message?: string },
  check: async (site: string) => (await api.post('/website/facts/check', null, { params: { site }, timeout: 120_000 })).data as { message?: string },
};

export const factsError = (e: unknown): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || (e instanceof Error ? e.message : 'Something went wrong. Try again.');

export const STATUS: Record<SourceStatus, { label: string; cls: string }> = {
  live: { label: 'Listed', cls: 'dp-ok' },
  'not-listed': { label: 'Not listed', cls: 'dp-wait' },
  submitted: { label: 'Submitted', cls: 'dp-work' },
  wrong: { label: 'Wrong', cls: 'dp-bad' },
};
export const FINDING: Record<Finding['state'], { label: string; cls: string }> = {
  found: { label: 'shown', cls: 'dp-ok' },
  missing: { label: 'not shown', cls: 'dp-wait' },
  clash: { label: 'different', cls: 'dp-bad' },
};
export const factValue = (f: SiteFact) => (f.kind === 'price' ? `${f.product ?? ''} ₹${Number(f.value).toLocaleString('en-IN')} a year` : f.value);
