import { api } from '../../../services/api';
import { GOOGLE_MOCK } from '../access';
import type {
  AdsLevel, GoogleAccount, GoogleAds, GoogleChecks, GoogleChoice, GoogleClientSave, GoogleDiscovery, GoogleLeadPage, GoogleLeadQuery,
  GoogleOutcome, GoogleOverview, GooglePageDetail, GooglePages, GoogleRange, GoogleSetup, GoogleTagSave,
  GoogleAdsAdvice, GoogleIndex, GoogleIndexItem, GoogleReview, GoogleReviewCounts, GoogleReviews, GoogleReviewSettings, ReviewView,
} from '../types';
import { mockGoogle } from './mockGoogle';
import { mockGoogleMore } from './mockGoogleMore';

// Google calls (CMS API: GoogleController, /api/v1/google). Every answer is { success, data, message }.
// Numbers are read live from Google (kept 10 minutes by the API), so the first open of a period can take a few seconds.
const enc = encodeURIComponent;
const d = <T,>(r: { data: { data: T } }) => r.data.data;
const G = '/google';
const A = (id: string) => `${G}/accounts/${enc(id)}`;
const SLOW = { timeout: 60_000 };

const real = {
  accounts: async () => d<GoogleAccount[]>(await api.get(`${G}/accounts`)),
  createAccount: async (name: string, site: string | null) => d<GoogleSetup>(await api.post(`${G}/accounts`, { name, site })),
  setup: async (id: string) => d<GoogleSetup>(await api.get(`${A(id)}/setup`)),
  saveClient: async (id: string, p: GoogleClientSave) => d<GoogleSetup>(await api.put(`${A(id)}/client`, p)),
  /** Google's sign-in page for this account; the browser comes back to returnUrl with ?google=connected|partial|error. */
  signIn: async (id: string, returnUrl: string) => d<string>(await api.post(`${A(id)}/signin`, { returnUrl })),
  discover: async (id: string) => d<GoogleDiscovery>(await api.get(`${A(id)}/discover`, SLOW)),
  choose: async (id: string, p: GoogleChoice) => d<GoogleSetup>(await api.put(`${A(id)}/choose`, p, SLOW)),
  saveTag: async (id: string, p: GoogleTagSave) => (await api.put(`${A(id)}/tag`, p)).data as { data: GoogleSetup; message?: string },
  newLeadKey: async (id: string) => d<GoogleSetup>(await api.post(`${A(id)}/lead-key`)),
  saveOutcomes: async (id: string, outcomes: GoogleOutcome[]) => d<GoogleSetup>(await api.put(`${A(id)}/outcomes`, outcomes)),
  checks: async (id: string) => d<GoogleChecks>(await api.get(`${A(id)}/checks`, SLOW)),

  overview: async (q: GoogleRange) => d<GoogleOverview>(await api.get(`${G}/overview`, { params: q, ...SLOW })),
  pages: async (q: GoogleRange) => d<GooglePages>(await api.get(`${G}/pages`, { params: q, ...SLOW })),
  page: async (q: GoogleRange, path: string) => d<GooglePageDetail>(await api.get(`${G}/pages/detail`, { params: { ...q, path }, ...SLOW })),
  ads: async (q: GoogleRange & { level: AdsLevel }) => d<GoogleAds>(await api.get(`${G}/ads`, { params: q, ...SLOW })),
  leads: async (q: GoogleLeadQuery) => d<GoogleLeadPage>(await api.get(`${G}/leads`, { params: q })),

  reviews: async (brand: string | undefined, view: ReviewView) => d<GoogleReviews>(await api.get(`${G}/reviews`, { params: { brand, view } })),
  reviewCounts: async () => d<GoogleReviewCounts>(await api.get(`${G}/reviews/counts`)),
  saveReviewSettings: async (s: GoogleReviewSettings) => d<GoogleReviewSettings>(await api.put(`${G}/reviews/settings`, s)),
  saveReviewDraft: async (id: string, text: string) => d<GoogleReview>(await api.put(`${G}/reviews/${enc(id)}/draft`, { text })),
  postReviewReply: async (id: string, text: string) => d<GoogleReview>(await api.post(`${G}/reviews/${enc(id)}/reply`, { text })),
  skipReview: async (id: string) => d<GoogleReview>(await api.post(`${G}/reviews/${enc(id)}/skip`)),
  refreshReviews: async () => (await api.post(`${G}/reviews/refresh`, undefined, SLOW)).data.message as string,

  index: async (accountId: string, view: string) => d<GoogleIndex>(await api.get(`${G}/index`, { params: { accountId, view } })),
  inspect: async (accountId: string, url: string) => d<GoogleIndexItem>(await api.post(`${G}/index/inspect`, { url }, { params: { accountId }, ...SLOW })),
  submitSitemap: async (accountId: string, url?: string) => d<GoogleIndex>(await api.post(`${G}/index/sitemap`, { url }, { params: { accountId }, ...SLOW })),

  adsAdvice: async (accountId: string) => d<GoogleAdsAdvice>(await api.get(`${G}/ads/advice`, { params: { accountId }, ...SLOW })),
};

export type GoogleApi = typeof real;
/** Reviews, indexing and Ads suggestions (script 47); their example data lives in mockGoogleMore. */
export type GoogleMoreApi = Pick<GoogleApi, 'reviews' | 'reviewCounts' | 'saveReviewSettings' | 'saveReviewDraft' | 'postReviewReply' | 'skipReview' | 'refreshReviews' | 'index' | 'inspect' | 'submitSitemap' | 'adsAdvice'>;
export const googleService: GoogleApi = GOOGLE_MOCK ? { ...mockGoogle, ...mockGoogleMore } : real;

/** The API's reason, in its own words. */
export function googleError(err: unknown): string {
  const r = (err as { response?: { status?: number; data?: { message?: string } } })?.response;
  if (r?.data && typeof r.data === 'object' && r.data.message) return r.data.message;
  if (r?.status === 403) return 'You do not have permission for this.';
  if (err instanceof Error && err.message && !r) return err.message;
  return 'Something went wrong. Please try again.';
}
