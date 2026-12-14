import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink, MessageCircle, RefreshCw, Search } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { DoctorListing, DoctorPresence, DoctorPresenceList, ListingStatus, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';

// Manage Website → Doctors: every doctor on Doctor Dekho, the ones most worth asking first on top. What their page
// lacks, whether their own Google listing links to it, where their badge is shown, and the message to send them with
// their share page. The API reads it all once a day (DoctorPresenceService); the team only sends and marks.

const VIEWS = [
  { id: 'all', label: 'All' },
  { id: 'gaps', label: 'Missing details' },
  { id: 'nolink', label: 'Google listing not linked' },
  { id: 'linked', label: 'Linked' },
  { id: 'listings', label: 'Listed differently' },
] as const;

const STATUS: Record<ListingStatus, string> = { Unknown: 'Not asked', Asked: 'Asked', Linked: 'Linked', NoListing: 'Has no listing', Declined: 'Said no' };

const ago = (iso?: string | null) => {
  if (!iso) return '';
  const days = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};

function ListingForm({ d, l, onSaved }: { d: DoctorPresence; l: DoctorListing; onSaved: (d: DoctorPresence) => void }) {
  const [f, setF] = useState({ url: l.url ?? '', foundName: l.foundName ?? '', foundPhone: l.foundPhone ?? '', foundAddress: l.foundAddress ?? '' });
  const [busy, setBusy] = useState(false);
  const save = async (status: 'Listed' | 'NotListed') => {
    setBusy(true);
    try {
      const r = await websiteService.saveDirectory(d.key, l.directory, { status, url: f.url.trim() || undefined, foundName: f.foundName.trim() || undefined, foundPhone: f.foundPhone.trim() || undefined, foundAddress: f.foundAddress.trim() || undefined });
      onSaved(r);
      const after = r.listings.find(x => x.directory === l.directory);
      toast.success(after && after.problems.length > 0 ? 'Saved. It disagrees with Doctor Dekho: see below.' : 'Saved.');
    } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="ws-listing-form" aria-label={`What ${l.name} shows`}>
      <input aria-label="Listing link" placeholder="Link to the listing" value={f.url} onChange={set('url')} />
      <input aria-label="Name it shows" placeholder="Name it shows" value={f.foundName} onChange={set('foundName')} />
      <input aria-label="Phone it shows" placeholder="Phone it shows" value={f.foundPhone} onChange={set('foundPhone')} />
      <input aria-label="Address it shows" placeholder="Address it shows" value={f.foundAddress} onChange={set('foundAddress')} />
      <button type="button" className="hw-btn" disabled={busy} onClick={() => save('Listed')}>Save</button>
      <button type="button" className="hw-btn" disabled={busy} onClick={() => save('NotListed')}>Not listed there</button>
    </div>
  );
}

function Listings({ d, canEdit, onChange }: { d: DoctorPresence; canEdit: boolean; onChange: (d: DoctorPresence) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="ws-listings" aria-label={`${d.name}: listings on other sites`}>
      <p className="hw-muted wa-small">
        Doctor Dekho shows: {[d.clinic, d.address, d.phone].filter(Boolean).join(' · ') || 'no clinic details yet'}. Search engines trust a clinic more when its name,
        address and phone read the same everywhere. Open each search, then note what the listing shows.
      </p>
      <ul>
        {d.listings.map(l => (
          <li key={l.directory} className={l.problems.length ? 'ws-listing-bad' : l.status === 'Unchecked' ? '' : 'ws-listing-ok'}>
            <div className="wa-row wa-between gg-wrap">
              <span><b>{l.name}</b> <span className="hw-muted wa-small">{l.status === 'Unchecked' ? 'not checked' : l.status === 'NotListed' ? 'not listed' : l.problems.length ? 'differs' : 'matches'}{l.checkedAt ? `, ${ago(l.checkedAt)}${l.checkedBy ? ` by ${l.checkedBy}` : ''}` : ''}</span></span>
              <span className="wa-row gg-wrap">
                <a className="hw-btn ws-small-btn" href={l.searchUrl} target="_blank" rel="noreferrer"><Search size={13} /> Search</a>
                {l.url && <a className="hw-btn ws-small-btn" href={l.url} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Listing</a>}
                {canEdit && <button type="button" className="hw-btn ws-small-btn" aria-expanded={open === l.directory} onClick={() => setOpen(open === l.directory ? null : l.directory)}>Record</button>}
              </span>
            </div>
            {l.problems.map(p => <span key={p} className="wa-small ws-down">{p}</span>)}
            {open === l.directory && <ListingForm d={d} l={l} onSaved={x => { onChange(x); setOpen(null); }} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ d, canEdit, onChange }: { d: DoctorPresence; canEdit: boolean; onChange: (d: DoctorPresence) => void }) {
  const [busy, setBusy] = useState(false);
  const [showListings, setShowListings] = useState(false);
  const checked = d.listings.filter(l => l.status !== 'Unchecked').length;
  const run = async (f: () => Promise<DoctorPresence>, ok: string) => {
    setBusy(true);
    try { onChange(await f()); toast.success(ok); } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  const copy = async (text: string, ok: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(ok); } catch { toast.error('Could not copy; select the text and copy it.'); }
  };
  return (
    <li className="ws-doc" aria-label={d.name}>
      <div className="wa-row wa-between gg-wrap">
        <div>
          <a href={d.pageUrl} target="_blank" rel="noreferrer" className="ws-doc-name">{d.name} <ExternalLink size={12} /></a>
          <div className="hw-muted wa-small">{[d.specialty, d.city, d.kind === 'unclaimed' ? 'request-only' : '1HMS'].filter(Boolean).join(' · ')} · {d.impressions.toLocaleString('en-IN')} times shown in Search, 28 days</div>
        </div>
        <label className="ws-doc-status">
          <span className="wa-small">Google listing</span>
          <select value={d.listingStatus} disabled={!canEdit || busy} onChange={e => run(() => websiteService.setListing(d.key, e.target.value as ListingStatus), 'Saved.')}>
            {(Object.keys(STATUS) as ListingStatus[]).map(s => <option key={s} value={s}>{STATUS[s]}</option>)}
          </select>
        </label>
      </div>
      <div className="wa-row gg-wrap ws-doc-chips">
        {d.gaps.length === 0 ? <span className="wa-st wa-st-ok">Page complete</span> : d.gaps.map(g => <span key={g} className="wa-st ws-gap">No {/^[A-Z][a-z]/.test(g) ? g[0].toLowerCase() + g.slice(1) : g}</span>)}
        {d.listingVisits > 0 && <span className="wa-st wa-st-ok">{d.listingVisits} visits from Google listing</span>}
        {d.badgePages.length > 0
          ? <span className="wa-st wa-st-ok" title={d.badgePages.join('\n')}>Badge on {d.badgePages.length === 1 ? new URL(d.badgePages[0]).host : `${d.badgePages.length} pages`}{d.badgeVisits > 0 ? ` · ${d.badgeVisits} visits` : ''}</span>
          : <span className="wa-st">No badge seen</span>}
        {d.askedAt && <span className="hw-muted wa-small">Asked {ago(d.askedAt)}{d.askedBy ? ` by ${d.askedBy}` : ''}</span>}
      </div>
      <div className="wa-row gg-wrap gg-actions">
        <button className="hw-btn" onClick={() => copy(d.messageEn, 'Message copied. Send it on WhatsApp.')}><Copy size={14} /> Copy message</button>
        <button className="hw-btn" onClick={() => copy(d.messageHi, 'हिंदी संदेश कॉपी हुआ।')}><Copy size={14} /> हिंदी में</button>
        <a className="hw-btn" href={d.shareUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Share page</a>
        {canEdit && <button className="hw-btn" disabled={busy} onClick={() => run(() => websiteService.markAsked(d.key), 'Marked as asked.')}><MessageCircle size={14} /> Mark as asked</button>}
        <button className="hw-btn" aria-expanded={showListings} onClick={() => setShowListings(v => !v)}>
          Listings ({checked}/{d.listings.length} checked{d.listingProblems > 0 ? `, ${d.listingProblems} to fix` : ''})
        </button>
      </div>
      {showListings && <Listings d={d} canEdit={canEdit} onChange={onChange} />}
    </li>
  );
}

export default function DoctorsTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [view, setView] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<DoctorPresenceList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (v: string, q: string) => {
    try { setData(await websiteService.doctors(v, q)); setError(null); } catch (e) { setError(websiteError(e)); }
  }, []);

  useEffect(() => {
    if (site !== 'doctordekho') return;
    let live = true;
    const t = setTimeout(() => {
      websiteService.doctors(view, search).then(d => { if (live) { setData(d); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    }, search ? 250 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [site, view, search]);

  if (site !== 'doctordekho') return <p className="hw-muted wa-pad">Doctors are listed on Doctor Dekho. Switch to Doctor Dekho above.</p>;

  const readNow = async () => {
    setBusy(true);
    try { toast.success(await websiteService.refreshDoctors()); await load(view, search); } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  const replace = (d: DoctorPresence) => setData(x => (x ? { ...x, items: x.items.map(i => (i.key === d.key ? d : i)) } : x));
  const c = data?.counts;

  return (
    <div className="wa-pad">
      <p className="hw-muted wa-small ws-doc-intro">
        A doctor&apos;s own Google listing and clinic website linking to their Doctor Dekho page brings patients and helps the page rank.
        Send each doctor their share page; visits from it and badges on other sites show here on their own.
      </p>
      {c && (
        <div className="wa-tiles">
          <div className="wa-tile"><span>Doctors</span><b>{c.doctors}</b><span>on Doctor Dekho</span></div>
          <div className="wa-tile"><span>Missing details</span><b>{c.withGaps}</b><span>pages to complete</span></div>
          <div className="wa-tile"><span>Google listing linked</span><b>{c.listingLinked}</b><span>{c.listingAsked} asked</span></div>
          <div className="wa-tile"><span>Badge on a website</span><b>{c.withBadge}</b><span>seen by the badge itself</span></div>
        </div>
      )}
      <div className="hw-bar wa-bar wa-flush">
        <div className="sc-seg" role="group" aria-label="Doctors">
          {VIEWS.map(v => <button key={v.id} type="button" className={view === v.id ? 'on' : ''} aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
        </div>
        <label className="ws-doc-search"><Search size={14} /><input aria-label="Find a doctor" placeholder="Name, town or speciality" value={search} onChange={e => setSearch(e.target.value)} /></label>
        {can.edit && <button className="hw-btn" disabled={busy} onClick={readNow}><RefreshCw size={14} /> Read now</button>}
      </div>
      {error && <p className="hw-err">{error}</p>}
      {data?.problem && <div className="wa-banner" role="status">{data.problem}</div>}
      {!data && !error && <p className="hw-muted">Loading…</p>}
      {data && data.items.length === 0 && !data.problem && <p className="hw-empty">No doctors here.</p>}
      {data && data.items.length > 0 && (
        <ul className="ws-docs">{data.items.map(d => <Row key={`${d.key}-${d.listingStatus}-${d.askedAt ?? ''}`} d={d} canEdit={can.edit} onChange={replace} />)}</ul>
      )}
    </div>
  );
}
