import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, Bot, Check, MessageSquare, Phone, RotateCcw, Trophy, X } from 'lucide-react';
import type { SocialCan } from '../access';
import { socialError, socialService } from '../services/socialService';
import type { EnquiryView, SocialAccount, SocialAutoLog, SocialEnquiries, SocialEnquiry } from '../types';
import { shortWhen, when } from '../socialUtils';
import { useCountsStore } from '../../../store/useCountsStore';

// Facebook & Instagram → Enquiries: message threads, comments and lead forms in one list, the way WhatsApp's
// Enquiries tab works. The API reads every new message and comment, keeps the stage, and marks what needs a person;
// the team only answers, marks the outcome, or turns the auto-replies on.

const POLL_MS = 20_000;
const TEXT_NAME = { welcome: 'welcome', hours: 'timings', address: 'address', booking: 'booking', followup: 'follow-up' } as const;
const STAGE_LABEL = { New: 'New', Talking: 'Talking', Converted: 'Converted', Closed: 'Not now' } as const;
const ACTION: Record<SocialAutoLog['action'], { label: string; cls: string }> = {
  Replied: { label: 'Answered', cls: 'wa-st-ok' },
  HandedOver: { label: 'To a person', cls: 'wa-st-warn' },
  FollowedUp: { label: 'Followed up', cls: 'wa-st-wait' },
  Skipped: { label: 'Not sent', cls: 'wa-st-bad' },
};

const place = (e: SocialEnquiry) =>
  e.kind === 'form' ? 'Lead form' : e.kind === 'comment' ? `${e.channel === 'instagram' ? 'Instagram' : 'Facebook'} comment` : e.channel === 'instagram' ? 'Instagram message' : 'Messenger';

