import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { contentPlannerService, plannerError } from './services/contentPlannerService';
import { PILLARS, PLATFORMS, STAGES, STATUSES, VOICES, platformLabel, whenLabel } from './plannerRules';
import type { ChannelSave, Checks, PieceSave, PlannerPiece, PlannerSeries, Stage, Voice, Pillar } from './types';

// One piece: what it is (pillar, series, voice, week, recording), its main text, and every platform with its India
// time, how it goes out and its status. A platform posted by hand gets its post's link pasted here.

interface Props {
  id: string | null;
  canEdit: boolean;
  weekStart: string;
  fill: { platform: string | null; when: string | null } | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}

interface Row extends ChannelSave { channelId?: string; postUrl?: string | null; posted?: boolean }

const blank = (weekStart: string, fill: Props['fill']): { piece: PieceSave; rows: Row[] } => ({
  piece: { title: '', stage: 'idea', pillar: null, voice: 'founder', seriesId: null, weekStart, mainText: '', recordingNote: '', channels: [] },
  rows: fill?.platform ? [{ platform: fill.platform, when: fill.when, mode: PLATFORMS.find(p => p.id === fill.platform)?.mode ?? 'hand', status: 'draft' }] : [],
});

export default function PieceEditor({ id, canEdit, weekStart, fill, onClose, onSaved }: Props) {
  const [loaded, setLoaded] = useState<PlannerPiece | null>(null);
  const [form, setForm] = useState<PieceSave>(() => blank(weekStart, fill).piece);
  const [rows, setRows] = useState<Row[]>(() => blank(weekStart, fill).rows);
  const [series, setSeries] = useState<PlannerSeries[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState<Checks | null>(null);

  useEffect(() => { contentPlannerService.series().then(setSeries).catch(() => { /* series are optional here */ }); }, []);

  useEffect(() => {
    if (!id) return;
    let live = true;
    contentPlannerService.piece(id).then(p => {
      if (!live) return;
      setLoaded(p);
      setForm({ title: p.title, stage: p.stage, pillar: p.pillar ?? null, voice: p.voice ?? null, seriesId: p.seriesId ?? null, weekStart: p.weekStart ?? weekStart, mainText: p.mainText ?? '', recordingNote: p.recordingNote ?? '', channels: [] });
      setRows(p.channels.map(c => ({ channelId: c.channelId, platform: c.platform, when: c.when, mode: c.mode, status: c.status, postUrl: c.postUrl, posted: c.status === 'posted' })));
      setError(null);
    }).catch(e => { if (live) setError(plannerError(e)); });
    contentPlannerService.checks(id).then(c => { if (live) setChecks(c); }).catch(() => { /* checks are shown when they load */ });
    return () => { live = false; };
  }, [id, weekStart]);

  const set = <K extends keyof PieceSave>(k: K, v: PieceSave[K]) => setForm(f => ({ ...f, [k]: v }));
  const setRow = (i: number, patch: Partial<Row>) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const unused = PLATFORMS.filter(p => !rows.some(r => r.platform === p.id));
  const locked = !canEdit;

  const save = async () => {
    setBusy(true);
    try {
      const body: PieceSave = { ...form, channels: rows.filter(r => !r.posted).map(r => ({ platform: r.platform, when: r.when || null, mode: r.mode, status: r.status === 'posted' ? undefined : r.status })) };
      // A posted platform stays on the piece: send it back unchanged so it is not taken off.
      body.channels.push(...rows.filter(r => r.posted).map(r => ({ platform: r.platform, when: r.when || null, mode: r.mode })));
      const saved = id ? await contentPlannerService.update(id, body) : await contentPlannerService.create(body);
      toast.success(id ? 'Saved.' : 'Added to the plan.');
      setError(null);
      onSaved(saved.contentId);
    } catch (e) { setError(plannerError(e)); } finally { setBusy(false); }
  };

  const toCompose = async (r: Row) => {
    if (!r.channelId) return;
    setBusy(true);
    try {
      const x = await contentPlannerService.compose(r.channelId);
      setRows(x.piece.channels.map(c => ({ channelId: c.channelId, platform: c.platform, when: c.when, mode: c.mode, status: c.status, postUrl: c.postUrl, posted: c.status === 'posted' })));
      toast.success(x.message ?? 'In Social → Compose.');
    } catch (e) { toast.error(plannerError(e)); } finally { setBusy(false); }
  };

  const markPosted = async (r: Row) => {
    if (!r.channelId) return;
    try {
      const p = await contentPlannerService.posted(r.channelId, links[r.channelId] ?? '');
      setRows(p.channels.map(c => ({ channelId: c.channelId, platform: c.platform, when: c.when, mode: c.mode, status: c.status, postUrl: c.postUrl, posted: c.status === 'posted' })));
      toast.success(`${platformLabel(r.platform)} marked posted.`);
      setError(null);
      if (id) onSaved(id);
    } catch (e) { setError(plannerError(e)); }
  };

  return (
    <aside className="cp-editor" aria-label={id ? 'Piece' : 'New piece'}>
      <div className="cp-editor-head">
        <h2 className="cp-h2">{id ? 'Piece' : 'New piece'}</h2>
        <button type="button" className="cp-icon" aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      {id && !loaded && !error && <p className="cp-muted">Loading…</p>}
      {(!id || loaded) && (
        <fieldset disabled={locked || busy} className="cp-fields">
          <label className="cp-field">Title <input value={form.title} maxLength={300} onChange={e => set('title', e.target.value)} placeholder="Why we built one agent, not five products" /></label>
          <div className="cp-two">
            <label className="cp-field">Voice
              <select value={form.voice ?? ''} onChange={e => set('voice', (e.target.value || null) as Voice | null)}>
                <option value="">Not set</option>
                {VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </label>
            <label className="cp-field">Series
              <select value={form.seriesId ?? ''} onChange={e => set('seriesId', e.target.value || null)}>
                <option value="">None</option>
                {series.filter(s => s.isActive || s.seriesId === form.seriesId).map(s => <option key={s.seriesId} value={s.seriesId}>{s.name}</option>)}
              </select>
            </label>
            <label className="cp-field">Stage
              <select value={form.stage ?? 'idea'} onChange={e => set('stage', e.target.value as Stage)}>
                {STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            <label className="cp-field">Week (any day)
              <input type="date" value={form.weekStart ?? ''} onChange={e => set('weekStart', e.target.value || null)} />
            </label>
          </div>
          <div className="cp-field">Pillar
            <div role="radiogroup" aria-label="Pillar" className="cp-row cp-wrap">
              {PILLARS.map(p => {
                const on = form.pillar === p.id;
                return (
                  <button key={p.id} type="button" role="radio" aria-checked={on} className="cp-chip"
                    style={on ? { borderColor: p.color, background: p.tint, color: p.color } : undefined}
                    onClick={() => set('pillar', (on ? null : p.id) as Pillar | null)}>{p.label}</button>
                );
              })}
            </div>
          </div>
          <label className="cp-field">From the recording <input value={form.recordingNote ?? ''} maxLength={300} onChange={e => set('recordingNote', e.target.value)} placeholder="Sat 2 Jan session, clip 2" /></label>
          <label className="cp-field">Main text
            <textarea rows={8} value={form.mainText ?? ''} onChange={e => set('mainText', e.target.value)} placeholder="Written once. Each platform's own version is written in Brand Studio." />
          </label>

          {checks && (checks.must.length > 0 || checks.should.length > 0) && (
            <section className="cp-checks" aria-label="Checks before approval">
              <b>Checks before approval</b>
              <ul>
                {checks.must.map(m => <li key={m} className="cp-must">{m}</li>)}
                {checks.should.map(m => <li key={m} className="cp-should">{m}</li>)}
              </ul>
            </section>
          )}
          <div className="cp-field">Platforms and times (India time)
            <div className="cp-plist">
              {rows.length === 0 && <p className="cp-muted cp-small">No platform yet.</p>}
              {rows.map((r, i) => (
                <div key={r.platform} className="cp-prow">
                  <div className="cp-prow-top">
                    <b>{platformLabel(r.platform)}</b>
                    {!r.posted && <button type="button" className="cp-icon" aria-label={`Take ${platformLabel(r.platform)} off`} onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}><Trash2 size={15} /></button>}
                  </div>
                  {r.posted ? (
                    <p className="cp-small">Posted · {whenLabel(r.when)} {r.postUrl && <a href={r.postUrl} target="_blank" rel="noreferrer">Open post <ExternalLink size={12} /></a>}</p>
                  ) : (
                    <div className="cp-three">
                      <label>When <input type="datetime-local" value={r.when ?? ''} onChange={e => setRow(i, { when: e.target.value })} /></label>
                      <label>How
                        <select value={r.mode} onChange={e => setRow(i, { mode: e.target.value as Row['mode'] })}>
                          <option value="hand">By hand</option>
                          <option value="direct">From the CMS</option>
                        </select>
                      </label>
                      <label>Status
                        <select value={r.status ?? 'draft'} onChange={e => setRow(i, { status: e.target.value as Row['status'] })}>
                          {STATUSES.filter(s => s.id !== 'posted').map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                      </label>
                    </div>
                  )}
                  {!r.posted && canEdit && r.channelId && (r.platform === 'facebook' || r.platform === 'instagram') && (
                    <div className="cp-posted">
                      <button type="button" className="cp-btn" disabled={busy} onClick={() => toCompose(r)}>{r.status === 'review' || r.status === 'scheduled' ? 'Update in Compose' : 'Send to Compose'}</button>
                      <span className="cp-muted cp-small">Social → Compose approves, schedules and posts it.</span>
                    </div>
                  )}
                  {r.posted && r.channelId && r.mode === 'hand' && canEdit && <ResultsLine channelId={r.channelId} label={platformLabel(r.platform)} />}
                  {!r.posted && r.mode === 'hand' && r.channelId && (
                    <div className="cp-posted">
                      <input aria-label={`Link of the ${platformLabel(r.platform)} post`} placeholder="Posted? Paste the post's link" value={links[r.channelId] ?? ''} onChange={e => setLinks(l => ({ ...l, [r.channelId!]: e.target.value }))} />
                      <button type="button" className="cp-btn" onClick={() => markPosted(r)}>Mark posted</button>
                    </div>
                  )}
                </div>
              ))}
              {unused.length > 0 && (
                <label className="cp-add"><Plus size={15} aria-hidden="true" />
                  <select aria-label="Add a platform" value="" onChange={e => { const p = PLATFORMS.find(x => x.id === e.target.value); if (p) setRows(rs => [...rs, { platform: p.id, when: null, mode: p.mode, status: 'draft' }]); }}>
                    <option value="">Add a platform</option>
                    {unused.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
              )}
            </div>
          </div>
        </fieldset>
      )}
      {error && <p className="cp-err" role="alert">{error}</p>}
      {canEdit && (!id || loaded) && (
        <div className="cp-editor-foot">
          <button type="button" className="cp-btn" onClick={onClose}>Close</button>
          <button type="button" className="cp-btn cp-primary" disabled={busy || !form.title.trim()} onClick={save}>{id ? 'Save' : 'Add to the plan'}</button>
        </div>
      )}
    </aside>
  );
}

/** The numbers of a post posted by hand, typed in from the platform. */
function ResultsLine({ channelId, label }: { channelId: string; label: string }) {
  const [v, setV] = useState({ views: '', likes: '', comments: '', doctorComments: '' });
  const [busy, setBusy] = useState(false);
  const num = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.round(Number(s))));
  const save = async () => {
    setBusy(true);
    try {
      await contentPlannerService.saveResults(channelId, { views: num(v.views), likes: num(v.likes), comments: num(v.comments), doctorComments: num(v.doctorComments) });
      toast.success(`${label} results saved.`);
    } catch (e) { toast.error(plannerError(e)); } finally { setBusy(false); }
  };
  return (
    <div className="cp-results" role="group" aria-label={`${label} results`}>
      {([['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['doctorComments', 'From doctors']] as const).map(([k, l]) => (
        <label key={k}>{l}<input inputMode="numeric" value={v[k]} onChange={e => setV(x => ({ ...x, [k]: e.target.value.replace(/[^0-9]/g, '') }))} /></label>
      ))}
      <button type="button" className="cp-btn" disabled={busy} onClick={save}>Save results</button>
    </div>
  );
}
