import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Stethoscope } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoEyebrow from './DoctorDekhoEyebrow';
import { DOCTORS_CHANGED, PERM, STATUS_LABEL, day, errorMessage, unclaimedService, type DoctorRow, type Summary } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Doctors whose hospital is not on 1HMS, listed by the team so patients find a doctor where Doctor Dekho had none. Patients send an
// appointment request; the team (or the clinic, by WhatsApp link) confirms it. A profile is published only when it passes the checks
// (a chamber with OPD days, where the details came from, checked within 90 days, the clinic's consent).

type Filter = 'all' | 'published' | 'draft' | 'recheck' | 'flagged' | 'delisted';

export default function UnclaimedListPage() {
  const navigate = useNavigate();
  const canEdit = useAuthStore((s) => s.permissions.includes(PERM.edit));
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [rows, setRows] = useState<DoctorRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [changes, setChanges] = useState(0);

  // Load again when the Add a doctor pop-up over this list adds doctors.
  useEffect(() => {
    const again = () => setChanges((n) => n + 1);
    window.addEventListener(DOCTORS_CHANGED, again);
    return () => window.removeEventListener(DOCTORS_CHANGED, again);
  }, []);

  useEffect(() => {
    unclaimedService.summary().then(setSummary).catch(() => undefined);
  }, [changes]);

  useEffect(() => {
    let live = true;
    const handle = setTimeout(() => {
      unclaimedService.doctors({
        status: filter === 'published' || filter === 'draft' || filter === 'delisted' ? filter : undefined,
        recheck: filter === 'recheck', flagged: filter === 'flagged', search, city,
      }).then((r) => { if (live) { setRows(r.items); setTotal(r.total); setError(null); } })
        .catch((e) => { if (live) setError(errorMessage(e)); });
    }, 250);
    return () => { live = false; clearTimeout(handle); };
  }, [filter, search, city, changes]);

  const stats: { id: Filter; label: string; n?: number; red?: boolean }[] = [
    { id: 'published', label: 'Live on Doctor Dekho', n: summary?.published },
    { id: 'draft', label: 'Drafts', n: summary?.drafts },
    { id: 'recheck', label: 'Due for a recheck', n: summary?.dueForRecheck, red: (summary?.dueForRecheck ?? 0) > 0 },
    { id: 'flagged', label: 'Flagged for review', n: summary?.flagged, red: (summary?.flagged ?? 0) > 0 },
  ];

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <DoctorDekhoEyebrow />
          <h1 className="hw-h1"><Stethoscope size={24} /> Doctors</h1>
          <p className="hw-sub">Partner doctors book instantly. Unclaimed doctors take appointment requests that our team confirms with the clinic.</p>
        </div>
        {canEdit && (
          <div className="hw-actions">
            <Link className="hw-btn hw-btn-primary ud-add" to="/doctors/add"><Plus size={16} /> Add a doctor</Link>
          </div>
        )}
      </div>

      <div className="ud-stats" role="group" aria-label="Show">
        {stats.map((s) => (
          <button key={s.id} type="button" className={`ud-stat ${s.red ? 'red' : ''} ${filter === s.id ? 'on' : ''}`} aria-pressed={filter === s.id}
            onClick={() => setFilter(filter === s.id ? 'all' : s.id)}>
            <span>{s.label}</span><b>{s.n ?? '–'}</b>
          </button>
        ))}
      </div>

      <div className="hw-panel">
        <div className="hw-bar">
          <input type="text" placeholder="Search by doctor's name" aria-label="Search by doctor's name" value={search} onChange={(e) => setSearch(e.target.value)} />
          <input type="text" placeholder="Town" aria-label="Town" value={city} onChange={(e) => setCity(e.target.value)} />
          <span className="ud-muted">{total} doctors</span>
        </div>
        {error && <p role="alert" className="hw-err">{error}</p>}
        {!rows ? <div className="hw-empty">Loading…</div> : rows.length === 0 ? (
          <div className="hw-empty">
            <b>No doctors here yet.</b> {canEdit && 'Use Quick add with a photo of the signboard, or import the field team\'s sheet.'}
          </div>
        ) : (
          <div className="hw-tbl ud-list">
            <table>
              <thead><tr><th>Doctor</th><th>Clinic and town</th><th>Status</th><th>Last checked</th><th>Requests (30 days)</th></tr></thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} onClick={() => navigate(`/doctors/unclaimed/${d.id}`)}>
                    <td><Link to={`/doctors/unclaimed/${d.id}`} onClick={(e) => e.stopPropagation()}><b>{d.name}</b></Link><div className="ud-muted">{d.specialty ?? '—'}</div></td>
                    <td>{d.clinicName ?? '—'}<div className="ud-muted">{d.city ?? ''}</div></td>
                    <td>
                      <span className={`ud-pill ${d.status}`}>{STATUS_LABEL[d.status] ?? d.status}</span>{' '}
                      {d.flagged && <span className="ud-pill late">Flagged</span>}
                    </td>
                    <td>{d.lastVerifiedAt ? day(d.lastVerifiedAt) : 'Never'}{d.dueForRecheck && <div className="ud-muted" style={{ color: '#B42318' }}>Recheck due</div>}</td>
                    <td>{d.requests30}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
