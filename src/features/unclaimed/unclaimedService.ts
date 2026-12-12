import { api } from '../../services/api';
import { useCountsStore } from '../../store/useCountsStore';

// Unclaimed doctors on Doctor Dekho (claude/unclaimed-doctors-plan.md): doctors whose hospital is not on 1HMS, listed by the team.
// CMS API /api/v1/unclaimed relays to 1HMSAPI, which keeps the profiles, the appointment requests, help calls and follow-ups and
// enforces every rule. Answers are { success, data } with 1HMS's own shapes in data. Patient numbers come back in full only for
// people with requests.handle; everyone else sees 98XXXXXX10.

export const PERM = {
  view: 'unclaimed.view',
  edit: 'unclaimed.edit',
  publish: 'unclaimed.publish',
  handle: 'requests.handle',
} as const;

export interface ScheduleDay { day: string; from: string; to: string }

export interface Clinic {
  clinicId: string;
  name: string;
  kind: string;
  address?: string | null;
  landmark?: string | null;
  city: string;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  receptionPhone?: string | null;
}

export interface Chamber {
  chamberId: string;
  isPrimary: boolean;
  days: ScheduleDay[];
  tokenStartTime?: string | null;
  walkInMode: string;
  fee?: number | null;
  freeFollowUpDays?: number | null;
  clinic: Clinic;
}

export interface Profile {
  id: string;
  name: string;
  slug: string;
  gender?: string | null;
  specialty?: string | null;
  specialtyCategory?: string | null;
  focusAreas?: string | null;
  qualifications?: string | null;
  experienceYears?: number | null;
  languages?: string | null;
  registrationChecked: boolean;
  lastVerifiedAt?: string | null;
  acceptsRequests: boolean;
  chambers: Chamber[];
}

export interface DoctorAdmin {
  profile: Profile;
  status: 'draft' | 'published' | 'delisted' | 'claimed';
  specialityId: string;
  /** Team only: the doctor's own numbers, and each clinic's numbers besides reception. */
  contactPhones?: string[];
  clinicPhones?: { clinicId: string; otherPhones: string[] }[];
  registrationNumber?: string | null;
  registrationCouncil?: string | null;
  registrationYear?: number | null;
  registrationVerifiedAt?: string | null;
  delistReason?: string | null;
  reviewFlaggedAt?: string | null;
  reviewFlagReason?: string | null;
  source: string;
  sourceNote?: string | null;
  consentStatus: string;
  lastVerifiedBy?: string | null;
  publishedAt?: string | null;
  dueForRecheck: boolean;
  publishProblems: string[];
  requests30: number;
  visits30: number;
  leads30: number;
}

export interface DoctorRow {
  id: string;
  name: string;
  specialty?: string | null;
  city?: string | null;
  clinicName?: string | null;
  status: string;
  lastVerifiedAt?: string | null;
  dueForRecheck: boolean;
  flagged: boolean;
  requests30: number;
}

export interface Specialty { id: string; name: string; patientFacingName?: string | null; category?: string | null }

export interface ClinicWrite {
  clinicId?: string | null;
  name: string;
  city: string;
  address?: string;
  landmark?: string;
  receptionPhone?: string;
  /** Up to three more numbers for the team; never shown on Doctor Dekho. */
  otherPhones?: string[];
  requestPhone?: string;
  acceptsRequests: boolean;
  whatsAppOptIn: boolean;
  whatsAppNumber?: string;
  source?: string;
  consentStatus?: string;
}

export interface ChamberWrite {
  chamberId?: string | null;
  clinicId?: string | null;
  newClinic?: ClinicWrite | null;
  /** A listed clinic's numbers besides reception (team only), when changed on the doctor's page; left out, they stay as they are. */
  clinicOtherPhones?: string[];
  isPrimary: boolean;
  days: ScheduleDay[];
  tokenStartTime?: string;
  walkInMode: string;
  fee?: number | null;
  freeFollowUpDays?: number | null;
}

