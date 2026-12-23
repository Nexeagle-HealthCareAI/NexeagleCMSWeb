import type { ChannelStatus, Mode, Pillar, Stage, Voice } from './types';

// The Content Playbook's pillars, platforms and voices, as the API's ContentPlannerRules has them. Colours read at
// 4.5:1 or better on their tint.

export const PILLARS: { id: Pillar; label: string; color: string; tint: string }[] = [
  { id: 'proof', label: 'Proof from the ground', color: '#067647', tint: '#E7F6EC' },
  { id: 'vita', label: 'Vita in action', color: '#4F46E5', tint: '#EEF0FF' },
  { id: 'doctors', label: "Doctors' practice", color: '#107569', tint: '#E3F6F3' },
  { id: 'patients', label: 'Patients and Doctor Dekho', color: '#1570EF', tint: '#E8F1FE' },
  { id: 'founder', label: 'Founder journey', color: '#C4320A', tint: '#FDEDE6' },
  { id: 'data', label: 'Data and research', color: '#6938EF', tint: '#F1ECFE' },
];

export const PLATFORMS: { id: string; label: string; mode: Mode }[] = [
  { id: 'linkedin', label: 'LinkedIn', mode: 'hand' },
  { id: 'instagram', label: 'Instagram', mode: 'direct' },
  { id: 'facebook', label: 'Facebook', mode: 'direct' },
  { id: 'youtube', label: 'YouTube', mode: 'hand' },
  { id: 'wachannel', label: 'WhatsApp Channel', mode: 'hand' },
  { id: 'quora', label: 'Quora', mode: 'hand' },
  { id: 'x', label: 'X', mode: 'hand' },
  { id: 'reddit', label: 'Reddit', mode: 'hand' },
  { id: 'substack', label: 'Substack', mode: 'hand' },
  { id: 'gbp', label: 'Google Business', mode: 'direct' },
];

export const VOICES: { id: Voice; label: string }[] = [
  { id: 'founder', label: "Founder's own profile" },
  { id: 'nexeagle', label: 'NexEagle page' },
  { id: 'doctordekho', label: 'Doctor Dekho page' },
];

export const STAGES: { id: Stage; label: string }[] = [
  { id: 'idea', label: 'Idea' }, { id: 'brief', label: 'Brief' }, { id: 'writing', label: 'Writing' },
  { id: 'review', label: 'Review' }, { id: 'ready', label: 'Ready' }, { id: 'published', label: 'Published' },
];

export const STATUSES: { id: ChannelStatus; label: string; tone: 'wait' | 'warn' | 'ok' | 'muted' }[] = [
  { id: 'draft', label: 'Draft', tone: 'wait' },
  { id: 'review', label: 'Review', tone: 'warn' },
  { id: 'approved', label: 'Approved', tone: 'ok' },
  { id: 'scheduled', label: 'Scheduled', tone: 'ok' },
  { id: 'posted', label: 'Posted', tone: 'muted' },
  { id: 'skipped', label: 'Skipped', tone: 'muted' },
];

export const pillarOf = (p?: string | null) => PILLARS.find(x => x.id === p);
export const platformLabel = (p: string) => PLATFORMS.find(x => x.id === p)?.label ?? p;
export const voiceLabel = (v?: string | null) => VOICES.find(x => x.id === v)?.label ?? '';
export const statusOf = (s?: string | null) => STATUSES.find(x => x.id === s);

const pad = (n: number) => String(n).padStart(2, '0');
const parse = (d: string) => { const [y, m, day] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, day)); };
export const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const addDays = (d: string, n: number) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
export const dayName = (d: string) => parse(d).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
export const dayNum = (d: string) => parse(d).getUTCDate();
export const weekLabel = (start: string) => {
  const a = parse(start), b = parse(addDays(start, 6));
  const m = (x: Date) => x.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
  return `${a.getUTCDate()}${m(a) === m(b) ? '' : ` ${m(a)}`} – ${b.getUTCDate()} ${m(b)} ${b.getUTCFullYear()}`;
};
/** Today in India, yyyy-MM-dd. */
export const indiaToday = () => iso(new Date(Date.now() + 5.5 * 3600_000));
export const whenLabel = (when?: string | null) => {
  if (!when) return 'Not scheduled';
  const [d, t] = when.split('T');
  return `${dayName(d)} ${dayNum(d)} ${parse(d).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })}, ${t}`;
};
