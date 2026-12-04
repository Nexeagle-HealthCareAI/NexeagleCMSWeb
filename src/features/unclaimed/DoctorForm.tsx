import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Search, Trash2 } from 'lucide-react';
import { emptyChamber, emptyClinic, hasContent, inCategory, phoneProblem, quickSpecialties, readTown, TOWN_KEY } from './drafts';
import { DAY_SETS, FEES, HOURS, hoursKey, readiness, type ReadyItem } from './doctorReady';
import { usePhone } from './usePhone';
import PhoneList from './PhoneList';
import { DAYS, unclaimedService, type ChamberWrite, type Clinic, type ClinicWrite, type DoctorWrite, type Specialty } from './unclaimedService';

// The unclaimed doctor's profile, made to be filled in quickly on a phone at the clinic: taps instead of typing wherever the answer is
// one of a few (specialty, clinic, OPD days, hours, fee, source, consent), three short sections with the optional details folded away,
// and a bar at the bottom that says what still stops publishing and saves and publishes in one go. Used to add (with the AI's reading
// filled in and its unsure fields outlined) and to edit; when editing on a phone each section opens from a one-line summary.

const SOURCES: [string, string][] = [['field_visit', 'Field visit'], ['signboard', 'Signboard'], ['clinic_website', 'Website'], ['visiting_list', 'Visiting list'], ['other', 'Other']];
const CONSENT: [string, string][] = [['none', 'Not asked'], ['verbal_on_visit', 'Agreed on a visit'], ['written', 'Agreed in writing']];
// The three answers as large choices, the one that publishes first.
const CONSENT_CARDS: [string, string, string][] = [
  ['verbal_on_visit', 'Agreed on a visit', 'The clinic said yes when we visited'],
  ['written', 'Agreed in writing', 'On WhatsApp, a letter or a form'],
  ['none', 'Not asked yet', 'Saves as a draft; it can’t be published'],
];
const QUALS = ['MBBS', 'MD', 'MS', 'DNB', 'DM', 'MCh'];
// The five things a person fills in to publish, in the order of the form; "where it came from" and "checked today" are set for them.
const CORE: ReadyItem['key'][] = ['name', 'specialty', 'clinic', 'days', 'consent'];

const num = (v: string) => (v.replace(/\D/g, '') ? Number(v.replace(/\D/g, '')) : null);

interface Props {
  initial: DoctorWrite;
  unsure?: string[];
  saving: boolean;
  /** "add" saves a new draft; "edit" saves an existing doctor. */
  mode: 'add' | 'edit';
  /** Published already: the main button only saves. */
  published?: boolean;
  /** May publish: the main button saves and publishes once everything is in. */
  canPublish?: boolean;
  /** Checked within 90 days (from the saved profile), so "Checked today" need not be ticked again to publish. */
  checkedRecently?: boolean;
  /** Keep the form in this browser under this key as it is typed, so a dropped connection loses nothing. */
  keepAs?: string;
  /** A site specialty (e.g. "psychiatry", from the Overview) to choose once the list has loaded, if none is chosen yet. */
  suggestSpecialty?: string | null;
  /** In the Add a doctor pop-up on a computer: the doctor and the clinic side by side, and the checklist in the footer. */
  wide?: boolean;
  /** Filled from a photo or text by the AI: fields it read (and was sure of) carry a small "Read" tag. */
  readFrom?: 'photo' | 'text' | null;
  /** Team-only numbers of this doctor's listed clinics, by clinic id (from the saved profile): editable under a chosen clinic. */
  clinicPhones?: Record<string, string[]>;
  onSubmit: (body: DoctorWrite, publish: boolean) => void;
}

