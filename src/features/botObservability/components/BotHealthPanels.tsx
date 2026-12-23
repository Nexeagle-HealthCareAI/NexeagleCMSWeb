import React from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, Gauge, Server, Zap } from 'lucide-react';
import type { BotObservabilitySummary } from '../services/botObservabilityService';
import {
    chartPoints, errorText, errorTotal, fmtCount, fmtMs, fmtRate, missesTarget, slowestP95, totalCalls, weightedRate, windowLabel,
} from '../utils/summaryMath';

// Colours used the same way in every chart and badge on this page.
const OK = '#16a34a';
const BAD = '#dc2626';
const SLOW = '#2563eb';

/** Four cards: calls, how many worked, the slowest task against the target, how often the backup provider was needed. */
export const SummaryCards: React.FC<{ summary: BotObservabilitySummary }> = ({ summary }) => {
    const tasks = summary.byTask;
    const slow = slowestP95(tasks);
    const late = slow ? missesTarget(slow.ms, summary.target.p95Ms) : false;
    return (
        <div className="insights-stat-grid">
            <div className="insights-stat-card">
                <div className="insights-stat-value">{fmtCount(totalCalls(tasks))}</div>
                <div className="insights-stat-label"><Zap size={12} className="insights-title-icon" />LLM calls in the last {windowLabel(summary.windowHours)}</div>
            </div>
            <div className="insights-stat-card">
                <div className="insights-stat-value">{fmtRate(weightedRate(tasks, t => t.okRate))}</div>
                <div className="insights-stat-label"><Activity size={12} className="insights-title-icon" />Calls that got an answer</div>
            </div>
            <div className={`insights-stat-card ${late ? 'bot-health-late' : ''}`}>
                <div className="insights-stat-value">{slow ? fmtMs(slow.ms) : '—'}</div>
                <div className="insights-stat-label">
                    <Gauge size={12} className="insights-title-icon" />Slowest task, p95{slow ? ` (${slow.task})` : ''}
                </div>
                <div className="bot-health-sub">{late ? 'Over' : 'Within'} the {fmtMs(summary.target.p95Ms)} target</div>
            </div>
            <div className="insights-stat-card">
                <div className="insights-stat-value">{fmtRate(weightedRate(tasks, t => t.fallbackRate))}</div>
                <div className="insights-stat-label"><Server size={12} className="insights-title-icon" />Calls that needed the backup provider</div>
            </div>
        </div>
    );
};

/** One row per task (classify, phrase, ...): how many, how many worked, how fast. */
export const TaskTable: React.FC<{ summary: BotObservabilitySummary }> = ({ summary }) => (
    <div className="insights-mini-table-card">
        <h3 className="insights-mini-table-title">By task</h3>
        <div className="bot-health-table-wrap">
            <table className="bot-health-table">
                <thead>
                    <tr><th>Task</th><th>Calls</th><th>Answered</th><th>p50</th><th>p95</th><th>p99</th><th>Backup used</th></tr>
                </thead>
                <tbody>
                    {summary.byTask.map(t => (
                        <tr key={t.task}>
                            <th scope="row">{t.task}</th>
                            <td>{fmtCount(t.calls)}</td>
                            <td>{fmtRate(t.okRate)}</td>
                            <td>{fmtMs(t.p50Ms)}</td>
                            <td className={missesTarget(t.p95Ms, summary.target.p95Ms) ? 'bot-health-late-text' : undefined}>{fmtMs(t.p95Ms)}</td>
                            <td>{fmtMs(t.p99Ms)}</td>
                            <td>{fmtRate(t.fallbackRate)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </div>
);

/** One row per provider (Groq, Sarvam, ...): calls it answered and every kind of error seen on it. */
export const ProviderTable: React.FC<{ summary: BotObservabilitySummary }> = ({ summary }) => (
    <div className="insights-mini-table-card">
        <h3 className="insights-mini-table-title">By provider</h3>
        {summary.byProvider.length === 0 ? <div className="insights-empty">No provider details in this window.</div> : (
            <div className="bot-health-table-wrap">
                <table className="bot-health-table">
                    <thead><tr><th>Provider</th><th>Calls answered</th><th>Failed attempts</th><th>What went wrong</th></tr></thead>
                    <tbody>
                        {summary.byProvider.map(p => (
                            <tr key={p.provider}>
                                <th scope="row">{p.provider}</th>
                                <td>{fmtCount(p.callsAsFinal)}</td>
                                <td className={errorTotal(p) > 0 ? 'bot-health-late-text' : undefined}>{fmtCount(errorTotal(p))}</td>
                                <td>{errorText(p)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )}
    </div>
);

/** Calls per hour (answered and failed) and the slowest-5% time per hour against the target. India time on the axis. */
export const HourlyCharts: React.FC<{ summary: BotObservabilitySummary }> = ({ summary }) => {
    const data = chartPoints(summary.hourly);
    if (data.length === 0) return null;
    return (
        <div className="insights-mini-table-card">
            <h3 className="insights-mini-table-title">By hour (India time)</h3>
            <div className="bot-health-chart" role="img" aria-label="LLM calls per hour: answered and failed">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid vertical={false} stroke="#eef2f6" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} minTickGap={16} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={40} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="okCalls" name="Answered" stackId="c" fill={OK} />
                        <Bar dataKey="errors" name="No answer" stackId="c" fill={BAD} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="bot-health-chart" role="img" aria-label={`Slowest 5 percent of calls per hour against the ${summary.target.p95Ms} millisecond target`}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid vertical={false} stroke="#eef2f6" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} minTickGap={16} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={50} tickFormatter={(v: number) => fmtMs(v)} />
                        <Tooltip formatter={(v) => fmtMs(typeof v === 'number' ? v : null)} />
                        <Legend />
                        <ReferenceLine y={summary.target.p95Ms} stroke={BAD} strokeDasharray="4 4" label={{ value: `target ${fmtMs(summary.target.p95Ms)}`, position: 'insideTopRight', fontSize: 11, fill: BAD }} />
                        <Line type="monotone" dataKey="p95Ms" name="p95 per hour" stroke={SLOW} strokeWidth={2} dot={{ r: 2 }} connectNulls />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};