export interface DoctorWrite {
  fullName: string;
  gender?: string | null;
  specialityId: string;
  focusAreas?: string;
  qualifications?: string;
  experienceYears?: number | null;
  languages?: string;
  /** Up to three of the doctor's own numbers for the team; never shown on Doctor Dekho. */
  contactPhones?: string[];
  registrationNumber?: string;
  registrationCouncil?: string;
  registrationYear?: number | null;
  source: string;
  sourceNote?: string;
  consentStatus: string;
  verified: boolean;
  chambers: ChamberWrite[];
}

export interface RequestRow {
  id: string;
  reference: string;
  patient: string;
  mobile: string;
  doctorName: string;
  clinicName: string;
  clinicPhone?: string | null;
  preferredDate: string;
  preferredSlot: string;
  status: string;
  route?: string | null;
  /** False when the patient gave a number without the WhatsApp code: call the patient before the clinic. */
  mobileVerified?: boolean;
  linkState?: string | null;
  dueAt: string;
  overdue: boolean;
  assignedTo?: string | null;
  createdAt: string;
  confirmedDate?: string | null;
  confirmedTime?: string | null;
  language?: string | null;
  reason?: string | null;
  days: ScheduleDay[];
}

export interface HistoryRow { at: string; actorType: string; actorId?: string | null; status?: string | null; note?: string | null; messageSent?: string | null }
export interface Partner { doctorId: string; name: string; specialty?: string | null; hospitalName: string; city: string }
export interface RequestDetail { request: RequestRow; history: HistoryRow[]; alternatives: Partner[] }

export interface HelpCallRow {
  id: string;
  reference: string;
  patient: string;
  mobile: string;
  town?: string | null;
  topic?: string | null;
  words?: string | null;
  language: string;
  callBy: string;
  fromPage?: string | null;
  status: string;
  dueAt: string;
  overdue: boolean;
  attempts: number;
  assignedTo?: string | null;
  createdAt: string;
}

export type FollowUpView = 'today' | 'waiting' | 'noshow' | 'feedback' | 'due' | 'sales';
export interface FollowUpRow { id: string; reference: string; patient: string; mobile: string; doctorName: string; clinicName: string; visit: string; status: string; what: string }
export interface SalesRow { clinicId: string; clinicName: string; city: string; requests30: number; visits30: number; whatsAppOptIn: boolean; monthlySummarySentAt?: string | null }
export interface FollowUpCounts { today: number; waiting: number; noShow: number; feedback: number; due: number; sales: number }

export interface Summary {
  published: number;
  drafts: number;
  dueForRecheck: number;
  flagged: number;
  openRequests: number;
  overdueRequests: number;
  openHelpCalls: number;
  claimsToCheck?: number;
  followUps: FollowUpCounts;
  requests30: number;
  confirmed30: number;
  visits30: number;
  medianMinutesToConfirm30?: number | null;
  leads30: number;
}

export interface QuickRead {
  doctorName?: string | null;
  specialty?: string | null;
  qualifications?: string | null;
  clinicName?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  phoneKind?: 'mobile' | 'landline' | null;
  days: ScheduleDay[];
  fee?: number | null;
  unsure: string[];
}

export type ClaimView = 'check' | 'waiting' | 'approved' | 'rejected' | 'hms';
export interface ClaimRow {
  claimId: string;
  doctorId: string;
  doctorName: string;
  clinicName?: string | null;
  city?: string | null;
  claimantName: string;
  claimantRole: 'doctor' | 'clinic_staff';
  registrationNumber?: string | null;
  registrationCouncil?: string | null;
  ourRegistrationNumber?: string | null;
  registrationMatches?: boolean | null;
  corrections?: string | null;
  wantsOneHms: boolean;
  oneHmsStatus?: string | null;
  codeSentTo?: string | null;
  codeVerifiedAt?: string | null;
  requestLinksConsent: boolean;
  status: 'code_sent' | 'needs_call' | 'verified' | 'approved' | 'rejected' | 'expired';
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  createdAt: string;
  claimed: boolean;
}
export interface LinkCandidate { doctorId: string; name: string; hospitalName?: string | null; city?: string | null; licenseNumber?: string | null; registrationMatches: boolean; nameScore: number; score: number }

