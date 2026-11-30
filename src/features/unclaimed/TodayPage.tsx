import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, Phone, RefreshCw, Sun } from 'lucide-react';
import { toast } from 'sonner';
import CustomerTabs from '../../components/CustomerTabs';
import { useAuthStore } from '../../store/useAuthStore';
import DoctorDekhoTabs from './DoctorDekhoTabs';
import { TYPE_LABEL, actionsFor, scriptFor, slotTime, visible, type TodayAction, type TodayInput } from './today';
import { dueText, errorMessage, unclaimedService, type TodayItem } from './unclaimedService';
import '../healthWiki/healthWiki.css';
import './unclaimed.css';

// Today: every open piece of work on the unclaimed side in one list, most urgent first, with why it is first. Open one, call, tap the
// outcome (or press 1 to 3), and the next one opens by itself. Nothing asks "are you sure": an outcome waits 10 seconds before it is
// saved, so Undo really undoes it.

const UNDO_MS = 10_000;
const FILTERS: [string, string][] = [['all', 'Everything'], ['request', 'Requests'], ['help', 'Help calls'], ['follow', 'Follow-ups'], ['claim', 'Claims'], ['recheck', 'Rechecks']];
const MINE_KEY = 'ud.today.mine';

interface Pending { item: TodayItem; action: TodayAction; input: TodayInput; timer: ReturnType<typeof setTimeout> }

const readMine = () => { try { return localStorage.getItem(MINE_KEY) !== 'false'; } catch { return true; } };

