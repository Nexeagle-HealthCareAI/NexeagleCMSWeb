// Marketing → Brand Studio (CMS API: BrandStudioController, BrandStudioModels.cs).

export type Brand = 'doctordekho' | 'nexeagle';
export type QuestionStatus = 'New' | 'Writing' | 'Review' | 'Approved' | 'Done' | 'Skipped';
export type AnswerStatus = 'Draft' | 'Review' | 'Approved' | 'SentBack';
export type PieceStatus = 'None' | 'Draft' | 'InCompose' | 'Posted' | 'Skipped' | 'Failed';
export type ChannelWay = 'compose' | 'google' | 'copy';
export type QuestionKind = 'question' | 'idea';

export interface StudioQuestion {
  questionId: string;
  brand: Brand;
  question: string;
  language: string;
  isHealth: boolean;
  sources: string[];
  searches?: number | null;
  asked: number;
  score: number;
  status: QuestionStatus;
  skipReason?: string | null;
  /** question (from searches and enquiries) or idea (a planned post); script 59. */
  kind: QuestionKind;
  pillar?: string | null;
  seriesId?: string | null;
  seriesName?: string | null;
  voice?: string | null;
  weekStart?: string | null;
  /** The Content Planner piece made from it. */
  contentId?: string | null;
  pieces: number;
  posted: number;
  updatedAt: string;
}

export interface StudioList {
  items: StudioQuestion[];
  counts: Record<string, number>;
  refreshedAt?: string | null;
}

export interface StudioAnswer {
  body: string;
  sourcesText?: string | null;
  status: AnswerStatus;
  writtenBy?: string | null;
  reviewNote?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  updatedAt: string;
  must: string[];
  should: string[];
}

export interface StudioPiece {
  pieceId?: string | null;
  channel: string;
  label: string;
  way: ChannelWay;
  max: number;
  titleMax: number;
  hint: string;
  title?: string | null;
  body: string;
  headlines: string[];
  descriptions: string[];
  tags: string[];
  caption?: string | null;
  status: PieceStatus;
  socialDraftId?: string | null;
  postedUrl?: string | null;
  postedAt?: string | null;
  postedBy?: string | null;
  error?: string | null;
  writtenBy?: string | null;
  must: string[];
  should: string[];
}

export interface StudioDetail {
  question: StudioQuestion;
  link?: string | null;
  related: { text: string; searches?: number | null }[];
  guidance: string[];
  answer?: StudioAnswer | null;
  pieces: StudioPiece[];
  canApprove: boolean;
  canPost: boolean;
}

export interface PieceSave {
  title?: string | null;
  body: string;
  headlines: string[];
  descriptions: string[];
  /** YouTube video. */
  tags?: string[];
  /** Instagram Reel script. */
  caption?: string | null;
}

/** Where a question or idea sits in the Content Playbook (the Content Planner's values). */
export interface PlanFields {
  pillar?: string | null;
  seriesId?: string | null;
  voice?: string | null;
  /** yyyy-MM-dd, any day of the week. */
  weekStart?: string | null;
}

export interface SeriesOption { seriesId: string; name: string }

export interface PostedItem {
  questionId: string;
  question: string;
  brand: Brand;
  channel: string;
  label: string;
  status: PieceStatus;
  postedUrl?: string | null;
  postedAt?: string | null;
  postedBy?: string | null;
  error?: string | null;
}