export default function EnquiriesTab({ account, can }: { account: SocialAccount; can: SocialCan }) {
  const [view, setView] = useState<EnquiryView>('person');
  const [data, setData] = useState<SocialEnquiries | null>(null);
  const [log, setLog] = useState<SocialAutoLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const setBadge = useCountsStore(s => s.setSocialPerson);

  const load = useCallback(() => socialService.enquiries(view, account.accountId)
    .then(d => { setData(d); setError(null); setBadge(d.counts.needsPerson + d.counts.toCall, d.counts.urgent > 0); })
    .catch(e => setError(socialError(e))), [view, account.accountId, setBadge]);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { socialService.autoLog().then(setLog).catch(() => setLog([])); }, []);

  const act = async (e: SocialEnquiry, what: 'handled' | 'Converted' | 'Closed' | 'Talking') => {
    setBusy(e.id);
    try {
      if (what === 'handled') await socialService.handled(e.kind === 'comment' ? 'comment' : 'dm', e.id);
      else await socialService.setStage(e.id, what);
      toast.success(what === 'handled' ? 'Marked handled.' : `Moved to ${STAGE_LABEL[what]}.`);
      await load();
    } catch (err) {
      toast.error(socialError(err));
    } finally {
      setBusy(null);
    }
  };

  const flip = async (key: 'autoOn' | 'commentRepliesOn') => {
    if (!data) return;
    try {
      const next = await socialService.autoSwitch({ autoOn: data.autoOn, commentRepliesOn: data.commentRepliesOn, [key]: !data[key] });
      setData(d => (d ? { ...d, ...next } : d));
      toast.success(key === 'autoOn'
        ? (next.autoOn ? 'Message auto-replies are on.' : 'Message auto-replies are off.')
        : (next.commentRepliesOn ? 'Private replies to comments are on.' : 'Private replies to comments are off.'));
    } catch (err) {
      toast.error(socialError(err));
    }
  };

  const c = data?.counts;
  const tabs: { id: EnquiryView; label: string; n?: number; urgent?: boolean }[] = [
    { id: 'person', label: 'Needs a person', n: c ? c.needsPerson + c.toCall : undefined, urgent: (c?.urgent ?? 0) > 0 },
    { id: 'forms', label: 'Form leads to call', n: c?.toCall },
    { id: 'new', label: 'New', n: c?.new },
    { id: 'talking', label: 'Talking', n: c?.talking },
    { id: 'converted', label: 'Converted' },
    { id: 'all', label: 'All' },
  ];

  return (
    <div className="wa-pad wa-enq">
      {data && (
        <section className="sc-auto">
          <div className="sc-auto-row">
            <Bot size={16} aria-hidden />
            <div className="wa-grow">
              <b>Answer simple questions in Messenger and Instagram messages</b>
              <span className="wa-small hw-muted"> Timings, address and booking, with the texts from WhatsApp → Auto-replies, inside Meta’s 24-hour window.</span>
            </div>
            <button type="button" role="switch" aria-checked={data.autoOn} aria-label="Message auto-replies" className={`wa-switch${data.autoOn ? ' on' : ''}`}
              disabled={!data.canSwitch} onClick={() => flip('autoOn')}><span /></button>
          </div>
          <div className="sc-auto-row">
            <MessageSquare size={16} aria-hidden />
            <div className="wa-grow">
              <b>Private message to comments that ask for timings, the address or booking</b>
              <span className="wa-small hw-muted"> One per comment (Meta’s limit). Nothing is ever posted publicly.</span>
            </div>
            <button type="button" role="switch" aria-checked={data.commentRepliesOn} aria-label="Private replies to comments" className={`wa-switch${data.commentRepliesOn ? ' on' : ''}`}
              disabled={!data.canSwitch} onClick={() => flip('commentRepliesOn')}><span /></button>
          </div>
          <p className="wa-small hw-muted">
            Texts written: {data.ready.length === 0 ? 'none yet' : data.ready.map(k => TEXT_NAME[k]).join(', ')}. <Link to="/whatsapp/auto">Write or change them</Link>. Medical, price and complaint messages, emergencies, photos and voice notes always wait for a person.
          </p>
        </section>
      )}

      <div className="wa-pills" role="tablist" aria-label="Which enquiries">
        {tabs.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={view === t.id} className={`wa-pill${view === t.id ? ' on' : ''}`} onClick={() => setView(t.id)}>
            {t.label}{t.n != null && t.n > 0 && <span className={`wa-pill-n${t.urgent ? ' urgent' : ''}`}>{t.n}</span>}
          </button>
        ))}
      </div>

      {error && <p className="hw-err">{error}</p>}
      {!data && !error && <p className="hw-muted">Loading…</p>}
      {data?.items.length === 0 && (
        <div className="hw-empty">
          <b>{view === 'person' ? 'Nobody is waiting for a person' : 'Nothing here'}</b>
          <span>Messages, comments and form leads that need the team show up here by themselves.</span>
        </div>
      )}

      <ul className="wa-enq-list">
        {data?.items.map(e => (
          <li key={`${e.kind}-${e.id}`} className={`wa-enq-item${e.urgent ? ' urgent' : e.needsPerson ? ' waiting' : ''}`}>
            <span className={`wa-avatar sc-av-${e.kind === 'comment' ? 'comment' : e.channel === 'instagram' ? 'instagram' : 'messenger'}`} aria-hidden>{e.who.slice(0, 1).toUpperCase()}</span>
            <div className="wa-enq-main">
              <div className="wa-chat-line">
                <b className="wa-chat-name">{e.who}</b>
                <span className="wa-chat-time" title={when(e.at)}>{shortWhen(e.at)}</span>
              </div>
              {e.text && <p className="wa-enq-said">{e.kind === 'form' ? e.text : `“${e.text}”`}</p>}
              <div className="wa-enq-tags">
                <span className="wa-st">{place(e)}</span>
                {e.needsPerson && <span className={`wa-st ${e.urgent ? 'wa-st-bad' : 'wa-st-warn'}`}>{e.urgent && <AlertTriangle size={11} />} {e.reason || 'Needs a person'}</span>}
                {e.stage && e.kind === 'dm' && <span className={`wa-st wa-stage-${e.stage.toLowerCase()}`}>{STAGE_LABEL[e.stage]}</span>}
                {e.handle && <span className="hw-muted wa-small">{e.handle}</span>}
              </div>
            </div>
            <div className="wa-enq-actions">
              {e.kind === 'form' ? (
                <>
                  {e.phone && <a className="hw-btn hw-btn-primary" href={`tel:${e.phone.replace(/\s+/g, '')}`}><Phone size={14} /> Call {e.phone}</a>}
                  <Link className="hw-btn" to="/social/leads">Open lead</Link>
                </>
              ) : (
                <Link className="hw-btn hw-btn-primary" to={`/social/inbox?open=${e.kind}:${encodeURIComponent(e.id)}`}><MessageSquare size={14} /> Open</Link>
              )}
              {can.reply && e.needsPerson && e.kind !== 'form' && (
                <button type="button" className="hw-btn" disabled={busy === e.id} onClick={() => act(e, 'handled')} title="Dealt with, for example by phone"><Check size={14} /> Handled</button>
              )}
              {can.reply && e.kind === 'dm' && (e.stage === 'New' || e.stage === 'Talking') && (
                <>
                  <button type="button" className="hw-btn" disabled={busy === e.id} onClick={() => act(e, 'Converted')}><Trophy size={14} /> Converted</button>
                  <button type="button" className="hw-btn wa-quiet" disabled={busy === e.id} onClick={() => act(e, 'Closed')}><X size={14} /> Not now</button>
                </>
              )}
              {can.reply && e.kind === 'dm' && (e.stage === 'Converted' || e.stage === 'Closed') && (
                <button type="button" className="hw-btn" disabled={busy === e.id} onClick={() => act(e, 'Talking')}><RotateCcw size={14} /> Reopen</button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <section className="wa-auto-log">
        <h3 className="wa-h3">What the auto-replies did</h3>
        {log.length === 0 && <p className="hw-muted wa-small">Nothing yet. Each answer and hand-over shows here with the reason.</p>}
        <ul>
          {log.map(l => (
            <li key={l.logId}>
              <span className={`wa-st ${ACTION[l.action]?.cls ?? ''}`}>{ACTION[l.action]?.label ?? l.action}</span>
              <b className="wa-auto-who">{l.who}</b>
              <span className="wa-small hw-muted wa-grow">{l.commentId ? 'Comment · ' : ''}{l.reason}</span>
              <span className="wa-chat-time" title={when(l.createdAt)}>{shortWhen(l.createdAt)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
