import type { Coverage, CoverageRow, DoctorPresence, DoctorPresenceList, FixItem, ListingStatus, PageCheck, PageText, PageTextSave, Place, PlaceSave, Site, WebsiteToday, WorkPage } from '../types';

// Example data for Manage Website (VITE_WEBSITE_MOCK=true and the tests). Figures are made up.
const now = () => new Date().toISOString();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const wait = <T,>(v: T) => new Promise<T>(r => setTimeout(() => r(structuredClone(v)), 10));

let places: Place[] = [
  ['Purnea', null, 'Purnia', 10], ['Purnea', 'Line Bazar', null, 11], ['Purnea', 'Bhatta Bazar', null, 12], ['Purnea', 'Khazanchi Haat', null, 13],
  ['Purnea', 'Madhubani', null, 14], ['Purnea', 'Gulabbagh', 'Gulab Bagh', 15], ['Kishanganj', null, null, 20], ['Kishanganj', 'Thana Chowk', null, 21],
  ['Kishanganj', 'Bahadurganj', null, 22], ['Kishanganj', 'Thakurganj', null, 23], ['Araria', null, null, 30], ['Forbesganj', null, 'Farbisganj', 40], ['Katihar', null, null, 50],
].map(([city, area, aka, order], i) => ({
  placeId: `p-${i + 1}`, site: 'doctordekho' as Site, city: city as string, state: 'Bihar', area: area as string | null, alsoKnownAs: aka as string | null,
  isActive: true, sortOrder: order as number, cityId: `${slug(city as string)}-bihar`, areaSlug: area ? slug(area as string) : null, updatedByName: 'Set up', updatedAt: now(),
}));

let pages: PageText[] = [
  {
    site: 'doctordekho', path: '/specialties/urology/purnea-bihar', url: 'https://doctordekho.nexeagle.com/specialties/urology/purnea-bihar',
    mainKeyword: 'urologist in purnia', title: null, description: null, intro: null, faq: [],
    draft: {
      title: 'Best Urologist in Purnia: Book a Visit Today', description: 'Find a urologist in Purnia for kidney stones, prostate and urine problems. See timings and book online on Doctor Dekho.',
      intro: 'Looking for a urologist in Purnia? Doctor Dekho lists urologists in Line Bazar and across the town, with timings and online booking.',
      faq: [{ q: 'Where can I see a urologist in Purnia?', a: 'Urologists on Doctor Dekho practise in Line Bazar and nearby. Open a doctor to see the clinic and timings.' }],
      note: '27 urology searches for Purnia sit on page two (position about 18).', byName: 'Tasquil Noori (via Claude)', at: now(),
    },
  },
];

const SPECS = ['urology', 'neurology', 'pediatrics', 'orthopedics', 'gynecology'];

const row = (p: Place, figures: Partial<CoverageRow>): CoverageRow => ({
  city: p.city, state: p.state, area: p.area, path: p.areaSlug ? `${p.cityId}/${p.areaSlug}` : p.cityId, served: p.isActive,
  doctors: p.area ? null : 0, pages: 0, conditionPages: 0, impressions: 0, clicks: 0, position: null, status: 'good', advice: '', cells: SPECS.map(s => ({
    specialty: s, path: `/specialties/${s}/${p.areaSlug ? `${p.cityId}/${p.areaSlug}` : p.cityId}`, exists: false, impressions: 0, clicks: 0, position: null,
    hasPageText: false,
  })), ...figures,
});

