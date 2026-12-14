import { useEffect, useState } from 'react';
import type { WebsiteCan } from '../access';
import type { Place, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { Empty } from '../../keywords/components/shared';

// Manage Website → Places: the towns and their markets the site serves. Doctor Dekho adds these to its own list, so a
// town page appears as soon as a doctor there is listed. Names are written as in doctors' addresses (Purnea); how
// people search for it (Purnia) goes in "Also searched as".

export default function PlacesTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [list, setList] = useState<Place[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [f, setF] = useState({ city: '', state: 'Bihar', area: '', alsoKnownAs: '' });

  const load = () => websiteService.places(site).then(p => { setList(p); setError(null); }).catch(e => setError(websiteError(e)));
  useEffect(() => { void load(); }, [site]); // eslint-disable-line react-hooks/exhaustive-deps

  const towns = (list ?? []).filter(p => !p.area);
  const areasOf = (t: Place) => (list ?? []).filter(p => p.area && p.city === t.city && p.state === t.state);

  const act = async (what: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNote(null);
    try { await what(); await load(); setNote(done); setError(null); }
    catch (e) { setError(websiteError(e)); }
    finally { setBusy(false); }
  };

  const add = () => act(() => websiteService.addPlace({
    site, city: f.city.trim(), state: f.state.trim(), area: f.area.trim() || null, alsoKnownAs: f.alsoKnownAs.trim() || null,
  }), `${f.area.trim() ? `${f.area.trim()}, ${f.city.trim()}` : f.city.trim()} added.`).then(() => setF({ ...f, area: '', alsoKnownAs: '' }));

  const toggle = (p: Place) => act(() => websiteService.updatePlace(p.placeId, { isActive: !p.isActive }), `${p.area ?? p.city} ${p.isActive ? 'switched off' : 'switched on'}.`);

  if (error && !list) return <p className="hw-err wa-pad">{error}</p>;
  if (!list) return <p className="hw-muted wa-pad">Loading…</p>;

  return (
    <div className="wa-pad gg-split">
      <div className="gg-main">
        {towns.length === 0 ? <Empty>No places yet.</Empty> : (
          <ul className="ws-places" aria-label="Places served">
            {towns.map(t => (
              <li key={t.placeId}>
                <div className="wa-row wa-between">
                  <span><b>{t.city}</b>, {t.state}{t.alsoKnownAs && <span className="hw-muted wa-small"> · also searched as {t.alsoKnownAs}</span>}<span className="hw-muted wa-small"> · /{t.cityId}</span></span>
                  {can.publish && <button type="button" className="hw-btn" disabled={busy} onClick={() => toggle(t)}>{t.isActive ? 'Switch off' : 'Switch on'}</button>}
                </div>
                {areasOf(t).length > 0 && (
                  <ul className="ws-areas">
                    {areasOf(t).map(a => (
                      <li key={a.placeId} className={a.isActive ? '' : 'ws-off'}>
                        <span>{a.area}{a.alsoKnownAs && <span className="hw-muted wa-small"> ({a.alsoKnownAs})</span>}</span>
                        {can.publish && <button type="button" className="ws-linkbtn" disabled={busy} onClick={() => toggle(a)}>{a.isActive ? 'Switch off' : 'Switch on'}</button>}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <aside className="wa-chart-card gg-detail" aria-label="Add a place">
        <h3 className="wa-h3">Add a town or a market</h3>
        <p className="hw-muted wa-small">Write it as doctors’ addresses spell it. Leave Area empty to add a town; add its markets after.</p>
        <fieldset disabled={!can.publish || busy} className="kw-fs">
          <label className="wa-field"><span>Town</span><input value={f.city} onChange={e => setF({ ...f, city: e.target.value })} placeholder="Purnea" /></label>
          <label className="wa-field"><span>State</span><input value={f.state} onChange={e => setF({ ...f, state: e.target.value })} /></label>
          <label className="wa-field"><span>Area or market (optional)</span><input value={f.area} onChange={e => setF({ ...f, area: e.target.value })} placeholder="Line Bazar" /></label>
          <label className="wa-field"><span>Also searched as (optional)</span><input value={f.alsoKnownAs} onChange={e => setF({ ...f, alsoKnownAs: e.target.value })} placeholder="Purnia" /></label>
        </fieldset>
        {can.publish ? <button type="button" className="hw-btn hw-btn-primary" disabled={busy || !f.city.trim() || !f.state.trim()} onClick={add}>Add</button>
          : <p className="hw-muted wa-small">Your role can see the places but not change them.</p>}
        {error && <p className="hw-err">{error}</p>}
        {note && <p className="hw-ok wa-small" role="status">{note}</p>}
      </aside>
    </div>
  );
}
