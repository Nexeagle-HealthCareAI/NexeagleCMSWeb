// Marketing → Content Planner. Shapes as the CMS API sends them (ContentPlannerController, /api/v1/marketing/content).
// Dates are yyyy-MM-dd; "when" and times are India time.

export type Pillar = 'proof' | 'vita' | 'doctors' | 'patients' | 'founder' | 'data';
export type Voice = 'founder' | 'nexeagle' | 'doctordekho';
export type ChannelStatus = 'draft' | 'review' | 'approved' | 'scheduled' | 'posted' | 'skipped';
export type Mode = 'direct' | 'hand';
export type Stage = 'idea' | 'brief' | 'writing' | 'review' | 'ready' | 'published';

export interface PlannerCard {
  contentId: string;
  channelId?: string | null;
  title: string;
  pillar?: Pillar | null;
  voice?: Voice | null;
  series?: string | null;
  time?: string | null;
  format?: string | null;
  stage: Stage;
  status?: ChannelStatus | null;
  mode?: Mode | null;
}

export interface PlannerSlot { slotId: string; time: string; format: string; voice?: Voice | null }

export interface PlannerCell { day: string; pieces: PlannerCard[]; emptySlots: PlannerSlot[] }

export interface PlannerRow { platform: string; label: string; cells: PlannerCell[] }

export interface PlannerWeek {
  weekStart: string;
  theme?: string | null;
  recordingAt?: string | null;
  recordingNote?: string | null;
  days: string[];
  rows: PlannerRow[];
  unscheduled: PlannerCard[];
  slots: number;
  slotsFilled: number;
  review: number;
  scheduled: number;
  byHandDue: number;
}

export interface PlannerChannel {
  channelId: string;
  platform: string;
  label: string;
  when?: string | null;
  mode: Mode;
  status: ChannelStatus;
  postUrl?: string | null;
  postedAt?: string | null;
}

export interface PlannerPiece {
  contentId: string;
  site: 'nexeagle' | 'doctordekho';
  kind: string;
  title: string;
  stage: Stage;
  pillar?: Pillar | null;
  seriesId?: string | null;
  seriesName?: string | null;
  voice?: Voice | null;
  weekStart?: string | null;
  mainText?: string | null;
  recordingNote?: string | null;
  ownerUserId?: string | null;
  dueDate?: string | null;
  url?: string | null;
  channels: PlannerChannel[];
  createdAt: string;
  updatedAt: string;
}

export interface ChannelSave { platform: string; when?: string | null; mode?: Mode; status?: ChannelStatus }

export interface PieceSave {
  site?: string;
  title: string;
  stage?: Stage;
  pillar?: Pillar | null;
  seriesId?: string | null;
  voice?: Voice | null;
  weekStart?: string | null;
  mainText?: string | null;
  recordingNote?: string | null;
  channels: ChannelSave[];
}

export interface PlannerSeries {
  seriesId: string;
  name: string;
  pillar?: Pillar | null;
  platforms?: string | null;
  rhythm?: string | null;
  isActive: boolean;
  planned: number;
  posted: number;
}

export interface PlannerMix {
  month: string;
  pieces: number;
  withoutPillar: number;
  pillars: { key: Pillar; name: string; count: number; share: number; target: number }[];
  series: PlannerSeries[];
  slotsInMonth: number;
  slotsFilled: number;
  byFounder: number;
  byHandWaiting: number;
}

export interface WeekSave { theme?: string | null; recordingAt?: string | null; recordingNote?: string | null }

// ── Publishing, results and consent (script 61) ──

export interface Checks { must: string[]; should: string[] }

export interface DuePost {
  channelId: string; contentId: string; title: string; platform: string; label: string;
  when: string; overdue: boolean; action: 'hand' | 'compose'; status: ChannelStatus; mainText?: string | null;
}

export interface ResultRow {
  channelId: string; contentId: string; title: string; pillar?: Pillar | null; series?: string | null; platform: string; label: string;
  postedAt?: string | null; postUrl?: string | null; views?: number | null; likes?: number | null; comments?: number | null;
  shares?: number | null; clicks?: number | null; doctorComments?: number | null; source: 'social' | 'typed' | 'none';
}

export interface ResultTotal { key: string; label: string; posts: number; views: number; engagement: number; doctorComments: number; clicks: number; joined: number }

export interface Results { month: string; posts: ResultRow[]; byPlatform: ResultTotal[]; byPillar: ResultTotal[]; bySeries: ResultTotal[]; missing: number }

export interface ResultSave { views?: number | null; likes?: number | null; comments?: number | null; shares?: number | null; clicks?: number | null; doctorComments?: number | null }

export type ConsentKind = 'hospital' | 'centre' | 'doctor' | 'person';
export type ConsentStatus = 'asked' | 'agreed' | 'refused' | 'withdrawn';

export interface Consent {
  consentId: string; name: string; otherNames: string[]; kind: ConsentKind; covers: string[]; status: ConsentStatus;
  until?: string | null; letterDocId?: string | null; notes?: string | null; updatedBy?: string | null; updatedAt: string; mayName: boolean;
}

export interface ConsentSave {
  name: string; otherNames?: string[]; kind: ConsentKind; covers?: string[]; status: ConsentStatus; until?: string | null; letterDocId?: string | null; notes?: string | null;
}