export default function TodayPage() {
  const navigate = useNavigate();
  const perms = useAuthStore((s) => s.permissions);
  const [mine, setMine] = useState(readMine);
  const [items, setItems] = useState<TodayItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState('all');
  const [hidden, setHidden] = useState<string[]>([]);
  const [selKey, setSelKey] = useState<string | null>(null);
  const [asking, setAsking] = useState<TodayAction | null>(null);
  const [input, setInput] = useState<TodayInput>({});
  const [toastText, setToastText] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [version, setVersion] = useState(0);
  const pending = useRef<Pending | null>(null);

  useEffect(() => {
    let live = true;
    unclaimedService.today(mine).then((r) => { if (live) { setItems(r); setError(null); } }).catch((e) => { if (live) setError(errorMessage(e)); });
    return () => { live = false; };
  }, [mine, version]);

  // New work slots in by itself; the countdowns move.
  useEffect(() => {
    const t = setInterval(() => { setNow(Date.now()); setVersion((v) => v + 1); }, 60_000);
    return () => clearInterval(t);
  }, []);

  const list = useMemo(() => visible(items ?? [], hidden, type), [items, hidden, type]);
  const current = list.find((i) => i.key === selKey) ?? list[0] ?? null;

  const commit = useCallback(async (p: Pending) => {
    try { if (p.action.run) await p.action.run(p.input); }
    catch (e) {
      toast.error(`${TYPE_LABEL[p.item.type]} not saved: ${errorMessage(e)}`);
      setHidden((h) => h.filter((k) => k !== p.item.key));
    }
  }, []);

  const flush = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    void commit(p);
  }, [commit]);

  // Leaving the page saves what is waiting.
  useEffect(() => () => flush(), [flush]);

  const choose = useCallback((item: TodayItem, action: TodayAction, given: TodayInput) => {
    if (!perms.includes(action.perm)) return;
    if (action.noteRequired && !given.note?.trim()) { setAsking(action); return; }
    if (!action.run && action.open) { navigate(action.open); return; }
    flush();
    const next = list[list.findIndex((i) => i.key === item.key) + 1] ?? null;
    setHidden((h) => [...h, item.key]);
    setSelKey(next?.key ?? null);
    setAsking(null);
    setInput({});
    const p: Pending = { item, action, input: given, timer: setTimeout(() => { pending.current = null; setToastText(null); void commit(p); }, UNDO_MS) };
    pending.current = p;
    setToastText(action.done);
    if (action.open) { flush(); navigate(action.open); }
  }, [commit, flush, list, navigate, perms]);

  const undo = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    setHidden((h) => h.filter((k) => k !== p.item.key));
    setSelKey(p.item.key);
    setToastText(null);
  }, []);

  const pick = useCallback((item: TodayItem, action: TodayAction) => {
    if (action.ask === 'none') return choose(item, action, {});
    setAsking(action);
    setInput(action.ask === 'when' ? { date: item.preferredDate ?? '', time: slotTime(item.preferredSlot), tokenNote: '' } : { note: '' });
  }, [choose]);

  // Keys: J and K move, 1 to 3 choose, U undoes, Escape closes the question.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const at = current ? list.findIndex((i) => i.key === current.key) : -1;
      if (e.key === 'j' && at < list.length - 1) { setSelKey(list[at + 1].key); setAsking(null); }
      else if (e.key === 'k' && at > 0) { setSelKey(list[at - 1].key); setAsking(null); }
      else if (e.key === 'u') undo();
      else if (e.key === 'Escape') setAsking(null);
      else if (current && ['1', '2', '3'].includes(e.key)) {
        const a = actionsFor(current).find((x) => x.key === e.key);
        if (a) { e.preventDefault(); pick(current, a); }
      } else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, list, pick, undo]);

  const counts = (id: string) => visible(items ?? [], hidden, id).length;
  const late = list.filter((i) => i.late).length;
  const toggleMine = (v: boolean) => { setMine(v); try { localStorage.setItem(MINE_KEY, String(v)); } catch { /* fine */ } };

  // Starting a call on a new request tells everyone it is being handled.
  const calling = (i: TodayItem) => {
    if (i.type === 'request' && i.status === 'new' && perms.includes('requests.handle')) void unclaimedService.outcome(i.refId, { status: 'calling', notify: false }).catch(() => undefined);
  };

  return (
    <div className="hw-page">
      <div className="hw-top">
        <div>
          <h1 className="hw-h1"><Sun size={24} /> Today</h1>
          <p className="hw-sub">All the work on unclaimed doctors in one list, most urgent first.</p>
        </div>
      </div>
      <CustomerTabs />
      <DoctorDekhoTabs />

      <div className="td-bar">
        <b className="td-count">{items ? (list.length ? `${list.length} to do` : 'Nothing to do') : 'Loading…'}</b>
        {items && list.length > 0 && <span className="ud-muted">{late} late · new work slots in by itself</span>}
        <span className="td-seg" role="group" aria-label="Whose work">
          <button type="button" aria-pressed={mine} className={mine ? 'on' : ''} onClick={() => toggleMine(true)}>Mine</button>
          <button type="button" aria-pressed={!mine} className={!mine ? 'on' : ''} onClick={() => toggleMine(false)}>Everyone</button>
        </span>
        <button type="button" className="hw-btn hw-sm" onClick={() => setVersion((v) => v + 1)} aria-label="Refresh"><RefreshCw size={14} /></button>
      </div>
      <div className="td-chips" role="tablist" aria-label="Kind of work">
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={type === id} className={`td-chip ${type === id ? 'on' : ''}`} onClick={() => { setType(id); setSelKey(null); }}>
            {label} · {counts(id)}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="hw-err">{error}</p>}

      <div className="td-split">
        <section className="td-list" aria-label="To do">
          {list.map((i) => (
            <button key={i.key} type="button" className={`td-row ${current?.key === i.key ? 'on' : ''}`} onClick={() => { setSelKey(i.key); setAsking(null); }}>
              <span className={`td-bar-mark ${i.late ? 'late' : i.dueAt && new Date(i.dueAt).getTime() - now < 3600_000 ? 'soon' : ''}`} />
              <span className="td-row-main">
                <span className="td-row-top"><span className={`td-kind ${i.type}`}>{TYPE_LABEL[i.type]}</span><b>{i.title}</b></span>
                <span className="ud-muted td-ellipsis">{i.subtitle}</span>
              </span>
              <span className={`td-due ${i.late ? 'late' : ''}`}>{i.dueAt ? dueText(i.dueAt, now) : ''}</span>
            </button>
          ))}
          {items && list.length === 0 && <div className="hw-empty">All done for now. New work appears here by itself.</div>}
          <div className="td-keys"><kbd>J</kbd> <kbd>K</kbd> next and previous · <kbd>1</kbd>–<kbd>3</kbd> outcome · <kbd>U</kbd> undo · <kbd>Ctrl K</kbd> find anything</div>
        </section>

        {current ? (
          <section className="td-now" aria-label={`${TYPE_LABEL[current.type]}: ${current.title}`}>
            <div className="td-row-top"><span className={`td-kind ${current.type}`}>{TYPE_LABEL[current.type]}</span><h2>{current.title}</h2>
              {current.dueAt && <span className={`td-due ${current.late ? 'late' : ''}`}>{dueText(current.dueAt, now)}</span>}</div>
            <div className="td-why">Why it is first: {current.why}</div>
            <dl className="hw-dl">{current.facts.map((f) => <div key={f.k} style={{ display: 'contents' }}><dt>{f.k}</dt><dd>{f.v}</dd></div>)}</dl>
            {current.callNumber
              ? <a className="td-call" href={`tel:${current.callNumber.replace(/[^\d+]/g, '')}`} onClick={() => calling(current)}><Phone size={18} /> Call {current.callWho} · {current.callNumber}</a>
              : <div className="hw-banner warn">No number on file for {current.callWho ?? 'this'}. Open the full screen to find one.</div>}
            <div className="ud-script"><b>Say:</b> {scriptFor(current)}</div>
            <div className="td-q">What happened?</div>
            <div className="td-outcomes">
              {actionsFor(current).map((a) => (
                <button key={a.key} type="button" className={`td-big ${a.key === '1' ? 'primary' : ''} ${asking?.key === a.key ? 'asking' : ''}`}
                  disabled={!perms.includes(a.perm)} title={perms.includes(a.perm) ? undefined : 'You don’t have permission for this'} onClick={() => pick(current, a)}>
                  <kbd>{a.key}</kbd> {a.label}
                </button>
              ))}
            </div>

            {asking && (
              <form className="td-ask" onSubmit={(e) => { e.preventDefault(); choose(current, asking, input); }}>
                {asking.ask === 'when' ? (
                  <>
                    <span className="ud-muted">Filled in from what the patient asked for. Change only what the clinic said differently.</span>
                    <div className="td-ask-row">
                      <label className="hw-field">Day<input type="date" required value={input.date ?? ''} onChange={(e) => setInput({ ...input, date: e.target.value })} /></label>
                      <label className="hw-field">Time<input type="time" value={input.time ?? ''} onChange={(e) => setInput({ ...input, time: e.target.value })} /></label>
                      {asking.key === '1' && <label className="hw-field" style={{ flex: '2 1 200px' }}>Token or note for the patient<input type="text" autoFocus value={input.tokenNote ?? ''} onChange={(e) => setInput({ ...input, tokenNote: e.target.value })} placeholder="Token 12, come by 5 pm" /></label>}
                    </div>
                  </>
                ) : (
                  <label className="hw-field">{asking.noteRequired ? 'Why (needed)' : 'Note (optional)'}<input type="text" autoFocus value={input.note ?? ''} onChange={(e) => setInput({ ...input, note: e.target.value })}
                    placeholder={current.type === 'claim' ? 'Called reception, confirmed' : 'What was said'} /></label>
                )}
                <button type="submit" className="hw-btn hw-btn-primary" disabled={asking.noteRequired && !input.note?.trim()}>{asking.label}: save and go to the next <kbd>Enter</kbd></button>
              </form>
            )}
            <Link className="hw-btn hw-sm" to={fullScreen(current)}><ExternalLink size={14} /> Open the full screen</Link>
          </section>
        ) : <section className="td-now hw-muted">{items ? 'Nothing selected.' : ''}</section>}
      </div>

      {toastText && (
        <div className="td-toast" role="status">
          <span>{toastText}</span>
          <button type="button" onClick={undo}>Undo</button>
        </div>
      )}
    </div>
  );
}

function fullScreen(i: TodayItem): string {
  switch (i.type) {
    case 'request': return '/doctors/requests';
    case 'help': return '/doctors/help-calls';
    case 'follow': return '/doctors/follow-ups';
    case 'claim': return '/doctors/claims';
    default: return `/doctors/unclaimed/${i.refId}`;
  }
}
