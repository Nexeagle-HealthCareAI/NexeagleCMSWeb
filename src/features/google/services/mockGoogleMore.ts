import type { GoogleMoreApi } from './googleService';
import type { GoogleAdsAdvice, GoogleIndex, GoogleReview, GoogleReviewSettings } from '../types';

// Example data for reviews, indexing and Ads suggestions (VITE_GOOGLE_MOCK and the tests). Every name, review,
// address and number is made up. The replies are what the API's ReviewRules writes for these reviews.

const wait = <T,>(v: T): Promise<T> => new Promise(r => setTimeout(() => r(structuredClone(v)), 60));
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const fail = (message: string) => Object.assign(new Error(message), { response: { data: { message } } });

const review = (p: Partial<GoogleReview> & Pick<GoogleReview, 'reviewId' | 'stars'>): GoogleReview => ({
  brand: 'doctordekho', language: 'en', writtenAt: hoursAgo(5), isAutoReply: false, status: 'Draft', urgent: false, must: [], should: [], ...p,
});

const seed = (): GoogleReview[] => [
  review({ reviewId: 'r1', stars: 1, reviewerName: 'Imran (example)', comment: 'Had to wait two hours at the clinic, nobody told us anything.', status: 'NeedsPerson', urgent: true,
    reason: '1-star review.', draft: 'Imran, we\'re sorry your experience was not good. Please contact us on 98765 43210 (example) so we can understand and set it right.\n– Team Doctor Dekho', draftBy: 'CMS', writtenAt: hoursAgo(2) }),
  review({ reviewId: 'r2', stars: 5, reviewerName: 'Neha (example)', comment: 'My father\'s surgery went well, thank you.', status: 'NeedsPerson',
    reason: 'Mentions "surgery": the reply must not talk about their health or treatment.',
    draft: 'Thank you, Neha! We\'re glad you had a good experience. Your kind words mean a lot to the whole team. For any questions, please contact us on 98765 43210 (example).\n– Team Doctor Dekho', draftBy: 'CMS', writtenAt: hoursAgo(9) }),
  review({ reviewId: 'r3', stars: 5, reviewerName: 'Priya (example)', language: 'hinglish', comment: 'Doctor se milna bahut aasaan tha, staff ka vyavhar bhi accha tha.', status: 'Draft',
    draft: 'Dil se shukriya, Priya ji! Doctor aur team ke vyavhar ke baare mein aapke shabd padh kar khushi hui. Hum hamesha aapki madad ke liye hain.\n– Team Doctor Dekho', draftBy: 'CMS', writtenAt: hoursAgo(30) }),
  review({ reviewId: 'r4', stars: 5, reviewerName: 'अमित (example)', language: 'hi', comment: 'बहुत अच्छी सेवा, जल्दी काम हुआ।', status: 'Replied', isAutoReply: true, repliedBy: 'Auto-reply',
    reply: 'बहुत धन्यवाद, अमित जी! जल्दी काम के बारे में आपके शब्द पढ़कर खुशी हुई।\n– Team Doctor Dekho', replyAt: hoursAgo(20), writtenAt: hoursAgo(20) }),
  review({ reviewId: 'r5', stars: 4, reviewerName: 'Sana (example)', comment: null, status: 'Replied', isAutoReply: true, repliedBy: 'Auto-reply',
    reply: 'Thank you for the rating, Sana!\n– Team Doctor Dekho', replyAt: hoursAgo(50), writtenAt: hoursAgo(50) }),
];

let reviews = seed();
let settings: GoogleReviewSettings = { autoOn: false, minStars: 4, maxPerDay: 20, signOffDoctorDekho: 'Team Doctor Dekho', signOffNexEagle: 'Team NexEagle' };

const CHECK_PROMISE = /\b(guarantee[ds]?|permanent(ly)? cure|cured|no side effects?|cheapest|number\s?1)\b|100\s?%/i;
const CHECK_HEALTH = /\b(surgery|operation|treatment|medicine|recovery|ilaj|bimari|dawai)\b/i;
const checks = (r: GoogleReview): GoogleReview => {
  const t = r.draft ?? '';
  const p = t.match(CHECK_PROMISE);
  const h = t.match(CHECK_HEALTH);
  return { ...r, must: r.draft == null ? [] : p ? [`Remove "${p[0]}": no promises or claims in public.`] : [], should: r.draft && h ? [`"${h[0]}": a public reply should not talk about anyone's health or treatment.`] : [] };
};

