export type ArticleStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED';

export const STATUS_LABEL: Record<ArticleStatus, string> = {
  DRAFT: 'Draft',
  IN_REVIEW: 'In review',
  PUBLISHED: 'Published',
};

/** MEDICAL needs a verified doctor reviewer. SECTOR_UPDATE is approved by a CMS editor and is never medical advice. */
export type ArticleType = 'MEDICAL' | 'SECTOR_UPDATE';

export const TYPE_LABEL: Record<ArticleType, string> = {
  MEDICAL: 'Medical',
  SECTOR_UPDATE: 'Sector update',
};

export type ContributorType = 'HOSPITAL_DOCTOR' | 'INDEPENDENT_DOCTOR' | 'HEALTH_WORKER' | 'WRITER' | 'STAFF';

export const CONTRIBUTOR_TYPE_LABEL: Record<ContributorType, string> = {
  HOSPITAL_DOCTOR: 'Hospital doctor',
  INDEPENDENT_DOCTOR: 'Independent doctor',
  HEALTH_WORKER: 'Health worker',
  WRITER: 'Researcher, technologist or writer',
  STAFF: 'NexEagle staff',
};

export type ContributorStatus = 'INVITED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export const isDoctor = (t: ContributorType) => t === 'HOSPITAL_DOCTOR' || t === 'INDEPENDENT_DOCTOR';

/** Doctors are "verified" (registration checked); everyone else is "approved". */
export const contributorStatusLabel = (type: ContributorType, status: ContributorStatus) => {
  if (status === 'VERIFIED') return isDoctor(type) ? 'Verified' : 'Approved';
  if (status === 'PENDING') return isDoctor(type) ? 'Pending verification' : 'Pending approval';
  return status === 'INVITED' ? 'Invited' : 'Rejected';
};

/** Anyone who writes or reviews. Mobile and email are restricted and must never reach a public page. */
export interface Contributor {
  contributorId: string;
  type: ContributorType;
  fullName: string;
  speciality: string | null;
  qualification: string | null;
  roleTitle: string | null;
  organisation: string | null;
  /** Empty for someone who joined on Doctor Dekho with their email: they have no mobile number and get their notices by email. */
  mobile: string | null;
  registrationNumber: string | null;
  registrationCouncil: string | null;
  status: ContributorStatus;
  enrolmentSource: 'INVITED' | 'SELF_ENROLLED';
  /** Last WhatsApp link sent, display text from the API. */
  linkSentAt: string | null;
  rejectReason: string | null;
}

export interface InviteContributorPayload {
  fullName: string;
  /** 10-digit Indian mobile number, digits only. */
  mobile: string;
  type: Exclude<ContributorType, 'HOSPITAL_DOCTOR' | 'STAFF'>;
}

/** Someone the author invited to write the article with them, on Doctor Dekho. */
export interface ArticleCoAuthor {
  contributorId: string;
  name: string;
  status: 'INVITED' | 'ACCEPTED' | 'DECLINED';
}

/** A working comment its writers and reviewer left on the article, on Doctor Dekho. Never public. */
export interface ArticleComment {
  authorName: string;
  /** The words the comment is about, when some were selected. */
  quote: string | null;
  body: string;
  createdAt: string;
  resolved: boolean;
}

/** Health Wiki article as returned by the CMS API. `content` is markdown. */
export interface HealthArticle {
  slug: string;
  type: ArticleType;
  title: string;
  description: string;
  content: string;
  relatedConditionSlug: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  /** Payment, employer or product link relevant to the article. Shown on the page when filled. */
  disclosure: string | null;
  /** Sources for claims, one per line. */
  references: string | null;
  /** Topic slugs (see topics.ts). Missing from an API that does not have them yet. */
  tags?: string[];
  /** The kind of sector update (see topics.ts). */
  kind?: string | null;
  authorContributorId: string | null;
  reviewerContributorId: string | null;
  status: ArticleStatus;
  /** Set when the reviewer or an editor sent the article back. */
  reviewerComment?: string | null;
  /** The team pulled this article back to review: its author cannot publish it alone again until it is approved. */
  holdForReview?: boolean;
  /** The doctor whose topic this article was written for. Shown to the team only, never on the public page. */
  suggestedByName?: string | null;
  publishedAt: string | null;
  updatedAt: string;
  /** The date its author chose for it to go live. Until then a published article is hidden from readers. */
  scheduledFor?: string | null;
  /** Only when one article is read, not in the list. */
  coAuthors?: ArticleCoAuthor[] | null;
  comments?: ArticleComment[] | null;
}

/** A published article whose author chose a later date: approved, and not yet visible to readers. */
export const isWaitingForDate = (a: Pick<HealthArticle, 'status' | 'scheduledFor'>, now = Date.now()) =>
  a.status === 'PUBLISHED' && !!a.scheduledFor && new Date(a.scheduledFor).getTime() > now;