/** One piece of work in Today. type: request, help, follow, claim, recheck, flag. */
export interface TodayItem {
  key: string;
  type: 'request' | 'help' | 'follow' | 'claim' | 'recheck' | 'flag';
  refId: string;
  doctorId?: string | null;
  title: string;
  subtitle: string;
  dueAt?: string | null;
  late: boolean;
  score: number;
  why: string;
  callWho?: string | null;
  callNumber?: string | null;
  language?: string | null;
  assignedTo?: string | null;
  status?: string | null;
  facts: { k: string; v: string }[];
  preferredDate?: string | null;
  preferredSlot?: string | null;
  view?: string | null;
}

/** The Doctor Dekho section's Overview (1HMSAPI /internal/unclaimed/overview). */
export interface Overview {
  days: number;
  tiles: { key: string; label: string; value: string; note: string; good?: boolean | null }[];
  funnel: { label: string; count: number }[];
  biggestDrop?: number | null;
  specialties: string[];
  coverage: { town: string; cells: { specialty: string; partners: number; unclaimed: number; pageVisits: number; foundNobody: boolean }[] }[];
  readyClinics: { clinicId: string; name: string; city?: string | null; visits30: number; requests30: number; claimed: boolean; claimId?: string | null; oneHmsStatus?: string | null; why: string }[];
}

export interface DuplicateMatch { doctorId: string; name: string; status: string; clinicName?: string | null; city?: string | null; reason: 'registration' | 'name' }

export interface ImportResult { row: number; ok: boolean; problems: string[]; doctorId?: string | null }

/** 1HMS's message from a refused request (and a 422's list of problems), else a generic one. */
/** Tells an open Doctors list that doctors were added or changed, so it loads again (the Add a doctor pop-up sits over the list). */
export const DOCTORS_CHANGED = 'ud:doctors-changed';
export function notifyDoctorsChanged() { window.dispatchEvent(new Event(DOCTORS_CHANGED)); }

export function errorMessage(err: unknown): string {
  const data = (err as { response?: { data?: { message?: string; diagnostic?: string } } })?.response?.data;
  if (data?.diagnostic && data.diagnostic.includes('\n')) return data.diagnostic.split('\n').join(' ');
  return data?.message || 'Something went wrong. Please try again.';
}

const U = '/unclaimed';
const data = <T,>(r: { data?: { data?: T } }, fallback: T): T => (r.data?.data ?? fallback);

// The shared api client defaults to JSON, and axios then turns FormData into JSON: uploads must say they are multipart, as the
// other CMS uploads do, or the server sees no photo, text or file.
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

// Every change made here (an outcome, a claim decision, a save) also refreshes Work today's count in the menu at once, instead of
// leaving the old number for up to a minute.
const refreshCount = () => { void useCountsStore.getState().refreshDoctorDekho(); };
const changes = {
  post: async <T = unknown>(...a: Parameters<typeof api.post>) => { const r = await api.post<T>(...a); refreshCount(); return r; },
  put: async <T = unknown>(...a: Parameters<typeof api.put>) => { const r = await api.put<T>(...a); refreshCount(); return r; },
  delete: async <T = unknown>(...a: Parameters<typeof api.delete>) => { const r = await api.delete<T>(...a); refreshCount(); return r; },
};

