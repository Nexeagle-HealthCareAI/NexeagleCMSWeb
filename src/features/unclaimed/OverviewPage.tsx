import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard } from 'lucide-react';
import DoctorDekhoEyebrow from './DoctorDekhoEyebrow';
import { keptShare } from './overview';
import { TYPE_LABEL } from './today';
import { dueText, errorMessage, unclaimedService, type Overview, type TodayItem } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Doctor Dekho → Overview: how the patient site is doing and where to work next. The period's numbers against the period before;
// the path from search to visit with its biggest drop; specialty-and-town pages people came to and found nobody on (a square opens
// Add a doctor for it); the top of Work today; and the clinics ready for the 1HMS pitch.

const RANGES: [number, string][] = [[7, '7 days'], [30, '30 days'], [90, '90 days']];
const HMS: Record<string, string> = { interested: 'Interested', demo_booked: 'Demo booked', joined: 'Joined 1HMS', not_now: 'Not now' };
const SPEC: Record<string, string> = {
  general: 'Physician', cardiology: 'Cardio', dermatology: 'Derma', gastroenterology: 'Gastro', pulmonology: 'Chest', psychiatry: 'Psych',
  nephrology: 'Nephro', endocrinology: 'Endo', urology: 'Uro', pediatrics: 'Child', gynecology: 'Gynae', orthopedics: 'Ortho', ent: 'ENT',
  ophthalmology: 'Eye', neurology: 'Neuro', oncology: 'Cancer', dentistry: 'Dental',
};
const specName = (s: string) => SPEC[s] ?? s.charAt(0).toUpperCase() + s.slice(1);

export default function OverviewPage() {
  const navigate = useNavigate();
  const [days, setDays] = useState(30);
  const [loaded, setLoaded] = useState<{ days: number; o: Overview | null } | null>(null);
  const [now, setNow] = useState<TodayItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [clock] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    unclaimedService.overview(days).then((o) => { if (live) { setLoaded({ days, o }); setError(null); } }).catch((e) => { if (live) setError(errorMessage(e)); });
    return () => { live = false; };
  }, [days]);
  useEffect(() => {
    let live = true;
    unclaimedService.today(false).then((r) => { if (live) setNow(r.slice(0, 3)); }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  const o = loaded?.days === days ? loaded.o : null;
  const top = o?.funnel[0]?.count || 1;

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <DoctorDekhoEyebrow />
          <h1 className="hw-h1"><LayoutDashboard size={24} /> Overview</h1>
          <p className="hw-sub">How Doctor Dekho is doing, and where to work next.</p>
        </div>
      </div>

      <div className="ov-range" role="group" aria-label="Period">
        <span className="ud-muted">Showing</span>
        {RANGES.map(([d, label]) => (
          <button key={d} type="button" aria-pressed={days === d} className={`td-chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>{label}</button>
        ))}
      </div>
      {error && <p role="alert" className="hw-err">{error}</p>}
      {!o && !error && <div className="hw-empty">Loading…</div>}

      {o && (
        <>
          <section className="ov-tiles" aria-label="Numbers">
            {o.tiles.map((t) => (
              <div key={t.key} className="ov-card ov-tile">
                <span className="ud-muted">{t.label}</span>
                <b>{t.value}</b>
                <span className={`ov-note ${t.good === true ? 'good' : t.good === false ? 'bad' : ''}`}>{t.note}</span>
              </div>
            ))}
          </section>

          <div className="ov-two">
            <section className="ov-card" aria-label="Needs you now">
              <div className="ov-head"><b>Needs you now</b><Link to="/doctors/today">Open Work today →</Link></div>
              {now.length === 0 && <div className="hw-empty">Nothing waiting.</div>}
              {now.map((i) => (
                <Link key={i.key} to="/doctors/today" className="ov-now">
                  <span className={`td-bar-mark ${i.late ? 'late' : ''}`} />
                  <span className="td-row-main"><b>{i.title}</b><span className="ud-muted">{TYPE_LABEL[i.type]} · {i.why}</span></span>
                  {i.dueAt && <span className={`td-due ${i.late ? 'late' : ''}`}>{dueText(i.dueAt, clock)}</span>}
                </Link>
              ))}
            </section>

            <section className="ov-card" aria-label="From search to visit">
              <b>From search to visit</b>
              <span className="ud-muted">People at each step. The step that keeps the fewest from the one before is in orange.</span>
              {o.funnel.map((f, i) => (
                <div key={f.label} className="ov-step">
                  <div className="ov-step-top"><span>{f.label}</span><b>{f.count}</b><span className="ud-muted ov-kept">{keptShare(o.funnel, i)}</span></div>
                  <div className="ov-bar"><div className={i === o.biggestDrop ? 'drop' : ''} style={{ width: `${Math.max(2, (f.count / top) * 100)}%` }} /></div>
                </div>
              ))}
              {o.biggestDrop != null && (
                <div className="ov-tip">Biggest drop: {o.funnel[o.biggestDrop - 1].label.toLowerCase()} → {o.funnel[o.biggestDrop].label.toLowerCase()} ({keptShare(o.funnel, o.biggestDrop)} carry on).</div>
              )}
            </section>
          </div>

          <section className="ov-card" aria-label="Where patients find nobody">
            <div className="ov-head"><b>Where patients find nobody</b><span className="ud-muted">Doctors listed per specialty and town. Red: people opened the page and found no one. A square opens Add a doctor.</span></div>
            <div className="ov-grid-wrap">
              <table className="ov-grid">
                <thead><tr><th />{o.specialties.map((s) => <th key={s} scope="col">{specName(s)}</th>)}</tr></thead>
                <tbody>
                  {o.coverage.map((row) => (
                    <tr key={row.town}>
                      <th scope="row">{row.town}</th>
                      {row.cells.map((c) => {
                        const n = c.partners + c.unclaimed;
                        const title = `${specName(c.specialty)} in ${row.town}: ${n} listed (${c.partners} on 1HMS)${c.pageVisits ? `, ${c.pageVisits} visits to the page` : ''}`;
                        return (
                          <td key={c.specialty}>
                            <button type="button" title={title} aria-label={title}
                              className={`ov-cell ${c.foundNobody ? 'hot' : n === 0 ? 'none' : n < 2 ? 'few' : 'ok'}`}
                              onClick={() => navigate(`/doctors/add?specialty=${encodeURIComponent(c.specialty)}&town=${encodeURIComponent(row.town)}${c.foundNobody ? '&found=nobody' : ''}`)}>
                              {n}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ov-card" aria-label="Clinics ready for 1HMS">
            <div className="ov-head"><b>Clinics ready for 1HMS</b><span className="ud-muted">5 or more visits in 30 days, or asked about 1HMS when claiming</span></div>
            {o.readyClinics.length === 0 && <div className="hw-empty">None yet.</div>}
            {o.readyClinics.map((c) => (
              <div key={c.clinicId} className="ov-clinic">
                <b>{c.name}{c.city ? `, ${c.city}` : ''}</b>
                <span className="ud-muted">{c.why}</span>
                <span className={`ud-pill ${c.oneHmsStatus ? 'confirmed' : 'new'}`}>{c.oneHmsStatus ? HMS[c.oneHmsStatus] ?? c.oneHmsStatus : 'Not contacted'}</span>
                {c.claimed && <Link className="hw-btn hw-sm" to="/doctors/claims">Open the claim</Link>}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
