import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { Site, WorkPage } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { n, pos } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';
import PageTextEditor from './PageTextEditor';

// Manage Website → Page text: the pages worth work, busiest first, named as people would name them. Pick one and its
// text opens beside the list, already suggested if it has none. No page address needed.

const KINDS: { id: string; label: string }[] = [
  { id: '', label: 'All' }, { id: 'specialty', label: 'Specialities' }, { id: 'doctor', label: 'Doctors' }, { id: 'condition', label: 'Conditions' }, { id: 'other', label: 'Other' },
];

export default function PagesTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [params, setParams] = useSearchParams();
  const path = params.get('path');
  const [list, setList] = useState<WorkPage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');

  useEffect(() => {
    let live = true;
    websiteService.workPages(site).then(p => { if (live) { setList(p); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, version]);

  const openPath = (p: string | null) => {
    const next = new URLSearchParams(params);
    if (p) next.set('path', p); else next.delete('path');
    setParams(next, { replace: true });
  };

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase();
    return (list ?? []).filter(w =>
      (!kind || (kind === 'other' ? !['specialty', 'doctor', 'condition'].includes(w.kind) : w.kind === kind)) &&
      (!words || w.label.toLowerCase().includes(words) || w.path.includes(words)));
  }, [list, q, kind]);
  const typedPath = q.trim().startsWith('/') ? q.trim() : null;
  const current = list?.find(w => w.path === path);

  return (
    <div className="wa-pad gg-split">
      <div className="gg-main">
        <div className="wa-row kw-gap6 gg-wrap">
          <label className="ws-search ws-grow">
            <Search size={15} aria-hidden="true" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a page: a doctor, a speciality or a town" aria-label="Find a page" />
          </label>
          <button type="button" className="hw-btn" onClick={() => openPath('/llms.txt')} aria-pressed={path === '/llms.txt'}>llms.txt lines</button>
          <div className="sc-seg" role="group" aria-label="Kind of page">
            {KINDS.map(k => <button key={k.id || 'all'} type="button" className={kind === k.id ? 'on' : ''} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
          </div>
        </div>
        {error && <p className="hw-err">{error}</p>}
        {!list ? <p className="hw-muted">Loading…</p> : shown.length === 0 ? (
          typedPath
            ? <p className="wa-small">No page by that name in the figures yet. <button type="button" className="ws-linkbtn" onClick={() => openPath(typedPath)}>Open {typedPath}</button></p>
            : <Empty>No pages match. Pages appear here once Google has shown them.</Empty>
        ) : (
          <ul className="ws-pages" aria-label="Pages">
            {shown.map(w => (
              <li key={w.path}>
                <button type="button" className={`ws-pageitem${w.path === path ? ' on' : ''}`} onClick={() => openPath(w.path)} aria-pressed={w.path === path}>
                  <span className="ws-page-main">
                    <b>{w.label}</b>
                    <span className="hw-muted wa-small">{n(w.impressions)} shown · {n(w.clicks)} clicks · position {pos(w.position)}</span>
                  </span>
                  <span className="ws-page-tags">
                    {w.hasDraft && <span className="ws-st ws-warn">Draft waiting</span>}
                    {w.hasText && <span className="ws-st ws-ok">Has text</span>}
                    {!w.hasDraft && !w.hasText && (w.position ?? 0) > 10 && <span className="ws-st ws-muted">Page two</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {path && <PageTextEditor key={`${site}${path}`} site={site} path={path} label={current?.label} can={can} onClose={() => openPath(null)} onChanged={() => setVersion(v => v + 1)} />}
    </div>
  );
}
