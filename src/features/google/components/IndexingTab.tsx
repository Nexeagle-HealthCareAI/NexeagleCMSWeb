import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, RefreshCw, Search, Send } from 'lucide-react';
import type { GoogleCan } from '../access';
import type { GoogleAccount, GoogleIndex, GoogleIndexItem } from '../types';
import { googleError, googleService } from '../services/googleService';
import { ago } from '../googleUtils';
import { NotChosen } from './shared';

// Google → Indexing: whether Google has the pages that matter (busy in Search Console, new page text, the sitemap)
// and why not, in plain words. The API checks a share every day with URL Inspection (GoogleIndexService); Google lets
// only a person ask for indexing, so each page opens Search Console's own page for it.

const VIEWS = [
  { id: 'fix', label: 'To fix' },
  { id: 'indexed', label: 'In Google' },
  { id: 'unchecked', label: 'Not checked yet' },
  { id: 'all', label: 'All' },
] as const;
type View = (typeof VIEWS)[number]['id'];

const STATE: Record<string, string> = { indexed: 'In Google', 'not-indexed': 'Not in Google', problem: 'Problem', unchecked: 'Not checked' };
const WHY: Record<string, string> = { busy: 'Shows in searches', new: 'New page text', sitemap: 'In the sitemap', asked: 'Checked by hand' };

