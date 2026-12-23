import axios from 'axios';
import { api } from '../../../services/api';
import { API_ENDPOINTS } from '../../../services/endpoints';

// How the WhatsApp bot's LLM calls are doing (CMS API: BotObservabilityController). Aggregates only: the bot's call log
// holds timings, providers and error kinds, never message text or phone numbers.

/** The windows the API offers, in hours. */
export const WINDOWS = [1, 6, 24, 72, 168] as const;
export type WindowHours = typeof WINDOWS[number];

export interface BotTaskRow {
    task: string;
    calls: number;
    okRate: number | null;
    p50Ms: number | null;
    p95Ms: number | null;
    p99Ms: number | null;
    fallbackRate: number | null;
}

export interface BotProviderRow {
    provider: string;
    /** Calls this provider answered. */
    callsAsFinal: number;
    /** Every error kind seen on its attempts (timeout, rate_limited, no_key, ...) and how often. */
    errors: Record<string, number>;
}

export interface BotHourRow {
    /** UTC, "yyyy-MM-ddTHH:00:00Z". */
    hour: string;
    calls: number;
    p95Ms: number | null;
    fallbacks: number;
    errors: number;
}

export interface BotObservabilitySummary {
    windowHours: number;
    generatedAt: string;
    /** False when the bot's database has no call-log table. */
    callLogAvailable: boolean;
    rowsInWindow: number;
    /** More calls than one read allows: the numbers cover only the newest ones. */
    truncated: boolean;
    byTask: BotTaskRow[];
    byProvider: BotProviderRow[];
    hourly: BotHourRow[];
    target: { p95Ms: number };
}

/** The API's own message when it has one (for example "The WhatsApp bot's call log cannot be read right now. ..."), else a plain sentence. */
export function problemText(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const message = (error.response?.data as { message?: unknown } | undefined)?.message;
        if (typeof message === 'string' && message.trim()) return message;
        if (error.response?.status === 403) return 'You do not have access to this page.';
    }
    return 'Could not load the bot health figures. Try again in a moment.';
}

export const botObservabilityService = {
    summary: (hours: number): Promise<BotObservabilitySummary> =>
        api.get<BotObservabilitySummary>(API_ENDPOINTS.BOT_OBSERVABILITY.SUMMARY, { params: { hours } }).then(r => r.data),
};