export default function DoctorForm({ initial, unsure = [], saving, mode, published = false, canPublish = false, checkedRecently = false, keepAs, suggestSpecialty, wide = false, readFrom = null, clinicPhones = {}, onSubmit }: Props) {
  const [d, setD] = useState<DoctorWrite>(initial);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [allSpecialties, setAllSpecialties] = useState(false);
  const [more, setMore] = useState(false);
  const [moreChamber, setMoreChamber] = useState<number | null>(null);
  const [otherHours, setOtherHours] = useState<Record<number, boolean>>({});
  const [otherFee, setOtherFee] = useState<Record<number, boolean>>({});
  const [clinicQuery, setClinicQuery] = useState<Record<number, string>>({});
  const phone = usePhone();
  const compact = phone && mode === 'edit';
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const refs = { doctor: useRef<HTMLElement>(null), clinic: useRef<HTMLElement>(null), source: useRef<HTMLElement>(null) };

  useEffect(() => { setD(initial); }, [initial]);
  useEffect(() => {
    unclaimedService.specialties().then(setSpecialties).catch(() => undefined);
    unclaimedService.clinics().then(setClinics).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!keepAs) return;
    // Only a form with something in it is kept; an untouched one is not, so the next visit doesn't offer to "carry on" a blank doctor.
    const t = setTimeout(() => { try { if (hasContent(d)) localStorage.setItem(keepAs, JSON.stringify(d)); } catch { /* storage full or blocked */ } }, 400);
    return () => clearTimeout(t);
  }, [d, keepAs]);

  // "Fill in by hand" can be tapped before the specialty list has loaded; choose the suggested one as soon as it has.
  useEffect(() => {
    if (!suggestSpecialty || !specialties.length) return;
    const hit = inCategory(suggestSpecialty, specialties);
    if (hit) setD((x) => (x.specialityId ? x : { ...x, specialityId: hit.id }));
  }, [suggestSpecialty, specialties]);

  const quick = useMemo(() => quickSpecialties(specialties), [specialties]);
  const groups = useMemo(() => {
    const m = new Map<string, Specialty[]>();
    for (const s of specialties) m.set(s.category ?? 'Other', [...(m.get(s.category ?? 'Other') ?? []), s]);
    return [...m.entries()];
  }, [specialties]);
  const chosen = specialties.find((s) => s.id === d.specialityId);
  const chosenIsQuick = quick.some((q) => q.id === d.specialityId);

  const items = readiness(d, checkedRecently);
  const missing = items.filter((i) => !i.ok);
  const done = items.length - missing.length;

  const set = <K extends keyof DoctorWrite>(k: K, v: DoctorWrite[K]) => setD((x) => ({ ...x, [k]: v }));
  const setChamber = (i: number, c: Partial<ChamberWrite>) => setD((x) => ({ ...x, chambers: x.chambers.map((ch, j) => (j === i ? { ...ch, ...c } : ch)) }));
  const setNewClinic = (i: number, c: Partial<ClinicWrite>) =>
    setD((x) => ({ ...x, chambers: x.chambers.map((ch, j) => (j === i ? { ...ch, newClinic: { ...(ch.newClinic ?? emptyClinic()), ...c } } : ch)) }));
  const cls = (field: string, base = '') => `${base} ${unsure.includes(field) ? 'ud-unsure' : ''}`.trim() || undefined;
  // A small green "Read" beside a label the AI filled and was sure of; an unsure one is outlined instead.
  const readTag = (field: string, has: boolean) => (readFrom && has && !unsure.includes(field) ? <span className="df-read" aria-hidden="true">Read</span> : null);
  const addQual = (q: string) => {
    const now = (d.qualifications ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    if (!now.some((x) => x.toUpperCase().startsWith(q.toUpperCase()))) set('qualifications', [...now, q].join(', '));
  };

  const setDays = (i: number, names: string[]) => {
    const ch = d.chambers[i];
    const t = ch.days[0] ?? { from: HOURS[1].from, to: HOURS[1].to };
    setChamber(i, { days: DAYS.filter((n) => names.includes(n)).map((n) => ch.days.find((x) => x.day === n) ?? { day: n, from: t.from, to: t.to }) });
  };
  const toggleDay = (i: number, n: string) => {
    const on = d.chambers[i].days.map((x) => x.day);
    setDays(i, on.includes(n) ? on.filter((x) => x !== n) : [...on, n]);
  };
  const setHours = (i: number, from: string, to: string) => setChamber(i, { days: d.chambers[i].days.map((x) => ({ ...x, from, to })) });
  const setTime = (i: number, which: 'from' | 'to', value: string) => setChamber(i, { days: d.chambers[i].days.map((x) => ({ ...x, [which]: value })) });

  // Recent clinics: those in the town last used (or this chamber's town), so the usual few are one tap.
  // The town of this doctor's clinic (new or listed), else the town last used on this device.
  const town = (d.chambers.map((c) => c.newClinic?.city || clinics.find((x) => x.clinicId === c.clinicId)?.city).find(Boolean) ?? readTown()).trim().toLowerCase();
  const nearby = clinics.filter((c) => !town || c.city.toLowerCase() === town).slice(0, 3);

  const jumpTo = (item: ReadyItem | undefined) => {
    if (!item) return;
    const section = item.key === 'name' || item.key === 'specialty' ? 'doctor' : item.key === 'source' || item.key === 'consent' || item.key === 'checked' ? 'source' : 'clinic';
    setOpen((o) => ({ ...o, [section]: true }));
    requestAnimationFrame(() => refs[section].current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  };

  const submit = (publish: boolean) => {
    if (!d.fullName.trim()) { jumpTo(items.find((i) => i.key === 'name')); return setProblem("Add the doctor's name."); }
    if (!d.specialityId) { jumpTo(items.find((i) => i.key === 'specialty')); return setProblem('Choose a specialty.'); }
    for (const ch of d.chambers) {
      if (!ch.clinicId && !(ch.newClinic?.name.trim() && ch.newClinic?.city.trim())) { jumpTo(items.find((i) => i.key === 'clinic')); return setProblem("Each clinic needs a name and town, or choose one already listed."); }
      if (ch.newClinic?.whatsAppOptIn && !ch.newClinic.whatsAppNumber?.trim()) { setMoreChamber(d.chambers.indexOf(ch)); return setProblem("Give the clinic's WhatsApp number to send it request links."); }
      const clinicPhone = phoneProblem(ch.clinicId ? ch.clinicOtherPhones : ch.newClinic?.otherPhones, "the clinic's");
      if (clinicPhone) { jumpTo(items.find((i) => i.key === 'clinic')); return setProblem(clinicPhone); }
    }
    const doctorPhone = phoneProblem(d.contactPhones, "the doctor's");
    if (doctorPhone) { jumpTo(items.find((i) => i.key === 'name')); return setProblem(doctorPhone); }
    setProblem(null);
    const newTown = d.chambers.map((c) => c.newClinic?.city?.trim()).find(Boolean);
    if (newTown) { try { localStorage.setItem(TOWN_KEY, newTown); } catch { /* ignore */ } }
    const tidy = (v: string[] | undefined) => (v ?? []).map((x) => x.trim()).filter(Boolean);
    onSubmit({
      ...d, contactPhones: tidy(d.contactPhones),
      chambers: d.chambers.map((ch) => (ch.clinicId
        ? { ...ch, newClinic: null, clinicOtherPhones: ch.clinicOtherPhones === undefined ? undefined : tidy(ch.clinicOtherPhones) }
        : ch.newClinic ? { ...ch, clinicOtherPhones: undefined, newClinic: { ...ch.newClinic, otherPhones: tidy(ch.newClinic.otherPhones) } } : ch)),
    }, publish);
  };

  const ready = missing.length === 0;
  const willPublish = canPublish && !published;
  const ok = (k: ReadyItem['key']) => items.find((i) => i.key === k)!.ok;
  const sectionOk = { doctor: ok('name') && ok('specialty'), clinic: ok('clinic') && ok('days'), source: ok('source') && ok('consent') && ok('checked') };

  const chamberSummary = (c: ChamberWrite) => {
    const clinic = c.clinicId ? clinics.find((x) => x.clinicId === c.clinicId)?.name : c.newClinic?.name;
    const days = c.days.length ? `${c.days.map((x) => x.day).join(', ')} ${c.days[0].from}–${c.days[0].to}` : 'no OPD days yet';
    return [clinic || 'No clinic yet', days, c.fee ? `₹${c.fee}` : ''].filter(Boolean).join(' · ');
  };
  const loaded = specialties.length > 0 && clinics.length > 0;
  const summaries = {
    doctor: !loaded && d.specialityId ? 'Loading…' : [chosen ? chosen.patientFacingName ?? chosen.name : 'No specialty yet', d.qualifications].filter(Boolean).join(' · '),
    clinic: !loaded && d.chambers.some((c) => c.clinicId) ? 'Loading…' : d.chambers.map(chamberSummary).join(' / '),
    source: [SOURCES.find(([v]) => v === d.source)?.[1], CONSENT.find(([v]) => v === d.consentStatus)?.[1]].filter(Boolean).join(' · '),
  };

  const Section = ({ id, n, title, hint, children }: { id: 'doctor' | 'clinic' | 'source'; n: number; title: string; hint?: string; children: React.ReactNode }) => {
    const isOpen = !compact || open[id];
    return (
      <section ref={refs[id]} className="df-card" aria-label={title}>
        {compact ? (
          <button type="button" className="df-sum" aria-expanded={!!isOpen} onClick={() => setOpen((o) => ({ ...o, [id]: !o[id] }))}>
            <span className={`df-n ${sectionOk[id] ? 'ok' : 'todo'}`}>{sectionOk[id] ? <Check size={13} /> : '!'}</span>
            <span className="df-sum-text"><b>{title}</b><span className="ud-muted">{summaries[id]}</span></span>
            {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        ) : (
          <h2 className="df-h"><span className={`df-n ${sectionOk[id] ? 'ok' : ''}`}>{sectionOk[id] ? <Check size={13} /> : n}</span>{title}{hint && <span className="df-hint">{hint}</span>}</h2>
        )}
        {isOpen && <div className="df-body">{children}</div>}
      </section>
    );
  };

  // Consent sits under the doctor in the wide pop-up (so the two columns end together), and last everywhere else.
  const consentSection = Section({ id: 'source', n: 3, title: 'Clinic’s consent to list', hint: 'Needed to publish', children: (
        <>
          <div className="df-consent" role="group" aria-label="Clinic's consent to list">
            {CONSENT_CARDS.map(([v, l, why]) => (
              // "Not asked" is where every new doctor starts, so it is not shown as chosen: the footer says consent is still missing.
              <button key={v} type="button" className={d.consentStatus === v && v !== 'none' ? 'on' : ''} aria-pressed={d.consentStatus === v && v !== 'none'} aria-label={l} onClick={() => set('consentStatus', v)}>
                <b>{l}</b><span>{why}</span>
              </button>
            ))}
          </div>
          <div className="df-inline">
            <label className="df-from">Details came from
              <select aria-label="Where the details came from" value={d.source} onChange={(e) => set('source', e.target.value)}>
                {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <button type="button" className="df-tick" role="checkbox" aria-checked={d.verified} onClick={() => set('verified', !d.verified)}>
              <span className={d.verified ? 'on' : ''}>{d.verified && <Check size={15} />}</span> I checked these details today
            </button>
          </div>
        </>
      ) });

  // Enter in a text box does nothing: only the buttons save, so a stray Enter can never publish.
  return (
    <form className="df" onSubmit={(e) => e.preventDefault()} aria-label="Doctor's profile">
      {mode === 'edit' && <div className="df-ready" aria-label="Before publishing">
        <div className="df-bars">{items.map((i) => <span key={i.key} className={i.ok ? 'ok' : ''} />)}</div>
        <span className="ud-muted">
          {ready ? 'Everything needed to publish is in.' : `${done} of ${items.length} done to publish · missing: `}
          {missing.map((m, k) => <React.Fragment key={m.key}>{k > 0 && ', '}<button type="button" className="df-link" onClick={() => jumpTo(m)}>{m.label}</button></React.Fragment>)}
        </span>
        {keepAs && hasContent(d) && <span className="df-kept">Kept on this device</span>}
      </div>}

      {/* Rendered as a function, not as <Section>: a component defined in the render would remount (and lose focus) on every key. */}
      <div className={wide ? 'df-cols' : 'df-flow'}>
      <div className="df-flow">
      {Section({ id: 'doctor', n: 1, title: 'Doctor', hint: 'Name and specialty are needed', children: (
        <>
          <label className="hw-field"><span>Name {readTag('doctorName', !!d.fullName)}</span><input type="text" className={cls('doctorName')} value={d.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Dr. S. Rahman" autoComplete="off" /></label>
          <div className="hw-field"><span>Specialty {readTag('specialty', !!d.specialityId)}</span>
            <div className={cls('specialty', 'df-chips')} role="group" aria-label="Specialty">
              {quick.map((q) => <button key={q.id} type="button" className={`df-chip ${d.specialityId === q.id ? 'on' : ''}`} aria-pressed={d.specialityId === q.id} onClick={() => set('specialityId', q.id)}>{q.label}</button>)}
              {chosen && !chosenIsQuick && <button type="button" className="df-chip on" aria-pressed="true" onClick={() => setAllSpecialties(true)}>{chosen.patientFacingName ?? chosen.name}</button>}
              <button type="button" className={`df-chip ${allSpecialties ? 'soft' : ''}`} onClick={() => setAllSpecialties((v) => !v)}>Other…</button>
            </div>
            {allSpecialties && (
              <select aria-label="All specialties" value={d.specialityId} onChange={(e) => { set('specialityId', e.target.value); setAllSpecialties(false); }}>
                <option value="">Choose…</option>
                {groups.map(([g, list]) => <optgroup key={g} label={g}>{list.map((s) => <option key={s.id} value={s.id}>{s.patientFacingName ?? s.name}</option>)}</optgroup>)}
              </select>
            )}
          </div>
          <div className="hw-field">
            <label className="df-lab" htmlFor="df-quals">Qualifications <span className="df-opt">optional</span> {readTag('qualifications', !!d.qualifications)}</label>
            <input id="df-quals" type="text" className={cls('qualifications')} value={d.qualifications ?? ''} onChange={(e) => set('qualifications', e.target.value)} placeholder="MBBS, MS" autoComplete="off" />
            <div className="df-chips">{QUALS.map((q) => <button key={q} type="button" className="df-chip sm" onClick={() => addQual(q)}>+ {q}</button>)}</div>
          </div>
          <PhoneList label="Doctor's phone numbers" name="Doctor's number" values={d.contactPhones ?? []} onChange={(v) => set('contactPhones', v)} />
        </>
      ) })}
      {wide && consentSection}
      </div>

      {Section({ id: 'clinic', n: 2, title: 'Clinic and OPD', hint: 'Where and when they sit', children: (
        <>
          {d.chambers.map((ch, i) => {
            const hk = hoursKey(ch);
            const showTimes = otherHours[i] || hk === 'other';
            const feeOther = otherFee[i] || (ch.fee != null && !FEES.includes(ch.fee));
            const listed = ch.clinicId ? clinics.find((c) => c.clinicId === ch.clinicId) : undefined;
            return (
              <div key={i} className={d.chambers.length > 1 ? 'df-chamber' : 'df-stack'}>
                {d.chambers.length > 1 && <b>Clinic {i + 1}</b>}
                <div className="hw-field"><span>Clinic {readTag('clinicName', !!(ch.clinicId || ch.newClinic?.name))}</span>
                  {clinics.length > nearby.length && (
                    <span className="df-search"><Search size={17} aria-hidden="true" />
                      <input type="search" aria-label="Find a listed clinic" value={clinicQuery[i] ?? ''} onChange={(e) => setClinicQuery((q) => ({ ...q, [i]: e.target.value }))}
                        placeholder={`Search clinics${town ? ` in ${town.replace(/^./, (c) => c.toUpperCase())}` : ''}`} autoComplete="off" />
                    </span>
                  )}
                  <div className="df-chips" role="group" aria-label="Clinic">
                    {(clinicQuery[i] ?? '').trim().length > 0 && clinics.filter((c) => `${c.name} ${c.city}`.toLowerCase().includes((clinicQuery[i] ?? '').trim().toLowerCase()) && !nearby.includes(c)).slice(0, 5).map((c) => (
                      <button key={c.clinicId} type="button" className={`df-chip ${ch.clinicId === c.clinicId ? 'on' : ''}`} aria-pressed={ch.clinicId === c.clinicId} onClick={() => { setChamber(i, { clinicId: c.clinicId, newClinic: null, clinicOtherPhones: undefined }); setClinicQuery((q) => ({ ...q, [i]: '' })); }}>{c.name}<span className="df-chip-sub">{c.city}</span></button>
                    ))}
                    {nearby.map((c) => <button key={c.clinicId} type="button" className={`df-chip ${ch.clinicId === c.clinicId ? 'on' : ''}`} aria-pressed={ch.clinicId === c.clinicId} onClick={() => setChamber(i, { clinicId: c.clinicId, newClinic: null, clinicOtherPhones: undefined })}>{c.name}</button>)}
                    {listed && !nearby.includes(listed) && <button type="button" className="df-chip on" aria-pressed="true">{listed.name}</button>}
                    <button type="button" className={`df-chip ${!ch.clinicId ? 'on' : ''}`} aria-pressed={!ch.clinicId} onClick={() => setChamber(i, { clinicId: null, newClinic: ch.newClinic ?? emptyClinic(readTown()) })}>{ch.clinicId && <Plus size={14} />} New clinic</button>
                  </div>
                  {ch.clinicId && clinicPhones[ch.clinicId] && (
                    <PhoneList label="More clinic numbers" name="Clinic number" values={ch.clinicOtherPhones ?? clinicPhones[ch.clinicId]} onChange={(v) => setChamber(i, { clinicOtherPhones: v })} />
                  )}
                </div>

                {!ch.clinicId && ch.newClinic && (
                  <div className="df-new">
                    <label className="hw-field">Clinic name<input type="text" className={cls('clinicName')} value={ch.newClinic.name} onChange={(e) => setNewClinic(i, { name: e.target.value })} placeholder="Name on the board" autoComplete="off" /></label>
                    <div className="ud-two">
                      <label className="hw-field">Town<input type="text" className={cls('city')} value={ch.newClinic.city} onChange={(e) => setNewClinic(i, { city: e.target.value })} placeholder="Purnea" autoComplete="off" /></label>
                      <label className="hw-field">Reception phone (published number)<input type="tel" inputMode="tel" className={cls('phone')} value={ch.newClinic.receptionPhone ?? ''} onChange={(e) => setNewClinic(i, { receptionPhone: e.target.value })} autoComplete="off" /></label>
                    </div>
                    <PhoneList label="More clinic numbers" name="Clinic number" values={ch.newClinic.otherPhones ?? []} onChange={(v) => setNewClinic(i, { otherPhones: v })} />
                    <label className="hw-field">Address<input type="text" className={cls('address')} value={ch.newClinic.address ?? ''} onChange={(e) => setNewClinic(i, { address: e.target.value })} placeholder="Line Bazar, near the post office" autoComplete="off" /></label>
                    <label className="hw-check"><input type="checkbox" checked={ch.newClinic.acceptsRequests} onChange={(e) => setNewClinic(i, { acceptsRequests: e.target.checked })} /> The clinic agreed to receive appointment requests through Doctor Dekho</label>
                  </div>
                )}

                <div className="hw-field"><span>OPD days {readTag('days', ch.days.length > 0)}</span>
                  <div className={cls('days', 'df-days')} role="group" aria-label="OPD days">
                    {DAYS.map((n) => { const on = ch.days.some((x) => x.day === n); return <button key={n} type="button" className={`df-day ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleDay(i, n)}>{n}</button>; })}
                  </div>
                  <div className="df-chips">
                    {DAY_SETS.map(([label, names]) => <button key={label} type="button" className="df-chip sm" onClick={() => setDays(i, names)}>{label}</button>)}
                    {ch.days.length > 0 && <button type="button" className="df-chip sm" onClick={() => setDays(i, [])}>Clear</button>}
                  </div>
                </div>

                <div className="hw-field">Hours
                  <div className="df-chips" role="group" aria-label="Hours">
                    {HOURS.map((h) => { const on = hk === h.key && !otherHours[i]; return <button key={h.key} type="button" className={`df-chip ${on ? 'on' : ''}`} aria-pressed={on} disabled={!ch.days.length} onClick={() => { setOtherHours((o) => ({ ...o, [i]: false })); setHours(i, h.from, h.to); }}>{h.label}</button>; })}
                    <button type="button" className={`df-chip ${showTimes ? 'on' : ''}`} aria-pressed={showTimes} disabled={!ch.days.length} onClick={() => setOtherHours((o) => ({ ...o, [i]: true }))}>Other times</button>
                  </div>
                  {!ch.days.length && <span className="ud-muted">Pick the days first.</span>}
                  {showTimes && ch.days.length > 0 && (
                    <div className="ud-two">
                      <label className="hw-field">From<input type="time" value={ch.days[0]?.from ?? ''} onChange={(e) => setTime(i, 'from', e.target.value)} /></label>
                      <label className="hw-field">To<input type="time" value={ch.days[0]?.to ?? ''} onChange={(e) => setTime(i, 'to', e.target.value)} /></label>
                    </div>
                  )}
                </div>

                <div className="hw-field"><span>Fee <span className="df-opt">optional, may change</span></span>
                  <div className={cls('fee', 'df-chips')} role="group" aria-label="Fee">
                    {FEES.map((f) => { const on = ch.fee === f && !otherFee[i]; return <button key={f} type="button" className={`df-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { setOtherFee((o) => ({ ...o, [i]: false })); setChamber(i, { fee: on ? null : f }); }}>₹{f}</button>; })}
                    <button type="button" className={`df-chip ${feeOther ? 'on' : ''}`} aria-pressed={feeOther} onClick={() => setOtherFee((o) => ({ ...o, [i]: true }))}>Other</button>
                  </div>
                  {feeOther && <input type="text" inputMode="numeric" aria-label="Fee in rupees" value={ch.fee ?? ''} onChange={(e) => setChamber(i, { fee: num(e.target.value) })} placeholder="₹" />}
                </div>

                <button type="button" className="df-more" aria-expanded={moreChamber === i} onClick={() => setMoreChamber(moreChamber === i ? null : i)}>
                  More about this clinic <span className="ud-muted">tokens, free follow-up, walk-ins, WhatsApp</span>{moreChamber === i ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {moreChamber === i && (
                  <div className="df-stack">
                    <div className="ud-two">
                      <label className="hw-field">Tokens start at<input type="time" value={ch.tokenStartTime ?? ''} onChange={(e) => setChamber(i, { tokenStartTime: e.target.value })} /></label>
                      <label className="hw-field">Free follow-up (days)<input type="text" inputMode="numeric" value={ch.freeFollowUpDays ?? ''} onChange={(e) => setChamber(i, { freeFollowUpDays: num(e.target.value) })} placeholder="7" /></label>
                    </div>
                    <label className="hw-field">Patients
                      <select value={ch.walkInMode} onChange={(e) => setChamber(i, { walkInMode: e.target.value })}>
                        <option value="both">Walk in or call first</option><option value="walk_in">Walk in</option><option value="call_first">Call first</option>
                      </select>
                    </label>
                    {!ch.clinicId && ch.newClinic && (
                      <>
                        <label className="hw-check"><input type="checkbox" checked={ch.newClinic.whatsAppOptIn} onChange={(e) => setNewClinic(i, { whatsAppOptIn: e.target.checked })} /> The clinic opted in to WhatsApp request links</label>
                        {ch.newClinic.whatsAppOptIn && <label className="hw-field">Clinic's WhatsApp number<input type="tel" inputMode="tel" value={ch.newClinic.whatsAppNumber ?? ''} onChange={(e) => setNewClinic(i, { whatsAppNumber: e.target.value })} /></label>}
                      </>
                    )}
                  </div>
                )}
                {d.chambers.length > 1 && (
                  <button type="button" className="hw-btn hw-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setD((x) => ({ ...x, chambers: x.chambers.filter((_, j) => j !== i) }))}><Trash2 size={14} /> Remove this clinic</button>
                )}
              </div>
            );
          })}
          <button type="button" className="df-add" onClick={() => setD((x) => ({ ...x, chambers: [...x.chambers, { ...emptyChamber(), isPrimary: false, newClinic: emptyClinic(readTown()) }] }))}>
            <Plus size={16} /> Another clinic for this doctor
          </button>
        </>
      ) })}
      </div>

      {!wide && consentSection}

      <section className="df-card">
        <button type="button" className="df-more big" aria-expanded={more} onClick={() => setMore((v) => !v)}>
          More details <span className="ud-muted">optional · registration, experience, languages, what they treat, a note</span>{more ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
        {more && (
          <div className="df-body">
            <div className="ud-two">
              <label className="hw-field">Years of experience<input type="text" inputMode="numeric" value={d.experienceYears ?? ''} onChange={(e) => set('experienceYears', num(e.target.value))} /></label>
              <label className="hw-field">Languages<input type="text" value={d.languages ?? ''} onChange={(e) => set('languages', e.target.value)} placeholder="Hindi, English, Bengali" /></label>
            </div>
            <label className="hw-field">What they commonly treat<input type="text" value={d.focusAreas ?? ''} onChange={(e) => set('focusAreas', e.target.value)} placeholder="Kidney stones, prostate problems" /></label>
            <div className="ud-three">
              <label className="hw-field">Registration number<input type="text" value={d.registrationNumber ?? ''} onChange={(e) => set('registrationNumber', e.target.value)} autoComplete="off" /></label>
              <label className="hw-field">Council<input type="text" value={d.registrationCouncil ?? ''} onChange={(e) => set('registrationCouncil', e.target.value)} placeholder="Bihar Medical Council" /></label>
              <label className="hw-field">Year<input type="text" inputMode="numeric" value={d.registrationYear ?? ''} onChange={(e) => set('registrationYear', num(e.target.value))} /></label>
            </div>
            <label className="hw-field">Note<input type="text" value={d.sourceNote ?? ''} onChange={(e) => set('sourceNote', e.target.value)} placeholder="Visited 28 Nov, spoke to the receptionist" /></label>
          </div>
        )}
      </section>

      {problem && <p role="alert" className="hw-err">{problem}</p>}

      <div className="df-bar">
        {mode === 'add' && (
          <div className="df-checks" aria-label="Before publishing">
            {items.filter((i) => CORE.includes(i.key) || !i.ok).map((i, k) => (
              <button key={i.key} type="button" className={`df-check ${i.ok ? 'ok' : ''}`} onClick={() => jumpTo(i)} aria-label={`${i.key === 'days' ? 'Days and hours' : i.label}: ${i.ok ? 'done' : 'missing'}`}>
                <span>{i.ok ? <Check size={12} /> : k + 1}</span>{i.key === 'days' ? 'Days and hours' : i.label}
              </button>
            ))}
            {keepAs && hasContent(d) && <span className="df-kept">Kept on this device</span>}
          </div>
        )}
        {willPublish ? (
          <>
            <button type="button" className="df-btn" disabled={saving} onClick={() => submit(false)}>{mode === 'add' ? 'Save draft' : 'Save'}</button>
            {ready
              ? <button type="button" className="df-btn primary" disabled={saving} onClick={() => submit(true)}>{saving ? 'Saving…' : 'Save and publish'}</button>
              : <button type="button" className="df-btn waiting" onClick={() => jumpTo(missing[0])}>{missing.length} left to publish</button>}
          </>
        ) : (
          <button type="button" className="df-btn primary" disabled={saving} onClick={() => submit(false)}>{saving ? 'Saving…' : mode === 'add' ? 'Save as draft' : 'Save'}</button>
        )}
      </div>
    </form>
  );
}
