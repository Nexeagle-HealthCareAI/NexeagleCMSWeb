import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, CalendarClock, Clock, Filter, LayoutGrid, List, MessageCircle, Plus, Search, Target, Wallet } from 'lucide-react';
import { leadsService, leadsError, type LeadAsked, type LeadBoard, type LeadBoardQuery, type LeadCard, type LeadChannels, type LeadQuery, type LeadToday } from './leadsService';
import { stageColors } from './leadStages';
import { StageChip } from './StageChip';
import AdsResults from './AdsResults';
import { ago, inr, n, when } from './leadFormat';
import { adminService, type Assignee } from '../admin/services/adminService';
import { AddLeadDrawer } from '../marketing/components/AddLeadDrawer';
import './leads.css';

// Marketing → Leads (MARKETING-34): hospitals and doctors from first message to paying. Funnel: how many leads that came
// in during a period reached each stage, where they stopped and why. Channels: what each channel brought and what the
// paid ones cost. Leads: open leads by stage, or as a list. The Today strip on top lists what needs someone now.

type Tab = 'funnel' | 'channels' | 'asked' | 'board';
const TABS: { id: Tab; label: string }[] = [{ id: 'funnel', label: 'Funnel' }, { id: 'channels', label: 'Channels' }, { id: 'asked', label: 'Asked' }, { id: 'board', label: 'Leads' }];

const indiaDay = (offsetDays = 0) => {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
};

const PERIODS = [
  { id: '30', label: 'Last 30 days', from: () => indiaDay(-29) },
  { id: '90', label: 'Last 90 days', from: () => indiaDay(-89) },
  { id: 'month', label: 'This month', from: () => indiaDay().slice(0, 8) + '01' },
  { id: '365', label: 'Last 12 months', from: () => indiaDay(-364) },
];

interface Meta { channels: { key: string; label: string }[]; kinds: string[]; products: string[] }

export default function LeadsPage() {
  const { tab: rawTab } = useParams();
  const tab: Tab = rawTab === 'channels' || rawTab === 'board' || rawTab === 'asked' ? rawTab : 'funnel';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [today, setToday] = useState<LeadToday | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [users, setUsers] = useState<Assignee[]>([]);
  const [adding, setAdding] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    leadsService.today().then(setToday).catch(() => setToday(null));
  }, [version]);
  useEffect(() => {
    leadsService.meta().then(r => { setMeta(r.data); setCanEdit(r.canEdit); }).catch(() => { /* filters show the common choices */ });
    adminService.getAssignees().then(setUsers).catch(() => { /* owner filter shows me and nobody */ });
  }, []);

  const goBoard = (extra: Record<string, string>) => navigate(`/marketing/leads/board?${new URLSearchParams(extra).toString()}`);

  return (
    <div className="lp">
      <header className="lp-head">
        <div>
          <h1><Target size={22} aria-hidden /> Leads</h1>
          <p>Hospitals and doctors, from the first message to paying. Leads move on by themselves where the CMS can see it.</p>
        </div>
        {canEdit && <button className="lp-btn lp-primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden /> Add lead</button>}
      </header>

      {today && today.total > 0 && (
        <section className="lp-today" aria-label="Needs someone today">
          {today.waiting.length > 0 && (
            <button className="lp-today-item warn" onClick={() => goBoard({ needsReply: '1' })}>
              <MessageCircle size={16} aria-hidden /> {n(today.waiting.length)} waiting for a reply
              <small>oldest {ago(today.waiting[0].waitingSince)}</small>
            </button>
          )}
          {today.demosSoon.length > 0 && (
            <button className="lp-today-item" onClick={() => navigate(`/marketing/leads/lead/${today.demosSoon[0].leadId}`)}>
              <CalendarClock size={16} aria-hidden /> {n(today.demosSoon.length)} demo{today.demosSoon.length > 1 ? 's' : ''} today or tomorrow
              <small>next {when(today.demosSoon[0].demoAt)}</small>
            </button>
          )}
          {today.demoCheck.length > 0 && (
            <button className="lp-today-item warn" onClick={() => navigate(`/marketing/leads/lead/${today.demoCheck[0].leadId}`)}>
              <AlertCircle size={16} aria-hidden /> {n(today.demoCheck.length)} demo{today.demoCheck.length > 1 ? 's' : ''} to confirm
              <small>was it done?</small>
            </button>
          )}
          {today.goneQuiet > 0 && (
            <button className="lp-today-item" onClick={() => goBoard({ quiet: '1' })}>
              <Clock size={16} aria-hidden /> {n(today.goneQuiet)} gone quiet
            </button>
          )}
          {today.paymentsWaiting > 0 && (
            <Link className="lp-today-item" to="/approvals">
              <Wallet size={16} aria-hidden /> {n(today.paymentsWaiting)} payment{today.paymentsWaiting > 1 ? 's' : ''} to approve
            </Link>
          )}
        </section>
      )}

      <nav className="lp-tabs" role="tablist">
        {TABS.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''}
            onClick={() => navigate(`/marketing/leads${t.id === 'funnel' ? '' : `/${t.id}`}`)}>{t.label}</button>
        ))}
      </nav>

      {tab === 'board' && <BoardTab params={params} setParams={setParams} users={users} meta={meta} version={version} />}
      {tab === 'asked' && <AskedTab params={params} setParams={setParams} users={users} meta={meta} />}
      {(tab === 'funnel' || tab === 'channels') && <PeriodTabs tab={tab} params={params} setParams={setParams} users={users} meta={meta} />}

      {adding && <AddLeadDrawer isOpen={adding} onClose={() => setAdding(false)} users={users} onCreated={() => { setAdding(false); setVersion(v => v + 1); }} />}
    </div>
  );
}

