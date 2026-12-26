import type {
  AiCheck, AiCheckSave, DoctorListing, DoctorListingSave, AiSearch, ConditionName, Coverage, CoverageRow, DoctorPresence, DoctorPresenceList, FixItem, ListingStatus, PageCheck, PageText, PageTextSave,
  IndexNow, Place, PlaceSave, Ranks, SeoReport, Site, SiteHealth, WebsiteToday, WorkPage,
  GoogleDoctorLead, GoogleDoctorLeadSave, GoogleDoctorLeads, GoogleDoctorSearch, GoogleLeadStatus,
  Progress,
  DoctorRecords, DoctorRecordRow, DoctorRecordSave,
} from '../types';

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
const DIRS: [string, string, string][] = [
  ['google', 'Google Maps', "Shows in Google's map results and on the Business Profile; the one that matters most."],
  ['justdial', 'JustDial', 'Where many people in Bihar look up a clinic\'s number.'],
  ['practo', 'Practo', 'A doctor directory Google ranks high for doctor searches.'],
  ['bing', 'Bing Places', "Feeds Bing, Copilot and ChatGPT's web search."],
  ['lybrate', 'Lybrate', 'Another doctor directory that ranks for doctor names.'],
];
const listingsFor = (name: string, city: string): DoctorListing[] => DIRS.map(([directory, dname, why]) => ({
  directory, name: dname, why, searchUrl: `https://www.google.com/search?q=${encodeURIComponent(`${name} ${city}`)}`, status: 'Unchecked', problems: [], viaClaude: false,
}));
const doctor = (key: string, name: string, kind: 'partner' | 'unclaimed', specialty: string, city: string, gaps: string[], impressions: number, extra: Partial<DoctorPresence> = {}): DoctorPresence => {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}--${key}`;
  return {
    key, name, kind, specialty, city, gaps, impressions, clicks: Math.round(impressions / 40), pageUrl: `https://doctordekho.nexeagle.com/doctors/${slug}`, shareUrl: share(slug),
    listingStatus: 'Unknown', listingVisits: 0, badgeVisits: 0, badgePages: [], messageEn: msg(name, slug, gaps, false), messageHi: msg(name, slug, gaps, true),
    clinic: 'Example Clinic', address: `Line Bazar, ${city} 854301`, phone: '+91 90000 00001', listings: listingsFor(name, city), listingProblems: 0, ...extra,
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


// ── SEO monitor (example figures) ───────────────────────────────────────────

const ranksFor = (site: Site): Ranks => ({
  site, from: '2026-12-06', to: '2026-12-12', previousFrom: '2026-11-29', previousTo: '2026-12-05', problem: null,
  towns: [
    { town: 'Purnea', searches: 41, impressions: 1260, previousImpressions: 1104, clicks: 18, position: 14.2, previousPosition: 16.8, top3: 2, top10: 9, pageTwo: 14, drops: 1, gains: 2 },
    { town: 'Kishanganj', searches: 17, impressions: 410, previousImpressions: 466, clicks: 4, position: 19.6, previousPosition: 18.1, top3: 0, top10: 3, pageTwo: 6, drops: 1, gains: 0 },
    { town: 'Araria', searches: 5, impressions: 58, previousImpressions: 31, clicks: 0, position: 24.0, previousPosition: 29.5, top3: 0, top10: 0, pageTwo: 2, drops: 0, gains: 0 },
  ],
  drops: [
    { query: 'urologist in purnia', town: 'Purnea', page: '/specialties/urology/purnea-bihar', pageLabel: 'Urologists in Purnia', position: 12.4, previousPosition: 7.9, impressions: 140, previousImpressions: 160, kind: 'fell-off-page-one', plain: "Fell off Google's first page: from 7.9 to 12.4.", priority: 1 },
    { query: 'child specialist kishanganj', town: 'Kishanganj', page: '/specialties/pediatrics/kishanganj-bihar', pageLabel: 'Child specialists in Kishanganj', position: 21, previousPosition: 16.5, impressions: 44, previousImpressions: 51, kind: 'dropped', plain: 'Dropped from 16.5 to 21.', priority: 2 },
  ],
  gains: [
    { query: 'kidney stone doctor purnia', town: 'Purnea', page: '/conditions/kidney-stones/purnea-bihar', pageLabel: 'Kidney stones in Purnia', position: 8.6, previousPosition: 13.2, impressions: 66, previousImpressions: 40, kind: 'page-one', plain: "Reached Google's first page: from 13.2 to 8.6.", priority: 2 },
  ],
});

