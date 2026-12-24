import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { PlannerWeek } from './types';

const week: PlannerWeek = {
  weekStart: '2027-01-04', theme: 'Meet Vita', recordingAt: '2027-01-02T10:00', recordingNote: 'Long video and 5 clips (example)',
  days: ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'],
  rows: [
    {
      platform: 'linkedin', label: 'LinkedIn', cells: [
        { day: '2027-01-04', pieces: [{ contentId: 'p1', channelId: 'c1', title: 'Why we built one agent (example)', pillar: 'vita', time: '10:30', format: 'Story post', stage: 'review', status: 'review', mode: 'hand' }], emptySlots: [] },
        { day: '2027-01-05', pieces: [], emptySlots: [] },
        { day: '2027-01-06', pieces: [], emptySlots: [{ slotId: 's1', time: '11:00', format: 'Carousel', voice: 'founder' }] },
        { day: '2027-01-07', pieces: [], emptySlots: [] },
        { day: '2027-01-08', pieces: [], emptySlots: [] },
        { day: '2027-01-09', pieces: [], emptySlots: [] },
        { day: '2027-01-10', pieces: [], emptySlots: [] },
      ],
    },
  ],
  unscheduled: [], slots: 2, slotsFilled: 1, review: 1, scheduled: 0, byHandDue: 1,
};

const create = vi.fn();
vi.mock('./services/contentPlannerService', () => ({
  plannerError: (e: unknown) => String(e),
  contentPlannerService: {
    week: vi.fn(async () => ({ week, canEdit: true })),
    series: vi.fn(async () => [{ seriesId: 'x1', name: 'A day with Vita', pillar: 'vita', isActive: true, planned: 0, posted: 0 }]),
    piece: vi.fn(async () => ({ contentId: 'new1', site: 'nexeagle', kind: 'social', title: 'Saved (example)', stage: 'idea', channels: [], createdAt: '', updatedAt: '' })),
    create: (...a: unknown[]) => create(...a),
    update: vi.fn(),
    posted: vi.fn(),
    saveWeek: vi.fn(),
    checks: vi.fn(async () => ({ must: ['"Example City Hospital (example)" is named, but their consent is not given yet: take the name out or get it in writing first.'], should: [] })),
    due: vi.fn(async () => [{ channelId: 'c1', contentId: 'p1', title: 'Why we built one agent (example)', platform: 'linkedin', label: 'LinkedIn', when: '2027-01-04T10:30', overdue: false, action: 'hand', status: 'review', mainText: 'Text (example)' }]),
    compose: vi.fn(),
    results: vi.fn(async () => ({ data: { month: '2027-01', missing: 1, byPillar: [], bySeries: [], byPlatform: [{ key: 'linkedin', label: 'LinkedIn', posts: 1, views: 1200, engagement: 58, doctorComments: 3, clicks: 0, joined: 4 }], posts: [{ channelId: 'c1', contentId: 'p1', title: 'Drive announcement (example)', platform: 'linkedin', label: 'LinkedIn', views: 1200, source: 'typed' }] }, canEdit: true })),
    saveResults: vi.fn(),
    consents: vi.fn(async () => ({ data: [{ consentId: 'k1', name: 'Example City Hospital (example)', otherNames: [], kind: 'hospital', covers: ['name'], status: 'asked', updatedAt: '', mayName: false }], canEdit: true })),
    saveConsent: vi.fn(async () => ({})),
    mix: vi.fn(async () => ({
      month: '2027-01', pieces: 4, withoutPillar: 0, slotsInMonth: 80, slotsFilled: 3, byFounder: 2, byHandWaiting: 1, series: [],
      pillars: [
        { key: 'proof', name: 'Proof from the ground', count: 0, share: 0, target: 25 },
        { key: 'vita', name: 'Vita in action', count: 4, share: 100, target: 25 },
      ],
    })),
  },
}));

import ContentPlannerPage from './ContentPlannerPage';

const open = (at = '/marketing/content?date=2027-01-06') =>
  render(
    <MemoryRouter initialEntries={[at]}>
      <Routes><Route path="/marketing/content" element={<ContentPlannerPage />} /></Routes>
    </MemoryRouter>,
  );

describe('Content Planner', () => {
  beforeEach(() => { create.mockReset(); });

  it('shows the week by platform with its theme, pieces and empty slots', async () => {
    open();
    expect(await screen.findByRole('heading', { name: /Content Planner/ })).toBeInTheDocument();
    expect(await screen.findByText('Meet Vita')).toBeInTheDocument();
    expect(screen.getByText('4 – 10 Jan 2027')).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /LinkedIn/ });
    expect(within(row).getByRole('button', { name: /Why we built one agent/ })).toHaveTextContent('10:30 · Story post');
    expect(within(row).getByRole('button', { name: /11:00 · Carousel/ })).toHaveTextContent('+ Fill slot');
  });

  it('fills an empty slot with a new piece at that platform and time', async () => {
    const user = userEvent.setup();
    create.mockResolvedValue({ contentId: 'new1', channels: [] });
    open();
    await user.click(await screen.findByRole('button', { name: /11:00 · Carousel/ }));
    const editor = await screen.findByRole('complementary', { name: 'New piece' });
    expect(within(editor).getByText('LinkedIn')).toBeInTheDocument();
    await user.type(within(editor).getByLabelText(/Title/), 'Where a clinic loses an hour (example)');
    await user.click(within(editor).getByRole('radio', { name: "Doctors' practice" }));
    await user.click(within(editor).getByRole('button', { name: 'Add to the plan' }));
    expect(create).toHaveBeenCalledTimes(1);
    const body = create.mock.calls[0][0];
    expect(body.title).toBe('Where a clinic loses an hour (example)');
    expect(body.pillar).toBe('doctors');
    expect(body.channels).toEqual([{ platform: 'linkedin', when: '2027-01-06T11:00', mode: 'hand', status: 'draft' }]);
  });

  it('shows the pillar mix against the playbook', async () => {
    open('/marketing/content?view=mix&date=2027-01-06');
    expect(await screen.findByText(/Pillar mix · January 2027/)).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Vita in action: 100% against a target of 25%' })).toBeInTheDocument();
  });

  it('shows what is due today, the checks before approval, the month by platform and the consent register', async () => {
    const user = userEvent.setup();
    open('/marketing/content?piece=p1');
    const due = await screen.findByRole('region', { name: 'Due today' });
    expect(due).toHaveTextContent('Why we built one agent (example)');
    expect(within(due).getByRole('button', { name: /Copy text/ })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Checks before approval' })).toHaveTextContent('consent is not given yet');

    await user.click(screen.getByRole('button', { name: /Results/ }));
    expect(await screen.findByRole('region', { name: 'By platform' })).toHaveTextContent('1,200');
    expect(screen.getByText(/1 posted by hand with no numbers yet/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Consent/ }));
    expect(await screen.findByRole('region', { name: 'Consent register' })).toHaveTextContent('Example City Hospital (example)');
    expect(screen.getByRole('region', { name: 'Add to the register' })).toBeInTheDocument();
  });
});
