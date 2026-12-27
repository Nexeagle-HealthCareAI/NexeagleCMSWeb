import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertCircle, ArrowLeft, Copy, Link2, Settings2, Target } from 'lucide-react';
import { dayName, dayNum } from '../contentPlanner/plannerRules';
import { driveError, driveService } from './services/driveService';
import type { DriveJoin, DriveLink, DriveOverview, DriveSettings, JoinStage, Opens, PostOption } from './types';
import './drive.css';

// Marketing → 1,000-doctor drive: how many doctors joined, booked a demo and went live, by platform and state, and
// the links (one per platform and post) that tell where each doctor came from. Joins are recorded by the API when a
// doctor writes JOIN on WhatsApp or sends the nexeagle.com form with the drive's tag; nothing is sent from here.

const PLATFORMS: { id: string; label: string }[] = [
  { id: 'linkedin', label: 'LinkedIn' }, { id: 'wachannel', label: 'WhatsApp Channel' }, { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' }, { id: 'youtube', label: 'YouTube' }, { id: 'x', label: 'X' }, { id: 'reddit', label: 'Reddit' },
  { id: 'quora', label: 'Quora' }, { id: 'substack', label: 'Substack' }, { id: 'gbp', label: 'Google Business' }, { id: 'other', label: 'Other' },
];

const STAGE: Record<JoinStage, { label: string; cls: string }> = {
  Waiting: { label: 'Waiting for a reply', cls: 'dr-wait' },
  Talking: { label: 'Talking', cls: 'dr-talk' },
  Demo: { label: 'Demo booked', cls: 'dr-demo' },
  Live: { label: 'Live', cls: 'dr-live' },
  Lost: { label: 'Not going ahead', cls: 'dr-lost' },
};

const n = (v: number) => v.toLocaleString('en-IN');
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const longDay = (d?: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');

const copy = async (text: string) => {
  try { await navigator.clipboard.writeText(text); toast.success('Link copied.'); } catch { toast.error('Could not copy; select the link and copy it.'); }
};

function Counter({ o }: { o: DriveOverview }) {
  const pct = Math.min(100, (o.live / Math.max(1, o.target)) * 100);
  return (
    <section className="dr-card dr-counter" aria-label="Counter">
      <div className="dr-big">
        <span className="dr-label">Doctors live</span>
        <span className="dr-num">{n(o.live)} <span className="dr-of">of {n(o.target)}</span></span>
      </div>
      <dl className="dr-stats">
        <div><dt>Joined</dt><dd>{n(o.joined)}</dd></div>
        <div><dt>Demo booked</dt><dd>{n(o.demo)}</dd></div>
        <div><dt>Live</dt><dd>{n(o.live)}</dd></div>
        <div><dt>Waiting for a reply</dt><dd className={o.waiting > 0 ? 'dr-hot' : ''}>{n(o.waiting)}</dd></div>
      </dl>
      <div className="dr-bar" role="progressbar" aria-label="Doctors live" aria-valuemin={0} aria-valuemax={o.target} aria-valuenow={o.live}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </section>
  );
}

function Joins({ list }: { list: DriveJoin[] }) {
  if (list.length === 0) return <p className="dr-empty">No doctor has joined yet. Joins appear here when a doctor writes JOIN on WhatsApp or sends the drive page's form.</p>;
  return (
    <div className="dr-scroll">
      <table className="dr-table">
        <thead><tr><th scope="col">Doctor</th><th scope="col">From</th><th scope="col">City</th><th scope="col">Stage</th><th scope="col">When</th></tr></thead>
        <tbody>
          {list.map(j => (
            <tr key={j.joinId}>
              <th scope="row">{j.contactId ? <Link to="/whatsapp">{j.who}</Link> : j.who}</th>
              <td>{j.platformLabel}{j.code ? ` · ${j.code}` : ''}</td>
              <td>{[j.city, j.state].filter(Boolean).join(', ') || <span className="dr-muted">Not yet</span>}</td>
              <td><span className={`dr-pill ${STAGE[j.stage].cls}`}>{STAGE[j.stage].label}</span></td>
              <td className="dr-muted">{when(j.joinedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Overview() {
  const [o, setO] = useState<DriveOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    driveService.overview().then(r => { if (live) setO(r.data); }).catch(e => { if (live) setError(driveError(e)); });
    return () => { live = false; };
  }, []);
  if (error) return <p className="dr-error"><AlertCircle size={15} /> {error}</p>;
  if (!o) return <p className="dr-muted">Loading the drive…</p>;
  const maxState = Math.max(1, ...o.states.map(s => s.joined));
  return (
    <>
      <Counter o={o} />
      <div className="dr-two">
        <section className="dr-card dr-wide" aria-label="By platform">
          <h2 className="dr-h2">By platform</h2>
          {o.platforms.length === 0 ? <p className="dr-empty">Nothing yet.</p> : (
            <div className="dr-scroll">
              <table className="dr-table">
                <thead><tr><th scope="col">Platform</th><th scope="col">Joined</th><th scope="col">Demo booked</th><th scope="col">Live</th><th scope="col">Best post</th></tr></thead>
                <tbody>
                  {o.platforms.map(p => (
                    <tr key={p.key}><th scope="row">{p.label}</th><td>{n(p.joined)}</td><td>{n(p.demo)}</td><td>{n(p.live)}</td><td className="dr-muted">{p.best ?? ''}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="dr-card dr-side" aria-label="By state">
          <h2 className="dr-h2">By state</h2>
          {o.states.length === 0 ? <p className="dr-empty">No states yet. They come from the city on each doctor's lead.</p> : (
            <ul className="dr-states">
              {o.states.map(s => (
                <li key={s.key}>
                  <span className="dr-state-line"><span>{s.label}</span><b>{n(s.joined)}</b></span>
                  <span className="dr-state-bar" aria-hidden="true"><span style={{ width: `${(s.joined / maxState) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          )}
          {o.noState > 0 && <p className="dr-muted dr-small">{n(o.noState)} joined with no state yet.</p>}
        </section>
      </div>
      {(o.products ?? []).length > 0 && (
        <section className="dr-card" aria-label="By product">
          <h2 className="dr-h2">By product they want</h2>
          <p className="dr-muted dr-small">From each joiner's lead. A doctor who wants Doctor Dekho and NexMarket counts under both.</p>
          <div className="dr-scroll">
            <table className="dr-table">
              <thead><tr><th scope="col">Product</th><th scope="col">Joined</th><th scope="col">Demo booked</th><th scope="col">Live</th></tr></thead>
              <tbody>
                {(o.products ?? []).map(p => (
                  <tr key={p.key}><th scope="row">{p.label}</th><td>{n(p.joined)}</td><td>{n(p.demo)}</td><td>{n(p.live)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section className="dr-card" aria-label="Latest joins">
        <h2 className="dr-h2">Latest joins</h2>
        <Joins list={o.latest} />
      </section>
    </>
  );
}

function SettingsForm({ s, canEdit, onSaved }: { s: DriveSettings; canEdit: boolean; onSaved: (x: DriveSettings) => void }) {
  const [number, setNumber] = useState(s.waNumber ?? '');
  const [page, setPage] = useState(s.pageUrl ?? '');
  const [busy, setBusy] = useState(false);
  const dirty = number.trim() !== (s.waNumber ?? '') || page.trim() !== (s.pageUrl ?? '');
  const save = async () => {
    setBusy(true);
    try { onSaved(await driveService.saveSettings({ waNumber: number, pageUrl: page })); toast.success('Saved.'); } catch (e) { toast.error(driveError(e)); } finally { setBusy(false); }
  };
  return (
    <section className="dr-card" aria-label="Drive settings">
      <h2 className="dr-h2"><Settings2 size={16} /> Where links go</h2>
      <div className="dr-grid2">
        <label className="dr-field"><span>WhatsApp number (the marketing number)</span>
          <input value={number} onChange={e => setNumber(e.target.value)} disabled={!canEdit} placeholder="91 98765 43210" inputMode="tel" />
        </label>
        <label className="dr-field"><span>Drive page on nexeagle.com</span>
          <input value={page} onChange={e => setPage(e.target.value)} disabled={!canEdit} placeholder="https://nexeagle.com/..." inputMode="url" />
        </label>
      </div>
      {canEdit && dirty && <div><button className="hw-btn hw-btn-primary" disabled={busy} onClick={save}>Save</button></div>}
      <p className="dr-muted dr-small">
        {s.joinReply
          ? <>The reply to JOIN is written{s.autoRepliesOn ? ' and goes out automatically.' : ', but auto-replies are off, so a person answers.'} </>
          : <>No reply to JOIN is written yet, so a person answers every JOIN. </>}
        <Link to="/whatsapp">Change it in WhatsApp → Auto-replies</Link>.
      </p>
    </section>
  );
}

function Links() {
  const [links, setLinks] = useState<DriveLink[] | null>(null);
  const [settings, setSettings] = useState<DriveSettings | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [posts, setPosts] = useState<PostOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [platform, setPlatform] = useState('linkedin');
  const [post, setPost] = useState('');
  const [label, setLabel] = useState('');
  const [opens, setOpens] = useState<Opens>('whatsapp');
  const [made, setMade] = useState<DriveLink | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([driveService.links(), driveService.settings()])
      .then(([l, s]) => { if (live) { setLinks(l); setSettings(s.data); setCanEdit(s.canEdit); } })
      .catch(e => { if (live) setError(driveError(e)); });
    driveService.posts().then(p => { if (live) setPosts(p); }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  if (error) return <p className="dr-error"><AlertCircle size={15} /> {error}</p>;
  if (!links || !settings) return <p className="dr-muted">Loading the links…</p>;

  const mine = posts.filter(p => p.platform === platform);
  const make = async () => {
    setBusy(true);
    try {
      const r = await driveService.createLink({ platform, contentId: post || null, label: post ? null : label, opens });
      setMade(r.link);
      setLinks(l => [r.link, ...(l ?? [])]);
      setLabel('');
      toast.success(r.message ?? 'Link made.');
    } catch (e) { toast.error(driveError(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <SettingsForm s={settings} canEdit={canEdit} onSaved={setSettings} />
      {canEdit && (
        <section className="dr-card" aria-label="Make a link">
          <h2 className="dr-h2"><Link2 size={16} /> Make a link</h2>
          <div className="dr-grid4">
            <label className="dr-field"><span>Platform</span>
              <select value={platform} onChange={e => { setPlatform(e.target.value); setPost(''); }}>
                {PLATFORMS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </label>
            <label className="dr-field"><span>For the post</span>
              <select value={post} onChange={e => setPost(e.target.value)}>
                <option value="">No post: a bio or profile link</option>
                {mine.map(p => <option key={`${p.contentId}-${p.day}`} value={p.contentId}>{p.title} · {dayName(p.day)} {dayNum(p.day)}</option>)}
              </select>
            </label>
            {post ? <span /> : (
              <label className="dr-field"><span>Where it goes</span>
                <input value={label} onChange={e => setLabel(e.target.value)} placeholder="channel description" maxLength={200} />
              </label>
            )}
            <label className="dr-field"><span>Opens</span>
              <select value={opens} onChange={e => setOpens(e.target.value as Opens)}>
                <option value="whatsapp">WhatsApp chat with JOIN</option>
                <option value="page">The drive page</option>
              </select>
            </label>
          </div>
          <div><button className="hw-btn hw-btn-primary" disabled={busy || (!post && !label.trim())} onClick={make}>Make the link</button></div>
          {made && (
            <div className="dr-made">
              <div>
                <strong>{made.code} · {made.platformLabel} · {made.pieceTitle ?? made.label}</strong>
                <code>{made.url ?? 'Set the WhatsApp number or the drive page above to get the link.'}</code>
              </div>
              {made.url && <button className="hw-btn" onClick={() => copy(made.url!)}><Copy size={14} /> Copy</button>}
            </div>
          )}
          <p className="dr-muted dr-small">A WhatsApp link opens a chat with the marketing number with "JOIN {made?.code ?? 'LI-0111'}" already typed. A page link adds the drive's tags, which the nexeagle.com form keeps. Put each link in its own post only.</p>
        </section>
      )}
      <section className="dr-card" aria-label="Links made">
        <h2 className="dr-h2">Links made</h2>
        {links.length === 0 ? <p className="dr-empty">No links yet.</p> : (
          <div className="dr-scroll">
            <table className="dr-table">
              <thead><tr><th scope="col">Code</th><th scope="col">Platform · post</th><th scope="col">Opens</th><th scope="col">Joined</th><th scope="col">Live</th><th scope="col"><span className="dr-sr">Copy</span></th></tr></thead>
              <tbody>
                {links.map(l => (
                  <tr key={l.linkId}>
                    <th scope="row" className="dr-code">{l.code}</th>
                    <td>{l.platformLabel} · {l.pieceTitle ?? l.label}<span className="dr-sub">Made {longDay(l.createdAt.slice(0, 10))}{l.createdBy ? ` by ${l.createdBy}` : ''}</span></td>
                    <td>{l.opens === 'page' ? 'Drive page' : 'WhatsApp chat'}</td>
                    <td>{n(l.joined)}</td><td>{n(l.live)}</td>
                    <td>{l.url ? <button className="hw-btn" aria-label={`Copy ${l.code}`} onClick={() => copy(l.url!)}><Copy size={14} /> Copy</button> : <span className="dr-muted dr-small">Set where links go</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default function DrivePage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'links' ? 'links' : 'overview';
  return (
    <div className="hw-page dr-page">
      {view === 'links' && <button className="dr-back" onClick={() => setParams({})}><ArrowLeft size={15} /> 1,000-doctor drive</button>}
      <div className="dr-head">
        <div>
          <h1 className="dr-h1"><Target size={24} /> {view === 'links' ? 'Drive links' : '1,000-doctor drive'}</h1>
          <p className="hw-sub">{view === 'links'
            ? 'One link per platform and post, so every doctor who joins shows where they came from.'
            : 'Doctor Dekho free for life, 1HMS up to ₹12,000 a year: who joined, booked a demo and went live, and from where.'}</p>
        </div>
        {view === 'overview' && <button className="hw-btn" onClick={() => setParams({ view: 'links' })}><Link2 size={14} /> Links</button>}
      </div>
      {view === 'links' ? <Links /> : <Overview />}
    </div>
  );
}
