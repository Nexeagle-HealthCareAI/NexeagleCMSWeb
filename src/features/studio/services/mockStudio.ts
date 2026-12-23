import type { Brand, ChannelWay, PieceSave, PlanFields, PostedItem, QuestionKind, StudioAnswer, StudioDetail, StudioList, StudioPiece, StudioQuestion } from '../types';
import type { StudioService } from './studioService';

// Example data for VITE_BRAND_MOCK and the tests. Every question, number and answer is made up. The checks follow
// the API's StudioRules closely enough to review the screens; the API's are the ones that count.

const pause = () => new Promise(r => setTimeout(r, 40));
const now = () => new Date().toISOString();
const fail = (message: string) => Object.assign(new Error(message), { response: { data: { message } } });

export const CHANNELS: { id: string; label: string; way: ChannelWay; max: number; titleMax: number; hint: string; only?: Brand }[] = [
  { id: 'facebook', label: 'Facebook', way: 'compose', max: 3000, titleMax: 0, hint: 'A short post: the answer in plain words, then the link. Goes to Social → Compose for a picture and approval.' },
  { id: 'instagram', label: 'Instagram', way: 'compose', max: 2200, titleMax: 0, hint: 'A caption for a picture or reel: the answer in a few lines, up to 30 hashtags. Links in captions are not clickable: say "link in bio".' },
  { id: 'gbp', label: 'Google Business Profile', way: 'google', max: 1500, titleMax: 0, hint: 'A short update for the Google listing, with a Book or Learn more button to the page. No phone numbers in the text (Google rejects them).' },
  { id: 'reddit', label: 'Reddit', way: 'copy', max: 4000, titleMax: 300, hint: 'A helpful post for a local or health subreddit: a clear title, the answer, no sales talk. Posted by hand.' },
  { id: 'quora', label: 'Quora', way: 'copy', max: 4000, titleMax: 0, hint: 'An answer to the same question on Quora, in the first person of the team. Posted by hand.' },
  { id: 'linkedin', label: 'LinkedIn', way: 'copy', max: 3000, titleMax: 0, hint: 'A professional post: what was asked, the answer, why it matters. Posted by hand.' },
  { id: 'substack', label: 'Substack', way: 'copy', max: 4000, titleMax: 200, hint: 'A short article: a title and the answer with a little more depth. Posted by hand.' },
  { id: 'youtube', label: 'YouTube Short', way: 'copy', max: 1000, titleMax: 100, hint: 'A script of about 60 seconds (around 150 words) with a title, to be recorded. Posted by hand.' },
  { id: 'googleads', label: 'Google Ads', way: 'copy', max: 400, titleMax: 0, hint: 'Three headlines of up to 30 characters and two descriptions of up to 90, for an ad a person sets up. Nothing is spent from here.' },
  { id: 'x', label: 'X', way: 'copy', max: 1700, titleMax: 0, hint: 'One post of up to 280 characters, or a thread of up to 6: put a line with --- between posts. Posted by hand.', only: 'nexeagle' },
  { id: 'wachannel', label: 'WhatsApp Channel', way: 'copy', max: 1000, titleMax: 0, hint: 'An update for the WhatsApp Channel, up to 1,000 characters, with no link in the first line. Posted by hand.', only: 'nexeagle' },
  { id: 'ytvideo', label: 'YouTube video', way: 'copy', max: 4000, titleMax: 100, hint: 'A longer video: a title of up to 100 characters, the description (up to 4,000 here) and up to 15 tags, recorded from the answer. Posted by hand.', only: 'nexeagle' },
  { id: 'reel', label: 'Instagram Reel script', way: 'copy', max: 1200, titleMax: 100, hint: 'A Reel to record: the hook said in the first 3 seconds as the title, then 3 to 5 beats, one a line, and a caption of up to 2,200 characters. Posted by hand.', only: 'nexeagle' },
];

