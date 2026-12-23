import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink } from 'lucide-react';
import { contentPlannerService, plannerError } from './services/contentPlannerService';
import { indiaToday, pillarOf, whenLabel } from './plannerRules';
import type { Consent, ConsentKind, ConsentSave, ConsentStatus, DuePost, Results } from './types';

// Content Planner: what is due today, the month's results, and the consent register (script 61). Facebook and
// Instagram go out through Social → Compose; everything else is posted by hand and its link pasted back on the piece.

const n = (v?: number | null) => (v == null ? '–' : v.toLocaleString('en-IN'));

const copy = async (text: string) => {
  try { await navigator.clipboard.writeText(text); toast.success('Copied. Post it, then paste the link on the piece.'); } catch { toast.error('Could not copy; open the piece and copy the text.'); }
};

/** Today's posts: by hand (copy, post, paste the link) and Facebook or Instagram still to send to Compose. */
export function DueStrip({ onOpen, version }: { onOpen: (contentId: string) => void; version?: number }) {
  const [due, setDue] = useState<DuePost[] | null>(null);
  useEffect(() => {
    let live = true;
    contentPlannerService.due(indiaToday()).then(d => { if (live) setDue(d); }).catch(() => { if (live) setDue([]); });
    return () => { live = false; };
  }, [version]);
  if (!due || due.length === 0) return null;
  return (
    <section className="cp-due" aria-label="Due today">
      <b>Due today{due.some(d => d.overdue) ? ' and overdue' : ''}</b>
      <ul>
        {due.map(d => (
          <li key={d.channelId} className={d.overdue ? 'over' : ''}>
            <span className="cp-due-when">{whenLabel(d.when)}</span>
            <span className="cp-due-what">{d.label} · <button type="button" className="cp-link" onClick={() => onOpen(d.contentId)}>{d.title}</button></span>
            {d.action === 'compose'
              ? <span className="cp-muted cp-small">Send to Compose from the piece</span>
              : d.mainText ? <button type="button" className="cp-btn" onClick={() => copy(d.mainText!)}><Copy size={14} aria-hidden="true" /> Copy text</button> : <span className="cp-muted cp-small">No text yet</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Totals({ title, rows, joined }: { title: string; rows: Results['byPlatform']; joined?: boolean }) {
  return (
    <section className="cp-card" aria-label={title}>
      <h2 className="cp-h2">{title}</h2>
      {rows.length === 0 ? <p className="cp-muted cp-small">Nothing posted yet.</p> : (
        <div className="cp-scroll">
          <table className="cp-table">
            <thead><tr><th scope="col">{title.replace('By ', '')}</th><th scope="col">Posts</th><th scope="col">Views</th><th scope="col">Engagement</th><th scope="col">From doctors</th>{joined && <th scope="col">Doctors joined</th>}</tr></thead>
            <tbody>{rows.map(t => <tr key={t.key}><th scope="row">{t.label}</th><td>{n(t.posts)}</td><td>{n(t.views)}</td><td>{n(t.engagement)}</td><td>{n(t.doctorComments)}</td>{joined && <td>{n(t.joined)}</td>}</tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ResultsView({ month, onMonth, onOpen }: { month: string; onMonth: (m: string) => void; onOpen: (contentId: string) => void }) {
  const [r, setR] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    contentPlannerService.results(month).then(x => { if (live) { setR(x.data); setError(null); } }).catch(e => { if (live) setError(plannerError(e)); });
    return () => { live = false; };
  }, [month]);
  if (error) return <p className="cp-err" role="alert">{error}</p>;
  if (!r) return <p className="cp-muted">Loading…</p>;
  return (
    <div className="cp-stack">
      <div className="cp-row">
        <label className="cp-filter">Month <input type="month" value={month} onChange={e => e.target.value && onMonth(e.target.value)} /></label>
        {r.missing > 0 && <span className="cp-muted cp-small">{r.missing} posted by hand with no numbers yet: open each and type them from the platform.</span>}
      </div>
      <Totals title="By platform" rows={r.byPlatform} joined />
      <div className="cp-two">
        <Totals title="By pillar" rows={r.byPillar} />
        <Totals title="By series" rows={r.bySeries} />
      </div>
      <section className="cp-card" aria-label="Posts">
        <h2 className="cp-h2">Posts</h2>
        {r.posts.length === 0 ? <p className="cp-muted cp-small">Nothing posted this month.</p> : (
          <div className="cp-scroll">
            <table className="cp-table">
              <thead><tr><th scope="col">Piece</th><th scope="col">Platform</th><th scope="col">Views</th><th scope="col">Likes</th><th scope="col">Comments</th><th scope="col">From doctors</th><th scope="col">Numbers</th></tr></thead>
              <tbody>
                {r.posts.map(p => (
                  <tr key={p.channelId}>
                    <th scope="row"><button type="button" className="cp-link" onClick={() => onOpen(p.contentId)}>{p.title}</button>{pillarOf(p.pillar) && <span className="cp-sub">{pillarOf(p.pillar)!.label}</span>}</th>
                    <td>{p.label}{p.postUrl && <> · <a href={p.postUrl} target="_blank" rel="noreferrer">Open <ExternalLink size={12} aria-hidden="true" /></a></>}</td>
                    <td>{n(p.views)}</td><td>{n(p.likes)}</td><td>{n(p.comments)}</td><td>{n(p.doctorComments)}</td>
                    <td className="cp-muted">{p.source === 'social' ? 'From Facebook / Instagram' : p.source === 'typed' ? 'Typed in' : 'Not yet'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

const KINDS: { id: ConsentKind; label: string }[] = [{ id: 'hospital', label: 'Hospital' }, { id: 'centre', label: 'Diagnostic centre' }, { id: 'doctor', label: 'Doctor' }, { id: 'person', label: 'Person' }];
const STATUS: { id: ConsentStatus; label: string }[] = [{ id: 'asked', label: 'Asked' }, { id: 'agreed', label: 'Agreed' }, { id: 'refused', label: 'Refused' }, { id: 'withdrawn', label: 'Withdrawn' }];
const COVERS = ['name', 'logo', 'photos', 'video', 'quote', 'numbers'];
const EMPTY: ConsentSave = { name: '', kind: 'hospital', status: 'asked', covers: ['name'], until: null, notes: '' };

export function ConsentsView() {
  const [list, setList] = useState<Consent[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ConsentSave>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => contentPlannerService.consents().then(r => { setList(r.data); setCanEdit(r.canEdit); setError(null); }).catch(e => setError(plannerError(e)));
  useEffect(() => { void load(); }, []);

  const save = async () => {
    setBusy(true);
    try {
      await contentPlannerService.saveConsent(editing, form);
      toast.success('Saved.');
      setForm(EMPTY);
      setEditing(null);
      await load();
    } catch (e) { toast.error(plannerError(e)); } finally { setBusy(false); }
  };
  const edit = (c: Consent) => {
    setEditing(c.consentId);
    setForm({ name: c.name, otherNames: c.otherNames, kind: c.kind, status: c.status, covers: c.covers, until: c.until ?? null, letterDocId: c.letterDocId ?? null, notes: c.notes ?? '' });
  };

  if (error) return <p className="cp-err" role="alert">{error}</p>;
  if (!list) return <p className="cp-muted">Loading…</p>;
  return (
    <div className="cp-stack">
      <p className="cp-muted cp-small">A hospital, centre or doctor is named in a post only when they agreed in writing, to being named, and the date has not passed. The checks before approval read this register.</p>
      {canEdit && (
        <section className="cp-card" aria-label={editing ? 'Change an entry' : 'Add to the register'}>
          <h2 className="cp-h2">{editing ? 'Change an entry' : 'Add to the register'}</h2>
          <div className="cp-grid4">
            <label className="cp-field">Name as in a post<input value={form.name} maxLength={200} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
            <label className="cp-field">Kind<select value={form.kind} onChange={e => setForm(f => ({ ...f, kind: e.target.value as ConsentKind }))}>{KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
            <label className="cp-field">Status<select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as ConsentStatus }))}>{STATUS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
            <label className="cp-field">Until<input type="date" value={form.until ?? ''} onChange={e => setForm(f => ({ ...f, until: e.target.value || null }))} /></label>
          </div>
          <div className="cp-field">Agreed to
            <div className="cp-row cp-wrap" role="group" aria-label="Agreed to">
              {COVERS.map(c => {
                const on = (form.covers ?? []).includes(c);
                return <label key={c} className="cp-check"><input type="checkbox" checked={on} onChange={() => setForm(f => ({ ...f, covers: on ? (f.covers ?? []).filter(x => x !== c) : [...(f.covers ?? []), c] }))} /> {c}</label>;
              })}
            </div>
          </div>
          <label className="cp-field">Other spellings, comma separated<input value={(form.otherNames ?? []).join(', ')} onChange={e => setForm(f => ({ ...f, otherNames: e.target.value.split(',').map(x => x.trim()).filter(Boolean) }))} /></label>
          <label className="cp-field">Notes (where the signed letter is)<input value={form.notes ?? ''} maxLength={1000} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></label>
          <div className="cp-row">
            <button type="button" className="cp-btn cp-primary" disabled={busy || form.name.trim().length < 3} onClick={save}>{editing ? 'Save' : 'Add'}</button>
            {editing && <button type="button" className="cp-btn" onClick={() => { setEditing(null); setForm(EMPTY); }}>Cancel</button>}
          </div>
        </section>
      )}
      <section className="cp-card" aria-label="Consent register">
        <h2 className="cp-h2">Consent register</h2>
        {list.length === 0 ? <p className="cp-muted cp-small">Empty: no partner may be named in posts yet.</p> : (
          <div className="cp-scroll">
            <table className="cp-table">
              <thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Status</th><th scope="col">Agreed to</th><th scope="col">Until</th><th scope="col">May be named</th>{canEdit && <th scope="col"><span className="cp-sr">Change</span></th>}</tr></thead>
              <tbody>
                {list.map(c => (
                  <tr key={c.consentId}>
                    <th scope="row">{c.name}{c.otherNames.length > 0 && <span className="cp-sub">{c.otherNames.join(', ')}</span>}</th>
                    <td>{KINDS.find(k => k.id === c.kind)?.label}</td><td>{STATUS.find(k => k.id === c.status)?.label}</td>
                    <td>{c.covers.join(', ')}</td><td>{c.until ?? '–'}</td><td>{c.mayName ? 'Yes' : 'No'}</td>
                    {canEdit && <td><button type="button" className="cp-btn" onClick={() => edit(c)}>Change</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
