import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, ExternalLink, Pencil, Plus, RefreshCw } from 'lucide-react';
import type { Site } from '../types';
import { when } from '../deploys/deployService';
import { FINDING, STATUS, factValue, factsError, factsService } from './factsService';
import type { FactKind, FactSource, SiteFact, SiteFacts, SourceStatus } from './factsService';
import '../deploys/deploys.css';
import '../log/log.css';
import './facts.css';

// Manage Website → Facts: the facts each site wants given the same way everywhere (name, phone, email, office, prices),
// and whether its key pages, llms.txt, Markdown copy and directory listings show them, miss them or say something else.
// AI assistants repeat what they read, so one wrong copy spreads. The CMS reads everything weekly.

function Findings({ s }: { s: FactSource }) {
  if (s.readProblem) return <span className="dp-warntext dp-small">{s.readProblem}</span>;
  if (!s.checkedAt) return <span className="dp-muted dp-small">{s.url ? 'Not read yet.' : 'No address yet.'}</span>;
  return (
    <span className="fc-chips">
      {s.findings.map(f => <span key={f.key} className={`dp-pill ${FINDING[f.state].cls}`} title={f.seen ?? undefined}>{f.label}: {FINDING[f.state].label}{f.seen ? ` (${f.seen})` : ''}</span>)}
    </span>
  );
}

function FactForm({ site, f, onDone }: { site: Site; f?: SiteFact; onDone: () => void }) {
  const [label, setLabel] = useState(f?.label ?? '');
  const [key, setKey] = useState(f?.key ?? '');
  const [kind, setKind] = useState<FactKind>(f?.kind ?? 'text');
  const [value, setValue] = useState(f?.value ?? '');
  const [product, setProduct] = useState(f?.product ?? '');
  const [also, setAlso] = useState((f?.alsoAccept ?? []).join('\n'));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const r = await factsService.saveFact({ site, key: key.trim().toLowerCase(), label, kind, value, product: kind === 'price' ? product : null, alsoAccept: also.split('\n') });
      toast.success(r.message ?? 'Saved.');
      onDone();
    } catch (e) { toast.error(factsError(e)); } finally { setBusy(false); }
  };
  return (
    <div className="fc-form" role="group" aria-label={f ? `Edit ${f.label}` : 'Add a fact'}>
      <label className="wa-field"><span>What it is</span><input value={label} onChange={e => setLabel(e.target.value)} placeholder="e.g. Phone" /></label>
      {!f && <label className="wa-field"><span>Key</span><input value={key} onChange={e => setKey(e.target.value)} placeholder="e.g. phone or price-1hms" /></label>}
      <label className="wa-field"><span>Kind</span>
        <select value={kind} onChange={e => setKind(e.target.value as FactKind)}>
          <option value="text">Words that should appear</option><option value="phone">Phone number</option><option value="price">Price (rupees a year)</option>
        </select></label>
      {kind === 'price' && <label className="wa-field"><span>Product</span><input value={product} onChange={e => setProduct(e.target.value)} placeholder="1HMS" /></label>}
      <label className="wa-field"><span>{kind === 'price' ? 'Amount in rupees' : 'As it should read'}</span><input value={value} onChange={e => setValue(e.target.value)} /></label>
      <label className="wa-field"><span>Other right ways of writing it (one per line)</span><textarea rows={2} value={also} onChange={e => setAlso(e.target.value)} /></label>
      <div className="dp-actions"><button className="hw-btn hw-btn-primary" disabled={busy || !value.trim() || (!f && !key.trim())} onClick={save}>Save</button><button className="hw-btn" onClick={onDone}>Cancel</button></div>
    </div>
  );
}

function Listing({ site, s, canEdit, onDone }: { site: Site; s: FactSource; canEdit: boolean; onDone: () => void }) {
  const [status, setStatus] = useState<SourceStatus>(s.status);
  const [url, setUrl] = useState(s.url ?? '');
  const [note, setNote] = useState(s.note ?? '');
  const [busy, setBusy] = useState(false);
  const changed = status !== s.status || url !== (s.url ?? '') || note !== (s.note ?? '');
  const save = async () => {
    setBusy(true);
    try { const r = await factsService.saveSource({ site, name: s.name, status, url, note }); toast.success(r.message ?? 'Saved.'); onDone(); }
    catch (e) { toast.error(factsError(e)); } finally { setBusy(false); }
  };
  return (
    <li className="dp-card fc-row" aria-label={s.name}>
      <div className="fc-row-head">
        <strong>{s.name}</strong>
        <span className={`dp-pill ${STATUS[s.status].cls}`}>{STATUS[s.status].label}</span>
        {s.url && <a className="dp-link" href={s.url} target="_blank" rel="noopener noreferrer">Open <ExternalLink size={12} /></a>}
      </div>
      <Findings s={s} />
      {canEdit ? (
        <div className="fc-edit">
          <select aria-label={`${s.name} state`} value={status} onChange={e => setStatus(e.target.value as SourceStatus)}>
            {(['not-listed', 'submitted', 'live', 'wrong'] as SourceStatus[]).map(x => <option key={x} value={x}>{STATUS[x].label}</option>)}
          </select>
          <input aria-label={`${s.name} address`} value={url} onChange={e => setUrl(e.target.value)} placeholder="Listing address, once there is one" />
          <input aria-label={`${s.name} note`} value={note} onChange={e => setNote(e.target.value)} placeholder="Note" />
          <button className="hw-btn" disabled={busy || !changed} onClick={save}>Save</button>
        </div>
      ) : s.note && <p className="dp-muted dp-small">{s.note}</p>}
    </li>
  );
}

