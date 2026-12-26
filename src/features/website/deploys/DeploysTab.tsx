import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, ArrowUpCircle, ExternalLink, GitBranch, RefreshCw, RotateCcw, Rocket } from 'lucide-react';
import type { Site } from '../types';
import { CHECK, KIND, STATUS, deployError, deployService, short, when } from './deployService';
import type { DeployEnv, DeployOverview, DeployRow, Env } from './deployService';
import './deploys.css';

// Manage Website → Deploys: what is live on Dev and Prod, Redeploy, Promote (dev into main) and Rollback, through the
// NexEagle CMS GitHub App. The CMS checks each site after a deploy and rolls Prod back by itself if the check fails twice.

function Badge({ row }: { row: DeployRow }) {
  return (
    <span className="dp-badges">
      <span className={`dp-pill ${STATUS[row.status].cls}`}>{STATUS[row.status].label}</span>
      {row.checkStatus && <span className={`dp-pill ${CHECK[row.checkStatus].cls}`} title={row.checkNote ?? undefined}>{CHECK[row.checkStatus].label}</span>}
    </span>
  );
}

function EnvCard({ site, e, canDeploy, busy, run }: { site: Site; e: DeployEnv; canDeploy: boolean; busy: boolean; run: (f: () => Promise<{ message?: string }>, confirm?: string) => void }) {
  const label = e.env === 'dev' ? 'Dev' : 'Prod';
  const live = e.live;
  const going = e.running;
  return (
    <section className="dp-card" aria-label={`${label} (${e.url})`}>
      <div className="dp-card-head">
        <div>
          <h3 className="dp-h3">{label}</h3>
          <a className="dp-link" href={e.url} target="_blank" rel="noopener noreferrer">{e.url.replace('https://', '')} <ExternalLink size={12} /></a>
        </div>
        <span className="dp-muted dp-small"><GitBranch size={13} /> {e.branch}</span>
      </div>
      {live ? (
        <div className="dp-live">
          <div className="dp-row-line"><strong className="dp-mono">{live.imageTag}</strong> <Badge row={live} /></div>
          <p className="dp-title">{live.commitTitle ?? ''}</p>
          <p className="dp-muted dp-small">{KIND[live.kind]} by {live.byName ?? 'GitHub'}, {when(live.finishedAt ?? live.startedAt)}{live.runUrl && <> · <a className="dp-link" href={live.runUrl} target="_blank" rel="noopener noreferrer">run</a></>}</p>
          {live.checkStatus && live.checkStatus !== 'ok' && live.checkNote && <p className="dp-badtext dp-small"><AlertCircle size={13} /> {live.checkNote}</p>}
          {live.note && <p className="dp-muted dp-small">{live.note}</p>}
        </div>
      ) : <p className="dp-muted dp-small">No deploy recorded yet. The CMS reads GitHub every two minutes.</p>}
      {going && (
        <div className="dp-going" role="status">
          <span className={`dp-pill ${STATUS[going.status].cls}`}>{STATUS[going.status].label}</span>
          <span className="dp-small"><strong className="dp-mono">{going.imageTag}</strong> · {KIND[going.kind]} by {going.byName ?? 'GitHub'}</span>
          {going.runUrl && <a className="dp-link dp-small" href={going.runUrl} target="_blank" rel="noopener noreferrer">Watch in GitHub</a>}
        </div>
      )}
      {e.head && live && e.head.sha !== live.sha && !going && (
        <p className="dp-warntext dp-small">{e.branch} is at {short(e.head.sha)} ({e.head.title}), which is not live here yet.</p>
      )}
      {canDeploy && (
        <div className="dp-actions">
          <button className="hw-btn" disabled={busy || Boolean(going)} onClick={() => run(() => deployService.redeploy(site, e.env as Env))}><RefreshCw size={14} /> Redeploy</button>
          <button className="hw-btn" disabled={busy || Boolean(going) || !e.rollbackTo}
            title={e.rollbackTo ? undefined : 'No earlier good deploy yet'}
            onClick={() => run(() => deployService.rollback(site, e.env as Env), `Roll ${label} back to ${e.rollbackTo?.imageTag}? It deploys that earlier image without building.`)}>
            <RotateCcw size={14} /> Roll back{e.rollbackTo ? ` to ${e.rollbackTo.imageTag}` : ''}
          </button>
        </div>
      )}
    </section>
  );
}

