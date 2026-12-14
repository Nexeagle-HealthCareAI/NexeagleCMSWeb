import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { PageCheck } from '../types';
import { websiteError, websiteService } from '../services/websiteService';

// Manage Website → Check a page: reads a live Doctor Dekho or nexeagle.com page and checks what Google reads first.

export default function CheckTab() {
  const [url, setUrl] = useState('');
  const [keyword, setKeyword] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PageCheck | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = async () => {
    setBusy(true);
    setError(null);
    try { setResult(await websiteService.check(url.trim(), keyword.trim())); }
    catch (e) { setResult(null); setError(websiteError(e)); }
    finally { setBusy(false); }
  };

  return (
    <div className="wa-pad">
      <form className="wa-row kw-gap6 gg-wrap ws-checkform" onSubmit={e => { e.preventDefault(); if (url.trim()) void check(); }}>
        <label className="wa-field ws-grow"><span>Page</span><input value={url} onChange={e => setUrl(e.target.value)} placeholder="/specialties/urology/purnea-bihar or a full address" /></label>
        <label className="wa-field"><span>Search phrase (optional)</span><input value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="urologist in purnia" /></label>
        <button type="submit" className="hw-btn hw-btn-primary" disabled={busy || !url.trim()}>{busy ? 'Checking…' : 'Check'}</button>
      </form>
      {error && <p className="hw-err">{error}</p>}
      {result && (
        <section className="wa-chart-card" aria-label="Check result">
          <h3 className="wa-h3">{result.passed} of {result.checks.length} pass</h3>
          <p className="hw-muted wa-small ws-break">{result.url} · answered {result.status} in {result.milliseconds} ms · {result.words} words · {result.internalLinks} links</p>
          <dl className="ws-dl">
            <dt>Title</dt><dd>{result.title ?? '(none)'}</dd>
            <dt>Description</dt><dd>{result.description ?? '(none)'}</dd>
            <dt>Headings</dt><dd>{result.headings.length ? result.headings.slice(0, 6).join(' · ') : '(none)'}</dd>
            <dt>Structured data</dt><dd>{result.schemaTypes.length ? result.schemaTypes.join(', ') : '(none)'}</dd>
          </dl>
          <ul className="ws-checks">
            {[...result.checks].sort((a, b) => Number(a.pass) - Number(b.pass)).map(c => (
              <li key={c.name}>
                {c.pass ? <CheckCircle2 size={15} className="wa-ck-ok" aria-label="Pass" /> : <XCircle size={15} className="ws-bad-ic" aria-label="Fix" />}
                <span><b>{c.name}</b> <span className="wa-small">{c.advice}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
