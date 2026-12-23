import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { WebsiteCan } from '../access';
import { websiteError } from '../services/websiteService';
import {
  siteContentService, type SectionKey, type SectionValue, type SiteContact, type SiteContent, type SiteCustomers, type SiteFaqs, type SiteNotice,
  type SiteNumbers, type SiteSection,
} from './siteContentService';

// Manage Website → Site content (nexeagle.com only): the homepage numbers, customers, contact details, questions and
// answers, and the notice bar. Saving keeps a draft; nexeagle.com changes only when someone with website.publish
// publishes. A section never published shows the text the site was built with.

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const move = <T,>(xs: T[], i: number, d: -1 | 1) => { const ys = [...xs]; const j = i + d; if (j < 0 || j >= ys.length) return ys; [ys[i], ys[j]] = [ys[j], ys[i]]; return ys; };

export default function SiteContentTab({ can }: { can: WebsiteCan }) {
  const [data, setData] = useState<SiteContent | null>(null);
  const [key, setKey] = useState<SectionKey>('numbers');
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { siteContentService.get().then(setData).catch(e => setError(websiteError(e))); }, []);

  const replace = (s: SiteSection) => setData(d => (d ? { ...d, sections: d.sections.map(x => (x.key === s.key ? s : x)) } : d));
  const run = async (what: () => Promise<{ message: string }>) => {
    setBusy(true); setNote(null); setError(null);
    try { const r = await what(); setNote(r.message); } catch (e) { setError(websiteError(e)); } finally { setBusy(false); }
  };

  if (error && !data) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  const changed = data.sections.filter(s => s.changed);
  const section = data.sections.find(s => s.key === key)!;

  return (
    <div className="wa-pad">
      {changed.length > 0 && (
        <div className="stc-banner" role="status">
          <span><b>{changed.length === 1 ? '1 change' : `${changed.length} changes`} not on the site yet:</b> {changed.map(s => s.name).join(', ')}. Nothing changes on nexeagle.com until you publish.</span>
          {can.publish
            ? <button type="button" className="hw-btn hw-btn-primary" disabled={busy} onClick={() => run(async () => { const r = await siteContentService.publish(); setData(r.data); return r; })}>Publish to nexeagle.com</button>
            : <span className="hw-muted wa-small">Someone with website.publish puts it live.</span>}
        </div>
      )}
      {note && <p className="hw-ok wa-small" role="status">{note}</p>}
      {error && <p className="hw-err wa-small">{error}</p>}

      <div className="gg-split stc-layout">
        <nav className="stc-sections" aria-label="Sections">
          {data.sections.map(s => {
            const tag = s.changed ? 'Changed, not published' : s.key === 'notice' && !(s.published as SiteNotice).on ? 'Off' : '';
            return (
              <button key={s.key} type="button" className={`stc-section${s.key === key ? ' on' : ''}`} aria-current={s.key === key} onClick={() => { setKey(s.key); setNote(null); setError(null); }}>
                <span className="wa-row wa-between"><b>{s.name}</b>{tag && <span className={`stc-tag${s.changed ? ' changed' : ''}`}>{tag}</span>}</span>
                <span className="hw-muted wa-small">{s.where}</span>
              </button>
            );
          })}
          <p className="hw-muted wa-small stc-more">Page titles and descriptions are in Pages. Team and guides still change in the site's code.</p>
        </nav>
        <section className="gg-main wa-chart-card" aria-label={section.name}>
          <Editor key={`${section.key}:${section.draftAt ?? ''}:${section.publishedAt ?? ''}`} section={section} can={can} busy={busy}
            onSave={(v) => run(async () => { const r = await siteContentService.save(section.key, v as never); replace(r.data as SiteSection); return r; })}
            onDiscard={() => run(async () => { const r = await siteContentService.discard(section.key); replace(r.data); return r; })} />
        </section>
      </div>
    </div>
  );
}

