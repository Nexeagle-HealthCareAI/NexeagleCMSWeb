import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('./access', () => ({
  WEBSITE_MOCK: true,
  canViewWebsite: () => true,
  websiteCan: () => ({ view: true, edit: true, publish: false }),
}));

import WebsitePage from './WebsitePage';

const open = () => render(
  <MemoryRouter initialEntries={['/website/progress']}>
    <Routes><Route path="/website/:tab" element={<WebsitePage />} /></Routes>
  </MemoryRouter>,
);

describe('Manage Website → Progress', () => {
  it('opens on site health by area, then the week against the one before, the towns and the team’s work', async () => {
    const user = userEvent.setup();
    try { localStorage.removeItem('cms.website.site'); } catch { /* none */ }
    open();
    expect(await screen.findByRole('heading', { name: 'Site health' })).toBeInTheDocument();
    expect(screen.getByLabelText('Site up: Healthy')).toBeInTheDocument();
    expect(screen.getByLabelText('Page speed on phones: Not measured')).toBeInTheDocument();
    expect(within(screen.getByLabelText('In Google’s index: Needs work')).getByRole('link', { name: 'Open Indexing' })).toHaveAttribute('href', '/google/indexing');
    expect(screen.getByRole('heading', { name: 'Why 47 pages are not in Google' })).toBeInTheDocument();

    const tiles = screen.getByRole('region', { name: 'Is it working' });
    expect(within(tiles).getByText('Not counted yet')).toBeInTheDocument();
    expect(within(tiles).getByText('↓ 21% from 354')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Shown each week, by town' })).toBeInTheDocument();
    expect(screen.getByText('Work began 14 Dec')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clicks' }));
    expect(screen.getByRole('img', { name: 'Clicks each week, by town' })).toBeInTheDocument();

    expect(screen.getByText(/All 3 drops are searches that lead to one page/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'What the team did, last 7 days' })).getByText('0 of 235')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Not measured yet' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Example Town B' }));
    expect(await screen.findByRole('rowheader', { name: 'Example Town B' })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Example Town A' })).toBeNull();
    expect(screen.queryByText(/All 3 drops/)).toBeNull();
  });

  it('says what is missing for a site with no Search Console', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('heading', { name: 'Site health' });
    await user.click(screen.getByRole('button', { name: 'nexeagle.com' }));
    expect(await screen.findByText(/No Search Console figures yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Google setup' })).toHaveAttribute('href', '/google/setup');
    try { localStorage.removeItem('cms.website.site'); } catch { /* none */ }
  });
});
