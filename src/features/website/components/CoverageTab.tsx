import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { Coverage, CoverageCell, CoverageRow, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { n, pos } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';
import { STATUS, specialtyLabel } from '../websiteUtils';
import PageTextEditor from './PageTextEditor';

// Manage Website → Local coverage: one card per town, with its doctors, pages and Google figures and what to do next.
// Markets with nothing yet fold into one line, so only places with something to see take space. Open a town to see each
// speciality page; its text opens in place, already suggested.

interface Town { row: CoverageRow; areas: CoverageRow[] }

export default function CoverageTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [data, setData] = useState<Coverage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ path: string; label: string } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    websiteService.coverage(site).then(c => { if (live) { setData(c); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, version]);

  const towns = useMemo<Town[]>(() => {
    const out: Town[] = [];
    for (const r of data?.rows ?? []) {
      if (!r.area) out.push({ row: r, areas: [] });
      else out.find(t => t.row.city === r.city && t.row.state === r.state)?.areas.push(r);
    }
    return out.filter(t => !onlyProblems || t.row.status !== 'good' || t.areas.some(a => a.status !== 'good' && a.status !== 'no-pages'));
  }, [data, onlyProblems]);

  if (error) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  if (data.rows.length === 0) return <div className="wa-pad"><Empty>No places are set for this site yet. Add towns in Places.</Empty></div>;

  const cellOpen = (r: CoverageRow, c: CoverageCell) =>
    setEdit({ path: c.path, label: `${specialtyLabel(c.specialty)} in ${r.area ? `${r.area}, ` : ''}${r.city}` });

  return (
    <div className="wa-pad">
      <div className="ws-wide">
        {!data.sitemapRead && <p className="hw-err">{data.sitemapError} Pages that exist cannot be told apart from missing ones until the sitemap can be read.</p>}
        <div className="wa-row wa-between gg-wrap">
          <p className="hw-muted wa-small">Google figures {data.from} to {data.to} · {n(data.sitemapPages)} pages on the site</p>
          <label className="gg-check wa-small"><input type="checkbox" checked={onlyProblems} onChange={e => setOnlyProblems(e.target.checked)} /> Only places that need work</label>
        </div>

        <ul className="ws-towns" aria-label="Towns">
          {towns.map(({ row: r, areas }) => {
            const st = STATUS[r.status];
            const isOpen = open === r.path;
            const quiet = areas.filter(a => a.status === 'no-pages');
            const busyAreas = areas.filter(a => a.status !== 'no-pages');
            return (
              <li key={r.path} className={`ws-town${r.served ? '' : ' ws-off'}`}>
                <button type="button" className="ws-town-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.path)}>
                  {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  <b className="ws-town-name">{r.city}</b>
                  <span className={`ws-st ws-${st.tone}`}>{st.label}</span>
                  {!r.served && <span className="hw-tag">Off</span>}
                </button>
                <div className="ws-figs" aria-label={`${r.city} figures`}>
                  <span><b>{r.doctors == null ? '—' : n(r.doctors)}</b> doctors</span>
                  <span><b>{n(r.pages + r.conditionPages)}</b> pages</span>
                  <span><b>{n(r.impressions)}</b> shown</span>
                  <span><b>{n(r.clicks)}</b> clicks</span>
                  <span>position <b>{pos(r.position)}</b></span>
                </div>
                {r.status !== 'good' && <p className="wa-small ws-advice">{r.advice}</p>}
                {(r.status === 'no-doctors' || r.status === 'no-pages') && <Link className="wa-small" to="/unclaimed">Add doctors in {r.city}</Link>}

                {isOpen && (
                  <div className="ws-cells">
                    {r.cells.filter(c => c.exists).map(c => (
                      <button key={c.path} type="button" className="ws-cell on" onClick={() => cellOpen(r, c)} disabled={!can.edit}>
                        <b>{specialtyLabel(c.specialty)}</b>
                        <span className="wa-small">{n(c.impressions)} shown · {n(c.clicks)} clicks · {pos(c.position)}</span>
                        <span className="wa-small ws-cell-act">{c.hasPageText ? 'Edit page text' : 'Write page text'}</span>
                      </button>
                    ))}
                    {r.cells.every(c => !c.exists) && <p className="hw-muted wa-small">No speciality pages yet.</p>}
                  </div>
                )}

                {busyAreas.length > 0 && (
                  <ul className="ws-areas2">
                    {busyAreas.map(a => (
                      <li key={a.path}>
                        <span>{a.area}</span>
                        <span className={`ws-st ws-${STATUS[a.status].tone}`}>{STATUS[a.status].label}</span>
                        <span className="hw-muted wa-small">{n(a.pages + a.conditionPages)} pages · {n(a.impressions)} shown</span>
                      </li>
                    ))}
                  </ul>
                )}
                {quiet.length > 0 && <p className="hw-muted wa-small ws-quiet">No pages yet in {quiet.map(a => a.area).join(', ')}: no doctor’s address names them.</p>}
              </li>
            );
          })}
        </ul>
      </div>
      {edit && (
        <PageTextEditor key={`${site}${edit.path}`} drawer site={site} path={edit.path} label={edit.label} can={can}
          onClose={() => setEdit(null)} onChanged={() => setVersion(v => v + 1)} />
      )}
    </div>
  );
}