const coverage = (): Coverage => {
  const rows = places.map(p => {
    if (p.city === 'Purnea' && !p.area) {
      const r = row(p, { doctors: 9, pages: 4, conditionPages: 3, impressions: 1180, clicks: 9, position: 17.4, status: 'page-two', advice: 'Shown 1180 times at position 17.4: on page two. Add page text (intro and questions) to the busiest pages.' });
      r.cells[0] = { ...r.cells[0], exists: true, impressions: 320, clicks: 1, position: 18.3 };
      r.cells[1] = { ...r.cells[1], exists: true, impressions: 40, clicks: 2, position: 9.1 };
      r.cells[2] = { ...r.cells[2], exists: true };
      r.cells[4] = { ...r.cells[4], exists: true, impressions: 12, clicks: 0, position: 21 };
      return r;
    }
    if (p.city === 'Kishanganj' && !p.area) return row(p, { doctors: 6, pages: 3, conditionPages: 2, impressions: 210, clicks: 6, position: 7.5, status: 'good', advice: 'Doing well. Keep adding doctors and reviews.' });
    if (p.area === 'Line Bazar') return row(p, { pages: 1, status: 'not-shown', advice: 'Pages exist but Google has not shown them in 28 days. Link to them from doctor pages and articles, and check they are indexed.' });
    if (p.area) return row(p, { status: 'no-pages', advice: `No doctor's address names ${p.area} yet. Add the area to the addresses of doctors who practise there.` });
    return row(p, { status: 'no-doctors', advice: `No doctors are listed in ${p.city} yet. Add the town's doctors in Unclaimed doctors; Doctor Dekho makes the pages once a doctor is there.` });
  });
  return { site: 'doctordekho', specialties: SPECS, rows, sitemapPages: 412, sitemapRead: true, from: '2026-11-16', to: '2026-12-13' };
};

const LABELS: Record<string, string> = {
  '/specialties/urology/purnea-bihar': 'Urologists in Purnia',
  '/doctors/dr-md-taquedis-noori-urology-purnea--f7445125': 'Dr Md Taquedis Noori · Urology · Purnia',
  '/doctors/dr-asif-iqbal-neurology-purnea--9b82c587': 'Dr Asif Iqbal · Neurology · Purnia',
  '/specialties/pediatrics/kishanganj-bihar': 'Child specialists in Kishanganj',
  '/conditions/kidney-stones/purnea-bihar': 'Kidney Stones in Purnia',
  '/': 'Home page',
};
const label = (p: string) => LABELS[p] ?? p;

const fixes = (): FixItem[] => [
  ...pages.filter(p => p.draft).map(p => ({ kind: 'draft-waiting', priority: 1, path: p.path, label: label(p.path), impressions: 0, title: `Page text ready: ${label(p.path)}`, detail: `Drafted by ${p.draft!.byName}.`, action: 'Read it in Page text, then apply or discard it.', draft: p.draft })),
  { kind: 'duplicate-doctor', priority: 1, path: '/doctors/dr-asif-iqbal-neurology-purnea--9b82c587', label: label('/doctors/dr-asif-iqbal-neurology-purnea--9b82c587'), otherPath: '/doctors/dr-asif-iqbal-neurology-purnea', impressions: 114, title: 'Two pages for Dr Asif Iqbal Neurology Purnea', detail: 'Google sees 2 addresses for the same doctor and splits the ranking between them.', action: 'In Unclaimed doctors, link the listing to the doctor’s hospital profile.' },
  ...(pages.some(p => p.path === '/doctors/dr-md-taquedis-noori-urology-purnea--f7445125') ? [] : [{ kind: 'page-two', priority: 2, path: '/doctors/dr-md-taquedis-noori-urology-purnea--f7445125', label: label('/doctors/dr-md-taquedis-noori-urology-purnea--f7445125'), impressions: 926, position: 18.3, title: 'On page two: Dr Md Taquedis Noori · Urology · Purnia', detail: 'Shown 926 times in 28 days at position 18.3, with 3 clicks.', action: 'Write page text for it: a title with the search phrase and the town, an intro and the questions people ask.' }]),
  { kind: 'no-doctors', priority: 3, path: 'katihar-bihar', impressions: 0, title: 'No doctors listed in Katihar', detail: 'No doctors are listed in Katihar yet.', action: 'Add the town’s doctors in Unclaimed doctors.' },
];

