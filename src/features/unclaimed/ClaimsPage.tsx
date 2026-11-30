import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import CustomerTabs from '../../components/CustomerTabs';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoTabs from './DoctorDekhoTabs';
import LinkTo1hms from './LinkTo1hms';
import { PERM, STATUS_LABEL, errorMessage, unclaimedService, when, type ClaimRow, type ClaimView } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Doctors (or their clinic's staff) who claimed their Doctor Dekho profile. The code went to the clinic's number we already had,
// never to a number they typed. Check the registration on the NMC register and call the clinic once, then approve: the "not yet
// claimed" notice comes off, request links switch on if the clinic agreed, and the clinic gets its numbers with the 1HMS offer.

const VIEWS: { id: ClaimView; label: string }[] = [
  { id: 'check', label: 'To check' },
  { id: 'waiting', label: 'Waiting for the code' },
  { id: 'hms', label: 'Interested in 1HMS' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Not genuine or lapsed' },
];
const HMS: [string, string][] = [['interested', 'Interested'], ['demo_booked', 'Demo booked'], ['joined', 'Joined 1HMS'], ['not_now', 'Not now']];

export default function ClaimsPage() {
  const perms = useAuthStore((s) => s.permissions);
  const canPublish = perms.includes(PERM.publish);
  const canEdit = perms.includes(PERM.edit);
  const [view, setView] = useState<ClaimView>('check');
  const [loaded, setLoaded] = useState<{ view: ClaimView; rows: ClaimRow[] } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    unclaimedService.claims(view).then((rows) => { if (live) { setLoaded({ view, rows }); setError(null); } }).catch((e) => { if (live) setError(errorMessage(e)); });
    return () => { live = false; };
  }, [view, version]);

  const rows = loaded?.view === view ? loaded.rows : null;
  const open = rows?.find((r) => r.claimId === openId) ?? null;

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><BadgeCheck size={24} /> Claims</h1>
          <p className="hw-sub">Doctors who claimed their profile. Approve after checking the registration and calling the clinic once.</p>
        </div>
      </div>
      <CustomerTabs />
      <DoctorDekhoTabs />
      <div className="ud-split">
        <div className="hw-panel">
          <div className="hw-tabs" role="tablist">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={`hw-tab ${view === v.id ? 'on' : ''}`} onClick={() => { setView(v.id); setOpenId(null); }}>{v.label}</button>
            ))}
            <button type="button" className="hw-btn hw-sm" style={{ marginLeft: 'auto' }} onClick={reload} aria-label="Refresh"><RefreshCw size={14} /></button>
          </div>
          {error && <p role="alert" className="hw-err">{error}</p>}
          {!rows ? <div className="hw-empty">Loading…</div> : rows.length === 0 ? <div className="hw-empty">Nothing here.</div> : (
            <div className="hw-tbl">
              <table>
                <thead><tr><th>Doctor</th><th>Who claimed</th><th>Checks</th><th>1HMS</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.claimId} onClick={() => setOpenId(r.claimId)} aria-selected={openId === r.claimId}>
                      <td><b>{r.doctorName}</b><div className="ud-muted">{[r.clinicName, r.city].filter(Boolean).join(', ')}</div></td>
                      <td>{r.claimantName}<div className="ud-muted">{r.claimantRole === 'doctor' ? 'The doctor' : 'Clinic staff'} · {when(r.createdAt)}</div></td>
                      <td>
                        <span className={`ud-pill ${r.status === 'verified' || r.status === 'approved' ? 'confirmed' : r.status === 'needs_call' ? 'suggested' : r.status === 'rejected' || r.status === 'expired' ? 'declined' : 'new'}`}>{STATUS_LABEL[r.status] ?? r.status}</span>{' '}
                        <span className={`ud-pill ${r.registrationMatches === true ? 'confirmed' : r.registrationMatches === false ? 'declined' : 'suggested'}`}>
                          {r.registrationMatches === true ? 'Registration matches' : r.registrationMatches === false ? "Registration doesn't match" : 'No registration to compare'}
                        </span>
                      </td>
                      <td>{r.oneHmsStatus ? HMS.find(([k]) => k === r.oneHmsStatus)?.[1] : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {open ? <ClaimSide claim={open} canPublish={canPublish} canEdit={canEdit} onChanged={reload} /> : <div className="ud-side hw-muted">Choose a claim.</div>}
      </div>
    </div>
  );
}

