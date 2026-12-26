import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, ExternalLink, GitMerge, GitPullRequest, RefreshCw, XCircle } from 'lucide-react';
import type { Site } from '../types';
import { when } from '../deploys/deployService';
import { CHECKS, pullError, pullService } from './pullService';
import type { PullDetail, PullRow, PullsOverview } from './pullService';
import '../deploys/deploys.css';
import './changes.css';

// Manage Website → Changes: pull requests on the site's repo. Claude (or a person) opens them from the CMS after the
// content check; they go into dev only and are merged when GitHub's build passed. Merging deploys Dev; Prod follows
// through Promote on the Deploys tab.

function Files({ site, number }: { site: Site; number: number }) {
  const [d, setD] = useState<PullDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { pullService.get(site, number).then(setD).catch(e => setError(pullError(e))); }, [site, number]);
  if (error) return <p className="dp-badtext dp-small">{error}</p>;
  if (!d) return <p className="dp-muted dp-small">Loading the files…</p>;
  return (
    <div className="ch-files">
      {d.body && <p className="ch-body">{d.body.split('\n---')[0].trim()}</p>}
      {d.files.map(f => (
        <details key={f.path} className="ch-file">
          <summary><span className="dp-mono">{f.path}</span> <span className="dp-muted dp-small">{f.status} · <span className="ch-add">+{f.additions}</span> <span className="ch-del">−{f.deletions}</span></span></summary>
          {f.patch ? <pre className="ch-patch">{f.patch.split('\n').map((l, i) => <span key={i} className={l.startsWith('+') ? 'ch-add' : l.startsWith('-') ? 'ch-del' : l.startsWith('@@') ? 'ch-hunk' : undefined}>{l}{'\n'}</span>)}</pre>
            : <p className="dp-muted dp-small">No text diff (a new binary file, or too large). See it in GitHub.</p>}
        </details>
      ))}
    </div>
  );
}

