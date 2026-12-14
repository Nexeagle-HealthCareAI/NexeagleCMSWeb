import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Copy, FileText } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { RankMove, Ranks, SeoReport, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { change, n, pos, signed } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';

// Manage Website → Ranks: each town's last 7 days on Google against the 7 before (from the Search Console figures Keywords
// keeps), the searches that dropped or climbed with the page Google showed, and the weekly report the CMS writes every Monday.

const day = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—');

function Moves({ title, moves, up }: { title: string; moves: RankMove[]; up: boolean }) {
  if (moves.length === 0) return null;
  return (
    <section className="ws-block" aria-label={title}>
      <h3 className="ws-h3">{up ? <ArrowUp size={16} /> : <ArrowDown size={16} />} {title}</h3>
      <ul className="ws-moves">
        {moves.map(m => (
          <li key={`${m.query}-${m.kind}`} className={`ws-move ws-p${m.priority}`}>
            <span className="ws-move-head"><b>“{m.query}”</b>{m.town && <span className="hw-tag">{m.town}</span>}</span>
            <span className="wa-small">{m.plain}</span>
            {m.page && <span className="hw-muted wa-small">Page: {m.pageLabel ?? m.page}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function RanksTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [data, setData] = useState<Ranks | null>(null);
  const [reports, setReports] = useState<SeoReport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([websiteService.ranks(site), websiteService.reports(site)])
      .then(([r, rep]) => { if (live) { setData(r); setReports(rep); setError(null); } })
      .catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site]);

  const make = async () => {
    setBusy(true);
    try {
      const r = await websiteService.makeReport(site);
      setReports(list => [r, ...list.filter(x => x.weekEnd !== r.weekEnd)]);
      toast.success('Report made.');
    } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success('Report copied. Paste it in the team group.'); } catch { toast.error('Could not copy; select the text and copy it.'); }
  };

  if (error && !data) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  const latest = reports[0];

  return (
    <div className="wa-pad ws-wide">
      {data.problem ? <Empty>{data.problem}</Empty> : (
        <>
          <p className="hw-muted wa-small">Google, {day(data.from)} to {day(data.to)} against {day(data.previousFrom)} to {day(data.previousTo)}. Search Console runs two or three days behind.</p>
          <div className="ws-table-wrap">
            <table className="ws-table" aria-label="Towns on Google">
              <thead><tr><th>Town</th><th>Shown</th><th>Clicks</th><th>Average place</th><th>Top 3</th><th>Page one</th><th>Page two</th><th>Moves</th></tr></thead>
              <tbody>
                {data.towns.map(t => {
                  const c = change(t.impressions, t.previousImpressions);
                  const better = t.position != null && t.previousPosition != null ? t.previousPosition - t.position : null;
                  return (
                    <tr key={t.town}>
                      <th scope="row">{t.town}<span className="hw-muted wa-small"> · {t.searches} searches</span></th>
                      <td>{n(t.impressions)}{c != null && <span className={`wa-small ${c >= 0 ? 'ws-up' : 'ws-down'}`}> {signed(c)}</span>}</td>
                      <td>{n(t.clicks)}</td>
                      <td>{pos(t.position)}{better != null && Math.abs(better) >= 0.5 && <span className={`wa-small ${better > 0 ? 'ws-up' : 'ws-down'}`}> {better > 0 ? '↑' : '↓'}{Math.abs(better).toFixed(1)}</span>}</td>
                      <td>{t.top3}</td><td>{t.top10}</td><td>{t.pageTwo}</td>
                      <td>{t.drops > 0 && <span className="ws-down">{t.drops} down</span>}{t.drops > 0 && t.gains > 0 && ' · '}{t.gains > 0 && <span className="ws-up">{t.gains} up</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Moves title="Needs a look" moves={data.drops} up={false} />
          <Moves title="Going up" moves={data.gains} up />
          {data.drops.length === 0 && data.gains.length === 0 && <p className="hw-muted">No big moves this week.</p>}
        </>
      )}

      <section className="ws-block" aria-label="Weekly report">
        <div className="wa-row wa-between gg-wrap">
          <h3 className="ws-h3"><FileText size={16} /> Weekly report</h3>
          <div className="wa-row gg-wrap">
            {latest && <button type="button" className="hw-btn" onClick={() => copy(latest.text)}><Copy size={14} /> Copy</button>}
            {can.edit && <button type="button" className="hw-btn" disabled={busy} onClick={make}>Make it now</button>}
          </div>
        </div>
        {latest ? <pre className="ws-report">{latest.text}</pre> : <p className="hw-muted">The first report is written on Monday morning once Search Console has a week of figures.</p>}
        {reports.length > 1 && (
          <details className="wa-small">
            <summary>Earlier reports</summary>
            {reports.slice(1).map(r => <pre key={r.reportId} className="ws-report">{r.text}</pre>)}
          </details>
        )}
      </section>
    </div>
  );
}
