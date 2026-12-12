import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Link2 } from 'lucide-react';
import { connectProblem, connectService, when, type ConnectedApps as Apps } from './connectService';
import './connect.css';

/** My profile → Connected apps: where Claude is connected as you, and a way to end each connection. */
export default function ConnectedApps() {
  const [apps, setApps] = useState<Apps | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    connectService.mine().then(a => { setApps(a); setFailed(false); }).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const disconnect = async (id: string) => {
    setBusy(id);
    try {
      await connectService.disconnect(id);
      toast.success('Disconnected. Claude can no longer reach your board from there.');
      load();
    } catch (err) {
      toast.error(connectProblem(err, 'Could not disconnect. Try again.'));
    } finally {
      setBusy(null);
    }
  };

  const count = apps?.connections.length ?? 0;
  return (
    <section className="pf-card" aria-labelledby="pf-apps">
      <h2 id="pf-apps"><Link2 size={18} aria-hidden="true" /> Connected apps</h2>
      <p className="pf-hint">Apps that work on the Daily Work Board as you. Each can do only what your role allows, and nothing can be deleted from them.</p>
      {failed && <p className="pf-error" role="alert">Your connected apps could not be loaded.</p>}
      {apps && count === 0 && (
        <p className="cc-empty">Claude is not connected. In Claude, open Settings → Connectors and add <b>NexEagle CMS</b>; Claude brings you back here to sign in and allow it.</p>
      )}
      {apps && count > 0 && (
        <>
          <p className="cc-summary">
            <b>Claude</b> · {count} connection{count === 1 ? '' : 's'} · this week {apps.changesThisWeek} change{apps.changesThisWeek === 1 ? '' : 's'} and {apps.commentsThisWeek} comment{apps.commentsThisWeek === 1 ? '' : 's'} through Claude
          </p>
          <div className="cc-table-wrap">
            <table className="cc-table">
              <thead>
                <tr><th scope="col">Connected</th><th scope="col">Last used</th><th scope="col">Ends if unused by</th><th scope="col"><span className="cc-sr">Disconnect</span></th></tr>
              </thead>
              <tbody>
                {apps.connections.map(c => (
                  <tr key={c.connectionId}>
                    <td>{when(c.createdAt)}</td>
                    <td>{c.lastUsedAt ? when(c.lastUsedAt) : 'Not yet'}</td>
                    <td>{new Date(c.endsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="cc-right">
                      <button type="button" className="pf-btn pf-btn-danger" disabled={busy === c.connectionId} onClick={() => void disconnect(c.connectionId)}
                        aria-label={`Disconnect the connection made ${when(c.createdAt)}`}>
                        {busy === c.connectionId ? 'Disconnecting…' : 'Disconnect'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
