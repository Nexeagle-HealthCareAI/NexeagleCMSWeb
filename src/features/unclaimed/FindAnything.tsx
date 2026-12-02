import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { matchWork, type Hit } from './find';
import { unclaimedService, type DoctorRow, type HelpCallRow, type RequestRow } from './unclaimedService';

// Ctrl K (or ⌘K) from any Doctor Dekho screen: jump to a doctor, a request or help call by its reference, patient name or mobile, or
// one of the three places. Doctors are searched on the server; open requests and help calls are matched here.


const PLACES: Hit[] = [
  { key: 'p-today', label: 'Today', sub: 'All the work, most urgent first', to: '/doctors/today' },
  { key: 'p-doctors', label: 'Doctors', sub: 'Every unclaimed doctor', to: '/doctors/unclaimed' },
  { key: 'p-add', label: 'Add a doctor', sub: 'Photo, text or Excel', to: '/doctors/add' },
  { key: 'p-partners', label: 'Doctors on 1HMS', sub: 'Partner doctors from 1HMS hospitals', to: '/doctors' },
];

export default function FindAnything() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const [doctors, setDoctors] = useState<DoctorRow[]>([]);
  const [work, setWork] = useState<{ requests: RequestRow[]; calls: HelpCallRow[] }>({ requests: [], calls: [] });
  const input = useRef<HTMLInputElement>(null);

  // On Doctor Dekho pages Ctrl K is ours. The CMS's own search also listens for it on window, so we catch the key first (capture)
  // and stop it there; otherwise both boxes open on top of each other.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); setOpen(true); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    if (!open) return;
    let live = true;
    Promise.all([unclaimedService.requests({}).catch(() => []), unclaimedService.helpCalls().catch(() => [])])
      .then(([requests, calls]) => { if (live) setWork({ requests, calls }); });
    return () => { live = false; };
  }, [open]);

  useEffect(() => {
    if (!open || q.trim().length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      unclaimedService.doctors({ search: q.trim() }).then((r) => { if (live) setDoctors(r.items.slice(0, 6)); }).catch(() => undefined);
    }, 200);
    return () => { live = false; clearTimeout(t); };
  }, [q, open]);

  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    const places = PLACES.filter((p) => !t || p.label.toLowerCase().includes(t));
    const docs = t.length < 2 ? [] : doctors.map((d) => ({ key: `d-${d.id}`, label: d.name, sub: [d.specialty, d.clinicName, d.city].filter(Boolean).join(' · '), to: `/doctors/unclaimed/${d.id}` }));
    return [...matchWork(q, work.requests, work.calls), ...docs, ...places];
  }, [q, doctors, work]);

  const close = () => { setOpen(false); setQ(''); setAt(0); setDoctors([]); };
  const go = (h: Hit | undefined) => { if (h) { close(); navigate(h.to); } };

  return (
    <>
      <button type="button" className="ud-find" onClick={() => setOpen(true)}><Search size={14} /> Find anything <kbd>Ctrl K</kbd></button>
      {open && (
        <div className="ck-back" onMouseDown={close}>
          <div className="ck" role="dialog" aria-label="Find anything" onMouseDown={(e) => e.stopPropagation()}>
            <input ref={input} autoFocus value={q} placeholder="A doctor, clinic, patient, mobile or reference…" aria-label="Find"
              onChange={(e) => { setQ(e.target.value); setAt(0); }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') close();
                else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(a + 1, hits.length - 1)); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); }
                else if (e.key === 'Enter') go(hits[at]);
              }} />
            <ul>
              {hits.map((h, i) => (
                <li key={h.key}><button type="button" className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={() => go(h)}>
                  <b>{h.label}</b><span className="ud-muted">{h.sub}</span>
                </button></li>
              ))}
              {hits.length === 0 && <li className="hw-empty">Nothing found.</li>}
            </ul>
            <div className="ck-hint"><kbd>↑</kbd> <kbd>↓</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</div>
          </div>
        </div>
      )}
    </>
  );
}
