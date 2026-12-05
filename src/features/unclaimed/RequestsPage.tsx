import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Phone, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoEyebrow from './DoctorDekhoEyebrow';
import { PERM, STATUS_LABEL, day, daysText, dueText, errorMessage, unclaimedService, when, type RequestDetail, type RequestRow } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Appointment requests for unclaimed doctors, oldest promise first. A clinic that opted in answers by WhatsApp link; with no reply in
// 30 minutes, or for any other clinic, the request is here to call. The patient is never told "confirmed" until the clinic agrees:
// each outcome sends the patient the matching WhatsApp message.

type View = 'open' | 'overdue' | 'mine' | 'confirmed';

export default function RequestsPage() {
  const me = useAuthStore((s) => s.user?.name ?? '');
  const canHandle = useAuthStore((s) => s.permissions.includes(PERM.handle));
  const [view, setView] = useState<View>('open');
  const [rows, setRows] = useState<RequestRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    unclaimedService.requests({ overdue: view === 'overdue', assignedTo: view === 'mine' ? me : undefined, status: view === 'confirmed' ? 'confirmed' : undefined })
      .then((r) => { if (live) { setRows(r); setError(null); } })
      .catch((e) => { if (live) setError(errorMessage(e)); });
    return () => { live = false; };
  }, [view, me, version]);

  // The countdown moves on its own.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);

  const views: { id: View; label: string }[] = [
    { id: 'open', label: 'Waiting' }, { id: 'overdue', label: 'Late' }, { id: 'mine', label: 'Mine' }, { id: 'confirmed', label: 'Confirmed' },
  ];

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <DoctorDekhoEyebrow back />
          <h1 className="hw-h1"><CalendarClock size={24} /> Appointment requests</h1>
          <p className="hw-sub">Promise to patients: confirmed with the clinic within 2 hours, 9 am–7 pm. After 6 pm, by 10 am the next day.</p>
        </div>
      </div>

      <div className="ud-split">
        <div className="hw-panel">
          <div className="hw-tabs" role="tablist">
            {views.map((v) => (
              <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={`hw-tab ${view === v.id ? 'on' : ''}`} onClick={() => setView(v.id)}>{v.label}</button>
            ))}
            <button type="button" className="hw-btn hw-sm" style={{ marginLeft: 'auto' }} onClick={reload} aria-label="Refresh"><RefreshCw size={14} /></button>
          </div>
          {error && <p role="alert" className="hw-err">{error}</p>}
          {!rows ? <div className="hw-empty">Loading…</div> : rows.length === 0 ? <div className="hw-empty">Nothing here.</div> : (
            <div className="hw-tbl">
              <table>
                <thead><tr><th>Due</th><th>Patient</th><th>Doctor and clinic</th><th>Wants</th><th>Status</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={r.overdue ? 'ud-row-late' : undefined} onClick={() => setOpenId(r.id)} aria-selected={openId === r.id}>
                      <td><b style={{ color: r.overdue ? '#B42318' : undefined }}>{dueText(r.dueAt, now)}</b><div className="ud-muted">{r.reference}</div></td>
                      <td>{r.patient}<div className="ud-muted">{r.mobile}</div>{r.mobileVerified === false && <span className="ud-pill suggested">Number not verified</span>}</td>
                      <td>{r.doctorName}<div className="ud-muted">{r.clinicName}</div></td>
                      <td>{day(r.preferredDate)}<div className="ud-muted">{r.preferredSlot}</div></td>
                      <td>
                        <span className={`ud-pill ${r.status}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
                        {r.route === 'link' && r.linkState && <div className="ud-muted">Clinic link: {r.linkState}</div>}
                        {r.assignedTo && <div className="ud-muted">{r.assignedTo}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {openId ? <RequestSide id={openId} canHandle={canHandle} me={me} onChanged={reload} /> : <div className="ud-side hw-muted">Choose a request to call about it.</div>}
      </div>
    </div>
  );
}

function RequestSide({ id, canHandle, me, onChanged }: { id: string; canHandle: boolean; me: string; onChanged: () => void }) {
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [mode, setMode] = useState<'confirmed' | 'suggested' | 'declined' | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [tokenNote, setTokenNote] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { unclaimedService.request(id).then(setDetail).catch((e) => toast.error(errorMessage(e))); }, [id]);
  useEffect(() => { setDetail(null); setMode(null); load(); }, [load]);
  useEffect(() => { if (detail) { setDate(detail.request.preferredDate.slice(0, 10)); setTime(''); setTokenNote(''); setNote(''); } }, [detail, mode]);

  if (!detail) return <div className="ud-side">Loading…</div>;
  const r = detail.request;
  const open = ['new', 'calling', 'sent', 'suggested'].includes(r.status);
  const unverified = r.mobileVerified === false;
  const dialable = /^\+?\d{10,13}$/.test(r.mobile);

  const send = async (status: string, extra: Record<string, string | undefined> = {}) => {
    setBusy(true);
    try {
      await unclaimedService.outcome(r.id, { status, ...extra });
      toast.success(status === 'confirmed' ? 'Confirmed. The patient got the details on WhatsApp.' : 'Saved.');
      setMode(null);
      load();
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="ud-side" aria-label={`Request ${r.reference}`}>
      <h2>{r.reference} · {r.patient}</h2>
      <p className="ud-muted">Sent {when(r.createdAt)} · {r.language === 'hi' ? 'Hindi' : r.language === 'hinglish' ? 'Hinglish' : 'English'}{r.reason ? ` · “${r.reason}”` : ''}</p>

      {canHandle && open && unverified && (
        <div className="ud-script ud-script-first">
          <b>First, call the patient</b> {dialable ? <a href={`tel:${r.mobile}`} className="hw-btn hw-sm"><Phone size={14} /> {r.mobile}</a> : <span className="ud-muted">{r.mobile}</span>}
          <p style={{ margin: '8px 0 0' }}>
            “Namaste, I'm calling from Doctor Dekho. Is this {r.patient.split(' ')[0]}? You asked to see {r.doctorName} on {day(r.preferredDate)}, {r.preferredSlot}.
            I'll check with the clinic and call you back.”
          </p>
          <p className="ud-muted" style={{ margin: '6px 0 0' }}>
            They booked without the WhatsApp code, so this number hasn't been checked. Nothing goes to it on WhatsApp until you record what the clinic said.
            If it's a wrong number or nobody asked, cancel the request.
          </p>
        </div>
      )}

      {canHandle && open && (
        <div className="ud-script">
          <b>{unverified ? 'Then call' : 'Call'} {r.clinicName}</b> {r.clinicPhone && <a href={`tel:${r.clinicPhone}`} className="hw-btn hw-sm"><Phone size={14} /> {r.clinicPhone}</a>}
          <p style={{ margin: '8px 0 0' }}>
            “Namaste, I'm calling from Doctor Dekho. A patient, {r.patient.split(' ')[0]}, would like to see {r.doctorName} on {day(r.preferredDate)}, {r.preferredSlot}.
            Is the doctor sitting then, and what time should they come?”
          </p>
          <p className="ud-muted" style={{ margin: '6px 0 0' }}>The doctor's days: {daysText(r.days)}. Share the patient's name and number only once the clinic agrees.</p>
        </div>
      )}

      {canHandle && open && !mode && (
        <div className="ud-outcomes">
          {r.status !== 'calling' && <button type="button" className="hw-btn" disabled={busy} onClick={() => send('calling')}>I'm calling</button>}
          <button type="button" className="hw-btn hw-btn-primary" onClick={() => setMode('confirmed')}>Clinic confirmed</button>
          <button type="button" className="hw-btn" onClick={() => setMode('suggested')}>Another time</button>
          <button type="button" className="hw-btn" onClick={() => setMode('declined')}>Clinic declined</button>
          {unverified && <button type="button" className="hw-btn" disabled={busy} onClick={() => send('cancelled', { note: 'Wrong number, or the patient did not ask' })}>Wrong number</button>}
          {!r.assignedTo && <button type="button" className="hw-btn hw-sm" onClick={() => unclaimedService.assignRequest(r.id, me).then(() => { load(); onChanged(); })}>Take it</button>}
        </div>
      )}

      {mode && (
        <form className="ud-chamber" onSubmit={(e) => { e.preventDefault(); send(mode, { date: mode === 'declined' ? undefined : date, time: time || undefined, tokenNote: tokenNote || undefined, note: note || undefined }); }}>
          {mode !== 'declined' && (
            <div className="ud-two">
              <label className="hw-field">Day<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
              <label className="hw-field">Time (if given)<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
            </div>
          )}
          {mode === 'confirmed' && <label className="hw-field">Token or note for the patient<input type="text" value={tokenNote} onChange={(e) => setTokenNote(e.target.value)} placeholder="Token 12, come by 5 pm" /></label>}
          <label className="hw-field">Note (for the history)<input type="text" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="hw-actions">
            <button type="button" className="hw-btn" onClick={() => setMode(null)}>Back</button>
            <button type="submit" className="hw-btn hw-btn-primary" disabled={busy}>
              {mode === 'confirmed' ? 'Confirm and tell the patient' : mode === 'suggested' ? 'Offer this time to the patient' : 'Tell the patient, with other doctors'}
            </button>
          </div>
        </form>
      )}

      {detail.alternatives.length > 0 && (
        <div>
          <span className="hw-label">Partner doctors to offer</span>
          <ul className="ud-check">{detail.alternatives.map((p) => <li key={p.doctorId}>{p.name} · {p.specialty} · {p.hospitalName}</li>)}</ul>
        </div>
      )}

      <div className="hw-history">
        <h2>History</h2>
        <ol>
          {detail.history.map((h, i) => (
            <li key={i}><b>{when(h.at)}</b> · {h.actorType === 'staff' ? h.actorId : h.actorType}{h.status ? ` · ${STATUS_LABEL[h.status] ?? h.status}` : ''}{h.note ? ` · ${h.note}` : ''}{h.messageSent ? ` · WhatsApp: ${h.messageSent}` : ''}</li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
