import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Mail, MessageCircle } from 'lucide-react';
import { websiteError } from '../services/websiteService';
import { Empty } from '../../keywords/components/shared';
import { careersService } from './careersService';
import { STAGES, type CareerApplication, type CareerApplications, type CareerJob, type Stage } from './types';

// Manage Website → Applications (nexeagle.com, careers.applications only): everyone who applied through the site,
// by job and stage. Résumés open from the CMS file store as a blob; nothing is served from a public link.
// Moving someone to "Not a fit" sends them nothing.

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('');
const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const kind = (t: string) => (t === 'application/pdf' ? 'PDF' : 'Word');
const whatsapp = (phone: string) => { const d = phone.replace(/\D/g, ''); return `https://wa.me/${d.length === 10 ? `91${d}` : d}`; };
const linkName = (u: string) => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return h.includes('linkedin') ? 'LinkedIn' : h.includes('github') ? 'GitHub' : h; } catch { return u; } };

export default function ApplicationsTab() {
  const [params, setParams] = useSearchParams();
  const job = params.get('job') ?? '';
  const openId = params.get('id');
  const [stage, setStage] = useState<Stage | ''>('');
  const [search, setSearch] = useState('');
  const [jobs, setJobs] = useState<CareerJob[]>([]);
  const [list, setList] = useState<CareerApplications | null>(null);
  const [one, setOne] = useState<CareerApplication | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [noteText, setNoteText] = useState('');

  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    setParams(p, { replace: true });
  };

  const load = () => careersService.applications({ jobId: job && job !== 'general' ? job : undefined, general: job === 'general', stage, search: search.trim() })
    .then(r => { setList(r); setError(null); }).catch(e => setError(websiteError(e)));

  useEffect(() => { careersService.jobs().then(r => setJobs(r.jobs)).catch(() => undefined); }, []);
  useEffect(() => { const t = setTimeout(() => void load(), search ? 300 : 0); return () => clearTimeout(t); }, [job, stage, search]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!openId) { setOne(null); return; }
    careersService.application(openId).then(a => { setOne(a); setNoteText(''); void load(); }).catch(e => setError(websiteError(e)));
  }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (what: () => Promise<{ data: CareerApplication }>) => {
    setBusy(true);
    try { const r = await what(); setOne(r.data); await load(); setError(null); }
    catch (e) { setError(websiteError(e)); }
    finally { setBusy(false); }
  };

  const openFile = async (which: 'resume' | 'letter') => {
    if (!one) return;
    const w = window.open('', '_blank');
    try {
      const blob = await careersService.file(one.applicationId, which);
      const url = URL.createObjectURL(blob);
      if (w) w.location.href = url; else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) { w?.close(); setError(websiteError(e)); }
  };

  if (error && !list) return <p className="hw-err wa-pad">{error}</p>;
  if (!list) return <p className="hw-muted wa-pad">Loading…</p>;
  const total = STAGES.reduce((n, s) => n + (list.stages[s] ?? 0), 0);

  return (
    <div className="wa-pad gg-split cr-apps">
      <div className="cr-list">
        <label className="wa-field"><span>Job</span>
          <select value={job} onChange={e => setParam('job', e.target.value || null)}>
            <option value="">All jobs and internships</option>
            {jobs.map(j => <option key={j.jobId} value={j.jobId}>{j.title}{j.status !== 'Open' ? ` (${j.status.toLowerCase()})` : ''}</option>)}
            <option value="general">General applications</option>
          </select>
        </label>
        <div className="wa-pills" role="group" aria-label="Filter by stage">
          <button type="button" className={`wa-pill${stage === '' ? ' on' : ''}`} onClick={() => setStage('')}>All<span className="wa-pill-n">{total}</span></button>
          {STAGES.map(s => (
            <button key={s} type="button" className={`wa-pill${stage === s ? ' on' : ''}`} onClick={() => setStage(s)}>{list.stageLabels[s]}<span className="wa-pill-n">{list.stages[s] ?? 0}</span></button>
          ))}
        </div>
        <input className="cr-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, phone, college" aria-label="Search applications" />
        {list.rows.length === 0 ? <Empty>No applications here yet.</Empty> : (
          <ul className="cr-people" aria-label="Applications">
            {list.rows.map(p => (
              <li key={p.applicationId}>
                <button type="button" className={`cr-person${openId === p.applicationId ? ' on' : ''}${p.seen ? '' : ' unseen'}`} onClick={() => setParam('id', p.applicationId)}>
                  <span className="cr-ini" aria-hidden="true">{initials(p.fullName)}</span>
                  <span className="cr-who">
                    <span className="wa-row wa-between"><b>{p.fullName}</b><span className="hw-muted wa-small">{when(p.receivedAt)}</span></span>
                    <span className="hw-muted wa-small">{p.jobTitle}{p.city ? ` · ${p.city}` : ''}</span>
                  </span>
                  <span className={`cr-stage cr-s-${p.stage.toLowerCase()}`}>{p.stageLabel}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <section className="gg-main cr-detail" aria-label="Application">
        {error && <p className="hw-err">{error}</p>}
        {!one ? <Empty>Choose an application to read it.</Empty> : (
          <>
            <p className="hw-muted wa-small">{one.jobTitle} · applied {when(one.receivedAt)}</p>
            <div className="wa-row wa-between gg-wrap">
              <div>
                <h2 className="cr-name">{one.fullName}</h2>
                <p className="hw-muted">{[one.college, one.graduationYear ? `graduating ${one.graduationYear}` : null, one.city].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="wa-row kw-gap6">
                <label className="wa-field cr-stage-pick"><span>Stage</span>
                  <select value={one.stage} disabled={busy} onChange={e => void act(() => careersService.setStage(one.applicationId, e.target.value as Stage))}>
                    {STAGES.map(s => <option key={s} value={s}>{list.stageLabels[s]}</option>)}
                  </select>
                </label>
                <a className="hw-btn" href={`mailto:${one.email}?subject=${encodeURIComponent(`Your application to NexEagle: ${one.jobTitle}`)}`}><Mail size={14} /> Email</a>
                <a className="hw-btn" href={whatsapp(one.phone)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>
              </div>
            </div>

            <dl className="cr-facts">
              <div><dt>Email</dt><dd>{one.email}</dd></div>
              <div><dt>Phone</dt><dd>{one.phone}</dd></div>
              {one.links.length > 0 && <div><dt>Links</dt><dd>{one.links.map((l, i) => <span key={l}>{i > 0 && ' · '}<a href={l} target="_blank" rel="noreferrer noopener">{linkName(l)}</a></span>)}</dd></div>}
              {one.noticePeriod && <div><dt>Can start</dt><dd>{one.noticePeriod}</dd></div>}
            </dl>

            {(one.resume || one.letterFile) && (
              <div className="cr-files">
                {one.resume && (
                  <div className="cr-file"><FileText size={18} /><span><b>{one.resume.name}</b><span className="hw-muted wa-small">Résumé · {kind(one.resume.type)} · {size(one.resume.size)}</span></span>
                    <button type="button" className="hw-btn" onClick={() => void openFile('resume')}>Open</button></div>
                )}
                {one.letterFile && (
                  <div className="cr-file"><FileText size={18} /><span><b>{one.letterFile.name}</b><span className="hw-muted wa-small">Letter · {kind(one.letterFile.type)} · {size(one.letterFile.size)}</span></span>
                    <button type="button" className="hw-btn" onClick={() => void openFile('letter')}>Open</button></div>
                )}
              </div>
            )}

            {one.answers.length > 0 && (
              <>
                <h3 className="wa-h3">Answers</h3>
                <dl className="cr-answers">{one.answers.map(a => <div key={a.label}><dt>{a.label}</dt><dd>{a.value}</dd></div>)}</dl>
              </>
            )}
            {one.letter && (<><h3 className="wa-h3">Motivation letter</h3><p className="cr-letter">{one.letter}</p></>)}

            <h3 className="wa-h3">Team notes</h3>
            {one.notes.length === 0 ? <p className="hw-muted wa-small">No notes yet. Only the team sees them.</p> : (
              <ul className="cr-notes">{one.notes.map(n => <li key={n.noteId}><b>{n.byName}</b><span className="hw-muted wa-small"> · {day(n.createdAt)}</span><p>{n.body}</p></li>)}</ul>
            )}
            <div className="cr-note-add">
              <textarea rows={2} value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Add a note for the team" aria-label="Add a note" />
              <button type="button" className="hw-btn" disabled={busy || !noteText.trim()} onClick={() => void act(() => careersService.addNote(one.applicationId, noteText)).then(() => setNoteText(''))}>Add note</button>
            </div>

            <p className="hw-muted wa-small cr-foot">
              Moving to “Not a fit” does not email the applicant.{' '}
              {one.removeAfter ? `This application will be removed after ${day(one.removeAfter)}, as the privacy policy says.` : 'Applications are removed 12 months after their job closes, as the privacy policy says.'}
            </p>
          </>
        )}
      </section>
    </div>
  );
}
