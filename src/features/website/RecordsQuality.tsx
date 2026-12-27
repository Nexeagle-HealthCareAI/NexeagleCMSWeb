import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileText, Phone, RefreshCw } from 'lucide-react';
import { adminService, type Assignee } from '../admin/services/adminService';
import { websiteError } from './services/websiteService';
import { KIND_LABELS, recordsQuality, type CallOutcome, type RecordArea, type RecordCallList, type RecordCallSave, type RecordQuality, type RecordQualityRow } from './recordsQuality';

// Doctor records → Quality (MARKETING-11): what in the sheet needs a call, area by area, and each area's call list for
// the person who calls there. A row changes only when the clinic confirms it on the call. Nothing comes from Google,
// JustDial, Practo or any other directory.

const OUTCOMES: { id: CallOutcome; label: string }[] = [
  { id: 'confirmed', label: 'Clinic confirmed' }, { id: 'not-reached', label: 'Not reached' },
  { id: 'wrong-number', label: 'Wrong number' }, { id: 'not-interested', label: 'Not interested' },
];
/** The detail a finding asks for, so the call form shows only those boxes. */
const FIELD_FOR: Record<string, { key: keyof RecordCallSave; label: string }[]> = {
  spelling: [{ key: 'town', label: 'Town' }], 'pin-format': [{ key: 'pincode', label: 'PIN code' }], 'pin-area': [{ key: 'pincode', label: 'PIN code' }, { key: 'town', label: 'Town' }],
  'no-phone': [{ key: 'phone', label: 'Phone' }], 'bad-phone': [{ key: 'phone', label: 'Phone' }], 'shared-phone': [{ key: 'phone', label: 'Phone' }],
  'no-degree': [{ key: 'qualifications', label: 'Degrees' }], 'no-speciality': [{ key: 'speciality', label: 'Speciality' }], 'no-address': [{ key: 'address', label: 'Address' }],
};
const csv = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);

