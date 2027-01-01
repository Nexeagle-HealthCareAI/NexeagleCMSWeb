import { STATUS_LABEL, TOPIC_STATUS_LABEL, TYPE_LABEL, contributorStatusLabel, type ArticleStatus, type ArticleType, type ContributorStatus, type ContributorType, type TopicStatus } from '../types';

export default function StatusPill({ status, waiting = false }: { status: ArticleStatus; waiting?: boolean }) {
  // Approved, and hidden from readers until the date its author chose.
  if (waiting) return <span className="hw-pill hw-pill-SCHEDULED">Scheduled</span>;
  return <span className={`hw-pill hw-pill-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function TypePill({ type }: { type: ArticleType }) {
  return <span className={`hw-pill hw-pill-type-${type}`}>{TYPE_LABEL[type]}</span>;
}

export function ContributorStatusPill({ type, status }: { type: ContributorType; status: ContributorStatus }) {
  return <span className={`hw-pill hw-pill-c-${status}`}>{contributorStatusLabel(type, status)}</span>;
}

export function TopicStatusPill({ status }: { status: TopicStatus }) {
  return <span className={`hw-pill hw-pill-t-${status}`}>{TOPIC_STATUS_LABEL[status]}</span>;
}
