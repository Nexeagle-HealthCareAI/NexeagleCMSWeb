import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Building2, CalendarClock, Link2, MessageCircle, Phone, StickyNote } from 'lucide-react';
import { leadsService, leadsError, type DemoOutcome, type LeadDetail } from './leadsService';
import { FUNNEL_STAGES, LOST_REASONS, normalizeStage } from './leadStages';
import { StageChip } from './StageChip';
import { when } from './leadFormat';
import { adminService, type Assignee } from '../admin/services/adminService';
import { getHospitals, type Hospital } from '../dashboard/services/hospitalService';
import { getRadHospitals, type RadHospitalItem } from '../radCenters/services/radHospitalsService';
import './leads.css';

// One lead (MARKETING-34): where it came from, everything that happened (messages, calls, stage moves), and what the
// team can do: move the stage, set the next step or demo, say how a demo went, log a call, visit or note, give it an
// owner, and link it to the 1HMS hospital, Doctor Dekho doctor or 1Rad centre it became.

/** A datetime-local value in India time, from UTC ISO. */
const toLocal = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 16) : '');
/** UTC ISO from a datetime-local value typed in India time. */
const fromLocal = (v: string) => (v ? new Date(new Date(`${v}:00Z`).getTime() - 5.5 * 3600000).toISOString() : null);

