import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { DriveLink, DriveOverview, DriveSettings } from './types';

const overview: DriveOverview = {
  target: 1000, startsOn: '2027-01-11', joined: 3, demo: 2, live: 1, waiting: 1,
  platforms: [{ key: 'linkedin', label: 'LinkedIn', joined: 2, demo: 2, live: 1, best: 'The 1,000-doctor drive' }, { key: 'wachannel', label: 'WhatsApp Channel', joined: 1, demo: 0, live: 0 }],
  states: [{ key: 'Bihar', label: 'Bihar', joined: 1, demo: 1, live: 1 }], noState: 2,
  products: [{ key: 'Doctor Dekho', label: 'Doctor Dekho', joined: 3, demo: 2, live: 1 }, { key: 'NexMarket', label: 'NexMarket', joined: 1, demo: 1, live: 0 }],
  latest: [{ joinId: 'j1', who: 'Dr A (example)', via: 'whatsapp', code: 'WA-0111', platform: 'wachannel', platformLabel: 'WhatsApp Channel', stage: 'Waiting', contactId: 'c1', joinedAt: '2027-01-11T14:00:00Z' }],
};
const settings: DriveSettings = { waNumber: '919800000000', pageUrl: 'https://nexeagle.com/1000-doctors', target: 1000, joinReply: 'Namaste Doctor…', autoRepliesOn: true };
let links: DriveLink[] = [];

const createLink = vi.fn(async (save: { platform: string; contentId?: string | null; label?: string | null; opens: string }) => {
  const link: DriveLink = {
    linkId: 'l1', code: 'LI-0111', platform: save.platform, platformLabel: 'LinkedIn', contentId: save.contentId, pieceTitle: save.contentId ? 'The 1,000-doctor drive' : null,
    label: save.label, opens: save.opens as 'whatsapp', url: 'https://wa.me/919800000000?text=JOIN%20LI-0111', joined: 0, live: 0, createdBy: 'Md Tasquil Noori', createdAt: '2027-01-09T10:00:00Z',
  };
  return { link, message: 'Link LI-0111 made.' };
});

vi.mock('./services/driveService', () => ({
  driveService: {
    overview: async () => ({ data: overview, canEdit: true }),
    links: async () => links,
    settings: async () => ({ data: settings, canEdit: true }),
    saveSettings: async () => settings,
    createLink: (s: never) => createLink(s),
    posts: async () => [{ contentId: 'p1', title: 'The 1,000-doctor drive', day: '2027-01-11', platform: 'linkedin' }],
  },
  driveError: (e: unknown) => String(e),
}));

import DrivePage from './DrivePage';

const open = (at = '/marketing/drive') =>
  render(<MemoryRouter initialEntries={[at]}><Routes><Route path="/marketing/drive" element={<DrivePage />} /></Routes></MemoryRouter>);

describe('1,000-doctor drive', () => {
  beforeEach(() => { links = []; createLink.mockClear(); });

  it('shows doctors live against the target, by platform and state, and the latest joins', async () => {
    open();
    expect(await screen.findByRole('heading', { name: /1,000-doctor drive/ })).toBeInTheDocument();
    const counter = await screen.findByRole('region', { name: 'Counter' });
    expect(counter).toHaveTextContent('1 of 1,000');
    expect(within(counter).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByRole('region', { name: 'By platform' })).toHaveTextContent('The 1,000-doctor drive');
    expect(screen.getByRole('region', { name: 'By state' })).toHaveTextContent('2 joined with no state yet.');
    expect(screen.getByRole('region', { name: 'Latest joins' })).toHaveTextContent('Waiting for a reply');
    expect(screen.getByRole('region', { name: 'By product' })).toHaveTextContent('NexMarket');
  });

  it('makes a WhatsApp link for a planner post and lists it', async () => {
    const user = userEvent.setup();
    open('/marketing/drive?view=links');
    const form = await screen.findByRole('region', { name: 'Make a link' });
    await waitFor(() => expect(within(form).getByLabelText('For the post')).toHaveTextContent('The 1,000-doctor drive'));
    await user.selectOptions(within(form).getByLabelText('For the post'), 'p1');
    await user.click(within(form).getByRole('button', { name: 'Make the link' }));
    expect(createLink).toHaveBeenCalledWith({ platform: 'linkedin', contentId: 'p1', label: null, opens: 'whatsapp' });
    expect(await within(form).findByText('https://wa.me/919800000000?text=JOIN%20LI-0111')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Links made' })).toHaveTextContent('LI-0111');
    expect(screen.getByRole('region', { name: 'Drive settings' })).toHaveTextContent('goes out automatically');
  });
});
