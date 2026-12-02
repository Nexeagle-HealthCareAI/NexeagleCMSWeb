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
    experienceYears: p.experienceYears ?? null, languages: p.languages ?? '', registrationNumber: a.registrationNumber ?? '',
    registrationCouncil: a.registrationCouncil ?? '', registrationYear: a.registrationYear ?? null, source: a.source, sourceNote: a.sourceNote ?? '',
    consentStatus: a.consentStatus, verified: false,
    chambers: p.chambers.map((c) => ({
      chamberId: c.chamberId, clinicId: c.clinic.clinicId, isPrimary: c.isPrimary, days: c.days, tokenStartTime: c.tokenStartTime ?? '',
      walkInMode: c.walkInMode, fee: c.fee ?? null, freeFollowUpDays: c.freeFollowUpDays ?? null,
    })),
  };
}

/** Puts what the AI read into the form. The specialty is matched by name; anything it can't match is left for the person. */
export function draftFrom(read: QuickRead, specialties: Specialty[]): DoctorWrite {
  const name = (read.specialty ?? '').trim().toLowerCase();
  const spec = name
    ? specialties.find((s) => [s.name, s.patientFacingName, s.category].some((x) => x?.toLowerCase() === name))
      ?? specialties.find((s) => [s.name, s.patientFacingName, s.category].some((x) => x?.toLowerCase().includes(name) || (x && name.includes(x.toLowerCase()))))
    : undefined;
  const d = emptyDoctor();
  return {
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
        name: read.clinicName ?? '',
        address: read.address ?? '',
        // A number that looks like a personal mobile is not filled in: the person types it only if it is the published reception number.
        receptionPhone: read.phoneKind === 'mobile' ? '' : read.phone ?? '',
      },
    }],
  };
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