/** For the tests: start again from the example data. */
export const resetMockGoogleMore = () => {
  reviews = seed();
  settings = { autoOn: false, minStars: 4, maxPerDay: 20, signOffDoctorDekho: 'Team Doctor Dekho', signOffNexEagle: 'Team NexEagle' };
};

const counts = () => {
  const waiting = reviews.filter(r => r.status === 'Draft' || r.status === 'NeedsPerson');
  return {
    waiting: waiting.length, urgent: waiting.filter(r => r.urgent).length, autoReplied30: reviews.filter(r => r.isAutoReply).length, total: reviews.length,
    average: Math.round((reviews.reduce((s, r) => s + r.stars, 0) / reviews.length) * 10) / 10,
  };
};

const find = (id: string) => {
  const r = reviews.find(x => x.reviewId === id);
  if (!r) throw fail('This review does not exist.');
  return r;
};

const SAMPLES = [
  { review: 'Ravi (example): Booking was very easy and the staff were helpful.', stars: 5, auto: true,
    reply: 'Thank you, Ravi! We\'re glad you found the team helpful and booking simple. Your kind words mean a lot to the whole team.\n– Team Doctor Dekho' },
  { review: 'Priya (example): Doctor se milna bahut aasaan tha, staff ka vyavhar bhi accha tha.', stars: 5, auto: true,
    reply: 'Dil se shukriya, Priya ji! Doctor aur team ke vyavhar ke baare mein aapke shabd padh kar khushi hui. Hum hamesha aapki madad ke liye hain.\n– Team Doctor Dekho' },
  { review: 'अमित (example): बहुत अच्छी सेवा, जल्दी काम हुआ।', stars: 5, auto: true, reply: 'बहुत धन्यवाद, अमित जी! जल्दी काम के बारे में आपके शब्द पढ़कर खुशी हुई।\n– Team Doctor Dekho' },
  { review: 'Imran (example): Had to wait two hours, nobody told us anything.', stars: 2, auto: false,
    reply: 'Imran, we\'re sorry your experience was not good. Please contact us on 98765 43210 (example) so we can understand and set it right.\n– Team Doctor Dekho' },
];

const INDEX: GoogleIndex = {
  accountId: 'acc-dd', site: 'sc-domain:doctordekho.example', indexed: 212, notIndexed: 31, problems: 4, unchecked: 120, checkedAt: hoursAgo(3),
  expectedSitemap: 'https://doctordekho.example/sitemap.xml',
  sitemaps: [{ path: 'https://doctordekho.example/sitemap.xml', lastSubmitted: hoursAgo(24 * 20), lastRead: hoursAgo(24 * 2), isPending: false, errors: 0, warnings: 1, submitted: 367 }],
  items: [
    { url: 'https://doctordekho.example/purnia/urologist', why: 'busy', state: 'not-indexed', coverage: 'Crawled - currently not indexed', impressions: 840,
      plain: 'Google read it but chose not to show it yet. Give it more useful text of its own, link to it from busy pages, then ask Google to index it.', checkedAt: hoursAgo(3), lastCrawlAt: hoursAgo(24 * 6), inspectLink: 'https://search.google.com/search-console' },
    { url: 'https://doctordekho.example/kishanganj/child-specialist', why: 'new', state: 'not-indexed', coverage: 'Discovered - currently not indexed', impressions: 0,
      plain: 'Google knows about it but has not read it yet. Link to it from busy pages and ask Google to index it.', checkedAt: hoursAgo(3), inspectLink: 'https://search.google.com/search-console' },
    { url: 'https://doctordekho.example/purnea/urologist', why: 'sitemap', state: 'problem', coverage: 'Duplicate, Google chose different canonical than user', impressions: 12,
      googleCanonical: 'https://doctordekho.example/purnia/urologist',
      plain: 'Google treats it as a copy of https://doctordekho.example/purnia/urologist. Make the two pages clearly different, or point this one to that one.', checkedAt: hoursAgo(3), inspectLink: 'https://search.google.com/search-console' },
  ],
};

