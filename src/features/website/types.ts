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

export interface PageTextDraft {
  title?: string | null;
  description?: string | null;
  intro?: string | null;
  faq: FaqItem[];
  note?: string | null;
  byName?: string | null;
  at?: string | null;
}

export interface PageText {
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

export interface PageTextSave {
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
}

export interface DoctorPresenceList {
  items: DoctorPresence[];
  counts: { doctors: number; withGaps: number; listingLinked: number; listingAsked: number; withBadge: number };
  refreshedAt?: string | null;
  problem?: string | null;
}