let indexNow: IndexNow = {
  enabled: true, keyUrl: 'https://doctordekho.nexeagle.com/indexnow-key.txt', lastSentAt: new Date(Date.now() - 864e5).toISOString(), lastStatus: 202,
  lastCount: 1180, lastError: null, plain: 'Bing took the addresses and is checking the site\'s key.', total: 1180, waiting: 14,
};

const healthFor = (site: Site): SiteHealth => ({
  indexNow: { ...indexNow },
  site, sitemapPages: 1240, pagesRead: 1238, oldestRead: new Date(Date.now() - 2 * 864e5).toISOString(),
  uptime: { up: true, lastCheck: now(), lastMs: 640, upPercent: 99.8, outages: 1, lastOutageAt: new Date(Date.now() - 3 * 864e5).toISOString(), lastOutageMinutes: 20 },
  vitals: [
    { path: '/specialties/urology/purnea-bihar', label: 'Urologists in Purnia', lcpMs: 3900, inpMs: 160, cls: 0.04, category: 'AVERAGE', source: 'origin', score: 58, plain: 'Real visitors across the site: the main content takes 3.9 s to show (good is under 2.5 s).', good: false, checkedAt: now(), error: null },
    { path: '/', label: 'Home', lcpMs: 2100, inpMs: 120, cls: 0.02, category: 'FAST', source: 'origin', score: 81, plain: 'Real visitors across the site: fast enough.', good: true, checkedAt: now(), error: null },
  ],
  issues: [
    { kind: 'page-error', path: '/doctors/dr-old-example--9', otherPath: null, label: 'Dr Old (example)', plain: 'The page is gone (404) but still in the sitemap.', action: 'Take it out of the sitemap, or bring the page back, or send it on (301) to the nearest page.', impressions: 30, priority: 1 },
    { kind: 'schema', path: '/doctors/dr-a-kumar-example--d1', otherPath: null, label: 'Dr A. Kumar (example)', plain: 'AggregateRating: the number of ratings must be above zero, or Google shows a warning.', action: "Fix the page's structured data in the site's code; test it in Google's Rich Results Test.", impressions: 640, priority: 2 },
    { kind: 'slow', path: '/specialties/urology/purnea-bihar', otherPath: null, label: 'Urologists in Purnia', plain: 'Real visitors across the site: the main content takes 3.9 s to show (good is under 2.5 s).', action: 'Make the page lighter on phones: smaller images, less script at the start, fixed sizes for images and boxes.', impressions: 1100, priority: 2 },
    { kind: 'orphan', path: '/conditions/vertigo/araria-bihar', otherPath: null, label: 'Vertigo in Araria', plain: 'No other page on the site links to it; Google finds it only through the sitemap and treats it as less important.', action: 'Link to it from its town, speciality or condition page.', impressions: 12, priority: 3 },
    { kind: 'near-copy', path: '/specialties/urology/purnea-bihar/madhubani', otherPath: '/specialties/urology/purnea-bihar', label: 'Urologists in Madhubani, Purnia', plain: 'Reads almost the same as /specialties/urology/purnea-bihar.', action: 'Give it something of its own (its own doctors, timings, local questions), or point its canonical to the other page.', impressions: 22, priority: 3 },
  ],
  counts: { 'page-error': 1, schema: 1, slow: 1, orphan: 1, 'near-copy': 1 },
});