function Editor({ section, can, busy, onSave, onDiscard }: { section: SiteSection; can: WebsiteCan; busy: boolean; onSave: (v: SectionValue[SectionKey]) => void; onDiscard: () => void }) {
  const [v, setV] = useState(section.draft);
  const dirty = JSON.stringify(v) !== JSON.stringify(section.draft);
  const ro = !can.edit || busy;

  return (
    <div>
      <div className="wa-row wa-between gg-wrap">
        <h2 className="wa-h3">{section.name}{section.changed && <span className="stc-tag changed">Changed, not published</span>}</h2>
        <div className="wa-row kw-gap6">
          {section.changed && can.edit && <button type="button" className="hw-btn" disabled={busy} onClick={onDiscard}>Discard draft</button>}
          {can.edit && <button type="button" className="hw-btn hw-btn-primary" disabled={busy || !dirty} onClick={() => onSave(v)}>Save draft</button>}
        </div>
      </div>
      <p className="hw-muted wa-small">
        Shown on: {section.where}.{' '}
        {section.fromSiteCode ? 'The site shows the text it was built with until this is first published.' : `Published by ${section.publishedByName}, ${when(section.publishedAt)}.`}
        {section.changed && section.draftByName && ` Draft by ${section.draftByName}, ${when(section.draftAt)}.`}
      </p>
      <fieldset className="kw-fs stc-fields" disabled={ro}>
        {section.key === 'numbers' && <NumbersEdit v={v as SiteNumbers} set={setV} />}
        {section.key === 'customers' && <CustomersEdit v={v as SiteCustomers} set={setV} />}
        {section.key === 'contact' && <ContactEdit v={v as SiteContact} set={setV} />}
        {section.key === 'faqs' && <FaqsEdit v={v as SiteFaqs} set={setV} />}
        {section.key === 'notice' && <NoticeEdit v={v as SiteNotice} set={setV} />}
      </fieldset>
      {!can.edit && <p className="hw-muted wa-small">Your role can see the site content but not change it.</p>}
    </div>
  );
}

type Set<T> = (v: T) => void;