const ADVICE: GoogleAdsAdvice = {
  currency: 'INR', wastedTotal: 1830, readAt: hoursAgo(0.2),
  wasted: [
    { term: 'jobs', campaign: 'Purnia doctors (example)', adGroup: 'Nurses', cost: 640, clicks: 22, match: 'phrase', why: '"nurse jobs purnia" looks like a search for jobs, not a patient or a customer.' },
    { term: 'free', campaign: 'Purnia doctors (example)', adGroup: 'Skin', cost: 410, clicks: 9, match: 'phrase', why: '"skin doctor purnia free" looks like a search for free, not a patient or a customer.' },
    { term: 'dentist near line bazar', campaign: 'Purnia doctors (example)', adGroup: 'Dental', cost: 780, clicks: 14, match: 'exact', why: '14 clicks and no leads in 30 days.' },
  ],
  newKeywords: [
    { text: 'child specialist kishanganj', searches: 880, city: 'Kishanganj', highBid: 22 },
    { text: 'urologist in katihar', searches: 390, city: 'Katihar', highBid: 35 },
  ],
  hints: [
    { campaign: 'Purnia doctors (example)', kind: 'budget', text: 'Missing 34% of searches because the daily budget of ₹500 runs out. It brings leads, so a higher budget is worth weighing.' },
    { campaign: 'Katihar (example)', kind: 'noleads', text: '₹1,700 spent in 14 days with no leads. Check the search terms and the page the ad opens, or pause it.' },
  ],
  adText: [{ questionId: 'q1', question: 'Kidney stone ka ilaj kya hai?', headlines: ['Kidney Stone Doctors Purnia', 'Book a Urologist Online', 'Doctor Dekho Purnia'], descriptions: ['Find urologists in Purnia with timings and fees (example).', 'See profiles and book a visit in a few taps (example).'], fitsCampaign: 'Purnia doctors (example)' }],
};

export const mockGoogleMore: GoogleMoreApi = {
  reviews: async (_brand, view) => {
    // The example reviews show for either website.
    const list = reviews
      .filter(r => view === 'all' || (view === 'replied' ? r.status === 'Replied' : view === 'skipped' ? r.status === 'Skipped' : r.status === 'Draft' || r.status === 'NeedsPerson'))
      .sort((a, b) => Number(b.urgent) - Number(a.urgent) || Number(a.status === 'Draft') - Number(b.status === 'Draft') || b.writtenAt.localeCompare(a.writtenAt));
    return wait({ items: list.map(checks), counts: counts(), settings, linked: ['doctordekho'], problem: null, readAt: hoursAgo(0.3), samples: SAMPLES });
  },
  reviewCounts: async () => wait(counts()),
  saveReviewSettings: async s => {
    if (s.minStars < 4) throw fail('Replies go out on their own only for 4 or 5 stars.');
    settings = { ...s, onSince: s.autoOn && !settings.autoOn ? new Date().toISOString() : s.autoOn ? settings.onSince : settings.onSince, updatedBy: 'You (example)' };
    return wait(settings);
  },
  saveReviewDraft: async (id, text) => {
    const r = find(id);
    if (!text.trim()) throw fail('Write the reply.');
    Object.assign(r, { draft: text.trim(), draftBy: 'You (example)' });
    return wait(checks(r));
  },
  postReviewReply: async (id, text) => {
    const r = find(id);
    const c = checks({ ...r, draft: text });
    if (!text.trim()) throw fail('Write the reply.');
    if (c.must.length) throw fail(c.must[0]);
    Object.assign(r, { status: 'Replied', reply: text.trim(), replyAt: new Date().toISOString(), repliedBy: 'You (example)', isAutoReply: false, draft: null, draftBy: null, urgent: false, reason: null });
    return wait(checks(r));
  },
  skipReview: async id => { const r = find(id); Object.assign(r, { status: 'Skipped', urgent: false }); return wait(checks(r)); },
  refreshReviews: async () => wait('Up to date.'),
  index: async (_accountId, view) => wait({
    ...INDEX, items: INDEX.items.filter(i => view === 'all' || (view === 'indexed' ? i.state === 'indexed' : view === 'unchecked' ? i.state === 'unchecked' : i.state === 'not-indexed' || i.state === 'problem')),
  }),
  inspect: async (_accountId, url) => {
    if (!/^https:\/\/doctordekho\.example\//.test(url)) throw fail('Give a full address on https://doctordekho.example.');
    return wait({ url, why: 'asked', state: 'indexed', plain: 'In Google.', impressions: 0, checkedAt: new Date().toISOString(), lastCrawlAt: hoursAgo(24 * 3), inspectLink: 'https://search.google.com/search-console' });
  },
  submitSitemap: async () => wait({ ...INDEX, sitemaps: INDEX.sitemaps.map(s => ({ ...s, lastSubmitted: new Date().toISOString(), isPending: true })) }),
  adsAdvice: async () => wait(ADVICE),
};