let aiChecks: AiCheck[] = [
  { checkId: 'a1', question: 'urologist in purnia', engine: 'chatgpt', mentioned: false, cited: false, citedUrl: null, others: 'Practo, JustDial (example)', note: null, checkedBy: 'Asha (example)', viaClaude: false, checkedAt: new Date(Date.now() - 20 * 864e5).toISOString() },
];
const aiFor = (site: Site): AiSearch => ({
  site, robotsError: null, llmsTxt: false, llmsTxtStatus: 404, visitsProblem: null,
  crawlers: [
    { bot: 'OAI-SearchBot', owner: 'OpenAI', use: 'ChatGPT search results', allowed: true, group: 'OAI-SearchBot' },
    { bot: 'PerplexityBot', owner: 'Perplexity', use: "Perplexity's search results", allowed: true, group: 'PerplexityBot' },
    { bot: 'GPTBot', owner: 'OpenAI', use: "Training OpenAI's models", allowed: true, group: '*' },
    { bot: 'Google-Extended', owner: 'Google', use: 'Gemini training and grounding (not Google Search)', allowed: true, group: '*' },
  ],
  visits: [{ engine: 'ChatGPT', sessions: 6, previousSessions: 2 }, { engine: 'Perplexity', sessions: 1, previousSessions: 0 }],
  questions: [
    { question: 'urologist in purnia', why: 'Shown 640 times on Google in 28 days.', lastChecked: aiChecks[0].checkedAt, lastMentioned: false },
    { question: 'kidney stone treatment in purnia', why: 'Shown 210 times on Google in 28 days.', lastChecked: null, lastMentioned: null },
  ].sort((a, b) => (a.lastChecked ?? '').localeCompare(b.lastChecked ?? '')),
  checks: aiChecks.slice(), checked: aiChecks.length, mentioned: aiChecks.filter(c => c.mentioned).length, cited: aiChecks.filter(c => c.cited).length,
});

let reports: SeoReport[] = [
  { reportId: 'r1', site: 'doctordekho', weekEnd: '2026-12-05', createdAt: now(), text: 'Doctor Dekho: Google search, week to 5 Dec\nShown 1,570 times in the towns we serve (up 12%), 19 clicks (up 6%).\n\nTowns:\n- Purnea: shown 1,104 times, average place 16.8 (was 17.5), 8 searches on page one, 15 on page two.' },
];

let conditionNames: ConditionName[] = [
  { slug: 'vertigo', name: 'Vertigo', hindi: null, hinglish: null, builtIn: false, impressions: 96, pages: 3, updatedBy: null, updatedAt: null },
  { slug: 'sciatica', name: 'Sciatica', hindi: null, hinglish: null, builtIn: false, impressions: 40, pages: 2, updatedBy: null, updatedAt: null },
  { slug: 'kidney-stones', name: 'Kidney stones', hindi: null, hinglish: null, builtIn: true, impressions: 420, pages: 6, updatedBy: null, updatedAt: null },
];

/** For the tests: start the SEO monitor's example data again. */
export const resetMockSeo = () => {
  aiChecks = aiChecks.slice(0, 1);
  conditionNames = conditionNames.map(c => c.builtIn ? c : { ...c, hindi: null, hinglish: null, updatedBy: null, updatedAt: null });
  reports = reports.slice(0, 1);
};

