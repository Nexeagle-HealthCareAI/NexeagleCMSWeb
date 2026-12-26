import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertCircle, ArrowLeft, Bot, CalendarDays, Check, CheckCircle2, Copy, ExternalLink, EyeOff, HeartPulse, Lightbulb, MessageCircleQuestion, PenSquare, Plus, RefreshCw, Search, Send, Undo2, X,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { BRAND_MOCK, BRAND_WRITE } from './access';
import { studioError, studioService } from './services/studioService';
import type { Brand, PieceSave, PlanFields, PostedItem, QuestionKind, QuestionStatus, SeriesOption, StudioDetail, StudioList, StudioPiece, StudioQuestion } from './types';
import { PILLARS, VOICES, pillarOf, voiceLabel, weekLabel } from '../contentPlanner/plannerRules';
import { KEYWORDS_EDIT } from '../keywords/access';
import './studio.css';

// Marketing → Brand Studio: the questions people search for and ask, one answer each (checked, then approved by a
// doctor or editor for health and a manager for the rest), and that answer written for every channel. The API finds
// the questions and does the checks and posting (BrandStudioService); Claude can write drafts through the connector.

const BRANDS: { id: Brand; label: string }[] = [{ id: 'doctordekho', label: 'Doctor Dekho' }, { id: 'nexeagle', label: 'NexEagle' }];

type Tab = 'write' | 'review' | 'post' | 'done' | 'skipped';
const TABS: { id: Tab; label: string; statuses: QuestionStatus[] }[] = [
  { id: 'write', label: 'To write', statuses: ['New', 'Writing'] },
  { id: 'review', label: 'To review', statuses: ['Review'] },
  { id: 'post', label: 'To post', statuses: ['Approved'] },
  { id: 'done', label: 'Posted', statuses: ['Done'] },
  { id: 'skipped', label: 'Skipped', statuses: ['Skipped'] },
];

const n = (v?: number | null) => (v ?? 0).toLocaleString('en-IN');
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

const STATUS_WORD: Record<string, string> = {
  New: 'Not started', Writing: 'Being written', Review: 'Waiting for review', Approved: 'Approved, to post', Done: 'Posted', Skipped: 'Skipped',
  Draft: 'Draft', SentBack: 'Sent back', InCompose: 'In Compose', Posted: 'Posted', Failed: 'Failed', None: 'Not written',
};

const copy = async (text: string, what = 'Copied.') => {
  try { await navigator.clipboard.writeText(text); toast.success(what); } catch { toast.error('Could not copy; select the text and copy it.'); }
};

function Checks({ must, should }: { must: string[]; should: string[] }) {
  if (must.length === 0 && should.length === 0) return null;
  return (
    <ul className="bs-checks">
      {must.map(m => <li key={m} className="bs-must"><AlertCircle size={14} /> {m}</li>)}
      {should.map(m => <li key={m} className="bs-should"><AlertCircle size={14} /> {m}</li>)}
    </ul>
  );
}

function Chips({ q }: { q: StudioQuestion }) {
  const idea = q.kind === 'idea';
  const pillar = pillarOf(q.pillar);
  return (
    <span className="bs-chips">
      {idea && <span className="bs-chip bs-idea"><Lightbulb size={12} /> Idea</span>}
      {q.isHealth && <span className="bs-chip bs-health"><HeartPulse size={12} /> Health</span>}
      {pillar && <span className="bs-chip" style={{ background: pillar.tint, color: pillar.color }}>{pillar.label}</span>}
      {q.seriesName && <span className="bs-chip">{q.seriesName}</span>}
      {q.weekStart && <span className="bs-chip"><CalendarDays size={12} /> {weekLabel(q.weekStart)}</span>}
      {(!idea || q.searches != null) && <span className="bs-chip">{q.searches == null ? 'Searches not known' : `${n(q.searches)} searches a month`}</span>}
      {q.asked > 0 && <span className="bs-chip bs-asked"><MessageCircleQuestion size={12} /> Asked {q.asked} {q.asked === 1 ? 'time' : 'times'} in 30 days</span>}
      {q.pieces > 0 && <span className="bs-chip">{q.posted}/{q.pieces} posts out</span>}
    </span>
  );
}

// ── Pillar, series, voice and week (the Content Planner's values) ──────────

const EMPTY_PLAN: PlanFields = { pillar: null, seriesId: null, voice: null, weekStart: null };