export default function LeadPage() {
  const { id = '' } = useParams();
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [users, setUsers] = useState<Assignee[]>([]);

  const load = useCallback(() => {
    leadsService.get(id).then(r => { setLead(r.data); setCanEdit(r.canEdit); setError(null); }).catch(e => setError(leadsError(e)));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => { adminService.getAssignees().then(setUsers).catch(() => { /* owner shows as text */ }); }, []);

  const act = async (job: () => Promise<{ data: LeadDetail; message?: string }>) => {
    setBusy(true);
    try {
      const r = await job();
      setLead(r.data);
      toast.success(r.message ?? 'Saved.');
      return true;
    } catch (e) {
      toast.error(leadsError(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="lp"><BackLink /><p className="lp-error" role="alert">{error}</p></div>;
  if (!lead) return <div className="lp"><BackLink /><p className="lp-muted">Loading…</p></div>;

  const stage = normalizeStage(lead.stage);
  const demoPassed = stage === 'Demo booked' && lead.demoAt && new Date(lead.demoAt).getTime() < Date.now();

  return (
    <div className="lp lp-leadpage">
      <BackLink />
      <header className="lp-head">
        <div>
          <h1><Building2 size={22} aria-hidden /> {lead.name}</h1>
          <p>
            <StageChip stage={stage} /> {lead.daysInStage} days in this stage
            {[lead.kind, lead.town, lead.beds ? `${lead.beds} beds` : null, lead.products.join(', ') || null].filter(Boolean).map(x => <span key={x} className="lp-dot">{x}</span>)}
          </p>
          {stage === 'Lost' && lead.lostReason && <p className="lp-muted">Lost: {lead.lostReason}</p>}
        </div>
        <div className="lp-contact">
          {lead.contactName && <span>{lead.contactName}</span>}
          {lead.phone && <a href={`tel:${lead.phone}`}><Phone size={14} aria-hidden /> {lead.phone}</a>}
          {lead.email && <a href={`mailto:${lead.email}`}>{lead.email}</a>}
        </div>
      </header>

      {demoPassed && canEdit && <DemoCheck lead={lead} busy={busy} act={act} />}

      <div className="lp-leadgrid">
        <div>
          {canEdit && <StageMover lead={lead} busy={busy} act={act} />}
          {canEdit && <LogBox id={lead.leadId} busy={busy} act={act} />}
          <section className="lp-card">
            <h2>What happened</h2>
            {lead.timeline.length === 0 ? <p className="lp-muted">Nothing yet.</p> : (
              <ol className="lp-timeline">
                {lead.timeline.map((t, i) => (
                  <li key={`${t.at}-${i}`} className={`k-${t.kind}`}>
                    <time>{when(t.at)}</time>
                    <div><strong>{t.title}</strong>{t.channelLabel && <span className="lp-muted"> · {t.channelLabel}</span>}{t.detail && <p>{t.detail}</p>}</div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside>
          <NextStep key={`${lead.nextStep}|${lead.nextStepAt}|${lead.demoAt}`} lead={lead} canEdit={canEdit} busy={busy} act={act} users={users} />
          <section className="lp-card">
            <h2>Where they came from</h2>
            <dl className="lp-dl">
              <dt>Found us</dt><dd>{lead.firstTouch ? <>{lead.firstTouch.label}{lead.firstTouch.detail && <div className="lp-note">{lead.firstTouch.detail}</div>}<div className="lp-note">{when(lead.firstTouch.at)}</div></> : '-'}
                {canEdit && <CameFrom lead={lead} busy={busy} act={act} />}</dd>
              <dt>Last made them act</dt><dd>{lead.lastTouch ? <>{lead.lastTouch.label}{lead.lastTouch.detail && <div className="lp-note">{lead.lastTouch.detail}</div>}<div className="lp-note">{when(lead.lastTouch.at)}</div></> : '-'}</dd>
              <dt>Last contact</dt><dd>{lead.lastContactAt ? when(lead.lastContactAt) : '-'}{lead.goneQuiet && <span className="lp-flag">Gone quiet</span>}</dd>
            </dl>
            {lead.chats.length > 0 && (
              <div className="lp-chats">
                {lead.chats.map(c => {
                  const [kind, cid] = c.split(':');
                  return <Link key={c} to={kind === 'whatsapp' ? `/whatsapp/inbox?chat=${cid}` : `/social/inbox?open=${cid}`}><MessageCircle size={14} aria-hidden /> Open the {kind === 'whatsapp' ? 'WhatsApp' : 'Facebook or Instagram'} chat</Link>;
                })}
              </div>
            )}
          </section>
          <WhatTheyWant key={`${lead.kind}|${lead.products.join(',')}`} lead={lead} canEdit={canEdit} busy={busy} act={act} />
          <LinkBox lead={lead} canEdit={canEdit} busy={busy} act={act} />
        </aside>
      </div>
    </div>
  );
}

function BackLink() {
  return <Link className="lp-back" to="/marketing/leads/board"><ArrowLeft size={16} aria-hidden /> Leads</Link>;
}

type Act = (job: () => Promise<{ data: LeadDetail; message?: string }>) => Promise<boolean>;
interface Part { lead: LeadDetail; busy: boolean; act: Act }

/** Where a lead came from, set by hand: mostly for leads added before the CMS tracked it, which show as Other. */
function CameFrom({ lead, busy, act }: Part) {
  const [open, setOpen] = useState(false);
  const [channels, setChannels] = useState<{ key: string; label: string }[]>([]);
  useEffect(() => { if (open && channels.length === 0) leadsService.meta().then(r => setChannels(r.data.channels)).catch(() => setChannels([])); }, [open, channels.length]);
  if (!open) return <div><button className="lp-link" onClick={() => setOpen(true)}>Change where they came from</button></div>;
  return (
    <label className="lp-form">Came from
      <select defaultValue="" disabled={busy || channels.length === 0}
        onChange={async e => { if (e.target.value && await act(() => leadsService.next(lead.leadId, { channel: e.target.value }))) setOpen(false); }}>
        <option value="" disabled>{channels.length ? 'Pick a channel' : 'Loading…'}</option>
        {channels.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
      </select>
    </label>
  );
}

/** What kind of place the lead is and which products they want (1HMS, 1Rad, Doctor Dekho, NexMarket), set by hand. */
function WhatTheyWant({ lead, canEdit, busy, act }: Part & { canEdit: boolean }) {
  const [meta, setMeta] = useState<{ kinds: string[]; products: string[] } | null>(null);
  const [kind, setKind] = useState(lead.kind ?? '');
  const [products, setProducts] = useState<string[]>(lead.products);
  useEffect(() => {
    let live = true;
    leadsService.meta().then(r => { if (live) setMeta({ kinds: r.data.kinds, products: r.data.products }); }).catch(() => { if (live) setMeta({ kinds: [], products: [] }); });
    return () => { live = false; };
  }, []);
  const changed = kind !== (lead.kind ?? '') || [...products].sort().join(',') !== [...lead.products].sort().join(',');
  const toggle = (p: string) => setProducts(list => (list.includes(p) ? list.filter(x => x !== p) : [...list, p]));
  return (
    <section className="lp-card" aria-label="What they want">
      <h2>What they want</h2>
      {!canEdit ? (
        <p>{[lead.kind, lead.products.join(', ')].filter(Boolean).join(' · ') || <span className="lp-muted">Not set yet</span>}</p>
      ) : !meta ? <p className="lp-muted">Loading…</p> : (
        <>
          <label className="lp-form">What it is
            <select value={kind} disabled={busy} onChange={e => setKind(e.target.value)}>
              <option value="">Not set</option>
              {meta.kinds.map(k => <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>)}
            </select>
          </label>
          <fieldset className="lp-products" disabled={busy}>
            <legend>Products</legend>
            {meta.products.map(p => (
              <label key={p}><input type="checkbox" checked={products.includes(p)} onChange={() => toggle(p)} /> {p}</label>
            ))}
          </fieldset>
          <button className="lp-btn" disabled={busy || !changed}
            onClick={() => act(() => leadsService.next(lead.leadId, { kind, products }))}>Save what they want</button>
        </>
      )}
    </section>
  );
}

function DemoCheck({ lead, busy, act }: Part) {
  const [moving, setMoving] = useState(false);
  const [at, setAt] = useState('');
  const go = (o: DemoOutcome, demoAt?: string | null) => act(() => leadsService.demo(lead.leadId, o, demoAt ?? undefined));
  return (
    <section className="lp-banner" role="status">
      <CalendarClock size={18} aria-hidden />
      <span>The demo was booked for {when(lead.demoAt)}. Did it happen?</span>
      <button className="lp-btn lp-primary" disabled={busy} onClick={() => go('done')}>Yes, done</button>
      <button className="lp-btn" disabled={busy} onClick={() => setMoving(m => !m)}>It moved</button>
      <button className="lp-btn" disabled={busy} onClick={() => go('no-show')}>They didn't come</button>
      {moving && <>
        <label>New time <input type="datetime-local" value={at} onChange={e => setAt(e.target.value)} /></label>
        <button className="lp-btn" disabled={busy || !at} onClick={async () => { if (await go('moved', fromLocal(at))) setMoving(false); }}>Save</button>
      </>}
    </section>
  );
}

function StageMover({ lead, busy, act }: Part) {
  const stage = normalizeStage(lead.stage);
  const idx = FUNNEL_STAGES.indexOf(stage as (typeof FUNNEL_STAGES)[number]);
  const [target, setTarget] = useState<string | null>(null);
  const [reason, setReason] = useState<string>(LOST_REASONS[0]);
  const [note, setNote] = useState('');
  const back = target != null && target !== 'Lost' && FUNNEL_STAGES.indexOf(target as (typeof FUNNEL_STAGES)[number]) < idx;
  const needNote = back || (target === 'Lost' && reason === 'Other');
  const save = async () => {
    if (!target) return;
    const r = target === 'Lost' ? (note.trim() ? `${reason}: ${note.trim()}` : reason) : undefined;
    if (await act(() => leadsService.move(lead.leadId, target, r, target === 'Lost' ? undefined : note.trim() || undefined))) { setTarget(null); setNote(''); }
  };
  return (
    <section className="lp-card">
      <h2>Stage</h2>
      <div className="lp-stages" role="group" aria-label="Move to stage">
        {FUNNEL_STAGES.map((s, i) => (
          <button key={s} className={`lp-stage${s === stage ? ' on' : ''}${i < idx ? ' past' : ''}${target === s ? ' pick' : ''}`} disabled={busy || s === stage}
            onClick={() => setTarget(s)} aria-pressed={s === stage}>{s}</button>
        ))}
        <button className={`lp-stage lost${stage === 'Lost' ? ' on' : ''}${target === 'Lost' ? ' pick' : ''}`} disabled={busy || stage === 'Lost'} onClick={() => setTarget('Lost')}>Lost</button>
      </div>
      {target && (
        <div className="lp-form">
          {target === 'Lost' && (
            <label>Why
              <select value={reason} onChange={e => setReason(e.target.value)}>{LOST_REASONS.map(r => <option key={r}>{r}</option>)}</select>
            </label>
          )}
          <label>{back ? 'Why is it going back? (needed)' : target === 'Lost' ? (needNote ? 'What happened (needed)' : 'Anything to add') : 'Note (optional)'}
            <input value={note} onChange={e => setNote(e.target.value)} maxLength={300} />
          </label>
          <div className="lp-row">
            <button className="lp-btn lp-primary" disabled={busy || (needNote && !note.trim())} onClick={save}>Move to {target}</button>
            <button className="lp-btn" onClick={() => setTarget(null)}>Cancel</button>
          </div>
          {['Onboarding', 'Live', 'Paying'].includes(target) && <p className="lp-muted">Linking the lead to its hospital, doctor or 1Rad centre moves it on by itself from here.</p>}
        </div>
      )}
    </section>
  );
}

function LogBox({ id, busy, act }: { id: string; busy: boolean; act: Act }) {
  const [kind, setKind] = useState<'call' | 'visit' | 'note'>('call');
  const [text, setText] = useState('');
  return (
    <section className="lp-card">
      <h2>Log a call, visit or note</h2>
      <div className="lp-seg" role="group" aria-label="What it was">
        <button className={kind === 'call' ? 'on' : ''} onClick={() => setKind('call')}><Phone size={14} aria-hidden /> Call</button>
        <button className={kind === 'visit' ? 'on' : ''} onClick={() => setKind('visit')}><Building2 size={14} aria-hidden /> Visit</button>
        <button className={kind === 'note' ? 'on' : ''} onClick={() => setKind('note')}><StickyNote size={14} aria-hidden /> Note</button>
      </div>
      <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={2000} aria-label="What happened"
        placeholder={kind === 'note' ? 'Anything the team should know' : 'What happened, and what they want next'} />
      <button className="lp-btn lp-primary" disabled={busy || !text.trim()}
        onClick={async () => { if (await act(() => leadsService.log(id, kind, text.trim()))) setText(''); }}>Save {kind}</button>
    </section>
  );
}

function NextStep({ lead, canEdit, busy, act, users }: Part & { canEdit: boolean; users: Assignee[] }) {
  const [step, setStep] = useState(lead.nextStep || '');
  const [stepAt, setStepAt] = useState(toLocal(lead.nextStepAt));
  const [demo, setDemo] = useState(toLocal(lead.demoAt));
  const changed = step !== (lead.nextStep || '') || stepAt !== toLocal(lead.nextStepAt) || demo !== toLocal(lead.demoAt);
  const save = () => act(() => leadsService.next(lead.leadId, {
    nextStep: step.trim() || null, nextStepAt: fromLocal(stepAt), demoAt: demo ? fromLocal(demo) : null, clearDemo: !demo && !!lead.demoAt,
  }));
  return (
    <section className="lp-card">
      <h2>Next</h2>
      {canEdit ? (
        <div className="lp-form">
          <label>Next step <input value={step} onChange={e => setStep(e.target.value)} maxLength={200} placeholder="Call the owner about the demo" /></label>
          <label>By <input type="datetime-local" value={stepAt} onChange={e => setStepAt(e.target.value)} /></label>
          <label>Demo <input type="datetime-local" value={demo} onChange={e => setDemo(e.target.value)} /></label>
          <p className="lp-muted">India time. Setting a demo moves the lead to Demo booked.</p>
          <button className="lp-btn lp-primary" disabled={busy || !changed} onClick={save}>Save next step</button>
          <label>Owner
            <select value={lead.ownerId || ''} disabled={busy}
              onChange={e => act(() => leadsService.next(lead.leadId, e.target.value ? { ownerId: e.target.value } : { clearOwner: true }))}>
              <option value="">Nobody yet</option>
              {lead.ownerId && !users.some(u => u.userId === lead.ownerId) && <option value={lead.ownerId}>{lead.owner}</option>}
              {users.map(u => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
            </select>
          </label>
        </div>
      ) : (
        <dl className="lp-dl">
          <dt>Next step</dt><dd>{lead.nextStep || '-'}{lead.nextStepAt && <div className="lp-note">{when(lead.nextStepAt)}</div>}</dd>
          <dt>Demo</dt><dd>{lead.demoAt ? when(lead.demoAt) : '-'}</dd>
          <dt>Owner</dt><dd>{lead.owner || 'Nobody yet'}</dd>
        </dl>
      )}
    </section>
  );
}

function LinkBox({ lead, canEdit, busy, act }: Part & { canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const [what, setWhat] = useState<'hospital' | 'rad' | 'doctor'>('hospital');
  const [search, setSearch] = useState('');
  const [hospitals, setHospitals] = useState<Hospital[] | null>(null);
  const [centres, setCentres] = useState<RadHospitalItem[] | null>(null);
  const [doctorId, setDoctorId] = useState('');
  useEffect(() => {
    if (!open) return;
    if (what === 'hospital' && !hospitals) getHospitals(1, 500).then(r => setHospitals(r.data || [])).catch(() => setHospitals([]));
    if (what === 'rad' && !centres) getRadHospitals().then(setCentres).catch(() => setCentres([]));
  }, [open, what, hospitals, centres]);
  const s = search.trim().toLowerCase();
  const linked = lead.hospitalName || lead.doctorName || lead.radCentreName;
  const link = async (to: { hospitalId?: string; doctorId?: string; radCentreId?: string }) => { if (await act(() => leadsService.link(lead.leadId, to))) setOpen(false); };
  return (
    <section className="lp-card">
      <h2>Became</h2>
      {linked ? (
        <dl className="lp-dl">
          {lead.hospitalName && <><dt>1HMS hospital</dt><dd>{lead.hospitalName}</dd></>}
          {lead.doctorName && <><dt>Doctor Dekho doctor</dt><dd>{lead.doctorName}</dd></>}
          {lead.radCentreName && <><dt>1Rad centre</dt><dd>{lead.radCentreName}</dd></>}
        </dl>
      ) : <p className="lp-muted">Not linked yet. Once linked, the lead moves to Onboarding, then Live and Paying by itself.</p>}
      {canEdit && !open && <button className="lp-btn" onClick={() => setOpen(true)}><Link2 size={14} aria-hidden /> {linked ? 'Link another' : 'Link'}</button>}
      {open && (
        <div className="lp-form">
          <div className="lp-seg" role="group" aria-label="Link to">
            <button className={what === 'hospital' ? 'on' : ''} onClick={() => setWhat('hospital')}>1HMS hospital</button>
            <button className={what === 'rad' ? 'on' : ''} onClick={() => setWhat('rad')}>1Rad centre</button>
            <button className={what === 'doctor' ? 'on' : ''} onClick={() => setWhat('doctor')}>Doctor Dekho doctor</button>
          </div>
          {what === 'doctor' ? (
            <>
              <label>Doctor's id (from the Doctors page) <input value={doctorId} onChange={e => setDoctorId(e.target.value.trim())} /></label>
              <button className="lp-btn lp-primary" disabled={busy || !doctorId} onClick={() => link({ doctorId })}>Link</button>
            </>
          ) : (
            <>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or town" aria-label="Search" />
              <ul className="lp-pick">
                {what === 'hospital' && (hospitals === null ? <li className="lp-muted">Loading…</li> :
                  hospitals.filter(h => !s || `${h.name} ${h.city}`.toLowerCase().includes(s)).slice(0, 12).map(h => (
                    <li key={h.id}><button disabled={busy} onClick={() => link({ hospitalId: h.id })}>{h.name}<span className="lp-muted"> · {h.city}</span></button></li>
                  )))}
                {what === 'rad' && (centres === null ? <li className="lp-muted">Loading…</li> :
                  centres.filter(c => !s || `${c.hospitalName} ${c.hospitalAddress}`.toLowerCase().includes(s)).slice(0, 12).map(c => (
                    <li key={c.hospitalId}><button disabled={busy} onClick={() => link({ radCentreId: c.hospitalId })}>{c.hospitalName}<span className="lp-muted"> · {c.hospitalAddress}</span></button></li>
                  )))}
              </ul>
            </>
          )}
          <button className="lp-btn" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      )}
    </section>
  );
}
