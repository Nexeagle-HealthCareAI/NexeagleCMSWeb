import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { BotObservabilitySummary } from '../services/botObservabilityService';

const svc = vi.hoisted(() => ({ summary: vi.fn() }));
vi.mock('../services/botObservabilityService', async (original) => ({ ...(await original<object>()), botObservabilityService: svc }));
vi.mock('recharts', async (original) => {
    const real = await original<typeof import('recharts')>();
    // jsdom has no layout: give the charts a fixed size.
    return { ...real, ResponsiveContainer: ({ children }: { children: React.ReactElement }) => <div style={{ width: 800, height: 260 }}>{children}</div> };
});

import BotHealthPage from './BotHealthPage';

const data = (over: Partial<BotObservabilitySummary> = {}): BotObservabilitySummary => ({
    windowHours: 24, generatedAt: '2026-12-22T12:00:00Z', callLogAvailable: true, rowsInWindow: 100, truncated: false, target: { p95Ms: 3000 },
    byTask: [
        { task: 'classify', calls: 90, okRate: 0.9778, p50Ms: 310, p95Ms: 1200, p99Ms: 2500, fallbackRate: 0.05 },
        { task: 'phrase', calls: 10, okRate: 1, p50Ms: 800, p95Ms: 4200, p99Ms: 5000, fallbackRate: 0 },
    ],
    byProvider: [
        { provider: 'groq', callsAsFinal: 80, errors: { timeout: 3, rate_limited: 1 } },
        { provider: 'sarvam', callsAsFinal: 18, errors: {} },
    ],
    hourly: [
        { hour: '2026-12-22T10:00:00Z', calls: 40, p95Ms: 1500, fallbacks: 2, errors: 1 },
        { hour: '2026-12-22T11:00:00Z', calls: 60, p95Ms: 4000, fallbacks: 3, errors: 1 },
    ],
    ...over,
});

const open = () => render(<MemoryRouter><BotHealthPage /></MemoryRouter>);

describe('Bot health page', () => {
    beforeEach(() => { svc.summary.mockReset(); });

    it('shows the cards, both tables and the charts for the default 24 hours', async () => {
        svc.summary.mockResolvedValue(data());
        open();
        expect(screen.getByText('Loading…')).toBeInTheDocument();
        expect(await screen.findByText('LLM calls in the last 24 hours')).toBeInTheDocument();
        expect(svc.summary).toHaveBeenCalledWith(24);

        // 90 + 10 calls; answered = (90 * 0.9778 + 10 * 1) / 100 = 98.0%; backup = 4.5%
        expect(screen.getByText('100')).toBeInTheDocument();
        expect(screen.getByText('98.0%')).toBeInTheDocument();
        expect(screen.getByText('4.5%')).toBeInTheDocument();
        // the slowest task is named and is over the 3 s target
        expect(screen.getAllByText('4.2 s')).toHaveLength(2); // the card and the phrase row of the table
        expect(screen.getByText(/Slowest task, p95 \(phrase\)/)).toBeInTheDocument();
        expect(screen.getByText('Over the 3.0 s target')).toBeInTheDocument();

        const rows = screen.getAllByRole('row');
        expect(rows.some(r => within(r).queryByText('classify'))).toBe(true);
        expect(screen.getByText('timeout 3, rate limited 1')).toBeInTheDocument();
        expect(screen.getByText('none')).toBeInTheDocument();
        expect(screen.getAllByRole('img', { name: /calls per hour/i }).length).toBeGreaterThan(0);
        expect(screen.getByRole('img', { name: /Slowest 5 percent of calls per hour/ })).toBeInTheDocument();
        expect(screen.getByText(/Updated 22 Dec, 5:30 pm IST/)).toBeInTheDocument();
    });

    it('asks again when another window is picked, and marks the chosen one', async () => {
        const user = userEvent.setup();
        svc.summary.mockResolvedValue(data());
        open();
        await screen.findByText('LLM calls in the last 24 hours');
        svc.summary.mockResolvedValue(data({ windowHours: 168 }));
        await user.click(screen.getByRole('button', { name: '7 d' }));
        await waitFor(() => expect(svc.summary).toHaveBeenLastCalledWith(168));
        expect(await screen.findByText('LLM calls in the last 7 days')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '7 d' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: '24 h' })).toHaveAttribute('aria-pressed', 'false');
    });

    it('reads again on Refresh', async () => {
        const user = userEvent.setup();
        svc.summary.mockResolvedValue(data());
        open();
        await screen.findByText('LLM calls in the last 24 hours');
        await user.click(screen.getByRole('button', { name: /Refresh/ }));
        await waitFor(() => expect(svc.summary).toHaveBeenCalledTimes(2));
    });

    it('says so, instead of showing zeros, when the window has no calls', async () => {
        svc.summary.mockResolvedValue(data({ rowsInWindow: 0, byTask: [], byProvider: [], hourly: [] }));
        open();
        expect(await screen.findByText(/No LLM calls in the last 24 h/)).toBeInTheDocument();
        expect(screen.queryByText('By task')).not.toBeInTheDocument();
    });

    it('says the call log is not set up when the table is missing', async () => {
        svc.summary.mockResolvedValue(data({ callLogAvailable: false, rowsInWindow: 0, byTask: [], byProvider: [], hourly: [] }));
        open();
        expect(await screen.findByText(/call log is not set up/)).toBeInTheDocument();
    });

    it('warns when the figures cover only the newest calls', async () => {
        svc.summary.mockResolvedValue(data({ truncated: true, rowsInWindow: 100000 }));
        open();
        expect(await screen.findByText(/more than 1,00,000 calls/)).toBeInTheDocument();
    });

    it('shows the API\'s own message when the bot database cannot be read', async () => {
        svc.summary.mockRejectedValue({ isAxiosError: true, response: { status: 503, data: { message: "The WhatsApp bot's call log cannot be read right now. login failed" } } });
        open();
        expect(await screen.findByRole('alert')).toHaveTextContent(/cannot be read right now/);
    });

    it('shows a plain sentence for any other failure', async () => {
        svc.summary.mockRejectedValue(new Error('network'));
        open();
        expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the bot health figures');
    });
});