function PlanPicker({ plan, set, series, disabled }: { plan: PlanFields; set: (p: PlanFields) => void; series: SeriesOption[]; disabled?: boolean }) {
  const v = (x?: string | null) => x ?? '';
  const or = (x: string) => x || null;
  return (
    <div className="bs-plan">
      <label className="bs-field"><span className="bs-label">Pillar</span>
        <select value={v(plan.pillar)} onChange={e => set({ ...plan, pillar: or(e.target.value) })} disabled={disabled}>
          <option value="">No pillar yet</option>
          {PILLARS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>
      <label className="bs-field"><span className="bs-label">Series</span>
        <select value={v(plan.seriesId)} onChange={e => set({ ...plan, seriesId: or(e.target.value) })} disabled={disabled}>
          <option value="">None</option>
          {series.map(x => <option key={x.seriesId} value={x.seriesId}>{x.name}</option>)}
        </select>
      </label>
      <label className="bs-field"><span className="bs-label">Voice</span>
        <select value={v(plan.voice)} onChange={e => set({ ...plan, voice: or(e.target.value) })} disabled={disabled}>
          <option value="">Not set</option>
          {VOICES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <label className="bs-field"><span className="bs-label">Week of</span>
        <input type="date" value={v(plan.weekStart)} onChange={e => set({ ...plan, weekStart: or(e.target.value) })} disabled={disabled} />
      </label>
    </div>
  );
}

const useSeries = (on: boolean) => {
  const [series, setSeries] = useState<SeriesOption[]>([]);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    studioService.series().then(x => { if (live) setSeries(x); }).catch(() => undefined);
    return () => { live = false; };
  }, [on]);
  return series;
};

type Show = 'all' | 'idea' | 'question';

// ── The question bank ──────────────────────────────────────────────────────

