import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Site, WebsiteToday } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { change, n, pos, short, signed } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';
import { KIND_LABEL, taskLink } from '../websiteUtils';

// Manage Website → Today: search totals and the day's work, most urgent first. Claude reads the same list
// (website_today) and drafts page text for it; a person applies it.

export default function TodayTab({ site }: { site: Site }) {
  const [data, setData] = useState<WebsiteToday | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    websiteService.today(site).then(t => { if (live) { setData(t); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site]);

  if (error) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  const shown = change(data.impressions, data.previousImpressions);

  return (
    <div className="wa-pad">
      <div className="wa-tiles">
        <div className="wa-tile"><span>Times shown in Google (28 days)</span><b>{short(data.impressions)}</b><span>{shown == null ? 'No earlier period yet' : `${signed(shown)} on the 28 days before`}</span></div>
        <div className="wa-tile"><span>Clicks</span><b>{n(data.clicks)}</b><span>{data.impressions > 0 ? `${((data.clicks * 100) / data.impressions).toFixed(1)}% of showings` : 'No showings yet'}</span></div>
        <div className="wa-tile"><span>Average position</span><b>{pos(data.position)}</b><span>Page one is 1 to 10</span></div>
        <div className="wa-tile"><span>Towns served</span><b>{n(data.placesServed)}</b><span>{data.placesWithoutPages > 0 ? `${data.placesWithoutPages} with no pages yet` : 'Every town has pages'}</span></div>
        <div className="wa-tile"><span>Page text waiting</span><b>{n(data.draftsWaiting)}</b><span>{data.draftsWaiting > 0 ? 'Review and apply in Page text' : 'Nothing waiting'}</span></div>
      </div>

      <section className="wa-chart-card">
        <div className="wa-row wa-between">
          <h3 className="wa-h3">To do today</h3>
          <Link to="/website/coverage" className="wa-small">Local coverage</Link>
        </div>
        {data.tasks.length === 0 ? <Empty>Nothing needs doing today.</Empty> : (
          <ol className="ws-tasks" aria-label="To do today">
            {data.tasks.map((t, i) => {
              const link = taskLink(t);
              return (
                <li key={`${t.kind}-${t.path ?? ''}-${i}`} className={`ws-task ws-p${t.priority}`}>
                  <div className="ws-task-main">
                    <span className={`ws-kind ws-k-${t.kind}`}>{KIND_LABEL[t.kind] ?? t.kind}</span>
                    <b>{t.title}</b>
                    <span className="hw-muted wa-small">{t.detail}</span>
                    <span className="wa-small">{t.action}</span>
                  </div>
                  <Link className="hw-btn" to={link.to}>{link.label}</Link>
                </li>
              );
            })}
          </ol>
        )}
        <p className="hw-muted wa-small">Claude sees this list through the connector and can draft page text for it. Nothing goes live until someone applies it.</p>
      </section>
    </div>
  );
}