const channelsFor = (brand: Brand) => CHANNELS.filter(c => !c.only || c.only === brand);

/** X: the posts of a thread, split at lines of ---. */
export const threadPosts = (body: string) => body.split(/^\s*-{3,}\s*$/m).map(t => t.trim()).filter(Boolean);
export const beats = (body: string) => body.split('\n').map(t => t.trim()).filter(Boolean);

const PROMISE = /\b(guarantee[ds]?|permanent(ly)? cure|no side effects?|cheapest|number\s?1|miracle|pakka ilaj|risk[- ]free)\b|100\s?%/i;
const DOSE = /\b\d+(\.\d+)?\s?(mg|mcg|ml|iu|units?)\b/i;
const PHONE = /\b[6-9]\d{4}[\s-]?\d{5}\b/;

const common = (t: string, health: boolean, must: string[], should: string[]) => {
  const p = t.match(PROMISE);
  if (p) must.push(`Remove "${p[0]}": no promises or claims of being the best.`);
  else { const s = t.match(/\b(best|cures?|cured)\b/i); if (s) should.push(`Check "${s[0]}": it must not read as a claim or a promise.`); }
  const d = health ? t.match(DOSE) : null;
  if (d) must.push(`Remove "${d[0]}": doses are for a doctor to decide.`);
};

export const checkAnswer = (body: string, health: boolean) => {
  const must: string[] = [];
  const should: string[] = [];
  const t = body.trim();
  if (t.length < 80) must.push('Write the answer: at least a few sentences.');
  if (t.length > 4000) must.push('The answer can be at most 4,000 characters.');
  common(t, health, must, should);
  if (health && !/\bdoctor\b/i.test(t)) should.push('Say when to see a doctor.');
  return { must, should };
};