const seoMock = {
  ranks: (site: Site): Promise<Ranks> => wait(ranksFor(site)),
  health: (site: Site): Promise<SiteHealth> => wait(healthFor(site)),
  sendIndexNow: (): Promise<IndexNow> => {
    indexNow = { ...indexNow, lastSentAt: now(), lastCount: indexNow.waiting, total: indexNow.total + indexNow.waiting, waiting: 0, lastStatus: 200, plain: 'Bing has the addresses.' };
    return wait(indexNow);
  },
  readPages: (): Promise<string> => wait('60 pages read. The rest are read in the background each night.'),
  ai: (site: Site): Promise<AiSearch> => wait(aiFor(site)),
  saveAiCheck: (c: AiCheckSave): Promise<AiCheck> => {
    if (!c.question.trim()) return Promise.reject(new Error('Write the question that was asked (up to 300 characters).'));
    const row: AiCheck = { checkId: `a${aiChecks.length + 1}`, question: c.question.trim(), engine: c.engine, mentioned: c.mentioned || c.cited, cited: c.cited, citedUrl: c.citedUrl ?? null, others: c.others ?? null, note: c.note ?? null, checkedBy: 'You (example)', viaClaude: false, checkedAt: now() };
    aiChecks = [row, ...aiChecks];
    return wait(row);
  },
  reports: (site: Site): Promise<SeoReport[]> => wait(reports.filter(r => r.site === site)),
  makeReport: (site: Site): Promise<SeoReport> => {
    const r: SeoReport = { reportId: `r${reports.length + 1}`, site, weekEnd: '2026-12-12', createdAt: now(), text: "Doctor Dekho: Google search, week to 12 Dec\nShown 1,728 times in the towns we serve (up 2%), 22 clicks (up 16%).\n\nNeeds a look:\n- \"urologist in purnia\": Fell off Google's first page: from 7.9 to 12.4." };
    reports = [r, ...reports.filter(x => !(x.site === site && x.weekEnd === r.weekEnd))];
    return wait(r);
  },
  conditions: (): Promise<ConditionName[]> => wait(conditionNames),
  saveCondition: (slug: string, hindi: string, hinglish: string): Promise<ConditionName> => {
    if (hindi && !/[\u0900-\u097F]/.test(hindi)) return Promise.reject(new Error('Write the Hindi name in Devanagari (हिंदी), for example किडनी की पथरी.'));
    conditionNames = conditionNames.map(c => c.slug === slug ? { ...c, hindi: hindi || null, hinglish: hinglish ? hinglish.split(',').map(x => x.trim().toLowerCase()).filter(Boolean).join(', ') : null, updatedBy: 'You (example)', updatedAt: now() } : c);
    return wait(conditionNames.find(c => c.slug === slug)!);
  },
};

const LEAD_STATUSES: Record<GoogleLeadStatus, string> = {
  ToCall: 'To call', NoAnswer: 'No answer', CallBack: 'Call back', Added: 'Added to Doctor Dekho',
  Declined: 'Did not want to be listed', NotADoctor: 'Not a doctor or clinic', Closed: 'Closed down',
};
const LEAD_TOWNS = [['purnia', 'Purnia'], ['kishanganj', 'Kishanganj'], ['katihar', 'Katihar'], ['araria', 'Araria'], ['forbesganj', 'Forbesganj']] as const;
const lead = (n: number, town: string, speciality: string, name: string, phone: string | null): GoogleDoctorLead => ({
  placeId: `ChIJexample${n}`, town, speciality, status: 'ToCall', statusLabel: 'To call', note: null, doctorsAdded: 0, updatedByName: null, updatedAt: null,
  foundAt: new Date().toISOString(),
  google: { name, address: `Line Bazar, ${town}, Bihar (example)`, phone, mapsUrl: 'https://maps.google.com/?cid=1', website: null, hours: ['Monday: 10:00 AM – 6:00 PM'], closedForGood: false },
});
let leads: GoogleDoctorLead[] = [];
export const resetMockLeads = () => {
  leads = [
    lead(1, 'Purnia', 'Hospital', 'Example City Hospital (example)', '090000 00011'),
    lead(2, 'Purnia', 'Gynaecologist', 'Dr A. Sharma, Women’s Clinic (example)', '090000 00012'),
    lead(3, 'Kishanganj', 'Dentist', 'Example Dental Care (example)', null),
  ];
};
resetMockLeads();

