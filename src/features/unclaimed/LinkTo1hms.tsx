import { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage, unclaimedService, type LinkCandidate } from './unclaimedService';

// Once the clinic has joined 1HMS, link this Doctor Dekho profile to the doctor they set up there. The page then moves for good to
// the partner doctor's page (308), so this asks once more before doing it. Candidates are 1HMS doctors in the same city or hospital,
// best match first.

export default function LinkTo1hms({ doctorId, onLinked }: { doctorId: string; onLinked: () => void }) {
  const [list, setList] = useState<LinkCandidate[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    unclaimedService.linkCandidates(doctorId).then((r) => { if (live) setList(r); }).catch((e) => { if (live) { setList([]); setFailed(errorMessage(e)); } });
    return () => { live = false; };
  }, [doctorId]);

  const link = async (c: LinkCandidate) => {
    setBusy(true);
    try { await unclaimedService.linkTo1hms(doctorId, c.doctorId); toast.success(`Linked to ${c.name} on 1HMS.`); onLinked(); }
    catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(false); setPicked(null); }
  };

  return (
    <section className="ud-link" aria-label="Link to 1HMS">
      <h3><Link2 size={16} /> Link to 1HMS</h3>
      <p className="ud-muted">When the clinic has joined 1HMS, choose the doctor they set up there. This can&apos;t be undone.</p>
      {!list ? <div className="hw-empty">Looking…</div> : failed ? <p role="alert" className="hw-err">Couldn’t look for 1HMS doctors: {failed}</p> : list.length === 0 ? <div className="hw-empty">No 1HMS doctor in this doctor’s towns matches the name or registration number yet.</div> : (
        <ul className="ud-cands">
          {list.map((c) => (
            <li key={c.doctorId}>
              <div>
                <b>{c.name}</b>
                <div className="ud-muted">{[c.hospitalName, c.city].filter(Boolean).join(', ')}{c.registrationMatches ? ' · registration matches' : ''}</div>
              </div>
              {picked === c.doctorId ? (
                <span className="ud-outcomes">
                  <button type="button" className="hw-btn hw-btn-primary hw-sm" disabled={busy} onClick={() => link(c)}>Yes, link</button>
                  <button type="button" className="hw-btn hw-sm" disabled={busy} onClick={() => setPicked(null)}>Cancel</button>
                </span>
              ) : <button type="button" className="hw-btn hw-sm" onClick={() => setPicked(c.doctorId)}>Link</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
