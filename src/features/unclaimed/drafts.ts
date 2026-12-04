import type { ChamberWrite, ClinicWrite, DoctorAdmin, DoctorWrite, QuickRead, Specialty } from './unclaimedService';

// Starting points for the doctor form: empty, from a saved profile, or from what Quick add's AI read.

export const emptyClinic = (city = ''): ClinicWrite => ({ name: '', city, acceptsRequests: true, whatsAppOptIn: false });
export const emptyChamber = (): ChamberWrite => ({ isPrimary: true, days: [], walkInMode: 'both', newClinic: emptyClinic() });
export const emptyDoctor = (): DoctorWrite => ({
  fullName: '', specialityId: '', source: 'field_visit', consentStatus: 'none', verified: true, chambers: [emptyChamber()],
});

/** The saved profile as the form's starting point. */
export function toWrite(a: DoctorAdmin): DoctorWrite {
  const p = a.profile;
  return {
    fullName: p.name, gender: p.gender ?? null, specialityId: a.specialityId, focusAreas: p.focusAreas ?? '', qualifications: p.qualifications ?? '',
    experienceYears: p.experienceYears ?? null, languages: p.languages ?? '', contactPhones: a.contactPhones ?? [], registrationNumber: a.registrationNumber ?? '',
    registrationCouncil: a.registrationCouncil ?? '', registrationYear: a.registrationYear ?? null, source: a.source, sourceNote: a.sourceNote ?? '',
    consentStatus: a.consentStatus, verified: false,
    chambers: p.chambers.map((c) => ({
      chamberId: c.chamberId, clinicId: c.clinic.clinicId, isPrimary: c.isPrimary, days: c.days, tokenStartTime: c.tokenStartTime ?? '',
      walkInMode: c.walkInMode, fee: c.fee ?? null, freeFollowUpDays: c.freeFollowUpDays ?? null,
    })),
  };
}

