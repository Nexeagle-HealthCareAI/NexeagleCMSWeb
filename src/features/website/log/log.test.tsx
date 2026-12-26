import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SiteChanges } from './changeLogService';
import { taskLink } from '../websiteUtils';

const now = new Date().toISOString();
let log: SiteChanges;
let canUndo = true;
const undo = vi.fn<(id: string) => Promise<{ message: string }>>(async () => ({ message: 'Undone.' }));

vi.mock('./changeLogService', async () => {
  const real = await vi.importActual<typeof import('./changeLogService')>('./changeLogService');
  return { ...real, changeLogService: { list: async () => ({ data: log, canUndo }), undo: (id: string) => undo(id) } };
});

import LogTab from './LogTab';

describe('Manage Website → Log', () => {
  beforeEach(() => {
    canUndo = true;
    undo.mockClear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    log = {
      site: 'doctordekho', automaticToday: 3, dailyLimit: 10, better: 1, worse: 1, same: 0, waiting: 1,
      items: [
        { changeId: 'a', kind: 'page-text', path: '/specialties/urology/purnea-bihar', url: 'https://doctordekho.nexeagle.com/specialties/urology/purnea-bihar',
          title: 'Page text: /specialties/urology/purnea-bihar', why: 'Shown 900 times at position 11', byName: 'Tasquil (via Claude)', automatic: true,
          changed: ['Title: Urologists in Purnia → Urologists in Purnia, Bihar'], canUndo: true, measureOn: '2027-01-18', createdAt: now },
        { changeId: 'b', kind: 'page-text', path: '/doctors/x', title: 'Page text: /doctors/x', byName: 'Alisha', automatic: false, changed: ['Intro: (none) → Clinic hours'],
          canUndo: false, undoNote: 'The page has changed again since; undo the newer change first.', verdict: 'worse',
          before: { impressions: 300, clicks: 10, position: 6 }, after: { impressions: 280, clicks: 4, position: 9.1 }, createdAt: now },
        { changeId: 'c', kind: 'pull-request', title: 'Code change #12: FAQ block', byName: 'Tasquil (via Claude)', automatic: true, changed: [], pullNumber: 12,
          canUndo: false, verdict: null, createdAt: now },
      ],
    };
  });

  it('shows the day’s allowance, what changed and the result', async () => {
    render(<LogTab site="doctordekho" />);
    const summary = await screen.findByRole('region', { name: 'Summary' });
    expect(summary).toHaveTextContent('3 of 10');
    const first = screen.getByRole('listitem', { name: /urology\/purnea-bihar/ });
    expect(within(first).getByText('Title: Urologists in Purnia → Urologists in Purnia, Bihar')).toBeInTheDocument();
    expect(within(first).getByText(/Result on/)).toBeInTheDocument();
    expect(within(first).getByText(/automatic/)).toBeInTheDocument();
    const second = screen.getByRole('listitem', { name: /doctors\/x/ });
    expect(within(second).getByText('Worse')).toBeInTheDocument();
    expect(within(second).getByText(/position 9.1/)).toBeInTheDocument();
    expect(within(second).getByRole('button', { name: /Undo/ })).toBeDisabled();
    expect(within(screen.getByRole('listitem', { name: /Code change #12/ })).queryByRole('button', { name: /Undo/ })).not.toBeInTheDocument();
  });

  it('undoes a change, and hides Undo without the publish permission', async () => {
    const { unmount } = render(<LogTab site="doctordekho" />);
    const first = await screen.findByRole('listitem', { name: /urology\/purnea-bihar/ });
    await userEvent.click(within(first).getByRole('button', { name: /Undo/ }));
    await waitFor(() => expect(undo).toHaveBeenCalledWith('a'));
    unmount();
    canUndo = false;
    render(<LogTab site="doctordekho" />);
    expect(await screen.findByRole('region', { name: 'Summary' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Undo/ })).not.toBeInTheDocument();
  });

  it('filters to automatic changes, and Today links a change that did worse here', async () => {
    render(<LogTab site="doctordekho" />);
    await screen.findByRole('region', { name: 'Summary' });
    await userEvent.click(screen.getByLabelText('Only automatic'));
    expect(screen.queryByRole('listitem', { name: /doctors\/x/ })).not.toBeInTheDocument();
    expect(taskLink({ kind: 'change-worse', title: '', detail: '', impressions: 0, priority: 2, action: '' }).to).toBe('/website/log');
    expect(taskLink({ kind: 'deploy', title: '', detail: '', impressions: 0, priority: 1, action: '' }).to).toBe('/website/deploys');
  });
});