const progressFor = (site: Site, town: string | null): Progress => {
  if (site === 'nexeagle') {
    return {
      site, town, since: '2026-12-14', from: null, to: null, searchProblem: 'No Search Console figures yet. Keywords reads them every day once Google → Setup has a Search Console site.',
      headline: { clicks: 0, previousClicks: 0, impressions: 0, previousImpressions: 0, pageOne: 0, previousPageOne: 0, top3: 0, appointments: null, appointmentsNote: null },
      weeks: [], towns: [], townNames: [], drops: [], dropNote: null,
      health: [{ key: 'uptime', title: 'Site up', state: 'good', big: '100%', lines: ['No outages this week'], link: '/website/health', linkLabel: 'Open Health' }],
      notInGoogle: null, notInGoogleWhy: [], work: [{ key: 'bing', label: 'Pages sent to Bing', done: 27, of: null }],
      gaps: [{ title: 'nexeagle.com on Google', detail: 'Search Console is not connected for this site, so search figures and indexing are empty.', link: '/google/setup', linkLabel: 'Open Google setup' }],
    };
  }
  const allTowns = [
    { town: 'Example Town A', searches: 40, impressions: 250, previousImpressions: 312, clicks: 2, position: 20.9, previousPosition: 17.5, top3: 1, top10: 7, pageTwo: 5, drops: 3, gains: 0 },
    { town: 'Example Town B', searches: 16, impressions: 30, previousImpressions: 42, clicks: 1, position: 8.3, previousPosition: 8.2, top3: 0, top10: 6, pageTwo: 4, drops: 0, gains: 0 },
  ];
  const towns = town ? allTowns.filter(t => t.town === town) : allTowns;
  const week = (from: string, to: string, a: number, b: number) => ({
    from, to, pagesInGoogle: to === '2026-12-12' ? 63 : null, healthProblems: to === '2026-12-12' ? 26 : null,
    towns: [{ town: 'Example Town A', impressions: a, clicks: 1, pageOne: 6, position: 18 }, { town: 'Example Town B', impressions: b, clicks: 1, pageOne: 6, position: 8 }]
      .filter(t => !town || t.town === town),
  });
  const weeks = [week('2026-11-29', '2026-12-05', 312, 42), week('2026-12-06', '2026-12-12', 250, 30)];
  const drops = ['urologist example town a', 'best urology example town a', 'urology doctor example town a'].map(q => ({
    query: q, town: 'Example Town A', page: '/doctors/dr-example-urology', pageLabel: 'Dr Example (example) · Urology', position: 20, previousPosition: 16,
    impressions: 30, previousImpressions: 40, kind: 'dropped', priority: 2, plain: 'Dropped from 16 to 20.',
  }));
  return {
    site, town, since: '2026-12-14', from: '2026-12-06', to: '2026-12-12', searchProblem: null,
    headline: { clicks: 3, previousClicks: 2, impressions: 280, previousImpressions: 354, pageOne: 13, previousPageOne: 12, top3: 1, appointments: null,
      appointmentsNote: 'Doctor Dekho bookings do not record yet whether the patient came from a Google search.' },
    weeks, towns, townNames: allTowns.map(t => t.town), drops: town === 'Example Town B' ? [] : drops,
    dropNote: town === 'Example Town B' ? null : 'All 3 drops are searches that lead to one page: Dr Example (example) · Urology. Look at what changed on that page this week (its address, text or doctor details).',
    health: [
      { key: 'uptime', title: 'Site up', state: 'good', big: '100%', lines: ['No outages this week', 'Home page answers in 0.2 s'], link: '/website/health', linkLabel: 'Open Health' },
      { key: 'read', title: 'Google can read every page', state: 'good', big: '92 of 92', lines: ['0 page error(s)', '0 broken link(s)'], link: '/website/health', linkLabel: 'Open Health' },
      { key: 'index', title: 'In Google’s index', state: 'work', big: '63 pages', lines: ['47 not indexed (reasons below)'], link: '/google/indexing', linkLabel: 'Open Indexing' },
      { key: 'links', title: 'Links between pages', state: 'work', big: '26 to fix', lines: ['20 page(s) no other page links to', '6 page(s) that read almost the same as another'], link: '/website/health', linkLabel: 'Open Health' },
      { key: 'speed', title: 'Page speed on phones', state: 'none', big: '—', lines: ['Google’s free daily checks ran out'], link: '/website/health', linkLabel: 'Open Health' },
      { key: 'bing-ai', title: 'Bing and AI search', state: 'good', big: '92 sent', lines: ['Every page told to Bing (IndexNow)'], link: '/website/ai', linkLabel: 'Open AI search' },
    ],
    notInGoogle: 47,
    notInGoogleWhy: [{ label: 'The page tells Google not to index it (noindex)', count: 13 }, { label: 'Google has not found this page', count: 10 }, { label: 'The address redirects', count: 7 }],
    work: [
      { key: 'bing', label: 'Pages sent to Bing', done: 92, of: null }, { key: 'called', label: 'Places on Google called', done: 0, of: 235 },
      { key: 'complete', label: 'Doctor pages complete', done: 1, of: 16 }, { key: 'problems', label: 'Site problems left to fix', done: 26, of: null },
    ],
    gaps: [{ title: 'Appointments from Google', detail: 'Needs Doctor Dekho to record where each booking came from.', link: null, linkLabel: null }],
  };
};

