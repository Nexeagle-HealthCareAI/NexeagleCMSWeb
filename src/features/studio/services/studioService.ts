import { api } from '../../../services/api';
import { BRAND_MOCK } from '../access';
import type { Brand, PieceSave, PlanFields, PostedItem, QuestionKind, SeriesOption, StudioDetail, StudioList, StudioQuestion } from '../types';
import { mockStudio } from './mockStudio';

// Brand Studio calls (CMS API: BrandStudioController, /api/v1/brand-studio). Every answer is { success, data, message }.
const d = <T,>(r: { data: { data: T } }) => r.data.data;
const P = '/brand-studio';
const q = (id: string) => `${P}/questions/${encodeURIComponent(id)}`;
const piece = (id: string, channel: string) => `${q(id)}/pieces/${encodeURIComponent(channel)}`;

const real = {
  questions: async (brand: Brand, status: string, search?: string) =>
    d<StudioList>(await api.get(`${P}/questions`, { params: { brand, status, search: search || undefined } })),
  question: async (id: string) => d<StudioDetail>(await api.get(q(id))),
  add: async (brand: Brand, question: string, kind: QuestionKind = 'question', plan: PlanFields = {}) =>
    d<StudioQuestion>(await api.post(`${P}/questions`, { brand, question, kind, ...plan })),
  savePlan: async (id: string, plan: PlanFields) => d<StudioDetail>(await api.put(`${q(id)}/plan`, plan)),
  toPlanner: async (id: string) => {
    const r = await api.post(`${q(id)}/planner`);
    return { detail: r.data.data as StudioDetail, message: r.data.message as string | undefined };
  },
  /** The Content Planner's series (keywords.view); none when the role cannot see the planner. */
  series: async (): Promise<SeriesOption[]> => {
    try {
      const list = d<{ seriesId: string; name: string; isActive: boolean }[]>(await api.get('/marketing/content/series'));
      return list.filter(x => x.isActive).map(x => ({ seriesId: x.seriesId, name: x.name }));
    } catch { return []; }
  },
  skip: async (id: string, reason?: string) => d<StudioQuestion>(await api.post(`${q(id)}/skip`, { reason })),
  restore: async (id: string) => d<StudioQuestion>(await api.post(`${q(id)}/restore`)),
  saveAnswer: async (id: string, body: string, sourcesText: string, submit: boolean) =>
    d<StudioDetail>(await api.put(`${q(id)}/answer`, { body, sourcesText, submit })),
  review: async (id: string, approve: boolean, note?: string) => d<StudioDetail>(await api.post(`${q(id)}/review`, { approve, note })),
  savePiece: async (id: string, channel: string, save: PieceSave) => d<StudioDetail>(await api.put(piece(id, channel), save)),
  send: async (id: string, channel: string) => {
    const r = await api.post(`${piece(id, channel)}/send`);
    return { detail: r.data.data as StudioDetail, message: r.data.message as string | undefined };
  },
  markPosted: async (id: string, channel: string, url: string) => d<StudioDetail>(await api.post(`${piece(id, channel)}/posted`, { url })),
  skipPiece: async (id: string, channel: string) => d<StudioDetail>(await api.post(`${piece(id, channel)}/skip`)),
  posted: async (brand: Brand) => d<PostedItem[]>(await api.get(`${P}/posted`, { params: { brand } })),
  refresh: async () => {
    const r = await api.post(`${P}/refresh`);
    return r.data.message as string;
  },
};

export type StudioService = typeof real;

export const studioService: StudioService = BRAND_MOCK ? mockStudio : real;

/** The API's message, or a plain fallback. */
export const studioError = (e: unknown): string => {
  const r = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return r || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
};