// Words that name a specialty in a degree or a title ("MS (Ortho)", "Orthopaedic Surgeon"), as the site's specialty ids.
const SUBJECT: [RegExp, string][] = [
  [/ortho|bone|joint/i, 'orthopedics'], [/psychiat|mental/i, 'psychiatry'], [/paed|pediat|child|\bdch\b/i, 'pediatrics'],
  [/gyn|obst|\bdgo\b/i, 'gynecology'], [/derm|skin|\bdvl\b/i, 'dermatology'], [/\bent\b|otorhino|\bdlo\b/i, 'ent'], [/ophth|\beye\b|\bdoms\b/i, 'ophthalmology'],
  [/cardio|heart/i, 'cardiology'], [/neuro/i, 'neurology'], [/urolog/i, 'urology'], [/gastro/i, 'gastroenterology'],
  [/pulmo|chest|\btb\b|\bdtcd\b/i, 'pulmonology'], [/onco|cancer/i, 'oncology'], [/nephro|kidney/i, 'nephrology'], [/endocrin|diabet/i, 'endocrinology'],
  [/rheumat/i, 'rheumatology'], [/general medicine|physician|\bmd \(med/i, 'general'],
];
// A "specialty" the AI read that is really a clinic's name.
const CLINIC_WORDS = /\b(care|clinic|hospital|nursing|centre|center|health|polyclinic|diagnostic)\b/i;

const byName = (name: string, specialties: Specialty[]) => {
  const n = name.trim().toLowerCase();
  if (!n) return undefined;
  return specialties.find((s) => [s.name, s.patientFacingName, s.category].some((x) => x?.toLowerCase() === n))
    ?? specialties.find((s) => [s.name, s.patientFacingName, s.category].some((x) => x?.toLowerCase().includes(n) || (x && n.includes(x.toLowerCase()))));
};
const bySubject = (text: string, specialties: Specialty[]) => {
  const hit = SUBJECT.find(([re]) => re.test(text));
  return hit ? inCategory(hit[1], specialties) : undefined;
};

/**
 * Puts what the AI read into the form, and says which fields to check. The specialty is matched by name, else from the subject of a
 * degree ("MS (Ortho)"); a "specialty" that is really a clinic's name ("Bone and Joint Care") moves to the clinic. Whatever was
 * worked out rather than read, or could not be matched, is added to the fields to check, so it is outlined in the form.
 */
export function readToForm(read: QuickRead, specialties: Specialty[]): { draft: DoctorWrite; unsure: string[] } {
  const unsure = new Set(read.unsure);
  let clinicName = read.clinicName ?? '';
  let said = read.specialty ?? '';
  if (said && CLINIC_WORDS.test(said) && !byName(said, specialties)) {
    if (!clinicName) { clinicName = said; unsure.add('clinicName'); }
    said = '';
  }
  let spec = byName(said, specialties);
  if (!spec) {
    spec = bySubject(`${said} ${read.qualifications ?? ''}`, specialties);
    if (spec || said || read.qualifications) unsure.add('specialty');
  }
  if (!clinicName) unsure.add('clinicName');
  const d = emptyDoctor();
  return {
    unsure: [...unsure],
    draft: {
      ...d,
      fullName: read.doctorName ?? '',
      specialityId: spec?.id ?? '',
      qualifications: read.qualifications ?? '',
      source: 'signboard',
      chambers: [{
        ...d.chambers[0],
        days: read.days,
        fee: read.fee ?? null,
        newClinic: {
          ...emptyClinic(read.city ?? ''),
          name: clinicName,
          address: read.address ?? '',
          // A number that looks like a personal mobile is not filled in: the person types it only if it is the published reception number.
          receptionPhone: read.phoneKind === 'mobile' ? '' : read.phone ?? '',
        },
      }],
    },
  };
}

/** Puts what the AI read into the form (see readToForm). */
export function draftFrom(read: QuickRead, specialties: Specialty[]): DoctorWrite {
  return readToForm(read, specialties).draft;
}

/** Whether a kept draft holds anything worth offering back: a name, a clinic or OPD days, not just an empty form. */
export function hasContent(d: DoctorWrite | null | undefined): boolean {
  return !!d && (!!d.fullName.trim() || d.chambers.some((c) => c.days.length > 0 || !!c.clinicId || !!c.newClinic?.name.trim()));
}

// The site's specialty ids and their MedicalSpecialities.PatientFacingCategory, as DoctorDekhoWeb's mappers.ts maps them.
const CATEGORY: Record<string, string[]> = {
  general: ['General Physician'], pediatrics: ['Paediatrician'], gynecology: ['Gynaecologist', 'Gynaecologist / Obstetrician', 'Obstetrician / Gynaecologist'],
  dermatology: ['Dermatologist (Skin)'], ent: ['ENT Specialist'], ophthalmology: ['Ophthalmologist (Eye)'], orthopedics: ['Orthopaedic Surgeon (Bone)'],
  cardiology: ['Cardiologist (Heart)'], neurology: ['Neurologist'], psychiatry: ['Psychiatrist'], urology: ['Urologist'],
  gastroenterology: ['Gastroenterologist', 'GI/Surgical Gastroenterologist'], pulmonology: ['Pulmonologist (Chest/Lungs)'], oncology: ['Oncologist (Cancer)'],
  nephrology: ['Nephrologist (Kidney)'], endocrinology: ['Endocrinologist (Hormones/Diabetes)'], rheumatology: ['Rheumatologist'],
};

const label = (s: Specialty) => s.patientFacingName ?? s.name;

/** The town of the last clinic saved on this device, so the next new clinic starts there. */
export const TOWN_KEY = 'ud.lastTown';
export const readTown = () => { try { return localStorage.getItem(TOWN_KEY) ?? ''; } catch { return ''; } };

/** The plainest specialty in one of the site's categories ("psychiatry" → "Psychiatrist", not "Child Psychiatrist"). */
export function inCategory(siteId: string, specialties: Specialty[]): Specialty | undefined {
  const cats = CATEGORY[siteId.toLowerCase()] ?? [];
  return specialties.filter((s) => s.category && cats.includes(s.category)).sort((a, b) => label(a).length - label(b).length)[0];
}

// The specialties people look for most in Purnea and Kishanganj, as one-tap chips on the doctor form. "Other…" opens the full list.
const QUICK: [string, string][] = [
  ['general', 'Physician'], ['pediatrics', 'Child'], ['gynecology', 'Gynae'], ['orthopedics', 'Ortho'], ['dermatology', 'Skin'],
  ['ent', 'ENT'], ['ophthalmology', 'Eye'], ['cardiology', 'Heart'], ['pulmonology', 'Chest'], ['psychiatry', 'Psych'],
];
export function quickSpecialties(specialties: Specialty[]): { id: string; label: string }[] {
  return QUICK.flatMap(([site, short]) => { const s = inCategory(site, specialties); return s ? [{ id: s.id, label: short }] : []; });
}

/**
 * An empty form already set to a specialty (the site's id, "psychiatry") and town, from the Overview's empty squares. Among the
 * specialties in that category the plainest name wins ("Psychiatrist", not "Child Psychiatrist").
 */
export function draftFor(specialty: string | null, town: string | null, specialties: Specialty[]): DoctorWrite {
  const d = emptyDoctor();
  const hit = specialty ? inCategory(specialty, specialties) : undefined;
  if (hit) d.specialityId = hit.id;
  if (town && d.chambers[0].newClinic) d.chambers[0].newClinic.city = town;
  return d;
}

/** The most team-only numbers kept for a doctor, and for a clinic besides its reception number. */
export const MAX_PHONES = 3;

/** The same check the API makes, so a mistake shows before saving: 6 to 15 digits, and only digits, spaces, +, -, / and brackets. */
export function phoneProblem(values: string[] | undefined, whose: string): string | null {
  for (const raw of values ?? []) {
    const v = raw.trim().replace(/\s+/g, ' ');
    if (!v) continue;
    const digits = v.replace(/\D/g, '').length;
    if (!/^\+?[0-9 ()\-/]+$/.test(v) || digits < 6 || digits > 15) return `Check ${whose} number "${v}".`;
  }
  return null;
}
