import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { FaqItem, PageText, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { Empty } from '../../keywords/components/shared';
import { count } from '../websiteUtils';

// Manage Website → Page text: the title, description, intro and questions a page shows. A change is saved as a
// draft beside the live text (by the team or by Claude) and goes live only when someone with website.publish applies
// it. Pages with no text keep Doctor Dekho's own templates.

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export default function PagesTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [params, setParams] = useSearchParams();
  const path = params.get('path');
  const [list, setList] = useState<PageText[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [newPath, setNewPath] = useState('');

  useEffect(() => {
    let live = true;
    websiteService.pages(site).then(p => { if (live) { setList(p); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, version]);

  const openPath = (p: string | null) => {
    const next = new URLSearchParams(params);
    if (p) next.set('path', p); else next.delete('path');
    setParams(next, { replace: true });
  };

  const typed = newPath.trim().replace(/^https?:\/\/[^/]+/i, '');

  return (
    <div className="wa-pad gg-split">
      <div className="gg-main">
        <form className="wa-row kw-gap6 gg-wrap" onSubmit={e => { e.preventDefault(); if (typed) { openPath(typed.startsWith('/') ? typed : `/${typed}`); setNewPath(''); } }}>
          <label className="wa-field ws-grow"><span>Open a page by its address</span>
            <input value={newPath} onChange={e => setNewPath(e.target.value)} placeholder="/specialties/urology/purnea-bihar" />
          </label>
          <button type="submit" className="hw-btn" disabled={!typed}>Open</button>
        </form>
        {error && <p className="hw-err">{error}</p>}
        {!list ? <p className="hw-muted">Loading…</p> : list.length === 0 ? (
          <Empty>No page has its own text yet. Open a page from Local coverage or Today, or type its address above.</Empty>
        ) : (
          <ul className="kw-list" aria-label="Pages with text">
            {list.map(p => (
              <li key={p.path}>
                <button type="button" className="ws-link" onClick={() => openPath(p.path)} aria-pressed={p.path === path}>{p.path}</button>
                <span className="wa-row kw-gap6">
                  {p.draft && <span className="ws-st ws-warn">Draft waiting</span>}
                  {p.liveAt && <span className="ws-st ws-ok">Live</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {path && <Editor key={`${site}${path}`} site={site} path={path} can={can} onClose={() => openPath(null)} onChanged={() => setVersion(v => v + 1)} />}
    </div>
  );
}

function Editor({ site, path, can, onClose, onChanged }: { site: Site; path: string; can: WebsiteCan; onClose: () => void; onChanged: () => void }) {
  const [page, setPage] = useState<PageText | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [f, setF] = useState({ mainKeyword: '', title: '', description: '', intro: '', faq: [] as FaqItem[], note: '' });

  const fill = (p: PageText) => {
    const src = p.draft ?? p;
    setPage(p);
    setF({
      mainKeyword: p.mainKeyword ?? '', title: src.title ?? '', description: src.description ?? '', intro: src.intro ?? '',
      faq: src.faq.length ? src.faq : [], note: p.draft?.note ?? '',
    });
  };

  useEffect(() => {
    let live = true;
    websiteService.page(site, path).then(p => { if (live) fill(p); }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, path]);

  const run = async (what: () => Promise<PageText>, done: string) => {
    setBusy(true);
    setNote(null);
    try { fill(await what()); setError(null); setNote(done); onChanged(); }
    catch (e) { setError(websiteError(e)); }
    finally { setBusy(false); }
  };

  const save = () => run(() => websiteService.saveDraft({
    site, path, mainKeyword: f.mainKeyword || null, title: f.title || null, description: f.description || null, intro: f.intro || null,
    faq: f.faq.filter(x => x.q.trim() && x.a.trim()), note: f.note || null,
  }), 'Draft saved. Nothing changes on the site until it is applied.');

  const setFaq = (i: number, patch: Partial<FaqItem>) => setF(cur => ({ ...cur, faq: cur.faq.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const tl = count(f.title);
  const dl = count(f.description);
  const ro = !can.edit || busy;

  return (
    <aside className="wa-chart-card gg-detail ws-editor" aria-label="Page text">
      <div className="wa-row wa-between">
        <b className="kw-ptitle ws-break">{path}</b>
        <button type="button" className="hw-btn" onClick={onClose}>Close</button>
      </div>
      {!page ? <p className="hw-muted">{error ?? 'Loading…'}</p> : (
        <>
          <p className="hw-muted wa-small">
            {page.liveAt ? `Live since ${when(page.liveAt)}${page.liveByName ? ` (${page.liveByName})` : ''}.` : 'This page shows Doctor Dekho’s own template text.'}
            {page.draft && ` Draft by ${page.draft.byName ?? 'someone'}, ${when(page.draft.at)}: not live yet.`}
            {' '}<a href={page.url} target="_blank" rel="noreferrer">Open the page</a>
          </p>

          <div className="ws-serp" aria-label="How it may look on Google">
            <span className="ws-serp-url">{page.url}</span>
            <span className="ws-serp-title">{f.title || page.title || 'Template title'}</span>
            <span className="ws-serp-desc">{f.description || page.description || 'Template description'}</span>
          </div>

          <fieldset disabled={ro} className="kw-fs">
            <label className="wa-field"><span>Main search phrase</span><input value={f.mainKeyword} onChange={e => setF({ ...f, mainKeyword: e.target.value })} placeholder="urologist in purnia" /></label>
            <label className="wa-field"><span>Title <em className={tl > 60 || (tl > 0 && tl < 30) ? 'ws-over' : 'hw-muted'}>{tl}/60</em></span>
              <input value={f.title} maxLength={200} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Best Urologist in Purnia: Book a Visit" /></label>
            <label className="wa-field"><span>Description <em className={dl > 160 || (dl > 0 && dl < 120) ? 'ws-over' : 'hw-muted'}>{dl}/160</em></span>
              <textarea rows={3} value={f.description} maxLength={400} onChange={e => setF({ ...f, description: e.target.value })} /></label>
            <label className="wa-field"><span>Intro shown at the top of the page</span>
              <textarea rows={5} value={f.intro} maxLength={4000} onChange={e => setF({ ...f, intro: e.target.value })} placeholder="A short, plain introduction for people in the town." /></label>
            <div className="wa-field">
              <span>Questions people ask</span>
              {f.faq.map((x, i) => (
                <div key={i} className="ws-faq">
                  <input aria-label={`Question ${i + 1}`} value={x.q} onChange={e => setFaq(i, { q: e.target.value })} placeholder="Question" />
                  <textarea aria-label={`Answer ${i + 1}`} rows={2} value={x.a} onChange={e => setFaq(i, { a: e.target.value })} placeholder="Answer" />
                  <button type="button" className="hw-btn" aria-label={`Remove question ${i + 1}`} onClick={() => setF({ ...f, faq: f.faq.filter((_, j) => j !== i) })}><Trash2 size={13} /></button>
                </div>
              ))}
              {f.faq.length < 12 && <button type="button" className="hw-btn" onClick={() => setF({ ...f, faq: [...f.faq, { q: '', a: '' }] })}><Plus size={13} /> Add a question</button>}
            </div>
            <label className="wa-field"><span>Why (the searches it answers)</span><input value={f.note} maxLength={1000} onChange={e => setF({ ...f, note: e.target.value })} /></label>
          </fieldset>

          {error && <p className="hw-err">{error}</p>}
          {note && <p className="hw-ok wa-small" role="status">{note}</p>}
          <div className="wa-row kw-gap6 gg-wrap">
            {can.edit && <button type="button" className="hw-btn hw-btn-primary" disabled={busy} onClick={save}>Save draft</button>}
            {can.publish && page.draft && <button type="button" className="hw-btn hw-btn-primary" disabled={busy} onClick={() => run(() => websiteService.apply(site, path), 'Live. Doctor Dekho shows it within a few minutes.')}>Apply the draft</button>}
            {can.edit && page.draft && <button type="button" className="hw-btn" disabled={busy} onClick={() => run(() => websiteService.discard(site, path), 'Draft discarded.')}>Discard the draft</button>}
          </div>
          {!can.edit && <p className="hw-muted wa-small">Your role can read page text but not change it.</p>}
          {can.edit && !can.publish && page.draft && <p className="hw-muted wa-small">Someone with permission to publish applies the draft.</p>}
        </>
      )}
    </aside>
  );
}