function Bank({ brand, canWrite, open }: { brand: Brand; canWrite: boolean; open: (id: string) => void }) {
  const [list, setList] = useState<StudioList | null>(null);
  const [posted, setPosted] = useState<PostedItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('write');
  const [search, setSearch] = useState('');
  // Leads → Asked opens Brand Studio with ?add=<a question hospitals asked> to answer it once.
  const [adding, setAdding] = useState(() => new URLSearchParams(window.location.search).get('add') ?? '');
  const [kind, setKind] = useState<QuestionKind>(brand === 'nexeagle' ? 'idea' : 'question');
  const [plan, setPlan] = useState<PlanFields>(EMPTY_PLAN);
  const [show, setShow] = useState<Show>('all');
  const [busy, setBusy] = useState(false);
  const playbook = brand === 'nexeagle';
  const series = useSeries(playbook && canWrite);

  const load = useCallback(async () => {
    try {
      const [l, p] = await Promise.all([studioService.questions(brand, 'all'), studioService.posted(brand)]);
      setList(l);
      setPosted(p);
      setError(null);
    } catch (e) {
      setError(studioError(e));
    }
  }, [brand]);

  useEffect(() => {
    let live = true;
    Promise.all([studioService.questions(brand, 'all'), studioService.posted(brand)])
      .then(([l, p]) => { if (live) { setList(l); setPosted(p); setError(null); } })
      .catch(e => { if (live) setError(studioError(e)); });
    return () => { live = false; };
  }, [brand]);

  const count = (t: Tab) => TABS.find(x => x.id === t)!.statuses.reduce((s, k) => s + (list?.counts[k] ?? 0), 0);
  const shown = (list?.items ?? [])
    .filter(q => TABS.find(x => x.id === tab)!.statuses.includes(q.status))
    .filter(q => show === 'all' || q.kind === show)
    .filter(q => !search.trim() || q.question.toLowerCase().includes(search.trim().toLowerCase()));

  const add = async () => {
    if (!adding.trim()) return;
    setBusy(true);
    try {
      const q = await studioService.add(brand, adding, kind, kind === 'idea' ? plan : {});
      setAdding('');
      setPlan(EMPTY_PLAN);
      toast.success(kind === 'idea' ? 'Idea added to the bank.' : 'Added to the bank.');
      open(q.questionId);
    } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
  };

  const skip = async (q: StudioQuestion, back: boolean) => {
    try {
      if (back) await studioService.restore(q.questionId); else await studioService.skip(q.questionId);
      toast.success(back ? 'Back in the list.' : 'Skipped.');
      await load();
    } catch (e) { toast.error(studioError(e)); }
  };

  const refresh = async () => {
    setBusy(true);
    try { toast.success(await studioService.refresh()); await load(); } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
  };

  const action = (q: StudioQuestion) => (q.status === 'Review' ? 'Review' : q.status === 'Approved' ? 'Post' : q.status === 'Done' ? 'Open' : 'Write');

  return (
    <>
      <div className="bs-tools">
        <div className="bs-tabs" role="tablist" aria-label="Questions">
          {TABS.map(t => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={`bs-tab${tab === t.id ? ' on' : ''}`} onClick={() => setTab(t.id)}>
              {t.label} {list && <span className={`bs-n${t.id === 'review' && count(t.id) > 0 ? ' hot' : ''}`}>{count(t.id)}</span>}
            </button>
          ))}
        </div>
        {playbook && (
          <div className="bs-show" role="group" aria-label="Show">
            {([['all', 'All'], ['idea', 'Ideas'], ['question', 'Questions']] as [Show, string][]).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={show === id} className={`bs-show-b${show === id ? ' on' : ''}`} onClick={() => setShow(id)}>{label}</button>
            ))}
          </div>
        )}
        <label className="bs-search"><Search size={15} /><input aria-label="Find a question" placeholder="Find a question" value={search} onChange={e => setSearch(e.target.value)} /></label>
        {canWrite && <button className="hw-btn" onClick={refresh} disabled={busy} title="Look for new questions in the searches and enquiries now (it also runs every 12 hours)"><RefreshCw size={14} /> Find new questions</button>}
      </div>

      {canWrite && (
        <form className={`bs-add${playbook ? ' bs-add-plan' : ''}`} onSubmit={e => { e.preventDefault(); void add(); }}>
          <div className="bs-add-line">
            {playbook ? (
              <div className="bs-kind" role="radiogroup" aria-label="Add a">
                {(['question', 'idea'] as QuestionKind[]).map(k => (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} className={`bs-kind-b${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>
                    {k === 'idea' ? 'Idea' : 'Question'}
                  </button>
                ))}
              </div>
            ) : <Plus size={16} />}
            <input aria-label={kind === 'idea' ? 'Add an idea for a post' : 'Add a question people ask'} value={adding} onChange={e => setAdding(e.target.value)} maxLength={300}
              placeholder={kind === 'idea' ? 'An idea for a post, e.g. "Why we built one agent, not five products"' : 'Add a question people ask, e.g. a question patients keep asking at the desk'} />
            <button className="hw-btn hw-btn-primary" disabled={busy || adding.trim().length < 8}>Add</button>
          </div>
          {playbook && kind === 'idea' && <PlanPicker plan={plan} set={setPlan} series={series} />}
        </form>
      )}

      {error && <p className="bs-error"><AlertCircle size={15} /> {error}</p>}
      {!list && !error && <p className="hw-muted">Loading the questions…</p>}

      {list && tab !== 'done' && shown.length === 0 && (
        <div className="bs-empty">
          {show !== 'all' ? `Nothing here among the ${show === 'idea' ? 'ideas' : 'questions'}.`
            : tab === 'write' ? 'Nothing to write. New questions come from Keywords and the enquiry inboxes every 12 hours; add one above any time.'
            : tab === 'review' ? 'Nothing waiting for review.' : tab === 'post' ? 'Nothing approved and waiting to be posted.' : 'Nothing skipped.'}
        </div>
      )}

      {list && shown.length > 0 && (
        <ul className="bs-list">
          {shown.map(q => (
            <li key={q.questionId} className="bs-row">
              <button className="bs-q" onClick={() => open(q.questionId)}>
                <span className="bs-q-text">{q.question}</span>
                <Chips q={q} />
              </button>
              <span className={`bs-pill bs-${q.status.toLowerCase()}`}>{STATUS_WORD[q.status]}</span>
              <button className={`hw-btn${action(q) !== 'Open' ? ' hw-btn-primary' : ''}`} onClick={() => open(q.questionId)}>{action(q)}</button>
              {canWrite && q.status !== 'Done' && q.status !== 'Approved' && (
                q.status === 'Skipped'
                  ? <button className="bs-icon" aria-label={`Bring back: ${q.question}`} title="Bring back" onClick={() => skip(q, true)}><Undo2 size={15} /></button>
                  : <button className="bs-icon" aria-label={`Skip: ${q.question}`} title="Not worth answering" onClick={() => skip(q, false)}><EyeOff size={15} /></button>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === 'done' && (
        <section aria-label="Posted">
          {posted.length === 0 ? <div className="bs-empty">Nothing posted yet.</div> : (
            <ul className="bs-list">
              {posted.map(p => (
                <li key={`${p.questionId}-${p.channel}`} className="bs-row">
                  <button className="bs-q" onClick={() => open(p.questionId)}>
                    <span className="bs-q-text">{p.question}</span>
                    <span className="bs-chips"><span className="bs-chip">{p.label}</span><span className="hw-muted">{when(p.postedAt)}{p.postedBy ? ` · ${p.postedBy}` : ''}</span></span>
                  </button>
                  <span className={`bs-pill bs-${p.status.toLowerCase()}`}>{STATUS_WORD[p.status]}</span>
                  {p.postedUrl ? <a className="hw-btn" href={p.postedUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open</a> : <span />}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

/** A card starts again from the saved post only when its own saved post changes, so unsaved text in other cards stays. */
const pieceKey = (p: StudioPiece) =>
  [p.channel, p.status, p.title ?? '', p.body, p.headlines.join('\u0001'), p.descriptions.join('\u0001'), (p.tags ?? []).join('\u0001'), p.caption ?? ''].join('\u0002');

const tagList = (text: string) => text.split(/[\n,]/).map(t => t.trim().replace(/^#/, '')).filter(Boolean);

/** A first draft of each channel from the answer; the writer edits it. */
const fromAnswer = (channel: string, answer: string, link: string | null | undefined, max: number) => {
  const sentences = answer.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g)?.map(x => x.trim()).filter(Boolean) ?? [];
  if (channel === 'x') {
    const posts: string[] = [];
    for (const t of sentences) {
      const last = posts[posts.length - 1];
      if (last && `${last} ${t}`.length <= 270) posts[posts.length - 1] = `${last} ${t}`;
      else if (posts.length < 6) posts.push(t.slice(0, 280));
    }
    if (link && posts.length) posts[posts.length - 1] = `${posts[posts.length - 1]}\n${link}`.slice(0, 280);
    return posts.join('\n---\n');
  }
  if (channel === 'reel') return sentences.slice(0, 5).join('\n');
  if (channel === 'wachannel') return (link ? `${answer}\n\n${link}` : answer).slice(0, max);
  const withLink = link ? `${answer}\n\n${channel === 'instagram' ? 'Link in bio.' : link}` : answer;
  return withLink.slice(0, max);
};

const BODY_LABEL: Record<string, string> = { youtube: 'Script', ytvideo: 'Description', reel: 'Beats, one a line', x: 'Post (--- between thread posts)' };
const TITLE_LABEL: Record<string, string> = { reel: 'Hook (the first 3 seconds)' };

// ── One channel's post ─────────────────────────────────────────────────────

function PieceCard({ q, p, answerBody, link, approved, canWrite, canPost, onChange }: {
  q: StudioQuestion; p: StudioPiece; answerBody: string; link?: string | null; approved: boolean; canWrite: boolean; canPost: boolean; onChange: (d: StudioDetail) => void;
}) {
  const [title, setTitle] = useState(p.title ?? '');
  const [body, setBody] = useState(p.body);
  const [heads, setHeads] = useState<string[]>(() => [0, 1, 2].map(i => p.headlines[i] ?? ''));
  const [descs, setDescs] = useState<string[]>(() => [0, 1].map(i => p.descriptions[i] ?? ''));
  const [tags, setTags] = useState((p.tags ?? []).join(', '));
  const [caption, setCaption] = useState(p.caption ?? '');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const ads = p.channel === 'googleads';
  const posted = p.status === 'Posted';
  const yt = p.channel === 'ytvideo';
  const reel = p.channel === 'reel';
  const save: PieceSave = { title, body, headlines: heads, descriptions: descs, tags: yt ? tagList(tags) : [], caption: reel ? caption : null };
  const extraDirty = (yt && tagList(tags).join(',') !== (p.tags ?? []).join(',')) || (reel && caption.trim() !== (p.caption ?? ''));
  const dirty = extraDirty || ads
    ? JSON.stringify(heads.map(s => s.trim())) !== JSON.stringify([0, 1, 2].map(i => p.headlines[i] ?? ''))
      || JSON.stringify(descs.map(s => s.trim())) !== JSON.stringify([0, 1].map(i => p.descriptions[i] ?? ''))
    : body.trim() !== p.body || (p.titleMax > 0 && title.trim() !== (p.title ?? ''));
  const empty = ads ? heads.every(s => !s.trim()) && descs.every(s => !s.trim()) : !body.trim();

  const run = async (f: () => Promise<StudioDetail>, ok: string) => {
    setBusy(true);
    try { onChange(await f()); toast.success(ok); } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
  };

  const fill = () => {
    setBody(fromAnswer(p.channel, answerBody, link, p.max));
    if (p.titleMax > 0 && !title) setTitle(q.question.slice(0, p.titleMax));
    if (reel && !caption) setCaption(`${answerBody.slice(0, 2000)}\n\nLink in bio.`);
  };

  const way = p.way === 'compose' ? 'Goes to Social → Compose' : p.way === 'google' ? 'Posts to Google' : 'Copy and post by hand';
  const text = ads ? [...heads, ...descs].filter(Boolean).join('\n')
    : [p.titleMax > 0 && title ? title : '', body, yt && tags ? `Tags: ${tagList(tags).join(', ')}` : '', reel && caption ? `Caption:\n${caption}` : ''].filter(Boolean).join('\n\n');

  return (
    <article className={`bs-piece bs-p-${p.status.toLowerCase()}`} aria-label={p.label}>
      <header className="bs-piece-head">
        <strong>{p.label}</strong>
        <span className="bs-way">{way}</span>
        <span className={`bs-pill bs-${p.status.toLowerCase()}`}>{STATUS_WORD[p.status]}</span>
      </header>
      <p className="bs-hint">{p.hint}</p>

      {p.status === 'Skipped' ? (
        <p className="hw-muted bs-small">Not posting here. {canWrite && <button className="bs-link" onClick={() => run(() => studioService.savePiece(q.questionId, p.channel, save), 'Back in.')}>Write it after all</button>}</p>
      ) : (
        <>
          {p.titleMax > 0 && (
            <label className="bs-field">
              <span className="bs-label">{TITLE_LABEL[p.channel] ?? 'Title'} <span className={`bs-count${title.length > p.titleMax ? ' over' : ''}`}>{title.length}/{p.titleMax}</span></span>
              <input value={title} onChange={e => setTitle(e.target.value)} disabled={!canWrite || posted} />
            </label>
          )}
          {ads ? (
            <div className="bs-ads">
              {heads.map((h, i) => (
                <label key={`h${i}`} className="bs-field">
                  <span className="bs-label">Headline {i + 1} <span className={`bs-count${h.length > 30 ? ' over' : ''}`}>{h.length}/30</span></span>
                  <input value={h} onChange={e => setHeads(x => x.map((v, j) => (j === i ? e.target.value : v)))} disabled={!canWrite || posted} />
                </label>
              ))}
              {descs.map((h, i) => (
                <label key={`d${i}`} className="bs-field">
                  <span className="bs-label">Description {i + 1} <span className={`bs-count${h.length > 90 ? ' over' : ''}`}>{h.length}/90</span></span>
                  <input value={h} onChange={e => setDescs(x => x.map((v, j) => (j === i ? e.target.value : v)))} disabled={!canWrite || posted} />
                </label>
              ))}
            </div>
          ) : (
            <label className="bs-field">
              <span className="bs-label">{BODY_LABEL[p.channel] ?? 'Post'} <span className={`bs-count${body.length > p.max ? ' over' : ''}`}>{n(body.length)}/{n(p.max)}</span></span>
              <textarea value={body} onChange={e => setBody(e.target.value)} rows={p.channel === 'gbp' || p.channel === 'instagram' || reel ? 5 : 7} disabled={!canWrite || posted} />
            </label>
          )}
          {yt && (
            <label className="bs-field">
              <span className="bs-label">Tags, separated by commas <span className={`bs-count${tagList(tags).length > 15 ? ' over' : ''}`}>{tagList(tags).length}/15</span></span>
              <input value={tags} onChange={e => setTags(e.target.value)} disabled={!canWrite || posted} />
            </label>
          )}
          {reel && (
            <label className="bs-field">
              <span className="bs-label">Caption <span className={`bs-count${caption.length > 2200 ? ' over' : ''}`}>{n(caption.length)}/2,200</span></span>
              <textarea value={caption} onChange={e => setCaption(e.target.value)} rows={4} disabled={!canWrite || posted} />
            </label>
          )}
          {!dirty && <Checks must={p.must} should={p.should} />}
          {p.error && <p className="bs-error"><AlertCircle size={14} /> {p.error}</p>}

          {posted ? (
            <p className="bs-done"><CheckCircle2 size={15} /> Posted {when(p.postedAt)}{p.postedBy ? ` by ${p.postedBy}` : ''}.
              {p.postedUrl && <a href={p.postedUrl} target="_blank" rel="noreferrer"> Open <ExternalLink size={12} /></a>}</p>
          ) : (
            <div className="bs-actions">
              {canWrite && empty && answerBody && !ads && <button className="hw-btn" onClick={fill}><PenSquare size={14} /> Start from the answer</button>}
              {canWrite && (dirty || p.status === 'None') && !empty && (
                <button className="hw-btn" disabled={busy} onClick={() => run(() => studioService.savePiece(q.questionId, p.channel, save), 'Saved.')}>Save</button>
              )}
              {p.status !== 'None' && !dirty && p.way === 'copy' && !empty && <button className="hw-btn" onClick={() => copy(text)}><Copy size={14} /> Copy</button>}
              {p.status !== 'None' && !dirty && canPost && approved && p.must.length === 0 && (
                p.way === 'compose' ? (
                  <button className="hw-btn hw-btn-primary" disabled={busy} onClick={async () => {
                    setBusy(true);
                    try { const r = await studioService.send(q.questionId, p.channel); onChange(r.detail); toast.success(r.message ?? 'Sent to Compose.'); } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
                  }}><Send size={14} /> {p.status === 'InCompose' ? 'Update in Compose' : 'Send to Compose'}</button>
                ) : p.way === 'google' ? (
                  <button className="hw-btn hw-btn-primary" disabled={busy} onClick={async () => {
                    if (!window.confirm('Post this on the Google Business Profile now? It shows on Google Maps and Search.')) return;
                    setBusy(true);
                    try { const r = await studioService.send(q.questionId, p.channel); onChange(r.detail); toast.success(r.message ?? 'Posted.'); } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
                  }}><Send size={14} /> Post to Google</button>
                ) : (
                  <span className="bs-mark">
                    <input aria-label={`Link to the ${p.label} post`} placeholder="Paste the link once posted" value={url} onChange={e => setUrl(e.target.value)} />
                    <button className="hw-btn hw-btn-primary" disabled={busy} onClick={() => run(() => studioService.markPosted(q.questionId, p.channel, url.trim()), `Marked as posted on ${p.label}.`)}><Check size={14} /> Posted</button>
                  </span>
                )
              )}
              {p.status !== 'None' && !approved && <span className="hw-muted bs-small">Goes out once the answer is approved.</span>}
              {canWrite && p.status !== 'InCompose' && (
                <button className="bs-link" disabled={busy} onClick={() => run(() => studioService.skipPiece(q.questionId, p.channel), `Not posting on ${p.label}.`)}>Not posting here</button>
              )}
            </div>
          )}
          {p.status === 'InCompose' && <p className="hw-muted bs-small">In Social → Compose{p.channel === 'instagram' ? ': add the picture there' : ''} and send it for approval. <Link to="/social">Open Facebook & Instagram</Link></p>}
        </>
      )}
    </article>
  );
}

// ── One question ───────────────────────────────────────────────────────────

function Editor({ id, canWrite, canPlan, back }: { id: string; canWrite: boolean; canPlan: boolean; back: () => void }) {
  const [d, setD] = useState<StudioDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [sources, setSources] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<PlanFields>(EMPTY_PLAN);

  const take = useCallback((x: StudioDetail) => {
    setD(x);
    setBody(x.answer?.body ?? '');
    setSources(x.answer?.sourcesText ?? '');
    const qq = x.question;
    setPlan({ pillar: qq.pillar ?? null, seriesId: qq.seriesId ?? null, voice: qq.voice ?? null, weekStart: qq.weekStart ?? null });
  }, []);
  const playbook = d?.question.brand === 'nexeagle' || d?.question.kind === 'idea';
  const series = useSeries(Boolean(playbook) && canWrite);

  useEffect(() => {
    let live = true;
    studioService.question(id).then(x => { if (live) { take(x); setError(null); } }).catch(e => { if (live) setError(studioError(e)); });
    return () => { live = false; };
  }, [id, take]);

  if (error) return <><button className="bs-back" onClick={back}><ArrowLeft size={15} /> All questions</button><p className="bs-error"><AlertCircle size={15} /> {error}</p></>;
  if (!d) return <p className="hw-muted">Loading…</p>;

  const q = d.question;
  const a = d.answer;
  const dirty = body.trim() !== (a?.body ?? '') || sources.trim() !== (a?.sourcesText ?? '');
  const approved = a?.status === 'Approved';
  const update = (x: StudioDetail) => take(x);

  const saveAnswer = async (submit: boolean) => {
    setBusy(true);
    try {
      update(await studioService.saveAnswer(q.questionId, body, sources, submit));
      toast.success(submit ? 'Sent for review.' : 'Saved.');
    } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
  };
  const decide = async (approve: boolean) => {
    setBusy(true);
    try {
      update(await studioService.review(q.questionId, approve, note));
      setNote('');
      toast.success(approve ? 'Approved. The channel posts can go out now.' : 'Sent back with your note.');
    } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
  };

  const planDirty = (plan.pillar ?? null) !== (q.pillar ?? null) || (plan.seriesId ?? null) !== (q.seriesId ?? null)
    || (plan.voice ?? null) !== (q.voice ?? null) || (plan.weekStart ?? null) !== (q.weekStart ?? null);
  const savePlan = async () => {
    setBusy(true);
    try { update(await studioService.savePlan(q.questionId, plan)); toast.success('Saved.'); } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
  };
  const toPlanner = async () => {
    setBusy(true);
    try { const r = await studioService.toPlanner(q.questionId); update(r.detail); toast.success(r.message ?? 'In the Content Planner.'); } catch (e) { toast.error(studioError(e)); } finally { setBusy(false); }
  };
  const idea = q.kind === 'idea';

  const claudeAsk = `Write the Brand Studio answer and the channel posts for "${q.question}" (${idea ? 'idea' : 'question'} id ${q.questionId}). Read the brief first and keep to its rules.`;

  return (
    <>
      <button className="bs-back" onClick={back}><ArrowLeft size={15} /> {q.brand === 'nexeagle' ? 'Question bank' : 'All questions'}</button>
      <div className="bs-grid">
        <aside className="bs-brief" aria-label="Brief">
          <h2 className="bs-h2">{q.question}</h2>
          <Chips q={q} />
          <dl className="bs-facts">
            <dt>{idea ? 'Added by' : 'Found in'}</dt><dd>{q.sources.map(s => (s === 'search' ? 'Google searches' : s === 'enquiries' ? 'Enquiries' : s === 'claude' ? 'The team, via Claude' : 'Added by the team')).join(', ')}</dd>
            <dt>Link to</dt><dd>{d.link ? <a href={d.link} target="_blank" rel="noreferrer">{d.link.replace(/^https?:\/\//, '')} <ExternalLink size={12} /></a> : <span className="hw-muted">No page chosen yet. Add a target page to the topic in Keywords.</span>}</dd>
          </dl>
          {d.related.length > 0 && (
            <>
              <h3 className="bs-h3">Also searched</h3>
              <ul className="bs-related">{d.related.map(r => <li key={r.text}>{r.text}{r.searches != null && <span className="hw-muted"> · {n(r.searches)}</span>}</li>)}</ul>
            </>
          )}
          {playbook && (
            <section className="bs-playbook" aria-label={idea ? 'About this idea' : 'In the playbook'}>
              <h3 className="bs-h3">{idea ? 'About this idea' : 'In the playbook'}</h3>
              <PlanPicker plan={plan} set={setPlan} series={series} disabled={!canWrite} />
              <div className="bs-actions">
                {canWrite && planDirty && <button className="hw-btn" disabled={busy} onClick={savePlan}>Save</button>}
                {canWrite && canPlan && !planDirty && (
                  <button className="hw-btn" disabled={busy} onClick={toPlanner}><CalendarDays size={14} /> {q.contentId ? 'Update in Content Planner' : 'Send to Content Planner'}</button>
                )}
              </div>
              {q.contentId && (
                <p className="bs-small">In the Content Planner: <Link to={`/marketing/content?${new URLSearchParams({ ...(q.weekStart ? { date: q.weekStart } : {}), piece: q.contentId }).toString()}`}>open the piece</Link>{q.voice ? ` · ${voiceLabel(q.voice)}` : ''}</p>
              )}
              {canWrite && !canPlan && <p className="hw-muted bs-small">Sending it to the Content Planner needs "Edit keywords".</p>}
            </section>
          )}
          <h3 className="bs-h3">Keep to</h3>
          <ul className="bs-rules">{d.guidance.map(g => <li key={g}>{g}</li>)}</ul>
          {canWrite && (
            <div className="bs-claude">
              <Bot size={16} />
              <div>
                <strong>Let Claude draft it</strong>
                <p className="bs-small">With the CMS connected to Claude, ask: “{claudeAsk.slice(0, 90)}…” Claude saves drafts here under your name; a person approves and posts.</p>
                <button className="hw-btn" onClick={() => copy(claudeAsk, 'Copied. Paste it into Claude.')}><Copy size={14} /> Copy the request</button>
              </div>
            </div>
          )}
        </aside>

        <section className="bs-work" aria-label="Answer and posts">
          <div className={`bs-answer${a?.status === 'SentBack' ? ' bs-sentback' : ''}`}>
            <div className="bs-answer-head">
              <h2 className="bs-h2">The answer</h2>
              {a && <span className={`bs-pill bs-${a.status.toLowerCase()}`}>{STATUS_WORD[a.status]}</span>}
              {a?.writtenBy && <span className="hw-muted bs-small">by {a.writtenBy}{a.approvedBy ? ` · approved by ${a.approvedBy}` : ''}</span>}
            </div>
            {a?.status === 'SentBack' && a.reviewNote && <p className="bs-note"><AlertCircle size={15} /> Reviewer: {a.reviewNote}</p>}
            <p className="bs-hint">One answer, written once: every channel post below starts from it. {q.isHealth ? 'A doctor or Health Wiki editor approves health answers.' : 'A manager approves it.'}</p>
            <label className="bs-field">
              <span className="bs-label">Answer <span className={`bs-count${body.length > 4000 ? ' over' : ''}`}>{n(body.length)}/4,000</span></span>
              <textarea value={body} onChange={e => setBody(e.target.value)} rows={9} disabled={!canWrite} placeholder="Answer the question in plain words, as you would to a patient at the desk." />
            </label>
            <label className="bs-field">
              <span className="bs-label">Sources</span>
              <input value={sources} onChange={e => setSources(e.target.value)} disabled={!canWrite} placeholder={q.isHealth ? 'Health Wiki article, WHO, ICMR, NHS…' : 'Page on nexeagle.com, or who in the team gave the facts'} />
            </label>
            {a && !dirty && <Checks must={a.must} should={a.should} />}
            <div className="bs-actions">
              {canWrite && (dirty || !a) && <button className="hw-btn" disabled={busy || !body.trim()} onClick={() => saveAnswer(false)}>Save draft</button>}
              {canWrite && a?.status !== 'Review' && !(approved && !dirty) && (
                <button className="hw-btn hw-btn-primary" disabled={busy || body.trim().length < 80} onClick={() => saveAnswer(true)}><Send size={14} /> Send for review</button>
              )}
              {approved && !dirty && <span className="bs-done"><CheckCircle2 size={15} /> Approved {when(a?.approvedAt)}. Changing it sends it for review again.</span>}
            </div>
            {a?.status === 'Review' && !dirty && (
              d.canApprove ? (
                <div className="bs-review" role="group" aria-label="Review">
                  <input aria-label="What to change" placeholder="What to change (to send it back)" value={note} onChange={e => setNote(e.target.value)} />
                  <button className="hw-btn" disabled={busy || !note.trim()} onClick={() => decide(false)}><X size={14} /> Send back</button>
                  <button className="hw-btn hw-btn-primary" disabled={busy || a.must.length > 0} onClick={() => decide(true)}><Check size={14} /> Approve</button>
                </div>
              ) : <p className="hw-muted bs-small">Waiting for {q.isHealth ? 'a doctor or Health Wiki editor' : 'a manager'} to approve.</p>
            )}
          </div>

          <h2 className="bs-h2 bs-gap">Each channel</h2>
          <div className="bs-pieces">
            {d.pieces.map(p => (
              <PieceCard key={pieceKey(p)} q={q} p={p} answerBody={a?.body ?? ''} link={d.link} approved={approved} canWrite={canWrite} canPost={d.canPost} onChange={update} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

export default function StudioPage() {
  const perms = useAuthStore(s => s.permissions) || [];
  const canWrite = BRAND_MOCK || perms.includes(BRAND_WRITE);
  const canPlan = BRAND_MOCK || perms.includes(KEYWORDS_EDIT);
  const [params, setParams] = useSearchParams();
  const brand: Brand = params.get('brand') === 'nexeagle' ? 'nexeagle' : 'doctordekho';
  const id = params.get('q');

  const open = (qid: string) => setParams(p => { const x = new URLSearchParams(p); x.set('q', qid); return x; });
  const back = () => setParams(p => { const x = new URLSearchParams(p); x.delete('q'); return x; });
  const pick = (b: Brand) => setParams(() => new URLSearchParams(b === 'doctordekho' ? {} : { brand: b }));

  return (
    <div className="hw-page bs-page">
      <div className="bs-head">
        <div>
          <h1 className="bs-h1"><PenSquare size={24} /> Brand Studio</h1>
          <p className="hw-sub">What people search for and ask, answered once, checked and approved, then posted on every channel.</p>
        </div>
        <div className="bs-brands" role="tablist" aria-label="Brand">
          {BRANDS.map(b => <button key={b.id} role="tab" aria-selected={brand === b.id} className={`bs-brand${brand === b.id ? ' on' : ''}`} onClick={() => pick(b.id)}>{b.label}</button>)}
        </div>
      </div>
      {BRAND_MOCK && <p className="bs-mock">Example data: none of these questions, numbers or answers are real.</p>}
      {id ? <Editor key={id} id={id} canWrite={canWrite} canPlan={canPlan} back={back} /> : <Bank key={brand} brand={brand} canWrite={canWrite} open={open} />}
    </div>
  );
}
