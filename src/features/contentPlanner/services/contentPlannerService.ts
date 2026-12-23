import { api } from '../../../services/api';
import type { PieceSave, PlannerMix, PlannerPiece, PlannerSeries, PlannerWeek, WeekSave } from '../types';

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
};

export type ContentPlannerService = typeof contentPlannerService;

/** The API's message, or a plain fallback. */
export const plannerError = (e: unknown): string => {
  const r = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return r || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
};
