import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, Lightbulb } from 'lucide-react';
import type { GoogleAccount, GoogleAdsAdvice } from '../types';
import { googleError, googleService } from '../services/googleService';
import { ago, money } from '../googleUtils';

// Google → Ads → Suggestions: what to change in Google Ads, read from Google Ads, Keywords and Brand Studio
// (GoogleAdsAdviceService). Nothing is changed or spent from the CMS: each suggestion can be copied into Google Ads.

const copy = async (text: string, what: string) => {
  try { await navigator.clipboard.writeText(text); toast.success(what); } catch { toast.error('Could not copy; select the text and copy it.'); }
};

/** How Google Ads writes a negative keyword: "phrase" or [exact]. */
const negative = (term: string, match: 'phrase' | 'exact') => (match === 'phrase' ? `"${term}"` : `[${term}]`);

export default function AdsAdvice({ account }: { account: GoogleAccount }) {
  const [a, setA] = useState<GoogleAdsAdvice | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    googleService.adsAdvice(account.accountId).then(x => { if (live) { setA(x); setError(null); } }).catch(e => { if (live) setError(googleError(e)); });
    return () => { live = false; };
  }, [account.accountId]);

  if (error) return <p className="hw-err wa-small">Suggestions: {error}</p>;
  if (!a) return <p className="hw-muted wa-small">Looking for suggestions…</p>;
  const nothing = a.wasted.length === 0 && a.newKeywords.length === 0 && a.hints.length === 0 && a.adText.length === 0;
  const cur = a.currency;

  return (
    <section className="wa-chart-card gg-advice" aria-label="Suggestions">
      <div className="wa-row wa-between gg-wrap">
        <h3 className="wa-h3"><Lightbulb size={16} /> Suggestions</h3>
        <span className="hw-muted wa-small">Last 30 days{a.readAt ? `, read ${ago(a.readAt)} ago` : ''}. Make the changes in Google Ads; nothing is changed from here.</span>
      </div>
      {nothing && <p className="wa-small">Nothing to suggest right now.</p>}

      {a.hints.length > 0 && (
        <ul className="gg-hints">
          {a.hints.map(h => <li key={h.campaign + h.kind} className={`gg-hint-${h.kind}`}><b>{h.campaign}</b> {h.text}</li>)}
        </ul>
      )}

      {a.wasted.length > 0 && (
        <div className="gg-advice-block">
          <div className="wa-row wa-between gg-wrap">
            <h4 className="gg-h4">Stop paying for these searches · {money(a.wastedTotal, cur)} with no leads</h4>
            <button className="hw-btn" onClick={() => copy(a.wasted.map(w => negative(w.term, w.match)).join('\n'), 'Copied. Paste them into Google Ads → Negative keywords.')}>
              <Copy size={14} /> Copy all as negative keywords
            </button>
          </div>
          <ul className="gg-advice-list">
            {a.wasted.map(w => (
              <li key={w.term + w.match}>
                <code>{negative(w.term, w.match)}</code>
                <span>{money(w.cost, cur)} · {w.clicks} clicks{w.campaign ? ` · ${w.campaign}` : ''}</span>
                <span className="hw-muted wa-small">{w.why}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.newKeywords.length > 0 && (
        <div className="gg-advice-block">
          <div className="wa-row wa-between gg-wrap">
            <h4 className="gg-h4">Searched in your towns, but no ad covers them</h4>
            <button className="hw-btn" onClick={() => copy(a.newKeywords.map(k => k.text).join('\n'), 'Copied. Paste them into a Google Ads ad group.')}><Copy size={14} /> Copy all</button>
          </div>
          <ul className="gg-advice-list">
            {a.newKeywords.map(k => (
              <li key={k.text}>
                <b>{k.text}</b>
                <span>{k.searches != null ? `${k.searches.toLocaleString('en-IN')} searches a month` : ''}{k.highBid != null ? ` · top of page up to ${money(k.highBid, cur)} a click` : ''}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.adText.length > 0 && (
        <div className="gg-advice-block">
          <h4 className="gg-h4">Approved ad text from Brand Studio</h4>
          <ul className="gg-advice-list">
            {a.adText.map(t => (
              <li key={t.questionId}>
                <b>{t.question}</b>
                <span>{t.headlines.join(' | ')}</span>
                <span className="hw-muted wa-small">{t.descriptions.join(' ')}{t.fitsCampaign ? ` · fits ${t.fitsCampaign}` : ''}</span>
                <button className="wa-link" onClick={() => copy([...t.headlines, ...t.descriptions].join('\n'), 'Copied.')}>Copy</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
