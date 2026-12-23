import { useEffect, useState } from 'react';
import { contentPlannerService, plannerError } from './services/contentPlannerService';
import { PILLARS, pillarOf } from './plannerRules';
import type { PlannerMix } from './types';

// One month: pieces per pillar against the playbook's share (each piece counted once, not once per platform), the
// series and the slots filled. Bars run from 0 to 40%; the black mark is the playbook's target.

const SCALE = 40;

export default function MixView({ date }: { date: string }) {
  const [month, setMonth] = useState(date.slice(0, 7));
  const [mix, setMix] = useState<PlannerMix | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    contentPlannerService.mix(month).then(m => { if (live) { setMix(m); setError(null); } }).catch(e => { if (live) setError(plannerError(e)); });
    return () => { live = false; };
  }, [month]);

  const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div>
      <div className="cp-tools">
        <h2 className="cp-h2">Pillar mix · {label}</h2>
        <label className="cp-filter">Month <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></label>
      </div>
      {error && <p className="cp-err" role="alert">{error}</p>}
      {!mix && !error && <p className="cp-muted">Loading…</p>}
      {mix && (
        <>
          <div className="cp-mixtop">
            <section className="cp-panel cp-grow" aria-label="Share by pillar">
              <h3 className="cp-h3">Share of {mix.pieces - mix.withoutPillar} pieces with a pillar{mix.withoutPillar > 0 ? ` (${mix.withoutPillar} without one)` : ''}</h3>
              <ul className="cp-bars">
                {mix.pillars.map(p => {
                  const c = pillarOf(p.key) ?? PILLARS[0];
                  const off = Math.abs(p.share - p.target) >= 5;
                  return (
                    <li key={p.key}>
                      <div className="cp-bar-label"><b>{p.name}</b><span>{p.count} pieces · <b className={off ? 'cp-warn' : 'cp-ok'}>{p.share}%</b> of {p.target}% target</span></div>
                      <div className="cp-bar" role="img" aria-label={`${p.name}: ${p.share}% against a target of ${p.target}%`}>
                        <span style={{ width: `${Math.min(100, (p.share / SCALE) * 100)}%`, background: c.color }} />
                        <i style={{ left: `${(p.target / SCALE) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
            <div className="cp-tiles">
              <div className="cp-panel"><div className="cp-muted cp-small">Slots filled this month</div><b className="cp-big">{mix.slotsFilled}</b> <span className="cp-muted">of {mix.slotsInMonth}</span></div>
              <div className="cp-panel"><div className="cp-muted cp-small">In the founder's own voice</div><b className="cp-big">{mix.byFounder}</b></div>
              <div className="cp-panel"><div className="cp-muted cp-small">Due and waiting to be posted by hand</div><b className="cp-big cp-warn">{mix.byHandWaiting}</b></div>
            </div>
          </div>
          <section className="cp-panel" aria-label="Series">
            <h3 className="cp-h3">Series</h3>
            <div className="cp-tablewrap">
              <table className="cp-table">
                <thead><tr><th scope="col">Series</th><th scope="col">Pillar</th><th scope="col">Where</th><th scope="col">Rhythm</th><th scope="col">This month</th></tr></thead>
                <tbody>
                  {mix.series.map(s => (
                    <tr key={s.seriesId}><th scope="row">{s.name}</th><td>{pillarOf(s.pillar)?.label ?? '—'}</td><td>{s.platforms ?? '—'}</td><td>{s.rhythm ?? '—'}</td><td>{s.planned} planned{s.posted ? ` · ${s.posted} posted` : ''}</td></tr>
                  ))}
                  {mix.series.length === 0 && <tr><td colSpan={5} className="cp-muted">No series yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
