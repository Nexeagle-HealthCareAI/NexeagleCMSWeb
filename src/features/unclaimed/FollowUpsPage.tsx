import { useCallback, useEffect, useState } from 'react';
import { HeartPulse, Phone } from 'lucide-react';
import { toast } from 'sonner';
import CustomerTabs from '../../components/CustomerTabs';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoTabs from './DoctorDekhoTabs';
import { PERM, STATUS_LABEL, day, errorMessage, unclaimedService, type FollowUpCounts, type FollowUpRow, type FollowUpView, type SalesRow } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// After a request is confirmed, WhatsApp does the follow-up by itself: the reminder the evening before, "did you go" the next morning,
// two private feedback questions, the free follow-up reminder and the clinic's monthly summary. This tab is for the cases a person
// should handle: no answer, didn't go, poor feedback, follow-ups to arrange, and clinics ready for a 1HMS conversation.

const VIEWS: { id: FollowUpView; label: string; key: keyof FollowUpCounts; red?: boolean; title: string; hint: string }[] = [
  { id: 'today', label: 'Visits today', key: 'today', title: 'Visits today', hint: 'Reminders went out at 6 pm yesterday.' },
  { id: 'waiting', label: 'No answer to “did you go”', key: 'waiting', title: 'No answer to “did you go”', hint: 'Asked twice on WhatsApp. A quick call settles it.' },
  { id: 'noshow', label: "Didn't go", key: 'noShow', red: true, title: "Patients who didn't go", hint: "They were offered another time on WhatsApp. Call those who didn't pick one." },
  { id: 'feedback', label: 'Feedback to look at', key: 'feedback', red: true, title: 'Feedback to look at', hint: '“Not good” or a wait over an hour. Private: never shown on Doctor Dekho.' },
  { id: 'due', label: 'Free follow-ups due', key: 'due', title: 'Free follow-ups ending soon', hint: 'Patients are asked 2 days before if they want it arranged.' },
  { id: 'sales', label: 'Clinics ready for sales', key: 'sales', title: 'Clinics ready for sales', hint: '5 or more visits from Doctor Dekho in 30 days.' },
];

export default function FollowUpsPage() {
  const canHandle = useAuthStore((s) => s.permissions.includes(PERM.handle));
  const [view, setView] = useState<FollowUpView>('noshow');
  const [counts, setCounts] = useState<FollowUpCounts | null>(null);
  // What was loaded, and for which view: a view that is still loading shows "Loading…", not the previous view's rows.
  const [loaded, setLoaded] = useState<{ view: FollowUpView; rows?: FollowUpRow[]; sales?: SalesRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => { unclaimedService.followUpCounts().then(setCounts).catch(() => undefined); }, [version]);
  useEffect(() => {
    let live = true;
    const request = view === 'sales'
      ? unclaimedService.sales().then((s) => { if (live) setLoaded({ view, sales: s }); })
      : unclaimedService.followUps(view).then((r) => { if (live) setLoaded({ view, rows: r }); });
    request.then(() => { if (live) setError(null); }).catch((e) => { if (live) setError(errorMessage(e)); });
    return () => { live = false; };
  }, [view, version]);

  const handled = async (id: string) => {
    try { await unclaimedService.handled(id); toast.success('Done.'); reload(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const current = VIEWS.find((v) => v.id === view)!;
  const rows = loaded?.view === view ? loaded.rows ?? null : null;
  const sales = loaded?.view === view ? loaded.sales ?? null : null;

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><HeartPulse size={24} /> Follow-ups</h1>
          <p className="hw-sub">Reminders, “did you go” and feedback questions go out by themselves. This tab is for the cases a person should handle.</p>
        </div>
      </div>
      <CustomerTabs />
      <DoctorDekhoTabs />

      <div className="ud-stats" role="group" aria-label="Show">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" className={`ud-stat ${v.red && (counts?.[v.key] ?? 0) > 0 ? 'red' : ''} ${view === v.id ? 'on' : ''}`} aria-pressed={view === v.id} onClick={() => setView(v.id)}>
            <span>{v.label}</span><b>{counts?.[v.key] ?? '–'}</b>
          </button>
        ))}
      </div>

      <div className="hw-panel">
        <div style={{ padding: '14px 16px' }}><b>{current.title}</b><div className="ud-muted">{current.hint}</div></div>
        {error && <p role="alert" className="hw-err">{error}</p>}
        {view === 'sales' ? (
          !sales ? <div className="hw-empty">Loading…</div> : sales.length === 0 ? <div className="hw-empty">No clinic has reached 5 visits in 30 days yet.</div> : (
            <div className="hw-tbl">
              <table>
                <thead><tr><th>Clinic</th><th>Last 30 days</th><th>WhatsApp</th><th>Monthly summary</th></tr></thead>
                <tbody>{sales.map((s) => (
                  <tr key={s.clinicId} className="hw-static">
                    <td><b>{s.clinicName}</b><div className="ud-muted">{s.city}</div></td>
                    <td>{s.requests30} requests · {s.visits30} visits</td>
                    <td>{s.whatsAppOptIn ? 'Opted in' : 'Not opted in'}</td>
                    <td>{s.monthlySummarySentAt ? `Sent ${day(s.monthlySummarySentAt)}` : '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )
        ) : !rows ? <div className="hw-empty">Loading…</div> : rows.length === 0 ? <div className="hw-empty">Nothing to do here.</div> : (
          <div className="hw-tbl">
            <table>
              <thead><tr><th>Patient</th><th>Doctor and clinic</th><th>Visit</th><th>Status</th><th>What happened</th><th></th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} className="hw-static">
                  <td><b>{r.patient}</b><div className="ud-muted">{r.reference} · {r.mobile}</div></td>
                  <td>{r.doctorName}<div className="ud-muted">{r.clinicName}</div></td>
                  <td>{r.visit}</td>
                  <td><span className={`ud-pill ${r.status}`}>{STATUS_LABEL[r.status] ?? r.status}</span></td>
                  <td>{r.what}</td>
                  <td className="hw-actions-cell">
                    {canHandle && !r.mobile.includes('X') && view !== 'today' && <a className="hw-btn hw-sm" href={`tel:${r.mobile}`}><Phone size={14} /> Call</a>}
                    {canHandle && view !== 'today' && <button type="button" className="hw-btn hw-sm" onClick={() => handled(r.id)}>Done</button>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
