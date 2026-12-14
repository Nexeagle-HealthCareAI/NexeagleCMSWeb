import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const can = vi.hoisted(() => ({ view: true, edit: true, publish: true }));
vi.mock('./access', () => ({
  WEBSITE_MOCK: true,
  canViewWebsite: () => true,
  websiteCan: () => ({ ...can }),
}));

import WebsitePage from './WebsitePage';
import MarketingHome from '../marketingHub/MarketingHome';
import { taskLink } from './websiteUtils';
import { useAuthStore } from '../../store/useAuthStore';

const open = (path = '/website') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/website" element={<WebsitePage />} />
        <Route path="/website/:tab" element={<WebsitePage />} />
        <Route path="/marketing" element={<MarketingHome />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  Object.assign(can, { view: true, edit: true, publish: true });
});

describe('Manage Website rules', () => {
  it('sends each kind of task to the place where it is done', () => {
    expect(taskLink({ kind: 'duplicate-doctor', title: '', detail: '', impressions: 0, priority: 1, action: '' }).to).toBe('/unclaimed');
    expect(taskLink({ kind: 'page-two', path: '/doctors/x', title: '', detail: '', impressions: 0, priority: 2, action: '' }).to).toBe('/website/pages?path=%2Fdoctors%2Fx');
    expect(taskLink({ kind: 'opportunity', title: '', detail: '', impressions: 0, priority: 2, action: '' }).label).toBe('Open in Keywords');
  });
});

describe('Manage Website', () => {
  it('opens on today’s work, most urgent first, with the search totals', async () => {
    open();
    const list = await screen.findByRole('list', { name: 'To do today' });
    const items = within(list).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Page text waiting to go live');
    expect(within(list).getByText('Two pages for Dr Asif Iqbal Neurology Purnea')).toBeInTheDocument();
    expect(within(list).getAllByRole('link', { name: 'Open Unclaimed doctors' }).length).toBeGreaterThan(0);
    expect(screen.getByText('Towns served')).toBeInTheDocument();
  });

  it('shows each Seemanchal town and market, and what each speciality page does', async () => {
    open('/website/coverage');
    const purnea = await screen.findByRole('button', { name: 'Purnea' });
    expect(screen.getByRole('button', { name: 'Katihar' }).closest('tr')).toHaveTextContent('No doctors yet');
    expect(screen.getByRole('button', { name: 'Madhubani' }).closest('tr')).toHaveTextContent('No pages yet');
    expect(purnea.closest('tr')).toHaveTextContent('Page two');

    await userEvent.click(purnea);
    expect(screen.getByText(/on page two/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Write page text' })[0]).toHaveAttribute('href', '/website/pages?path=%2Fspecialties%2Furology%2Fpurnea-bihar');

    await userEvent.click(screen.getByLabelText('Only places that need work'));
    expect(screen.queryByRole('button', { name: 'Kishanganj' })).not.toBeInTheDocument();
  });

  it('shows a draft from Claude beside the template, and applies it only when asked', async () => {
    open('/website/pages?path=%2Fspecialties%2Furology%2Fpurnea-bihar');
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    expect(await within(editor).findByDisplayValue('Best Urologist in Purnia: Book a Visit Today')).toBeInTheDocument();
    expect(within(editor).getByText(/Draft by Tasquil Noori \(via Claude\)/)).toBeInTheDocument();
    expect(within(editor).getByText(/shows Doctor Dekho’s own template text/)).toBeInTheDocument();
    expect(within(editor).getByLabelText('Question 1')).toHaveValue('Where can I see a urologist in Purnia?');

    await userEvent.click(within(editor).getByRole('button', { name: 'Apply the draft' }));
    expect(await within(editor).findByText(/Live\. Doctor Dekho shows it/)).toBeInTheDocument();
    expect(within(editor).queryByRole('button', { name: 'Apply the draft' })).not.toBeInTheDocument();
    expect(within(editor).getByText(/Live since/)).toBeInTheDocument();
  });

  it('lets an editor save a draft but not apply it', async () => {
    Object.assign(can, { publish: false });
    open('/website/pages');
    await userEvent.type(await screen.findByLabelText('Open a page by its address'), 'specialties/pediatrics/kishanganj-bihar');
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    await within(editor).findByText(/own template text/);
    await userEvent.type(within(editor).getByLabelText(/^Title/), 'Child Specialist in Kishanganj: Book a Visit');
    await userEvent.click(within(editor).getByRole('button', { name: 'Add a question' }));
    await userEvent.type(within(editor).getByLabelText('Question 1'), 'Is there a child specialist at Thana Chowk?');
    await userEvent.type(within(editor).getByLabelText('Answer 1'), 'Open a doctor to see the clinic and timings.');
    await userEvent.click(within(editor).getByRole('button', { name: 'Save draft' }));
    expect(await within(editor).findByText(/Draft saved\. Nothing changes on the site/)).toBeInTheDocument();
    expect(within(editor).queryByRole('button', { name: 'Apply the draft' })).not.toBeInTheDocument();
    expect(within(editor).getByText('Someone with permission to publish applies the draft.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '/specialties/pediatrics/kishanganj-bihar' })).toBeInTheDocument();
  });

  it('lists the places served and adds a market to a town', async () => {
    open('/website/places');
    const places = await screen.findByRole('list', { name: 'Places served' });
    expect(within(places).getByText('Forbesganj')).toBeInTheDocument();
    expect(within(places).getByText('Gulabbagh')).toBeInTheDocument();

    const form = screen.getByRole('complementary', { name: 'Add a place' });
    await userEvent.type(within(form).getByLabelText('Town'), 'Katihar');
    await userEvent.type(within(form).getByLabelText('Area or market (optional)'), 'Mirchaibari');
    await userEvent.click(within(form).getByRole('button', { name: 'Add' }));
    expect(await within(form).findByText('Mirchaibari, Katihar added.')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Places served' })).getByText('Mirchaibari')).toBeInTheDocument();
  });

  it('checks a page against a search phrase, problems first', async () => {
    open('/website/check');
    await userEvent.type(screen.getByLabelText('Page'), '/specialties/urology/purnea-bihar');
    await userEvent.type(screen.getByLabelText('Search phrase (optional)'), 'urologist in purnia');
    await userEvent.click(screen.getByRole('button', { name: 'Check' }));
    const result = await screen.findByRole('region', { name: 'Check result' });
    expect(within(result).getByRole('heading', { name: /of \d+ pass/ })).toBeInTheDocument();
    expect(within(result).getAllByRole('listitem')[0]).toHaveTextContent(/Description length|Keyword in the title|Enough text/);
  });
});

describe('Marketing home', () => {
  it('shows the sections the person can open and today’s first tasks', async () => {
    useAuthStore.setState({ permissions: ['website.view'] } as never);
    open('/marketing');
    expect(screen.getByRole('link', { name: /Manage Website/ })).toHaveAttribute('href', '/website');
    expect(screen.getByText('Brand Studio')).toBeInTheDocument();
    expect(await screen.findByText('Start here today · Doctor Dekho')).toBeInTheDocument();
  });
});
