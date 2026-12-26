import type { CoverageStatus, FixItem } from './types';

// Labels and links for Manage Website.

export const STATUS: Record<CoverageStatus, { label: string; tone: 'bad' | 'warn' | 'ok' | 'muted' }> = {
  'no-doctors': { label: 'No doctors yet', tone: 'bad' },
  'no-pages': { label: 'No pages yet', tone: 'warn' },
  'not-shown': { label: 'Not shown on Google', tone: 'warn' },
  'page-two': { label: 'Page two', tone: 'warn' },
  'low-clicks': { label: 'Shown, not clicked', tone: 'warn' },
  good: { label: 'Doing well', tone: 'ok' },
};

export const KIND_LABEL: Record<string, string> = {
  'draft-waiting': 'Draft waiting',
  'duplicate-doctor': 'Duplicate doctor',
  'page-two': 'Page two',
  'low-clicks': 'Not clicked',
  'topic-name': 'Topic name',
  'no-doctors': 'No doctors',
  opportunity: 'Opportunity',
  'site-down': 'Site down',
  'rank-drop': 'Rank drop',
  'page-error': 'Page error',
  'broken-link': 'Broken link',
  schema: 'Structured data',
  noindex: 'Noindex',
  canonical: 'Canonical',
  slow: 'Slow',
  orphan: 'Not linked',
  'near-copy': 'Near-copy',
  'ai-blocked': 'AI search',
  'ai-llms': 'AI search',
  'ai-check': 'AI search',
  'review-waiting': 'Review',
  'not-indexed': 'Not indexed',
  'doctor-gaps': 'Doctor page',
  'condition-names': 'Hindi',
  indexnow: 'Bing',
  'listing-wrong': 'Listings',
  'listing-check': 'Listings',
  'google-setup': 'Google',
  'google-doctors': 'Call',
};

export const specialtyLabel = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ');

/** Where a task's button goes, and what it says. */
export function taskLink(t: FixItem): { to: string; label: string } {
  const page = t.path?.startsWith('/') ? `/website/pages?path=${encodeURIComponent(t.path)}` : '/website/pages';
  switch (t.kind) {
    case 'draft-waiting': return { to: page, label: 'Review the draft' };
    case 'duplicate-doctor': return { to: '/unclaimed', label: 'Open Unclaimed doctors' };
    case 'page-two':
    case 'low-clicks': return { to: page, label: 'Write page text' };
    case 'topic-name': return { to: '/keywords/topics', label: 'Rename in Keywords' };
    case 'no-doctors': return { to: '/unclaimed', label: 'Add doctors' };
    case 'opportunity': return { to: '/keywords/topics', label: 'Open in Keywords' };
    case 'rank-drop': return t.path?.startsWith('/') ? { to: page, label: 'Open the page' } : { to: '/website/ranks', label: 'Open Ranks' };
    case 'site-down':
    case 'page-error':
    case 'broken-link':
    case 'schema':
    case 'noindex':
    case 'canonical':
    case 'slow':
    case 'orphan':
    case 'near-copy':
    case 'indexnow': return { to: '/website/health', label: 'Open Health' };
    case 'ai-blocked':
    case 'ai-llms':
    case 'ai-check': return { to: '/website/ai', label: 'Open AI search' };
    case 'review-waiting': return { to: '/google/reviews', label: 'Open Reviews' };
    case 'google-setup': return { to: '/google/setup', label: 'Open Google setup' };
    case 'google-doctors': return { to: '/doctors/google', label: 'Open Found on Google' };
    case 'not-indexed': return { to: '/google/indexing', label: 'Open Indexing' };
    case 'doctor-gaps':
    case 'listing-wrong':
    case 'listing-check': return { to: '/website/doctors', label: 'Open Doctors' };
    case 'condition-names': return { to: '/website/hindi', label: 'Add Hindi names' };
    case 'change-worse': return { to: '/website/log', label: 'Open Log' };
    case 'fact-clash': return { to: '/website/facts', label: 'Open Facts' };
    case 'pull-request': return { to: '/website/changes', label: 'Open Changes' };
    case 'deploy': return { to: '/website/deploys', label: 'Open Deploys' };
    default: return { to: '/website/coverage', label: 'Open' };
  }
}

export const count = (n: string | null | undefined) => (n ?? '').trim().length;
