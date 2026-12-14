import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { Coverage, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { n, pos } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';
import { STATUS, specialtyLabel } from '../websiteUtils';

// Manage Website → Local coverage: every town and market served, with its doctors, pages and Google figures, and what
// to do next. Open a place to see each speciality page and write text for it.

export default function CoverageTab({ site }: { site: Site }) {
  const [data, setData] = useState<Coverage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    websiteService.coverage(site).then(c => { if (live) { setData(c); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site]);

  if (error) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  if (data.rows.length === 0) return <div className="wa-pad"><Empty>No places are set for this site yet. Add towns in Places.</Empty></div>;

  const rows = data.rows.filter(r => !onlyProblems || r.status !== 'good');

  return (
    <div className="wa-pad">
      {!data.sitemapRead && <p className="hw-err">{data.sitemapError} Pages that exist cannot be told apart from missing ones until the sitemap can be read.</p>}
      <div className="wa-row wa-between gg-wrap">
        <p className="hw-muted wa-small">{n(data.sitemapPages)} pages in the sitemap · Google figures {data.from} to {data.to}</p>
        <label className="gg-check wa-small"><input type="checkbox" checked={onlyProblems} onChange={e => setOnlyProblems(e.target.checked)} /> Only places that need work</label>
      </div>
      <div className="ws-scroll">
        <table className="wa-mini gg-table ws-cov">
          <thead>
            <tr><th>Place</th><th>Status</th><th className="wa-num">Doctors</th><th className="wa-num">Pages</th><th className="wa-num">Shown</th><th className="wa-num">Clicks</th><th className="wa-num">Position</th></tr>
          </thead>
          <tbody>
            {rows.map(r => {
              const key = r.path;
              const isOpen = open === key;
              const st = STATUS[r.status];
              return (
                <Fragment key={key}>
                  <tr className={`${r.area ? 'ws-area' : 'ws-town'}${r.served ? '' : ' ws-off'}`}>
                    <td>
                      <button type="button" className="ws-open" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)}>
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        {r.area ? <span>{r.area}</span> : <b>{r.city}</b>}
                      </button>
                      {!r.served && <span className="hw-tag">Off</span>}
                    </td>
                    <td><span className={`ws-st ws-${st.tone}`}>{st.label}</span></td>
                    <td className="wa-num">{r.doctors == null ? '—' : n(r.doctors)}</td>
                    <td className="wa-num">{n(r.pages + r.conditionPages)}</td>
                    <td className="wa-num">{n(r.impressions)}</td>
                    <td className="wa-num">{n(r.clicks)}</td>
                    <td className="wa-num">{pos(r.position)}</td>
                  </tr>
                  {isOpen && (
                    <tr className="ws-detail">
                      <td colSpan={7}>
                        <p className="wa-small">{r.advice}</p>
                        <p className="hw-muted wa-small">{r.pages} speciality pages and {r.conditionPages} condition pages.</p>
                        <div className="ws-cells">
                          {r.cells.map(c => (
                            <div key={c.path} className={`ws-cell${c.exists ? ' on' : ''}`}>
                              <b>{specialtyLabel(c.specialty)}</b>
                              {c.exists
                                ? <span className="wa-small">{n(c.impressions)} shown · {n(c.clicks)} clicks · {pos(c.position)}</span>
                                : <span className="hw-muted wa-small">No page (no doctor here)</span>}
                              {c.exists && (
                                <Link className="wa-small" to={`/website/pages?path=${encodeURIComponent(c.path)}`}>{c.hasPageText ? 'Edit page text' : 'Write page text'}</Link>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
