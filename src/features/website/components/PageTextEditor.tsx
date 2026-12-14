import { useEffect, useState } from 'react';
import { Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { FaqItem, PageText, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { count } from '../websiteUtils';

// The text of one page, for Today, Page text and Local coverage alike. Least work first: a page with no text opens
// with the CMS's suggestion already filled in (from the searches that show it), and someone who can publish puts it
// live with one tap. Someone who can only edit saves it for review. Nothing changes on the site until it is applied.

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

interface Form { mainKeyword: string; title: string; description: string; intro: string; faq: FaqItem[]; note: string }
const EMPTY: Form = { mainKeyword: '', title: '', description: '', intro: '', faq: [], note: '' };

export default function PageTextEditor({ site, path, label, can, onClose, onChanged, drawer = false }: {
  site: Site; path: string; label?: string | null; can: WebsiteCan; onClose: () => void; onChanged: () => void; drawer?: boolean;
}) {
  const [page, setPage] = useState<PageText | null>(null);
  const [f, setF] = useState<Form>(EMPTY);
  const [suggested, setSuggested] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const fill = (p: PageText) => {
    const src = p.draft ?? p;
    setPage(p);
    setF({ mainKeyword: p.mainKeyword ?? '', title: src.title ?? '', description: src.description ?? '', intro: src.intro ?? '', faq: src.faq ?? [], note: p.draft?.note ?? '' });
  };

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const p = await websiteService.page(site, path);
        if (!live) return;
        fill(p);
        // Nothing written yet: start from the CMS's suggestion instead of an empty form.
        if (!p.draft && !p.liveAt && can.edit) {
          const s = await websiteService.suggest(site, path).catch(() => null);
          if (live && s) {
            setF({ mainKeyword: s.mainKeyword ?? '', title: s.title ?? '', description: s.description ?? '', intro: s.intro ?? '', faq: s.faq ?? [], note: s.note ?? '' });
            setSuggested(true);
          }
        }
      } catch (e) { if (live) setError(websiteError(e)); }
    })();
    return () => { live = false; };
  }, [site, path, can.edit]);

  // A side panel closes with Escape, like any other.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer, onClose]);

  const payload = () => ({
    site, path, mainKeyword: f.mainKeyword || null, title: f.title || null, description: f.description || null, intro: f.intro || null,
    faq: f.faq.filter(x => x.q.trim() && x.a.trim()), note: f.note || null,
  });

  const run = async (steps: () => Promise<PageText>, message: string) => {
    setBusy(true);
    setDone(null);
    try { fill(await steps()); setSuggested(false); setError(null); setDone(message); onChanged(); }
    catch (e) { setError(websiteError(e)); }
    finally { setBusy(false); }
  };

  const applyNow = () => run(async () => { await websiteService.saveDraft(payload()); return websiteService.apply(site, path); }, 'Live. Doctor Dekho shows it within a few minutes.');
  const saveOnly = () => run(() => websiteService.saveDraft(payload()), can.publish ? 'Saved as a draft. Apply it when ready.' : 'Sent for review. Someone who can publish will apply it.');
  const discard = () => run(() => websiteService.discard(site, path), 'Draft discarded.');

  const setFaq = (i: number, patch: Partial<FaqItem>) => setF(cur => ({ ...cur, faq: cur.faq.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const tl = count(f.title);
  const dl = count(f.description);
  const ro = !can.edit || busy;
  const nothing = !f.title.trim() && !f.description.trim() && !f.intro.trim() && f.faq.every(x => !x.q.trim());

  return (
    <>
    {drawer && <div className="ws-backdrop" onClick={onClose} aria-hidden="true" />}
    <aside className={`wa-chart-card gg-detail ws-editor${drawer ? ' ws-drawer' : ''}`} aria-label="Page text">
      <div className="wa-row wa-between ws-ed-head">
        <div className="ws-ed-title">
          <b>{label || path}</b>
          {label && <span className="hw-muted wa-small ws-break">{path}</span>}
        </div>
        <button type="button" className="hw-btn" onClick={onClose} aria-label="Close"><X size={15} /></button>
      </div>
      {!page ? <p className="hw-muted">{error ?? 'Loading…'}</p> : (
        <>
          <p className="hw-muted wa-small">
            {suggested ? <span className="ws-sugg"><Sparkles size={13} /> Suggested by the CMS from the searches for this page. Check it, change anything, then {can.publish ? 'apply' : 'send it'}.</span>
              : page.draft ? `Draft by ${page.draft.byName ?? 'someone'}, ${when(page.draft.at)}: not live yet.`
                : page.liveAt ? `Live since ${when(page.liveAt)}${page.liveByName ? ` (${page.liveByName})` : ''}.` : 'This page shows Doctor Dekho’s own template text.'}
            {' '}<a href={page.url} target="_blank" rel="noreferrer">Open the page</a>
          </p>

          <div className="ws-serp" aria-label="How it may look on Google">
            <span className="ws-serp-url">{page.url}</span>
            <span className="ws-serp-title">{f.title || page.title || 'Template title'}</span>
            <span className="ws-serp-desc">{f.description || page.description || 'Template description'}</span>
          </div>

          <div className="wa-row kw-gap6 gg-wrap ws-actions">
            {can.publish && <button type="button" className="hw-btn hw-btn-primary" disabled={busy || nothing} onClick={applyNow}>{busy ? 'Working…' : 'Apply now'}</button>}
            {can.edit && <button type="button" className={`hw-btn${can.publish ? '' : ' hw-btn-primary'}`} disabled={busy || nothing} onClick={saveOnly}>{can.publish ? 'Save as draft' : 'Send for review'}</button>}
            {can.edit && page.draft && <button type="button" className="hw-btn" disabled={busy} onClick={discard}>Discard the draft</button>}
          </div>
          {error && <p className="hw-err">{error}</p>}
          {done && <p className="hw-ok wa-small" role="status">{done}</p>}

          <fieldset disabled={ro} className="kw-fs">
            <label className="wa-field"><span>Title <em className={tl > 60 || (tl > 0 && tl < 30) ? 'ws-over' : 'hw-muted'}>{tl}/60</em></span>
              <input value={f.title} maxLength={200} onChange={e => setF({ ...f, title: e.target.value })} /></label>
            <label className="wa-field"><span>Description <em className={dl > 160 || (dl > 0 && dl < 120) ? 'ws-over' : 'hw-muted'}>{dl}/160</em></span>
              <textarea rows={3} value={f.description} maxLength={400} onChange={e => setF({ ...f, description: e.target.value })} /></label>
            <details className="ws-more" open={!drawer}>
              <summary>Intro, questions and search phrase</summary>
              {site === 'nexeagle' && <p className="hw-muted wa-small">nexeagle.com uses only the title and description; its pages are laid out by hand, so an intro or questions here are kept but not shown.</p>}
              <label className="wa-field"><span>Intro shown at the top of the page</span>
                <textarea rows={4} value={f.intro} maxLength={4000} onChange={e => setF({ ...f, intro: e.target.value })} /></label>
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
              <label className="wa-field"><span>Main search phrase</span><input value={f.mainKeyword} onChange={e => setF({ ...f, mainKeyword: e.target.value })} /></label>
            </details>
          </fieldset>
          {!can.edit && <p className="hw-muted wa-small">Your role can read page text but not change it.</p>}
        </>
      )}
    </aside>
    </>
  );
}