export const unclaimedService = {
  overview: async (days: number) => data<Overview | null>(await api.get(`${U}/overview`, { params: { days } }), null),
  today: async (mine: boolean) => data<TodayItem[]>(await api.get(`${U}/today`, { params: { mine: mine || undefined } }), []),
  duplicates: async (q: { name?: string; registrationNumber?: string; city?: string; except?: string }) =>
    data<DuplicateMatch[]>(await api.get(`${U}/doctors/duplicates`, {
      params: { name: q.name || undefined, registrationNumber: q.registrationNumber || undefined, city: q.city || undefined, except: q.except || undefined },
    }), []),
  summary: async () => data<Summary | null>(await api.get(`${U}/summary`), null),
  specialties: async () => data<Specialty[]>(await api.get(`${U}/specialties`), []),
  clinics: async (city?: string, search?: string) => data<Clinic[]>(await api.get(`${U}/clinics`, { params: { city: city || undefined, search: search || undefined } }), []),

  doctors: async (filter: { status?: string; city?: string; recheck?: boolean; flagged?: boolean; search?: string; page?: number }) =>
    data<{ items: DoctorRow[]; total: number }>(await api.get(`${U}/doctors`, {
      params: {
        status: filter.status || undefined, city: filter.city || undefined, recheck: filter.recheck || undefined,
        flagged: filter.flagged || undefined, search: filter.search || undefined, page: filter.page ?? 1, pageSize: 50,
      },
    }), { items: [], total: 0 }),
  doctor: async (id: string) => data<DoctorAdmin | null>(await api.get(`${U}/doctors/${id}`), null),
  create: async (body: DoctorWrite) => data<{ doctorId: string; status: string }>(await changes.post(`${U}/doctors`, body), { doctorId: '', status: '' }),
  update: async (id: string, body: DoctorWrite) => data<{ doctorId: string; status: string }>(await changes.put(`${U}/doctors/${id}`, body), { doctorId: id, status: '' }),
  publish: async (id: string) => { await changes.post(`${U}/doctors/${id}/publish`); },
  delist: async (id: string, reason: string) => { await changes.post(`${U}/doctors/${id}/delist`, { reason }); },
  verified: async (id: string) => { await changes.post(`${U}/doctors/${id}/verified`); },
  registrationChecked: async (id: string) => { await changes.post(`${U}/doctors/${id}/registration-checked`); },
  clearFlag: async (id: string) => { await changes.post(`${U}/doctors/${id}/clear-flag`); },

  quickRead: async (photo: File | null, text: string) => {
    const form = new FormData();
    if (photo) form.append('photo', photo);
    if (text.trim()) form.append('text', text.trim());
    return data<QuickRead | null>(await changes.post(`${U}/quick-read`, form, { ...MULTIPART, timeout: 60_000 }), null);
  },
  template: async () => (await api.get(`${U}/import/template`, { responseType: 'blob' })).data as Blob,
  importFile: async (file: File, commit: boolean) => {
    const form = new FormData();
    form.append('file', file);
    return data<{ results: ImportResult[]; ready: number; created?: number; committed: boolean }>(
      await changes.post(`${U}/import`, form, { ...MULTIPART, params: commit ? { commit: true } : undefined, timeout: 120_000 }),
      { results: [], ready: 0, committed: false });
  },

  requests: async (filter: { status?: string; overdue?: boolean; assignedTo?: string }) =>
    data<RequestRow[]>(await api.get(`${U}/requests`, { params: { status: filter.status || undefined, overdue: filter.overdue || undefined, assignedTo: filter.assignedTo || undefined } }), []),
  request: async (id: string) => data<RequestDetail | null>(await api.get(`${U}/requests/${id}`), null),
  assignRequest: async (id: string, to: string | null) => { await changes.post(`${U}/requests/${id}/assign`, { to }); },
  outcome: async (id: string, body: { status: string; date?: string; time?: string; tokenNote?: string; note?: string; notify?: boolean }) => {
    await changes.post(`${U}/requests/${id}/outcome`, body);
  },

  helpCalls: async (status?: string) => data<HelpCallRow[]>(await api.get(`${U}/help-calls`, { params: { status: status || undefined } }), []),
  helpCall: async (id: string) => data<{ call: HelpCallRow; history: HistoryRow[] } | null>(await api.get(`${U}/help-calls/${id}`), null),
  helpCallOutcome: async (id: string, body: { status: string; note?: string; doctorId?: string; chamberId?: string; request?: unknown }) => {
    await changes.post(`${U}/help-calls/${id}/outcome`, body);
  },

  claims: async (view: ClaimView) => data<ClaimRow[]>(await api.get(`${U}/claims`, { params: { view } }), []),
  approveClaim: async (id: string, note: string) => { await changes.post(`${U}/claims/${id}/approve`, { note: note || null }); },
  rejectClaim: async (id: string, note: string) => { await changes.post(`${U}/claims/${id}/reject`, { note }); },
  oneHms: async (id: string, status: string) => { await changes.post(`${U}/claims/${id}/one-hms`, { status }); },
  linkCandidates: async (doctorId: string) => data<LinkCandidate[]>(await api.get(`${U}/doctors/${doctorId}/link-candidates`), []),
  linkTo1hms: async (doctorId: string, partnerDoctorId: string) => { await changes.post(`${U}/doctors/${doctorId}/claim`, { doctorId: partnerDoctorId }); },

  followUpCounts: async () => data<FollowUpCounts | null>(await api.get(`${U}/follow-ups/counts`), null),
  followUps: async (view: Exclude<FollowUpView, 'sales'>) => data<FollowUpRow[]>(await api.get(`${U}/follow-ups`, { params: { view } }), []),
  sales: async () => data<SalesRow[]>(await api.get(`${U}/follow-ups/sales`), []),
  handled: async (id: string, note?: string) => { await changes.post(`${U}/follow-ups/${id}/handled`, { note: note || null }); },
};