const workPages = (): WorkPage[] => {
  const base: WorkPage[] = [
    { path: '/doctors/dr-md-taquedis-noori-urology-purnea--f7445125', label: label('/doctors/dr-md-taquedis-noori-urology-purnea--f7445125'), kind: 'doctor', impressions: 926, clicks: 3, position: 18.3, hasText: false, hasDraft: false, canSuggest: true },
    { path: '/specialties/urology/purnea-bihar', label: label('/specialties/urology/purnea-bihar'), kind: 'specialty', impressions: 320, clicks: 1, position: 18.3, hasText: false, hasDraft: false, canSuggest: true },
    { path: '/doctors/dr-asif-iqbal-neurology-purnea--9b82c587', label: label('/doctors/dr-asif-iqbal-neurology-purnea--9b82c587'), kind: 'doctor', impressions: 80, clicks: 8, position: 7.6, hasText: false, hasDraft: false, canSuggest: true },
    { path: '/', label: 'Home page', kind: 'home', impressions: 60, clicks: 2, position: 4.5, hasText: false, hasDraft: false, canSuggest: false },
    { path: '/specialties/pediatrics/kishanganj-bihar', label: label('/specialties/pediatrics/kishanganj-bihar'), kind: 'specialty', impressions: 51, clicks: 2, position: 7.5, hasText: false, hasDraft: false, canSuggest: true },
  ];
  return base.map(w => {
    const p = pages.find(x => x.path === w.path);
    return p ? { ...w, hasText: !!p.liveAt, hasDraft: !!p.draft } : w;
  }).sort((a, b) => Number(b.hasDraft) - Number(a.hasDraft) || b.impressions - a.impressions);
};

const suggestion = (site: Site, path: string): PageTextSave | null => {
  if (path === '/') return null;
  const name = label(path);
  return {
    site, path, mainKeyword: name.toLowerCase(),
    title: `${name}: Timings, Fees and Booking`.slice(0, 60),
    description: `Find ${name.toLowerCase()}. See each doctor's clinic, OPD timings and fee, and book a visit on Doctor Dekho.`.slice(0, 160),
    intro: `Looking for ${name.toLowerCase()}? Doctor Dekho lists doctors with their clinic address, OPD days and fee. Compare them and book a visit online; no app or login is needed.`,
    faq: [{ q: 'How do I book a visit?', a: 'Open a doctor from the list, choose a time that suits you and confirm it online.' }],
    note: 'Suggested by the CMS for the searches that show this page.',
  };
};

const findPage = (site: Site, path: string): PageText =>
  pages.find(p => p.site === site && p.path === path) ?? { site, path, url: `https://doctordekho.nexeagle.com${path}`, faq: [] };

const share = (slug: string) => `https://doctordekho.nexeagle.com/doctors/${slug}/share`;
const msg = (name: string, slug: string, gaps: string[], hi: boolean) => hi
  ? `नमस्ते ${name}, डॉक्टर देखो पर आपका पेज है। ज़्यादा मरीज़ आप तक पहुंचें, इसके लिए यह लिंक अपनी Google लिस्टिंग और क्लिनिक की वेबसाइट पर लगाएं: ${share(slug)}` + (gaps.length ? `\nआपके पेज पर ये जानकारी अभी नहीं है: ${gaps.join(', ')}। भेज दें तो हम जोड़ देंगे।` : '')
  : `Hello ${name}, you have a page on Doctor Dekho. To bring more patients to it, please add this link to your Google listing and clinic website: ${share(slug)}` + (gaps.length ? `\nYour page does not yet show: ${gaps.join(', ')}. Send them and we will add them.` : '');
