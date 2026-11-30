import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { emptyChamber, emptyClinic } from './drafts';
import { DAYS, unclaimedService, type ChamberWrite, type Clinic, type ClinicWrite, type DoctorWrite, type Specialty } from './unclaimedService';

// The unclaimed doctor's profile: who they are, where and when they sit (chambers), where the details came from and the clinic's
// consent. Used to add and to edit, and by Quick add with what the AI read filled in (fields it was unsure of are outlined).

const SOURCES: [string, string][] = [
  ['field_visit', 'Field visit'], ['signboard', 'Signboard photo'], ['clinic_website', "Clinic's website"], ['visiting_list', 'Visiting-consultant list'], ['other', 'Other'],
];
const CONSENT: [string, string][] = [['none', 'Not asked yet'], ['verbal_on_visit', 'Agreed on a visit'], ['written', 'Agreed in writing']];

interface Props {
  initial: DoctorWrite;
  unsure?: string[];
  saving: boolean;
  submitLabel: string;
  onSubmit: (body: DoctorWrite) => void;
}

export default function DoctorForm({ initial, unsure = [], saving, submitLabel, onSubmit }: Props) {
  const [d, setD] = useState<DoctorWrite>(initial);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => { setD(initial); }, [initial]);
  useEffect(() => {
    unclaimedService.specialties().then(setSpecialties).catch(() => undefined);
    unclaimedService.clinics().then(setClinics).catch(() => undefined);
  }, []);

  const groups = useMemo(() => {
    const m = new Map<string, Specialty[]>();
    for (const s of specialties) m.set(s.category ?? 'Other', [...(m.get(s.category ?? 'Other') ?? []), s]);
    return [...m.entries()];
  }, [specialties]);

  const set = <K extends keyof DoctorWrite>(k: K, v: DoctorWrite[K]) => setD((x) => ({ ...x, [k]: v }));
  const setChamber = (i: number, c: Partial<ChamberWrite>) => setD((x) => ({ ...x, chambers: x.chambers.map((ch, j) => (j === i ? { ...ch, ...c } : ch)) }));
  const setNewClinic = (i: number, c: Partial<ClinicWrite>) =>
    setD((x) => ({ ...x, chambers: x.chambers.map((ch, j) => (j === i ? { ...ch, newClinic: { ...(ch.newClinic ?? emptyClinic()), ...c } } : ch)) }));
  const cls = (field: string) => (unsure.includes(field) ? 'ud-unsure' : undefined);

  const toggleDay = (i: number, dayName: string) => {
    const ch = d.chambers[i];
    const has = ch.days.some((x) => x.day === dayName);
    const template = ch.days[0] ?? { from: '10:00', to: '14:00' };
    setChamber(i, { days: has ? ch.days.filter((x) => x.day !== dayName) : DAYS.filter((n) => n === dayName || ch.days.some((x) => x.day === n)).map((n) => ch.days.find((x) => x.day === n) ?? { day: n, from: template.from, to: template.to }) });
  };
  const setHours = (i: number, which: 'from' | 'to', value: string) =>
    setChamber(i, { days: d.chambers[i].days.map((x) => ({ ...x, [which]: value })) });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.fullName.trim()) return setProblem("Add the doctor's name.");
    if (!d.specialityId) return setProblem('Choose a specialty.');
    for (const ch of d.chambers) {
      if (!ch.clinicId && !(ch.newClinic?.name.trim() && ch.newClinic?.city.trim())) return setProblem('Each chamber needs a clinic (choose one, or give the new clinic\'s name and town).');
      if (ch.newClinic?.whatsAppOptIn && !ch.newClinic.whatsAppNumber?.trim()) return setProblem("Give the clinic's WhatsApp number to send it request links.");
    }
    setProblem(null);
    onSubmit({ ...d, chambers: d.chambers.map((ch) => (ch.clinicId ? { ...ch, newClinic: null } : ch)) });
  };

  return (
    <form className="hw-card" onSubmit={submit} aria-label="Doctor's profile" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend className="hw-label">Doctor</legend>
        <div className="ud-two">
          <label className="hw-field">Name<input type="text" className={cls('doctorName')} value={d.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Dr. S. Rahman" /></label>
          <label className="hw-field">Specialty
            <select className={cls('specialty')} value={d.specialityId} onChange={(e) => set('specialityId', e.target.value)}>
              <option value="">Choose…</option>
              {groups.map(([g, list]) => (
                <optgroup key={g} label={g}>{list.map((s) => <option key={s.id} value={s.id}>{s.patientFacingName ?? s.name}</option>)}</optgroup>
              ))}
            </select>
          </label>
        </div>
        <div className="ud-three">
          <label className="hw-field">Qualifications<input type="text" className={cls('qualifications')} value={d.qualifications ?? ''} onChange={(e) => set('qualifications', e.target.value)} placeholder="MBBS, MS" /></label>
          <label className="hw-field">Years of experience<input type="text" inputMode="numeric" value={d.experienceYears ?? ''} onChange={(e) => set('experienceYears', e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null)} /></label>
          <label className="hw-field">Languages<input type="text" value={d.languages ?? ''} onChange={(e) => set('languages', e.target.value)} placeholder="Hindi, English, Bengali" /></label>
        </div>
        <label className="hw-field">What they commonly treat<input type="text" value={d.focusAreas ?? ''} onChange={(e) => set('focusAreas', e.target.value)} placeholder="Kidney stones, prostate problems" /></label>
      </fieldset>

      <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend className="hw-label">Where and when they see patients</legend>
        {d.chambers.map((ch, i) => (
          <div className="ud-chamber" key={i}>
            <div className="ud-two">
              <label className="hw-field">Clinic
                <select value={ch.clinicId ?? ''} onChange={(e) => setChamber(i, { clinicId: e.target.value || null, newClinic: e.target.value ? null : emptyClinic() })}>
                  <option value="">A new clinic…</option>
                  {clinics.map((c) => <option key={c.clinicId} value={c.clinicId}>{c.name}, {c.city}</option>)}
                </select>
              </label>
              <label className="hw-field">Fee (₹, may change)<input type="text" inputMode="numeric" className={cls('fee')} value={ch.fee ?? ''} onChange={(e) => setChamber(i, { fee: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null })} /></label>
            </div>
            {!ch.clinicId && ch.newClinic && (
              <div className="ud-chamber" style={{ background: '#fff' }}>
                <div className="ud-two">
                  <label className="hw-field">Clinic name<input type="text" className={cls('clinicName')} value={ch.newClinic.name} onChange={(e) => setNewClinic(i, { name: e.target.value })} /></label>
                  <label className="hw-field">Town<input type="text" className={cls('city')} value={ch.newClinic.city} onChange={(e) => setNewClinic(i, { city: e.target.value })} placeholder="Purnea" /></label>
                </div>
                <div className="ud-two">
                  <label className="hw-field">Address<input type="text" className={cls('address')} value={ch.newClinic.address ?? ''} onChange={(e) => setNewClinic(i, { address: e.target.value })} /></label>
                  <label className="hw-field">Reception phone (published number only)<input type="text" className={cls('phone')} value={ch.newClinic.receptionPhone ?? ''} onChange={(e) => setNewClinic(i, { receptionPhone: e.target.value })} /></label>
                </div>
                <label className="hw-check"><input type="checkbox" checked={ch.newClinic.acceptsRequests} onChange={(e) => setNewClinic(i, { acceptsRequests: e.target.checked })} /> The clinic agreed to receive appointment requests through Doctor Dekho</label>
                <label className="hw-check"><input type="checkbox" checked={ch.newClinic.whatsAppOptIn} onChange={(e) => setNewClinic(i, { whatsAppOptIn: e.target.checked })} /> The clinic opted in to WhatsApp request links</label>
                {ch.newClinic.whatsAppOptIn && (
                  <label className="hw-field">Clinic's WhatsApp number<input type="text" inputMode="tel" value={ch.newClinic.whatsAppNumber ?? ''} onChange={(e) => setNewClinic(i, { whatsAppNumber: e.target.value })} /></label>
                )}
              </div>
            )}
            <div>
              <span className="hw-label">OPD days</span>
              <div className={`ud-days ${cls('days') ?? ''}`} role="group" aria-label="OPD days">
                {DAYS.map((n) => (
                  <button key={n} type="button" className={`ud-day ${ch.days.some((x) => x.day === n) ? 'on' : ''}`} aria-pressed={ch.days.some((x) => x.day === n)} onClick={() => toggleDay(i, n)}>{n}</button>
                ))}
              </div>
            </div>
            <div className="ud-three">
              <label className="hw-field">From<input type="time" value={ch.days[0]?.from ?? ''} disabled={ch.days.length === 0} onChange={(e) => setHours(i, 'from', e.target.value)} /></label>
              <label className="hw-field">To<input type="time" value={ch.days[0]?.to ?? ''} disabled={ch.days.length === 0} onChange={(e) => setHours(i, 'to', e.target.value)} /></label>
              <label className="hw-field">Free follow-up (days)<input type="text" inputMode="numeric" value={ch.freeFollowUpDays ?? ''} onChange={(e) => setChamber(i, { freeFollowUpDays: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null })} placeholder="7" /></label>
            </div>
            <div className="ud-two">
              <label className="hw-field">Tokens start at<input type="time" value={ch.tokenStartTime ?? ''} onChange={(e) => setChamber(i, { tokenStartTime: e.target.value })} /></label>
              <label className="hw-field">Patients
                <select value={ch.walkInMode} onChange={(e) => setChamber(i, { walkInMode: e.target.value })}>
                  <option value="both">Walk in or call first</option><option value="walk_in">Walk in</option><option value="call_first">Call first</option>
                </select>
              </label>
            </div>
            {d.chambers.length > 1 && (
              <button type="button" className="hw-btn hw-sm" onClick={() => setD((x) => ({ ...x, chambers: x.chambers.filter((_, j) => j !== i) }))}><Trash2 size={14} /> Remove this chamber</button>
            )}
          </div>
        ))}
        <button type="button" className="hw-btn hw-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setD((x) => ({ ...x, chambers: [...x.chambers, { ...emptyChamber(), isPrimary: false }] }))}>
          <Plus size={14} /> Another chamber
        </button>
      </fieldset>

      <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend className="hw-label">Source and consent</legend>
        <div className="ud-two">
          <label className="hw-field">Where the details came from
            <select value={d.source} onChange={(e) => set('source', e.target.value)}>{SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          <label className="hw-field">Clinic's consent to list
            <select value={d.consentStatus} onChange={(e) => set('consentStatus', e.target.value)}>{CONSENT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
        </div>
        <label className="hw-field">Note<input type="text" value={d.sourceNote ?? ''} onChange={(e) => set('sourceNote', e.target.value)} placeholder="Visited 28 Nov, spoke to the receptionist" /></label>
        <div className="ud-three">
          <label className="hw-field">Registration number<input type="text" value={d.registrationNumber ?? ''} onChange={(e) => set('registrationNumber', e.target.value)} /></label>
          <label className="hw-field">Council<input type="text" value={d.registrationCouncil ?? ''} onChange={(e) => set('registrationCouncil', e.target.value)} placeholder="Bihar Medical Council" /></label>
          <label className="hw-field">Year<input type="text" inputMode="numeric" value={d.registrationYear ?? ''} onChange={(e) => set('registrationYear', e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null)} /></label>
        </div>
        <label className="hw-check"><input type="checkbox" checked={d.verified} onChange={(e) => set('verified', e.target.checked)} /> I checked these details today</label>
      </fieldset>

      {problem && <p role="alert" className="hw-err">{problem}</p>}
      <div className="hw-actions"><button type="submit" className="hw-btn hw-btn-primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button></div>
    </form>
  );
}
