import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import '../../insights/components/Insights.css';
import '../components/BotHealth.css';
import { HourlyCharts, ProviderTable, SummaryCards, TaskTable } from '../components/BotHealthPanels';
import { botObservabilityService, problemText, WINDOWS, type BotObservabilitySummary, type WindowHours } from '../services/botObservabilityService';
import { fmtCount, istStamp, viewState, windowShort } from '../utils/summaryMath';

/** How the WhatsApp bot's LLM calls are doing, for a chosen window. Read only: nothing on this page changes the bot. */
const BotHealthPage: React.FC = () => {
    const [hours, setHours] = useState<WindowHours>(24);
    const [summary, setSummary] = useState<BotObservabilitySummary | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [loadedFor, setLoadedFor] = useState<string | null>(null);
    const [reloads, setReloads] = useState(0);

    useEffect(() => {
        let alive = true;
        const key = `${hours}|${reloads}`;
        botObservabilityService.summary(hours)
            .then(s => { if (alive) { setSummary(s); setProblem(null); } })
            .catch(e => { if (alive) setProblem(problemText(e)); })
            .finally(() => { if (alive) setLoadedFor(key); });
        return () => { alive = false; };
    }, [hours, reloads]);
    const loading = loadedFor !== `${hours}|${reloads}`;
    const state = summary ? viewState(summary) : null;

    return (
        <div className="ne-page">
            <header className="ne-page-head">
                <div>
                    <h1>Bot health</h1>
                    <p>How the WhatsApp bot's LLM calls are doing: how many, how fast, and what went wrong. Numbers only, no patient messages.</p>
                </div>
            </header>

            <div className="insights-filter-row">
                <div className="insights-filter-toggle" role="group" aria-label="Time window">
                    {WINDOWS.map(h => (
                        <button key={h} type="button" className={`insights-filter-btn ${hours === h ? 'active' : ''}`} aria-pressed={hours === h} onClick={() => setHours(h)}>
                            {windowShort(h)}
                        </button>
                    ))}
                </div>
                <button type="button" className="insights-filter-btn bot-health-refresh" onClick={() => setReloads(n => n + 1)} disabled={loading}>
                    <RefreshCw size={13} aria-hidden /> Refresh
                </button>
                {summary && <span className="insights-card-note bot-health-stamp">Updated {istStamp(summary.generatedAt)}</span>}
            </div>

            {loading && !summary ? <div className="insights-empty">Loading…</div> : problem ? (
                <div className="insights-empty" role="alert">{problem}</div>
            ) : summary && state === 'not-set-up' ? (
                <div className="insights-empty" role="status">The bot's call log is not set up in this database yet, so there is nothing to show.</div>
            ) : summary && state === 'empty' ? (
                <div className="insights-empty" role="status">
                    No LLM calls in the last {windowShort(hours)}. If the bot has been busy, the call log may be switched off (it is turned on with LLM_CALL_LOG=1 while the gateway is in shadow or on mode).
                </div>
            ) : summary ? (
                <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.15s' }}>
                    {summary.truncated && (
                        <p className="insights-warning" role="status">
                            There are more than {fmtCount(summary.rowsInWindow)} calls in this window. The figures cover the newest {fmtCount(summary.rowsInWindow)} only; pick a shorter window for the full picture.
                        </p>
                    )}
                    <SummaryCards summary={summary} />
                    <TaskTable summary={summary} />
                    <ProviderTable summary={summary} />
                    <HourlyCharts summary={summary} />
                </div>
            ) : null}
        </div>
    );
};

export default BotHealthPage;
