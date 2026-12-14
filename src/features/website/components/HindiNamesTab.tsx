import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { WebsiteCan } from '../access';
import type { ConditionName, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { n } from '../../keywords/keywordUtils';
import { Empty } from '../../keywords/components/shared';

// Manage Website → Hindi names: Doctor Dekho's condition pages and their Hindi and Hinglish names. A condition gets Hindi
// pages (/hi/conditions/…) once it has a Hindi name; the Hinglish names (how people type it in Roman letters) show on its
// pages so searches like "pathri ka doctor" find them. Busiest unnamed conditions first. Claude can suggest them too.

function Row({ c, canEdit, onSaved }: { c: ConditionName; canEdit: boolean; onSaved: (c: ConditionName) => void }) {
  const [hindi, setHindi] = useState(c.hindi ?? '');
  const [hinglish, setHinglish] = useState(c.hinglish ?? '');
  const [busy, setBusy] = useState(false);
  const changed = hindi !== (c.hindi ?? '') || hinglish !== (c.hinglish ?? '');
  const save = async () => {
    setBusy(true);
    try { onSaved(await websiteService.saveCondition(c.slug, hindi.trim(), hinglish.trim())); toast.success('Saved. Doctor Dekho picks it up within the hour.'); }
    catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  return (
    <li className="ws-issue" aria-label={c.name}>
      <div className="wa-row wa-between gg-wrap">
        <b>{c.name}</b>
        <span className="hw-muted wa-small">{n(c.pages)} page(s) · shown {n(c.impressions)} times · {c.hindi || c.builtIn ? <span className="ws-up">Hindi pages on</span> : 'no Hindi pages yet'}</span>
      </div>
      {c.builtIn && !c.hindi && <span className="hw-muted wa-small">Doctor Dekho already has a Hindi name for it; a name here replaces it.</span>}
      <div className="ws-names">
        <label>Hindi <input lang="hi" value={hindi} disabled={!canEdit} placeholder="हिंदी में नाम" onChange={e => setHindi(e.target.value)} /></label>
        <label>Hinglish <input value={hinglish} disabled={!canEdit} placeholder="as people type it, e.g. pathri" onChange={e => setHinglish(e.target.value)} /></label>
        {canEdit && <button type="button" className="hw-btn" disabled={!changed || busy} onClick={save}>Save</button>}
      </div>
    </li>
  );
}

export default function HindiNamesTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [list, setList] = useState<ConditionName[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(true);
  const [kept, setKept] = useState<Set<string>>(new Set());   // saved here: stays on screen until the tab is opened again

  useEffect(() => {
    if (site !== 'doctordekho') return;
    let live = true;
    websiteService.conditions().then(l => { if (live) setList(l); }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site]);

  if (site !== 'doctordekho') return <p className="hw-muted wa-pad">Hindi condition pages are on Doctor Dekho. Switch to Doctor Dekho above.</p>;
  if (error) return <p className="hw-err wa-pad">{error}</p>;
  if (!list) return <p className="hw-muted wa-pad">Loading…</p>;
  const shown = list.filter(c => !missing || kept.has(c.slug) || (!c.hindi && !c.builtIn) || !c.hinglish);

  return (
    <div className="wa-pad ws-wide">
      <div className="wa-row wa-between gg-wrap">
        <p className="hw-muted wa-small">Use the everyday names people in Bihar use. Hinglish: comma separated, as people type them. Or ask Claude: “suggest Hindi names for the conditions without one”.</p>
        <label className="gg-check wa-small"><input type="checkbox" checked={missing} onChange={e => setMissing(e.target.checked)} /> Only those missing a name</label>
      </div>
      {shown.length === 0 ? <Empty>Every condition page has its names.</Empty> : (
        <ul className="ws-issues" aria-label="Condition names">
          {shown.map(c => <Row key={`${c.slug}-${c.updatedAt ?? ''}`} c={c} canEdit={can.edit} onSaved={s => { setKept(k => new Set(k).add(s.slug)); setList(l => l!.map(x => x.slug === s.slug ? { ...x, ...s } : x)); }} />)}
        </ul>
      )}
    </div>
  );
}
