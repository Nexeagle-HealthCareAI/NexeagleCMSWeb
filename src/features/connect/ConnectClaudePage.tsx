import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Link2, X } from 'lucide-react';
import { connectProblem, connectService, deniedUrl, goTo, readConnectRequest, type ConnectPreview } from './connectService';
import './connect.css';

/**
 * Connect Claude: opened by Claude (through the API's /oauth/authorize) when a team member adds the
 * NexEagle CMS connector. They are signed in by now (the route is protected). The lists come from their own
 * role, so the promise here is the one the connector keeps. Allow sends them back to Claude with a code.
 */
export default function ConnectClaudePage() {
  const location = useLocation();
  const request = useMemo(() => readConnectRequest(location.search), [location.search]);
  const [preview, setPreview] = useState<ConnectPreview | null>(null);
  const [error, setError] = useState<string | null>(request ? null : 'This link to connect Claude is not complete. Start again from Claude.');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!request) return;
    let live = true;
    connectService.preview(request)
      .then(p => { if (live) setPreview(p); })
      .catch(err => { if (live) setError(connectProblem(err, 'Could not check this link to connect Claude. Start again from Claude.')); });
    return () => { live = false; };
  }, [request]);

  const allow = async () => {
    if (!request) return;
    setBusy(true);
    setError(null);
    try {
      goTo.assign(await connectService.allow(request));
    } catch (err) {
      setError(connectProblem(err, 'Could not connect Claude. Try again.'));
      setBusy(false);
    }
  };

  // Cancel goes back to Claude only once the API has confirmed the address belongs to the app.
  const cancel = () => { if (request && preview) goTo.assign(deniedUrl(request)); };

  return (
    <div className="cc-page">
      <aside className="cc-side">
        <div className="cc-brand">NexEagle CMS</div>
        <h2>Work on the CMS from Claude</h2>
        <p>Ask Claude what is on your plate, draft a Health Wiki article and check it for SEO, look up keywords and Google figures, or move an item along on the board. It works as you, so it sees only what you can see and does only what your role allows.</p>
        <p className="cc-side-foot">You can disconnect any time in My profile → Connected apps.</p>
      </aside>

      <main className="cc-main">
        <div className="cc-card">
          <div className="cc-head">
            <span className="cc-icon" aria-hidden="true"><Link2 size={24} /></span>
            <div>
              <h1>Connect {preview?.appName ?? 'Claude'} to the NexEagle CMS?</h1>
              {preview && <p className="cc-sub">Signed in as <b>{preview.userName}</b> · goes back to {preview.redirectHost}</p>}
            </div>
          </div>

          {!preview && !error && <p className="cc-hint">Checking…</p>}
          {error && <p className="cc-error" role="alert">{error}</p>}

          {preview && !preview.allowed && (
            <p className="cc-error" role="alert">Your role does not include using the CMS from Claude. Ask an admin to give you “Use the CMS from Claude”.</p>
          )}

          {preview && preview.allowed && (
            <>
              <section aria-labelledby="cc-can" className="cc-list">
                <h3 id="cc-can">Claude will be able to</h3>
                <ul>{preview.canDo.map(c => <li key={c}><Check size={18} className="cc-yes" aria-hidden="true" /><span>{c}</span></li>)}</ul>
              </section>
              <section aria-labelledby="cc-never" className="cc-list cc-never">
                <h3 id="cc-never">Claude will never</h3>
                <ul>{preview.neverDo.map(c => <li key={c}><X size={18} className="cc-no" aria-hidden="true" /><span>{c}</span></li>)}</ul>
              </section>
              <p className="cc-hint">Everything Claude does is saved under your name, marked “via Claude”. The connection ends after 30 days without use, when you disconnect, or when your account is switched off.</p>
            </>
          )}

          <div className="cc-actions">
            <button type="button" className="cc-btn" onClick={cancel} disabled={busy || !preview}>Cancel</button>
            {preview?.allowed && <button type="button" className="cc-btn cc-btn-primary" onClick={() => void allow()} disabled={busy}>{busy ? 'Connecting…' : 'Allow'}</button>}
          </div>
        </div>
      </main>
    </div>
  );
}
