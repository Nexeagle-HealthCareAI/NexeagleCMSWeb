import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, AlertCircle } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { HealthArea, Progress, ProgressWeek, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { change, n, pos } from '../../keywords/keywordUtils';

// Manage Website → Progress (CMS script 54): is the SEO work paying off? Site health first, each area judged on its own
// (no blended score), then clicks, page-one searches and showings against the week before, the weeks since the work
// began, each town, what the team did in the last 7 days, and what is not measured yet.

const COLOURS = ['#4f46e5', '#f59e0b', '#0d9488', '#db2777', '#64748b'];
const MEASURES = [
  { id: 'impressions', label: 'Shown' },
  { id: 'clicks', label: 'Clicks' },
  { id: 'pageOne', label: 'Page one' },
] as const;
type Measure = (typeof MEASURES)[number]['id'];
const SLOTS = 10;

const day = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—');
const addDays = (iso: string, d: number) => {
  const x = new Date(`${iso}T00:00:00`);
  x.setDate(x.getDate() + d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

const STATE = {
  good: { label: 'Healthy', Icon: Check },
  work: { label: 'Needs work', Icon: AlertCircle },
  none: { label: 'Not measured', Icon: Minus },
} as const;

function Area({ a }: { a: HealthArea }) {
  const s = STATE[a.state];
  return (
    <div className="pg-area" aria-label={`${a.title}: ${s.label}`}>
      <div className="pg-area-head">
        <b>{a.title}</b>
        <span className={`pg-state pg-${a.state}`}><s.Icon size={13} aria-hidden="true" />{s.label}</span>
      </div>
      <span className="pg-big">{a.big}</span>
      <ul className="pg-lines">{a.lines.map(l => <li key={l}>{l}</li>)}</ul>
      {a.link && <Link className="pg-link" to={a.link}>{a.linkLabel ?? 'Open'}</Link>}
    </div>
  );
}

function Delta({ now, before, worseWhenUp = false }: { now: number; before: number; worseWhenUp?: boolean }) {
  const c = change(now, before);
  if (c == null || c === 0) return <span className="pg-same">same as the week before</span>;
  const bad = worseWhenUp ? c > 0 : c < 0;
  return <span className={bad ? 'pg-down' : 'pg-up'}>{c > 0 ? '↑' : '↓'} {Math.abs(c)}% from {n(before)}</span>;
}

function Chart({ weeks, since, measure, towns }: { weeks: ProgressWeek[]; since: string; measure: Measure; towns: string[] }) {
  const slots: (ProgressWeek | { from: string; to: string; empty: true })[] = [...weeks];
  let last = weeks.length ? weeks[weeks.length - 1].to : since;
  while (slots.length < SLOTS) { const from = addDays(last, 1); last = addDays(last, 7); slots.push({ from, to: last, empty: true }); }
  const value = (w: ProgressWeek, t: string) => w.towns.find(x => x.town === t)?.[measure] ?? 0;
  const max = Math.max(1, ...weeks.flatMap(w => towns.map(t => value(w, t))));
  const markIndex = slots.findIndex(w => w.to >= since);
  const label = MEASURES.find(m => m.id === measure)!.label;
  return (
    <>
      <div className="pg-chart" role="img" aria-label={`${label} each week, by town`}>
        <div className="pg-axis" aria-hidden="true"><span>{n(max)}</span><span>{n(max / 2)}</span><span>0</span></div>
        {slots.map((w, i) => (
          <div key={w.from} className={`pg-slot${'empty' in w ? ' pg-empty' : ''}${i === markIndex ? ' pg-mark' : ''}`}>
            {i === markIndex && <span className="pg-mark-label">Work began {day(since)}</span>}
            {!('empty' in w) && towns.map((t, j) => {
              const v = value(w, t);
              return <div key={t} className="pg-bar" title={`${t}, ${day(w.from)}–${day(w.to)}: ${n(v)}`} style={{ height: `${(v / max) * 100}%`, background: COLOURS[j % COLOURS.length] }} />;
            })}
          </div>
        ))}
      </div>
      <div className="pg-dates" aria-hidden="true"><span />{slots.map(w => <span key={w.from}>{day(w.from)}</span>)}</div>
      <div className="pg-legend">
        {towns.map((t, j) => <span key={t}><i style={{ background: COLOURS[j % COLOURS.length] }} />{t}</span>)}
        <span className="hw-muted">Each new week fills in from Search Console. Hover a bar for its number.</span>
      </div>
    </>
  );
}

export default function ProgressTab({ site }: { site: Site; can: WebsiteCan }) {
  const [town, setTown] = useState<string | null>(null);
  const [measure, setMeasure] = useState<Measure>('impressions');
  const [data, setData] = useState<Progress | null>(null);
  const [townNames, setTownNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    websiteService.progress(site, town)
      .then(p => { if (live) { setData(p); setError(null); if (!town) setTownNames(p.townNames); } })
      .catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, town]);

  if (error && !data) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  const h = data.headline;
  // The towns with the most impressions across the weeks shown; towns never shown on Google are left out.
  const shownByTown = new Map<string, number>();
  for (const w of data.weeks) for (const t of w.towns) shownByTown.set(t.town, (shownByTown.get(t.town) ?? 0) + t.impressions);
  const chartTowns = [...shownByTown].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, COLOURS.length);

  return (
    <div className="wa-pad pg">
      <div className="pg-intro">
        <p>Week by week since the work began on <b>{day(data.since)}</b>{data.to ? <>; the latest week is {day(data.from)}–{day(data.to)}</> : null}. Each number against the week before.</p>
        {townNames.length > 1 && (
          <div className="sc-seg" role="group" aria-label="Towns">
            <button type="button" className={!town ? 'on' : ''} aria-pressed={!town} onClick={() => setTown(null)}>All towns</button>
            {townNames.slice(0, 6).map(t => <button key={t} type="button" className={town === t ? 'on' : ''} aria-pressed={town === t} onClick={() => setTown(t)}>{t}</button>)}
          </div>
        )}
      </div>

      <section className="pg-card" aria-labelledby="pg-health">
        <div className="pg-head"><h2 id="pg-health">Site health</h2><span className="hw-muted wa-small">Checked every night · each area on its own, no single score</span></div>
        <div className="pg-areas">{data.health.map(a => <Area key={a.key} a={a} />)}</div>
        {data.notInGoogle != null && data.notInGoogle > 0 && (
          <div className="pg-split">
            <div className="pg-main">
              <h3 className="ws-h3">Why {data.notInGoogle} pages are not in Google</h3>
              <table className="pg-t">
                <thead><tr><th scope="col">Reason</th><th scope="col" className="pg-num">Pages</th></tr></thead>
                <tbody>{data.notInGoogleWhy.map(r => <tr key={r.label}><th scope="row">{r.label}</th><td className="pg-num">{r.count}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="pg-aside">
              <b>Health week by week</b>
              {data.weeks.filter(w => w.pagesInGoogle != null || w.healthProblems != null).map(w => (
                <span key={w.to}>{day(w.healthDay ?? w.to)}:{w.pagesInGoogle != null ? `${w.pagesInGoogle} in Google` : ''}{w.pagesInGoogle != null && w.healthProblems != null ? ', ' : ''}{w.healthProblems != null ? `${w.healthProblems} problems` : ''}</span>
              ))}
              <span className="hw-muted">A fix shows up as more pages in Google and fewer problems.</span>
            </div>
          </div>
        )}
      </section>

      {data.searchProblem ? (
        <p className="hw-empty">{data.searchProblem}</p>
      ) : (
        <>
          <section className="pg-tiles" aria-label="Is it working">
            <div className={`pg-tile${h.appointments == null ? ' pg-tile-off' : ''}`}>
              <span className="pg-tile-k">Appointments from Google</span>
              {h.appointments == null ? <><b className="pg-tile-none">Not counted yet</b><span className="wa-small">{h.appointmentsNote}</span></> : <b className="pg-tile-v">{n(h.appointments)}</b>}
            </div>
            <div className="pg-tile"><span className="pg-tile-k">Clicks from Google</span><b className="pg-tile-v">{n(h.clicks)}</b><Delta now={h.clicks} before={h.previousClicks} /></div>
            <div className="pg-tile"><span className="pg-tile-k">Searches on page one</span><b className="pg-tile-v">{n(h.pageOne)}</b><span className="wa-small">top 3: {h.top3} · was {h.previousPageOne}</span></div>
            <div className="pg-tile"><span className="pg-tile-k">Shown on Google</span><b className="pg-tile-v">{n(h.impressions)}</b><Delta now={h.impressions} before={h.previousImpressions} /></div>
          </section>

          <section className="pg-card" aria-labelledby="pg-weeks">
            <div className="pg-head">
              <h2 id="pg-weeks">Week by week</h2>
              <div className="sc-seg" role="group" aria-label="Measure">
                {MEASURES.map(m => <button key={m.id} type="button" className={measure === m.id ? 'on' : ''} aria-pressed={measure === m.id} onClick={() => setMeasure(m.id)}>{m.label}</button>)}
              </div>
            </div>
            <Chart weeks={data.weeks} since={data.since} measure={measure} towns={chartTowns} />
          </section>

          <div className="pg-split">
            <section className="pg-card pg-main" aria-labelledby="pg-towns">
              <h2 id="pg-towns">Each town, {day(data.from)}–{day(data.to)}</h2>
              <div className="pg-scroll">
                <table className="pg-t pg-wide">
                  <thead><tr>
                    <th scope="col">Town</th><th scope="col" className="pg-num">Shown</th><th scope="col" className="pg-num">Clicks</th>
                    <th scope="col" className="pg-num">Average place</th><th scope="col" className="pg-num">Page one</th><th scope="col" className="pg-num">Moves</th>
                  </tr></thead>
                  <tbody>
                    {data.towns.map(t => (
                      <tr key={t.town}>
                        <th scope="row">{t.town}</th>
                        <td className="pg-num">{n(t.impressions)} {t.impressions !== t.previousImpressions && <span className={t.impressions < t.previousImpressions ? 'pg-down' : 'pg-up'}>{t.impressions < t.previousImpressions ? '↓' : '↑'} {n(Math.abs(t.impressions - t.previousImpressions))}</span>}</td>
                        <td className="pg-num">{n(t.clicks)}</td>
                        <td className="pg-num">{pos(t.position)} {t.position != null && t.previousPosition != null && Math.abs(t.position - t.previousPosition) >= 0.5 && <span className={t.position > t.previousPosition ? 'pg-down' : 'pg-up'}>{t.position > t.previousPosition ? '↓' : '↑'} {Math.abs(t.position - t.previousPosition).toFixed(1)}</span>}</td>
                        <td className="pg-num">{t.top10}</td>
                        <td className={`pg-num${t.drops ? ' pg-down' : ''}`}>{t.drops ? `${t.drops} down` : t.gains ? `${t.gains} up` : 'steady'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.dropNote && <div className="pg-note"><b>Why it dropped</b><span>{data.dropNote}</span></div>}
              <Link className="pg-link" to="/website/ranks">Every search in Ranks</Link>
            </section>

            <section className="pg-card pg-aside-card" aria-labelledby="pg-work">
              <h2 id="pg-work">What the team did, last 7 days</h2>
              <table className="pg-t">
                <thead><tr><th scope="col">Work</th><th scope="col" className="pg-num">Done</th></tr></thead>
                <tbody>{data.work.map(w => <tr key={w.key}><th scope="row">{w.label}</th><td className="pg-num">{n(w.done)}{w.of != null ? ` of ${n(w.of)}` : ''}</td></tr>)}</tbody>
              </table>
              <Link className="pg-link" to="/website">See what to do on Today</Link>
            </section>
          </div>
        </>
      )}

      {data.gaps.length > 0 && (
        <section className="pg-card" aria-labelledby="pg-gaps">
          <h2 id="pg-gaps">Not measured yet</h2>
          <div className="pg-gaps">
            {data.gaps.map(g => (
              <div key={g.title} className="pg-gap">
                <b>{g.title}</b><span className="wa-small">{g.detail}</span>
                {g.link && <Link className="pg-link" to={g.link}>{g.linkLabel ?? 'Open'}</Link>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
