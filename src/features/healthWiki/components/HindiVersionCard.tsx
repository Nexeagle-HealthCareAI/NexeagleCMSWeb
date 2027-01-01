import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Languages } from 'lucide-react';
import { healthWikiService } from '../services/healthWikiService';
import type { HindiVersion } from '../types';

const LABEL: Record<HindiVersion['status'], string> = { NONE: 'Not started', DRAFT: 'Draft, not live', IN_REVIEW: "With the article's doctor", PUBLISHED: 'Live' };
const PILL: Record<HindiVersion['status'], string> = { NONE: 'DRAFT', DRAFT: 'DRAFT', IN_REVIEW: 'IN_REVIEW', PUBLISHED: 'PUBLISHED' };

/** On a published article: where its Hindi version stands, and the way to the page that writes, checks or takes it down. */
export default function HindiVersionCard({ slug }: { slug: string }) {
  const [v, setV] = useState<HindiVersion | null>(null);
  useEffect(() => {
    let on = true;
    // Quiet on failure: the card is an extra, and the Hindi page says what went wrong.
    healthWikiService.getHindi(slug).then((r) => { if (on) setV(r); }).catch(() => {});
    return () => { on = false; };
  }, [slug]);

  return (
    <section className="hw-panel hw-card hw-hv-link" aria-labelledby="hw-hv-card-h">
      <div>
        <Languages size={18} aria-hidden="true" />
        <h2 id="hw-hv-card-h" style={{ margin: 0, fontSize: 15 }}>Hindi version</h2>
        {v && <span className={`hw-pill hw-pill-${PILL[v.status]}`}>{LABEL[v.status]}</span>}
        {v?.live && v.status !== 'PUBLISHED' && <span className="hw-pill hw-pill-PUBLISHED">An earlier version is live</span>}
        {v?.outOfDate && <span className="hw-pill hw-pill-IN_REVIEW">Out of date</span>}
      </div>
      <Link className="hw-btn" to={`/health-wiki/${slug}/hindi`}>{v?.status === 'NONE' ? 'Write the Hindi version' : 'Open the Hindi version'}</Link>
    </section>
  );
}