function ClaimSide({ claim: c, canPublish, canEdit, onChanged }: { claim: ClaimRow; canPublish: boolean; canEdit: boolean; onChanged: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (what: () => Promise<void>, done: string) => {
    setBusy(true);
    try { await what(); toast.success(done); setNote(''); onChanged(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const decidable = c.status === 'verified' || c.status === 'needs_call';

  return (
    <aside className="ud-side" aria-label={`Claim for ${c.doctorName}`}>
      <h2>{c.doctorName}</h2>
      <dl className="hw-dl">
        <dt>Claimed by</dt><dd>{c.claimantName} ({c.claimantRole === 'doctor' ? 'the doctor' : 'clinic staff'})</dd>
        <dt>Code</dt><dd>{c.status === 'needs_call' ? (c.codeSentTo ? 'Not confirmed: call the clinic' : 'No mobile on file: call the clinic') : c.codeVerifiedAt ? `Verified on the clinic's number ${c.codeSentTo ?? ''}` : `Sent to ${c.codeSentTo ?? '—'}`}</dd>
        <dt>Registration</dt><dd>{[c.registrationNumber, c.registrationCouncil].filter(Boolean).join(', ') || '—'}{c.ourRegistrationNumber ? ` (ours: ${c.ourRegistrationNumber})` : ''}</dd>
        <dt>Corrections</dt><dd>{c.corrections ? `“${c.corrections}”` : 'None'}</dd>
        <dt>Request links</dt><dd>{c.requestLinksConsent ? 'The clinic agreed on this number' : 'Not agreed'}</dd>
        {c.reviewedBy && <><dt>Decided</dt><dd>{c.reviewedBy} · {when(c.reviewedAt)}{c.reviewNote ? ` · ${c.reviewNote}` : ''}</dd></>}
      </dl>
      <Link className="hw-btn hw-sm" to={`/doctors/unclaimed/${c.doctorId}`}><ExternalLink size={14} /> Open the profile to make corrections</Link>

      {decidable && canPublish && (
        <>
          <div className="ud-script">Check the registration on the NMC&apos;s Indian Medical Register, and call the clinic once before approving.</div>
          <label className="hw-field">Note<input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called reception, confirmed" /></label>
          <div className="ud-outcomes">
            <button type="button" className="hw-btn hw-btn-primary" disabled={busy} onClick={() => act(() => unclaimedService.approveClaim(c.claimId, note), 'Approved. The clinic got the 1HMS offer on WhatsApp.')}>Approve</button>
            <button type="button" className="hw-btn" disabled={busy || !note.trim()} onClick={() => act(() => unclaimedService.rejectClaim(c.claimId, note), 'Marked as not genuine.')}>Not genuine</button>
          </div>
          <p className="ud-muted">Approve removes “not yet claimed”, switches on request links when the clinic agreed, and sends the clinic its 30-day numbers with a 1HMS demo offer.</p>
        </>
      )}

      {canEdit && (c.status === 'approved' || c.wantsOneHms) && (
        <label className="hw-field">1HMS
          <select value={c.oneHmsStatus ?? ''} onChange={(e) => act(() => unclaimedService.oneHms(c.claimId, e.target.value), 'Saved.')}>
            <option value="" disabled>Choose…</option>
            {HMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      )}

      {canPublish && c.status === 'approved' && !c.claimed && <LinkTo1hms doctorId={c.doctorId} onLinked={onChanged} />}
      {c.claimed && <p className="ud-muted">Linked to 1HMS: the page now moves to the partner doctor&apos;s page.</p>}
    </aside>
  );
}
