import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Plus } from 'lucide-react';
import type { WebsiteCan } from '../access';
import { websiteError } from '../services/websiteService';
import { Empty } from '../../keywords/components/shared';
import { careersService } from './careersService';
import { ASK_ROWS, MODES, TYPES, type AskLevel, type CareerJob, type CareerJobs, type CareerJobSave, type CareerQuestion, type JobStatus } from './types';

// Manage Website → Careers (nexeagle.com only): the jobs and internships nexeagle.com/careers shows. Writing needs
// website.edit; putting a job on the site or taking it off needs website.publish. Applications are in their own tab.

const fmt = (iso: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const blank = (): CareerJobSave => ({
  title: '', team: '', jobType: 'Internship', location: '', workMode: 'Remote', experience: '', pay: '', startsText: '', summary: '',
  duties: '', requirements: '', niceToHave: '', skills: '', closesOn: null,
  asks: { resume: 'Required', letter: 'Required', links: 'Optional', education: 'Optional', notice: 'Optional' }, questions: [], notifyEmails: '',
});

const toSave = (j: CareerJob): CareerJobSave => ({
  title: j.title, slug: j.slug, team: j.team ?? '', jobType: j.jobType, location: j.location ?? '', workMode: j.workMode, experience: j.experience ?? '',
  pay: j.pay ?? '', startsText: j.startsText ?? '', summary: j.summary, duties: j.duties ?? '', requirements: j.requirements ?? '',
  niceToHave: j.niceToHave ?? '', skills: j.skills ?? '', closesOn: j.closesOn, asks: { ...j.asks }, questions: j.questions.map(q => ({ ...q })),
  notifyEmails: j.notifyEmails ?? '', sortOrder: j.sortOrder,
});

export default function CareersTab({ can }: { can: WebsiteCan }) {
  const [data, setData] = useState<(CareerJobs & { canSeeApplications: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<CareerJob | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = () => careersService.jobs().then(r => { setData(r); setError(null); }).catch(e => setError(websiteError(e)));
  useEffect(() => { void load(); }, []);

  const setStatus = async (j: CareerJob, status: JobStatus) => {
    setBusy(true); setNote(null);
    try { const r = await careersService.setStatus(j.jobId, status); setNote(`${j.title}: ${r.message}`); await load(); }
    catch (e) { setError(websiteError(e)); }
    finally { setBusy(false); }
  };

  if (editing) {
    return <JobEditor job={editing === 'new' ? null : editing} can={can} onDone={(msg) => { setEditing(null); if (msg) setNote(msg); void load(); }} />;
  }
  if (error && !data) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;

  return (
    <div className="wa-pad">
      <div className="wa-row wa-between gg-wrap cr-head">
        <div>
          <h2 className="wa-h3">Jobs and internships</h2>
          <p className="hw-muted wa-small">What is open here is what nexeagle.com/careers shows. Closing a job takes it off the site at once; its applications stay.</p>
        </div>
        <div className="wa-row kw-gap6">
          <a className="hw-btn" href="https://nexeagle.com/careers" target="_blank" rel="noreferrer">Open nexeagle.com/careers <ExternalLink size={13} /></a>
          {can.edit && <button type="button" className="hw-btn hw-btn-primary" onClick={() => setEditing('new')}><Plus size={14} /> New job or internship</button>}
        </div>
      </div>

      <div className="cr-stats">
        <div className="cr-stat"><span>Open on the site</span><b>{data.openOnSite}</b></div>
        <div className="cr-stat"><span>Drafts</span><b>{data.drafts}</b></div>
        <div className="cr-stat"><span>Applications this month</span><b>{data.applicationsThisMonth}</b></div>
        <div className="cr-stat"><span>Waiting for a first look</span><b>{data.waitingForFirstLook}</b></div>
      </div>
      {!data.filesConfigured && <p className="hw-err wa-small">The CMS file store is not set up, so the site's form cannot take résumés. Set Storage__Minio__… on the API.</p>}
      {note && <p className="hw-ok wa-small" role="status">{note}</p>}
      {error && <p className="hw-err wa-small">{error}</p>}

      {data.jobs.length === 0 ? <Empty>No jobs yet. Write the first one.</Empty> : (
        <div className="ws-table-wrap">
          <table className="ws-table cr-table" aria-label="Jobs and internships">
            <thead><tr><th>Role</th><th>Type</th><th>Where</th><th>Status</th><th>Applications</th><th>Closes</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {data.jobs.map(j => (
                <tr key={j.jobId}>
                  <th scope="row"><span className="cr-role">{j.title}</span>{j.team && <span className="hw-muted wa-small"> · {j.team}</span>}</th>
                  <td>{j.jobTypeLabel}</td>
                  <td>{[j.location, j.workModeLabel].filter(Boolean).join(' · ')}</td>
                  <td><span className={`cr-status cr-${j.pastClosingDate ? 'late' : j.status.toLowerCase()}`}>{j.pastClosingDate ? 'Past closing date' : j.status === 'Open' ? 'Open' : j.status}</span></td>
                  <td>
                    {data.canSeeApplications && j.applications > 0
                      ? <Link to={`/website/applications?job=${j.jobId}`}>{j.applications}</Link> : j.applications}
                    {j.newApplications > 0 && <span className="wa-pill-n">{j.newApplications} new</span>}
                  </td>
                  <td>{fmt(j.closesOn) || <span className="hw-muted">No date</span>}</td>
                  <td className="cr-actions">
                    <button type="button" className="ws-linkbtn" onClick={() => setEditing(j)}>{can.edit ? 'Edit' : 'View'}</button>
                    {can.publish && j.status !== 'Open' && !j.pastClosingDate && <button type="button" className="ws-linkbtn" disabled={busy} onClick={() => setStatus(j, 'Open')}>{j.status === 'Closed' ? 'Reopen' : 'Publish'}</button>}
                    {can.publish && j.status === 'Open' && <button type="button" className="ws-linkbtn" disabled={busy} onClick={() => setStatus(j, 'Closed')}>Close</button>}
                    {j.status === 'Open' && !j.pastClosingDate && <a className="ws-linkbtn" href={j.pageUrl} target="_blank" rel="noreferrer">See page</a>}
                  </td>
                </tr>
              ))}
              {data.generalApplications > 0 && (
                <tr className="cr-general">
                  <th scope="row">General applications<span className="hw-muted wa-small"> · sent without a role</span></th>
                  <td colSpan={3} className="hw-muted wa-small">From the form at the foot of the careers page</td>
                  <td>{data.canSeeApplications ? <Link to="/website/applications?job=general">{data.generalApplications}</Link> : data.generalApplications}</td>
                  <td colSpan={2} />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {!can.publish && <p className="hw-muted wa-small">Your role can write jobs; someone with website.publish puts them on the site.</p>}
    </div>
  );
}

function Lines({ label, hint, value, onChange, rows = 4 }: { label: string; hint?: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <label className="wa-field"><span>{label}{hint && <em className="hw-muted"> ({hint})</em>}</span>
      <textarea rows={rows} value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

function JobEditor({ job, can, onDone }: { job: CareerJob | null; can: WebsiteCan; onDone: (msg?: string) => void }) {
  const [f, setF] = useState<CareerJobSave>(job ? toSave(job) : blank());
  const [saved, setSaved] = useState<CareerJob | null>(job);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [skill, setSkill] = useState('');
  const set = <K extends keyof CareerJobSave>(k: K, v: CareerJobSave[K]) => setF(p => ({ ...p, [k]: v }));
  const skills = useMemo(() => (f.skills ?? '').split(',').map(s => s.trim()).filter(Boolean), [f.skills]);
  const readOnly = !can.edit;
  const published = Boolean(saved?.publishedAt);

  const save = async (): Promise<CareerJob | null> => {
    setBusy(true); setError(null); setNote(null);
    try {
      const body = { ...f, closesOn: f.closesOn || null, slug: published ? saved!.slug : (f.slug || null) };
      const r = saved ? await careersService.update(saved.jobId, body) : await careersService.create(body);
      setSaved(r.data); setF(toSave(r.data)); setNote(r.message);
      return r.data;
    } catch (e) { setError(websiteError(e)); return null; }
    finally { setBusy(false); }
  };

  const saveAnd = async (status: JobStatus) => {
    const j = await save();
    if (!j) return;
    setBusy(true);
    try { const r = await careersService.setStatus(j.jobId, status); onDone(`${j.title}: ${r.message}`); }
    catch (e) { setError(websiteError(e)); }
    finally { setBusy(false); }
  };

  const addSkill = () => { const s = skill.trim(); if (s && !skills.includes(s)) set('skills', [...skills, s].join(', ')); setSkill(''); };
  const setAsk = (k: keyof CareerJobSave['asks'], v: AskLevel) => set('asks', { ...f.asks, [k]: v });
  const setQ = (i: number, q: Partial<CareerQuestion>) => set('questions', f.questions.map((x, n) => (n === i ? { ...x, ...q } : x)));

  const where = [f.workMode === 'OnSite' ? f.location : f.location ? `${MODES.find(m => m.id === f.workMode)?.label} · ${f.location}` : MODES.find(m => m.id === f.workMode)?.label, f.experience, f.closesOn ? `closes ${fmt(f.closesOn)}` : '']
    .filter(Boolean).join(' · ');
  const checks = [
    { ok: Boolean(f.title && f.summary), text: 'Title, summary and type' },
    { ok: Boolean(f.location || f.workMode === 'Remote'), text: f.workMode === 'Remote' ? 'Where, and remote work' : 'Where the job is' },
    { ok: Boolean(f.closesOn), text: f.closesOn ? 'Closing date' : 'No closing date (Google may show it longer)' },
    { ok: Boolean(f.pay), text: f.pay ? 'Stipend or salary' : 'Stipend or salary not given (optional)' },
  ];

  return (
    <div className="wa-pad">
      <div className="wa-row wa-between gg-wrap cr-head">
        <div>
          <button type="button" className="ws-linkbtn" onClick={() => onDone()}><ArrowLeft size={13} /> Careers</button>
          <h2 className="wa-h3">{saved ? saved.title : 'New job or internship'}</h2>
          {saved && (
            <p className="hw-muted wa-small">
              {saved.status === 'Open' ? `Open on nexeagle.com/careers/${saved.slug}` : saved.status === 'Closed' ? 'Closed: not on the site' : 'Draft: not on the site yet'}
              {' · '}last changed by {saved.updatedByName}, {fmt(saved.updatedAt)}
            </p>
          )}
        </div>
        <div className="wa-row kw-gap6 gg-wrap">
          {saved?.status === 'Open' && <a className="hw-btn" href={saved.pageUrl} target="_blank" rel="noreferrer">See on the site <ExternalLink size={13} /></a>}
          {can.publish && saved?.status === 'Open' && <button type="button" className="hw-btn" disabled={busy} onClick={() => saveAnd('Closed')}>Close job</button>}
          {can.edit && <button type="button" className={`hw-btn${can.publish ? '' : ' hw-btn-primary'}`} disabled={busy || !f.title.trim() || !f.summary.trim()} onClick={() => void save()}>{saved?.status === 'Open' ? 'Save' : 'Save draft'}</button>}
          {can.publish && <button type="button" className="hw-btn hw-btn-primary" disabled={busy || !f.title.trim() || !f.summary.trim()} onClick={() => saveAnd('Open')}>{saved?.status === 'Open' ? 'Publish changes' : 'Publish'}</button>}
        </div>
      </div>
      {error && <p className="hw-err">{error}</p>}
      {note && <p className="hw-ok wa-small" role="status">{note}</p>}

      <div className="gg-split">
        <fieldset className="gg-main kw-fs cr-form" disabled={readOnly || busy}>
          <h3 className="wa-h3">The role</h3>
          <label className="wa-field"><span>Title</span><input value={f.title} onChange={e => set('title', e.target.value)} placeholder="AI/ML Marketing Intern" /></label>
          {!published && (
            <label className="wa-field"><span>Web address <em className="hw-muted">(made from the title if left empty; fixed once published)</em></span>
              <div className="cr-slug"><span className="hw-muted">nexeagle.com/careers/</span><input value={f.slug ?? ''} onChange={e => set('slug', e.target.value)} /></div>
            </label>
          )}
          <div className="cr-grid">
            <label className="wa-field"><span>Type</span>
              <select value={f.jobType} onChange={e => set('jobType', e.target.value as CareerJobSave['jobType'])}>{TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
            </label>
            <label className="wa-field"><span>Team</span><input value={f.team ?? ''} onChange={e => set('team', e.target.value)} placeholder="Growth" list="cr-teams" /></label>
            <datalist id="cr-teams"><option value="Engineering" /><option value="Growth" /><option value="Operations" /><option value="Research" /></datalist>
            <label className="wa-field"><span>Where</span><input value={f.location ?? ''} onChange={e => set('location', e.target.value)} placeholder="Kolkata" /></label>
            <label className="wa-field"><span>Way of working</span>
              <select value={f.workMode} onChange={e => set('workMode', e.target.value as CareerJobSave['workMode'])}>{MODES.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
            </label>
            <label className="wa-field"><span>Duration or experience</span><input value={f.experience ?? ''} onChange={e => set('experience', e.target.value)} placeholder="6 months" /></label>
            <label className="wa-field"><span>Stipend or salary <em className="hw-muted">(shown only if filled)</em></span><input value={f.pay ?? ''} onChange={e => set('pay', e.target.value)} /></label>
            <label className="wa-field"><span>Applications close</span><input type="date" value={f.closesOn ?? ''} onChange={e => set('closesOn', e.target.value || null)} /></label>
            <label className="wa-field"><span>Starts</span><input value={f.startsText ?? ''} onChange={e => set('startsText', e.target.value)} placeholder="January 2027" /></label>
          </div>

          <h3 className="wa-h3">What the page says</h3>
          <Lines label="Short summary" hint="shown in the list and on Google" rows={2} value={f.summary} onChange={v => set('summary', v)} />
          <Lines label="What you'll do" hint="one point per line" value={f.duties ?? ''} onChange={v => set('duties', v)} />
          <Lines label="What we look for" hint="one point per line" value={f.requirements ?? ''} onChange={v => set('requirements', v)} />
          <Lines label="Nice to have" hint="optional, one point per line" rows={3} value={f.niceToHave ?? ''} onChange={v => set('niceToHave', v)} />
          <div className="wa-field"><span>Skills <em className="hw-muted">(tags)</em></span>
            <div className="cr-tags">
              {skills.map(s => (
                <span key={s} className="wa-chip">{s}{!readOnly && <button type="button" className="cr-x" aria-label={`Remove ${s}`} onClick={() => set('skills', skills.filter(x => x !== s).join(', '))}>×</button>}</span>
              ))}
              <input value={skill} onChange={e => setSkill(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addSkill(); } }} onBlur={addSkill} placeholder="Add a skill…" aria-label="Add a skill" />
            </div>
          </div>

          <h3 className="wa-h3">What applicants send</h3>
          <p className="hw-muted wa-small">Name, email, phone and city are always asked. Choose the rest for this job.</p>
          <ul className="cr-asks">
            {ASK_ROWS.map(a => (
              <li key={a.key}>
                <span><b>{a.name}</b><span className="hw-muted wa-small"> · {a.help}</span></span>
                <span className="sc-seg" role="group" aria-label={a.name}>
                  {(['Required', 'Optional', 'Off'] as AskLevel[]).map(l => (
                    <button key={l} type="button" className={f.asks[a.key] === l ? 'on' : ''} aria-pressed={f.asks[a.key] === l} onClick={() => setAsk(a.key, l)}>{l}</button>
                  ))}
                </span>
              </li>
            ))}
            {f.questions.map((q, i) => (
              <li key={i}>
                <input className="cr-q" value={q.label} onChange={e => setQ(i, { label: e.target.value })} placeholder="Your question" aria-label={`Question ${i + 1}`} />
                <span className="wa-row kw-gap6">
                  <label className="wa-small"><input type="checkbox" checked={q.required} onChange={e => setQ(i, { required: e.target.checked })} /> Required</label>
                  <button type="button" className="ws-linkbtn" onClick={() => set('questions', f.questions.filter((_, n) => n !== i))}>Remove</button>
                </span>
              </li>
            ))}
          </ul>
          {f.questions.length < 6 && <button type="button" className="ws-linkbtn" onClick={() => set('questions', [...f.questions, { id: '', label: '', required: false }])}>+ Add a question for this job</button>}
        </fieldset>

        <aside className="gg-detail cr-side">
          <div className="wa-chart-card">
            <h3 className="wa-h3">On the site</h3>
            <div className="cr-preview">
              <span className="cr-eyebrow">{[f.team, TYPES.find(t => t.id === f.jobType)?.label].filter(Boolean).join(' · ')}</span>
              <b>{f.title || 'Title'}</b>
              <span className="hw-muted wa-small">{where}</span>
              <p>{f.summary || 'The short summary shows here.'}</p>
            </div>
          </div>
          <div className="wa-chart-card">
            <h3 className="wa-h3">Google for Jobs</h3>
            <p className="hw-muted wa-small">The page tells Google it is a job, so it can show in job search.</p>
            <ul className="cr-checks">{checks.map(c => <li key={c.text} className={c.ok ? 'ok' : ''}>{c.ok ? '✓' : '○'} {c.text}</li>)}</ul>
          </div>
          <div className="wa-chart-card">
            <h3 className="wa-h3">Who hears about new applications</h3>
            <label className="wa-field"><span>Email addresses <em className="hw-muted">(comma between them)</em></span>
              <input value={f.notifyEmails ?? ''} disabled={readOnly || busy} onChange={e => set('notifyEmails', e.target.value)} placeholder="info@nexeagle.com" />
            </label>
            <p className="hw-muted wa-small">Each gets an email with the applicant's name and a link to the application here. Contact details and résumés stay in the CMS.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
