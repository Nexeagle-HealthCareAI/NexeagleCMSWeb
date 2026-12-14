import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, Check, CheckCircle2, Copy, ExternalLink, Facebook, Instagram, MapPin, MessageCircle, Plus, RefreshCw, Search, X } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { PROFILES_EDIT, PROFILES_MOCK } from './access';
import { profileError, profileService } from './services/profileService';
import { hoursText } from './services/mockProfiles';
import type { Brand, BrandFacts, BrandProfile, Day, DayHours, GbpLocation, ProfileChannel, ProfilePreview, ProfilesOverview } from './types';
import './profiles.css';

// Marketing → Business profile: the facts for each brand, written once, and every channel that shows them, with
// what one tap would change. The API does the work (ProfilesController, BrandRules); this page collects the facts
// and shows the result.

const BRANDS: { id: Brand; label: string }[] = [{ id: 'nexeagle', label: 'NexEagle' }, { id: 'doctordekho', label: 'Doctor Dekho' }];
const DAYS: Day[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const DAY_SHORT: Record<Day, string> = { MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu', FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun' };
const ICON = { whatsapp: MessageCircle, google: Search, facebook: Facebook, instagram: Instagram };

const toFacts = (p: BrandProfile): BrandFacts => ({
  name: p.name, about: p.about ?? '', description: p.description ?? '', category: p.category ?? '', phone: p.phone ?? '', email: p.email ?? '',
  website: p.website ?? '', addressLine: p.addressLine ?? '', area: p.area ?? '', city: p.city ?? '', state: p.state ?? '', pincode: p.pincode ?? '',
  landmark: p.landmark ?? '', mapsUrl: p.mapsUrl ?? '', hours: p.hours.map(h => ({ ...h })), bookingUrl: p.bookingUrl ?? '',
  reviewUrl: p.reviewUrl ?? '',
});

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

export default function ProfilesPage() {
  const perms = useAuthStore(s => s.permissions) || [];
  const canEdit = PROFILES_MOCK || perms.includes(PROFILES_EDIT);
  const [data, setData] = useState<ProfilesOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brand, setBrand] = useState<Brand>('nexeagle');
  const [form, setForm] = useState<BrandFacts | null>(null);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);   // bumps after a save, so every channel checks again

  const load = useCallback(async () => {
    try {
      const d = await profileService.overview();
      setData(d);
      setError(null);
      return d;
    } catch (e) {
      setError(profileError(e));
      return null;
    }
  }, []);

  useEffect(() => {
    let live = true;
    profileService.overview()
      .then(d => { if (!live) return; setData(d); setForm(toFacts(d.profiles.find(p => p.brand === 'nexeagle') ?? d.profiles[0])); })
      .catch(e => { if (live) setError(profileError(e)); });
    return () => { live = false; };
  }, []);

  const profile = data?.profiles.find(p => p.brand === brand) ?? null;
  const dirty = !!(profile && form && JSON.stringify(form) !== JSON.stringify(toFacts(profile)));

  const pick = (b: Brand) => {
    if (b === brand) return;
    if (dirty && !window.confirm('You have changes that are not saved. Leave them?')) return;
    setBrand(b);
    const p = data?.profiles.find(x => x.brand === b);
    if (p) setForm(toFacts(p));
  };

  const set = <K extends keyof BrandFacts>(k: K, v: BrandFacts[K]) => setForm(f => (f ? { ...f, [k]: v } : f));

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const saved = await profileService.save(brand, form);
      setData(d => (d ? { ...d, profiles: d.profiles.map(p => (p.brand === brand ? saved : p)) } : d));
      setForm(toFacts(saved));
      setVersion(v => v + 1);
      toast.success('Saved. Each channel below shows what an update would change.');
    } catch (e) {
      toast.error(profileError(e));
    } finally {
      setSaving(false);
    }
  };

  if (error && !data) return <div className="bp-page"><p className="hw-err">{error}</p></div>;
  if (!data || !form || !profile) return <div className="bp-page"><p className="hw-muted">Loading…</p></div>;

  const mine = data.channels.filter(c => c.brand === brand);
  const unlinked = data.channels.filter(c => !c.brand);

  return (
    <div className="bp-page">
      <header className="bp-head">
        <div>
          <h1 className="bp-h1">Business profile</h1>
          <p className="hw-muted">Write the facts once. WhatsApp, Google and Facebook are updated from them with one tap each.</p>
        </div>
        <div className="bp-brands" role="tablist" aria-label="Brand">
          {BRANDS.map(b => {
            const missing = data.profiles.find(p => p.brand === b.id)?.checks.length ?? 0;
            return (
              <button key={b.id} type="button" role="tab" aria-selected={brand === b.id} className={`bp-brand${brand === b.id ? ' on' : ''}`} onClick={() => pick(b.id)}>
                {b.label}{missing > 0 && <span className="bp-n" title={`${missing} things missing`}>{missing}</span>}
              </button>
            );
          })}
        </div>
      </header>

      <div className="bp-grid">
        <section className="bp-form" aria-label={`${profile.name} facts`}>
          {profile.checks.length > 0 && (
            <div className="bp-missing">
              <AlertCircle size={15} aria-hidden />
              <div>
                <b>Missing:</b> {profile.checks.map(c => <span key={c.field} className="bp-chip" title={c.why}>{c.label}</span>)}
              </div>
            </div>
          )}

          <fieldset className="bp-set" disabled={!canEdit}>
            <legend>Basics</legend>
            <Field label="Name" value={form.name} onChange={v => set('name', v)} max={100} hint="As it appears on the sign board." />
            <Field label="About" value={form.about} onChange={v => set('about', v)} max={139} hint="One line. WhatsApp shows it under the name; it is also the Instagram bio." />
            <Field label="Description" value={form.description} onChange={v => set('description', v)} max={750} area hint="A few sentences on what you do and for whom. Google and Facebook show it." />
            <Field label="Category" value={form.category} onChange={v => set('category', v)} max={100} hint="In your words, e.g. Hospital software company." />
          </fieldset>

          <fieldset className="bp-set" disabled={!canEdit}>
            <legend>Contact</legend>
            <div className="bp-two">
              <Field label="Phone" value={form.phone} onChange={v => set('phone', v)} type="tel" placeholder="+91 …" />
              <Field label="Email" value={form.email} onChange={v => set('email', v)} type="email" />
            </div>
            <Field label="Website" value={form.website} onChange={v => set('website', v)} type="url" placeholder="https://" />
            <Field label="Booking link" value={form.bookingUrl} onChange={v => set('bookingUrl', v)} type="url" placeholder="https://" hint="Where people book an appointment or a demo." />
            <Field label="Google review link" value={form.reviewUrl} onChange={v => set('reviewUrl', v)} type="url" placeholder="https://search.google.com/local/writereview?placeid=…"
              hint="Fills itself once the Business Profile is linked. Doctor Dekho asks every patient after a visit to review it on Google with this link." />
          </fieldset>

          <fieldset className="bp-set" disabled={!canEdit}>
            <legend>Address</legend>
            <Field label="Building and street" value={form.addressLine} onChange={v => set('addressLine', v)} max={200} />
            <div className="bp-two">
              <Field label="Area" value={form.area} onChange={v => set('area', v)} placeholder="e.g. Line Bazar" />
              <Field label="City" value={form.city} onChange={v => set('city', v)} />
            </div>
            <div className="bp-two">
              <Field label="State" value={form.state} onChange={v => set('state', v)} />
              <Field label="PIN code" value={form.pincode} onChange={v => set('pincode', v)} inputMode="numeric" max={6} />
            </div>
            <Field label="Landmark" value={form.landmark} onChange={v => set('landmark', v)} max={150} />
            <Field label="Google Maps link" value={form.mapsUrl} onChange={v => set('mapsUrl', v)} type="url" placeholder="https://maps.app.goo.gl/…" />
          </fieldset>

          <fieldset className="bp-set" disabled={!canEdit}>
            <legend>Opening hours</legend>
            <HoursEditor hours={form.hours} onChange={h => set('hours', h)} />
          </fieldset>

          {canEdit && (
            <div className={`bp-save${dirty ? ' show' : ''}`}>
              <span className="hw-muted">Changes are not saved yet.</span>
              <button type="button" className="hw-btn" disabled={saving} onClick={() => setForm(toFacts(profile))}>Undo</button>
              <button type="button" className="hw-btn hw-btn-primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          )}
          {!canEdit && <p className="hw-muted bp-small">You can see the profile. Changing it needs “Edit the business profiles”.</p>}
          {profile.updatedBy && <p className="hw-muted bp-small">Last changed by {profile.updatedBy}, {when(profile.updatedAt)}.</p>}
        </section>

        <aside className="bp-side" aria-label="Where it shows">
          <h2 className="bp-h2">Where it shows</h2>
          {mine.length === 0 && <p className="hw-muted bp-small">No channel shows {profile.name} yet. Choose one below, or connect WhatsApp, Google or Facebook first.</p>}
          {mine.map(c => (
            <ChannelCard key={`${c.channel}:${c.ref}:${version}`} channel={c} profile={profile} dirty={dirty} onChanged={() => { void load(); }} />
          ))}

          {unlinked.length > 0 && (
            <div className="bp-unlinked">
              <h3 className="bp-h3">Not linked to a brand yet</h3>
              {unlinked.map(c => {
                const Icon = ICON[c.channel];
                return (
                  <div key={`${c.channel}:${c.ref}`} className="bp-unlinked-row">
                    <Icon size={15} aria-hidden /> <span className="bp-grow">{c.label}</span>
                    {canEdit && (
                      <button type="button" className="hw-btn" onClick={async () => {
                        try { await profileService.link(c.channel, c.ref, brand); await load(); toast.success(`${c.label} shows ${profile.name} now.`); }
                        catch (e) { toast.error(profileError(e)); }
                      }}>Show {profile.name} here</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <Texts profile={profile} />
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, hint, max, area, type = 'text', placeholder, inputMode }: {
  label: string; value?: string | null; onChange: (v: string) => void; hint?: string; max?: number; area?: boolean;
  type?: string; placeholder?: string; inputMode?: 'numeric';
}) {
  const v = value ?? '';
  return (
    <label className="bp-field">
      <span className="bp-label">
        {label}
        {max && v.length > max * 0.8 && <span className={`bp-count${v.length > max ? ' over' : ''}`}>{v.length}/{max}</span>}
      </span>
      {area
        ? <textarea rows={4} value={v} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
        : <input type={type} value={v} onChange={e => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} />}
      {hint && <span className="bp-hint">{hint}</span>}
    </label>
  );
}

function HoursEditor({ hours, onChange }: { hours: DayHours[]; onChange: (h: DayHours[]) => void }) {
  const of = (d: Day) => hours.filter(h => h.day === d).sort((a, b) => a.open.localeCompare(b.open));
  const put = (d: Day, spells: DayHours[]) => onChange([...hours.filter(h => h.day !== d), ...spells]);
  const preset = (open: string, close: string, days: Day[]) => onChange(days.map(day => ({ day, open, close })));
  const copyMonday = () => {
    const mon = of('MONDAY');
    onChange([...mon, ...DAYS.slice(1, 6).flatMap(day => mon.map(s => ({ ...s, day }))), ...of('SUNDAY')]);
  };
  const text = useMemo(() => hoursText(hours), [hours]);

  return (
    <div className="bp-hours">
      <div className="bp-presets">
        <button type="button" className="wa-pill" onClick={() => preset('09:00', '18:00', DAYS.slice(0, 6))}>Mon–Sat, 9 to 6</button>
        <button type="button" className="wa-pill" onClick={() => preset('10:00', '19:00', DAYS.slice(0, 6))}>Mon–Sat, 10 to 7</button>
        <button type="button" className="wa-pill" onClick={() => preset('00:00', '24:00', DAYS)}>Open 24 hours</button>
        <button type="button" className="wa-pill" onClick={copyMonday} disabled={of('MONDAY').length === 0}>Copy Monday to Tue–Sat</button>
      </div>
      {DAYS.map(d => {
        const spells = of(d);
        const open = spells.length > 0;
        return (
          <div key={d} className={`bp-day${open ? '' : ' closed'}`}>
            <label className="bp-day-name">
              <input type="checkbox" checked={open} onChange={e => put(d, e.target.checked ? [{ day: d, open: '09:00', close: '18:00' }] : [])} />
              {DAY_SHORT[d]}
            </label>
            {!open && <span className="hw-muted bp-small">Closed</span>}
            <div className="bp-spells">
              {spells.map((s, i) => (
                <span key={i} className="bp-spell">
                  <input type="time" aria-label={`${DAY_SHORT[d]} opens`} value={s.open} onChange={e => put(d, spells.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)))} />
                  <span>to</span>
                  <input type="time" aria-label={`${DAY_SHORT[d]} closes`} value={s.close === '24:00' ? '23:59' : s.close}
                    onChange={e => put(d, spells.map((x, j) => (j === i ? { ...x, close: e.target.value === '23:59' ? '24:00' : e.target.value } : x)))} />
                  {spells.length > 1 && (
                    <button type="button" className="bp-icon" aria-label="Remove this spell" onClick={() => put(d, spells.filter((_, j) => j !== i))}><X size={13} /></button>
                  )}
                </span>
              ))}
              {open && spells.length < 2 && (
                <button type="button" className="bp-icon" aria-label={`Add a second spell on ${DAY_SHORT[d]}`} title="Add a second spell (e.g. after lunch)"
                  onClick={() => put(d, [...spells, { day: d, open: '17:00', close: '20:00' }])}><Plus size={13} /></button>
              )}
            </div>
          </div>
        );
      })}
      {text && <p className="bp-hint">Reads as: {text}</p>}
    </div>
  );
}

function ChannelCard({ channel: c, profile, dirty, onChanged }: { channel: ProfileChannel; profile: BrandProfile; dirty: boolean; onChanged: () => void }) {
  const [preview, setPreview] = useState<ProfilePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<GbpLocation[] | null>(null);
  const Icon = ICON[c.channel];
  const needsLocation = c.channel === 'google' && c.problem === 'Choose the Business Profile location.';

  const check = useCallback(() => {
    setError(null);
    profileService.preview(c.channel, c.ref).then(setPreview).catch(e => setError(profileError(e)));
  }, [c.channel, c.ref]);

  useEffect(() => {
    if (needsLocation) return;
    let live = true;
    profileService.preview(c.channel, c.ref).then(p => { if (live) setPreview(p); }).catch(e => { if (live) setError(profileError(e)); });
    return () => { live = false; };
  }, [c.channel, c.ref, needsLocation]);

  const changes = preview?.changes.filter(x => x.changes) ?? [];
  const problem = preview?.problem ?? (needsLocation ? null : c.problem);

  const apply = async () => {
    setBusy(true);
    try {
      const p = await profileService.apply(c.channel, c.ref);
      setPreview(p);
      toast.success(`${c.label} is updated.`);
      onChanged();
    } catch (e) {
      toast.error(profileError(e));
      check();
    } finally {
      setBusy(false);
    }
  };

  const findLocations = async () => {
    setBusy(true);
    try { setLocations(await profileService.googleLocations(c.ref)); }
    catch (e) { setError(profileError(e)); }
    finally { setBusy(false); }
  };

  const choose = async (l: GbpLocation) => {
    try { await profileService.chooseGoogleLocation(c.ref, l); toast.success(`Linked to ${l.title}.`); onChanged(); }
    catch (e) { toast.error(profileError(e)); }
  };

  const status = problem ? 'problem' : !preview ? 'loading' : changes.length === 0 && preview.byHand.length === 0 ? 'ok' : 'diff';

  return (
    <article className={`bp-card bp-${status}`}>
      <header className="bp-card-head">
        <Icon size={16} aria-hidden />
        <b className="bp-grow">{c.label}</b>
        {status === 'ok' && <span className="wa-st wa-st-ok"><CheckCircle2 size={11} /> Up to date</span>}
        {status === 'diff' && changes.length > 0 && <span className="wa-st wa-st-warn">{changes.length} to update</span>}
        {status === 'diff' && changes.length === 0 && <span className="wa-st">Change by hand</span>}
        {!needsLocation && <button type="button" className="bp-icon" aria-label={`Check ${c.label} again`} title="Check again" onClick={check}><RefreshCw size={13} /></button>}
      </header>

      {needsLocation && (
        <div className="bp-card-body">
          <p className="bp-small">Choose which Business Profile listing this Google account manages.</p>
          {!locations && <button type="button" className="hw-btn" disabled={busy} onClick={findLocations}><MapPin size={14} /> {busy ? 'Looking…' : 'Find my listings'}</button>}
          {locations?.length === 0 && <p className="hw-muted bp-small">No listings were found for this Google sign-in.</p>}
          {locations?.map(l => (
            <button key={l.name} type="button" className="bp-location" onClick={() => choose(l)}>
              <b>{l.title}</b><span className="hw-muted bp-small">{l.address}</span>
            </button>
          ))}
          {error && <p className="hw-err bp-small">{error}</p>}
        </div>
      )}

      {!needsLocation && (
        <div className="bp-card-body">
          {problem && <p className="bp-problem"><AlertCircle size={14} aria-hidden /> {problem}</p>}
          {error && <p className="hw-err bp-small">{error}</p>}
          {changes.length > 0 && (
            <ul className="bp-diff">
              {changes.map(x => (
                <li key={x.label}>
                  <span className="bp-diff-label">{x.label}</span>
                  <span className="bp-was">{x.now || 'empty'}</span>
                  <span className="bp-will">{x.then}</span>
                </li>
              ))}
            </ul>
          )}
          {c.editable && changes.length > 0 && c.canApply && (
            <button type="button" className="hw-btn hw-btn-primary" disabled={busy || dirty} onClick={apply} title={dirty ? 'Save the profile first' : undefined}>
              {busy ? 'Updating…' : `Update ${c.channel === 'whatsapp' ? 'WhatsApp' : c.channel === 'google' ? 'Google' : 'Facebook'}`}
            </button>
          )}
          {c.editable && changes.length > 0 && !c.canApply && <p className="hw-muted bp-small">Updating it needs this channel’s setting permission.</p>}

          {preview && preview.byHand.length > 0 && (
            <div className="bp-hand">
              {preview.byHandNote && <p className="bp-small">{preview.byHandNote}</p>}
              <ul className="bp-diff">
                {preview.byHand.map(x => (
                  <li key={x.label}>
                    <span className="bp-diff-label">{x.label}</span>
                    <span className="bp-was">{x.now || 'empty'}</span>
                    <span className="bp-will">
                      {x.then}
                      <button type="button" className="bp-icon" aria-label={`Copy the ${x.label.toLowerCase()}`} onClick={() => {
                        void navigator.clipboard?.writeText(x.then ?? '').then(() => toast.success('Copied.'), () => toast.error('Could not copy.'));
                      }}><Copy size={12} /></button>
                    </span>
                  </li>
                ))}
              </ul>
              {preview.openUrl && <a className="hw-btn" href={preview.openUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open</a>}
            </div>
          )}
          {(c.lastAppliedAt || c.lastError) && (
            <p className="hw-muted bp-small">
              {c.lastAppliedAt && <><Check size={11} /> Updated by {c.lastAppliedBy}, {when(c.lastAppliedAt)}. </>}
              {c.lastError && <span className="bp-err-inline">Last try failed: {c.lastError}</span>}
            </p>
          )}
          {profile && c.channel === 'whatsapp' && <p className="hw-muted bp-small">The timings, address and booking auto-replies can use the texts below (WhatsApp → Auto-replies → Fill from business profile).</p>}
        </div>
      )}
    </article>
  );
}

function Texts({ profile }: { profile: BrandProfile }) {
  const rows = [
    ['Timings reply', profile.texts.hoursReply],
    ['Address reply', profile.texts.addressReply],
    ['Booking reply', profile.texts.bookingReply],
    ['Instagram bio', profile.texts.instagramBio],
  ] as const;
  if (rows.every(([, v]) => !v)) return null;
  return (
    <div className="bp-texts">
      <h3 className="bp-h3">Texts made from these facts</h3>
      {rows.filter(([, v]) => v).map(([label, v]) => (
        <div key={label} className="bp-text">
          <span className="bp-diff-label">{label}</span>
          <p>{v}</p>
        </div>
      ))}
    </div>
  );
}
