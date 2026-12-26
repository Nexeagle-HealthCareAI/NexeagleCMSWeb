// The lead funnel's stages for hospitals and doctors (API LeadStages, script 68): Enquiry → Talking → Demo booked →
// Demo done → Onboarding → Live → Paying, and Lost at any point with a reason. Old names read as the new ones.

export const FUNNEL_STAGES = ['Enquiry', 'Talking', 'Demo booked', 'Demo done', 'Onboarding', 'Live', 'Paying'] as const;
export const LEAD_STAGES = [...FUNNEL_STAGES, 'Lost'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const LOST_REASONS = ['Not a fit', 'Price', 'Chose another system', 'No reply', 'Timing', 'Other'] as const;

const OLD: Record<string, LeadStage> = {
  new: 'Enquiry', enquiry: 'Enquiry', inquiry: 'Enquiry',
  contacted: 'Talking', talking: 'Talking',
  'demo scheduled': 'Demo booked', 'demo booked': 'Demo booked',
  'demo done': 'Demo done', negotiation: 'Demo done',
  'closed won': 'Onboarding', onboarding: 'Onboarding',
  live: 'Live', paying: 'Paying',
  'closed lost': 'Lost', lost: 'Lost',
};

/** The stage as stored now, from a new or an old name; the text itself when it is not a stage. */
export function normalizeStage(stage: string | null | undefined): string {
  if (!stage) return '';
  return OLD[stage.trim().toLowerCase()] ?? stage;
}

/** Colours for a stage chip (text on its background passes 4.5:1). */
export const STAGE_COLORS: Record<LeadStage, { bg: string; text: string }> = {
  Enquiry: { bg: '#e0f2fe', text: '#0369a1' },
  Talking: { bg: '#fef9c3', text: '#854d0e' },
  'Demo booked': { bg: '#ede9fe', text: '#5b21b6' },
  'Demo done': { bg: '#cffafe', text: '#0e7490' },
  Onboarding: { bg: '#e0e7ff', text: '#3730a3' },
  Live: { bg: '#dcfce7', text: '#166534' },
  Paying: { bg: '#d1fae5', text: '#065f46' },
  Lost: { bg: '#fee2e2', text: '#991b1b' },
};

export function stageColors(stage: string | null | undefined): { bg: string; text: string } {
  return STAGE_COLORS[normalizeStage(stage) as LeadStage] ?? { bg: '#f1f5f9', text: '#334155' };
}

/** Won: Onboarding, Live or Paying. */
export function isWon(stage: string | null | undefined): boolean {
  return ['Onboarding', 'Live', 'Paying'].includes(normalizeStage(stage));
}

/** CSS class for the small stage chips in the WhatsApp, Social and Google tabs. */
export function stageClass(stage: string | null | undefined): string {
  const s = normalizeStage(stage);
  if (s === 'Enquiry') return 'wa-st-wait';
  if (s === 'Lost') return 'wa-st-bad';
  if (isWon(s)) return 'wa-st-ok';
  return 'wa-st-warn';
}

/** Who is writing on a chat. */
export type WhoIs = 'patient' | 'hospital' | 'other';
export const WHO_LABELS: Record<WhoIs, string> = { patient: 'Patient', hospital: 'Hospital or doctor', other: 'Other' };
