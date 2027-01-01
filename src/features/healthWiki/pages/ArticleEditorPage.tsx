import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { healthWikiService, errorMessage } from '../services/healthWikiService';
import {
  RESERVED_SLUGS, SLUG_PATTERN, TYPE_LABEL, isDoctor, isWaitingForDate,
  type ArticleCoAuthor, type ArticleComment, type ArticlePayload, type ArticleStatus, type ArticleType, type Contributor, type HealthArticle,
} from '../types';
import StatusPill from '../components/StatusPill';
import TiptapEditor from '../components/TiptapEditor';
import CoverImageField from '../components/CoverImageField';
import ConditionField from '../components/ConditionField';
import { ARTICLE_KINDS, MAX_TOPICS, topicsFor } from '../topics';
import ContributorPicker from '../components/ContributorPicker';
import ArticlePagePreview from '../components/ArticlePagePreview';
import SendLinkRow from '../components/SendLinkRow';
import HistoryPanel from '../components/HistoryPanel';
import WorkTogetherPanel from '../components/WorkTogetherPanel';
import HindiVersionCard from '../components/HindiVersionCard';

const fmtWhen = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
import Modal from '../components/Modal';
import '../healthWiki.css';

const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 200);

interface Errors { title?: string; slug?: string; content?: string; cover?: string; author?: string; reviewer?: string }

