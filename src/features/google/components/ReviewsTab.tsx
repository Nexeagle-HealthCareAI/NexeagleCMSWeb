import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertCircle, Bot, CheckCircle2, RefreshCw, Send, Star } from 'lucide-react';
import type { GoogleCan } from '../access';
import type { GoogleAccount, GoogleReview, GoogleReviews, GoogleReviewSettings, ReviewView } from '../types';
import { googleError, googleService } from '../services/googleService';
import { ago } from '../googleUtils';
import { useCountsStore } from '../../../store/useCountsStore';

// Google → Reviews: Business Profile reviews of this website's brand. Praise can be answered on its own (in the
// reviewer's language and words); everything else has a reply ready for a person to check and post. The API does
// the reading, the wording and the checks (GoogleReviewsService, ReviewRules).

const LANG: Record<string, string> = { en: 'English', hi: 'Hindi', hinglish: 'Hinglish', other: 'Other language' };

function Stars({ n }: { n: number }) {
  return (
    <span className="gg-stars" aria-label={n > 0 ? `${n} stars` : 'No rating'}>
      {[1, 2, 3, 4, 5].map(i => <Star key={i} size={14} className={i <= n ? 'on' : ''} />)}
    </span>
  );
}

function ReviewCard({ r, canReply, onChange }: { r: GoogleReview; canReply: boolean; onChange: (r: GoogleReview) => void }) {
  const [text, setText] = useState(r.draft ?? '');
  const [busy, setBusy] = useState(false);
  const waiting = r.status === 'Draft' || r.status === 'NeedsPerson';
  const dirty = text.trim() !== (r.draft ?? '');

  const run = async (f: () => Promise<GoogleReview>, ok: string) => {
    setBusy(true);
    try { onChange(await f()); toast.success(ok); } catch (e) { toast.error(googleError(e)); } finally { setBusy(false); }
  };

  return (
    <article className={`gg-review${r.urgent ? ' urgent' : ''}`} aria-label={`Review by ${r.reviewerName ?? 'a Google user'}`}>
      <header className="gg-review-head">
        <Stars n={r.stars} />
        <b>{r.reviewerName ?? 'A Google user'}</b>
        <span className="hw-muted wa-small">{ago(r.writtenAt)} ago · {LANG[r.language] ?? r.language}</span>
        {r.urgent && <span className="wa-st gg-urgent">Urgent</span>}
      </header>
      {r.comment ? <p className="gg-comment">{r.comment}</p> : <p className="hw-muted wa-small gg-comment">Stars only, no words.</p>}

      {r.status === 'Replied' && r.reply && (
        <div className="gg-reply">
          <span className="gg-reply-by">{r.isAutoReply ? <><Bot size={13} /> Answered on its own</> : <><CheckCircle2 size={13} /> Replied by {r.repliedBy}</>} · {ago(r.replyAt)} ago</span>
          <p>{r.reply}</p>
        </div>
      )}

      {waiting && (
        <>
          {r.reason && <p className={`gg-why${r.urgent ? ' urgent' : ''}`}><AlertCircle size={14} /> Waits for a person: {r.reason}</p>}
          {r.error && <p className="hw-err wa-small">{r.error}</p>}
          <label className="gg-field">
            <span>Reply{r.draftBy && r.draftBy !== 'CMS' ? ` · draft by ${r.draftBy}` : r.draftBy === 'CMS' ? ' · written by the CMS to match the review' : ''}</span>
            <textarea value={text} onChange={e => setText(e.target.value)} rows={Math.min(8, Math.max(3, Math.ceil(text.length / 90) + 1))} disabled={!canReply} />
          </label>
          {!dirty && (r.must.length > 0 || r.should.length > 0) && (
            <ul className="gg-checks">
              {r.must.map(m => <li key={m} className="must">{m}</li>)}
              {r.should.map(m => <li key={m}>{m}</li>)}
            </ul>
          )}
          {canReply && (
            <div className="wa-row gg-wrap gg-actions">
              <button className="hw-btn hw-btn-primary" disabled={busy || !text.trim()} onClick={() => run(() => googleService.postReviewReply(r.reviewId, text), 'Posted on Google.')}>
                <Send size={14} /> Post on Google
              </button>
              {dirty && <button className="hw-btn" disabled={busy || !text.trim()} onClick={() => run(() => googleService.saveReviewDraft(r.reviewId, text), 'Draft saved.')}>Save draft</button>}
              <button className="wa-link" disabled={busy} onClick={() => run(() => googleService.skipReview(r.reviewId), 'Marked as no reply needed.')}>No reply needed</button>
            </div>
          )}
        </>
      )}
      {r.status === 'Skipped' && <p className="hw-muted wa-small">Marked as no reply needed.</p>}
    </article>
  );
}