export default function DeploysTab({ site }: { site: Site }) {
  const [o, setO] = useState<DeployOverview | null>(null);
  const [canDeploy, setCanDeploy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    deployService.overview(site).then(r => { setO(r.data); setCanDeploy(r.canDeploy); setError(null); }).catch(e => setError(deployError(e)));
  }, [site]);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 30_000);
    return () => window.clearInterval(t);
  }, [load]);

  const run = async (f: () => Promise<{ message?: string }>, confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    try { const r = await f(); toast.success(r.message ?? 'Started.'); load(); } catch (e) { toast.error(deployError(e)); } finally { setBusy(false); }
  };
  const refresh = async () => {
    setBusy(true);
    try { const r = await deployService.refresh(site); setO(r.data); setCanDeploy(r.canDeploy); } catch (e) { toast.error(deployError(e)); } finally { setBusy(false); }
  };

  if (error) return <p className="dp-alert wa-pad"><AlertCircle size={15} /> {error}</p>;
  if (!o) return <p className="hw-muted wa-pad">Loading…</p>;

  return (
    <div className="dp-wrap">
      <div className="dp-top">
        <p className="dp-muted dp-small">
          <a className="dp-link" href={o.repoUrl} target="_blank" rel="noopener noreferrer">{o.repo}</a> · Prod {o.autoRollback ? 'rolls back by itself when its check fails twice' : 'does not roll back by itself'}
        </p>
        <button className="hw-btn" disabled={busy} onClick={refresh}><RefreshCw size={14} /> Read GitHub now</button>
      </div>
      {o.problem && (
        <div className="dp-alert" role="alert">
          <AlertCircle size={15} />
          <div>
            <strong>{o.problem}</strong>
            {!o.gitHubReady && <p className="dp-small">Create the NexEagle CMS GitHub App in the Nexeagle-HealthCareAI organisation, install it on NexEagleWebsite and DoctorDekhoWeb, and set GitHub__AppId and GitHub__PrivateKey on the CMS API server.</p>}
          </div>
        </div>
      )}

      <div className="dp-envs">
        <EnvCard site={site} e={o.dev} canDeploy={canDeploy && o.gitHubReady} busy={busy} run={run} />
        <section className="dp-promote" aria-label="Promote dev to Prod">
          <ArrowUpCircle size={22} aria-hidden="true" />
          <strong>{o.toPromote.length === 0 ? 'Prod has everything on dev' : `${o.toPromote.length} commit${o.toPromote.length === 1 ? '' : 's'} waiting for Prod`}</strong>
          {o.toPromote.length > 0 && <ul className="dp-commits">{o.toPromote.slice(0, 6).map(c => <li key={c.sha}><span className="dp-mono">{short(c.sha)}</span> {c.title}</li>)}</ul>}
          {o.toPromote.length > 6 && <span className="dp-muted dp-small">and {o.toPromote.length - 6} more</span>}
          {canDeploy && o.gitHubReady && (
            <button className="hw-btn hw-btn-primary" disabled={busy || o.toPromote.length === 0 || Boolean(o.prod.running)}
              onClick={() => run(() => deployService.promote(site), `Merge dev into main and deploy ${o.toPromote.length} commit${o.toPromote.length === 1 ? '' : 's'} to Prod?`)}>
              <Rocket size={14} /> Promote to Prod
            </button>
          )}
          <span className="dp-muted dp-small">Goes ahead only when Dev runs the newest commit and passed its check.</span>
        </section>
        <EnvCard site={site} e={o.prod} canDeploy={canDeploy && o.gitHubReady} busy={busy} run={run} />
      </div>

      <section className="dp-card" aria-label="Recent deploys">
        <h3 className="dp-h3">Recent deploys</h3>
        {o.recent.length === 0 ? <p className="dp-muted dp-small">None yet.</p> : (
          <div className="dp-table-box">
            <table className="dp-table">
              <thead><tr><th scope="col">When</th><th scope="col">Where</th><th scope="col">Image</th><th scope="col">What</th><th scope="col">State</th><th scope="col">By</th></tr></thead>
              <tbody>
                {o.recent.map(d => (
                  <tr key={d.deployId}>
                    <td>{when(d.startedAt)}</td>
                    <td>{d.env === 'dev' ? 'Dev' : 'Prod'}</td>
                    <td className="dp-mono">{d.runUrl ? <a className="dp-link" href={d.runUrl} target="_blank" rel="noopener noreferrer">{d.imageTag}</a> : d.imageTag}</td>
                    <td><span className="dp-kind">{KIND[d.kind]}</span> {d.commitTitle}{d.note && <div className="dp-muted dp-small">{d.note}</div>}</td>
                    <td><Badge row={d} /></td>
                    <td>{d.byName ?? 'GitHub'}</td>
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
