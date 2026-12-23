import type { BotHourRow, BotObservabilitySummary, BotProviderRow, BotTaskRow } from '../services/botObservabilityService';

// What the cards and tables show, worked out from the API's per-task rows. Pure, so it is tested without a screen.

// Rounded on whole tenths (or seconds) of the milliseconds, not with toFixed, which turns 3.05 into "3.0".
export const fmtMs = (ms: number | null | undefined): string => {
    if (ms == null) return '—';
    if (ms < 1000) return `${ms} ms`;
    return ms >= 10000 ? `${Math.round(ms / 1000)} s` : `${(Math.round(ms / 100) / 10).toFixed(1)} s`;
};

/** 0.9733 → "97.3%". */
export const fmtRate = (rate: number | null | undefined): string =>
    rate == null ? '—' : `${(rate * 100).toFixed(rate === 1 || rate === 0 ? 0 : 1)}%`;

export const fmtCount = (n: number): string => n.toLocaleString('en-IN');

export const windowLabel = (hours: number): string =>
    hours === 1 ? '1 hour' : hours < 24 ? `${hours} hours` : hours === 24 ? '24 hours' : `${hours / 24} days`;

export const windowShort = (hours: number): string => (hours < 24 ? `${hours} h` : hours === 24 ? '24 h' : `${hours / 24} d`);

export const totalCalls = (tasks: BotTaskRow[]): number => tasks.reduce((n, t) => n + t.calls, 0);

/** A rate over all tasks, each task counted by its number of calls. null when there are no calls. */
export function weightedRate(tasks: BotTaskRow[], pick: (t: BotTaskRow) => number | null): number | null {
    const calls = totalCalls(tasks);
    if (calls === 0) return null;
    const sum = tasks.reduce((s, t) => s + (pick(t) ?? 0) * t.calls, 0);
    return Math.round((sum / calls) * 10000) / 10000;
}

/** The API gives p95 per task, not over all calls, so the card shows the slowest task and names it. */
export function slowestP95(tasks: BotTaskRow[]): { task: string; ms: number } | null {
    const withP95 = tasks.filter(t => t.p95Ms != null);
    if (withP95.length === 0) return null;
    const slow = withP95.reduce((a, b) => ((b.p95Ms as number) > (a.p95Ms as number) ? b : a));
    return { task: slow.task, ms: slow.p95Ms as number };
}

export const missesTarget = (ms: number | null | undefined, target: number): boolean => ms != null && ms > target;

export const errorTotal = (p: BotProviderRow): number => Object.values(p.errors).reduce((n, c) => n + c, 0);

/** "timeout 4, rate limited 2", most frequent first; "none" when there is nothing. */
export function errorText(p: BotProviderRow): string {
    const parts = Object.entries(p.errors).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([kind, count]) => `${kind.replace(/_/g, ' ')} ${count}`);
    return parts.length ? parts.join(', ') : 'none';
}

const IST = 'Asia/Kolkata';

/** "22 Dec, 5 pm" in India time, from a UTC hour such as "2026-12-22T11:30:00Z". */
export function istHourLabel(isoUtc: string): string {
    const d = new Date(isoUtc);
    if (Number.isNaN(d.getTime())) return isoUtc;
    const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST });
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', hour12: true, timeZone: IST }).toLowerCase();
    return `${date}, ${time}`;
}

/** "22 Dec, 5:30 pm IST". */
export function istStamp(isoUtc: string): string {
    const d = new Date(isoUtc);
    if (Number.isNaN(d.getTime())) return isoUtc;
    const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST });
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST }).toLowerCase();
    return `${date}, ${time} IST`;
}

export interface ChartPoint { label: string; hour: string; calls: number; okCalls: number; errors: number; fallbacks: number; p95Ms: number | null }

export const chartPoints = (hourly: BotHourRow[]): ChartPoint[] => hourly.map(h => ({
    label: istHourLabel(h.hour), hour: h.hour, calls: h.calls, okCalls: Math.max(0, h.calls - h.errors), errors: h.errors, fallbacks: h.fallbacks, p95Ms: h.p95Ms,
}));

export type ViewState = 'not-set-up' | 'empty' | 'data';

export function viewState(s: BotObservabilitySummary): ViewState {
    if (!s.callLogAvailable) return 'not-set-up';
    return s.rowsInWindow === 0 ? 'empty' : 'data';
}