function NumbersEdit({ v, set }: { v: SiteNumbers; set: Set<SiteNumbers> }) {
  const items = v.items;
  const put = (i: number, k: 'value' | 'label', x: string) => set({ ...v, items: items.map((n, j) => (j === i ? { ...n, [k]: x } : n)) });
  const room = 4 - (v.liveSitesFromCustomers ? 1 : 0);
  return (
    <>
      <ul className="stc-rows">
        {items.map((n, i) => (
          <li key={i} className="stc-num">
            <label className="wa-field"><span>Figure</span><input value={n.value} onChange={e => put(i, 'value', e.target.value)} placeholder="10,000+" /></label>
            <label className="wa-field"><span>What it counts</span><input value={n.label} onChange={e => put(i, 'label', e.target.value)} placeholder="patients served on 1HMS" /></label>
            <button type="button" className="ws-linkbtn" aria-label={`Remove ${n.label || 'number'}`} onClick={() => set({ ...v, items: items.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
          </li>
        ))}
      </ul>
      {items.length < room && <button type="button" className="ws-linkbtn" onClick={() => set({ ...v, items: [...items, { value: '', label: '' }] })}><Plus size={13} /> Add a number</button>}
      <label className="stc-check"><input type="checkbox" checked={v.liveSitesFromCustomers} onChange={e => set({ ...v, liveSitesFromCustomers: e.target.checked })} />
        Count live sites from the Customers list, so the homepage and footer always agree</label>
      <p className="hw-muted wa-small">Use only figures you can stand behind if a hospital asks where they come from.</p>
    </>
  );
}

function CustomersEdit({ v, set }: { v: SiteCustomers; set: Set<SiteCustomers> }) {
  const items = v.items;
  const put = (i: number, patch: Partial<SiteCustomers['items'][number]>) => set({ items: items.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const blank = { id: '', name: '', place: '', state: 'Bihar', type: 'Hospital', url: null, logo: null, initials: '', shown: true };
  return (
    <>
      <p className="hw-muted wa-small">Shown on Customers, the pages for hospitals and clinics, the footer count and the homepage. Ask each customer before adding their name.</p>
      <div className="ws-table-wrap">
        <table className="ws-table stc-table" aria-label="Customers">
          <thead><tr><th>Name</th><th>Town</th><th>State</th><th>Kind</th><th>Link</th><th>Logo</th><th>Shown</th><th aria-label="Order" /></tr></thead>
          <tbody>
            {items.map((c, i) => (
              <tr key={i}>
                <td><input value={c.name} onChange={e => put(i, { name: e.target.value })} aria-label="Name" placeholder="Hospital name" /></td>
                <td><input value={c.place ?? ''} onChange={e => put(i, { place: e.target.value || null })} aria-label="Town" /></td>
                <td><input value={c.state ?? ''} onChange={e => put(i, { state: e.target.value || null })} aria-label="State" className="stc-short" /></td>
                <td><input value={c.type} onChange={e => put(i, { type: e.target.value })} aria-label="Kind" list="sc-kinds" /></td>
                <td><input value={c.url ?? ''} onChange={e => put(i, { url: e.target.value || null })} aria-label="Link" placeholder="https://" /></td>
                <td><input value={c.logo ?? ''} onChange={e => put(i, { logo: e.target.value || null })} aria-label="Logo" placeholder="/assets/… or empty for initials" /></td>
                <td><input type="checkbox" checked={c.shown} onChange={e => put(i, { shown: e.target.checked })} aria-label={`Show ${c.name}`} /></td>
                <td className="stc-order">
                  <button type="button" className="ws-linkbtn" aria-label="Move up" onClick={() => set({ items: move(items, i, -1) })}><ArrowUp size={13} /></button>
                  <button type="button" className="ws-linkbtn" aria-label="Move down" onClick={() => set({ items: move(items, i, 1) })}><ArrowDown size={13} /></button>
                  <button type="button" className="ws-linkbtn" aria-label={`Remove ${c.name}`} onClick={() => set({ items: items.filter((_, j) => j !== i) })}><Trash2 size={13} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <datalist id="sc-kinds"><option value="Hospital" /><option value="Multispeciality hospital" /><option value="Super speciality hospital" /><option value="Nursing home" /><option value="Diagnostics and imaging" /><option value="Clinic" /></datalist>
      <button type="button" className="ws-linkbtn" onClick={() => set({ items: [...items, blank] })}><Plus size={13} /> Add a customer</button>
      <p className="hw-muted wa-small">A kind with “diagnos” in it counts as a diagnostic centre; the rest count as hospitals. Untick Shown to take a name off without losing it. A logo must already be on the site (/assets/…); leave it empty to show initials.</p>
    </>
  );
}

function ContactEdit({ v, set }: { v: SiteContact; set: Set<SiteContact> }) {
  const f = (k: keyof SiteContact, label: string, ph?: string) => (
    <label className="wa-field"><span>{label}</span><input value={v[k] ?? ''} onChange={e => set({ ...v, [k]: e.target.value || (k === 'linkedin' ? null : '') })} placeholder={ph} /></label>
  );
  return (
    <>
      <div className="cr-grid">
        {f('phone', 'Phone', '+91 80749 06808')}
        {f('whatsapp', 'WhatsApp', '+91 80749 06808')}
        {f('email', 'Email', 'info@nexeagle.com')}
        {f('office', 'Office', 'Kolkata, West Bengal, India')}
        {f('linkedin', 'LinkedIn page (optional)', 'https://linkedin.com/company/nexeagle')}
      </div>
      <p className="hw-muted wa-small">Used everywhere the site shows them: the footer, the contact page, every WhatsApp button and the company details Google reads. Write numbers with the country code.</p>
    </>
  );
}

function FaqsEdit({ v, set }: { v: SiteFaqs; set: Set<SiteFaqs> }) {
  const items = v.items;
  const put = (i: number, k: 'q' | 'a', x: string) => set({ items: items.map((n, j) => (j === i ? { ...n, [k]: x } : n)) });
  return (
    <>
      <p className="hw-muted wa-small">Shown on the FAQs page and the homepage, and given to Google and AI search as questions and answers. Product pages keep their own.</p>
      <ol className="stc-faqs">
        {items.map((x, i) => (
          <li key={i}>
            <div className="wa-row wa-between"><label className="wa-field stc-grow"><span>Question</span><input value={x.q} onChange={e => put(i, 'q', e.target.value)} /></label>
              <span className="stc-order">
                <button type="button" className="ws-linkbtn" aria-label="Move up" onClick={() => set({ items: move(items, i, -1) })}><ArrowUp size={13} /></button>
                <button type="button" className="ws-linkbtn" aria-label="Move down" onClick={() => set({ items: move(items, i, 1) })}><ArrowDown size={13} /></button>
                <button type="button" className="ws-linkbtn" aria-label={`Remove question ${i + 1}`} onClick={() => set({ items: items.filter((_, j) => j !== i) })}><Trash2 size={13} /></button>
              </span></div>
            <label className="wa-field"><span>Answer</span><textarea rows={3} value={x.a} onChange={e => put(i, 'a', e.target.value)} /></label>
          </li>
        ))}
      </ol>
      <button type="button" className="ws-linkbtn" onClick={() => set({ items: [...items, { q: '', a: '' }] })}><Plus size={13} /> Add a question</button>
    </>
  );
}

function NoticeEdit({ v, set }: { v: SiteNotice; set: Set<SiteNotice> }) {
  return (
    <>
      <label className="stc-check"><input type="checkbox" checked={v.on} onChange={e => set({ ...v, on: e.target.checked })} /> Show the notice bar at the top of every page</label>
      <label className="wa-field"><span>Text <em className="hw-muted">(up to 160 characters)</em></span><input value={v.text} maxLength={160} onChange={e => set({ ...v, text: e.target.value })} placeholder="A short announcement for every visitor" /></label>
      <div className="cr-grid">
        <label className="wa-field"><span>Link words (optional)</span><input value={v.linkText ?? ''} onChange={e => set({ ...v, linkText: e.target.value || null })} placeholder="Read more" /></label>
        <label className="wa-field"><span>Link (optional)</span><input value={v.link ?? ''} onChange={e => set({ ...v, link: e.target.value || null })} placeholder="/solutions/1rad" /></label>
      </div>
      {v.text && (
        <div className="stc-notice-preview" aria-label="Preview">{v.text}{v.linkText && <u> {v.linkText} →</u>}</div>
      )}
    </>
  );
}
