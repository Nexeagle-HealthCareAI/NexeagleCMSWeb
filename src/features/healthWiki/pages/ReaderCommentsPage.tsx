import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Flag, Lightbulb, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { healthWikiService, errorMessage } from '../services/healthWikiService';
import { REPLY_ROLE_LABEL, type ReaderComment, type ReaderCommentAction, type ReaderCommentFilter } from '../types';
import SectionNav from '../components/SectionNav';
import Modal from '../components/Modal';
import { refreshNavCounts } from '../components/navEvents';
import '../healthWiki.css';

const TABS: { key: ReaderCommentFilter; label: string }[] = [{ key: 'waiting', label: 'Waiting' }, { key: 'all', label: 'All' }, { key: 'taken-down', label: 'Taken down' }];
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const MIN_REASON = 5;
const MAX_REASON = 300;

/**
 * Readers' comments on every Health Wiki article. A comment shows on Doctor Dekho as soon as it is posted, unless the words check
 * held it. The team allows held comments, looks at reported ones and, alone, can take a comment or a reply down, always with a
 * reason. Nothing is deleted: a take-down keeps the comment, who took it down and why, and can be undone.
 */
export default function ReaderCommentsPage() {
  const [tab, setTab] = useState<ReaderCommentFilter>('waiting');
  const [comments, setComments] = useState<ReaderComment[]>([]);
  const [waiting, setWaiting] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  // The comment or reply being taken down, with the words shown in the dialog.
  const [target, setTarget] = useState<{ id: string; who: string; text: string } | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const load = useCallback(async (filter: ReaderCommentFilter) => {
    setLoading(true);
    setFailed(false);
    try {
      const r = await healthWikiService.listReaderComments(filter);
      setComments(r.comments);
      setWaiting(r.waiting);
    } catch (e) {
      setFailed(true);
      toast.error(errorMessage(e, "Could not load the readers' comments."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(tab); }, [load, tab]);

  const act = async (id: string, what: ReaderCommentAction, done: string, why?: string) => {
    setBusy(id);
    try {
      const next = await healthWikiService.readerCommentAction(id, what, why);
      // The answer is the whole comment, also when a reply under it was acted on.
      setComments((cur) => cur.map((c) => (c.id === next.id ? next : c)));
      toast.success(done);
      refreshNavCounts();
      return true;
    } catch (e) {
      toast.error(errorMessage(e, 'That did not work. Try again.'));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const takeDown = async () => {
    const why = reason.trim();
    if (why.length < MIN_REASON) return setReasonError('Say why, in a few words. The reason is kept with the comment.');
    if (!target) return;
    if (await act(target.id, 'take-down', 'Taken down. Readers no longer see it.', why)) { setTarget(null); setReason(''); setReasonError(''); }
  };
  const askTakeDown = (id: string, who: string, text: string) => { setTarget({ id, who, text }); setReason(''); setReasonError(''); };

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><Lightbulb size={24} /> Health Wiki</h1>
          <p className="hw-sub">What readers wrote under articles on Doctor Dekho. Comments show at once; only the team can take one down, and the record is kept.</p>
        </div>
      </div>
      <SectionNav />

      <div className="hw-panel">
        <div className="hw-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`hw-tab${tab === t.key ? ' on' : ''}`} onClick={() => setTab(t.key)}>
              {t.label}{t.key === 'waiting' && <span>{waiting}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="hw-empty">Loading comments…</div>
        ) : failed ? (
          <div className="hw-empty">
            <AlertTriangle size={32} />
            <b>Couldn't load the comments</b>
            <button type="button" className="hw-btn" onClick={() => load(tab)}>Try again</button>
          </div>
        ) : comments.length === 0 ? (
          <div className="hw-empty">
            <b>{tab === 'waiting' ? 'Nothing is waiting' : tab === 'taken-down' ? 'Nothing has been taken down' : 'No comments yet'}</b>
            {tab === 'waiting' ? 'Comments held back for their wording, and comments readers report, appear here.' : ''}
          </div>
        ) : (
          <ul className="hw-rc-list">
            {comments.map((c) => (
              <li key={c.id} className={`hw-rc${c.takenDown ? ' down' : ''}`}>
                <div className="hw-rc-head">
                  <b>{c.name}</b>
                  <span className="hw-muted"><time dateTime={c.createdAt}>{when(c.createdAt)}</time></span>
                  {c.takenDown && <span className="hw-pill hw-pill-rc-down">Taken down</span>}
                  {!c.takenDown && c.held && <span className="hw-pill hw-pill-rc-held"><ShieldAlert size={12} /> Held: not shown to readers yet</span>}
                  {!c.takenDown && c.newReports > 0 && <span className="hw-pill hw-pill-rc-held"><Flag size={12} /> Reported by {c.newReports} {c.newReports === 1 ? 'reader' : 'readers'}</span>}
                </div>
                <div className="hw-muted hw-rc-on">On <Link to={`/health-wiki/${c.articleSlug}`}>{c.articleTitle}</Link></div>
                <p className="hw-rc-body">{c.body}</p>
                {c.takenDown && (
                  <p className="hw-rc-why"><b>Why:</b> {c.takenDownReason}{c.takenDownBy ? ` (${c.takenDownBy}${c.takenDownAt ? `, ${when(c.takenDownAt)}` : ''})` : ''}</p>
                )}

                {c.replies.length > 0 && (
                  <ul className="hw-rc-replies" aria-label={`Replies to ${c.name}`}>
                    {c.replies.map((r) => (
                      <li key={r.id} className={r.takenDown ? 'down' : ''}>
                        <div className="hw-rc-head">
                          <b>{r.name}</b><span className="hw-pill hw-pill-co-ACCEPTED">{REPLY_ROLE_LABEL[r.role] ?? 'Author'}</span>
                          <span className="hw-muted">{when(r.createdAt)}</span>
                          {r.takenDown && <span className="hw-pill hw-pill-rc-down">Taken down</span>}
                        </div>
                        <p className="hw-rc-body">{r.body}</p>
                        {r.takenDown && <p className="hw-rc-why"><b>Why:</b> {r.takenDownReason}</p>}
                        <div className="hw-rc-actions">
                          {r.takenDown
                            ? <button type="button" className="hw-btn" disabled={busy === r.id} onClick={() => act(r.id, 'put-back', 'Put back. Readers see it again.')}>Put this reply back</button>
                            : <button type="button" className="hw-btn" disabled={busy === r.id} onClick={() => askTakeDown(r.id, `the reply by ${r.name}`, r.body)}>Take this reply down</button>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="hw-rc-actions">
                  {c.takenDown ? (
                    <button type="button" className="hw-btn" disabled={busy === c.id} onClick={() => act(c.id, 'put-back', 'Put back. Readers see it again.')}>Put back</button>
                  ) : (
                    <>
                      {c.held && <button type="button" className="hw-btn hw-btn-primary" disabled={busy === c.id} onClick={() => act(c.id, 'allow', 'Allowed. Readers now see it.')}>Allow</button>}
                      {c.newReports > 0 && <button type="button" className="hw-btn" disabled={busy === c.id} onClick={() => act(c.id, 'seen', 'Marked as looked at.')}>Looked at, leave it</button>}
                      <button type="button" className="hw-btn" disabled={busy === c.id} onClick={() => askTakeDown(c.id, `the comment by ${c.name}`, c.body)}>Take down</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {target && (
        <Modal title={`Take down ${target.who}?`} onClose={() => setTarget(null)}>
          <p className="hw-sub">Readers will no longer see it{target.who.startsWith('the comment') ? ', or the replies under it' : ''}. The comment, your name and the reason are kept, and it can be put back.</p>
          <blockquote className="hw-rc-quote">{target.text}</blockquote>
          <label className="hw-label" htmlFor="hw-rc-reason">Reason</label>
          <textarea id="hw-rc-reason" className="hw-rc-reason" rows={3} maxLength={MAX_REASON} value={reason} autoFocus
            placeholder="For example: names another person's illness" onChange={(e) => { setReason(e.target.value); setReasonError(''); }} />
          {reasonError && <p className="hw-err" role="alert">{reasonError}</p>}
          <div className="hw-modal-actions">
            <button type="button" className="hw-btn" onClick={() => setTarget(null)}>Cancel</button>
            <button type="button" className="hw-btn hw-btn-primary" disabled={busy === target.id} onClick={takeDown}>Take down</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
