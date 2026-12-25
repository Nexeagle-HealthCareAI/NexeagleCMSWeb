import type { VideoStatus } from './types';

// Marketing → Videos: labels and rules shared by the page and its tests.

export const STATUS: Record<VideoStatus, { label: string; cls: string }> = {
  uploading: { label: 'Uploading', cls: 'vd-wait' },
  uploaded: { label: 'Waiting for the worker', cls: 'vd-wait' },
  transcribing: { label: 'Writing out', cls: 'vd-work' },
  ready: { label: 'Ready for a plan', cls: 'vd-ready' },
  rendering: { label: 'Rendering', cls: 'vd-work' },
  review: { label: 'To review', cls: 'vd-review' },
  approved: { label: 'Approved', cls: 'vd-ok' },
  failed: { label: 'Failed', cls: 'vd-bad' },
};

/** Before you record: the Content Playbook's recording-session checklist. */
export const CHECKLIST = [
  'Phone upright for Reels and Shorts, at eye level on a stand; record in 1080p, 30 fps.',
  'Face a window or a soft light; nothing bright behind you.',
  'Clip-on microphone or a quiet room: fans and AC off, door shut.',
  'Say the hook first, in one line. Retakes are fine: pause, then say the line again, Claude cuts the extra.',
  'Prices as agreed: Doctor Dekho free for life, 1HMS up to ₹12,000 a year. No promises, no "guaranteed", no "number one".',
  'Name a hospital, doctor or patient only with consent on file (Content Planner → Consent) that covers video.',
  'Screen recordings: test patients only, and say so on screen.',
  'Fill in who is on camera or named when you upload, so the consent check can run.',
];

/** True when the render container said it was alive in the last three minutes. */
export const workerRunning = (seenAt?: string | null, now = Date.now()) => !!seenAt && now - new Date(seenAt).getTime() < 3 * 60_000;