/** Fields the creator form can send. On create `slug` is required; on update it is the URL key. */
export interface ArticlePayload {
  slug?: string;
  type: ArticleType;
  title: string;
  description: string;
  content: string;
  relatedConditionSlug: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  disclosure: string | null;
  references: string | null;
  tags?: string[];
  /** An empty string clears it. */
  kind?: string;
  authorContributorId: string | null;
  reviewerContributorId: string | null;
  status: ArticleStatus;
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Slugs that would clash with a Health Wiki page address. */
export const RESERVED_SLUGS = ['new', 'contributors', 'topics', 'comments'];
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const NMC_REGISTER_URL = 'https://www.nmc.org.in/information-desk/indian-medical-register/';

export type TopicStatus = 'SUBMITTED' | 'NEEDS_DETAIL' | 'ACCEPTED' | 'DECLINED' | 'ARTICLE_STARTED';

export const TOPIC_STATUS_LABEL: Record<TopicStatus, string> = {
  SUBMITTED: 'Submitted',
  NEEDS_DETAIL: 'Needs detail',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  ARTICLE_STARTED: 'Article started',
};

/** Statuses where the team can still act. The others are final and shown read-only. */
export const TOPIC_OPEN: TopicStatus[] = ['SUBMITTED'];

/** A topic a contributor suggests for the team to commission. */
export interface TopicRequest {
  topicId: string;
  contributorId: string;
  title: string;
  type: ArticleType;
  outline: string;
  whyItMatters: string;
  conditionSlug: string | null;
  references: string | null;
  status: TopicStatus;
  /** Why it was declined, or what detail the team asked for. */
  decisionReason: string | null;
  /** Draft created when the topic was accepted. */
  articleSlug: string | null;
  /** The doctor who suggested it asked for someone else to write it. The team picks the writer and the doctor reviews. */
  requestWriter?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TopicDecision =
  /** For a topic that asked for a writer, say who writes it: a contributor, or the NexEagle content team (writes in the CMS). */
  | { action: 'ACCEPT'; writerContributorId?: string; contentTeam?: boolean }
  | { action: 'DECLINE'; reason: string }
  | { action: 'ASK_DETAIL'; message: string };

export interface HistoryEntry {
  at: string;
  actor: string;
  action: string;
  detail: string | null;
}

/** A reply to a reader's comment from the article's author, a co-author or its reviewing doctor. */
export interface ReaderReply {
  id: string;
  name: string;
  role: 'AUTHOR' | 'COAUTHOR' | 'REVIEWER';
  body: string;
  createdAt: string;
  /** Taken down by the team: readers no longer see it. */
  takenDown?: boolean;
  takenDownReason?: string | null;
}

/** What a reader wrote under a live article, as the team sees it. */
export interface ReaderComment {
  id: string;
  name: string;
  body: string;
  createdAt: string;
  /** Stopped by the words check: not shown to readers until someone allows it. */
  held: boolean;
  replies: ReaderReply[];
  articleSlug: string;
  articleTitle: string;
  articleType: ArticleType;
  /** Reports nobody has looked at yet. */
  newReports: number;
  takenDown?: boolean;
  takenDownReason?: string | null;
  takenDownBy?: string | null;
  takenDownAt?: string | null;
}

export type ReaderCommentFilter = 'waiting' | 'all' | 'taken-down';
export type ReaderCommentAction = 'allow' | 'seen' | 'take-down' | 'put-back';
export interface ReaderCommentList { waiting: number; comments: ReaderComment[] }
export const REPLY_ROLE_LABEL: Record<ReaderReply['role'], string> = { AUTHOR: 'Author', COAUTHOR: 'Co-author', REVIEWER: 'Reviewing doctor' };

/** Numbers shown on the Health Wiki section tabs. */
export interface NavCounts {
  pendingContributors: number;
  openTopics: number;
  /** Readers' comments held by the words check or newly reported. Missing from an API that does not have them yet. */
  waitingReaderComments?: number;
}

export interface HindiText { title: string; description: string | null; content: string }

/** An article's Hindi version as the team sees it: the English beside the working copy, where it stands and what the team may do. */
export interface HindiVersion {
  slug: string;
  articleType: ArticleType;
  english: HindiText;
  hindi: HindiText | null;
  status: 'NONE' | 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED';
  /** Readers see a Hindi version now (it may be older than the working copy). */
  live: boolean;
  outOfDate: boolean;
  machineDrafted: boolean;
  reviewerNote: string | null;
  updatedAt: string | null;
  canEdit: boolean;
  /** The team's own check puts it live (a sector update). Otherwise the article's doctor approves it. */
  publishesDirectly: boolean;
  canSubmit: boolean;
  canTakeDown: boolean;
  reviewerName: string | null;
  approvedByName: string | null;
  publishedAt: string | null;
}
export type HindiAction = 'draft' | 'submit' | 'take-down';
