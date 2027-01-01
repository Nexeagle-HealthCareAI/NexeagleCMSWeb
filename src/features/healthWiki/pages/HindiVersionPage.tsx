import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Languages } from 'lucide-react';
import { toast } from 'sonner';
import { healthWikiService, errorMessage } from '../services/healthWikiService';
import type { HindiVersion } from '../types';
import TiptapEditor from '../components/TiptapEditor';
import Modal from '../components/Modal';
import '../healthWiki.css';

const STATUS: Record<HindiVersion['status'], string> = { NONE: 'Not started', DRAFT: 'Draft', IN_REVIEW: "With the article's doctor", PUBLISHED: 'Live' };
const PILL: Record<HindiVersion['status'], string> = { NONE: 'DRAFT', DRAFT: 'DRAFT', IN_REVIEW: 'IN_REVIEW', PUBLISHED: 'PUBLISHED' };
const MIN_REASON = 5;
const noop = () => {};

/**
 * An article's Hindi version, for the team. The English is on the left, the Hindi on the right. The team can write it (most useful
 * for an article the team wrote itself), start from an automatic draft, and take a live version down with a reason. A sector
 * update's Hindi is published here; a medical article's goes to the article's doctor, who alone can put it in front of readers.
 */
export default function HindiVersionPage() {
  const { slug = '' } = useParams();
  const [v, setV] = useState<HindiVersion | null>(null);
  const [failed, setFailed] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  // The editor reads its text once; a new draft or a fresh load needs a new one.
  const [editorKey, setEditorKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'' | 'draft' | 'save' | 'submit' | 'take-down'>('');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [downOpen, setDownOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const take = useCallback((next: HindiVersion, resetEditor: boolean) => {
    setV(next);
    setTitle(next.hindi?.title ?? '');
    setDescription(next.hindi?.description ?? '');
    setContent(next.hindi?.content ?? '');
    setDirty(false);
    if (resetEditor) setEditorKey((k) => k + 1);
  }, []);

  const load = useCallback(async () => {
    setFailed('');
    try {
      take(await healthWikiService.getHindi(slug), true);
    } catch (e) {
      setFailed(errorMessage(e, 'Could not load the Hindi version.'));
    }
  }, [slug, take]);
  useEffect(() => { load(); }, [load]);

  const run = async (what: typeof busy, work: () => Promise<HindiVersion>, done: string, resetEditor = false) => {
    setBusy(what);
    try {
      take(await work(), resetEditor);
      toast.success(done);
      return true;
    } catch (e) {
      toast.error(errorMessage(e, 'That did not work. Try again.'));
      return false;
    } finally {
      setBusy('');
    }
  };

  if (failed) {
    return (
      <div className="hw-page">
        <div className="hw-panel"><div className="hw-empty"><AlertTriangle size={32} /><b>{failed}</b><button type="button" className="hw-btn" onClick={load}>Try again</button></div></div>
      </div>
    );
  }
  if (!v) return <div className="hw-page"><div className="hw-panel"><div className="hw-empty">Loading the Hindi version…</div></div></div>;

  const working = busy !== '';
  const hasText = content.trim().length > 0;
  const doctor = v.reviewerName ?? "the article's doctor";
  const medicalNoDoctor = !v.publishesDirectly && !v.reviewerName;

  const machineDraft = (replace: boolean) => {
    setConfirmReplace(false);
    void run('draft', () => healthWikiService.hindiAction(v.slug, 'draft', { replace }), 'The draft is ready. Read it against the English and correct it.', true);
  };
  const save = () => {
    if (!title.trim()) { toast.error('Give the Hindi version a title.'); return Promise.resolve(false); }
    return run('save', () => healthWikiService.saveHindi(v.slug, { title, description: description.trim() || null, content }), 'Saved.');
  };
  const submit = async () => {
    if (dirty && !(await save())) return;
    await run('submit', () => healthWikiService.hindiAction(v.slug, 'submit'), v.publishesDirectly ? 'The Hindi version is live.' : `Sent to ${doctor}.`);
  };
  const takeDown = async () => {
    const why = reason.trim();
    if (why.length < MIN_REASON) return setReasonError('Say why, in a few words. The article\'s people see the reason.');
    if (await run('take-down', () => healthWikiService.hindiAction(v.slug, 'take-down', { reason: why }), 'Taken down. Readers see the English only.', true)) { setDownOpen(false); setReason(''); setReasonError(''); }
  };

  return (
    <div className="hw-page">
      <Link to={`/health-wiki/${v.slug}`} className="hw-crumb"><ArrowLeft size={16} /> Back to the article</Link>
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><Languages size={24} /> Hindi version</h1>
          <p className="hw-sub">{v.english.title}</p>
        </div>
        <div className="hw-hv-pills">
          <span className={`hw-pill hw-pill-${PILL[v.status]}`}>{STATUS[v.status]}</span>
          {v.live && v.status !== 'PUBLISHED' && <span className="hw-pill hw-pill-PUBLISHED">An earlier version is live</span>}
          {v.outOfDate && <span className="hw-pill hw-pill-IN_REVIEW">Out of date</span>}
        </div>
      </div>

      {v.outOfDate && <div className="hw-banner warn">The English article has changed since the live Hindi version was checked. Readers see a note saying so.</div>}
      {v.reviewerNote && <div className="hw-banner warn"><b>Note:</b> {v.reviewerNote}</div>}
      {v.status === 'IN_REVIEW' && <div className="hw-banner info">Waiting for {doctor} to check the Hindi on Doctor Dekho. It can be changed once they have answered.</div>}
      {v.live && v.approvedByName && <div className="hw-banner ok">Readers can switch this article to Hindi. Approved by {v.approvedByName}.</div>}
      {medicalNoDoctor && v.canEdit && <div className="hw-banner warn">No doctor on the Health Wiki is named on this medical article, so nobody can approve its Hindi yet. You can write and save it; name a reviewing doctor on the article before sending it.</div>}
      {v.machineDrafted && v.canEdit && v.status === 'DRAFT' && <div className="hw-banner info">This text started as an automatic translation. Read every line against the English, above all medicine names, doses and numbers.</div>}

      {v.canEdit && (
        <div className="hw-panel hw-hv-bar">
          <span>{hasText ? 'Start again from a fresh automatic draft of the English as it is now.' : 'Start from an automatic draft, then correct it. Or type the Hindi yourself below.'}</span>
          {confirmReplace ? (
            <span className="hw-hv-bar-ask">
              <b>This replaces the Hindi text below.</b>
              <button type="button" className="hw-btn hw-btn-primary" disabled={working} onClick={() => machineDraft(true)}>Replace it</button>
              <button type="button" className="hw-btn" onClick={() => setConfirmReplace(false)}>Keep the text</button>
            </span>
          ) : (
            <button type="button" className="hw-btn" disabled={working} onClick={() => (hasText ? setConfirmReplace(true) : machineDraft(false))}>
              {busy === 'draft' ? 'Translating… this can take a minute' : hasText ? 'Make a new draft' : 'Make a Hindi draft'}
            </button>
          )}
        </div>
      )}

      <div className="hw-hv-cols">
        <section className="hw-panel hw-card" aria-labelledby="hv-en">
          <h2 id="hv-en" className="hw-hv-h">English (as published)</h2>
          <p className="hw-hv-title">{v.english.title}</p>
          {v.english.description && <p className="hw-muted">{v.english.description}</p>}
          <div className="hw-hv-read">
            <TiptapEditor key={`en-${editorKey}`} initialMarkdown={v.english.content} disabled onChange={noop} uploadImage={healthWikiService.uploadImage} />
          </div>
        </section>

        <section className="hw-panel hw-card" aria-labelledby="hv-hi">
          <h2 id="hv-hi" className="hw-hv-h">हिन्दी (Hindi)</h2>
          {v.canEdit || v.hindi ? (
            <>
              <div className="hw-field">
                <label className="hw-label" htmlFor="hv-title">Title in Hindi</label>
                <input id="hv-title" className="hw-rc-reason" lang="hi" value={title} maxLength={300} disabled={!v.canEdit || working} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} />
              </div>
              <div className="hw-field">
                <label className="hw-label" htmlFor="hv-desc">Short summary in Hindi (optional)</label>
                <textarea id="hv-desc" className="hw-rc-reason" lang="hi" rows={3} value={description} maxLength={1000} disabled={!v.canEdit || working} onChange={(e) => { setDescription(e.target.value); setDirty(true); }} />
              </div>
              <div className="hw-field" lang="hi">
                <span className="hw-label" lang="en">Article in Hindi</span>
                <TiptapEditor key={`hi-${editorKey}`} initialMarkdown={content} disabled={!v.canEdit || working} uploadImage={healthWikiService.uploadImage}
                  onChange={(md) => { if (md !== content) { setContent(md); setDirty(true); } }} />
              </div>
            </>
          ) : (
            <p className="hw-muted">No Hindi version has been written yet.</p>
          )}
        </section>
      </div>

      <div className="hw-panel hw-hv-bar hw-hv-foot">
        <span>
          {!v.canEdit ? 'Nothing to do here until the doctor has answered.'
            : v.publishesDirectly ? 'When you publish, readers can switch this article to Hindi.'
              : `When you send it, ${doctor} checks the Hindi before readers see it.`}
          {v.canEdit && v.live ? ' Until then they keep the version that is live now.' : ''}
        </span>
        <span className="hw-hv-bar-ask">
          {v.canTakeDown && <button type="button" className="hw-btn" disabled={working} onClick={() => { setDownOpen(true); setReason(''); setReasonError(''); }}>Take the Hindi version down</button>}
          {v.canEdit && <button type="button" className="hw-btn" disabled={working || !dirty} onClick={() => void save()}>{busy === 'save' ? 'Saving…' : dirty ? 'Save draft' : 'Saved'}</button>}
          {v.canEdit && (v.canSubmit || dirty) && !medicalNoDoctor && (
            <button type="button" className="hw-btn hw-btn-primary" disabled={working || !hasText || !title.trim()} onClick={() => void submit()}>
              {busy === 'submit' ? 'Working…' : v.publishesDirectly ? 'Publish Hindi version' : 'Send to the doctor'}
            </button>
          )}
        </span>
      </div>

      {downOpen && (
        <Modal title="Take the Hindi version down?" onClose={() => setDownOpen(false)}>
          <p className="hw-sub">Readers will see this article in English only. The Hindi text is kept as a draft, so it can be corrected and published again.</p>
          <div className="hw-field">
            <label className="hw-label" htmlFor="hv-why">Why is it being taken down?</label>
            <textarea id="hv-why" className="hw-rc-reason" rows={3} maxLength={300} value={reason} onChange={(e) => { setReason(e.target.value); setReasonError(''); }} aria-invalid={!!reasonError} />
            {reasonError && <p className="hw-err" role="alert">{reasonError}</p>}
          </div>
          <div className="hw-modal-actions">
            <button type="button" className="hw-btn" onClick={() => setDownOpen(false)}>Keep it live</button>
            <button type="button" className="hw-btn hw-btn-primary" disabled={working} onClick={takeDown}>Take it down</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
