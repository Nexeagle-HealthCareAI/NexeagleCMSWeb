// Marketing → 1,000-doctor drive. Shapes as the CMS API sends them (DriveController, /api/v1/marketing/drive).

export type JoinStage = 'Waiting' | 'Talking' | 'Demo' | 'Live' | 'Lost';
export type Opens = 'whatsapp' | 'page';

export interface DriveCountRow { key: string; label: string; joined: number; demo: number; live: number; best?: string | null }

export interface DriveJoin {
  joinId: string;
  who: string;
  via: 'whatsapp' | 'form';
  code?: string | null;
  platform?: string | null;
  platformLabel: string;
  city?: string | null;
  state?: string | null;
  stage: JoinStage;
  contactId?: string | null;
  leadId?: string | null;
  joinedAt: string;
}

export interface DriveOverview {
  target: number;
  startsOn?: string | null;
  joined: number;
  demo: number;
  live: number;
  waiting: number;
  platforms: DriveCountRow[];
  states: DriveCountRow[];
  noState: number;
  /** Joins by the product their lead wants; a lead can want several (MARKETING-37). */
  products?: DriveCountRow[];
  latest: DriveJoin[];
}

export interface DriveLink {
  linkId: string;
  code: string;
  platform: string;
  platformLabel: string;
  contentId?: string | null;
  pieceTitle?: string | null;
  label?: string | null;
  opens: Opens;
  url?: string | null;
  joined: number;
  live: number;
  createdBy?: string | null;
  createdAt: string;
}

export interface DriveLinkSave { platform: string; contentId?: string | null; label?: string | null; opens: Opens }

export interface DriveSettings {
  waNumber?: string | null;
  pageUrl?: string | null;
  target: number;
  startsOn?: string | null;
  updatedBy?: string | null;
  joinReply?: string | null;
  autoRepliesOn: boolean;
}

export interface DriveSettingsSave { waNumber?: string | null; pageUrl?: string | null; target?: number; startsOn?: string | null }

/** A planner post a link can be for. */
export interface PostOption { contentId: string; title: string; day: string; platform: string }
