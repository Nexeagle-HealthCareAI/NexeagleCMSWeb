import { useCallback, useEffect, useState } from 'react';
import { Headset, Phone, RefreshCw, Siren } from 'lucide-react';
import { toast } from 'sonner';
import CustomerTabs from '../../components/CustomerTabs';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoTabs from './DoctorDekhoTabs';
import { PERM, STATUS_LABEL, daysText, dueText, errorMessage, unclaimedService, when, type DoctorAdmin, type DoctorRow, type HelpCallRow, type HistoryRow } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// "Call me back" from Doctor Dekho and Vita (option 5). A helper calls the patient, helps them pick a specialty and doctor, then books
// a partner doctor or makes a request for an unclaimed one, or sends the visit details on WhatsApp. No medical advice on the call;
// anything that sounds like an emergency is told to call 108.
export default function HelpCallsPage() {
  const canHandle = useAuthStore((s) => s.permissions.includes(PERM.handle));
  const [rows, setRows] = useState<HelpCallRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    unclaimedService.helpCalls().then((r) => { if (live) { setRows(r); setError(null); } }).catch((e) => { if (live) setError(errorMessage(e)); });
    return () => { live = false; };
  }, [version]);

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><Headset size={24} /> Help calls</h1>
          <p className="hw-sub">Patients who asked a person to help them choose a doctor. Call by the time shown.</p>
        </div>
      </div>
      <CustomerTabs />
      <DoctorDekhoTabs />
      <div className="ud-split">
        <div className="hw-panel">
          <div className="hw-tabs"><span className="hw-tab on">Waiting</span>
            <button type="button" className="hw-btn hw-sm" style={{ marginLeft: 'auto' }} onClick={reload} aria-label="Refresh"><RefreshCw size={14} /></button>
          </div>
          {error && <p role="alert" className="hw-err">{error}</p>}
          {!rows ? <div className="hw-empty">Loading…</div> : rows.length === 0 ? <div className="hw-empty">No one is waiting for a call.</div> : (
            <div className="hw-tbl">
              <table>
                <thead><tr><th>Call by</th><th>Patient</th><th>About</th><th>Status</th></tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className={c.overdue ? 'ud-row-late' : undefined} onClick={() => setOpenId(c.id)}>
                      <td><b style={{ color: c.overdue ? '#B42318' : undefined }}>{dueText(c.dueAt)}</b><div className="ud-muted">{c.reference}</div></td>
                      <td>{c.patient || '—'}<div className="ud-muted">{c.mobile} · {c.town ?? ''}</div></td>
                      <td>{c.topic ?? '—'}{c.words && <div className="ud-muted">“{c.words}”</div>}</td>
                      <td><span className={`ud-pill ${c.status}`}>{STATUS_LABEL[c.status] ?? c.status}</span>{c.attempts > 0 && <div className="ud-muted">{c.attempts} tries</div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {openId ? <CallSide id={openId} canHandle={canHandle} onChanged={reload} /> : <div className="ud-side hw-muted">Choose a call.</div>}
      </div>
    </div>
  );
}

function CallSide({ id, canHandle, onChanged }: { id: string; canHandle: boolean; onChanged: () => void }) {
  const [data, setData] = useState<{ call: HelpCallRow; history: HistoryRow[] } | null>(null);
  const [mode, setMode] = useState<'request' | 'details' | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { unclaimedService.helpCall(id).then(setData).catch((e) => toast.error(errorMessage(e))); }, [id]);
  useEffect(() => { setData(null); setMode(null); load(); }, [load]);
  if (!data) return <div className="ud-side">Loading…</div>;
  const c = data.call;

  const send = async (status: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    try {
      await unclaimedService.helpCallOutcome(c.id, { status, ...extra });
      toast.success('Saved.');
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
    <aside className="ud-side" aria-label={`Help call ${c.reference}`}>
      <h2>{c.reference} · {c.patient || 'Patient'}</h2>
      <p className="ud-muted">Asked {when(c.createdAt)} from {c.fromPage?.replace('_', ' ') ?? 'Doctor Dekho'} · {c.language === 'hi' ? 'Hindi' : c.language}</p>
      {c.words && <div className="ud-script">“{c.words}”</div>}
      {canHandle && (
        <div className="ud-script">
          <b>Call {c.mobile}</b> {!c.mobile.includes('X') && <a href={`tel:${c.mobile}`} className="hw-btn hw-sm"><Phone size={14} /> Call</a>}
          <p style={{ margin: '8px 0 0' }}>Help them choose a specialty and a doctor. Don't give medical advice.</p>
          <p style={{ margin: '6px 0 0', color: '#B42318' }}><Siren size={14} /> Chest pain, breathing trouble, heavy bleeding or fainting: tell them to call 108 now.</p>
        </div>
      )}
      {canHandle && !mode && ['new', 'calling', 'no_answer'].includes(c.status) && (
        <div className="ud-outcomes">
          <button type="button" className="hw-btn" disabled={busy} onClick={() => send('calling')}>Calling</button>
          <button type="button" className="hw-btn" disabled={busy} onClick={() => send('no_answer')}>No answer</button>
          <button type="button" className="hw-btn hw-btn-primary" onClick={() => setMode('request')}>Make a request</button>
          <button type="button" className="hw-btn" onClick={() => setMode('details')}>Send visit details</button>
          <button type="button" className="hw-btn" disabled={busy} onClick={() => send('booked')}>Booked a partner doctor</button>
          <button type="button" className="hw-btn" disabled={busy} onClick={() => send('emergency_advised')}>Told to call 108</button>
          <button type="button" className="hw-btn hw-sm" disabled={busy} onClick={() => send('closed')}>Close</button>
        </div>
      )}
      {mode && <PickDoctor town={c.town ?? ''} withDay={mode === 'request'} busy={busy} onCancel={() => setMode(null)}
        onPick={(doctorId, chamberId, date, slot) => mode === 'request'
          ? send('requested', { request: { doctorId, chamberId, preferredDate: date, preferredSlot: slot } })
          : send('visit_details_sent', { doctorId, chamberId })} />}
      <div className="hw-history">
        <h2>History</h2>
        <ol>{data.history.map((h, i) => <li key={i}><b>{when(h.at)}</b> · {h.actorType === 'staff' ? h.actorId : h.actorType}{h.status ? ` · ${STATUS_LABEL[h.status] ?? h.status}` : ''}{h.note ? ` · ${h.note}` : ''}{h.messageSent ? ` · WhatsApp: ${h.messageSent}` : ''}</li>)}</ol>
      </div>
    </aside>
  );
}

function PickDoctor({ town, withDay, busy, onPick, onCancel }: {
  town: string; withDay: boolean; busy: boolean; onCancel: () => void; onPick: (doctorId: string, chamberId: string, date: string, slot: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [list, setList] = useState<DoctorRow[]>([]);
  const [doctor, setDoctor] = useState<DoctorAdmin | null>(null);
  const [chamberId, setChamberId] = useState('');
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('morning');

  useEffect(() => {
    const t = setTimeout(() => unclaimedService.doctors({ status: 'published', search, city: search ? undefined : town }).then((r) => setList(r.items)).catch(() => undefined), 250);
    return () => clearTimeout(t);
  }, [search, town]);

  return (
    <div className="ud-chamber">
      {!doctor ? (
        <>
          <label className="hw-field">Unclaimed doctor<input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Doctors in ${town || 'any town'}`} /></label>
          <ul className="ud-check">
            {list.slice(0, 8).map((d) => (
              <li key={d.id}><button type="button" className="hw-btn hw-sm" onClick={() => unclaimedService.doctor(d.id).then((x) => { setDoctor(x); setChamberId(x?.profile.chambers[0]?.chamberId ?? ''); })}>{d.name}</button> {d.specialty} · {d.clinicName}</li>
            ))}
          </ul>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); onPick(doctor.profile.id, chamberId, date, slot); }} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b>{doctor.profile.name}</b>
          <label className="hw-field">Where
            <select value={chamberId} onChange={(e) => setChamberId(e.target.value)}>
              {doctor.profile.chambers.map((ch) => <option key={ch.chamberId} value={ch.chamberId}>{ch.clinic.name} · {daysText(ch.days)}</option>)}
            </select>
          </label>
          {withDay && (
            <div className="ud-two">
              <label className="hw-field">Day<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
              <label className="hw-field">Time of day
                <select value={slot} onChange={(e) => setSlot(e.target.value)}><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option></select>
              </label>
            </div>
          )}
          <div className="hw-actions">
            <button type="button" className="hw-btn" onClick={() => setDoctor(null)}>Another doctor</button>
            <button type="submit" className="hw-btn hw-btn-primary" disabled={busy || !chamberId}>{withDay ? 'Make the request' : 'Send on WhatsApp'}</button>
          </div>
        </form>
      )}
      <button type="button" className="hw-btn hw-sm" onClick={onCancel}>Back</button>
    </div>
  );
}
