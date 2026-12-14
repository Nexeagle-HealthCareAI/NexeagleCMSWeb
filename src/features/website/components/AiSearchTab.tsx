import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bot, Check, X } from 'lucide-react';
import type { WebsiteCan } from '../access';
import type { AiQuestion, AiSearch, Site } from '../types';
import { websiteError, websiteService } from '../services/websiteService';
import { n } from '../../keywords/keywordUtils';

// Manage Website → AI search: whether AI assistants can read the site (robots.txt, llms.txt), visits that came from them
// (Google Analytics), and what they answer to the questions people ask. Answers are recorded by a person or by Claude
// from what they actually saw; the CMS never fills them in by guesswork.

const ENGINES: { id: string; label: string }[] = [
  { id: 'chatgpt', label: 'ChatGPT' }, { id: 'gemini', label: 'Gemini' }, { id: 'google-ai', label: 'Google AI Overview' },
  { id: 'perplexity', label: 'Perplexity' }, { id: 'copilot', label: 'Copilot' }, { id: 'claude', label: 'Claude' }, { id: 'other', label: 'Other' },
];
const engineLabel = (e: string) => ENGINES.find(x => x.id === e)?.label ?? e;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'never');

function Record({ site, question, onSaved }: { site: Site; question: string; onSaved: () => void }) {
  const [engine, setEngine] = useState('chatgpt');
  const [mentioned, setMentioned] = useState(false);
  const [cited, setCited] = useState(false);
  const [others, setOthers] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await websiteService.saveAiCheck({ site, question, engine, mentioned, cited, others: others.trim() || undefined });
      toast.success('Recorded.');
      onSaved();
    } catch (e) { toast.error(websiteError(e)); } finally { setBusy(false); }
  };
  return (
    <div className="ws-ai-record" aria-label={`Record an answer to ${question}`}>
      <label>Assistant <select value={engine} onChange={e => setEngine(e.target.value)}>{ENGINES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
      <label className="gg-check"><input type="checkbox" checked={mentioned} onChange={e => setMentioned(e.target.checked)} /> Named the site</label>
      <label className="gg-check"><input type="checkbox" checked={cited} onChange={e => setCited(e.target.checked)} /> Linked to it</label>
      <input aria-label="Others it named" placeholder="Others it named (optional)" value={others} onChange={e => setOthers(e.target.value)} />
      <button type="button" className="hw-btn" disabled={busy} onClick={save}>Save</button>
    </div>
  );
}

export default function AiSearchTab({ site, can }: { site: Site; can: WebsiteCan }) {
  const [data, setData] = useState<AiSearch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    websiteService.ai(site).then(a => { if (live) { setData(a); setError(null); } }).catch(e => { if (live) setError(websiteError(e)); });
    return () => { live = false; };
  }, [site, version]);

  if (error && !data) return <p className="hw-err wa-pad">{error}</p>;
  if (!data) return <p className="hw-muted wa-pad">Loading…</p>;
  const visits = data.visits.reduce((a, v) => a + v.sessions, 0);
  const blocked = data.crawlers.filter(c => !c.allowed);

  return (
    <div className="wa-pad ws-wide">
      <div className="ws-tiles">
        <div className={`ws-tile${blocked.length ? ' ws-tile-bad' : ''}`}><span>AI crawlers</span><b>{blocked.length ? `${blocked.length} kept out` : 'All allowed'}</b><em>by robots.txt</em></div>
        <div className={`ws-tile${data.llmsTxt ? '' : ' ws-tile-warn'}`}><span>llms.txt</span><b>{data.llmsTxt ? 'Served' : 'Missing'}</b><em>{data.llmsTxt ? 'a guide to the site for AI' : `answered ${data.llmsTxtStatus || 'nothing'}`}</em></div>
        <div className="ws-tile"><span>Visits from AI</span><b>{n(visits)}</b><em>last 7 days</em></div>
        <div className="ws-tile"><span>Answers checked</span><b>{n(data.checked)}</b><em>{data.checked ? `named in ${data.mentioned}, linked in ${data.cited}` : 'last 30 days'}</em></div>
      </div>
      {data.robotsError && <p className="hw-err">{data.robotsError}</p>}

      <section className="ws-block" aria-label="Questions to ask AI assistants">
        <h3 className="ws-h3"><Bot size={16} /> Questions to ask AI assistants</h3>
        <p className="hw-muted wa-small">Ask each in ChatGPT, Gemini or Perplexity (or ask Claude to check them), then note whether the answer named or linked the site. Least recently checked first.</p>
        <ul className="ws-issues">
          {data.questions.map((q: AiQuestion) => (
            <li key={q.question} className="ws-issue">
              <div className="wa-row wa-between gg-wrap">
                <b>“{q.question}”</b>
                <span className="hw-muted wa-small">Checked {day(q.lastChecked)}{q.lastMentioned != null && (q.lastMentioned ? ' · named' : ' · not named')}</span>
              </div>
              <span className="hw-muted wa-small">{q.why}</span>
              {can.edit && (open === q.question
                ? <Record site={site} question={q.question} onSaved={() => { setOpen(null); setVersion(v => v + 1); }} />
                : <button type="button" className="hw-btn ws-small-btn" onClick={() => setOpen(q.question)}>Record an answer</button>)}
            </li>
          ))}
        </ul>
      </section>

      {data.checks.length > 0 && (
        <section className="ws-block" aria-label="Answers checked">
          <h3 className="ws-h3">Answers checked</h3>
          <ul className="ws-issues">
            {data.checks.slice(0, 20).map(c => (
              <li key={c.checkId} className="ws-issue">
                <span><b>{engineLabel(c.engine)}</b> · “{c.question}” · {c.mentioned ? <span className="ws-up">named{c.cited ? ' and linked' : ''}</span> : <span className="ws-down">not named</span>}</span>
                {c.others && <span className="hw-muted wa-small">Named instead: {c.others}</span>}
                <span className="hw-muted wa-small">{c.checkedBy}, {day(c.checkedAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ws-block" aria-label="AI crawlers">
        <h3 className="ws-h3">Who may read the site</h3>
        <ul className="ws-crawlers">
          {data.crawlers.map(c => (
            <li key={c.bot}>
              {c.allowed ? <Check size={14} className="ws-up" aria-label="allowed" /> : <X size={14} className="ws-down" aria-label="kept out" />}
              <b>{c.bot}</b><span className="hw-muted wa-small">{c.owner}: {c.use}</span>
            </li>
          ))}
        </ul>
        {data.visitsProblem ? <p className="hw-muted wa-small">{data.visitsProblem}</p> : data.visits.length > 0 && (
          <p className="wa-small">Visits from AI assistants this week: {data.visits.map(v => `${v.engine} ${n(v.sessions)} (was ${n(v.previousSessions)})`).join(', ')}.</p>
        )}
      </section>
    </div>
  );
}
