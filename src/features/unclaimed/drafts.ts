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

/** An empty form already set to a specialty (the site's id, "urology") and town, from the Overview's empty squares. */
export function draftFor(specialty: string | null, town: string | null, specialties: Specialty[]): DoctorWrite {
  const d = emptyDoctor();
  if (specialty) {
    const stem = specialty.toLowerCase().replace(/y$/, '');
    const hit = specialties.find((s) => (s.patientFacingName ?? s.name).toLowerCase().includes(stem) || (s.category ?? '').toLowerCase().includes(stem));
    if (hit) d.specialityId = hit.id;
  }
  if (town && d.chambers[0].newClinic) d.chambers[0].newClinic.city = town;
  return d;
}
