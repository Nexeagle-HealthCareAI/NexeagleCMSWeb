import type { ArticleCoAuthor, ArticleComment } from '../types';

const CO_LABEL: Record<ArticleCoAuthor['status'], string> = { INVITED: 'Invited, not answered yet', ACCEPTED: 'Co-author', DECLINED: 'Declined' };
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * Who else is writing this article, and the working comments its writers and reviewer left on Doctor Dekho.
 * Read only: the team sees them here, and answers through "Return to draft" or the reviewer.
 */
export default function WorkTogetherPanel({ coAuthors, comments }: { coAuthors: ArticleCoAuthor[]; comments: ArticleComment[] }) {
  if (coAuthors.length === 0 && comments.length === 0) return null;
  const open = comments.filter((c) => !c.resolved).length;
  return (
    <section className="hw-panel hw-card hw-history hw-together" aria-labelledby="hw-together-h">
      <h2 id="hw-together-h">Co-authors and comments</h2>
      <p className="hw-muted">From Doctor Dekho. Only accepted co-authors are named on the public page; comments are never public.</p>

      {coAuthors.length > 0 && (
        <ul className="hw-together-people" aria-label="Co-authors">
          {coAuthors.map((p) => (
            <li key={p.contributorId}><b>{p.name}</b> <span className={`hw-pill hw-pill-co-${p.status}`}>{CO_LABEL[p.status]}</span></li>
          ))}
        </ul>
      )}

      {comments.length > 0 && (
        <>
          <h3>{open === 0 ? 'Comments (all resolved)' : `Comments (${open} open)`}</h3>
          <ol aria-label="Comments">
            {comments.map((c, i) => (
              <li key={`${c.createdAt}-${i}`} className={c.resolved ? 'hw-resolved' : ''}>
                {c.quote && <blockquote>{c.quote}</blockquote>}
                <div>{c.body}</div>
                <span className="hw-muted">{c.authorName}, <time dateTime={c.createdAt}>{when(c.createdAt)}</time>{c.resolved ? ' · Resolved' : ''}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