function AutoReplies({ data, canReply, onSaved }: { data: GoogleReviews; canReply: boolean; onSaved: (s: GoogleReviewSettings) => void }) {
  const [s, setS] = useState(data.settings);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);

  const save = async (next: GoogleReviewSettings, ok: string) => {
    setBusy(true);
    try { const saved = await googleService.saveReviewSettings(next); setS(saved); onSaved(saved); toast.success(ok); }
    catch (e) { toast.error(googleError(e)); setS(data.settings); }
    finally { setBusy(false); }
  };

  return (
    <section className="wa-chart-card gg-auto" aria-label="Replies on their own">
      <div className="wa-row wa-between gg-wrap">
        <div>
          <h3 className="wa-h3">Answer praise on its own</h3>
          <p className="hw-muted wa-small">
            {s.minStars}-star and 5-star reviews that only praise get a thank-you in the reviewer's own language (Hindi, Hinglish or English), with their name and what they liked.
            Low ratings, complaints, questions and anything about health, treatment or money always wait for a person. At most {s.maxPerDay} a day.
          </p>
          {data.settings.autoOn && data.settings.onSince && <p className="wa-small gg-ok">On since {new Date(data.settings.onSince).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}; older reviews are not answered on their own.</p>}
        </div>
        <label className="gg-toggle">
          <input type="checkbox" role="switch" aria-label="Answer praise on its own" checked={s.autoOn} disabled={!canReply || busy}
            onChange={e => save({ ...s, autoOn: e.target.checked }, e.target.checked ? 'On. Praise from now on is answered on its own.' : 'Off. Every review waits for a person.')} />
          <span>{s.autoOn ? 'On' : 'Off'}</span>
        </label>
      </div>
      <div className="wa-row gg-wrap">
        <button type="button" className="wa-link" onClick={() => setOpen(v => !v)}>{open ? 'Hide' : 'How replies read, and settings'}</button>
      </div>
      {open && (
        <div className="gg-auto-more">
          <ul className="gg-samples">
            {data.samples.map(x => (
              <li key={x.review}>
                <span className="hw-muted wa-small"><Stars n={x.stars} /> {x.review}</span>
                <p>{x.reply}</p>
                <span className="wa-small">{x.auto ? 'Would go out on its own' : 'Ready for a person to post'}</span>
              </li>
            ))}
          </ul>
          <div className="gg-grid3">
            <label className="gg-field"><span>Answer on its own from</span>
              <select value={s.minStars} disabled={!canReply} onChange={e => setS({ ...s, minStars: Number(e.target.value) })}>
                <option value={4}>4 stars</option><option value={5}>5 stars only</option>
              </select>
            </label>
            <label className="gg-field"><span>At most a day</span>
              <input type="number" min={1} max={100} value={s.maxPerDay} disabled={!canReply} onChange={e => setS({ ...s, maxPerDay: Number(e.target.value) || 1 })} />
            </label>
            <span />
            <label className="gg-field"><span>Sign-off, Doctor Dekho</span>
              <input value={s.signOffDoctorDekho ?? ''} disabled={!canReply} onChange={e => setS({ ...s, signOffDoctorDekho: e.target.value })} />
            </label>
            <label className="gg-field"><span>Sign-off, NexEagle</span>
              <input value={s.signOffNexEagle ?? ''} disabled={!canReply} onChange={e => setS({ ...s, signOffNexEagle: e.target.value })} />
            </label>
          </div>
          {canReply && dirty && <button className="hw-btn hw-btn-primary" disabled={busy} onClick={() => save(s, 'Saved.')}>Save</button>}
        </div>
      )}
    </section>
  );
}