const doctor = (key: string, name: string, kind: 'partner' | 'unclaimed', specialty: string, city: string, gaps: string[], impressions: number, extra: Partial<DoctorPresence> = {}): DoctorPresence => {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}--${key}`;
  return {
    key, name, kind, specialty, city, gaps, impressions, clicks: Math.round(impressions / 40), pageUrl: `https://doctordekho.nexeagle.com/doctors/${slug}`, shareUrl: share(slug),
    listingStatus: 'Unknown', listingVisits: 0, badgeVisits: 0, badgePages: [], messageEn: msg(name, slug, gaps, false), messageHi: msg(name, slug, gaps, true), ...extra,
  };
};
const seedDoctors = (): DoctorPresence[] => [
  doctor('d1', 'Dr A. Kumar (example)', 'partner', 'Urology', 'Purnea', ['Photo', 'Fee'], 640),
  doctor('d2', 'Dr S. Parveen (example)', 'unclaimed', 'Gynecology', 'Kishanganj', ['OPD timings', 'Registration check'], 410, { listingStatus: 'Asked', askedAt: new Date(Date.now() - 3 * 864e5).toISOString(), askedBy: 'Asha (example)' }),
  doctor('d3', 'Dr R. Singh (example)', 'partner', 'Pediatrics', 'Purnea', [], 380, { listingStatus: 'Linked', listingVisits: 23, badgePages: ['https://clinic.example/about'], badgeVisits: 6 }),
  doctor('d4', 'Dr M. Alam (example)', 'unclaimed', 'Cardiology', 'Araria', ['Fee', 'Clinic address', 'Map pin', 'About'], 95),
];
let doctorList = seedDoctors();
/** For the tests: start again from the example doctors. */
export const resetMockDoctors = () => { doctorList = seedDoctors(); };