export default function FactsTab({ site }: { site: Site }) {
  const [d, setD] = useState<SiteFacts | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [newDir, setNewDir] = useState('');

  const load = useCallback(() => {
    factsService.get(site).then(r => { setD(r.data); setCanEdit(r.canEdit); setError(null); }).catch(e => setError(factsError(e)));
  }, [site]);
  useEffect(() => { load(); }, [load]);

  const readNow = async () => {
    setBusy(true);
    try { const r = await factsService.check(site); toast.success(r.message ?? 'Read.'); load(); } catch (e) { toast.error(factsError(e)); } finally { setBusy(false); }
  };
  const addDirectory = async () => {
    try { await factsService.saveSource({ site, name: newDir.trim(), kind: 'directory', status: 'not-listed' }); setNewDir(''); load(); } catch (e) { toast.error(factsError(e)); }
  };

  if (error) return <p className="dp-alert wa-pad"><AlertCircle size={15} /> {error}</p>;
  if (!d) return <p className="hw-muted wa-pad">Loading…</p>;
  const done = () => { setEditing(null); load(); };

  return (
    <div className="dp-wrap">
      <section className="lg-summary fc-summary" aria-label="Summary">
        <div><strong className={d.clashes > 0 ? 'fc-bad' : 'fc-good'}>{d.clashes}</strong><span className="dp-muted dp-small">places giving a different fact</span></div>
        <div><strong>{d.listedLive}</strong><span className="dp-muted dp-small">directories listed</span></div>
        <div><strong>{d.notListed}</strong><span className="dp-muted dp-small">not listed yet</span></div>
        <div><strong>{d.lastCheckedAt ? when(d.lastCheckedAt) : 'Never'}</strong><span className="dp-muted dp-small">last read</span></div>
      </section>
      <div className="dp-top">
        <p className="dp-muted dp-small">AI assistants and Google repeat what they read, so the same name, phone and prices everywhere is what makes them trust and cite the site. Read weekly by itself.</p>
        {canEdit && <button className="hw-btn" disabled={busy} onClick={readNow}><RefreshCw size={14} /> Read everything now</button>}
      </div>

      <section className="dp-card" aria-label="Facts">
        <h3 className="dp-h3">Facts</h3>
        <ul className="fc-facts">
          {d.facts.map(f => (
            <li key={f.factId}>
              {editing === f.factId ? <FactForm site={site} f={f} onDone={done} /> : (
                <div className="fc-fact">
                  <span className="dp-muted dp-small">{f.label}</span>
                  <strong>{factValue(f)}</strong>
                  {f.alsoAccept.length > 0 && <span className="dp-muted dp-small">also: {f.alsoAccept.join(', ')}</span>}
                  {!f.isActive && <span className="dp-pill dp-wait">Not checked</span>}
                  {canEdit && <button className="hw-btn fc-icon" aria-label={`Edit ${f.label}`} onClick={() => setEditing(f.factId)}><Pencil size={13} /></button>}
                </div>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (editing === 'new' ? <FactForm site={site} onDone={done} /> : <button className="hw-btn" onClick={() => setEditing('new')}><Plus size={13} /> Add a fact</button>)}
      </section>

      <section className="dp-card" aria-label="Site pages">
        <h3 className="dp-h3">The site's own pages</h3>
        <ul className="fc-list">
          {d.pages.map(s => (
            <li key={s.sourceId} className="fc-page" aria-label={s.name}>
              <div className="fc-row-head"><strong>{s.name}</strong>{s.url && <a className="dp-link" href={s.url} target="_blank" rel="noopener noreferrer">{s.url.replace(/^https:\/\//, '')} <ExternalLink size={12} /></a>}</div>
              <Findings s={s} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Directories">
        <h3 className="dp-h3 fc-h">Directories and profiles</h3>
        <p className="dp-muted dp-small">Listing is done by a person on each directory; record its address here and the CMS checks it says the same.</p>
        <ul className="fc-list">{d.directories.map(s => <Listing key={s.sourceId} site={site} s={s} canEdit={canEdit} onDone={load} />)}</ul>
        {canEdit && (
          <div className="fc-add">
            <input aria-label="New directory" value={newDir} onChange={e => setNewDir(e.target.value)} placeholder="Another directory, e.g. Justdial" />
            <button className="hw-btn" disabled={newDir.trim().length < 2} onClick={addDirectory}><Plus size={13} /> Add</button>
          </div>
        )}
      </section>
    </div>
  );
}
