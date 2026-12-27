import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Download, ExternalLink, Plus, RefreshCw, Search, Table2, Upload, X } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoEyebrow from '../unclaimed/DoctorDekhoEyebrow';
import { websiteCan } from './access';
import RecordsQuality from './RecordsQuality';
import type { DoctorRecordRow, DoctorRecords, DoctorRecordSave, GooglePlaceNow } from './types';
import { websiteError, websiteService } from './services/websiteService';
import { parseTable, rowsFromTable, SHEET_COLUMNS, toCsv, type SheetKey } from './recordsCsv';
import '../healthWiki/healthWiki.css';
import '../whatsapp/whatsapp.css';
import './website.css';

// Doctor Dekho → Doctor records: every doctor and hospital the team knows, in one sheet. Doctor Dekho's own doctors are
// read from the site and changed where they live (Doctors, or 1HMS); rows the team typed in after a call, imported or
// added by hand are edited here, cell by cell. Places found on Google show only their town and what was searched until
// someone asks for Google's details, which are shown for the call and never saved or downloaded.

type SortKey = SheetKey | 'sourceLabel' | 'statusLabel';
const TILES: { id: string; label: string; sources: string[] }[] = [
  { id: 'all', label: 'All records', sources: [] },
  { id: 'dd', label: 'On Doctor Dekho', sources: ['DoctorDekho', 'Unclaimed'] },
  { id: 'team', label: 'Typed in by the team', sources: ['Call', 'Import', 'Manual'] },
  { id: 'google', label: 'Found on Google, to call', sources: ['Google'] },
];
const EMPTY: DoctorRecordSave = { kind: 'Doctor', name: '', qualifications: '', speciality: '', clinic: '', address: '', town: '', pincode: '', phone: '', note: '' };

const saveOf = (r: DoctorRecordRow): DoctorRecordSave => ({
  kind: r.kind, name: r.name ?? '', qualifications: r.qualifications, speciality: r.speciality, clinic: r.clinic, address: r.address,
  town: r.town, pincode: r.pincode, phone: r.phone, placeId: r.placeId, status: r.status, note: r.note,
});

function RowForm({ start, statuses, onDone, onCancel, title }: { start: DoctorRecordSave; statuses: Record<string, string>; onDone: (s: DoctorRecordSave) => Promise<void>; onCancel: () => void; title: string }) {
  const [f, setF] = useState<DoctorRecordSave>(start);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof DoctorRecordSave, v: string) => setF(x => ({ ...x, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await onDone(f); } finally { setBusy(false); }
  };
  return (
    <form className="dr-form" onSubmit={submit} aria-label={title}>
      <div className="wa-row wa-between"><b>{title}</b><button type="button" className="hw-btn" onClick={onCancel} aria-label="Close"><X size={14} /></button></div>
      <div className="dr-form-grid">
        <label className="wa-field"><span>Type</span>
          <select value={f.kind} onChange={e => set('kind', e.target.value)}><option value="Doctor">Doctor</option><option value="Hospital">Hospital or clinic</option></select>
        </label>
        {SHEET_COLUMNS.map(c => (
          <label key={c.key} className="wa-field"><span>{c.label === 'Doctor' ? 'Name' : c.label}</span>
            <input value={f[c.key] ?? ''} onChange={e => set(c.key, e.target.value)} required={c.key === 'name'} inputMode={c.key === 'phone' || c.key === 'pincode' ? 'tel' : undefined} />
          </label>
        ))}
        <label className="wa-field"><span>Status</span>
          <select value={f.status ?? 'Confirmed'} onChange={e => set('status', e.target.value)}>{Object.entries(statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label className="wa-field dr-wide"><span>Note</span><input value={f.note ?? ''} onChange={e => set('note', e.target.value)} placeholder="e.g. sits on Tuesdays and Fridays" /></label>
      </div>
      <p className="hw-muted wa-small">Only what the clinic confirmed or you know first-hand; nothing copied from Google, JustDial or Practo.</p>
      <div className="wa-row"><button className="hw-btn hw-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
    </form>
  );
}

function Importer({ onDone, onCancel }: { onDone: (rows: DoctorRecordSave[]) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => rowsFromTable(parseTable(text)), [text]);
  const readFile = async (file: File | undefined) => { if (file) setText(await file.text()); };
  return (
    <section className="dr-form" aria-label="Import from Excel">
      <div className="wa-row wa-between"><b>Import from Excel</b><button type="button" className="hw-btn" onClick={onCancel} aria-label="Close"><X size={14} /></button></div>
      <p className="wa-small">Copy the rows in Excel (with the heading row) and paste them below, or save the sheet as CSV and choose the file. Headings such as Doctor, Degree, Speciality, Hospital, Address, Town, PIN and Contact are matched by name. A row already in the sheet is skipped.</p>
      <label className="wa-field"><span>CSV file</span><input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={e => void readFile(e.target.files?.[0])} /></label>
      <label className="wa-field"><span>Or paste rows from Excel</span><textarea rows={6} value={text} onChange={e => setText(e.target.value)} /></label>
      <div className="wa-row gg-wrap">
        <span className="wa-small">{text.trim() ? `${rows.length} row(s) with a name, ready to import` : 'Nothing pasted yet'}</span>
        <button className="hw-btn hw-btn-primary" disabled={busy || rows.length === 0}
          onClick={async () => { setBusy(true); try { await onDone(rows); } finally { setBusy(false); } }}>{busy ? 'Importing…' : `Import ${rows.length} row(s)`}</button>
      </div>
    </section>
  );
}

function EditCell({ row, k, onSave }: { row: DoctorRecordRow; k: SheetKey; onSave: (row: DoctorRecordRow, k: SheetKey, v: string) => Promise<boolean> }) {
  const [v, setV] = useState(row[k] ?? '');
  const [open, setOpen] = useState(false);
  const commit = async () => {
    setOpen(false);
    if (v.trim() === (row[k] ?? '').trim()) return;
    if (!(await onSave(row, k, v))) setV(row[k] ?? '');
  };
  if (!open) return <button type="button" className="dr-cell" onClick={() => setOpen(true)} aria-label={`${row.name}: ${k}, ${row[k] ?? 'empty'}. Edit`}>{row[k] || <span className="dr-blank">–</span>}</button>;
  return (
    <input className="dr-input" autoFocus value={v} aria-label={k} onChange={e => setV(e.target.value)} onBlur={() => void commit()}
      onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setV(row[k] ?? ''); setOpen(false); } }} />
  );
}

