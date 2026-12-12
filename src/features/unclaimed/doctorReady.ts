import type { ChamberWrite, DoctorWrite } from './unclaimedService';

// What still stops a doctor from going live, worked out as the form is filled. The same rules as the API's PublishProblems, which
// stays the final word: name, specialty, a clinic, OPD days, where the details came from, the clinic's consent (the API's
// Unclaimed:ConsentRequired, on unless switched off), and checked within 90 days.

export interface ReadyItem { key: 'name' | 'specialty' | 'clinic' | 'days' | 'source' | 'consent' | 'checked'; label: string; ok: boolean }

const hasClinic = (c: ChamberWrite) => !!c.clinicId || !!(c.newClinic?.name.trim() && c.newClinic?.city.trim());

export function readiness(d: DoctorWrite, checkedRecently = false): ReadyItem[] {
  return [
    { key: 'name', label: 'Name', ok: !!d.fullName.trim() },
    { key: 'specialty', label: 'Specialty', ok: !!d.specialityId },
    { key: 'clinic', label: 'Clinic', ok: d.chambers.length > 0 && d.chambers.every(hasClinic) },
    { key: 'days', label: 'OPD days', ok: d.chambers.some((c) => c.days.length > 0) },
    { key: 'source', label: 'Where it came from', ok: !!d.source },
    { key: 'consent', label: 'Clinic\'s consent', ok: d.consentStatus !== 'none' },
    { key: 'checked', label: 'Checked today', ok: d.verified || checkedRecently },
  ];
}

export const HOURS: { key: string; label: string; from: string; to: string }[] = [
  { key: 'morning', label: 'Morning 10–2', from: '10:00', to: '14:00' },
  { key: 'evening', label: 'Evening 5–8', from: '17:00', to: '20:00' },
];
export const FEES = [200, 300, 400, 500];
export const DAY_SETS: [string, string[]][] = [
  ['Mon–Sat', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']],
  ['Every day', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']],
];

/** The hours chip a chamber's times match, or "other". */
export function hoursKey(c: ChamberWrite): string | null {
  const first = c.days[0];
  if (!first) return null;
  return HOURS.find((h) => h.from === first.from && h.to === first.to)?.key ?? 'other';
}