// ───────────────────────── Funnel and Channels ─────────────────────────

interface TabProps { params: URLSearchParams; setParams: (p: URLSearchParams, o?: { replace?: boolean }) => void; users: Assignee[]; meta: Meta | null }

function PeriodTabs({ tab, params, setParams, users, meta }: TabProps & { tab: 'funnel' | 'channels' }) {
  const period = params.get('period') || '90';
  const q: LeadQuery = useMemo(() => {
    const p = PERIODS.find(x => x.id === period);
    return {
      from: p ? p.from() : params.get('from') || undefined, to: p ? indiaDay() : params.get('to') || undefined,
      credit: params.get('credit') === 'last' ? 'last' : 'first', channel: params.get('channel') || undefined, kind: params.get('kind') || undefined,
      product: params.get('product') || undefined, owner: params.get('owner') || undefined, groupBy: params.get('by') === 'campaign' ? 'campaign' : 'channel',
    };
  }, [params, period]);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    next.delete('auto');
    setParams(next, { replace: true });
  };

  return (
    <>
      <div className="lp-filters" aria-label="Filters">
        <Filter size={16} aria-hidden />
        <label>Came in
          <select value={period} onChange={e => set('period', e.target.value)}>
            {PERIODS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            <option value="custom">Dates…</option>
          </select>
        </label>
        {period === 'custom' && <>
          <label>From <input type="date" value={params.get('from') || ''} onChange={e => set('from', e.target.value)} /></label>
          <label>To <input type="date" value={params.get('to') || ''} onChange={e => set('to', e.target.value)} /></label>
        </>}
        <label>Credit to
          <select value={q.credit} onChange={e => set('credit', e.target.value === 'last' ? 'last' : '')}>
            <option value="first">where they found us</option>
            <option value="last">what made them act</option>
          </select>
        </label>
        <label>Channel
          <select value={q.channel || ''} onChange={e => set('channel', e.target.value)}>
            <option value="">All</option>
            {['whatsapp', 'instagram', 'facebook', 'website', 'google', 'field'].map(a => <option key={a} value={a}>{a[0].toUpperCase() + a.slice(1)} (all)</option>)}
            {meta?.channels.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </label>
        <label>Kind
          <select value={q.kind || ''} onChange={e => set('kind', e.target.value)}>
            <option value="">All</option>
            {(meta?.kinds ?? ['hospital', 'doctor', 'rad-centre']).map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label>Wants
          <select value={q.product || ''} onChange={e => set('product', e.target.value)}>
            <option value="">Any product</option>
            {(meta?.products ?? []).map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <OwnerSelect value={q.owner || ''} users={users} onChange={v => set('owner', v)} />
      </div>
      {params.get('auto') === '1' && period === '365' && (
        <p className="lp-muted" role="status">No leads came in during the last 90 days, so this shows the last 12 months.</p>
      )}
      {tab === 'funnel' ? <FunnelView q={q} onEmpty={!params.get('period') && !hasFilters(params) ? () => {
        const next = new URLSearchParams(params);
        next.set('period', '365');
        next.set('auto', '1');
        setParams(next, { replace: true });
      } : undefined} /> : <ChannelsView q={q} by={q.groupBy!} setBy={v => set('by', v === 'campaign' ? 'campaign' : '')} />}
    </>
  );
}

function OwnerSelect({ value, users, onChange }: { value: string; users: Assignee[]; onChange: (v: string) => void }) {
  return (
    <label>Owner
      <select value={value} onChange={e => onChange(e.target.value)}>
        <option value="">Anyone</option>
        <option value="me">Me</option>
        <option value="none">Nobody yet</option>
        {users.map(u => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
      </select>
    </label>
  );
}

/** Loads when key changes; keeps the last data on screen while the next loads. */
function useLoad<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string | null }>({ key: null, data: null, error: null });
  useEffect(() => {
    let live = true;
    load()
      .then(d => { if (live) setState({ key, data: d, error: null }); })
      .catch(e => { if (live) setState(s => ({ ...s, key, error: leadsError(e) })); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data: state.data, error: state.key === key ? state.error : null, loading: state.key !== key };
}

/** Any filter besides the period: then an empty funnel is an answer, not a reason to widen the period. */
const hasFilters = (p: URLSearchParams) => ['channel', 'kind', 'product', 'owner', 'town', 'credit'].some(k => p.get(k));

function FunnelView({ q, onEmpty }: { q: LeadQuery; onEmpty?: () => void }) {
  const { data: f, error, loading } = useLoad(() => leadsService.funnel(q), JSON.stringify(q));
  useEffect(() => { if (f && !loading && f.enquiries === 0 && onEmpty) onEmpty(); }, [f, loading, onEmpty]);
  if (error) return <p className="lp-error" role="alert">{error}</p>;
  if (!f) return <p className="lp-muted">{loading ? 'Loading…' : ''}</p>;
  if (f.enquiries === 0) return <p className="lp-empty">No hospital or doctor leads came in during this period with these filters.</p>;
  const max = Math.max(1, f.stages[0]?.reached ?? 1);
  const change = f.previousEnquiries ? Math.round(((f.enquiries - f.previousEnquiries) / f.previousEnquiries) * 100) : null;
  return (
    <div className={`lp-body${loading ? ' lp-dim' : ''}`}>
      <div className="lp-tiles">
        <Tile label="Enquiries" value={n(f.enquiries)} sub={change == null ? 'none the period before' : `${change >= 0 ? '+' : ''}${change}% on the period before`} />
        <Tile label="Demos" value={n(f.demos)} sub={`${pct(f.demos, f.enquiries)} of enquiries`} />
        <Tile label="Live" value={n(f.live)} sub={`${pct(f.live, f.enquiries)} of enquiries`} />
        <Tile label="Paying" value={n(f.paying)} sub={f.payingValue > 0 ? `${inr(f.payingValue)} a year` : `${pct(f.paying, f.enquiries)} of enquiries`} />
        <Tile label="Enquiry to demo" value={f.medianEnquiryToDemoDays == null ? '-' : `${f.medianEnquiryToDemoDays} days`} sub="median" />
        <Tile label="Gone quiet" value={n(f.goneQuiet)} sub="open leads, no contact for 14 days" />
      </div>

      <section className="lp-card">
        <h2>How far they got</h2>
        <p className="lp-muted">Leads that came in {day(f.from)} to {day(f.to)}. A lead that skipped a stage counts as having passed it.</p>
        <ol className="lp-funnel">
          {f.stages.map(s => (
            <li key={s.stage} className={s.stage === f.biggestDrop ? 'drop' : ''}>
              <span className="lp-fn-label">{s.stage}</span>
              <span className="lp-fn-bar"><span style={{ width: `${Math.max(2, (s.reached / max) * 100)}%`, background: stageColors(s.stage).text }} /></span>
              <span className="lp-fn-num">{n(s.reached)}</span>
              <span className="lp-fn-pct">{s.movedOnPct == null ? '' : `${s.movedOnPct}% moved on`}{s.stage === f.biggestDrop ? ' · biggest drop' : ''}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="lp-two">
        <section className="lp-card">
          <h2>Where lost leads stopped</h2>
          {f.lost.length === 0 ? <p className="lp-muted">No leads from this period were lost.</p> : (
            <table className="lp-table">
              <thead><tr><th>Left at</th><th className="num">Lost</th><th>Top reason</th></tr></thead>
              <tbody>{f.lost.map(l => <tr key={l.stageLeft}><td><StageChip stage={l.stageLeft} /></td><td className="num">{n(l.lost)}</td><td>{l.topReason}</td></tr>)}</tbody>
            </table>
          )}
        </section>
        <section className="lp-card">
          <h2>Days between stages</h2>
          <table className="lp-table">
            <thead><tr><th>From</th><th>To</th><th className="num">Median days</th><th className="num">Leads</th></tr></thead>
            <tbody>{f.durations.map(d => (
              <tr key={d.to}><td>{d.from}</td><td>{d.to}</td><td className="num">{d.medianDays ?? '-'}</td><td className="num">{n(d.leads)}</td></tr>
            ))}</tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '0%');
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div className="lp-tile"><span className="lp-tile-l">{label}</span><strong>{value}</strong><span className="lp-tile-s">{sub}</span></div>;
}

function ChannelsView({ q, by, setBy }: { q: LeadQuery; by: string; setBy: (v: string) => void }) {
  const { data: c, error, loading } = useLoad<LeadChannels>(() => leadsService.channels(q), JSON.stringify(q));
  if (error) return <p className="lp-error" role="alert">{error}</p>;
  if (!c) return <p className="lp-muted">{loading ? 'Loading…' : ''}</p>;
  return (
    <div className={`lp-body${loading ? ' lp-dim' : ''}`}>
      <section className="lp-card">
        <div className="lp-card-head">
          <h2>What each channel brought</h2>
          <div className="lp-seg" role="group" aria-label="Rows">
            <button className={by === 'channel' ? 'on' : ''} onClick={() => setBy('channel')}>By channel</button>
            <button className={by === 'campaign' ? 'on' : ''} onClick={() => setBy('campaign')}>By campaign, ad or page</button>
          </div>
        </div>
        {c.rows.length === 0 ? <p className="lp-empty">No leads came in during this period with these filters.</p> : (
          <div className="lp-scroll">
            <table className="lp-table">
              <thead><tr><th>Channel</th>{by === 'campaign' && <th>Campaign, ad, link or page</th>}<th className="num">Enquiries</th><th className="num">Talking</th><th className="num">Demos</th><th className="num">Live</th><th className="num">Paying</th><th className="num">To demo</th></tr></thead>
              <tbody>
                {c.rows.map(r => (
                  <tr key={r.key}><td>{r.label}</td>{by === 'campaign' && <td>{r.detail || <span className="lp-muted">not known</span>}</td>}
                    <td className="num">{n(r.enquiries)}</td><td className="num">{n(r.talking)}</td><td className="num">{n(r.demos)}</td><td className="num">{n(r.live)}</td><td className="num">{n(r.paying)}</td><td className="num">{r.toDemoPct}%</td></tr>
                ))}
                <tr className="lp-total"><td>All channels</td>{by === 'campaign' && <td />}<td className="num">{n(c.total.enquiries)}</td><td className="num">{n(c.total.talking)}</td><td className="num">{n(c.total.demos)}</td><td className="num">{n(c.total.live)}</td><td className="num">{n(c.total.paying)}</td><td className="num">{c.total.toDemoPct}%</td></tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="lp-card">
        <h2>What paid channels cost</h2>
        <p className="lp-muted">Spend in the same period. Meta spend on a campaign is split between WhatsApp chats and form leads by what Meta counted for it. Broadcasts count only messages to hospitals and doctors.</p>
        <div className="lp-scroll">
          <table className="lp-table">
            <thead><tr><th>Paid channel</th><th className="num">Spend</th><th className="num">Enquiries</th><th className="num">Demos</th><th className="num">Paying</th><th className="num">Per demo</th><th className="num">Per paying</th></tr></thead>
            <tbody>{c.paid.map(p => (
              <tr key={p.key}>
                <td>{p.label}{p.note && <div className="lp-note">{p.note}</div>}</td>
                <td className="num">{inr(p.spend)}</td><td className="num">{n(p.enquiries)}</td><td className="num">{n(p.demos)}</td><td className="num">{n(p.paying)}</td>
                <td className="num">{inr(p.perDemo)}</td><td className="num">{inr(p.perPaying)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <AdsResults />
    </div>
  );
}

// ───────────────────────── Asked ─────────────────────────

const ASK_PERIODS = [
  { id: '7', label: 'Last 7 days', days: 7 }, { id: '30', label: 'Last 30 days', days: 30 }, { id: '90', label: 'Last 90 days', days: 90 },
];
const AREAS: Record<string, string> = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook' };

function AskedTab({ params, setParams, meta }: TabProps) {
  const period = ASK_PERIODS.find(p => p.id === params.get('days')) ?? ASK_PERIODS[0];
  const topic = params.get('topic') || undefined;
  const q = { from: indiaDay(-(period.days - 1)), to: indiaDay(), channel: params.get('channel') || undefined, kind: params.get('kind') || undefined, topic };
  const { data: a, error, loading } = useLoad<LeadAsked>(() => leadsService.asked(q), JSON.stringify(q));
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };
  const studio = (text: string) => `/marketing/studio?brand=nexeagle&add=${encodeURIComponent(text)}`;

  return (
    <>
      <div className="lp-filters" aria-label="Filters">
        <Filter size={16} aria-hidden />
        <label>Asked in
          <select value={period.id} onChange={e => set('days', e.target.value === '7' ? '' : e.target.value)}>
            {ASK_PERIODS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label>Channel
          <select value={params.get('channel') || ''} onChange={e => set('channel', e.target.value)}>
            <option value="">All</option>
            {Object.entries(AREAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Kind
          <select value={params.get('kind') || ''} onChange={e => set('kind', e.target.value)}>
            <option value="">All</option>
            {(meta?.kinds ?? ['hospital', 'doctor']).map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        {topic && <button className="lp-btn lp-right" onClick={() => set('topic', '')}>All topics</button>}
      </div>
      {error && <p className="lp-error" role="alert">{error}</p>}
      {!a && !error && <p className="lp-muted">{loading ? 'Loading…' : ''}</p>}
      {a && (
        <div className={`lp-body${loading ? ' lp-dim' : ''}`}>
          <p className="lp-muted">
            Questions and objections from hospital and doctor leads on WhatsApp, Facebook and Instagram, {n(a.messages)} messages from {n(a.leads)} leads.
            Sorted by the CMS from the words used; names, phone numbers and links are taken out. Each is compared with the {period.days} days before.
          </p>
          {a.topics.length === 0 && <p className="lp-empty">No questions or objections in this period.</p>}
          {a.topics.map(t => {
            const diff = t.count - t.previous;
            return (
              <section key={t.topic} className="lp-card lp-ask" aria-label={t.label}>
                <div className="lp-card-head">
                  <h2>{t.label}</h2>
                  <div className="lp-ask-nums">
                    <strong>{n(t.count)}</strong> message{t.count === 1 ? '' : 's'} from {n(t.leads)} lead{t.leads === 1 ? '' : 's'}
                    <span className={`lp-ask-diff${diff > 0 ? ' up' : ''}`}>{diff === 0 ? 'same as before' : `${diff > 0 ? '+' : ''}${diff} on the ${period.days} days before`}</span>
                    {t.lostAfter > 0 && <span className="lp-flag">{n(t.lostAfter)} now lost</span>}
                  </div>
                </div>
                {Object.keys(t.byArea).length > 0 && (
                  <p className="lp-muted">{Object.entries(t.byArea).map(([k, v]) => `${AREAS[k] ?? k} ${v}`).join(' · ')}</p>
                )}
                {t.examples.length > 0 && (
                  <ul className="lp-ask-ex">
                    {t.examples.map((e, i) => (
                      <li key={`${e.leadId}-${i}`}>
                        <q>{e.question}</q>
                        <span className="lp-note"><Link to={`/marketing/leads/lead/${e.leadId}`}>{e.stage || 'Lead'}</Link> · {e.channelLabel} · {when(e.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="lp-row">
                  {!topic && t.count > t.examples.length && <button className="lp-btn" onClick={() => set('topic', t.topic)}>See all {n(t.count)}</button>}
                  {t.examples[0] && <Link className="lp-btn" to={studio(t.examples[0].question)}>Answer it once in Brand Studio</Link>}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

// ───────────────────────── Leads: board and list ─────────────────────────

function BoardTab({ params, setParams, users, version }: TabProps & { version: number }) {
  const navigate = useNavigate();
  const view = params.get('view') === 'list' ? 'list' : 'board';
  const [search, setSearch] = useState(params.get('q') || '');
  const q: LeadBoardQuery = {
    search: params.get('q') || undefined, owner: params.get('owner') || undefined, channel: params.get('channel') || undefined,
    quiet: params.get('quiet') === '1', needsReply: params.get('needsReply') === '1', showLost: params.get('lost') === '1', perStage: view === 'list' ? 200 : 40,
  };
  const { data, error, loading } = useLoad<{ data: LeadBoard; canEdit: boolean }>(() => leadsService.board(q), `${JSON.stringify(q)}|${version}`);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };
  useEffect(() => {
    const t = setTimeout(() => { if ((params.get('q') || '') !== search) set('q', search.trim()); }, 350);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = (c: LeadCard) => navigate(`/marketing/leads/lead/${c.leadId}`);
  const cards = data?.data.columns.flatMap(c => c.cards) ?? [];

  return (
    <>
      <div className="lp-filters" aria-label="Filters">
        <label className="lp-search"><Search size={16} aria-hidden /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, phone or town" aria-label="Search leads" /></label>
        <OwnerSelect value={params.get('owner') || ''} users={users} onChange={v => set('owner', v)} />
        <label className="lp-check"><input type="checkbox" checked={!!q.needsReply} onChange={e => set('needsReply', e.target.checked ? '1' : '')} /> Waiting for a reply</label>
        <label className="lp-check"><input type="checkbox" checked={!!q.quiet} onChange={e => set('quiet', e.target.checked ? '1' : '')} /> Gone quiet</label>
        <label className="lp-check"><input type="checkbox" checked={!!q.showLost} onChange={e => set('lost', e.target.checked ? '1' : '')} /> Show lost</label>
        <div className="lp-seg lp-right" role="group" aria-label="View">
          <button className={view === 'board' ? 'on' : ''} onClick={() => set('view', '')}><LayoutGrid size={15} aria-hidden /> Board</button>
          <button className={view === 'list' ? 'on' : ''} onClick={() => set('view', 'list')}><List size={15} aria-hidden /> List</button>
        </div>
      </div>
      {error && <p className="lp-error" role="alert">{error}</p>}
      {!data && !error && <p className="lp-muted">Loading…</p>}
      {data && view === 'board' && (
        <div className={`lp-board${loading ? ' lp-dim' : ''}`}>
          {data.data.columns.map(col => (
            <section key={col.stage} className="lp-col" aria-label={`${col.stage}, ${col.count} leads`}>
              <h3><StageChip stage={col.stage} /> <span>{n(col.count)}</span></h3>
              {col.cards.map(c => <Card key={c.leadId} c={c} onOpen={() => open(c)} />)}
              {col.count > col.cards.length && <p className="lp-muted lp-more">{n(col.count - col.cards.length)} more: search or switch to the list</p>}
              {col.count === 0 && <p className="lp-muted lp-more">None</p>}
            </section>
          ))}
        </div>
      )}
      {data && view === 'list' && (
        cards.length === 0 ? <p className="lp-empty">No leads match.</p> : (
          <div className={`lp-card lp-scroll${loading ? ' lp-dim' : ''}`}>
            <table className="lp-table lp-rows">
              <thead><tr><th>Lead</th><th>Stage</th><th className="num">Days</th><th>Came from</th><th>Next step</th><th>Owner</th></tr></thead>
              <tbody>{cards.map(c => (
                <tr key={c.leadId} onClick={() => open(c)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') open(c); }}>
                  <td><strong>{c.name}</strong><div className="lp-note">{[c.kind, c.town, c.beds ? `${c.beds} beds` : null].filter(Boolean).join(' · ')}</div>
                    {c.waitingSince && <span className="lp-flag warn">Waiting {ago(c.waitingSince)}</span>}{c.goneQuiet && <span className="lp-flag">Gone quiet</span>}</td>
                  <td><StageChip stage={c.stage} /></td><td className="num">{c.daysInStage}</td><td>{c.channelLabel}</td>
                  <td>{c.demoAt ? `Demo ${when(c.demoAt)}` : c.nextStep || <span className="lp-muted">none set</span>}</td><td>{c.owner || <span className="lp-muted">nobody</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )
      )}
    </>
  );
}

function Card({ c, onOpen }: { c: LeadCard; onOpen: () => void }) {
  return (
    <button className="lp-lead" onClick={onOpen}>
      <span className="lp-lead-name">{c.name}</span>
      <span className="lp-lead-sub">{[c.kind, c.town, c.beds ? `${c.beds} beds` : null].filter(Boolean).join(' · ')}</span>
      <span className="lp-lead-sub">{c.channelLabel} · {c.daysInStage} d in stage</span>
      {(c.demoAt || c.nextStep) && <span className="lp-lead-next">{c.demoAt ? `Demo ${when(c.demoAt)}` : c.nextStep}</span>}
      {c.lostReason && <span className="lp-lead-sub">{c.lostReason}</span>}
      <span className="lp-lead-foot">
        {c.waitingSince && <span className="lp-flag warn">Waiting {ago(c.waitingSince)}</span>}
        {c.goneQuiet && <span className="lp-flag">Gone quiet</span>}
        <span className="lp-owner">{c.owner || 'No owner'}</span>
      </span>
    </button>
  );
}