function Row({ i, accountId, onChecked }: { i: GoogleIndexItem; accountId: string; onChecked: (x: GoogleIndexItem) => void }) {
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    try { onChecked(await googleService.inspect(accountId, i.url)); toast.success('Checked.'); } catch (e) { toast.error(googleError(e)); } finally { setBusy(false); }
  };
  return (
    <li className={`gg-index gg-${i.state}`}>
      <div className="wa-row wa-between gg-wrap">
        <a href={i.url} target="_blank" rel="noreferrer" className="gg-url">{i.url.replace(/^https?:\/\//, '')}</a>
        <span className={`wa-st ${i.state === 'indexed' ? 'wa-st-ok' : i.state === 'problem' ? 'gg-urgent' : ''}`}>{STATE[i.state]}</span>
      </div>
      <p className="gg-plain">{i.plain}</p>
      <div className="wa-row gg-wrap hw-muted wa-small">
        <span>{WHY[i.why] ?? i.why}</span>
        {i.impressions > 0 && <span>· {i.impressions.toLocaleString('en-IN')} times shown in 28 days</span>}
        {i.lastCrawlAt && <span>· Google last read it {ago(i.lastCrawlAt)} ago</span>}
        {i.checkedAt && <span>· checked {ago(i.checkedAt)} ago</span>}
      </div>
      <div className="wa-row gg-wrap gg-actions">
        {i.state !== 'indexed' && <a className="hw-btn hw-btn-primary" href={i.inspectLink} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Ask Google to index</a>}
        <button className="hw-btn" disabled={busy} onClick={again}><RefreshCw size={14} /> Check again</button>
      </div>
    </li>
  );
}

export default function IndexingTab({ account, can }: { account: GoogleAccount; can: GoogleCan }) {
  const [view, setView] = useState<View>('fix');
  const [data, setData] = useState<GoogleIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [checked, setChecked] = useState<GoogleIndexItem | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!account.searchConsoleSite) return;
    let live = true;
    googleService.index(account.accountId, view === 'fix' ? 'fix' : view).then(d => { if (live) { setData(d); setError(null); } }).catch(e => { if (live) setError(googleError(e)); });
    return () => { live = false; };
  }, [account.accountId, account.searchConsoleSite, view]);

  if (!account.searchConsoleSite) return <NotChosen>No Search Console property is chosen for {account.name}. Choose one in Setup.</NotChosen>;

  const inspect = async () => {
    setBusy(true);
    try { setChecked(await googleService.inspect(account.accountId, url.trim())); } catch (e) { toast.error(googleError(e)); } finally { setBusy(false); }
  };
  const submit = async () => {
    setBusy(true);
    try { setData(await googleService.submitSitemap(account.accountId)); toast.success('Sent. Google reads it again in the coming days.'); }
    catch (e) { toast.error(googleError(e)); } finally { setBusy(false); }
  };
  const replace = (x: GoogleIndexItem) => setData(d => (d ? { ...d, items: d.items.map(i => (i.url === x.url ? x : i)) } : d));

  return (
    <div className="wa-pad">
      {error && <p className="hw-err">{error}</p>}
      {data?.problem && <div className="wa-banner" role="status">{data.problem}</div>}
      {!data && !error && <p className="hw-muted">Loading…</p>}
      {data && (
        <>
          <div className="wa-tiles">
            <div className="wa-tile"><span>In Google</span><b>{data.indexed}</b><span>pages checked and indexed</span></div>
            <div className="wa-tile"><span>Not in Google</span><b>{data.notIndexed}</b><span>need links, text or a request</span></div>
            <div className="wa-tile"><span>Problems</span><b>{data.problems}</b><span>blocked, copies or errors</span></div>
            <div className="wa-tile"><span>Not checked yet</span><b>{data.unchecked}</b><span>{data.checkedAt ? `about 150 a day; last ${ago(data.checkedAt)} ago` : 'about 150 a day'}</span></div>
          </div>

          <section className="wa-chart-card" aria-label="Sitemaps">
            <div className="wa-row wa-between gg-wrap">
              <h3 className="wa-h3">Sitemap</h3>
              {can.connect && <button className="hw-btn" disabled={busy} onClick={submit}><Send size={14} /> {data.sitemaps.length ? 'Send to Google again' : 'Submit the sitemap'}</button>}
            </div>
            {data.sitemaps.length === 0
              ? <p className="wa-small">No sitemap is submitted to Google. {can.connect ? `Submitting ${data.expectedSitemap} helps Google find every page.` : 'Someone with “Connect Google accounts” can submit it here.'}</p>
              : (
                <ul className="gg-sitemaps">
                  {data.sitemaps.map(m => (
                    <li key={m.path}>
                      <b>{m.path.replace(/^https?:\/\//, '')}</b>
                      <span className="wa-small">{m.submitted != null ? `${m.submitted.toLocaleString('en-IN')} pages` : ''}{m.lastRead ? ` · Google read it ${ago(m.lastRead)} ago` : ' · not read yet'}{m.isPending ? ' · waiting for Google' : ''}</span>
                      {(m.errors > 0 || m.warnings > 0) && <span className="wa-small hw-err">{m.errors} {m.errors === 1 ? 'error' : 'errors'}, {m.warnings} {m.warnings === 1 ? 'warning' : 'warnings'}: open Search Console to see them.</span>}
                    </li>
                  ))}
                </ul>
              )}
          </section>

          <form className="gg-inspect" onSubmit={e => { e.preventDefault(); void inspect(); }}>
            <Search size={15} />
            <input aria-label="Page to check" placeholder="Check any page: paste its full address" value={url} onChange={e => setUrl(e.target.value)} />
            <button className="hw-btn hw-btn-primary" disabled={busy || !url.trim()}>Check</button>
          </form>
          {checked && <ul className="gg-indexes"><Row i={checked} accountId={account.accountId} onChecked={setChecked} /></ul>}

          <div className="hw-bar wa-bar wa-flush">
            <div className="sc-seg" role="group" aria-label="Pages">
              {VIEWS.map(v => <button key={v.id} type="button" className={view === v.id ? 'on' : ''} aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
            </div>
          </div>
          {data.items.length === 0
            ? <p className="hw-empty">{view === 'fix' ? 'Nothing to fix among the pages checked so far.' : 'No pages here yet.'}</p>
            : <ul className="gg-indexes">{data.items.map(i => <Row key={i.url} i={i} accountId={account.accountId} onChecked={replace} />)}</ul>}
          <p className="hw-muted wa-small">Google decides what it indexes. Useful text of its own, links from busy pages and a request in Search Console are what help.</p>
        </>
      )}
    </div>
  );
}