export const checkPiece = (channel: string, x: PieceSave, health: boolean) => {
  const must: string[] = [];
  const should: string[] = [];
  const c = CHANNELS.find(ch => ch.id === channel)!;
  if (channel === 'googleads') {
    const h = x.headlines.map(s => s.trim()).filter(Boolean);
    const ds = x.descriptions.map(s => s.trim()).filter(Boolean);
    if (h.length < 3) must.push('Write three headlines.');
    if (ds.length < 2) must.push('Write two descriptions.');
    h.filter(s => s.length > 30).forEach(s => must.push(`Headline "${s}" is ${s.length} characters; Google allows 30.`));
    ds.filter(s => s.length > 90).forEach(s => must.push(`A description is ${s.length} characters; Google allows 90.`));
    common([...h, ...ds].join(' '), health, must, should);
    return { must, should };
  }
  const body = x.body.trim();
  if (!body) must.push('Write the post.');
  if (body.length > c.max) must.push(`${c.label} takes at most ${c.max.toLocaleString('en-IN')} characters here; this is ${body.length.toLocaleString('en-IN')}.`);
  if (c.titleMax > 0) {
    const t = (x.title ?? '').trim();
    if (!t) must.push('Give it a title.');
    if (t.length > c.titleMax) must.push(`The title can be at most ${c.titleMax} characters.`);
  }
  common(`${body} ${x.title ?? ''}`, health, must, should);
  if (channel === 'gbp' && PHONE.test(body)) must.push('Take the phone number out: Google rejects posts with phone numbers (the listing shows it already).');
  if (channel === 'instagram' && /https?:\/\//i.test(body)) should.push('Links in Instagram captions are not clickable: say "link in bio".');
  if (channel === 'x') {
    const posts = threadPosts(body);
    if (posts.length > 6) must.push(`A thread here is at most 6 posts; this has ${posts.length}.`);
    posts.forEach((t, i) => {
      if (t.length > 280) must.push(posts.length === 1 ? `An X post is at most 280 characters; this is ${t.length}. Split it into a thread with ---.` : `Post ${i + 1} of the thread is ${t.length} characters; X allows 280.`);
    });
  }
  if (channel === 'wachannel' && /https?:\/\//i.test(body.split('\n')[0] ?? '')) must.push('Move the link out of the first line: the channel preview should read as a message.');
  if (channel === 'ytvideo') {
    const tags = (x.tags ?? []).map(t => t.trim().replace(/^#/, '')).filter(Boolean);
    if (tags.length > 15) must.push(`YouTube takes up to 15 tags here; this has ${tags.length}.`);
    if (tags.join(',').length > 500) must.push('The tags together can be at most 500 characters.');
    if (tags.length === 0) should.push('Add a few tags people would search for.');
  }
  if (channel === 'reel') {
    const n = beats(body).length;
    if (n < 3 || n > 5) should.push(`A Reel works best with 3 to 5 beats; this has ${n}.`);
    const cap = (x.caption ?? '').trim();
    if (!cap) must.push('Write the caption.');
    if (cap.length > 2200) must.push(`The caption can be at most 2,200 characters; this is ${cap.length.toLocaleString('en-IN')}.`);
    if (/https?:\/\//i.test(cap)) should.push('Links in Instagram captions are not clickable: say "link in bio".');
    common(cap, health, must, should);
  }
  return { must, should };
};

const HEALTH = [
  'General information only: no diagnosis, no medicine names with doses, no promises of a cure.',
  'Say plainly when to see a doctor, and that an emergency needs a hospital at once.',
  'Write in simple words; Hinglish is fine where the search was Hinglish.',
  'Name where the facts come from (the Health Wiki article, or WHO, ICMR, NHS, or a medical body) in the sources box.',
  'Link to the Doctor Dekho page for the town or the speciality; never name or rank doctors.',
];
const PRODUCT = [
  'Only facts that are on nexeagle.com or that the team gave: no invented features, numbers or customers.',
  'No prices unless the team has published them.',
  'No claims of being the best or the cheapest.',
];

interface Row {
  q: StudioQuestion;
  link: string | null;
  related: { text: string; searches?: number | null }[];
  answer: StudioAnswer | null;
  pieces: Record<string, StudioPiece>;
}

const question = (id: string, brand: Brand, text: string, searches: number | null, asked: number, isHealth: boolean, sources: string[], kind: QuestionKind = 'question', plan: PlanFields = {}): StudioQuestion => ({
  questionId: id, brand, question: text, language: 'en', isHealth, sources, searches, asked, kind, ...plan,
  seriesName: SERIES.find(x => x.seriesId === plan.seriesId)?.name ?? null,
  score: Math.round((searches ?? 0) / 5 + asked * 20), status: 'New', pieces: 0, posted: 0, updatedAt: now(),
});

export const SERIES = [
  { seriesId: 's1', name: 'A day with Vita' }, { seriesId: 's2', name: 'Your specialty, simplified' },
  { seriesId: 's3', name: 'The 1,000 counter' }, { seriesId: 's4', name: 'Ask Tasquil' },
];

const monday = (d?: string | null) => {
  if (!d) return null;
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
};

const seed = (): Row[] => [
  { q: question('q1', 'doctordekho', 'Kidney stone ka ilaj kya hai?', 1900, 6, true, ['search', 'enquiries']), link: 'https://doctordekho.nexeagle.com/purnia/urologist', related: [{ text: 'kidney stone treatment purnia', searches: 320 }, { text: 'pathri ka ilaj', searches: 880 }], answer: null, pieces: {} },
  { q: question('q2', 'doctordekho', 'What are the early signs of dengue?', 2400, 3, true, ['search', 'enquiries']), link: 'https://doctordekho.nexeagle.com/purnia/general-physician', related: [{ text: 'dengue symptoms in hindi', searches: 1300 }], answer: null, pieces: {} },
  { q: question('q3', 'doctordekho', 'How to book a doctor appointment in Kishanganj?', 260, 9, false, ['search', 'enquiries']), link: 'https://doctordekho.nexeagle.com/kishanganj', related: [], answer: null, pieces: {} },
  { q: question('q4', 'doctordekho', 'Typhoid me kya khana chahiye?', 720, 0, true, ['search']), link: null, related: [], answer: null, pieces: {} },
  { q: question('q5', 'nexeagle', 'What is a hospital management system?', 1600, 1, false, ['search']), link: 'https://nexeagle.com', related: [{ text: 'hospital software india', searches: 590 }], answer: null, pieces: {} },
  { q: question('q6', 'nexeagle', 'Is 1HMS really free for a year? What happens after?', null, 0, false, ['team'], 'idea', { pillar: 'doctors', voice: 'founder', weekStart: '2027-01-11' }), link: 'https://nexeagle.com', related: [], answer: null, pieces: {} },
];

// One question already waiting for review, so the review card shows.
const prime = (list: Row[]) => {
  list[1].answer = {
    body: 'Dengue often starts with a sudden high fever, a bad headache, pain behind the eyes, body and joint pain, and sometimes a rash (example). ' +
      'See a doctor the same day if you have these after mosquito bites, and go to a hospital at once for bleeding gums, vomiting or severe tummy pain (example).',
    sourcesText: 'WHO dengue fact sheet; Health Wiki: Dengue (example)', status: 'Review', writtenBy: 'Asha (example) (via Claude)', updatedAt: now(), must: [], should: [],
  };
  list[1].q.status = 'Review';
  return list;
};

let rows: Row[] = prime(seed());

/** For the tests: start again from the example data. */
export const resetMockStudio = () => { rows = prime(seed()); };

const find = (id: string) => {
  const r = rows.find(x => x.q.questionId === id);
  if (!r) throw fail('This question does not exist.');
  return r;
};

const refreshCounts = (r: Row) => {
  const list = Object.values(r.pieces);
  r.q.pieces = list.filter(p => p.status !== 'Skipped').length;
  r.q.posted = list.filter(p => p.status === 'Posted' || p.status === 'InCompose').length;
};

const detail = (r: Row): StudioDetail => {
  refreshCounts(r);
  const health = r.q.isHealth;
  const answer = r.answer ? { ...r.answer, ...checkAnswer(r.answer.body, health) } : null;
  if (answer && health && !answer.sourcesText) answer.should = [...answer.should, 'Name where the facts come from.'];
  return {
    question: { ...r.q }, link: r.link, related: r.related, guidance: health ? HEALTH : PRODUCT, answer,
    pieces: channelsFor(r.q.brand).map(c => {
      const p = r.pieces[c.id];
      const base: StudioPiece = p ?? { channel: c.id, label: c.label, way: c.way, max: c.max, titleMax: c.titleMax, hint: c.hint, body: '', headlines: [], descriptions: [], tags: [], status: 'None', must: [], should: [] };
      return p ? { ...base, ...checkPiece(c.id, base, health) } : base;
    }),
    canApprove: true, canPost: true,
  };
};

const done = (r: Row) => {
  const list = Object.values(r.pieces);
  const out = list.some(p => p.status === 'Posted' || p.status === 'InCompose') && list.every(p => ['Posted', 'InCompose', 'Skipped'].includes(p.status));
  if (out && r.q.status === 'Approved') r.q.status = 'Done';
  else if (!out && r.q.status === 'Done') r.q.status = 'Approved';
};

const forSend = (r: Row, channel: string) => {
  if (r.answer?.status !== 'Approved') throw fail('Approve the answer first.');
  const p = r.pieces[channel];
  if (!p) throw fail('Write this post first.');
  const c = checkPiece(channel, p, r.q.isHealth);
  if (c.must.length) throw fail(c.must[0]);
  return p;
};

export const mockStudio: StudioService = {
  questions: async (brand, status, search) => {
    await pause();
    const all = rows.filter(r => r.q.brand === brand).map(r => (refreshCounts(r), r.q));
    const counts: Record<string, number> = {};
    for (const s of ['New', 'Writing', 'Review', 'Approved', 'Done', 'Skipped']) counts[s] = all.filter(q => q.status === s).length;
    let items = status === 'all' ? all : status === 'open' || !status ? all.filter(q => q.status !== 'Done' && q.status !== 'Skipped') : all.filter(q => q.status === status);
    if (search) items = items.filter(q => q.question.toLowerCase().includes(search.toLowerCase()));
    items = [...items].sort((a, b) => Number(b.status === 'Review') - Number(a.status === 'Review') || b.score - a.score);
    return { items: items.map(q => ({ ...q })), counts, refreshedAt: now() } satisfies StudioList;
  },
  question: async id => { await pause(); return detail(find(id)); },
  add: async (brand, text, kind = 'question', plan = {}) => {
    await pause();
    const t = text.trim().replace(/\s+/g, ' ');
    if (t.length < 8) throw fail(kind === 'idea' ? 'Write the idea.' : 'Write the question.');
    const shown = kind === 'idea' ? t[0].toUpperCase() + t.slice(1) : t[0].toUpperCase() + t.slice(1).replace(/[.!?]*$/, '') + '?';
    const q = question(`q${rows.length + 1}`, brand, shown, null, 0, brand === 'doctordekho' && kind === 'question', ['team'], kind, { ...plan, weekStart: monday(plan.weekStart) });
    rows.push({ q, link: null, related: [], answer: null, pieces: {} });
    return { ...q };
  },
  savePlan: async (id, plan) => {
    await pause();
    const r = find(id);
    Object.assign(r.q, { pillar: plan.pillar || null, voice: plan.voice || null, seriesId: plan.seriesId || null, weekStart: monday(plan.weekStart) });
    r.q.seriesName = SERIES.find(x => x.seriesId === r.q.seriesId)?.name ?? null;
    return detail(r);
  },
  toPlanner: async id => {
    await pause();
    const r = find(id);
    const had = Boolean(r.q.contentId);
    r.q.contentId = r.q.contentId ?? `content-${id}`;
    return { detail: detail(r), message: had ? 'Updated in the Content Planner.' : 'Added to the Content Planner.' };
  },
  series: async () => { await pause(); return SERIES; },
  skip: async id => { await pause(); const r = find(id); r.q.status = 'Skipped'; return { ...r.q }; },
  restore: async id => { await pause(); const r = find(id); r.q.status = r.answer ? 'Writing' : 'New'; return { ...r.q }; },
  saveAnswer: async (id, body, sourcesText, submit) => {
    await pause();
    const r = find(id);
    const c = checkAnswer(body, r.q.isHealth);
    if (submit && c.must.length) throw fail(c.must[0]);
    const changed = !r.answer || r.answer.body !== body.trim() || (r.answer.sourcesText ?? '') !== sourcesText.trim();
    r.answer = {
      body: body.trim(), sourcesText: sourcesText.trim() || null, writtenBy: 'You (example)', updatedAt: now(), must: [], should: [],
      status: submit ? 'Review' : changed || r.answer?.status !== 'Review' ? 'Draft' : 'Review',
      reviewNote: submit ? null : r.answer?.reviewNote,
    };
    r.q.status = r.answer.status === 'Review' ? 'Review' : 'Writing';
    return detail(r);
  },
  review: async (id, approve, note) => {
    await pause();
    const r = find(id);
    if (r.answer?.status !== 'Review') throw fail('This answer is not waiting for review.');
    if (approve) {
      r.answer = { ...r.answer, status: 'Approved', approvedBy: 'You (example)', approvedAt: now(), reviewNote: null };
      r.q.status = 'Approved';
    } else {
      if (!note?.trim()) throw fail('Say what to change.');
      r.answer = { ...r.answer, status: 'SentBack', reviewNote: note.trim() };
      r.q.status = 'Writing';
    }
    return detail(r);
  },
  savePiece: async (id, channel, save) => {
    await pause();
    const r = find(id);
    const c = CHANNELS.find(x => x.id === channel)!;
    const old = r.pieces[channel];
    if (old?.status === 'Posted') throw fail(`This is posted on ${c.label}; change it there.`);
    r.pieces[channel] = {
      ...(old ?? { channel, label: c.label, way: c.way, max: c.max, titleMax: c.titleMax, hint: c.hint, tags: [], must: [], should: [] }),
      pieceId: old?.pieceId ?? `${id}-${channel}`,
      title: c.titleMax ? save.title?.trim() || null : null,
      body: channel === 'googleads' ? [...save.headlines, ...save.descriptions].map(s => s.trim()).filter(Boolean).join('\n') : save.body.trim(),
      headlines: channel === 'googleads' ? save.headlines.map(s => s.trim()) : [],
      descriptions: channel === 'googleads' ? save.descriptions.map(s => s.trim()) : [],
      tags: channel === 'ytvideo' ? (save.tags ?? []).map(s => s.trim().replace(/^#/, '')).filter(Boolean) : [],
      caption: channel === 'reel' ? save.caption?.trim() || null : null,
      status: old && old.status !== 'Skipped' && old.status !== 'Failed' ? old.status : 'Draft',
      writtenBy: 'You (example)',
    };
    if (r.q.status === 'New') r.q.status = 'Writing';
    return detail(r);
  },
  send: async (id, channel) => {
    await pause();
    const r = find(id);
    const p = forSend(r, channel);
    if (channel === 'gbp') {
      Object.assign(p, { status: 'Posted', postedAt: now(), postedBy: 'You (example)', postedUrl: 'https://example.test/google-post' });
      done(r);
      return { detail: detail(r), message: 'Posted on Google.' };
    }
    for (const k of ['facebook', 'instagram']) {
      const x = r.pieces[k];
      if (x && (k === channel || x.status === 'InCompose')) Object.assign(x, { status: 'InCompose', socialDraftId: `draft-${id}` });
    }
    done(r);
    return {
      detail: detail(r),
      message: r.pieces.instagram?.status === 'InCompose' ? 'In Social → Compose: add the picture and send it for approval there.' : 'In Social → Compose: check it and send it for approval there.',
    };
  },
  markPosted: async (id, channel, url) => {
    await pause();
    const r = find(id);
    if (url && !/^https:\/\//.test(url)) throw fail('Paste the post\'s link (https://…).');
    const p = forSend(r, channel);
    Object.assign(p, { status: 'Posted', postedUrl: url || null, postedAt: now(), postedBy: 'You (example)' });
    done(r);
    return detail(r);
  },
  skipPiece: async (id, channel) => {
    await pause();
    const r = find(id);
    const c = CHANNELS.find(x => x.id === channel)!;
    r.pieces[channel] = { ...(r.pieces[channel] ?? { channel, label: c.label, way: c.way, max: c.max, titleMax: c.titleMax, hint: c.hint, body: '', headlines: [], descriptions: [], tags: [], must: [], should: [] }), status: 'Skipped' };
    done(r);
    return detail(r);
  },
  posted: async brand => {
    await pause();
    return rows.filter(r => r.q.brand === brand).flatMap(r => Object.values(r.pieces)
      .filter(p => ['Posted', 'InCompose', 'Failed'].includes(p.status))
      .map((p): PostedItem => ({ questionId: r.q.questionId, question: r.q.question, brand, channel: p.channel, label: p.label, status: p.status, postedUrl: p.postedUrl, postedAt: p.postedAt ?? now(), postedBy: p.postedBy, error: p.error })));
  },
  refresh: async () => { await pause(); return 'Up to date.'; },
};
