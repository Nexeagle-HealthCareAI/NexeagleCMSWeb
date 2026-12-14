import type { Brand, BrandFacts, BrandProfile, Day, DayHours, FieldChange, GbpLocation, ProfileChannel, ProfilePreview, ProfilesOverview, ProfileTexts } from '../types';
import type { ProfileService } from './profileService';

// Example data for VITE_PROFILES_MOCK and the tests. Every value is made up.

const DAYS: Day[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const pause = () => new Promise(r => setTimeout(r, 60));
const now = () => new Date().toISOString();
const clean = (s?: string | null) => (s && s.trim() ? s.trim() : null);

const clock = (t: string) => {
  if (t === '24:00') return 'midnight';
  const [h, m] = t.split(':').map(Number);
  const s = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${s}` : `${h12}:${String(m).padStart(2, '0')} ${s}`;
};
const title = (d: Day) => d[0] + d.slice(1).toLowerCase();

/** As the API's BrandRules.HoursText. */
export const hoursText = (hours: DayHours[]): string | null => {
  if (hours.length === 0) return null;
  const of = (d: Day) => {
    const s = hours.filter(h => h.day === d).sort((a, b) => a.open.localeCompare(b.open));
    return s.length === 0 ? 'closed' : s.map(x => `${clock(x.open)} to ${clock(x.close)}`).join(' and ');
  };
  const parts: string[] = [];
  for (let i = 0; i < 7;) {
    const t = of(DAYS[i]);
    let j = i;
    while (j + 1 < 7 && of(DAYS[j + 1]) === t) j++;
    const span = i === j ? title(DAYS[i]) : j === i + 1 ? `${title(DAYS[i])} and ${title(DAYS[j])}` : `${title(DAYS[i])} to ${title(DAYS[j])}`;
    parts.push(`${span}: ${t}.`);
    i = j + 1;
  }
  return parts.join(' ');
};

const addressLine = (f: BrandFacts) => {
  const place = [f.addressLine, f.area, f.city, f.state].map(clean).filter(Boolean).join(', ');
  const pin = clean(f.pincode);
  const line = pin ? (place ? `${place} ${pin}` : pin) : place;
  return line || null;
};

const texts = (f: BrandFacts): ProfileTexts => {
  const h = hoursText(f.hours);
  const a = addressLine(f);
  let address: string | null = null;
  if (a) {
    address = `Address: ${a}.`;
    if (clean(f.landmark)) address += ` Landmark: ${clean(f.landmark)}.`;
    if (clean(f.mapsUrl)) address += `\nMap: ${clean(f.mapsUrl)}`;
  }
  let booking: string | null = null;
  if (clean(f.bookingUrl)) {
    booking = `To book, use this link: ${clean(f.bookingUrl)}`;
    if (clean(f.phone)) booking += `\nOr call ${clean(f.phone)}.`;
  }
  return { hoursReply: h ? `Timings: ${h}` : null, addressReply: address, bookingReply: booking, instagramBio: clean(f.about)?.slice(0, 150) ?? null };
};

const checks = (f: BrandFacts) => {
  const list: { field: string; label: string; why: string }[] = [];
  const need = (v: unknown, field: string, label: string, why: string) => { if (!v) list.push({ field, label, why }); };
  need(clean(f.about), 'about', 'About', 'WhatsApp shows it under your name; it is also the Instagram bio.');
  need(clean(f.description), 'description', 'Description', 'Google and Facebook show it.');
  need(clean(f.phone), 'phone', 'Phone', 'Google and Facebook show it.');
  need(clean(f.email), 'email', 'Email', 'WhatsApp and Facebook show it.');
  need(clean(f.website), 'website', 'Website', 'Every channel links to it.');
  need(addressLine(f), 'address', 'Address', 'WhatsApp shows it, and the address auto-reply uses it.');
  need(clean(f.mapsUrl), 'maps', 'Map link', 'The address auto-reply sends it.');
  need(f.hours.length > 0, 'hours', 'Opening hours', 'Google and Facebook show them, and the timings auto-reply uses them.');
  need(clean(f.bookingUrl), 'booking', 'Booking link', 'The booking auto-reply sends it; WhatsApp shows it as a second website.');
  need(clean(f.reviewUrl), 'review', 'Google review link', 'Doctor Dekho asks patients after a visit to review it on Google with this link. It fills itself once the Business Profile is linked in Google → Setup.');
  return list;
};

const weekdays = (open: string, close: string, sat?: [string, string]): DayHours[] => [
  ...DAYS.slice(0, 5).map(day => ({ day, open, close })),
  ...(sat ? [{ day: 'SATURDAY' as Day, open: sat[0], close: sat[1] }] : []),
];

const facts: Record<Brand, BrandFacts & { updatedBy?: string | null; updatedAt: string }> = {
  nexeagle: {
    name: 'NexEagle', about: 'Hospital software and AI for clinics in Bihar (example).', description: null, category: 'Software company',
    phone: '+91 90000 00000', email: 'hello@example.com', website: 'https://nexeagle.com', addressLine: 'Example Road', area: 'Line Bazar',
    city: 'Purnia', state: 'Bihar', pincode: '854301', landmark: null, mapsUrl: null, hours: weekdays('10:00', '18:00', ['10:00', '14:00']),
    bookingUrl: 'https://example.com/demo', updatedBy: 'Example teammate', updatedAt: now(),
  },
  doctordekho: {
    name: 'Doctor Dekho', about: null, description: null, category: null, phone: null, email: null, website: 'https://doctordekho.nexeagle.com',
    addressLine: null, area: null, city: null, state: null, pincode: null, landmark: null, mapsUrl: null, hours: [], bookingUrl: null,
    reviewUrl: 'https://search.google.com/local/writereview?placeid=EXAMPLE', updatedAt: now(),
  },
};

const channels: ProfileChannel[] = [
  { channel: 'whatsapp', ref: 'marketing', label: 'WhatsApp marketing number', brand: 'nexeagle', editable: true, canApply: true },
  { channel: 'google', ref: 'g-nexeagle', label: 'Google Business Profile · NexEagle', brand: 'nexeagle', editable: true, canApply: true, problem: 'Choose the Business Profile location.' },
  { channel: 'google', ref: 'g-dd', label: 'Google Business Profile · Example Doctor Dekho listing', brand: 'doctordekho', editable: true, canApply: true },
  { channel: 'facebook', ref: 's-1', label: 'Facebook page · Example Page', brand: null, editable: true, canApply: true },
  { channel: 'instagram', ref: 's-1', label: 'Instagram · @example', brand: null, editable: false, canApply: false },
];

const live: Record<string, Record<string, string | null>> = {
  'whatsapp:marketing': { About: 'Old example about', Address: null, Description: null, Email: 'hello@example.com', Websites: 'https://nexeagle.com' },
  'google:g-dd': { Description: null, Phone: null, Website: 'https://doctordekho.nexeagle.com', 'Opening hours': null, Name: 'Example Doctor Dekho listing', Address: null },
  'facebook:s-1': { About: null, Description: null, Phone: null, Website: null, Email: null, 'Opening hours': null, Name: 'Example Page', Address: null },
  'instagram:s-1': { Bio: 'Old example bio', Website: null },
};

const wanted = (c: ProfileChannel, f: BrandFacts): Record<string, string | null> => {
  switch (c.channel) {
    case 'whatsapp': return {
      About: clean(f.about), Address: addressLine(f), Description: clean(f.description), Email: clean(f.email),
      Websites: [clean(f.website), clean(f.bookingUrl)].filter(Boolean).slice(0, 2).join(' · ') || null,
    };
    case 'google': return { Description: clean(f.description), Phone: clean(f.phone), Website: clean(f.website), 'Opening hours': hoursText(f.hours) };
    case 'facebook': return { About: clean(f.about), Description: clean(f.description), Phone: clean(f.phone), Website: clean(f.website), Email: clean(f.email), 'Opening hours': hoursText(f.hours) };
    default: return {};
  }
};

const byHand = (c: ProfileChannel, f: BrandFacts): FieldChange[] => {
  const l = live[`${c.channel}:${c.ref}`] ?? {};
  const rows: [string, string | null][] = c.channel === 'instagram'
    ? [['Bio', texts(f).instagramBio ?? null], ['Website', clean(f.bookingUrl) ?? clean(f.website)]]
    : c.channel === 'whatsapp' ? [] : [['Name', clean(f.name)], ['Address', addressLine(f)]];
  return rows.map(([label, then]) => ({ label, now: l[label] ?? null, then, changes: !!then && (l[label] ?? '') !== then })).filter(x => x.changes);
};

const preview = (c: ProfileChannel): ProfilePreview => {
  const base: ProfilePreview = { channel: c.channel, ref: c.ref, brand: c.brand, label: c.label, changes: [], byHand: [], problem: c.problem };
  if (!c.brand) return { ...base, problem: 'Choose which brand this channel shows.' };
  if (c.problem) return base;
  const f = facts[c.brand];
  const l = live[`${c.channel}:${c.ref}`] ?? {};
  const changes = Object.entries(wanted(c, f)).map(([label, then]) => ({ label, now: l[label] ?? null, then, changes: !!then && (l[label] ?? '') !== then }));
  const hand = byHand(c, f);
  return {
    ...base, changes, byHand: hand,
    byHandNote: c.channel === 'instagram' ? 'Meta does not let apps change an Instagram profile. Copy the bio, then in Instagram: Profile → Edit profile.'
      : hand.length ? 'Change these on the platform yourself: a new name or address can need verifying again.' : null,
    openUrl: c.channel === 'instagram' ? 'https://www.instagram.com/example/' : null,
  };
};

const profile = (b: Brand): BrandProfile => {
  const f = facts[b];
  return { ...f, brand: b, checks: checks(f), texts: texts(f) };
};

const find = (channel: string, ref: string) => {
  const c = channels.find(x => x.channel === channel && x.ref === ref);
  if (!c) throw new Error('This channel is not connected.');
  return c;
};

export const mockProfiles: ProfileService = {
  overview: async (): Promise<ProfilesOverview> => {
    await pause();
    return { profiles: [profile('nexeagle'), profile('doctordekho')], channels: channels.map(c => ({ ...c })), canEdit: true };
  },
  save: async (brand: Brand, f: BrandFacts) => {
    await pause();
    if (!f.name.trim()) throw new Error('The name is needed.');
    if ((f.about ?? '').trim().length > 139) throw new Error('"About" can be at most 139 characters (WhatsApp\'s limit).');
    for (const [u, what] of [[f.website, 'The website'], [f.mapsUrl, 'The map link'], [f.bookingUrl, 'The booking link']] as const)
      if (u && u.trim() && !/^https?:\/\//i.test(u.trim())) throw new Error(`${what} must start with https://.`);
    if (f.reviewUrl && f.reviewUrl.trim() && !/^https:\/\/([a-z0-9-]+\.)*(google\.com|google\.co\.in|g\.page|goo\.gl)\//i.test(f.reviewUrl.trim()))
      throw new Error('The Google review link must be a Google link, such as https://search.google.com/local/writereview?placeid=… or https://g.page/r/…/review.');
    facts[brand] = { ...f, updatedBy: 'Local reviewer', updatedAt: now() };
    return profile(brand);
  },
  link: async (channel: string, ref: string, brand: Brand) => { const c = find(channel, ref); c.brand = brand; return { ...c }; },
  preview: async (channel: string, ref: string) => { await pause(); return preview(find(channel, ref)); },
  apply: async (channel: string, ref: string) => {
    await pause();
    const c = find(channel, ref);
    if (!c.editable) throw new Error('Meta does not let apps change an Instagram profile: copy the bio into the Instagram app.');
    if (c.problem) throw new Error(c.problem);
    if (!c.brand) throw new Error('Choose which brand this channel shows.');
    const key = `${c.channel}:${c.ref}`;
    for (const [label, then] of Object.entries(wanted(c, facts[c.brand]))) if (then) (live[key] ??= {})[label] = then;
    c.lastAppliedAt = now();
    c.lastAppliedBy = 'Local reviewer';
    return preview(c);
  },
  googleLocations: async (): Promise<GbpLocation[]> => {
    await pause();
    return [
      { name: 'locations/111', accountName: 'accounts/1', title: 'Example NexEagle office', address: 'Example Road, Purnia, Bihar 854301' },
      { name: 'locations/222', accountName: 'accounts/1', title: 'Example second listing', address: 'Example Lane, Kishanganj, Bihar 855107' },
    ];
  },
  chooseGoogleLocation: async (accountId: string, l: GbpLocation) => {
    const c = find('google', accountId);
    c.problem = null;
    c.label = `Google Business Profile · ${l.title}`;
    live[`google:${accountId}`] = { Name: l.title, Address: l.address ?? null };
    return { ...c };
  },
};