// Doctor records: example rows only (made-up names and numbers).
const REC_STATUSES: Record<string, string> = { Confirmed: 'Confirmed on call', ToCheck: 'To check', Added: 'On Doctor Dekho', NotListing: 'Does not want to be listed', Archived: 'Archived' };
const REC_SOURCES: Record<string, string> = { DoctorDekho: 'Doctor Dekho', Unclaimed: 'Unclaimed', Call: 'Confirmed on call', Import: 'Imported', Manual: 'Added by hand', Google: 'Google, to call' };
const recRow = (r: Partial<DoctorRecordRow> & { id: string; source: DoctorRecordRow['source'] }): DoctorRecordRow => ({
  kind: 'Doctor', name: null, qualifications: null, speciality: null, clinic: null, address: null, town: null, pincode: null, phone: null,
  status: 'Added', statusLabel: 'On Doctor Dekho', gaps: [], note: null, placeId: null, pageUrl: null, editable: false, updatedByName: null, updatedAt: '2026-12-15T07:00:00Z',
  sourceLabel: REC_SOURCES[r.source], ...r,
});
const RECORD_SEED: DoctorRecordRow[] = [
  recRow({ id: 'dd:d1', source: 'DoctorDekho', name: 'Dr Example One (example)', qualifications: 'MBBS, MCh Urology', speciality: 'Urology', clinic: 'Example Hospital (example)', address: 'Line Bazar', town: 'Purnia', pincode: '854301', phone: '90000 00001', pageUrl: 'https://doctordekho.nexeagle.com/doctors/dr-example-one' }),
  recRow({ id: 'dd:d2', source: 'DoctorDekho', name: 'Dr Example Two (example)', qualifications: 'MBBS, DCH', speciality: 'Paediatrics', clinic: 'Example Child Clinic (example)', address: 'Lehra Chowk', town: 'Kishanganj', pincode: '855107', phone: '90000 00002', gaps: ['Photo', 'About'], pageUrl: 'https://doctordekho.nexeagle.com/doctors/dr-example-two' }),
  recRow({ id: 'rec:00000000-0000-0000-0000-000000000001', source: 'Call', name: 'Dr Example Three (example)', qualifications: 'MBBS, MS', speciality: 'Gynaecology', clinic: 'Example Nursing Home (example)', town: 'Purnia', phone: '90000 00003', status: 'Confirmed', statusLabel: 'Confirmed on call', editable: true, updatedByName: 'You (example)' }),
  recRow({ id: 'g:place-1', source: 'Google', kind: 'Hospital', speciality: 'Hospital', town: 'Katihar', placeId: 'place-1', status: 'ToCall', statusLabel: 'To call' }),
];
const recordsData = (): DoctorRecords => {
  const counts: Record<string, number> = { All: records.length };
  for (const r of records) counts[r.source] = (counts[r.source] ?? 0) + 1;
  return { rows: records, counts, statuses: REC_STATUSES, sources: REC_SOURCES, placesConfigured: true };
};
const recFrom = (id: string, s: DoctorRecordSave, source: DoctorRecordRow['source']): DoctorRecordRow => recRow({
  id, source, kind: s.kind ?? 'Doctor', name: s.name, qualifications: s.qualifications ?? null, speciality: s.speciality ?? null, clinic: s.clinic ?? null,
  address: s.address ?? null, town: s.town ?? null, pincode: s.pincode ?? null, phone: s.phone ?? null, placeId: s.placeId ?? null, note: s.note ?? null,
  status: s.status ?? 'Confirmed', statusLabel: REC_STATUSES[s.status ?? 'Confirmed'], editable: true, updatedByName: 'You (example)', updatedAt: new Date().toISOString(),
});
let records: DoctorRecordRow[] = structuredClone(RECORD_SEED);
export const resetMockRecords = () => { records = structuredClone(RECORD_SEED); };

