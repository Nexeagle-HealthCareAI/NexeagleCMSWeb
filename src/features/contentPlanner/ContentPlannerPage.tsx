import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, PieChart, Plus, ShieldCheck } from 'lucide-react';
import { contentPlannerService, plannerError } from './services/contentPlannerService';
import { PILLARS, VOICES, addDays, indiaToday, weekLabel } from './plannerRules';
import type { PlannerWeek } from './types';
import WeekGrid from './WeekGrid';
import PieceEditor from './PieceEditor';
import MixView from './MixView';
import { ConsentsView, DueStrip, ResultsView } from './OpsViews';
import './contentPlanner.css';

// Marketing → Content Planner: the Content Playbook's pieces by week, platform and pillar. The weekly rhythm shows as
// empty slots until a piece fills them. Pieces are content-plan records, so Keywords → Content plan shows them too.
// Nothing is posted from here: direct platforms go out through Social and Google, the rest are posted by hand.

export default function ContentPlannerPage() {
  const [params, setParams] = useSearchParams();
  const v = params.get('view');
  const view = v === 'mix' || v === 'results' || v === 'consents' ? v : 'week';
  const date = params.get('date') ?? indiaToday();
  const voice = params.get('voice') ?? '';
  const pillar = params.get('pillar') ?? '';
  const piece = params.get('piece');
  const creating = params.get('new') === '1';

  const [week, setWeek] = useState<PlannerWeek | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const go = useCallback((patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v == null || v === '') p.delete(k); else p.set(k, v); }
    setParams(p, { replace: true });
  }, [params, setParams]);

  useEffect(() => {
    if (view !== 'week') return;
    let live = true;
    contentPlannerService.week(date, voice, pillar)
      .then(r => { if (live) { setWeek(r.week); setCanEdit(r.canEdit); setError(null); } })
      .catch(e => { if (live) setError(plannerError(e)); });
    return () => { live = false; };
  }, [view, date, voice, pillar, version]);

  const start = week?.weekStart ?? date;
  const editorOpen = Boolean(piece) || creating;

  return (
    <div className="cp-page">
      <div className="cp-head">
        <div>
          <h1 className="cp-h1"><CalendarDays size={24} aria-hidden="true" /> Content Planner</h1>
          <p className="cp-muted">Every piece for every platform, week by week, from the Content Playbook.</p>
        </div>
        <div className="cp-row">
          <div role="group" aria-label="View" className="cp-seg">
            <button type="button" aria-pressed={view === 'week'} className={view === 'week' ? 'on' : ''} onClick={() => go({ view: null })}>Week</button>
            <button type="button" aria-pressed={view === 'mix'} className={view === 'mix' ? 'on' : ''} onClick={() => go({ view: 'mix', piece: null, new: null })}><PieChart size={14} aria-hidden="true" /> Pillar mix</button>
            <button type="button" aria-pressed={view === 'results'} className={view === 'results' ? 'on' : ''} onClick={() => go({ view: 'results', piece: null, new: null })}><BarChart3 size={14} aria-hidden="true" /> Results</button>
            <button type="button" aria-pressed={view === 'consents'} className={view === 'consents' ? 'on' : ''} onClick={() => go({ view: 'consents', piece: null, new: null })}><ShieldCheck size={14} aria-hidden="true" /> Consent</button>
          </div>
          {canEdit && view === 'week' && <button type="button" className="cp-btn cp-primary" onClick={() => go({ new: '1', piece: null, platform: null, when: null })}><Plus size={16} aria-hidden="true" /> New piece</button>}
        </div>
      </div>

      {view === 'mix' ? <MixView date={date} />
        : view === 'results' ? <ResultsView month={params.get('month') ?? indiaToday().slice(0, 7)} onMonth={m => go({ month: m })} onOpen={id => go({ view: null, piece: id, date: null })} />
        : view === 'consents' ? <ConsentsView />
        : (
        <>
          <div className="cp-tools">
            <div className="cp-row">
              <button type="button" className="cp-icon" aria-label="Previous week" onClick={() => go({ date: addDays(start, -7) })}><ChevronLeft size={18} /></button>
              <div className="cp-week">{weekLabel(start)}</div>
              <button type="button" className="cp-icon" aria-label="Next week" onClick={() => go({ date: addDays(start, 7) })}><ChevronRight size={18} /></button>
              <button type="button" className="cp-link" onClick={() => go({ date: null })}>This week</button>
            </div>
            <div className="cp-row">
              <label className="cp-filter">Voice
                <select value={voice} onChange={e => go({ voice: e.target.value })}>
                  <option value="">All voices</option>
                  {VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>
              </label>
              <label className="cp-filter">Pillar
                <select value={pillar} onChange={e => go({ pillar: e.target.value })}>
                  <option value="">All pillars</option>
                  {PILLARS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </label>
            </div>
          </div>

          {error && <p className="cp-err" role="alert">{error}</p>}
          {!week && !error && <p className="cp-muted">Loading…</p>}
          {week && (
            <>
              <DueStrip version={version} onOpen={id => go({ piece: id, new: null })} />
              <ThemeBar key={`${week.weekStart}|${week.theme ?? ''}|${week.recordingAt ?? ''}|${week.recordingNote ?? ''}`} week={week} canEdit={canEdit} onSaved={() => setVersion(v => v + 1)} />
              <div className="cp-legend">
                {PILLARS.map(p => <span key={p.id}><i style={{ background: p.color }} aria-hidden="true" />{p.label}</span>)}
                <span><i className="cp-dash" aria-hidden="true" />Empty slot from the weekly rhythm</span>
              </div>
              <div className={`cp-body${editorOpen ? ' with-editor' : ''}`}>
                <WeekGrid week={week} canEdit={canEdit} selected={piece}
                  onOpen={id => go({ piece: id, new: null })}
                  onFill={(platform, when) => go({ new: '1', piece: null, platform, when })} />
                {editorOpen && (
                  <PieceEditor key={piece ?? `new-${params.get('platform') ?? ''}-${params.get('when') ?? ''}`}
                    id={piece} canEdit={canEdit} weekStart={week.weekStart}
                    fill={creating ? { platform: params.get('platform'), when: params.get('when') } : null}
                    onClose={() => go({ piece: null, new: null, platform: null, when: null })}
                    onSaved={id => { setVersion(v => v + 1); go({ piece: id, new: null, platform: null, when: null }); }} />
                )}
              </div>
              <p className="cp-muted cp-small">LinkedIn, Substack, Reddit, Quora, X, YouTube and WhatsApp Channel are posted by hand: at their time the piece shows the text to copy, and the post's link is pasted back here. Instagram, Facebook and Google Business go out from Social and Google.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}

function ThemeBar({ week, canEdit, onSaved }: { week: PlannerWeek; canEdit: boolean; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [theme, setTheme] = useState(week.theme ?? '');
  const [at, setAt] = useState(week.recordingAt ?? '');
  const [note, setNote] = useState(week.recordingNote ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    try {
      await contentPlannerService.saveWeek(week.weekStart, { theme, recordingAt: at || null, recordingNote: note });
      setEditing(false);
      setError(null);
      onSaved();
    } catch (e) { setError(plannerError(e)); }
  };

  return (
    <section className="cp-theme" aria-label="Week theme">
      {editing ? (
        <div className="cp-theme-form">
          <label>Theme <input value={theme} maxLength={200} onChange={e => setTheme(e.target.value)} /></label>
          <label>Recording <input type="datetime-local" value={at} onChange={e => setAt(e.target.value)} /></label>
          <label className="cp-grow">What is recorded <input value={note} maxLength={300} onChange={e => setNote(e.target.value)} /></label>
          <div className="cp-row">
            <button type="button" className="cp-btn" onClick={() => setEditing(false)}>Cancel</button>
            <button type="button" className="cp-btn cp-primary" onClick={save}>Save</button>
          </div>
          {error && <p className="cp-err" role="alert">{error}</p>}
        </div>
      ) : (
        <>
          <div className="cp-grow">
            <div className="cp-eyebrow">Week theme</div>
            <div className="cp-theme-name">{week.theme || 'No theme yet'}</div>
            <div className="cp-muted cp-small">{week.recordingAt ? `Recording ${week.recordingAt.replace('T', ' at ')}` : 'No recording session set'}{week.recordingNote ? ` · ${week.recordingNote}` : ''}</div>
          </div>
          <div className="cp-stats">
            <div><b>{week.slotsFilled}</b> of {week.slots} slots filled</div>
            <div><b className="cp-warn">{week.review}</b> waiting for review</div>
            <div><b className="cp-ok">{week.scheduled}</b> scheduled</div>
            <div><b>{week.byHandDue}</b> to post by hand</div>
          </div>
          {canEdit && <button type="button" className="cp-btn" onClick={() => setEditing(true)}>Edit week</button>}
        </>
      )}
    </section>
  );
}
