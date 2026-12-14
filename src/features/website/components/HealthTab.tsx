import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { SiteHealth, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { n } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';

// Manage Website → Health: whether the site is up, the sitemap pages the CMS reads each night (pages that fail, broken links,
// structured data problems, noindex or canonical clashes, pages nothing links to, near-copies) and Core Web Vitals on phones
// for the busiest pages. Busy pages first. Fixes happen in the site's code or in Pages; this tab says what and where.

const KINDS: { id: string; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'page-error', label: 'Not answering' }, { id: 'broken-link', label: 'Broken links' }, { id: 'schema', label: 'Structured data' },
  { id: 'slow', label: 'Slow' }, { id: 'noindex', label: 'Noindex' }, { id: 'canonical', label: 'Canonical' }, { id: 'orphan', label: 'Not linked' }, { id: 'near-copy', label: 'Near-copies' },
];

const ago = (iso: string | null) => {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return m < 60 ? `${Math.max(m, 1)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};

export default function HealthTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [data, setData] = useState<SiteHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState('all');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let live = true;
    websiteService.health(site).then(h => { if (live) { setData(h); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, version]);

  const readNow = async () => {
    setBusy(true);
    try { toast.success(await websiteService.readPages(site)); setVersion(v => v + 1); } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };

  const send = async () => {
    setSending(true);
    try { const r = await websiteService.sendIndexNow(site); toast.success(r.plain); setVersion(v => v + 1); } catch (e) { toast.error(websiteError(e)); } finally { setSending(false); }
  };

  if (error && !data) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  const u = data.uptime;
  const issues = data.issues.filter(i => kind === 'all' || i.kind === kind);
  const problems = Object.entries(data.counts).filter(([k]) => k !== 'orphan' && k !== 'near-copy').reduce((a, [, v]) => a + v, 0);

  return (
    <div className="wa-pad ws-wide">
      <div className="ws-tiles">
        <div className={`ws-tile${u.up ? '' : ' ws-tile-bad'}`}><span>Site</span><b>{u.lastCheck ? (u.up ? 'Up' : 'Down') : '—'}</b><em>{u.lastCheck ? `checked ${ago(u.lastCheck)}, ${n(u.lastMs)} ms` : 'not checked yet'}</em></div>
        <div className="ws-tile"><span>Up this week</span><b>{u.upPercent == null ? '—' : `${u.upPercent}%`}</b><em>{u.outages > 0 ? `${u.outages} outage(s), last ${ago(u.lastOutageAt)}` : 'no outages'}</em></div>
        <div className="ws-tile"><span>Pages read</span><b>{n(data.pagesRead)}</b><em>of {n(data.sitemapPages)} in the sitemap</em></div>
        <div className="ws-tile"><span>To fix</span><b>{n(problems)}</b><em>{n((data.counts.orphan ?? 0) + (data.counts['near-copy'] ?? 0))} to improve</em></div>
      </div>

      <section className="ws-block ws-indexnow" aria-label="Bing">
        <div className="wa-row wa-between gg-wrap">
          <h3 className="ws-h3">Telling Bing about new pages (IndexNow)</h3>
          {can.edit && data.indexNow.enabled && (
            <button type="button" className="hw-btn" disabled={sending || data.indexNow.waiting === 0} onClick={send}>
              {data.indexNow.waiting > 0 ? `Send ${n(data.indexNow.waiting)} now` : 'Nothing new to send'}
            </button>
          )}
        </div>
        <p className={`wa-small${data.indexNow.lastError ? ' hw-err' : ''}`}>{data.indexNow.plain}</p>
        {data.indexNow.enabled && (
          <p className="hw-muted wa-small">
            {data.indexNow.lastSentAt ? `Last sent ${ago(data.indexNow.lastSentAt)}: ${n(data.indexNow.lastCount ?? 0)} page(s). ` : ''}
            {n(data.indexNow.total)} sent so far; {n(data.indexNow.waiting)} new or changed since. Bing, and so Copilot and ChatGPT search, read it; Google does not.
          </p>
        )}
      </section>

      <div className="hw-bar wa-bar wa-flush">
        <div className="sc-seg" role="group" aria-label="Kind of problem">
          {KINDS.filter(k => k.id === 'all' || data.counts[k.id]).map(k => (
            <button key={k.id} type="button" className={kind === k.id ? 'on' : ''} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}{k.id !== 'all' && ` (${data.counts[k.id]})`}
            </button>
          ))}
        </div>
        {can.edit && <button type="button" className="hw-btn" disabled={busy} onClick={readNow}><RefreshCw size={14} /> Read pages now</button>}
      </div>

      {issues.length === 0 ? <Empty>{data.pagesRead === 0 ? 'The CMS has not read the site yet. It reads the sitemap pages each night.' : 'Nothing to fix here.'}</Empty> : (
        <ul className="ws-issues" aria-label="Problems">
          {issues.slice(0, 150).map(i => (
            <li key={`${i.kind}-${i.path}-${i.otherPath ?? ''}`} className={`ws-issue ws-p${i.priority}`}>
              <b>{i.label ?? i.path}</b> <span className="hw-muted wa-small">{i.path}{i.otherPath ? ` → ${i.otherPath}` : ''}</span>
              <span className="wa-small">{i.plain}</span>
              <span className="hw-muted wa-small">{i.action}</span>
              {i.impressions > 0 && <span className="hw-muted wa-small">Shown {n(i.impressions)} times on Google in 28 days.</span>}
            </li>
          ))}
        </ul>
      )}

      <section className="ws-block" aria-label="Speed on phones">
        <h3 className="ws-h3">Speed on phones (Core Web Vitals)</h3>
        {data.vitals.length === 0 ? <p className="hw-muted">Google PageSpeed Insights is read for the busiest pages each week.</p> : (
          <ul className="ws-issues">
            {data.vitals.map(v => (
              <li key={v.path} className={`ws-issue ${v.good ? 'ws-ok' : 'ws-p2'}`}>
                <b>{v.label ?? v.path}</b>
                <span className="wa-small">{v.plain}</span>
                <span className="hw-muted wa-small">
                  {v.lcpMs != null && `LCP ${(v.lcpMs / 1000).toFixed(1)} s · `}{v.inpMs != null && `INP ${v.inpMs} ms · `}{v.cls != null && `CLS ${v.cls.toFixed(2)} · `}
                  {v.score != null && `test score ${v.score}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
