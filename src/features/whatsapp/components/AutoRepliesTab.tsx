import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { BadgeCheck, Bot, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../../store/useAuthStore';
import { canViewProfiles } from '../../profiles/access';
import { profileError, profileService } from '../../profiles/services/profileService';
import type { WaCan } from '../access';
import { waService, waError } from '../services/waService';
import type { WaAutoLog, WaAutoRules, WaAutoRulesSave } from '../types';
import { shortWhen, when } from '../waUtils';

// The auto-replies: one switch, the texts the team writes, and what they did. The CMS sends only these texts,
// only inside WhatsApp's 24-hour window, and hands everything else to a person (the rules live in the API).

type TextKey = 'welcomeText' | 'hoursText' | 'addressText' | 'bookingText' | 'handoverText' | 'emergencyText' | 'followUpText' | 'driveText';

const TEXTS: { key: TextKey; label: string; when: string; hint: string }[] = [
  { key: 'welcomeText', label: 'Welcome', when: 'Someone writes for the first time (or after a month).', hint: 'Say who you are and what you can help with.' },
  { key: 'hoursText', label: 'Timings', when: 'They ask when you are open.', hint: 'Days and hours, and holidays.' },
  { key: 'addressText', label: 'Address', when: 'They ask where you are or how to reach you.', hint: 'Address, a landmark and a Google Maps link.' },
  { key: 'bookingText', label: 'Booking', when: 'They ask to book, for an appointment or a demo.', hint: 'How to book, with the link.' },
  { key: 'handoverText', label: 'Hand-over', when: 'A message goes to a person (medical, price, complaint, anything else).', hint: 'A short note that a person will reply, and when.' },
  { key: 'emergencyText', label: 'Emergency', when: 'They write about an emergency. The chat is also marked urgent.', hint: 'Who to call straight away.' },
  { key: 'followUpText', label: 'Follow-up', when: 'Once, when they go quiet after your last message, while the window is still open.', hint: 'A gentle question, no pressure.' },
  { key: 'driveText', label: 'Reply to JOIN', when: 'A doctor writes JOIN from a 1,000-doctor drive link. The chat also waits for a person to call them.', hint: 'Thank them, what they get, and what to send back (name, specialty, city).' },
];

const ACTION: Record<WaAutoLog['action'], { label: string; cls: string }> = {
  Replied: { label: 'Answered', cls: 'wa-st-ok' },
  HandedOver: { label: 'To a person', cls: 'wa-st-warn' },
  FollowedUp: { label: 'Followed up', cls: 'wa-st-wait' },
  Skipped: { label: 'Not sent', cls: 'wa-st-bad' },
};

const toSave = (r: WaAutoRules): WaAutoRulesSave => ({
  isOn: r.isOn, welcomeText: r.welcomeText ?? '', hoursText: r.hoursText ?? '', addressText: r.addressText ?? '', bookingText: r.bookingText ?? '',
  handoverText: r.handoverText ?? '', emergencyText: r.emergencyText ?? '', followUpText: r.followUpText ?? '', driveText: r.driveText ?? '',
  followUpAfterHours: r.followUpAfterHours, maxPerDay: r.maxPerDay,
});

export default function AutoRepliesTab({ can }: { can: WaCan }) {
  const [rules, setRules] = useState<WaAutoRules | null>(null);
  const [form, setForm] = useState<WaAutoRulesSave | null>(null);
  const [log, setLog] = useState<WaAutoLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const perms = useAuthStore(s => s.permissions) || [];
  const fromProfile = canViewProfiles(perms);

  useEffect(() => {
    let live = true;
    Promise.all([waService.autoRules(), waService.autoLog()])
      .then(([r, l]) => { if (!live) return; setRules(r); setForm(toSave(r)); setLog(l); })
      .catch(e => { if (live) setError(waError(e)); });
    return () => { live = false; };
  }, []);

  if (error) return <p className="hw-err wa-pad">{error}</p>;
  if (!rules || !form) return <p className="hw-muted wa-pad">Loading…</p>;

  const editable = rules.canEdit && can.settings;
  const dirty = JSON.stringify(form) !== JSON.stringify(toSave(rules));
  const written = TEXTS.filter(t => (form[t.key] ?? '').trim()).length;

  const save = async (next: WaAutoRulesSave, done: string) => {
    setSaving(true);
    try {
      const r = await waService.saveAutoRules(next);
      setRules(r);
      setForm(toSave(r));
      toast.success(done);
    } catch (e) {
      toast.error(waError(e));
    } finally {
      setSaving(false);
    }
  };

  // The timings, address and booking texts, made by the API from Marketing → Business profile.
  const fill = async () => {
    try {
      const o = await profileService.overview();
      const brand = o.channels.find(c => c.channel === 'whatsapp')?.brand;
      const p = o.profiles.find(x => x.brand === brand);
      if (!p) { toast.error('Choose which brand WhatsApp shows in Marketing → Business profile first.'); return; }
      const t = p.texts;
      const filled = [t.hoursReply && 'timings', t.addressReply && 'address', t.bookingReply && 'booking'].filter(Boolean);
      if (filled.length === 0) { toast.error(`The ${p.name} profile has no hours, address or booking link yet.`); return; }
      setForm(f => (f ? {
        ...f,
        hoursText: t.hoursReply ?? f.hoursText, addressText: t.addressReply ?? f.addressText, bookingText: t.bookingReply ?? f.bookingText,
      } : f));
      toast.success(`Filled ${filled.join(', ')} from the ${p.name} profile. Check them, then save.`);
    } catch (e) {
      toast.error(profileError(e));
    }
  };

  const toggle = () => {
    const next = { ...toSave(rules), isOn: !rules.isOn };
    void save(next, next.isOn ? 'Auto-replies are on.' : 'Auto-replies are off. Every message now waits for the team.');
  };

  return (
    <div className="wa-pad wa-auto">
      <section className={`wa-auto-hero${rules.isOn ? ' on' : ''}`}>
        <Bot size={28} aria-hidden />
        <div className="wa-grow">
          <h2 className="wa-h2">Auto-replies are {rules.isOn ? 'on' : 'off'}</h2>
          <p className="wa-small hw-muted">
            {rules.isOn
              ? <>Today: <b>{rules.repliedToday}</b> answered · <b>{rules.handedOverToday}</b> handed to a person · <b>{rules.followedUpToday}</b> follow-ups.{rules.onSince ? <> On since {when(rules.onSince)}.</> : null}</>
              : 'Every message waits for the team. Enquiries are still kept and sorted.'}
          </p>
        </div>
        <button
          type="button" role="switch" aria-checked={rules.isOn} aria-label="Auto-replies" className={`wa-switch${rules.isOn ? ' on' : ''}`}
          disabled={!editable || saving || dirty} onClick={toggle}
          title={dirty ? 'Save your changes first' : editable ? undefined : 'Changing this needs “Change WhatsApp settings”'}
        >
          <span />
        </button>
      </section>

      <section className="wa-auto-rules">
        <ShieldCheck size={16} aria-hidden />
        <div className="wa-small">
          <b>Always to a person:</b> medical questions, prices and money, complaints, emergencies, photos and voice notes, and anything the texts below do not answer.
          {' '}Sent only inside WhatsApp’s 24-hour window, at most {form.maxPerDay} automatic messages to one person a day, never the same text twice in 12 hours,
          and quiet for 2 hours after someone on the team replies. An empty text means that case goes to a person.
        </div>
      </section>

      {editable && fromProfile && (
        <div className="wa-row">
          <button type="button" className="hw-btn" onClick={fill}><BadgeCheck size={14} /> Fill timings, address and booking from the business profile</button>
          <Link className="wa-small" to="/marketing/profile">Edit the business profile</Link>
        </div>
      )}

      <div className="wa-auto-grid">
        {TEXTS.map(t => {
          const value = form[t.key] ?? '';
          return (
            <label key={t.key} className="wa-auto-text">
              <span className="wa-row wa-between">
                <b>{t.label}</b>
                {value.trim() ? <span className="wa-st wa-st-ok">Ready</span> : <span className="wa-st">Goes to a person</span>}
              </span>
              <span className="wa-small hw-muted">{t.when}</span>
              <textarea
                rows={3} maxLength={1000} value={value} disabled={!editable} placeholder={t.hint}
                onChange={e => setForm(f => (f ? { ...f, [t.key]: e.target.value } : f))}
              />
              <span className="wa-small hw-muted wa-count">{value.length}/1000</span>
            </label>
          );
        })}
      </div>

      <div className="wa-row">
        <label className="wa-small">Follow-up after{' '}
          <select value={form.followUpAfterHours} disabled={!editable} onChange={e => setForm(f => (f ? { ...f, followUpAfterHours: Number(e.target.value) } : f))}>
            {[2, 4, 6, 12].map(h => <option key={h} value={h}>{h} hours</option>)}
          </select>{' '}of silence
        </label>
        <label className="wa-small">At most{' '}
          <select value={form.maxPerDay} disabled={!editable} onChange={e => setForm(f => (f ? { ...f, maxPerDay: Number(e.target.value) } : f))}>
            {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
          </select>{' '}automatic messages per person a day
        </label>
      </div>

      {editable && (
        <div className={`wa-auto-save${dirty ? ' show' : ''}`}>
          <span className="wa-small">{written} of {TEXTS.length} texts written.</span>
          <button type="button" className="hw-btn" disabled={!dirty || saving} onClick={() => setForm(toSave(rules))}>Undo</button>
          <button type="button" className="hw-btn hw-btn-primary" disabled={!dirty || saving} onClick={() => save(form, 'Saved. The auto-replies use the new texts now.')}>
            {saving ? 'Saving…' : 'Save texts'}
          </button>
        </div>
      )}
      {!editable && <p className="wa-small hw-muted">You can see the texts. Changing them needs “Change WhatsApp settings”.</p>}

      <section className="wa-auto-log">
        <h3 className="wa-h3">What they did</h3>
        {log.length === 0 && <p className="hw-muted wa-small">Nothing yet. Each answer, hand-over and follow-up shows here with the reason.</p>}
        <ul>
          {log.map(l => (
            <li key={l.logId}>
              <span className={`wa-st ${ACTION[l.action]?.cls ?? ''}`}>{ACTION[l.action]?.label ?? l.action}</span>
              <Link to={`/whatsapp?chat=${encodeURIComponent(l.contactId)}`} className="wa-auto-who">{l.who}</Link>
              <span className="wa-small hw-muted wa-grow">{l.reason}</span>
              <span className="wa-chat-time" title={when(l.createdAt)}>{shortWhen(l.createdAt)}</span>
            </li>
          ))}
        </ul>
        {rules.updatedBy && <p className="wa-small hw-muted">Texts last changed by {rules.updatedBy}, {when(rules.updatedAt)}.</p>}
      </section>
    </div>
  );
}
