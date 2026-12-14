import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, Bot, Check, MessageSquare, RotateCcw, Search, Trophy, X } from 'lucide-react';
import type { WaCan } from '../access';
import { waService, waError } from '../services/waService';
import type { EnquiryView, Stage, WaEnquiries, WaEnquiry } from '../types';
import { useCountsStore } from '../../../store/useCountsStore';
import { shortWhen, when, windowLeft } from '../waUtils';

// Everyone who wrote to the marketing number, as enquiries. The CMS keeps the stage by itself (New when they
// write, Talking when someone replies); the team only marks the outcome. "Needs a person" comes first.

const STAGE_LABEL: Record<Stage, string> = { New: 'New', Talking: 'Talking', Converted: 'Converted', Closed: 'Not now' };
const POLL_MS = 15_000;

export default function EnquiriesTab({ can }: { can: WaCan }) {
  const [view, setView] = useState<EnquiryView>('person');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<WaEnquiries | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const setBadge = useCountsStore(s => s.setWhatsApp);

  const load = useCallback(() => waService.enquiries(view, search.trim() || undefined)
    .then(d => { setData(d); setError(null); setBadge(d.counts.needsPerson, d.counts.urgent > 0); })
    .catch(e => setError(waError(e))), [view, search, setBadge]);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const act = async (e: WaEnquiry, what: 'handled' | Stage) => {
    setBusy(e.contactId);
    try {
      if (what === 'handled') await waService.handled(e.contactId);
      else await waService.setStage(e.contactId, what);
      toast.success(what === 'handled' ? 'Marked handled.' : `Moved to ${STAGE_LABEL[what]}.`);
      await load();
    } catch (err) {
      toast.error(waError(err));
    } finally {
      setBusy(null);
    }
  };

  const c = data?.counts;
  const tabs: { id: EnquiryView; label: string; n?: number; urgent?: boolean }[] = [
    { id: 'person', label: 'Needs a person', n: c?.needsPerson, urgent: (c?.urgent ?? 0) > 0 },
    { id: 'new', label: 'New', n: c?.new },
    { id: 'talking', label: 'Talking', n: c?.talking },
    { id: 'converted', label: 'Converted', n: c?.converted },
    { id: 'closed', label: 'Not now' },
    { id: 'all', label: 'All' },
  ];

  return (
    <div className="wa-pad wa-enq">
      <div className="wa-enq-top">
        <div className="wa-pills" role="tablist" aria-label="Which enquiries">
          {tabs.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={view === t.id} className={`wa-pill${view === t.id ? ' on' : ''}`} onClick={() => setView(t.id)}>
              {t.label}{t.n != null && t.n > 0 && <span className={`wa-pill-n${t.urgent ? ' urgent' : ''}`}>{t.n}</span>}
            </button>
          ))}
        </div>
        <div className="wa-search wa-enq-search">
          <Search size={14} />
          <input type="text" placeholder="Search name or number" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search enquiries" />
        </div>
      </div>

      {data && (
        <p className="wa-small hw-muted wa-enq-auto">
          <span>
            <Bot size={13} className="wa-inline-icon" /> Auto-replies are <b className={data.autoOn ? 'wa-on' : ''}>{data.autoOn ? 'on' : 'off'}</b>
            {data.autoOn ? ': simple questions are answered, the rest wait here. ' : ': every message waits for the team. '}
            <Link to="/whatsapp/auto">{data.autoOn ? 'See what they did' : 'Turn them on'}</Link>
          </span>
          {c && c.converted > 0 && <span className="wa-enq-won"><Trophy size={13} /> {c.converted} converted this month</span>}
        </p>
      )}

      {error && <p className="hw-err">{error}</p>}
      {!data && !error && <p className="hw-muted">Loading…</p>}
      {data?.items.length === 0 && (
        <div className="hw-empty">
          <b>{view === 'person' ? 'Nobody is waiting for a person' : 'Nothing here'}</b>
          <span>{view === 'person' ? 'Medical, price and complaint messages, emergencies and questions the auto-replies cannot answer show up here.' : 'People who write to the marketing number appear here by themselves.'}</span>
        </div>
      )}

      <ul className="wa-enq-list">
        {data?.items.map(e => {
          const who = e.name || e.profileName || e.displayPhone;
          const open = windowLeft(e.windowClosesAt);
          return (
            <li key={e.contactId} className={`wa-enq-item${e.needsPersonUrgent ? ' urgent' : e.needsPerson ? ' waiting' : ''}`}>
              <span className="wa-avatar" aria-hidden>{who.slice(0, 1).toUpperCase()}</span>
              <div className="wa-enq-main">
                <div className="wa-chat-line">
                  <b className="wa-chat-name">{who}</b>
                  <span className="wa-chat-time" title={when(e.lastInboundAt ?? e.lastMessageAt ?? '')}>{shortWhen(e.lastInboundAt ?? e.lastMessageAt)}</span>
                </div>
                {e.lastInboundText && <p className="wa-enq-said">“{e.lastInboundText}”</p>}
                <div className="wa-enq-tags">
                  {e.needsPerson && (
                    <span className={`wa-st ${e.needsPersonUrgent ? 'wa-st-bad' : 'wa-st-warn'}`}>
                      {e.needsPersonUrgent && <AlertTriangle size={11} />} {e.needsPersonReason || 'Needs a person'}
                    </span>
                  )}
                  {e.stage && <span className={`wa-st wa-stage-${e.stage.toLowerCase()}`}>{STAGE_LABEL[e.stage]}</span>}
                  <span className="hw-muted wa-small">{e.displayPhone}{e.assignedName ? ` · → ${e.assignedName}` : ''}{open ? ` · reply window ${open}` : ' · template only'}</span>
                </div>
              </div>
              <div className="wa-enq-actions">
                <Link className="hw-btn hw-btn-primary" to={`/whatsapp?chat=${encodeURIComponent(e.contactId)}`}><MessageSquare size={14} /> Open chat</Link>
                {can.reply && e.needsPerson && (
                  <button type="button" className="hw-btn" disabled={busy === e.contactId} onClick={() => act(e, 'handled')} title="Dealt with, for example by phone">
                    <Check size={14} /> Handled
                  </button>
                )}
                {can.reply && (e.stage === 'New' || e.stage === 'Talking') && (
                  <>
                    <button type="button" className="hw-btn" disabled={busy === e.contactId} onClick={() => act(e, 'Converted')}><Trophy size={14} /> Converted</button>
                    <button type="button" className="hw-btn wa-quiet" disabled={busy === e.contactId} onClick={() => act(e, 'Closed')} aria-label="Not now"><X size={14} /> Not now</button>
                  </>
                )}
                {can.reply && (e.stage === 'Converted' || e.stage === 'Closed') && (
                  <button type="button" className="hw-btn" disabled={busy === e.contactId} onClick={() => act(e, 'Talking')}><RotateCcw size={14} /> Reopen</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
