import { api } from '../../../services/api';
import { WEBSITE_MOCK } from '../access';
import type {
  AiCheck, AiCheckSave, DoctorListingSave, AiSearch, ConditionName, Coverage, DoctorPresence, DoctorPresenceList, FixItem, ListingStatus, PageCheck, PageText, PageTextSave, Place, PlaceSave,
  IndexNow, Ranks, SeoReport, Site, SiteHealth, WebsiteToday, WorkPage, GoogleDoctorLeads, GoogleDoctorLead, GoogleDoctorLeadSave, GoogleDoctorSearch, Progress,
  DoctorRecords, DoctorRecordRow, DoctorRecordSave, DoctorRecordImportResult, GooglePlaceNow,
} from '../types';
import { mockWebsite } from './mockWebsite';

// Manage Website calls (CMS API: WebsiteController, /api/v1/website). Every answer is { success, data, message }.
const d = <T,>(r: { data: { data: T } }) => r.data.data;
const W = '/website';

const real = {
  today: async (site: Site) => d<WebsiteToday>(await api.get(`${W}/today`, { params: { site } })),
  coverage: async (site: Site) => d<Coverage>(await api.get(`${W}/coverage`, { params: { site } })),
  fixes: async (site: Site) => d<FixItem[]>(await api.get(`${W}/fixes`, { params: { site } })),
  places: async (site: Site) => d<Place[]>(await api.get(`${W}/places`, { params: { site } })),
  addPlace: async (p: PlaceSave) => d<Place>(await api.post(`${W}/places`, p)),
  updatePlace: async (id: string, p: PlaceSave) => d<Place>(await api.put(`${W}/places/${encodeURIComponent(id)}`, p)),
  pages: async (site: Site) => d<PageText[]>(await api.get(`${W}/pages`, { params: { site } })),
  page: async (site: Site, path: string) => d<PageText>(await api.get(`${W}/page`, { params: { site, path } })),
  saveDraft: async (p: PageTextSave) => d<PageText>(await api.put(`${W}/page`, p)),
  apply: async (site: Site, path: string) => d<PageText>(await api.post(`${W}/page/apply`, { site, path })),
  discard: async (site: Site, path: string) => d<PageText>(await api.post(`${W}/page/discard`, { site, path })),
  workPages: async (site: Site) => d<WorkPage[]>(await api.get(`${W}/work-pages`, { params: { site } })),
  suggest: async (site: Site, path: string) => d<PageTextSave>(await api.get(`${W}/suggest`, { params: { site, path } })),
  check: async (url: string, keyword?: string) => d<PageCheck>(await api.post(`${W}/check`, { url, keyword: keyword || undefined })),
  doctors: async (view: string, search?: string) => d<DoctorPresenceList>(await api.get(`${W}/doctors`, { params: { view, search: search || undefined } })),
  setListing: async (key: string, status: ListingStatus, note?: string) => d<DoctorPresence>(await api.put(`${W}/doctors/${encodeURIComponent(key)}/listing`, { status, note })),
  markAsked: async (key: string) => d<DoctorPresence>(await api.post(`${W}/doctors/${encodeURIComponent(key)}/asked`)),
  saveDirectory: async (key: string, directory: string, save: DoctorListingSave) =>
    d<DoctorPresence>(await api.put(`${W}/doctors/${encodeURIComponent(key)}/listings/${encodeURIComponent(directory)}`, save)),
  refreshDoctors: async () => (await api.post(`${W}/doctors/refresh`, undefined, { timeout: 60_000 })).data.message as string,
  googleDoctors: async (town: string, status: string, page: number) =>
    d<GoogleDoctorLeads>(await api.get(`${W}/google-doctors`, { params: { town: town || undefined, status: status || undefined, page }, timeout: 60_000 })),
  searchGoogleDoctors: async (town: string) => {
    const r = await api.post(`${W}/google-doctors/search`, { town }, { timeout: 180_000 });
    return { result: r.data.data as GoogleDoctorSearch, message: r.data.message as string };
  },
  saveGoogleDoctor: async (placeId: string, save: GoogleDoctorLeadSave) => d<GoogleDoctorLead>(await api.put(`${W}/google-doctors/${encodeURIComponent(placeId)}`, save)),
  doctorRecords: async () => d<DoctorRecords>(await api.get(`${W}/doctor-records`, { timeout: 60_000 })),
  addDoctorRecord: async (save: DoctorRecordSave) => d<DoctorRecordRow>(await api.post(`${W}/doctor-records`, save)),
  /** id is the row's id without "rec:". */
  saveDoctorRecord: async (id: string, save: DoctorRecordSave) => d<DoctorRecordRow>(await api.put(`${W}/doctor-records/${encodeURIComponent(id)}`, save)),
  importDoctorRecords: async (rows: DoctorRecordSave[]) => {
    const r = await api.post(`${W}/doctor-records/import`, { rows }, { timeout: 120_000 });
    return { result: r.data.data as DoctorRecordImportResult, message: r.data.message as string };
  },
  googlePlace: async (placeId: string) => d<GooglePlaceNow | null>(await api.get(`${W}/doctor-records/google/${encodeURIComponent(placeId)}`)),
  ranks: async (site: Site) => d<Ranks>(await api.get(`${W}/seo/ranks`, { params: { site } })),
  progress: async (site: Site, town: string | null) => d<Progress>(await api.get(`${W}/seo/progress`, { params: { site, town: town || undefined }, timeout: 60_000 })),
  health: async (site: Site) => d<SiteHealth>(await api.get(`${W}/seo/health`, { params: { site } })),
  readPages: async (site: Site) => (await api.post(`${W}/seo/health/read`, undefined, { params: { site }, timeout: 120_000 })).data.message as string,
  sendIndexNow: async (site: Site) => d<IndexNow>(await api.post(`${W}/seo/indexnow`, undefined, { params: { site }, timeout: 60_000 })),
  ai: async (site: Site) => d<AiSearch>(await api.get(`${W}/seo/ai`, { params: { site } })),
  saveAiCheck: async (c: AiCheckSave) => d<AiCheck>(await api.post(`${W}/seo/ai/checks`, c)),
  reports: async (site: Site) => d<SeoReport[]>(await api.get(`${W}/seo/reports`, { params: { site } })),
  makeReport: async (site: Site) => d<SeoReport>(await api.post(`${W}/seo/reports`, undefined, { params: { site }, timeout: 60_000 })),
  conditions: async () => d<ConditionName[]>(await api.get(`${W}/seo/conditions`)),
  saveCondition: async (slug: string, hindi: string, hinglish: string) =>
    d<ConditionName>(await api.put(`${W}/seo/conditions/${encodeURIComponent(slug)}`, { hindi: hindi || null, hinglish: hinglish || null })),
};

export type WebsiteService = typeof real;

export const websiteService: WebsiteService = WEBSITE_MOCK ? mockWebsite : real;

export function websiteError(err: unknown): string {
  const r = (err as { response?: { status?: number; data?: { message?: string } } })?.response;
  if (r?.data && typeof r.data === 'object' && r.data.message) return r.data.message;
  if (r?.status === 403) return 'You do not have permission for this.';
  if (err instanceof Error && err.message && !r) return err.message;
  return 'Something went wrong. Please try again.';
}