export default function DoctorRecordsPage() {
  const perms = useAuthStore(s => s.permissions);
  const can = websiteCan(perms);
  const [mode, setMode] = useState<'sheet' | 'quality'>(() => (new URLSearchParams(window.location.search).get('show') === 'quality' ? 'quality' : 'sheet'));
  const [data, setData] = useState<DoctorRecords | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tile, setTile] = useState('all');
  const [view, setView] = useState<'doctors' | 'hospitals'>('doctors');
  const [q, setQ] = useState('');
  const [town, setTown] = useState('');
  const [speciality, setSpeciality] = useState('');
  const [gapsOnly, setGapsOnly] = useState(false);
  const [archived, setArchived] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; up: boolean }>({ key: 'town', up: true });
  const [panel, setPanel] = useState<'add' | 'import' | null>(null);
  const [fromPlace, setFromPlace] = useState<DoctorRecordRow | null>(null);
  const [google, setGoogle] = useState<Record<string, GooglePlaceNow | null | 'loading'>>({});

  const load = useCallback(async () => {
    try { setData(await websiteService.doctorRecords()); setError(null); } catch (e) { setError(websiteError(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const towns = useMemo(() => [...new Set(rows.map(r => r.town).filter(Boolean) as string[])].sort(), [rows]);
  const specialities = useMemo(() => [...new Set(rows.map(r => r.speciality).filter(Boolean) as string[])].sort(), [rows]);
  const count = (t: (typeof TILES)[number]) => (t.sources.length === 0 ? data?.counts.All ?? 0 : t.sources.reduce((a, s) => a + (data?.counts[s] ?? 0), 0));

  const shown = useMemo(() => {
    const sources = TILES.find(t => t.id === tile)?.sources ?? [];
    const words = q.trim().toLowerCase();
    const digits = words.replace(/\D/g, '');
    const list = rows.filter(r =>
      (sources.length === 0 || sources.includes(r.source)) && (!town || r.town === town) && (!speciality || r.speciality === speciality) &&
      (archived || r.status !== 'Archived') &&
      (!gapsOnly || r.gaps.length > 0 || SHEET_COLUMNS.slice(0, 4).some(c => r.source !== 'Google' && !r[c.key])) &&
      (!words || [r.name, r.qualifications, r.speciality, r.clinic, r.address, r.town, r.pincode, r.note].some(v => v?.toLowerCase().includes(words)) ||
        (digits.length >= 4 && (r.phone ?? '').replace(/\D/g, '').includes(digits))));
    // Names sort by the name itself, not by how "Dr" was written.
    const val = (r: DoctorRecordRow) => { const v = (r[sort.key] ?? '').toString().toLowerCase(); return sort.key === 'name' ? v.replace(/^dr\.?\s*/, '') : v; };
    return [...list].sort((a, b) => {
      const x = val(a); const y = val(b);
      if (!x && y) return 1; if (x && !y) return -1;
      return (sort.up ? 1 : -1) * x.localeCompare(y, 'en', { numeric: true });
    });
  }, [rows, tile, town, speciality, gapsOnly, archived, q, sort]);

  const hospitals = useMemo(() => {
    const map = new Map<string, { name: string; town: string | null; address: string | null; phone: string | null; doctors: number; specialities: Set<string> }>();
    for (const r of shown) {
      if (r.source === 'Google') continue;
      const name = r.kind === 'Hospital' ? r.name : r.clinic;
      if (!name) continue;
      const key = `${name.toLowerCase()}|${(r.town ?? '').toLowerCase()}`;
      const h = map.get(key) ?? { name, town: r.town, address: r.address, phone: r.phone, doctors: 0, specialities: new Set<string>() };
      if (r.kind === 'Doctor') h.doctors++;
      if (r.speciality) h.specialities.add(r.speciality);
      h.address ??= r.address; h.phone ??= r.phone;
      map.set(key, h);
    }
    return [...map.values()].sort((a, b) => (a.town ?? '~').localeCompare(b.town ?? '~') || b.doctors - a.doctors);
  }, [shown]);

  const replaceRow = (old: string, row: DoctorRecordRow) =>
    setData(d => (d ? { ...d, rows: d.rows.map(r => (r.id === old ? row : r)) } : d));

  const saveCell = async (row: DoctorRecordRow, k: SheetKey, v: string) => {
    try {
      const next = await websiteService.saveDoctorRecord(row.id.slice(4), { ...saveOf(row), [k]: v });
      replaceRow(row.id, next);
      return true;
    } catch (e) { toast.error(websiteError(e)); return false; }
  };
  const saveStatus = async (row: DoctorRecordRow, status: string) => {
    try { replaceRow(row.id, await websiteService.saveDoctorRecord(row.id.slice(4), { ...saveOf(row), status })); } catch (e) { toast.error(websiteError(e)); }
  };
  const add = async (s: DoctorRecordSave) => {
    try {
      const row = await websiteService.addDoctorRecord(s);
      toast.success(`Added ${row.name} to the sheet.`);
      setPanel(null); setFromPlace(null);
      await load();
    } catch (e) { toast.error(websiteError(e)); }
  };
  const importRows = async (list: DoctorRecordSave[]) => {
    try {
      const r = await websiteService.importDoctorRecords(list);
      toast.success(r.message);
      if (r.result.problems.length) toast.error(r.result.problems.slice(0, 3).join(' '));
      setPanel(null);
      await load();
    } catch (e) { toast.error(websiteError(e)); }
  };
  const showGoogle = async (placeId: string) => {
    setGoogle(g => ({ ...g, [placeId]: 'loading' }));
    try { const p = await websiteService.googlePlace(placeId); setGoogle(g => ({ ...g, [placeId]: p })); } catch { setGoogle(g => ({ ...g, [placeId]: null })); }
  };
  const download = () => {
    const blob = new Blob([toCsv(shown)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `doctor-records-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const sortBy = (key: SortKey) => setSort(s => ({ key, up: s.key === key ? !s.up : true }));
  const head = (key: SortKey, label: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.up ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="dr-sort" onClick={() => sortBy(key)}>{label}{sort.key === key && (sort.up ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</button>
    </th>
  );

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <DoctorDekhoEyebrow back />
          <h1 className="hw-h1"><Table2 size={24} /> Doctor records</h1>
          <p className="hw-sub">Every doctor and hospital we know in one sheet: doctors on Doctor Dekho, unclaimed doctors, rows the team typed in, and places found on Google still to call.</p>
          <div className="sc-seg" role="group" aria-label="View">
            <button type="button" className={mode === 'sheet' ? 'on' : ''} aria-pressed={mode === 'sheet'} onClick={() => setMode('sheet')}>Sheet</button>
            <button type="button" className={mode === 'quality' ? 'on' : ''} aria-pressed={mode === 'quality'} onClick={() => setMode('quality')}>Quality and call lists</button>
          </div>
        </div>
        <div className="wa-row gg-wrap">
          {can.edit && <button className="hw-btn" onClick={() => setPanel(p => (p === 'import' ? null : 'import'))}><Upload size={14} /> Import from Excel</button>}
          <button className="hw-btn" onClick={download} disabled={!data}><Download size={14} /> Download for Excel</button>
          {can.edit && <button className="hw-btn hw-btn-primary" onClick={() => { setFromPlace(null); setPanel(p => (p === 'add' ? null : 'add')); }}><Plus size={14} /> Add a row</button>}
        </div>
      </div>
      {mode === 'quality' ? <div className="hw-panel wa-pad"><RecordsQuality canEdit={can.edit} /></div> : (
      <div className="hw-panel wa-pad">
        {panel === 'add' && data && (
          <RowForm key={fromPlace?.id ?? 'new'} title={fromPlace ? `What the clinic confirmed (${fromPlace.town ?? ''}, found as ${fromPlace.speciality ?? ''})` : 'Add a doctor or hospital'}
            start={fromPlace ? { ...EMPTY, kind: fromPlace.kind, town: fromPlace.town, speciality: fromPlace.speciality === 'Hospital' ? '' : fromPlace.speciality, placeId: fromPlace.placeId, status: 'Confirmed' } : { ...EMPTY, status: 'Confirmed' }}
            statuses={data.statuses} onDone={add} onCancel={() => { setPanel(null); setFromPlace(null); }} />
        )}
        {panel === 'import' && <Importer onDone={importRows} onCancel={() => setPanel(null)} />}

        {data && (
          <div className="wa-tiles">
            {TILES.map(t => (
              <button key={t.id} type="button" className={`wa-tile${tile === t.id ? ' ws-tile-on' : ''}`} aria-pressed={tile === t.id} onClick={() => setTile(t.id)}>
                <span>{t.label}</span><b>{count(t)}</b>
              </button>
            ))}
          </div>
        )}
        <div className="hw-bar wa-bar wa-flush">
          <label className="ws-search ws-grow">
            <Search size={15} aria-hidden="true" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a doctor, hospital, phone or PIN" aria-label="Find in the sheet" />
          </label>
          <div className="sc-seg" role="group" aria-label="Show">
            <button type="button" className={view === 'doctors' ? 'on' : ''} aria-pressed={view === 'doctors'} onClick={() => setView('doctors')}>Doctors</button>
            <button type="button" className={view === 'hospitals' ? 'on' : ''} aria-pressed={view === 'hospitals'} onClick={() => setView('hospitals')}>Hospitals and clinics</button>
          </div>
          <select aria-label="Town" value={town} onChange={e => setTown(e.target.value)}><option value="">Town: all</option>{towns.map(t => <option key={t}>{t}</option>)}</select>
          <select aria-label="Speciality" value={speciality} onChange={e => setSpeciality(e.target.value)}><option value="">Speciality: all</option>{specialities.map(t => <option key={t}>{t}</option>)}</select>
          <button type="button" className={`hw-btn${gapsOnly ? ' dr-gaps-on' : ''}`} aria-pressed={gapsOnly} onClick={() => setGapsOnly(g => !g)}>Only rows with gaps</button>
          {rows.some(r => r.status === 'Archived') && <button type="button" className="hw-btn" aria-pressed={archived} onClick={() => setArchived(a => !a)}>{archived ? 'Hide archived' : 'Show archived'}</button>}
          <button className="hw-btn" onClick={() => void load()} aria-label="Refresh"><RefreshCw size={14} /></button>
        </div>
        {error && <p className="hw-err">{error}</p>}
        {!data && !error && <p className="hw-muted">Loading…</p>}
        {data && !data.placesConfigured && (data.counts.Google ?? 0) > 0 && <p className="hw-muted wa-small">Google's details cannot be shown until Google:PlacesApiKey is set in the API settings.</p>}

        {data && view === 'doctors' && (
          <div className="dr-wrap">
            <table className="dr-sheet">
              <thead><tr>
                {SHEET_COLUMNS.map(c => <Fragment key={c.key}>{head(c.key, c.label)}</Fragment>)}
                {head('sourceLabel', 'Source')}
                {head('statusLabel', 'Status')}
              </tr></thead>
              <tbody>
                {shown.map(r => (
                  <tr key={`${r.id}-${r.updatedAt ?? ''}`} className={r.source === 'Google' ? 'dr-google' : undefined}>
                    {SHEET_COLUMNS.map((c, i) => {
                      const missing = r.source !== 'Google' && !r[c.key] && (c.key === 'qualifications' || c.key === 'phone');
                      const Tag = i === 0 ? 'th' : 'td';
                      if (r.source === 'Google') {
                        const g = r.placeId ? google[r.placeId] : undefined;
                        if (c.key === 'name') return (
                          <th key={c.key} scope="row">
                            {g && g !== 'loading' ? <span className="dr-from-google">{g.name}</span>
                              : <button type="button" className="hw-btn dr-mini" disabled={!data.placesConfigured || g === 'loading'} onClick={() => r.placeId && void showGoogle(r.placeId)}>{g === 'loading' ? 'Asking Google…' : "Show Google's details"}</button>}
                          </th>
                        );
                        if (c.key === 'address') return <td key={c.key}>{g && g !== 'loading' ? <span className="dr-from-google">{g.address ?? '–'}</span> : <span className="dr-blank">–</span>}</td>;
                        if (c.key === 'phone') return <td key={c.key}>{g && g !== 'loading' && g.phone ? <a href={`tel:${g.phone.replace(/[^\d+]/g, '')}`} className="dr-from-google">{g.phone}</a> : <span className="dr-blank">–</span>}</td>;
                        return <td key={c.key}>{c.key === 'town' || c.key === 'speciality' ? r[c.key] : <span className="dr-blank">–</span>}</td>;
                      }
                      return (
                        <Tag key={c.key} scope={i === 0 ? 'row' : undefined} className={missing ? 'dr-missing' : undefined}>
                          {r.editable && can.edit ? <EditCell row={r} k={c.key} onSave={saveCell} />
                            : i === 0 && r.pageUrl ? <a href={r.pageUrl} target="_blank" rel="noreferrer">{r.name} <ExternalLink size={11} /></a>
                            : r[c.key] || (missing ? 'Missing' : <span className="dr-blank">–</span>)}
                        </Tag>
                      );
                    })}
                    <td><span className={`dr-src dr-src-${r.source}`}>{r.sourceLabel}</span></td>
                    <td>
                      {r.editable && can.edit ? (
                        <select aria-label={`Status of ${r.name}`} value={r.status} onChange={e => void saveStatus(r, e.target.value)}>
                          {Object.entries(data.statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      ) : r.gaps.length > 0 ? <span className="dr-gap">Missing {r.gaps.join(', ').toLowerCase()}</span> : <span>{r.statusLabel}</span>}
                      {r.source === 'Google' && can.edit && <button type="button" className="hw-btn dr-mini" onClick={() => { setFromPlace(r); setPanel('add'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Type in what they confirmed</button>}
                      {r.note && <div className="hw-muted wa-small">{r.note}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && <p className="hw-empty">Nothing matches. Clear the search or filters.</p>}
          </div>
        )}

        {data && view === 'hospitals' && (
          <div className="dr-wrap">
            <table className="dr-sheet">
              <thead><tr><th scope="col">Hospital / clinic</th><th scope="col">Town</th><th scope="col">Address</th><th scope="col">Contact</th><th scope="col">Doctors</th><th scope="col">Specialities</th></tr></thead>
              <tbody>{hospitals.map(h => (
                <tr key={`${h.name}|${h.town}`}><th scope="row">{h.name}</th><td>{h.town ?? '–'}</td><td>{h.address ?? '–'}</td><td>{h.phone ?? '–'}</td><td>{h.doctors}</td><td>{[...h.specialities].join(', ') || '–'}</td></tr>
              ))}</tbody>
            </table>
            {hospitals.length === 0 && <p className="hw-empty">No hospitals or clinics match.</p>}
          </div>
        )}

        {data && (
          <p className="hw-muted wa-small">
            Showing {view === 'doctors' ? shown.length : hospitals.length} of {view === 'doctors' ? rows.length : 'all'} · click a heading to sort
            {can.edit ? ', a cell in a row the team typed in to edit it' : ''}. Doctor Dekho doctors are changed in <Link to="/doctors/unclaimed">Doctors</Link> or in 1HMS;
            Google places in <Link to="/doctors/google">Found on Google</Link>. Google's details are shown for the call only, never saved or downloaded.
          </p>
        )}
      </div>
      )}
    </div>
  );
}