export default function ArticleEditorPage() {
  const { slug: routeSlug } = useParams();
  const navigate = useNavigate();
  const isNew = !routeSlug;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [people, setPeople] = useState<Contributor[]>([]);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [mobile, setMobile] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [conditions, setConditions] = useState<string[]>([]);
  const [savedType, setSavedType] = useState<ArticleType | null>(null);
  const [baseline, setBaseline] = useState('');
  const [settled, setSettled] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);

  const [status, setStatus] = useState<ArticleStatus>('DRAFT');
  const [hold, setHold] = useState(false);
  const [suggestedBy, setSuggestedBy] = useState<string | null>(null);
  const [type, setType] = useState<ArticleType>('MEDICAL');
  const [reviewerComment, setReviewerComment] = useState<string | null>(null);
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contentMd, setContentMd] = useState('');
  const [initialMd, setInitialMd] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [condition, setCondition] = useState<string | null>(null);
  const [topics, setTopics] = useState<string[]>([]);
  const [kind, setKind] = useState('');
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [coAuthors, setCoAuthors] = useState<ArticleCoAuthor[]>([]);
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverAlt, setCoverAlt] = useState('');
  const [disclosure, setDisclosure] = useState('');
  const [references, setReferences] = useState('');
  const [authorId, setAuthorId] = useState<string | null>(null);
  // Who wrote it: a contributor, or the NexEagle team on a doctor's behalf (a topic a doctor suggested). The team has no contributor record.
  const [authorMode, setAuthorMode] = useState<'person' | 'team'>('person');
  const [reviewerId, setReviewerId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setSettled(false);
      setLoadError(null);
      try {
        const [list, conds, article] = await Promise.all([
          healthWikiService.listContributors(),
          healthWikiService.listConditions(),
          isNew ? Promise.resolve<HealthArticle | null>(null) : healthWikiService.get(routeSlug!),
        ]);
        if (!alive) return;
        setPeople(list);
        setConditions(conds);
        if (article) {
          setSavedType(article.type);
          setDisclosure(article.disclosure ?? '');
          setReferences(article.references ?? '');
          setStatus(article.status);
          setHold(!!article.holdForReview);
          setSuggestedBy(article.suggestedByName ?? null);
          setType(article.type);
          setReviewerComment(article.reviewerComment ?? null);
          setSlug(article.slug);
          setTitle(article.title);
          setDescription(article.description ?? '');
          setInitialMd(article.content);
          setContentMd(article.content);
          setCondition(article.relatedConditionSlug);
          setTopics(article.tags ?? []);
          setKind(article.kind ?? '');
          setScheduledFor(article.scheduledFor ?? null);
          setCoAuthors(article.coAuthors ?? []);
          setComments(article.comments ?? []);
          setCoverUrl(article.coverImageUrl);
          setCoverAlt(article.coverImageAlt ?? '');
          setAuthorId(article.authorContributorId);
          setAuthorMode(article.authorContributorId ? 'person' : 'team');
          setReviewerId(article.reviewerContributorId);
        }
      } catch (e) {
        if (alive) setLoadError(errorMessage(e, 'Could not load this article.'));
      } finally {
        if (alive) { setLoading(false); setBaseline(''); }
      }
    })();
    return () => { alive = false; };
  }, [isNew, routeSlug, version]);

  const snapshot = useMemo(
    () => JSON.stringify([type, title, slug, description, contentMd, condition, coverUrl, coverAlt, disclosure, references, authorId, reviewerId, topics, kind]),
    [type, title, slug, description, contentMd, condition, coverUrl, coverAlt, disclosure, references, authorId, reviewerId, topics, kind],
  );
  useEffect(() => {
    // The editor reports its markdown once it mounts, so the baseline is taken after that settles.
    if (settled && baseline === '') setBaseline(snapshot);
  }, [settled, baseline, snapshot]);
  const dirty = !loading && baseline !== '' && snapshot !== baseline && status === 'DRAFT';

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const goBack = () => (dirty ? setLeaveOpen(true) : navigate('/health-wiki'));

  const locked = status !== 'DRAFT';
  const medical = type === 'MEDICAL';
  const author = people.find((p) => p.contributorId === authorId) ?? null;
  const reviewer = people.find((p) => p.contributorId === reviewerId) ?? null;
  const authorOptions = people.filter((p) => p.status === 'VERIFIED' || p.contributorId === authorId);
  const reviewerOptions = people.filter((p) => isDoctor(p.type) && p.contributorId !== authorId && (p.status === 'VERIFIED' || p.contributorId === reviewerId));
  const replacePerson = (c: Contributor) => setPeople((l) => l.map((p) => (p.contributorId === c.contributorId ? c : p)));

  const onTitle = (v: string) => {
    setTitle(v);
    if (isNew && !slugTouched) setSlug(slugify(v));
  };

  const onType = (t: ArticleType) => {
    setType(t);
    if (t === 'SECTOR_UPDATE') {
      setReviewerId(null);
      setCondition(null);
    }
  };

  const validate = (submit: boolean): Errors => {
    const e: Errors = {};
    if (!title.trim()) e.title = 'Title is required.';
    if (isNew && !SLUG_PATTERN.test(slug)) e.slug = 'Use lowercase letters, numbers and single hyphens.';
    else if (isNew && RESERVED_SLUGS.includes(slug)) e.slug = 'That address is used by the Health Wiki pages. Choose another slug.';
    if (!contentMd.trim()) e.content = 'Content cannot be empty.';
    if (submit && authorMode === 'person' && !authorId) e.author = 'Pick the author, or choose "NexEagle team wrote it".';
    if (medical && author?.type === 'WRITER') e.author = 'A writer can only write Sector updates.';
    if (submit && medical && !reviewerId) e.reviewer = 'Pick a reviewer to submit.';
    return e;
  };

  const save = async (submit: boolean) => {
    const e = validate(submit);
    setErrors(e);
    if (Object.keys(e).length) return;
    const payload: ArticlePayload = {
      slug: isNew ? slug : undefined,
      type,
      title: title.trim(),
      description: description.trim(),
      content: contentMd,
      relatedConditionSlug: medical ? condition : null,
      coverImageUrl: coverUrl,
      coverImageAlt: coverUrl ? coverAlt.trim() || null : null,
      disclosure: disclosure.trim() || null,
      references: references.trim() || null,
      tags: topics,
      kind: medical ? '' : kind,
      authorContributorId: authorId,
      reviewerContributorId: medical ? reviewerId : null,
      status: submit ? 'IN_REVIEW' : 'DRAFT',
    };
    setSaving(true);
    try {
      const saved = isNew ? await healthWikiService.create(payload) : await healthWikiService.update(routeSlug!, payload);
      toast.success(submit ? (medical ? `Sent to ${reviewer?.fullName ?? 'the reviewer'} for review` : 'Sent for editor approval') : 'Draft saved');
      setBaseline(snapshot);
      setHistoryKey((k) => k + 1);
      if (isNew) navigate(`/health-wiki/${saved.slug}`, { replace: true });
      else {
        setStatus(saved.status);
        setHold(!!saved.holdForReview);
        setReviewerComment(null);
      }
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save the article.'));
    } finally {
      setSaving(false);
    }
  };

  const approve = async () => {
    setSaving(true);
    try {
      await healthWikiService.approveArticle(routeSlug!);
      toast.success('Published on Doctor Dekho');
      setHistoryKey((k) => k + 1);
      setVersion((v) => v + 1);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not approve the article.'));
    } finally {
      setSaving(false);
    }
  };

  const takeOffline = async (pullBack: boolean) => {
    if (reason.trim().length < 3) {
      setReasonError('Add a reason. It is kept in the audit trail and shown to the author.');
      return;
    }
    setReasonError('');
    setSaving(true);
    try {
      if (pullBack) await healthWikiService.pullBack(routeSlug!, reason.trim());
      else await healthWikiService.unpublish(routeSlug!, reason.trim());
      toast.success(pullBack ? 'Taken down and put back in review' : 'Taken down and returned to draft');
      setReason('');
      setHistoryKey((k) => k + 1);
      setVersion((v) => v + 1);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not change the status.'));
    } finally {
      setSaving(false);
    }
  };

  const putBackLive = async () => {
    if (reason.trim().length < 3) {
      setReasonError('Add a reason. It is kept in the history and the author is told.');
      return;
    }
    setReasonError('');
    setSaving(true);
    try {
      await healthWikiService.pullUp(routeSlug!, reason.trim());
      toast.success('Back live on Doctor Dekho');
      setReason('');
      setHistoryKey((k) => k + 1);
      setVersion((v) => v + 1);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not put the article back live.'));
    } finally {
      setSaving(false);
    }
  };

  const returnToDraft = async () => {
    if (reason.trim().length < 3) {
      setReasonError('Add a reason. It is kept in the audit trail and shown to the author.');
      return;
    }
    setReasonError('');
    setSaving(true);
    try {
      await healthWikiService.returnToDraft(routeSlug!, reason.trim());
      toast.success(status === 'PUBLISHED' ? 'Taken down and returned to draft' : 'Returned to draft');
      setReason('');
      setHistoryKey((k) => k + 1);
      setVersion((v) => v + 1);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not change the status.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="hw-page"><div className="hw-empty">Loading…</div></div>;
  if (loadError) {
    return (
      <div className="hw-page">
        <div className="hw-empty">
          <b>{loadError}</b>
          <button type="button" className="hw-btn" onClick={() => navigate('/health-wiki')}>Back to Health Wiki</button>
        </div>
      </div>
    );
  }

  // A medical article pulled back to review has no reviewer yet: the team picks one and sends it on.
  const canAssignReviewer = !isNew && medical && status === 'IN_REVIEW' && !reviewer;
  const waiting = isWaitingForDate({ status, scheduledFor });
  const waitingOn = medical ? (reviewer?.fullName ?? 'the reviewer') : 'a CMS editor';
  const independent = [author, medical ? reviewer : null].filter((p): p is Contributor => !!p && p.type === 'INDEPENDENT_DOCTOR');
  const sendRows = independent.filter((p, i, l) => l.findIndex((x) => x.contributorId === p.contributorId) === i);

  return (
    <div className="hw-page">
      <button type="button" className="hw-crumb" onClick={goBack}><ArrowLeft size={14} /> Health Wiki</button>
      <div className="hw-top">
        <div>
          <h1 className="hw-h1">{isNew ? 'New article' : title || 'Untitled'}</h1>
          <p className="hw-sub">{isNew ? 'Saved only in the CMS until you submit it.' : `${type === 'SECTOR_UPDATE' ? '/insights' : '/health/conditions'}/${slug}`}</p>
        </div>
        <StatusPill status={status} waiting={waiting} />
      </div>

      <div className="hw-seg" role="tablist" aria-label="Editor view">
        <button type="button" role="tab" aria-selected={view === 'edit'} className={view === 'edit' ? 'on' : ''} onClick={() => setView('edit')}>Edit</button>
        <button type="button" role="tab" aria-selected={view === 'preview'} className={view === 'preview' ? 'on' : ''} onClick={() => setView('preview')}>Page preview</button>
      </div>

      {view === 'edit' && medical && suggestedBy && <div className="hw-banner info">This topic was suggested by <b>{suggestedBy}</b>, who is the default reviewer. You can choose any other verified doctor in the Reviewer list; they are told that {suggestedBy} suggested the topic. Readers see only the reviewing doctor, never who suggested it.</div>}
      {view === 'edit' && status === 'IN_REVIEW' && hold && <div className="hw-banner info">Pulled back to review by the team. {medical ? 'Choose a doctor reviewer below; the article goes live again once they approve it.' : 'Approve it below when it is right.'} The author cannot publish it alone until then.</div>}
      {view === 'edit' && status === 'IN_REVIEW' && <div className="hw-banner info">Waiting for {waitingOn} to {medical ? 'review in EasyHMS' : 'approve'}. Editing is locked until a decision.</div>}
      {view === 'edit' && status === 'PUBLISHED' && !waiting && <div className="hw-banner ok">Published and visible on Doctor Dekho. Content is read-only here.</div>}
      {view === 'edit' && waiting && <div className="hw-banner info">Approved. Its author chose <b>{fmtWhen(scheduledFor!)}</b> for it to go live, so readers do not see it yet. Only the author can change that date, on Doctor Dekho. Content is read-only here.</div>}
      {view === 'edit' && status !== 'PUBLISHED' && scheduledFor && new Date(scheduledFor).getTime() > Date.now() && <div className="hw-banner info">Its author chose <b>{fmtWhen(scheduledFor)}</b> for it to go live. Approving it before then keeps it hidden from readers until that time.</div>}
      {view === 'edit' && status === 'DRAFT' && reviewerComment && <div className="hw-banner warn"><b>Comment:</b> {reviewerComment}</div>}

      {view === 'preview' && (
        <div>
          <div className="hw-pv-tools">
            <p className="hw-sub">This is how the article will look on Doctor Dekho, using what you have entered so far.</p>
            <div className="hw-seg">
              <button type="button" className={!mobile ? 'on' : ''} onClick={() => setMobile(false)}>Desktop</button>
              <button type="button" className={mobile ? 'on' : ''} onClick={() => setMobile(true)}>Mobile</button>
            </div>
          </div>
          <ArticlePagePreview type={type} title={title.trim()} description={description.trim()} coverUrl={coverUrl} coverAlt={coverAlt}
            html={contentHtml} author={author} reviewer={reviewer} condition={condition} disclosure={disclosure.trim()} references={references.trim()} mobile={mobile} />
        </div>
      )}

      <div className="hw-grid" hidden={view === 'preview'}>
        <div className="hw-panel hw-card">
          <div className="hw-field">
            <label className="hw-label" htmlFor="hw-type">Article type</label>
            <select id="hw-type" value={type} disabled={locked} onChange={(e) => onType(e.target.value as ArticleType)}>
              <option value="MEDICAL">{TYPE_LABEL.MEDICAL}: a doctor reviews it</option>
              <option value="SECTOR_UPDATE">{TYPE_LABEL.SECTOR_UPDATE}: news and trends, an editor approves it</option>
            </select>
            {!isNew && savedType && type !== savedType && <div className="hw-banner warn">Changing the type clears any approval. {type === 'MEDICAL' ? 'You will need to pick a reviewer.' : 'The reviewer and condition are removed.'}</div>}
            {!medical && <div className="hw-hint"><span>Must not give medical advice. Doctor Dekho shows "Written by" and a not-medical-advice notice, never the reviewer badge.</span></div>}
          </div>
          <div className="hw-field">
            <label className="hw-label" htmlFor="hw-title">Title</label>
            <input id="hw-title" type="text" value={title} maxLength={300} disabled={locked} placeholder="Understanding Type 2 Diabetes" onChange={(e) => onTitle(e.target.value)} />
            <div className="hw-hint"><span className="hw-err">{errors.title}</span><span>{title.length} / 300</span></div>
          </div>
          <div className="hw-field">
            <label className="hw-label" htmlFor="hw-slug">Slug</label>
            <input id="hw-slug" type="text" value={slug} disabled={locked || !isNew} placeholder="diabetes-type-2"
              onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); }} />
            <div className="hw-hint">
              <span className={errors.slug ? 'hw-err' : ''}>{errors.slug ?? `Becomes doctordekho.nexeagle.com${type === 'SECTOR_UPDATE' ? '/insights' : '/health/conditions'}/<slug>. Cannot change after creation.`}</span>
            </div>
          </div>
          <div className="hw-field">
            <label className="hw-label" htmlFor="hw-desc">Short description</label>
            <input id="hw-desc" type="text" value={description} maxLength={1000} disabled={locked} placeholder="A plain-language guide to symptoms, causes and management." onChange={(e) => setDescription(e.target.value)} />
            <div className="hw-hint"><span>Shown on the article card and in search results.</span><span>{description.length} / 1000</span></div>
          </div>
          <CoverImageField url={coverUrl} alt={coverAlt} disabled={locked} error={errors.cover}
            uploadImage={healthWikiService.uploadImage} onChange={(u, a) => { setCoverUrl(u); setCoverAlt(a); }} />
          <div className="hw-field">
            <span className="hw-label" id="hw-content-label">Content</span>
            <TiptapEditor key={routeSlug ?? 'new'} initialMarkdown={initialMd} disabled={locked}
              uploadImage={healthWikiService.uploadImage} onChange={(md, html) => { setContentMd(md); setContentHtml(html); setSettled(true); }} />
            <div className="hw-hint"><span className="hw-err">{errors.content}</span><span>Saved as markdown.</span></div>
          </div>
          <div className="hw-field">
            <label className="hw-label" htmlFor="hw-refs">References <span className="hw-muted">(optional)</span></label>
            <textarea id="hw-refs" value={references} disabled={locked} placeholder="One source per line, for example a guideline or study" onChange={(e) => setReferences(e.target.value)} />
            <p className="hw-muted">To link a source, write <code>[Name of the source](https://address)</code> or paste the https:// address on the line. The page preview shows it as a link.</p>
            <div className="hw-hint"><span>Shown at the end of the article.</span></div>
          </div>
          <div className="hw-field">
            <label className="hw-label" htmlFor="hw-disc">Disclosure <span className="hw-muted">(optional)</span></label>
            <input id="hw-disc" type="text" value={disclosure} maxLength={300} disabled={locked} placeholder="Any payment, employer or product link relevant to this article" onChange={(e) => setDisclosure(e.target.value)} />
            <div className="hw-hint"><span>If filled, Doctor Dekho shows it above the article text.</span></div>
          </div>
        </div>

        <div className="hw-panel hw-card">
          {medical && (
            <ConditionField key={routeSlug ?? 'new'} value={condition} options={conditions} disabled={locked} onChange={setCondition} />
          )}
          {!medical && (
            <div className="hw-field">
              <label className="hw-label" htmlFor="hw-kind">Kind of article</label>
              <select id="hw-kind" value={kind} disabled={locked} onChange={(e) => setKind(e.target.value)}>
                <option value="">Not chosen</option>
                {ARTICLE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
              <div className="hw-hint">Shown as the badge on the article. An opinion carries an "Opinion" notice for readers.</div>
            </div>
          )}
          <div className="hw-field">
            <span className="hw-label" id="hw-topics-label">Topics <span className="hw-muted">(up to {MAX_TOPICS})</span></span>
            <div className="hw-topics" role="group" aria-labelledby="hw-topics-label">
              {topicsFor(type).map((t) => {
                const on = topics.includes(t.slug);
                return (
                  <button key={t.slug} type="button" aria-pressed={on} className={`hw-topic${on ? ' on' : ''}`} disabled={locked || (!on && topics.length >= MAX_TOPICS)}
                    onClick={() => setTopics((now) => (on ? now.filter((x) => x !== t.slug) : [...now, t.slug]))}>
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div className="hw-hint">Readers find the article on each topic's page on Doctor Dekho.</div>
          </div>
          <div className="hw-field">
            <span className="hw-label" id="hw-author-label">Written by</span>
            <div className="hw-seg" role="radiogroup" aria-labelledby="hw-author-label" style={{ display: 'flex', width: '100%' }}>
              <button type="button" role="radio" aria-checked={authorMode === 'person'} className={authorMode === 'person' ? 'on' : ''} disabled={locked} style={{ flex: 1 }}
                onClick={() => setAuthorMode('person')}>A contributor</button>
              <button type="button" role="radio" aria-checked={authorMode === 'team'} className={authorMode === 'team' ? 'on' : ''} disabled={locked} style={{ flex: 1 }}
                onClick={() => { setAuthorMode('team'); setAuthorId(null); }}>NexEagle team wrote it</button>
            </div>
            {authorMode === 'person' ? (
              <ContributorPicker label="Author" options={authorOptions} value={authorId} disabled={locked} error={errors.author}
                hint="Only verified or approved people." onChange={setAuthorId} />
            ) : (
              <p className="hw-sub">The NexEagle team wrote this on behalf of the doctor who suggested the topic, so there is no contributor author. Readers see "Written by the NexEagle Health Wiki team".</p>
            )}
          </div>
          {medical && (
            <ContributorPicker label="Reviewer" required options={reviewerOptions} value={reviewerId} disabled={locked && !canAssignReviewer} error={errors.reviewer}
              hint="Verified doctors only. The doctor reviews in EasyHMS or from a WhatsApp link." onChange={setReviewerId} />
          )}
          {sendRows.map((p) => (
            <SendLinkRow key={p.contributorId} contributor={p} articleSlug={isNew ? undefined : routeSlug} onSent={replacePerson} />
          ))}
          {canAssignReviewer && (
            <div className="hw-actions">
              <button type="button" className="hw-btn hw-btn-primary" disabled={saving || !reviewerId} onClick={() => save(true)}>Assign reviewer</button>
            </div>
          )}
          <div className="hw-actions">
            <button type="button" className="hw-btn" disabled={locked || saving} onClick={() => save(false)}>Save draft</button>
            <button type="button" className="hw-btn hw-btn-primary" disabled={locked || saving} onClick={() => save(true)}>Submit for review</button>
          </div>

          {!isNew && !locked && hold && (
            <div className="hw-decision">
              <h2>Editor actions</h2>
              <p className="hw-sub">The team took this article offline. You can put it back live without another review; the author is told and the history shows who did it.</p>
              <div className="hw-field">
                <label className="hw-label" htmlFor="hw-reason">Reason for putting it back live</label>
                <input id="hw-reason" type="text" value={reason} placeholder="Kept in the history" onChange={(e) => setReason(e.target.value)} />
                {reasonError && <span className="hw-err">{reasonError}</span>}
              </div>
              <button type="button" className="hw-btn hw-btn-primary" disabled={saving} onClick={putBackLive}>Put back live</button>
            </div>
          )}

          {!isNew && locked && (
            <div className="hw-decision">
              <h2>Editor actions</h2>
              {type === 'SECTOR_UPDATE' && status === 'IN_REVIEW' && (
                <button type="button" className="hw-btn hw-btn-primary" disabled={saving} onClick={approve}>Approve and publish</button>
              )}
              <div className="hw-field">
                <label className="hw-label" htmlFor="hw-reason">{status === 'PUBLISHED' ? 'Reason for pulling it back or taking it down' : hold ? 'Reason for putting it back live or returning it' : 'Reason for returning it'}</label>
                <input id="hw-reason" type="text" value={reason} placeholder="Shown to the author" onChange={(e) => setReason(e.target.value)} />
                {reasonError && <span className="hw-err">{reasonError}</span>}
              </div>
              {status === 'PUBLISHED' ? (
                <div className="hw-actions">
                  <button type="button" className="hw-btn" disabled={saving} onClick={() => takeOffline(true)}>Pull back to review</button>
                  <button type="button" className="hw-btn" disabled={saving} onClick={() => takeOffline(false)}>Take down</button>
                </div>
              ) : (
                <div className="hw-actions">
                  {hold && <button type="button" className="hw-btn hw-btn-primary" disabled={saving} onClick={putBackLive}>Put back live</button>}
                  <button type="button" className="hw-btn" disabled={saving} onClick={returnToDraft}>Return to draft</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!isNew && status === 'PUBLISHED' && <HindiVersionCard slug={routeSlug!} />}
      {!isNew && <WorkTogetherPanel coAuthors={coAuthors} comments={comments} />}
      {!isNew && <HistoryPanel slug={routeSlug!} refreshKey={historyKey} />}

      {leaveOpen && (
        <Modal title="Leave without saving?" onClose={() => setLeaveOpen(false)}>
          <p className="hw-sub">You have changes that are not saved. If you leave now they are lost.</p>
          <div className="hw-modal-actions">
            <button type="button" className="hw-btn" onClick={() => setLeaveOpen(false)}>Keep editing</button>
            <button type="button" className="hw-btn hw-btn-primary" onClick={() => navigate('/health-wiki')}>Leave</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