export const mockWebsite = {
  doctors: (view: string, search?: string): Promise<DoctorPresenceList> => {
    let items = doctorList.filter(d => view === 'gaps' ? d.gaps.length > 0 : view === 'nolink' ? d.listingStatus === 'Unknown' || d.listingStatus === 'Asked' : view === 'linked' ? d.listingStatus === 'Linked' || d.badgePages.length > 0 : true);
    if (search) items = items.filter(d => `${d.name} ${d.city} ${d.specialty}`.toLowerCase().includes(search.toLowerCase()));
    return wait({
      items, refreshedAt: new Date().toISOString(), problem: null,
      counts: { doctors: doctorList.length, withGaps: doctorList.filter(d => d.gaps.length).length, listingLinked: doctorList.filter(d => d.listingStatus === 'Linked').length, listingAsked: doctorList.filter(d => d.listingStatus === 'Asked').length, withBadge: doctorList.filter(d => d.badgePages.length).length },
    });
  },
  setListing: (key: string, status: ListingStatus, note?: string): Promise<DoctorPresence> => {
    doctorList = doctorList.map(d => d.key === key ? { ...d, listingStatus: status, note: note ?? d.note } : d);
    return wait(doctorList.find(d => d.key === key)!);
  },
  markAsked: (key: string): Promise<DoctorPresence> => {
    doctorList = doctorList.map(d => d.key === key ? { ...d, askedAt: new Date().toISOString(), askedBy: 'You (example)', listingStatus: d.listingStatus === 'Unknown' ? 'Asked' : d.listingStatus } : d);
    return wait(doctorList.find(d => d.key === key)!);
  },
  refreshDoctors: (): Promise<string> => wait(`${doctorList.length} doctors read.`),
  today: (site: Site): Promise<WebsiteToday> => wait({
    site, impressions: 1995, previousImpressions: 948, clicks: 20, position: 23, draftsWaiting: pages.filter(p => p.draft).length,
    placesServed: places.filter(p => !p.area && p.isActive).length, placesWithoutPages: 3, tasks: fixes(),
  }),
  coverage: () => wait(coverage()),
  fixes: () => wait(fixes()),
  places: (site: Site) => wait(places.filter(p => p.site === site).sort((a, b) => a.sortOrder - b.sortOrder)),
  addPlace: async (p: PlaceSave): Promise<Place> => {
    const city = (p.city ?? '').trim();
    const area = p.area?.trim() || null;
    if (!city || !p.state) throw Object.assign(new Error('Give the town and its state.'), { response: { status: 400, data: { message: 'Give the town and its state.' } } });
    if (places.some(x => x.city === city && (x.area ?? null) === area)) throw Object.assign(new Error('dup'), { response: { status: 409, data: { message: 'That place is already on the list.' } } });
    const added: Place = { placeId: `p-${places.length + 1}`, site: p.site ?? 'doctordekho', city, state: p.state, area, alsoKnownAs: p.alsoKnownAs ?? null, isActive: true, sortOrder: p.sortOrder ?? 100, cityId: `${slug(city)}-${slug(p.state)}`, areaSlug: area ? slug(area) : null, updatedByName: 'You', updatedAt: now() };
    places = [...places, added];
    return wait(added);
  },
  updatePlace: async (id: string, p: PlaceSave) => {
    places = places.map(x => (x.placeId === id ? { ...x, ...(p.isActive != null ? { isActive: p.isActive } : {}), ...(p.alsoKnownAs !== undefined ? { alsoKnownAs: p.alsoKnownAs } : {}), updatedAt: now() } : x));
    return wait(places.find(x => x.placeId === id)!);
  },
  pages: (site: Site) => wait(pages.filter(p => p.site === site)),
  page: (site: Site, path: string) => wait(findPage(site, path)),
  saveDraft: async (s: PageTextSave) => {
    const cur = findPage(s.site, s.path);
    const next: PageText = { ...cur, mainKeyword: s.mainKeyword ?? cur.mainKeyword, draft: { title: s.title, description: s.description, intro: s.intro, faq: s.faq ?? [], note: s.note, byName: 'You', at: now() } };
    pages = [next, ...pages.filter(p => !(p.site === s.site && p.path === s.path))];
    return wait(next);
  },
  apply: async (site: Site, path: string) => {
    const cur = findPage(site, path);
    const next: PageText = { ...cur, title: cur.draft?.title, description: cur.draft?.description, intro: cur.draft?.intro, faq: cur.draft?.faq ?? [], liveAt: now(), liveByName: 'You', draft: null };
    pages = pages.map(p => (p.site === site && p.path === path ? next : p));
    return wait(next);
  },
  discard: async (site: Site, path: string) => {
    const cur = findPage(site, path);
    const next: PageText = { ...cur, draft: null };
    pages = cur.liveAt ? pages.map(p => (p.site === site && p.path === path ? next : p)) : pages.filter(p => !(p.site === site && p.path === path));
    return wait(next);
  },
  workPages: () => wait(workPages()),
  suggest: async (site: Site, path: string): Promise<PageTextSave> => {
    const s = suggestion(site, path);
    if (!s) throw Object.assign(new Error('no'), { response: { status: 404, data: { message: 'The CMS can suggest text for Doctor Dekho speciality, condition and doctor pages. Write this one by hand, or ask Claude.' } } });
    return wait(s);
  },
  check: (url: string, keyword?: string): Promise<PageCheck> => wait({
    url: url.startsWith('/') ? `https://doctordekho.nexeagle.com${url}` : url, status: 200, milliseconds: 840, bytes: 182_000,
    title: 'Urology doctors in Purnea, Bihar | Doctor Dekho', description: 'Find urology doctors in Purnea, Bihar. Book appointments online.',
    canonical: url, headings: ['H1: Urology doctors in Purnea'], schemaTypes: ['ItemList', 'BreadcrumbList'], words: 180, internalLinks: 24, noIndex: false, passed: 7,
    checks: [
      { name: 'Page answers', pass: true, advice: 'The page answers normally.' },
      { name: 'Indexable', pass: true, advice: 'Google is allowed to index it.' },
      { name: 'Title length', pass: true, advice: 'The title is 48 characters. 30 to 60 shows in full on Google.' },
      { name: 'Description length', pass: false, advice: 'The description is 66 characters. 120 to 160 is what Google shows.' },
      ...(keyword ? [{ name: 'Keyword in the title', pass: false, advice: `Use "${keyword}" in the title.` }] : []),
      { name: 'One main heading', pass: true, advice: 'One H1 heading.' },
      { name: 'Structured data', pass: true, advice: 'Found: ItemList, BreadcrumbList.' },
      { name: 'Enough text', pass: false, advice: 'About 180 words. Local pages rank better with a short intro and answers to common questions (300 or more words).' },
      { name: 'Loads quickly', pass: true, advice: 'The server answered in 840 ms.' },
    ],
  }),
};
