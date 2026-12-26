// Marketing → Manage Website (CMS API: WebsiteController, /api/v1/website). Shapes match WebsiteModels.cs.

export type Site = 'doctordekho' | 'nexeagle';

export interface Place {
  placeId: string;
  site: Site;
  city: string;
  state: string;
  area?: string | null;
  alsoKnownAs?: string | null;
  isActive: boolean;
  sortOrder: number;
  cityId: string;
  areaSlug?: string | null;
  updatedByName?: string | null;
  updatedAt: string;
}

export interface PlaceSave {
  site?: Site;
  city?: string;
  state?: string;
  area?: string | null;
  alsoKnownAs?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

export interface FaqItem { q: string; a: string }

export interface PageSection { heading: string; body: string }
export interface PageLink { text: string; path: string }
export interface PageAbout { about: string[]; alternateNames: string[] }
/** Script 65 slots, shown in the sites' CMS slot. */
export interface PageSlots { sections?: PageSection[]; links?: PageLink[]; introHi?: string | null; about?: PageAbout }

export interface PageTextDraft extends PageSlots {
  title?: string | null;
  description?: string | null;
  intro?: string | null;
  faq: FaqItem[];
  note?: string | null;
  byName?: string | null;
  at?: string | null;
}

export interface PageText extends PageSlots {
  site: Site;
  path: string;
  url: string;
  mainKeyword?: string | null;
  title?: string | null;
  description?: string | null;
  intro?: string | null;
  faq: FaqItem[];
  liveAt?: string | null;
  liveByName?: string | null;
  draft?: PageTextDraft | null;
}

export interface PageTextSave extends PageSlots {
  site: Site;
  path: string;
  mainKeyword?: string | null;
  title?: string | null;
  description?: string | null;
  intro?: string | null;
  faq?: FaqItem[];
  note?: string | null;
}

export type CoverageStatus = 'no-doctors' | 'no-pages' | 'not-shown' | 'page-two' | 'low-clicks' | 'good';

export interface CoverageCell {
  specialty: string;
  path: string;
  exists: boolean;
  impressions: number;
  clicks: number;
  position?: number | null;
  hasPageText: boolean;
}

export interface CoverageRow {
  city: string;
  state: string;
  area?: string | null;
  path: string;
  served: boolean;
  doctors?: number | null;
  pages: number;
  conditionPages: number;
  impressions: number;
  clicks: number;
  position?: number | null;
  status: CoverageStatus;
  advice: string;
  cells: CoverageCell[];
}

export interface Coverage {
  site: Site;
  specialties: string[];
  rows: CoverageRow[];
  sitemapPages: number;
  sitemapRead: boolean;
  sitemapError?: string | null;
  from: string;
  to: string;
}

export type FixKind = 'duplicate-doctor' | 'page-two' | 'low-clicks' | 'topic-name' | 'draft-waiting' | 'no-doctors' | 'opportunity';

export interface FixItem {
  kind: FixKind | string;
  title: string;
  detail: string;
  path?: string | null;
  otherPath?: string | null;
  impressions: number;
  position?: number | null;
  priority: number;
  action: string;
  /** The page as people would name it ("Urologists in Purnia"). */
  label?: string | null;
  /** For a draft waiting: what it would put live. */
  draft?: PageTextDraft | null;
}

export interface WorkPage {
  path: string;
  label: string;
  kind: 'specialty' | 'condition' | 'doctor' | 'hospital' | 'article' | 'home' | 'other' | string;
  impressions: number;
  clicks: number;
  position?: number | null;
  hasText: boolean;
  hasDraft: boolean;
  canSuggest: boolean;
}

export interface WebsiteToday {
  site: Site;
  impressions: number;
  previousImpressions: number;
  clicks: number;
  position?: number | null;
  draftsWaiting: number;
  placesServed: number;
  placesWithoutPages: number;
  tasks: FixItem[];
}

export interface PageCheckItem { name: string; pass: boolean; advice: string }

export interface PageCheck {
  url: string;
  status: number;
  milliseconds: number;
  bytes: number;
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  headings: string[];
  schemaTypes: string[];
  words: number;
  internalLinks: number;
  noIndex: boolean;
  passed: number;
  checks: PageCheckItem[];
}

// ── Doctors: each Doctor Dekho doctor's page and the links to it (script 48) ──────────

export type ListingStatus = 'Unknown' | 'Asked' | 'Linked' | 'NoListing' | 'Declined';

export interface DoctorPresence {
  key: string;
  name: string;
  kind: 'partner' | 'unclaimed';
  specialty?: string | null;
  city?: string | null;
  pageUrl: string;
  shareUrl: string;
  gaps: string[];
  impressions: number;
  clicks: number;
  listingStatus: ListingStatus;
  listingVisits: number;
  badgeVisits: number;
  badgePages: string[];
  askedAt?: string | null;
  askedBy?: string | null;
  note?: string | null;
  messageEn: string;
  messageHi: string;
  clinic?: string | null;
  address?: string | null;
  phone?: string | null;
  listings: DoctorListing[];
  listingProblems: number;
}

export interface DoctorListing {
  directory: string; name: string; why: string; searchUrl: string;
  /** Unchecked, Listed or NotListed */
  status: string;
  url?: string | null; foundName?: string | null; foundPhone?: string | null; foundAddress?: string | null;
  problems: string[]; note?: string | null; checkedBy?: string | null; viaClaude: boolean; checkedAt?: string | null;
}

export interface DoctorListingSave { status: 'Listed' | 'NotListed'; url?: string; foundName?: string; foundPhone?: string; foundAddress?: string; note?: string }

export interface DoctorPresenceList {
  items: DoctorPresence[];
  counts: { doctors: number; withGaps: number; listingLinked: number; listingAsked: number; withBadge: number };
  refreshedAt?: string | null;
  problem?: string | null;
}

// ── SEO monitor (CMS API: SeoMonitorService, script 50) ─────────────────────

export interface TownRank {
  town: string; searches: number; impressions: number; previousImpressions: number; clicks: number;
  position: number | null; previousPosition: number | null; top3: number; top10: number; pageTwo: number; drops: number; gains: number;
}

export interface RankMove {
  query: string; town: string | null; page: string | null; pageLabel: string | null; position: number | null; previousPosition: number | null;
  impressions: number; previousImpressions: number;
  /** fell-off-page-one, dropped, vanished; gains: page-one, climbed */
  kind: string; plain: string; priority: number;
}

export interface Ranks {
  site: Site; from: string | null; to: string | null; previousFrom: string | null; previousTo: string | null;
  towns: TownRank[]; drops: RankMove[]; gains: RankMove[]; problem: string | null;
}

export interface SeoIssue {
  kind: string; path: string; otherPath: string | null; label: string | null; plain: string; action: string; impressions: number; priority: number;
}

export interface Uptime { up: boolean; lastCheck: string | null; lastMs: number; upPercent: number | null; outages: number; lastOutageAt: string | null; lastOutageMinutes: number | null }

export interface Vital {
  path: string; label: string | null; lcpMs: number | null; inpMs: number | null; cls: number | null; category: string | null; source: string | null;
  score: number | null; plain: string; good: boolean; checkedAt: string; error: string | null;
}

export interface IndexNow {
  enabled: boolean; keyUrl: string | null; lastSentAt: string | null; lastStatus: number | null; lastCount: number | null;
  lastError: string | null; plain: string; total: number; waiting: number;
}

export interface SiteHealth {
  indexNow: IndexNow;
  site: Site; sitemapPages: number; pagesRead: number; oldestRead: string | null; uptime: Uptime; vitals: Vital[]; issues: SeoIssue[];
  counts: Record<string, number>;
}

export interface AiCrawler { bot: string; owner: string; use: string; allowed: boolean; group: string }
export interface AiVisits { engine: string; sessions: number; previousSessions: number }
export interface AiCheck {
  checkId: string; question: string; engine: string; mentioned: boolean; cited: boolean; citedUrl: string | null; others: string | null;
  note: string | null; checkedBy: string; viaClaude: boolean; checkedAt: string;
}
export interface AiCheckSave { site: Site; question: string; engine: string; mentioned: boolean; cited: boolean; citedUrl?: string; others?: string; note?: string }
export interface AiQuestion { question: string; why: string; lastChecked: string | null; lastMentioned: boolean | null }

export interface AiSearch {
  site: Site; crawlers: AiCrawler[]; robotsError: string | null; llmsTxt: boolean; llmsTxtStatus: number; visits: AiVisits[]; visitsProblem: string | null;
  questions: AiQuestion[]; checks: AiCheck[]; checked: number; mentioned: number; cited: number;
}

export interface SeoReport { reportId: string; site: Site; weekEnd: string; text: string; createdAt: string }

export interface ConditionName {
  slug: string; name: string; hindi: string | null; hinglish: string | null; builtIn: boolean; impressions: number; pages: number;
  updatedBy: string | null; updatedAt: string | null;
}

// ── Doctors found on Google: a call list for adding doctors to Doctor Dekho (CMS script 53) ──────────
/** What Google shows for a place now: read when the list opens, never stored by the CMS. */
export interface GooglePlaceNow { name: string; address: string | null; phone: string | null; mapsUrl: string | null; website: string | null; hours: string[]; closedForGood: boolean; }
export type GoogleLeadStatus = 'ToCall' | 'NoAnswer' | 'CallBack' | 'Added' | 'Declined' | 'NotADoctor' | 'Closed';
export interface GoogleDoctorLead {
  placeId: string; town: string; speciality: string; status: GoogleLeadStatus; statusLabel: string; note: string | null; doctorsAdded: number;
  updatedByName: string | null; updatedAt: string | null; foundAt: string; google: GooglePlaceNow | null;
}
export interface GoogleDoctorTown { key: string; name: string; found: number; toCall: number; added: number; doctorsAdded: number; }
export interface GoogleDoctorLeads { configured: boolean; towns: GoogleDoctorTown[]; items: GoogleDoctorLead[]; total: number; page: number; pageSize: number; statuses: Record<string, string>; }
export interface GoogleDoctorLeadSave { status: GoogleLeadStatus; note?: string | null; doctorsAdded?: number | null; }
export interface GoogleDoctorSearch { town: string; searches: number; found: number; new: number; error: string | null; }

// ── Progress (CMS script 54): is the SEO work paying off, week by week ──────────────────────────
export interface ProgressTownWeek { town: string; impressions: number; clicks: number; pageOne: number; position: number | null; }
export interface ProgressWeek { from: string; to: string; towns: ProgressTownWeek[]; pagesInGoogle: number | null; healthProblems: number | null; healthDay?: string | null; }
export interface ProgressHeadline {
  clicks: number; previousClicks: number; impressions: number; previousImpressions: number; pageOne: number; previousPageOne: number; top3: number;
  appointments: number | null; appointmentsNote: string | null;
}
/** One area of site health, judged on its own. */
export interface HealthArea { key: string; title: string; state: 'good' | 'work' | 'none'; big: string; lines: string[]; link: string | null; linkLabel: string | null; }
export interface ProgressWork { key: string; label: string; done: number; of: number | null; }
export interface ProgressGap { title: string; detail: string; link: string | null; linkLabel: string | null; }
export interface Progress {
  site: Site; town: string | null; since: string; from: string | null; to: string | null; searchProblem: string | null;
  headline: ProgressHeadline; weeks: ProgressWeek[]; towns: TownRank[]; townNames: string[]; drops: RankMove[]; dropNote: string | null;
  health: HealthArea[]; notInGoogle: number | null; notInGoogleWhy: { label: string; count: number }[]; work: ProgressWork[]; gaps: ProgressGap[];
}

// ── Doctor records (CMS script 55): every doctor and hospital the team knows, in one sheet ────────
export type DoctorRecordSource = 'DoctorDekho' | 'Unclaimed' | 'Call' | 'Import' | 'Manual' | 'Google';
export interface DoctorRecordRow {
  /** dd:… a Doctor Dekho or unclaimed doctor, rec:… a row the team typed, g:… a Google place to call. */
  id: string; source: DoctorRecordSource; sourceLabel: string; kind: 'Doctor' | 'Hospital';
  /** Null for a Google place: its name is Google's, shown only on request and never saved. */
  name: string | null; qualifications: string | null; speciality: string | null; clinic: string | null; address: string | null;
  town: string | null; pincode: string | null; phone: string | null; status: string; statusLabel: string; gaps: string[];
  note: string | null; placeId: string | null; pageUrl: string | null; editable: boolean; updatedByName: string | null; updatedAt: string | null;
}
export interface DoctorRecords { rows: DoctorRecordRow[]; counts: Record<string, number>; statuses: Record<string, string>; sources: Record<string, string>; placesConfigured: boolean; }
export interface DoctorRecordSave {
  kind?: 'Doctor' | 'Hospital'; name: string; qualifications?: string | null; speciality?: string | null; clinic?: string | null; address?: string | null;
  town?: string | null; pincode?: string | null; phone?: string | null; placeId?: string | null; status?: string | null; note?: string | null;
}
export interface DoctorRecordImportResult { added: number; same: number; problems: string[]; }
