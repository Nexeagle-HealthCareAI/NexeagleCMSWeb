import { api } from '../../../services/api';
import type { Checks, Consent, ConsentSave, DuePost, PieceSave, PlannerMix, PlannerPiece, PlannerSeries, PlannerWeek, ResultSave, Results, ResultRow, WeekSave } from '../types';

// Content Planner calls (CMS API: ContentPlannerController, /api/v1/marketing/content). Every answer is { success, data, message }.
const d = <T,>(r: { data: { data: T } }) => r.data.data;
const P = '/marketing/content';

export const contentPlannerService = {
  week: async (date: string, voice?: string, pillar?: string) => {
    const r = await api.get(`${P}/week`, { params: { date, voice: voice || undefined, pillar: pillar || undefined } });
    return { week: r.data.data as PlannerWeek, canEdit: Boolean(r.data.canEdit) };
  },
  saveWeek: async (date: string, save: WeekSave) => d<PlannerWeek>(await api.put(`${P}/weeks/${date}`, save)),
  piece: async (id: string) => d<PlannerPiece>(await api.get(`${P}/pieces/${encodeURIComponent(id)}`)),
  create: async (save: PieceSave) => d<PlannerPiece>(await api.post(`${P}/pieces`, save)),
  update: async (id: string, save: PieceSave) => d<PlannerPiece>(await api.put(`${P}/pieces/${encodeURIComponent(id)}`, save)),
  posted: async (channelId: string, url: string) => d<PlannerPiece>(await api.post(`${P}/channels/${encodeURIComponent(channelId)}/posted`, { url })),
  mix: async (month: string) => d<PlannerMix>(await api.get(`${P}/mix`, { params: { month } })),
  series: async () => d<PlannerSeries[]>(await api.get(`${P}/series`)),
  checks: async (id: string) => d<Checks>(await api.get(`${P}/pieces/${encodeURIComponent(id)}/checks`)),
  due: async (date?: string) => d<DuePost[]>(await api.get(`${P}/due`, { params: { date } })),
  compose: async (channelId: string) => {
    const r = await api.post(`${P}/channels/${encodeURIComponent(channelId)}/compose`);
    return { piece: r.data.data as PlannerPiece, message: r.data.message as string | undefined };
  },
  results: async (month: string) => {
    const r = await api.get(`${P}/results`, { params: { month } });
    return { data: r.data.data as Results, canEdit: Boolean(r.data.canEdit) };
  },
  saveResults: async (channelId: string, save: ResultSave) => d<ResultRow>(await api.put(`${P}/channels/${encodeURIComponent(channelId)}/results`, save)),
  consents: async () => {
    const r = await api.get(`${P}/consents`);
    return { data: r.data.data as Consent[], canEdit: Boolean(r.data.canEdit) };
  },
  saveConsent: async (id: string | null, save: ConsentSave) =>
    d<Consent>(id ? await api.put(`${P}/consents/${encodeURIComponent(id)}`, save) : await api.post(`${P}/consents`, save)),
};

export type ContentPlannerService = typeof contentPlannerService;

/** The API's message, or a plain fallback. */
export const plannerError = (e: unknown): string => {
  const r = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return r || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
};
