import { describe, expect, it } from 'vitest';
import type { BotObservabilitySummary, BotProviderRow, BotTaskRow } from '../services/botObservabilityService';
import {
    chartPoints, errorText, errorTotal, fmtCount, fmtMs, fmtRate, istHourLabel, istStamp, missesTarget, slowestP95, totalCalls, viewState, weightedRate, windowLabel, windowShort,
} from './summaryMath';

const task = (over: Partial<BotTaskRow>): BotTaskRow => ({ task: 'classify', calls: 10, okRate: 1, p50Ms: 200, p95Ms: 900, p99Ms: 1200, fallbackRate: 0, ...over });
const summary = (over: Partial<BotObservabilitySummary>): BotObservabilitySummary => ({
    windowHours: 24, generatedAt: '2026-12-22T12:00:00Z', callLogAvailable: true, rowsInWindow: 0, truncated: false, byTask: [], byProvider: [], hourly: [], target: { p95Ms: 3000 }, ...over,
});

describe('bot health numbers', () => {
    it('writes times in ms up to a second, then in seconds', () => {
        expect(fmtMs(null)).toBe('—');
        expect(fmtMs(0)).toBe('0 ms');
        expect(fmtMs(999)).toBe('999 ms');
        expect(fmtMs(1000)).toBe('1.0 s');
        expect(fmtMs(3050)).toBe('3.1 s');
        expect(fmtMs(12400)).toBe('12 s');
    });

    it('writes rates as percentages, whole at 0 and 100', () => {
        expect(fmtRate(null)).toBe('—');
        expect(fmtRate(1)).toBe('100%');
        expect(fmtRate(0)).toBe('0%');
        expect(fmtRate(0.9733)).toBe('97.3%');
    });

    it('groups digits the Indian way and names the windows', () => {
        expect(fmtCount(1234567)).toBe('12,34,567');
        expect([1, 6, 24, 72, 168].map(windowLabel)).toEqual(['1 hour', '6 hours', '24 hours', '3 days', '7 days']);
        expect([1, 6, 24, 72, 168].map(windowShort)).toEqual(['1 h', '6 h', '24 h', '3 d', '7 d']);
    });

    it('counts calls and weights a rate by calls', () => {
        const tasks = [task({ calls: 90, okRate: 1 }), task({ task: 'phrase', calls: 10, okRate: 0.5 })];
        expect(totalCalls(tasks)).toBe(100);
        expect(weightedRate(tasks, t => t.okRate)).toBe(0.95);
        expect(weightedRate([], t => t.okRate)).toBeNull();
        expect(weightedRate([task({ calls: 4, fallbackRate: null })], t => t.fallbackRate)).toBe(0);
    });

    it('names the slowest task, and none when no task has a p95', () => {
        expect(slowestP95([task({ p95Ms: 900 }), task({ task: 'phrase', p95Ms: 4200 })])).toEqual({ task: 'phrase', ms: 4200 });
        expect(slowestP95([task({ p95Ms: null })])).toBeNull();
        expect(slowestP95([])).toBeNull();
    });

    it('says a task misses the target only when it is over it', () => {
        expect(missesTarget(3001, 3000)).toBe(true);
        expect(missesTarget(3000, 3000)).toBe(false);
        expect(missesTarget(null, 3000)).toBe(false);
    });

    it('lists provider errors, most frequent first', () => {
        const p: BotProviderRow = { provider: 'groq', callsAsFinal: 5, errors: { rate_limited: 2, timeout: 4, no_key: 2 } };
        expect(errorTotal(p)).toBe(8);
        expect(errorText(p)).toBe('timeout 4, no key 2, rate limited 2');
        expect(errorText({ provider: 'sarvam', callsAsFinal: 1, errors: {} })).toBe('none');
        expect(errorTotal({ provider: 'sarvam', callsAsFinal: 1, errors: {} })).toBe(0);
    });

    it('shows hours in India time', () => {
        expect(istHourLabel('2026-12-22T11:00:00Z')).toBe('22 Dec, 4 pm');
        expect(istHourLabel('2026-12-22T19:00:00Z')).toBe('23 Dec, 12 am');
        expect(istStamp('2026-12-22T12:00:00Z')).toBe('22 Dec, 5:30 pm IST');
        expect(istHourLabel('not a date')).toBe('not a date');
    });

    it('turns hourly rows into chart points with answered = calls - errors, never below zero', () => {
        const [a, b] = chartPoints([
            { hour: '2026-12-22T11:00:00Z', calls: 10, p95Ms: 800, fallbacks: 1, errors: 3 },
            { hour: '2026-12-22T12:00:00Z', calls: 2, p95Ms: null, fallbacks: 0, errors: 5 },
        ]);
        expect(a).toMatchObject({ okCalls: 7, errors: 3, calls: 10, p95Ms: 800 });
        expect(b.okCalls).toBe(0);
    });

    it('tells the three screens apart: not set up, empty, data', () => {
        expect(viewState(summary({ callLogAvailable: false }))).toBe('not-set-up');
        expect(viewState(summary({ rowsInWindow: 0 }))).toBe('empty');
        expect(viewState(summary({ rowsInWindow: 3 }))).toBe('data');
    });
});
