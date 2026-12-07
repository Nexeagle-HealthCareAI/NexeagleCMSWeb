import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CheckCircle2, ExternalLink, EyeOff, Flag, Send, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorForm from './DoctorForm';
import LinkTo1hms from './LinkTo1hms';
import { usePhone } from './usePhone';
import { emptyDoctor, toWrite } from './drafts';
import { PERM, STATUS_LABEL, day, errorMessage, utcDate, unclaimedService, type DoctorAdmin, type DoctorWrite } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// The Doctor Dekho site this CMS belongs to: the Dev CMS links to the Dev site, where its doctors are.
const SITE = (import.meta.env.VITE_DOCTOR_DEKHO_URL || 'https://doctordekho.nexeagle.com').replace(/\/$/, '');

const DELIST: [string, string][] = [['doctor_asked', 'The doctor asked'], ['wrong_data', 'Details are wrong'], ['repeated_failures', 'Patients keep finding it closed'], ['not_rechecked', 'Can’t be rechecked'], ['other', 'Something else']];
const recent = (iso?: string | null) => !!iso && Date.now() - utcDate(iso).getTime() < 90 * 24 * 3600 * 1000;

// Add or edit one unclaimed doctor. On the right: what still stops publishing (the API checks the same list), the actions, and how
// the profile is doing (requests, visits, Call and Directions taps in 30 days).
export default function UnclaimedDoctorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const perms = useAuthStore((s) => s.permissions);
  const canEdit = perms.includes(PERM.edit);
  const canPublish = perms.includes(PERM.publish);
  const [doctor, setDoctor] = useState<DoctorAdmin | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phone = usePhone();
  const [delisting, setDelisting] = useState(false);

  const load = useCallback(() => {
    if (isNew) return;
    unclaimedService.doctor(id!).then((d) => { setDoctor(d); setError(d ? null : 'Doctor not found.'); }).catch((e) => setError(errorMessage(e)));
  }, [id, isNew]);
  useEffect(load, [load]);

  const initial = useMemo(() => (doctor ? toWrite(doctor) : emptyDoctor()), [doctor]);

  // Save, and when asked (the form only offers it once nothing is missing) publish straight after. If publishing is refused the
  // doctor is still saved, and the panel says what is missing.
  const publishAfter = async (doctorId: string) => {
    try { await unclaimedService.publish(doctorId); toast.success('Saved and published on Doctor Dekho.'); }
    catch (e) { toast.error(`Saved, not published: ${errorMessage(e)}`); }
  };
  const save = async (body: DoctorWrite, publish: boolean) => {
    setSaving(true);
    try {
      if (isNew) {
        const r = await unclaimedService.create(body);
        if (publish) await publishAfter(r.doctorId); else toast.success('Saved as a draft.');
        navigate(`/doctors/unclaimed/${r.doctorId}`, { replace: true });
      } else {
        const r = await unclaimedService.update(id!, body);
        if (publish) await publishAfter(id!);
        else toast.success(r.status === 'draft' && doctor?.status === 'published' ? 'Saved. It went back to draft: see what is missing.' : 'Saved.');
        load();
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const act = async (what: () => Promise<void>, done: string) => {
    try { await what(); toast.success(done); load(); } catch (e) { toast.error(errorMessage(e)); }
  };

  // Every clinic this doctor sits at, with its team numbers (none yet = empty), so they can be changed here.
  const clinicPhones = useMemo(() => Object.fromEntries((doctor?.profile.chambers ?? []).map((c) => [c.clinic.clinicId, doctor?.clinicPhones?.find((p) => p.clinicId === c.clinic.clinicId)?.otherPhones ?? []])), [doctor]);
  const hasRegistration = !!(doctor?.registrationNumber?.trim() && doctor?.registrationCouncil?.trim());
  if (!isNew && !doctor) return <div className="hw-page">{error ? <p role="alert" className="hw-err">{error}</p> : <div className="hw-empty">Loading…</div>}</div>;
  const pageUrl = doctor ? `${SITE}/doctors/${doctor.profile.slug}` : null;

  return (
    <div className="hw-page">
      <Link to="/doctors/unclaimed" className="hw-crumb"><ArrowLeft size={14} /> Unclaimed doctors</Link>
      <div className="hw-top">
        <div>
          <h1 className="hw-h1">{isNew ? 'Add a doctor' : doctor!.profile.name}</h1>
          <p className="hw-sub">
            {isNew ? 'Only professional details the clinic made public or gave us. Never a personal mobile or home address.'
              : <>{doctor!.profile.specialty} · <span className={`ud-pill ${doctor!.status}`}>{STATUS_LABEL[doctor!.status]}</span></>}
          </p>
        </div>
      </div>

      <div className="ud-split">
        {canEdit ? <DoctorForm initial={initial} saving={saving} mode={isNew ? 'add' : 'edit'} canPublish={canPublish && doctor?.status !== 'claimed'}
            published={doctor?.status === 'published'} checkedRecently={recent(doctor?.profile.lastVerifiedAt)} clinicPhones={clinicPhones} onSubmit={save} />
          : <div className="hw-card hw-muted">You can see this profile but not change it.</div>}

        {doctor && (
          <aside className="ud-side" aria-label="Publishing">
            <h2>Doctor Dekho</h2>
            {doctor.reviewFlaggedAt && (
              <div className="hw-banner warn"><Flag size={14} /> {doctor.reviewFlagReason ?? 'Flagged for review'}
                {canPublish && <button type="button" className="hw-btn hw-sm" onClick={() => act(() => unclaimedService.clearFlag(doctor.profile.id), 'Flag cleared.')}>Reviewed</button>}
              </div>
            )}
            <ul className="ud-check" aria-label="Before publishing">
              {doctor.publishProblems.length === 0
                ? <li className="ok"><CheckCircle2 size={16} /> Ready to publish</li>
                : doctor.publishProblems.map((p) => <li key={p} className="no"><XCircle size={16} /> {p}</li>)}
              <li className={doctor.registrationVerifiedAt ? 'ok' : undefined}>
                <BadgeCheck size={16} /> {doctor.registrationVerifiedAt ? `Registration checked ${day(doctor.registrationVerifiedAt)}` : 'Registration not checked (optional, no badge shown)'}
              </li>
            </ul>
            <div className="ud-outcomes">
              {canPublish && doctor.status !== 'published' && doctor.status !== 'claimed' && (
                <button type="button" className="hw-btn hw-btn-primary" disabled={doctor.publishProblems.length > 0}
                  onClick={() => act(() => unclaimedService.publish(doctor.profile.id), 'Published on Doctor Dekho.')}><Send size={16} /> Publish</button>
              )}
              {canPublish && doctor.status === 'published' && (
                <button type="button" className="hw-btn" aria-expanded={delisting} onClick={() => setDelisting((v) => !v)}><EyeOff size={16} /> Delist</button>
              )}
              {canEdit && <button type="button" className="hw-btn" onClick={() => act(() => unclaimedService.verified(doctor.profile.id), 'Marked as checked today.')}>Checked today</button>}
              {canPublish && !doctor.registrationVerifiedAt && (
                <button type="button" className="hw-btn" disabled={!hasRegistration} title={hasRegistration ? undefined : 'Add the registration number and council first'}
                  onClick={() => act(() => unclaimedService.registrationChecked(doctor.profile.id), 'Registration marked as checked.')}>Registration checked</button>
              )}
            </div>
            {delisting && doctor.status === 'published' && (
              <div className="ud-delist" role="group" aria-label="Why take this doctor off">
                <b>Why take {doctor.profile.name} off Doctor Dekho?</b>
                <div className="df-chips">
                  {DELIST.map(([v, l]) => (
                    <button key={v} type="button" className="df-chip" onClick={() => { setDelisting(false); void act(() => unclaimedService.delist(doctor.profile.id, v), 'Taken off Doctor Dekho.'); }}>{l}</button>
                  ))}
                </div>
                <span className="ud-muted">The page comes off the site; publish again at any time.</span>
                <button type="button" className="hw-btn hw-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setDelisting(false)}>Cancel</button>
              </div>
            )}
            {!phone && !doctor.registrationVerifiedAt && <p className="ud-muted">{hasRegistration ? 'Check the registration on the NMC\'s Indian Medical Register search before marking it checked.' : 'To mark the registration checked, first add the registration number and council (More details), then save.'}</p>}
            {doctor.status === 'published' && pageUrl && <a className="hw-btn hw-sm" href={pageUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> See the page</a>}
            {doctor.status === 'published' && (
              <div className="ud-tiles" aria-label="Last 30 days">
                <span><b>{doctor.requests30}</b>requests</span><span><b>{doctor.visits30}</b>visits</span><span><b>{doctor.leads30}</b>call taps</span>
              </div>
            )}
            <dl className="hw-dl">
              <dt>Last checked</dt><dd>{doctor.profile.lastVerifiedAt ? `${day(doctor.profile.lastVerifiedAt)}${doctor.lastVerifiedBy ? ` by ${doctor.lastVerifiedBy}` : ''}` : 'Never'}</dd>
              {doctor.delistReason && <><dt>Delisted</dt><dd>{DELIST.find(([v]) => v === doctor.delistReason)?.[1] ?? doctor.delistReason}</dd></>}
            </dl>
            {!phone && canPublish && doctor.status === 'published' && <LinkTo1hms doctorId={doctor.profile.id} onLinked={load} />}
          </aside>
        )}
        {/* On a phone the panel stays short so the form starts on the first screen; linking to 1HMS waits below the form. */}
        {phone && doctor && canPublish && doctor.status === 'published' && <div className="ud-side ud-after"><LinkTo1hms doctorId={doctor.profile.id} onLinked={load} /></div>}
      </div>
    </div>
  );
}