function PullCard({ site, p, canAct, busy, run }: { site: Site; p: PullRow; canAct: boolean; busy: boolean; run: (f: () => Promise<{ message?: string }>, confirm?: string) => void }) {
  const [open, setOpen] = useState(false);
  const c = CHECKS[p.checks];
  return (
    <article className="dp-card ch-pull" aria-label={`#${p.number} ${p.title}`}>
      <div className="ch-head">
        <div className="ch-title">
          <GitPullRequest size={16} aria-hidden="true" />
          <div>
            <h3 className="dp-h3">{p.title} <span className="dp-muted">#{p.number}</span></h3>
            <p className="dp-muted dp-small">
              <span className="dp-mono">{p.branch}</span> → <span className="dp-mono">{p.base}</span> ·
              {p.openedBy ? <> opened from the CMS by {p.openedBy}</> : <> by {p.author ?? 'someone'} in GitHub</>} · {when(p.updatedAt)}
            </p>
          </div>
        </div>
        <span className="dp-badges">
          {p.checksUrl ? <a className={`dp-pill ${c.cls}`} href={p.checksUrl} target="_blank" rel="noopener noreferrer">{c.label}</a> : <span className={`dp-pill ${c.cls}`}>{c.label}</span>}
          {p.draft && <span className="dp-pill dp-wait">Draft</span>}
        </span>
      </div>
      <p className="dp-small">{p.changedFiles} file{p.changedFiles === 1 ? '' : 's'} · <span className="ch-add">+{p.additions}</span> <span className="ch-del">−{p.deletions}</span></p>
      {p.blocker
        ? <p className="dp-warntext dp-small"><AlertCircle size={13} /> {p.blocker}</p>
        : <p className="ch-ready dp-small"><CheckCircle2 size={13} /> Ready to merge into {p.base}. Dev deploys after the merge.</p>}
      {p.guardNote && <p className="dp-muted dp-small">Content check: {p.guardNote}</p>}
      <div className="dp-actions">
        <button className="hw-btn" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Files and changes</button>
        <a className="hw-btn" href={p.htmlUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> GitHub</a>
        {canAct && (
          <>
            <button className="hw-btn hw-btn-primary" disabled={busy || Boolean(p.blocker)} title={p.blocker ?? undefined}
              onClick={() => run(() => pullService.merge(site, p.number), `Merge #${p.number} "${p.title}" into ${p.base}? Dev deploys it straight after.`)}>
              <GitMerge size={14} /> Merge
            </button>
            <button className="hw-btn" disabled={busy}
              onClick={() => run(() => pullService.close(site, p.number), `Close #${p.number} without merging? Nothing changes on the site.`)}>
              <XCircle size={14} /> Close
            </button>
          </>
        )}
      </div>
      {open && <Files site={site} number={p.number} />}
    </article>
  );
}

export default function ChangesTab({ site }: { site: Site }) {
  const [o, setO] = useState<PullsOverview | null>(null);
  const [canDeploy, setCanDeploy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    pullService.list(site).then(r => { setO(r.data); setCanDeploy(r.canDeploy); setError(null); }).catch(e => setError(pullError(e)));
  }, [site]);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 45_000);
    return () => window.clearInterval(t);
  }, [load]);

  const run = async (f: () => Promise<{ message?: string }>, confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    try { const r = await f(); toast.success(r.message ?? 'Done.'); load(); } catch (e) { toast.error(pullError(e)); } finally { setBusy(false); }
  };

  if (error) return <p className="dp-alert wa-pad"><AlertCircle size={15} /> {error}</p>;
  if (!o) return <p className="hw-muted wa-pad">Loading…</p>;
  const canAct = canDeploy && o.gitHubReady;

  return (
    <div className="dp-wrap">
      <div className="dp-top">
        <p className="dp-muted dp-small">
          <a className="dp-link" href={`${o.repoUrl}/pulls`} target="_blank" rel="noopener noreferrer">{o.repo}</a> · changes go into {o.devBranch} and deploy to{' '}
          <a className="dp-link" href={o.devUrl} target="_blank" rel="noopener noreferrer">Dev</a>; Prod follows through Promote · opened from the CMS today: {o.openedToday} of {o.dailyLimit}
        </p>
        <button className="hw-btn" disabled={busy} onClick={load}><RefreshCw size={14} /> Read GitHub now</button>
      </div>
      {o.problem && (
        <div className="dp-alert" role="alert">
          <AlertCircle size={15} />
          <div>
            <strong>{o.problem}</strong>
            {o.gitHubReady && /not allowed/i.test(o.problem) && <p className="dp-small">Give the NexEagle CMS GitHub App "Pull requests: Read and write" (organisation settings → GitHub Apps → Permissions), then accept the new permission on its installation.</p>}
          </div>
        </div>
      )}

      {o.open.length === 0 && !o.problem && (
        <div className="dp-card ch-empty">
          <GitPullRequest size={20} aria-hidden="true" />
          <p className="dp-small">No open pull requests. Claude opens them here when a change needs code (a new page, a layout fix); text changes go live from the other tabs without one.</p>
        </div>
      )}
      {o.open.map(p => <PullCard key={p.number} site={site} p={p} canAct={canAct} busy={busy} run={run} />)}

      <section className="dp-card" aria-label="Recently merged or closed">
        <h3 className="dp-h3">Recently merged or closed</h3>
        {o.recent.length === 0 ? <p className="dp-muted dp-small">None yet.</p> : (
          <div className="dp-table-box">
            <table className="dp-table">
              <thead><tr><th scope="col">Pull request</th><th scope="col">Ended</th><th scope="col">Opened by</th><th scope="col">When</th></tr></thead>
              <tbody>
                {o.recent.map(d => (
                  <tr key={d.number}>
                    <td>{d.htmlUrl ? <a className="dp-link" href={d.htmlUrl} target="_blank" rel="noopener noreferrer">#{d.number}</a> : `#${d.number}`} {d.title}</td>
                    <td><span className={`dp-pill ${d.state === 'merged' ? 'dp-ok' : 'dp-wait'}`}>{d.state === 'merged' ? 'Merged' : 'Closed'}</span> {d.finishedBy && <span className="dp-muted dp-small">by {d.finishedBy}</span>}</td>
                    <td>{d.openedBy ?? 'GitHub'}</td>
                    <td>{when(d.finishedAt ?? d.createdAt)}</td>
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