export default function ReviewsTab({ account, can }: { account: GoogleAccount; can: GoogleCan }) {
  const brand = account.site ?? undefined;
  const [view, setView] = useState<ReviewView>('waiting');
  const [data, setData] = useState<GoogleReviews | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setBadge = useCountsStore(st => st.setGoogleReviews);

  const take = useCallback((d: GoogleReviews) => {
    setData(d);
    setError(null);
    setBadge(d.counts.waiting, d.counts.urgent > 0);
  }, [setBadge]);

  useEffect(() => {
    let live = true;
    googleService.reviews(brand, view).then(d => { if (live) take(d); }).catch(e => { if (live) setError(googleError(e)); });
    return () => { live = false; };
  }, [brand, view, take]);

  const reload = async () => { try { take(await googleService.reviews(brand, view)); } catch (e) { setError(googleError(e)); } };

  const changed = (r: GoogleReview) => { void reload(); return r; };

  const readNow = async () => {
    setBusy(true);
    try { toast.success(await googleService.refreshReviews()); await reload(); } catch (e) { toast.error(googleError(e)); } finally { setBusy(false); }
  };

  const c = data?.counts;
  return (
    <div className="wa-pad">
      <div className="hw-bar wa-bar wa-flush">
        <div className="sc-seg" role="group" aria-label="Reviews">
          {([['waiting', `Waiting${c ? ` (${c.waiting})` : ''}`], ['replied', 'Replied'], ['all', 'All']] as const).map(([id, label]) => (
            <button key={id} type="button" className={view === id ? 'on' : ''} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
          ))}
        </div>
        <span className="hw-muted wa-small">From the Google Business Profile, read every 30 minutes{data?.readAt ? ` (last ${ago(data.readAt)} ago)` : ''}.</span>
        {can.reviews && <button className="hw-btn" disabled={busy} onClick={readNow}><RefreshCw size={14} /> Read now</button>}
      </div>
      {error && <p className="hw-err">{error}</p>}
      {data?.problem && <div className="wa-banner" role="status">{data.problem} <Link to="/marketing/profile">Business profile</Link></div>}
      {!data && !error && <p className="hw-muted">Loading reviews…</p>}
      {data && (
        <>
          <div className="wa-tiles">
            <div className="wa-tile"><span>Waiting for a reply</span><b>{data.counts.waiting}</b><span>{data.counts.urgent > 0 ? `${data.counts.urgent} urgent` : 'none urgent'}</span></div>
            <div className="wa-tile"><span>Average rating</span><b>{data.counts.average ?? '—'}</b><span>{data.counts.total} reviews</span></div>
            <div className="wa-tile"><span>Answered on its own</span><b>{data.counts.autoReplied30}</b><span>in the last 30 days</span></div>
          </div>
          <AutoReplies data={data} canReply={can.reviews} onSaved={s => setData(d => (d ? { ...d, settings: s } : d))} />
          {data.items.length === 0
            ? <p className="hw-empty">{view === 'waiting' ? 'Every review has a reply.' : 'No reviews here.'}</p>
            : <div className="gg-reviews">{data.items.map(r => <ReviewCard key={`${r.reviewId}-${r.status}-${r.draft ?? ''}`} r={r} canReply={can.reviews} onChange={changed} />)}</div>}
          {!can.reviews && <p className="hw-muted wa-small">Replying needs “Reply to Google reviews”.</p>}
        </>
      )}
    </div>
  );
}
