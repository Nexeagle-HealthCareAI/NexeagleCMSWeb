import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ExternalLink, MapPin, Phone, RefreshCw, Search, UserPlus } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoEyebrow from '../unclaimed/DoctorDekhoEyebrow';
import { websiteCan } from './access';
import type { GoogleDoctorLead, GoogleDoctorLeads, GoogleLeadStatus } from './types';
import { websiteError, websiteService } from './services/websiteService';
import '../healthWiki/healthWiki.css';
import './website.css';

// Doctor Dekho → Found on Google: a call list for adding doctors. The CMS searches each speciality in each town on
// Google Maps and keeps only Google's place ID, as Google's terms allow. The name, address, phone and hours below are
// read from Google when the list opens. The team calls, then adds each doctor in Add a doctor with what the clinic
// confirms: nothing from Google is copied onto Doctor Dekho.

const VIEWS = [
  { id: 'open', label: 'To call' },
  { id: 'CallBack', label: 'Call back' },
  { id: 'Added', label: 'Added' },
  { id: 'all', label: 'All' },
] as const;

function Lead({ l, canEdit, statuses, onSaved }: { l: GoogleDoctorLead; canEdit: boolean; statuses: Record<string, string>; onSaved: (l: GoogleDoctorLead) => void }) {
  const [status, setStatus] = useState<GoogleLeadStatus>(l.status);
  const [note, setNote] = useState(l.note ?? '');
  const [added, setAdded] = useState(String(l.doctorsAdded || ''));
  const [busy, setBusy] = useState(false);
  const g = l.google;
  const name = g?.name || 'Google did not answer just now';
  const changed = status !== l.status || note !== (l.note ?? '') || added !== String(l.doctorsAdded || '');
  const save = async () => {
    setBusy(true);
    try {
      const n = added.trim() === '' ? null : Number(added);
      const r = await websiteService.saveGoogleDoctor(l.placeId, { status, note: note.trim() || null, doctorsAdded: n });
      onSaved({ ...r, google: l.google });
      toast.success(`Saved: ${r.statusLabel}.`);
    } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  return (
    <li className="ws-doc" aria-label={name}>
      <div className="wa-row wa-between gg-wrap">
        <div>
          <b className="ws-doc-name">{name}</b>
          <div className="hw-muted wa-small">{l.town} · found as {l.speciality}{l.speciality === 'Hospital' ? ' · ask for the list of doctors who sit here' : ''}</div>
          {g?.address && <div className="wa-small"><MapPin size={12} /> {g.address}</div>}
          {g?.closedForGood && <span className="wa-st ws-gap">Google says closed for good</span>}
        </div>
        <span className="wa-row gg-wrap">
          {g?.phone ? <a className="hw-btn" href={`tel:${g.phone.replace(/[^\d+]/g, '')}`}><Phone size={14} /> {g.phone}</a> : <span className="wa-st">No phone on Google</span>}
          {g?.mapsUrl && <a className="hw-btn" href={g.mapsUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Google Maps</a>}
        </span>
      </div>
      {g && g.hours.length > 0 && <details className="wa-small"><summary>Hours on Google</summary>{g.hours.map(h => <div key={h}>{h}</div>)}</details>}
      {l.updatedByName && <p className="hw-muted wa-small">{l.statusLabel}{l.doctorsAdded ? `, ${l.doctorsAdded} doctor(s) added` : ''} · {l.updatedByName}</p>}
      {canEdit && (
        <div className="ws-listing-form" aria-label={`What came of calling ${name}`}>
          <select aria-label="What came of the call" value={status} onChange={e => setStatus(e.target.value as GoogleLeadStatus)}>
            {Object.entries(statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input aria-label="Note" placeholder="What the clinic said, e.g. call after 5 pm" value={note} onChange={e => setNote(e.target.value)} />
          <input aria-label="Doctors added" inputMode="numeric" placeholder="Doctors added" value={added} onChange={e => setAdded(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          <button type="button" className="hw-btn" disabled={busy || !changed} onClick={save}>Save</button>
          <Link className="hw-btn" to={`/doctors/add?town=${encodeURIComponent(l.town)}`}><UserPlus size={14} /> Add a doctor</Link>
        </div>
      )}
    </li>
  );
}

export default function GoogleDoctorsPage() {
  const perms = useAuthStore(s => s.permissions);
  const can = websiteCan(perms);
  const [town, setTown] = useState('purnia');
  const [view, setView] = useState<string>('open');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<GoogleDoctorLeads | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await websiteService.googleDoctors(town, view, page)); setError(null); } catch (e) { setError(websiteError(e)); }
  }, [town, view, page]);
  useEffect(() => { setData(null); void load(); }, [load]);

  const townName = data?.towns.find(t => t.key === town)?.name ?? town;
  const search = async () => {
    setBusy(true);
    try { const r = await websiteService.searchGoogleDoctors(town); toast.success(r.message); await load(); } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  const replace = (l: GoogleDoctorLead) => setData(d => (d ? { ...d, items: d.items.map(i => (i.placeId === l.placeId ? l : i)) } : d));
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <DoctorDekhoEyebrow back />
          <h1 className="hw-h1"><MapPin size={24} /> Found on Google</h1>
          <p className="hw-sub">
            Doctors, clinics and hospitals on Google Maps, town by town, to call and add to Doctor Dekho. Call hospitals first: one call can bring
            all their doctors. Add each doctor with what the clinic confirms on the phone, and tell them they will be listed on Doctor Dekho.
          </p>
        </div>
      </div>
      <div className="hw-panel wa-pad">
        {data && !data.configured && (
          <div className="wa-banner" role="status">
            Google is not connected yet: add Google:PlacesApiKey to the CMS API settings (a Google Cloud key with the Places API (New) turned on).
          </div>
        )}
        {data && (
          <div className="wa-tiles">
            {data.towns.map(t => (
              <button key={t.key} type="button" className={`wa-tile${t.key === town ? ' ws-tile-on' : ''}`} aria-pressed={t.key === town} onClick={() => { setTown(t.key); setPage(1); }}>
                <span>{t.name}</span><b>{t.toCall}</b><span>to call · {t.found} found · {t.doctorsAdded} doctors added</span>
              </button>
            ))}
          </div>
        )}
        <div className="hw-bar wa-bar wa-flush">
          <div className="sc-seg" role="group" aria-label="Call list">
            {VIEWS.map(v => <button key={v.id} type="button" className={view === v.id ? 'on' : ''} aria-pressed={view === v.id} onClick={() => { setView(v.id); setPage(1); }}>{v.label}</button>)}
          </div>
          {can.edit && <button className="hw-btn" disabled={busy || data?.configured === false} onClick={search}><Search size={14} /> {busy ? 'Searching Google…' : `Search Google in ${townName}`}</button>}
          <button className="hw-btn" onClick={() => void load()} aria-label="Refresh"><RefreshCw size={14} /></button>
        </div>
        {error && <p className="hw-err">{error}</p>}
        {!data && !error && <p className="hw-muted">Loading…</p>}
        {data && data.items.length === 0 && (
          <p className="hw-empty">{data.towns.find(t => t.key === town)?.found ? 'Nothing here.' : `Nothing found in ${townName} yet. Tap Search Google to find doctors there.`}</p>
        )}
        {data && data.items.length > 0 && (
          <ul className="ws-docs">{data.items.map(l => <Lead key={`${l.placeId}-${l.status}-${l.updatedAt ?? ''}`} l={l} canEdit={can.edit} statuses={data.statuses} onSaved={replace} />)}</ul>
        )}
        {data && pages > 1 && (
          <div className="wa-row gg-wrap">
            <button className="hw-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
            <span className="hw-muted wa-small">Page {page} of {pages}</span>
            <button className="hw-btn" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Next</button>
          </div>
        )}
        <p className="hw-muted wa-small">Place details from Google Maps.</p>
      </div>
    </div>
  );
}
