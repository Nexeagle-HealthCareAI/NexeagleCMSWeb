import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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
  it('opens on today’s work by name, and applies a waiting draft from its card', async () => {
    open();
    const list = await screen.findByRole('list', { name: 'To do today' });
    const first = within(list).getAllByRole('listitem')[0];
    expect(first).toHaveTextContent('Page text ready: Urologists in Purnia');
    expect(within(first).getByLabelText('What would go live')).toHaveTextContent('Best Urologist in Purnia: Book a Visit Today');
    expect(within(list).queryByText(/--f7445125/)).not.toBeInTheDocument();
    expect(within(list).getByText('On page two: Dr Md Taquedis Noori · Urology · Purnia')).toBeInTheDocument();

    await userEvent.click(within(first).getByRole('button', { name: 'Apply' }));
    expect(await screen.findByText(/Live\. Doctor Dekho shows it/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Page text ready: Urologists in Purnia')).not.toBeInTheDocument());
  });

  it('fixes a page-two page from Today with the CMS suggestion already filled in', async () => {
    open();
    const task = (await screen.findByText('On page two: Dr Md Taquedis Noori · Urology · Purnia')).closest('li')!;
    await userEvent.click(within(task).getByRole('button', { name: 'Fix it' }));
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    expect(await within(editor).findByText(/Suggested by the CMS/)).toBeInTheDocument();
    expect(within(editor).getByLabelText(/^Title/)).toHaveValue('Dr Md Taquedis Noori · Urology · Purnia: Timings, Fees and B');
    await userEvent.click(within(editor).getByRole('button', { name: 'Apply now' }));
    expect(await within(editor).findByText(/Live\. Doctor Dekho shows it/)).toBeInTheDocument();
  });

  it('shows each town as a card, folds quiet markets, and opens page text in place', async () => {
    open('/website/coverage');
    const towns = await screen.findByRole('list', { name: 'Towns' });
    const purnea = within(towns).getByRole('button', { name: /Purnea/ });
    expect(purnea).toHaveTextContent('Page two');
    expect(within(towns).getByRole('button', { name: /Katihar/ })).toHaveTextContent('No doctors yet');
    expect(within(towns).getByText(/No pages yet in Bhatta Bazar, Khazanchi Haat, Madhubani, Gulabbagh/)).toBeInTheDocument();

    await userEvent.click(purnea);
    await userEvent.click(within(towns).getByRole('button', { name: /Urology/ }));
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    expect(within(editor).getByText('Urology in Purnea')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Only places that need work'));
    expect(within(screen.getByRole('list', { name: 'Towns' })).queryByRole('button', { name: /Kishanganj/ })).not.toBeInTheDocument();
  });

  it('finds a page by name, with no address needed', async () => {
    open('/website/pages');
    await userEvent.type(await screen.findByLabelText('Find a page'), 'child');
    const pages = screen.getByRole('list', { name: 'Pages' });
    expect(within(pages).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(within(pages).getByRole('button', { name: /Child specialists in Kishanganj/ }));
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    expect(within(editor).getByText('Child specialists in Kishanganj')).toBeInTheDocument();
    expect(await within(editor).findByText(/Suggested by the CMS/)).toBeInTheDocument();
  });

  it('lets an editor send text for review but not put it live', async () => {
    Object.assign(can, { publish: false });
    open('/website/pages?path=%2Fspecialties%2Fpediatrics%2Fkishanganj-bihar');
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    await within(editor).findByText(/Suggested by the CMS/);
    expect(within(editor).queryByRole('button', { name: 'Apply now' })).not.toBeInTheDocument();
    await userEvent.click(within(editor).getByRole('button', { name: 'Send for review' }));
    expect(await within(editor).findByText(/Sent for review/)).toBeInTheDocument();
    expect(await screen.findByText('Draft waiting')).toBeInTheDocument();
  });

  it('adds sections, links, a Hindi intro and topics to a page, and puts them live', async () => {
    open('/website/pages?path=%2Fspecialties%2Fpediatrics%2Fkishanganj-bihar');
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    await userEvent.click(await within(editor).findByText('More on the page: sections, links, Hindi and topics'));
    await userEvent.click(within(editor).getByRole('button', { name: /Add a section/ }));
    await userEvent.type(within(editor).getByLabelText('Section 1 heading'), 'When to see a child specialist');
    await userEvent.type(within(editor).getByLabelText('Section 1 text'), 'Fever for more than three days.');
    await userEvent.click(within(editor).getByRole('button', { name: /Add a link/ }));
    await userEvent.type(within(editor).getByLabelText('Link 1 words'), 'Child specialists in Purnia');
    await userEvent.type(within(editor).getByLabelText('Link 1 address'), '/specialties/pediatrics/purnea-bihar');
    await userEvent.type(within(editor).getByLabelText('Intro in Hindi (हिंदी)'), 'किशनगंज में बच्चों के डॉक्टर');
    await userEvent.type(within(editor).getByLabelText(/What the page is about/), 'Pediatrics, Child health');
    await userEvent.click(within(editor).getByRole('button', { name: 'Apply now' }));
    expect(await within(editor).findByText(/Live\. Doctor Dekho shows it/)).toBeInTheDocument();
    expect(within(editor).getByLabelText('Section 1 heading')).toHaveValue('When to see a child specialist');
    expect(within(editor).getByLabelText(/What the page is about/)).toHaveValue('Pediatrics, Child health');
  });

  it('keeps the llms.txt lines as their own page with only the lines', async () => {
    open('/website/pages');
    await userEvent.click(await screen.findByRole('button', { name: 'llms.txt lines' }));
    const editor = await screen.findByRole('complementary', { name: 'Page text' });
    const lines = await within(editor).findByLabelText(/Lines added to Doctor Dekho’s llms\.txt/);
    expect(within(editor).queryByLabelText(/^Title/)).not.toBeInTheDocument();
    await userEvent.type(lines, 'Doctors are listed free of charge, for life.');
    await userEvent.click(within(editor).getByRole('button', { name: 'Save as draft' }));
    expect(await within(editor).findByText(/Saved as a draft/)).toBeInTheDocument();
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
    expect(screen.queryByText('Brand Studio')).not.toBeInTheDocument();
    expect(await screen.findByText('Start here today · Doctor Dekho')).toBeInTheDocument();
  });
});
