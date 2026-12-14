import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { WebsiteCan } from '../access';
import type { FixItem, Site, WebsiteToday } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { change, n, pos, short, signed } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';
import { KIND_LABEL, taskLink } from '../websiteUtils';
import PageTextEditor from './PageTextEditor';

// Manage Website → Today: the day's work, most urgent first, each done from its own card. A draft waiting shows what
// it would put live, with Apply right there; a page to improve opens its text beside the list, already suggested.
// The server prepares this list in the background and Claude reads the same one (website_today).

const FIXABLE = new Set(['page-two', 'low-clicks', 'draft-waiting']);

export default function TodayTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [data, setData] = useState<WebsiteToday | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<FixItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, string>>({});

  useEffect(() => {
    let live = true;
    websiteService.today(site).then(t => { if (live) { setData(t); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, version]);

  const act = async (t: FixItem, what: 'apply' | 'discard') => {
    if (!t.path) return;
    setBusy(t.path);
    try {
      if (what === 'apply') await websiteService.apply(site, t.path); else await websiteService.discard(site, t.path);
      setDone(d => ({ ...d, [t.path!]: what === 'apply' ? 'Live. Doctor Dekho shows it within a few minutes.' : 'Draft discarded.' }));
      setVersion(v => v + 1);
    } catch (e) { setError(websiteError(e)); }
    finally { setBusy(null); }
  };

  if (error && !data) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  const shown = change(data.impressions, data.previousImpressions);

  return (
    <div className="wa-pad">
      <div className="ws-wide">
        <div className="ws-tiles">
          <div className="ws-tile"><span>Shown in Google</span><b>{short(data.impressions)}</b><em>{shown == null ? '28 days' : `${signed(shown)} vs before`}</em></div>
          <div className="ws-tile"><span>Clicks</span><b>{n(data.clicks)}</b><em>{data.impressions > 0 ? `${((data.clicks * 100) / data.impressions).toFixed(1)}%` : '—'}</em></div>
          <div className="ws-tile"><span>Position</span><b>{pos(data.position)}</b><em>page one is 1–10</em></div>
          <div className="ws-tile"><span>Towns</span><b>{n(data.placesServed)}</b><em>{data.placesWithoutPages > 0 ? `${data.placesWithoutPages} without pages` : 'all have pages'}</em></div>
        </div>

        {error && <p className="hw-err">{error}</p>}
        {data.tasks.length === 0 ? <Empty>Nothing needs doing today.</Empty> : (
          <ol className="ws-tasks" aria-label="To do today">
            {data.tasks.map((t, i) => {
              const link = taskLink(t);
              const key = `${t.kind}-${t.path ?? ''}-${i}`;
              const msg = t.path ? done[t.path] : undefined;
              return (
                <li key={key} className={`ws-task ws-p${t.priority}`}>
                  <div className="ws-task-main">
                    <span className={`ws-kind ws-k-${t.kind}`}>{KIND_LABEL[t.kind] ?? t.kind}</span>
                    <b>{t.title}</b>
                    {t.kind === 'draft-waiting' && t.draft ? (
                      <div className="ws-serp ws-serp-sm" aria-label="What would go live">
                        <span className="ws-serp-title">{t.draft.title || 'Template title'}</span>
                        <span className="ws-serp-desc">{t.draft.description || 'Template description'}</span>
                        <span className="hw-muted wa-small">By {t.draft.byName ?? 'someone'}</span>
                      </div>
                    ) : <span className="hw-muted wa-small">{t.detail}</span>}
                    {!FIXABLE.has(t.kind) && t.kind !== 'opportunity' && t.action && <span className="wa-small ws-act">{t.action}</span>}
                    {msg && <span className="hw-ok wa-small" role="status">{msg}</span>}
                  </div>
                  <div className="ws-task-acts">
                    {t.kind === 'draft-waiting' && can.publish && <button type="button" className="hw-btn hw-btn-primary" disabled={busy === t.path} onClick={() => act(t, 'apply')}>Apply</button>}
                    {FIXABLE.has(t.kind) && t.path?.startsWith('/') && can.edit && (
                      <button type="button" className="hw-btn" onClick={() => setOpen(t)}>{t.kind === 'draft-waiting' ? 'Edit' : 'Fix it'}</button>
                    )}
                    {t.kind === 'draft-waiting' && can.edit && <button type="button" className="hw-btn" disabled={busy === t.path} onClick={() => act(t, 'discard')}>Discard</button>}
                    {!FIXABLE.has(t.kind) && <Link className="hw-btn" to={link.to}>{link.label}</Link>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <p className="hw-muted wa-small">One list for everything: the most urgent first, then what Google shows most. The CMS prepares it in the background (ranks, site health, AI search, reviews, indexing, doctor pages) and each morning writes suggested text for the busiest page-two pages. Nothing goes live until someone applies it.</p>
      </div>
      {open?.path && (
        <PageTextEditor key={`${site}${open.path}`} drawer site={site} path={open.path} label={open.label} can={can}
          onClose={() => setOpen(null)} onChanged={() => setVersion(v => v + 1)} />
      )}
    </div>
  );
}