export const mockWebsite = {
  ...seoMock,
  doctorRecords: (): Promise<DoctorRecords> => wait(recordsData()),
  addDoctorRecord: (save: DoctorRecordSave): Promise<DoctorRecordRow> => {
    if (!save.name?.trim()) return Promise.reject(Object.assign(new Error('no'), { response: { status: 400, data: { message: "Give the doctor's or hospital's name." } } }));
    const row = recFrom(`rec:x${records.length}`, save, save.placeId ? 'Call' : 'Manual');
    records = [...records.filter(r => !(save.placeId && r.placeId === save.placeId && r.source === 'Google')), row];
    return wait(row);
  },
  saveDoctorRecord: (id: string, save: DoctorRecordSave): Promise<DoctorRecordRow> => {
    const old = records.find(r => r.id === `rec:${id}`)!;
    const row = recFrom(old.id, save, old.source);
    records = records.map(r => (r.id === old.id ? row : r));
    return wait(row);
  },
  importDoctorRecords: (rows: DoctorRecordSave[]) => {
    rows.forEach((r, i) => { records = [...records, recFrom(`rec:x${records.length + i}`, r, 'Import')]; });
    return wait({ result: { added: rows.length, same: 0, problems: [] }, message: `Added ${rows.length} row(s).` });
  },
  googlePlace: (placeId: string) => wait(placeId ? { name: 'Example Hospital, Katihar (example)', address: 'Station Road, Katihar (example)', phone: '090000 00099', mapsUrl: null, website: null, hours: [], closedForGood: false } : null),
  progress: (site: Site, town: string | null): Promise<Progress> => wait(progressFor(site, town)),
  googleDoctors: (town: string, status: string, page: number): Promise<GoogleDoctorLeads> => {
    const t = LEAD_TOWNS.find(x => x[0] === town)?.[1];
    const open = (l: GoogleDoctorLead) => ['ToCall', 'NoAnswer', 'CallBack'].includes(l.status);
    const items = leads.filter(l => (!t || l.town === t) && (status === 'open' ? open(l) : !status || status === 'all' ? true : l.status === status));
    return wait({
      configured: true, total: items.length, page, pageSize: 20, items: items.slice((page - 1) * 20, page * 20), statuses: LEAD_STATUSES,
      towns: LEAD_TOWNS.map(([key, name]) => ({ key, name, found: leads.filter(l => l.town === name).length, toCall: leads.filter(l => l.town === name && open(l)).length,
        added: leads.filter(l => l.town === name && l.status === 'Added').length, doctorsAdded: leads.filter(l => l.town === name).reduce((a, l) => a + l.doctorsAdded, 0) })),
    });
  },
  searchGoogleDoctors: (town: string): Promise<{ result: GoogleDoctorSearch; message: string }> => {
    const name = LEAD_TOWNS.find(x => x[0] === town)?.[1] ?? town;
    leads = [...leads, lead(leads.length + 10, name, 'Child specialist', `Example Child Clinic, ${name} (example)`, '090000 00019')];
    return wait({ result: { town: name, searches: 66, found: 4, new: 1, error: null }, message: `${name}: 4 place(s) on Google, 1 new to the call list.` });
  },
  saveGoogleDoctor: (placeId: string, save: GoogleDoctorLeadSave): Promise<GoogleDoctorLead> => {
    leads = leads.map(l => l.placeId === placeId ? { ...l, status: save.status, statusLabel: LEAD_STATUSES[save.status], note: save.note ?? null,
      doctorsAdded: save.doctorsAdded ?? (save.status === 'Added' && l.doctorsAdded === 0 ? 1 : l.doctorsAdded), updatedByName: 'You (example)', updatedAt: new Date().toISOString() } : l);
    return wait({ ...leads.find(l => l.placeId === placeId)!, google: null });
  },
  doctors: (view: string, search?: string): Promise<DoctorPresenceList> => {
    let items = doctorList.filter(d => view === 'gaps' ? d.gaps.length > 0 : view === 'nolink' ? d.listingStatus === 'Unknown' || d.listingStatus === 'Asked' : view === 'linked' ? d.listingStatus === 'Linked' || d.badgePages.length > 0 : view === 'listings' ? d.listingProblems > 0 : true);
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
  saveDirectory: (key: string, directory: string, save: DoctorListingSave): Promise<DoctorPresence> => {
    doctorList = doctorList.map(dc => {
      if (dc.key !== key) return dc;
      const listings = dc.listings.map(l => {
        if (l.directory !== directory) return l;
        const problems: string[] = [];
        const digits = (save.foundPhone ?? '').replace(/\D/g, '').slice(-10);
        if (save.status === 'Listed' && digits && digits !== '9000000001') problems.push(`Phone differs: ${l.name} shows ${digits}, Doctor Dekho 9000000001.`);
        if (save.status === 'NotListed' && directory === 'google') problems.push('Not on Google Maps: the clinic can add itself at business.google.com, or the team can suggest it in Google Maps.');
        return { ...l, status: save.status, url: save.url ?? null, foundName: save.foundName ?? null, foundPhone: save.foundPhone ?? null, foundAddress: save.foundAddress ?? null, problems, checkedBy: 'You (example)', checkedAt: now() };
      });
      return { ...dc, listings, listingProblems: listings.reduce((a, l) => a + l.problems.length, 0) };
    });
    return wait(doctorList.find(dc => dc.key === key)!);
  },
  refreshDoctors: (): Promise<string> => wait(`${doctorList.length} doctors read.`),
  today: (site: Site): Promise<WebsiteToday> => wait({
    site, impressions: 1995, previousImpressions: 948, clicks: 20, position: 23, draftsWaiting: pages.filter(p => p.draft).length,
    placesServed: places.filter(p => !p.area && p.isActive).length, placesWithoutPages: 3, tasks: [
      ...fixes(),
      { kind: 'rank-drop', priority: 2, title: '"child specialist kishanganj" (Kishanganj)', detail: 'Dropped from 16.5 to 21.', path: '/specialties/pediatrics/kishanganj-bihar', label: 'Child specialists in Kishanganj', impressions: 51, action: 'Open the page: check it still answers and reads well, and look at who took its place on Google.' },
      { kind: 'schema', priority: 2, title: 'Structured data problem: Dr A. Kumar (example)', detail: 'AggregateRating: the number of ratings must be above zero, or Google shows a warning.', path: '/doctors/dr-a-kumar-example--d1', impressions: 640, action: "Fix the page's structured data in the site's code; test it in Google's Rich Results Test." },
      { kind: 'condition-names', priority: 3, title: '2 condition(s) have no Hindi pages yet', detail: 'Starting with Vertigo: add its Hindi and Hinglish names and the Hindi pages follow.', impressions: 136, action: 'Manage Website → Hindi names (or ask Claude to suggest them).' },
    ],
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
    const next: PageText = {
      ...cur, mainKeyword: s.mainKeyword ?? cur.mainKeyword,
      draft: {
        title: s.title, description: s.description, intro: s.intro, faq: s.faq ?? [], note: s.note, byName: 'You', at: now(),
        sections: s.sections ?? cur.sections ?? [], links: s.links ?? cur.links ?? [], introHi: s.introHi ?? cur.introHi, about: s.about ?? cur.about,
      },
    };
    pages = [next, ...pages.filter(p => !(p.site === s.site && p.path === s.path))];
    return wait(next);
  },
  apply: async (site: Site, path: string) => {
    const cur = findPage(site, path);
    const d = cur.draft;
    const next: PageText = {
      ...cur, title: d?.title, description: d?.description, intro: d?.intro, faq: d?.faq ?? [], liveAt: now(), liveByName: 'You', draft: null,
      sections: d?.sections ?? [], links: d?.links ?? [], introHi: d?.introHi, about: d?.about,
    };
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