export default function RecordsQuality({ canEdit }: { canEdit: boolean }) {
  const [area, setArea] = useState('');
  const [q, setQ] = useState<RecordQuality | null>(null);
  const [list, setList] = useState<RecordCallList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [users, setUsers] = useState<Assignee[]>([]);

  const load = useCallback(async () => {
    try {
      const [quality, calls] = await Promise.all([recordsQuality.quality(area || undefined), area ? recordsQuality.callList(area) : Promise.resolve(null)]);
      setQ(quality);
      setList(calls);
      setError(null);
    } catch (e) {
      setError(websiteError(e));
    }
  }, [area]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (canEdit) adminService.getAssignees().then(setUsers).catch(() => { /* caller shows as text */ }); }, [canEdit]);

  const act = async <T,>(job: () => Promise<{ data: T; message?: string }>) => {
    setBusy(true);
    try {
      const r = await job();
      toast.success(r.message ?? 'Saved.');
      await load();
      return true;
    } catch (e) {
      toast.error(websiteError(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (error) return <p className="hw-err" role="alert">{error}</p>;
  if (!q) return <p className="hw-muted">Checking the sheet…</p>;

  return (
    <div className="rq">
      <div className="hw-bar wa-bar wa-flush">
        <select aria-label="Area" value={area} onChange={e => setArea(e.target.value)}>
          <option value="">Area: all</option>
          {q.areas.map(a => <option key={a.areaId} value={a.name}>{a.name}</option>)}
        </select>
        <span className="hw-muted wa-small">{q.rows} rows checked (Google places left out), {q.withFindings} with something to check, {q.noArea} in no known area.</span>
        {canEdit && <button className="hw-btn" disabled={busy} onClick={() => act(recordsQuality.toDocs)}><FileText size={14} /> Save this week's call lists to Docs</button>}
        <button className="hw-btn" onClick={() => void load()} aria-label="Check again"><RefreshCw size={14} /></button>
      </div>

      <section aria-label="Areas">
        <h2 className="rq-h2">Areas</h2>
        <table className="dr-sheet rq-sheet rq-areas">
          <thead><tr><th>Area</th><th className="num">Rows</th><th className="num">To check</th><th className="num">To call</th><th>Caller</th><th>PIN code starts</th><th>Towns inside</th></tr></thead>
          <tbody>{q.areas.map(a => <AreaRow key={a.areaId} a={a} users={users} canEdit={canEdit} busy={busy} act={act} onPick={() => setArea(a.name)} />)}</tbody>
        </table>
      </section>

      {list && (
        <section aria-label={`Call list for ${list.area}`}>
          <h2 className="rq-h2"><Phone size={16} aria-hidden /> Call list: {list.area}{list.caller ? `, for ${list.caller}` : ''}</h2>
          {list.rows.length === 0 ? <p className="hw-muted">Nobody to call here this week.</p> : (
            <ul className="rq-calls">{list.rows.map(r => <CallRow key={r.id} r={r} canEdit={canEdit} busy={busy} act={act} />)}</ul>
          )}
          {list.noPhone > 0 && <p className="hw-muted wa-small">{list.noPhone} more with something to check but no phone: ask at the clinic on a visit.</p>}
        </section>
      )}

      {q.duplicates.length > 0 && (
        <section aria-label="Likely duplicates">
          <h2 className="rq-h2">Likely duplicates ({q.duplicates.length})</h2>
          <ul className="rq-list">{q.duplicates.map(p => (
            <li key={`${p.a.id}|${p.b.id}`}>
              <span><b>{p.a.name}</b> ({p.a.sourceLabel}, {p.a.phone ?? 'no phone'}) and <b>{p.b.name}</b> ({p.b.sourceLabel}, {p.b.phone ?? 'no phone'}): {p.why}.</span>
              {canEdit && <span className="wa-row">
                <button className="hw-btn" disabled={busy} onClick={() => act(() => recordsQuality.pair(p.a.id, p.b.id, 'different'))}>Different people</button>
                {p.b.editable && <button className="hw-btn" disabled={busy} onClick={() => act(() => recordsQuality.pair(p.a.id, p.b.id, 'same', p.a.id))}>Same: keep {p.a.name}</button>}
                {p.a.editable && <button className="hw-btn" disabled={busy} onClick={() => act(() => recordsQuality.pair(p.a.id, p.b.id, 'same', p.b.id))}>Same: keep {p.b.name}</button>}
              </span>}
            </li>
          ))}</ul>
        </section>
      )}

      {q.spellings.length > 0 && (
        <section aria-label="Town spellings">
          <h2 className="rq-h2">Towns spelt another way</h2>
          <ul className="rq-list">{q.spellings.map(s => (
            <li key={`${s.area}|${s.written}`}>
              <span>"{s.written}" for <b>{s.town}</b> ({s.area}): {s.rows} row{s.rows === 1 ? '' : 's'}{s.fixable < s.rows ? `, ${s.rows - s.fixable} on Doctor Dekho (fix where they live)` : ''}.</span>
              {canEdit && s.fixable > 0 && <button className="hw-btn" disabled={busy} onClick={() => act(() => recordsQuality.fixSpelling(s.area, s.written))}>Write {s.fixable} as {s.town}</button>}
            </li>
          ))}</ul>
        </section>
      )}

      <section aria-label="Everything to check">
        <h2 className="rq-h2">Everything to check{area ? ` in ${area}` : ''}</h2>
        <p className="hw-muted wa-small">{Object.entries(q.byKind).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${KIND_LABELS[k] ?? k} ${v}`).join(' · ')}</p>
        {q.findings.length === 0 ? <p className="hw-muted">Nothing to check.</p> : (
          <table className="dr-sheet rq-sheet">
            <thead><tr><th>Doctor or clinic</th><th>Area</th><th>Phone</th><th>To check</th></tr></thead>
            <tbody>{q.findings.slice(0, 300).map(r => (
              <tr key={r.id}><td>{r.name}<div className="hw-muted wa-small">{r.sourceLabel}</div></td><td>{r.area ?? '-'}</td><td>{r.phone ?? '-'}</td>
                <td>{r.findings.map(f => f.text).join(' ')}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}

type Act = <T>(job: () => Promise<{ data: T; message?: string }>) => Promise<boolean>;

function AreaRow({ a, users, canEdit, busy, act, onPick }: { a: RecordArea; users: Assignee[]; canEdit: boolean; busy: boolean; act: Act; onPick: () => void }) {
  const [edit, setEdit] = useState(false);
  const [pins, setPins] = useState(a.pinPrefixes.join(', '));
  const [places, setPlaces] = useState(a.places.join(', '));
  return (
    <tr>
      <td><button type="button" className="rq-link" onClick={onPick}>{a.name}</button><div className="hw-muted wa-small">{a.state}</div></td>
      <td className="num">{a.rows}</td><td className="num">{a.withFindings}</td><td className="num">{a.toCall}</td>
      <td>{canEdit ? (
        <select aria-label={`Caller for ${a.name}`} value={a.callerUserId ?? ''} disabled={busy}
          onChange={e => act(() => recordsQuality.saveArea(a.areaId, e.target.value ? { callerUserId: e.target.value } : { clearCaller: true }))}>
          <option value="">Nobody</option>
          {a.callerUserId && !users.some(u => u.userId === a.callerUserId) && <option value={a.callerUserId}>{a.caller}</option>}
          {users.map(u => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
        </select>
      ) : a.caller ?? 'Nobody'}</td>
      {edit ? (
        <td colSpan={2}>
          <label className="rq-field">PIN code starts<input value={pins} onChange={e => setPins(e.target.value)} /></label>
          {!a.isRestOfState && <label className="rq-field">Towns inside<input value={places} onChange={e => setPlaces(e.target.value)} /></label>}
          <span className="wa-row">
            <button className="hw-btn hw-btn-primary" disabled={busy} onClick={async () => {
              if (await act(() => recordsQuality.saveArea(a.areaId, { pinPrefixes: csv(pins), ...(a.isRestOfState ? {} : { places: csv(places) }) }))) setEdit(false);
            }}>Save</button>
            <button className="hw-btn" onClick={() => setEdit(false)}>Cancel</button>
          </span>
        </td>
      ) : (
        <>
          <td>{a.pinPrefixes.join(', ')}</td>
          <td>{a.isRestOfState ? 'Every other town in the state' : a.places.join(', ')}
            {canEdit && <button type="button" className="rq-link" onClick={() => setEdit(true)}> Change</button>}</td>
        </>
      )}
    </tr>
  );
}

function CallRow({ r, canEdit, busy, act }: { r: RecordQualityRow; canEdit: boolean; busy: boolean; act: Act }) {
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<CallOutcome>('confirmed');
  const [form, setForm] = useState<RecordCallSave>({ outcome: 'confirmed' });
  const fields = Array.from(new Map(r.findings.flatMap(f => FIELD_FOR[f.kind] ?? []).map(x => [x.key, x])).values());
  return (
    <li>
      <div className="rq-call-head">
        <span><b>{r.name}</b>{r.clinic ? `, ${r.clinic}` : ''} · <a href={`tel:${r.phone}`}>{r.phone}</a> · {r.town ?? r.area}</span>
        {r.lastCall && <span className="hw-muted wa-small">Last call: {r.lastCall}{r.notReached ? ` (${r.notReached} not reached)` : ''}</span>}
      </div>
      <ul className="rq-asks">{Array.from(new Set(r.findings.map(f => f.question))).map(x => <li key={x}>{x}</li>)}</ul>
      {canEdit && !open && <button className="hw-btn" onClick={() => setOpen(true)}>Log the call</button>}
      {open && (
        <div className="rq-form">
          <label className="rq-field">How it went
            <select value={outcome} onChange={e => { const o = e.target.value as CallOutcome; setOutcome(o); setForm(f => ({ outcome: o, note: f.note })); }}>
              {OUTCOMES.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
          {outcome === 'confirmed' && r.editable && fields.map(x => (
            <label key={x.key} className="rq-field">{x.label} (as the clinic said)
              <input value={(form[x.key] as string | undefined) ?? ''} onChange={e => setForm(f => ({ ...f, [x.key]: e.target.value }))} />
            </label>
          ))}
          {outcome === 'confirmed' && !r.editable && <p className="hw-muted wa-small">This doctor is on Doctor Dekho: change the details in Unclaimed doctors or 1HMS. The call is still logged.</p>}
          <label className="rq-field">Note<input value={form.note ?? ''} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} /></label>
          <span className="wa-row">
            <button className="hw-btn hw-btn-primary" disabled={busy} onClick={async () => { if (await act(() => recordsQuality.logCall(r.id, form))) setOpen(false); }}>Save</button>
            <button className="hw-btn" onClick={() => setOpen(false)}>Cancel</button>
          </span>
        </div>
      )}
    </li>
  );
}
