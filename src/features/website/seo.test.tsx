import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';

const can = vi.hoisted(() => ({ view: true, edit: true, publish: true }));
vi.mock('./access', () => ({
  WEBSITE_MOCK: true,
  canViewWebsite: () => true,
  websiteCan: () => ({ ...can }),
}));

import WebsitePage from './WebsitePage';
import { resetMockSeo } from './services/mockWebsite';
import { taskLink } from './websiteUtils';

const open = (tab: string) =>
  render(
    <MemoryRouter initialEntries={[`/website/${tab}`]}>
      <Routes><Route path="/website/:tab" element={<WebsitePage />} /></Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  resetMockSeo();
  Object.assign(can, { view: true, edit: true, publish: true });
});

describe('Manage Website → SEO monitor', () => {
  it('shows each town on Google, what dropped and climbed, and the weekly report to copy', async () => {
    const user = userEvent.setup();
    open('ranks');
    const table = await screen.findByRole('table', { name: 'Towns on Google' });
    expect(within(table).getByRole('rowheader', { name: /Purnea/ })).toBeInTheDocument();
    const drops = screen.getByRole('region', { name: 'Needs a look' });
    expect(within(drops).getByText(/Fell off Google's first page: from 7.9 to 12.4/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Going up' })).getByText(/kidney stone doctor purnia/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Make it now' }));
    expect(await screen.findByText(/week to 12 Dec/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Copy/ }));
    expect(await navigator.clipboard.readText()).toContain('week to 12 Dec');
  });

  it('lists site problems busiest first and filters them by kind', async () => {
    const user = userEvent.setup();
    open('health');
    expect(await screen.findByText('99.8%')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Problems' });
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('The page is gone (404) but still in the sitemap.');
    await user.click(screen.getByRole('button', { name: /Near-copies/ }));
    expect(within(screen.getByRole('list', { name: 'Problems' })).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText(/→ \/specialties\/urology\/purnea-bihar/)).toBeInTheDocument();
  });

  it('tells Bing about new and changed pages in one tap', async () => {
    const user = userEvent.setup();
    open('health');
    const bing = await screen.findByRole('region', { name: 'Bing' });
    expect(within(bing).getByText(/14 new or changed since/)).toBeInTheDocument();
    await user.click(within(bing).getByRole('button', { name: 'Send 14 now' }));
    expect(await within(screen.getByRole('region', { name: 'Bing' })).findByRole('button', { name: 'Nothing new to send' })).toBeDisabled();
  });

  it('records what an AI assistant answered to a question people ask', async () => {
    const user = userEvent.setup();
    open('ai');
    expect(await screen.findByText('Missing')).toBeInTheDocument();   // llms.txt
    const q = screen.getAllByRole('listitem').find(li => li.textContent?.includes('kidney stone treatment in purnia'))!;
    await user.click(within(q).getByRole('button', { name: 'Record an answer' }));
    const form = screen.getByLabelText('Record an answer to kidney stone treatment in purnia');
    await user.selectOptions(within(form).getByRole('combobox'), 'perplexity');
    await user.click(within(form).getByLabelText(/Linked to it/));
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    const checked = await screen.findByRole('region', { name: 'Answers checked' });
    await waitFor(() => expect(within(checked).getByText(/named and linked/)).toBeInTheDocument());
    expect(within(checked).getByText('Perplexity')).toBeInTheDocument();
  });

  it('adds Hindi and Hinglish names, Devanagari only for Hindi', async () => {
    const user = userEvent.setup();
    const refused = vi.spyOn(toast, 'error');
    open('hindi');
    const row = await screen.findByRole('listitem', { name: 'Vertigo' });
    await user.type(within(row).getByLabelText('Hindi'), 'chakkar');
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(refused).toHaveBeenCalledWith(expect.stringMatching(/Devanagari/)));
    const hindi = within(row).getByLabelText('Hindi');
    await user.clear(hindi);
    await user.type(hindi, 'चक्कर आना');
    await user.type(within(row).getByLabelText('Hinglish'), 'Chakkar, sar ghumna');
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('listitem', { name: 'Vertigo' })).toHaveTextContent('Hindi pages on'));
  });

  it('puts the monitor\'s items in Today\'s one list, each linked to where it is done', async () => {
    open('today');
    const list = await screen.findByRole('list', { name: 'To do today' });
    expect(within(list).getByText(/child specialist kishanganj/)).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'Add Hindi names' })).toHaveAttribute('href', '/website/hindi');
    expect(taskLink({ kind: 'review-waiting', title: '', detail: '', impressions: 0, priority: 1, action: '' }).to).toBe('/google/reviews');
    expect(taskLink({ kind: 'schema', title: '', detail: '', impressions: 0, priority: 2, action: '' }).to).toBe('/website/health');
  });

  it('lets a viewer read but not record or save', async () => {
    Object.assign(can, { edit: false });
    open('ai');
    await screen.findByText('Missing');
    expect(screen.queryByRole('button', { name: 'Record an answer' })).not.toBeInTheDocument();
  });
});
