import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, Bot, ExternalLink, RotateCcw, User } from 'lucide-react';
import type { Site } from '../types';
import { when } from '../deploys/deployService';
import { KIND, VERDICT, changeLogService, fig, logError } from './changeLogService';
import type { SiteChange, SiteChanges } from './changeLogService';
import '../deploys/deploys.css';
import './log.css';

// Manage Website → Log: every change that went live from the CMS (page text, code, undos), who made it and why, and about
// two weeks later whether the page did better in Google. A page-text change can be undone; code is rolled back on Deploys.

function Row({ c, canUndo, busy, undo }: { c: SiteChange; canUndo: boolean; busy: boolean; undo: (c: SiteChange) => void }) {
  return (
    <li className={`dp-card lg-item${c.undoneAt ? ' lg-undone' : ''}`} aria-label={c.title}>
      <div className="lg-head">
        <div>
          <p className="lg-title"><span className="dp-kind">{KIND[c.kind]}</span> {c.title}</p>
          <p className="dp-muted dp-small">
            {when(c.createdAt)} · {c.automatic ? <><Bot size={13} aria-hidden="true" /> automatic, </> : <User size={13} aria-hidden="true" />} {c.byName}
            {c.url && <> · <a className="dp-link" href={c.url} target="_blank" rel="noopener noreferrer">Open the page <ExternalLink size={12} /></a></>}
          </p>
        </div>
        <span className="dp-badges">
          {c.undoneAt && <span className="dp-pill dp-wait">Undone by {c.undoneBy}</span>}
          {c.verdict ? <span className={`dp-pill ${VERDICT[c.verdict].cls}`}>{VERDICT[c.verdict].label}</span>
            : c.measureOn ? <span className="dp-pill dp-wait">Result on {new Date(c.measureOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span> : null}
        </span>
      </div>
      {c.why && <p className="dp-small lg-why">Why: {c.why}</p>}
      {c.changed.length > 0 && <ul className="lg-changed">{c.changed.map(x => <li key={x}>{x}</li>)}</ul>}
      {c.verdict && c.verdict !== 'too-little' && (
        <dl className="lg-figs">
          <div><dt>Week before</dt><dd>{fig(c.before)}</dd></div>
          <div><dt>Week after</dt><dd>{fig(c.after)}</dd></div>
        </dl>
      )}
      <div className="lg-foot">
        {c.indexNowNote && <span className="dp-muted dp-small">Bing: {c.indexNowNote}</span>}
        {canUndo && c.kind === 'page-text' && !c.undoneAt && (
          <button className="hw-btn" disabled={busy || !c.canUndo} title={c.undoNote ?? undefined} onClick={() => undo(c)}>
            <RotateCcw size={14} /> Undo
          </button>
        )}
      </div>
      {!c.canUndo && c.kind === 'page-text' && !c.undoneAt && c.undoNote && canUndo && <p className="dp-muted dp-small">{c.undoNote}</p>}
    </li>
  );
}

export default function LogTab({ site }: { site: Site }) {
  const [d, setD] = useState<SiteChanges | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [onlyAuto, setOnlyAuto] = useState(false);

  const load = useCallback(() => {
    changeLogService.list(site).then(r => { setD(r.data); setCanUndo(r.canUndo); setError(null); }).catch(e => setError(logError(e)));
  }, [site]);
  useEffect(() => { load(); }, [load]);

  const undo = async (c: SiteChange) => {
    if (!window.confirm(`Undo "${c.title}"? The page goes back to its text from before ${when(c.createdAt)}.`)) return;
    setBusy(true);
    try { const r = await changeLogService.undo(c.changeId); toast.success(r.message ?? 'Undone.'); load(); } catch (e) { toast.error(logError(e)); } finally { setBusy(false); }
  };

  if (error) return <p className="dp-alert wa-pad"><AlertCircle size={15} /> {error}</p>;
  if (!d) return <p className="hw-muted wa-pad">Loading…</p>;
  const items = onlyAuto ? d.items.filter(c => c.automatic) : d.items;

  return (
    <div className="dp-wrap">
      <section className="lg-summary" aria-label="Summary">
        <div><strong>{d.automaticToday} of {d.dailyLimit}</strong><span className="dp-muted dp-small">automatic changes today</span></div>
        <div><strong className="lg-good">{d.better}</strong><span className="dp-muted dp-small">did better</span></div>
        <div><strong className="lg-bad">{d.worse}</strong><span className="dp-muted dp-small">did worse</span></div>
        <div><strong>{d.same}</strong><span className="dp-muted dp-small">about the same</span></div>
        <div><strong>{d.waiting}</strong><span className="dp-muted dp-small">waiting for results</span></div>
      </section>
      <div className="dp-top">
        <p className="dp-muted dp-small">The last 60 days. Each page change is judged two weeks on, from Search Console: the week before against the week after.</p>
        <label className="dp-small lg-filter"><input type="checkbox" checked={onlyAuto} onChange={e => setOnlyAuto(e.target.checked)} /> Only automatic</label>
      </div>
      {items.length === 0 ? <div className="dp-card"><p className="dp-small">No changes yet. They appear here as page text goes live, code is merged, or something is undone.</p></div>
        : <ul className="lg-list" aria-label="Changes">{items.map(c => <Row key={c.changeId} c={c} canUndo={canUndo} busy={busy} undo={undo} />)}</ul>}
    </div>
  );
}