// ---- small helpers shared by the pages ----------------------------------------------------------------------------------

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Mon–Sat 10:00–14:00" style summary of a chamber's days. */
export function daysText(days: ScheduleDay[]): string {
  if (days.length === 0) return 'No OPD days';
  const groups = new Map<string, string[]>();
  for (const d of days) {
    const key = `${d.from}–${d.to}`;
    groups.set(key, [...(groups.get(key) ?? []), d.day]);
  }
  return [...groups.entries()].map(([hours, list]) => `${list.join(', ')} ${hours}`).join(' · ');
}

/**
 * The 1HMS API stores times in UTC and sends them without a zone ("2026-12-07T05:47:00"), which the browser would read as
 * local time, 5½ hours out in India. A time with no zone is read as UTC; a bare date ("2026-12-09") is left as a date.
 */
export function utcDate(iso: string): Date {
  return new Date(/T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(iso) ? `${iso}Z` : iso);
}

export const when = (iso?: string | null) => (iso ? utcDate(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');
export const day = (iso?: string | null) => (iso ? utcDate(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '');

/** "in 42 min" / "12 min late" against a due time. */
export function dueText(dueAt: string, now = Date.now()): string {
  const mins = Math.round((utcDate(dueAt).getTime() - now) / 60000);
  if (mins >= 0) return mins < 60 ? `in ${mins} min` : `in ${Math.floor(mins / 60)} h ${mins % 60} min`;
  const late = -mins;
  return late < 60 ? `${late} min late` : `${Math.floor(late / 60)} h ${late % 60} min late`;
}

export const STATUS_LABEL: Record<string, string> = {
  new: 'New', calling: 'Calling', sent: 'Link sent', confirmed: 'Confirmed', suggested: 'Other time offered', declined: 'Declined',
  expired: 'Expired', cancelled: 'Cancelled', visited: 'Visited', no_show: "Didn't go",
  draft: 'Draft', published: 'Published', delisted: 'Delisted', claimed: 'Claimed',
  code_sent: 'Waiting for code', needs_call: 'Call the clinic', verified: 'Code verified', approved: 'Approved', rejected: 'Not genuine',
  no_answer: 'No answer', booked: 'Booked', requested: 'Request made', visit_details_sent: 'Details sent', emergency_advised: 'Told to call 108', closed: 'Closed',
};
