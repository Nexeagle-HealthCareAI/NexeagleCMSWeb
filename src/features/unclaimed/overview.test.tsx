import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { NAV_GROUPS, allItems, isItemActive } from '../../components/nav/navConfig';

// Doctor Dekho as its own section: the menu group, and the Overview page.

const get = vi.fn();
vi.mock('../../services/api', () => ({ api: { get: (...a: unknown[]) => get(...a), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

import OverviewPage from './OverviewPage';
import { keptShare } from './overview';
import type { Overview } from './unclaimedService';

const ok = (data: unknown) => ({ data: { success: true, data } });
const overview: Overview = {
  days: 30,
  tiles: [
    { key: 'doctors', label: 'Doctors listed', value: '48', note: '16 on 1HMS · 11 added', good: true },
    { key: 'promise', label: 'Confirmed within promise', value: '87%', note: 'median 46 min to confirm', good: true },
    { key: 'visits', label: 'Visits reported', value: '61', note: '9 no-shows', good: false },
  ],
  funnel: [{ label: 'Searched for a doctor', count: 4210 }, { label: 'Opened a doctor not on 1HMS', count: 1530 }, { label: 'Sent a request', count: 124 },
    { label: 'Clinic confirmed', count: 108 }, { label: 'Went to the visit', count: 61 }],
  biggestDrop: 2,
  specialties: ['cardiology', 'psychiatry'],
  coverage: [{ town: 'Purnea', cells: [
    { specialty: 'cardiology', partners: 2, unclaimed: 1, pageVisits: 40, foundNobody: false },
    { specialty: 'psychiatry', partners: 0, unclaimed: 0, pageVisits: 12, foundNobody: true },
  ] }],
  readyClinics: [{ clinicId: 'k1', name: 'Seemanchal Nursing Home', city: 'Purnea', visits30: 9, requests30: 14, claimed: true, claimId: 'c1', oneHmsStatus: 'demo_booked', why: '9 visits in 30 days · claimed and asked about 1HMS' }],
};

function Where() { const l = useLocation(); return <span data-testid="where">{l.pathname + l.search}</span>; }

beforeEach(() => {
  get.mockReset();
  get.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/overview' ? ok(overview) : url === '/unclaimed/today' ? ok([]) : ok(null)));
  useAuthStore.setState({ permissions: ['unclaimed.view', 'unclaimed.edit'], user: { id: 'u1', email: 'asha@example.com', name: 'Asha', role: 'Support agent' } });
});

describe('Doctor Dekho section', () => {
  it('is its own menu group, apart from the 1HMS and 1Rad customers', () => {
    const dd = NAV_GROUPS.find((g) => g.key === 'doctordekho')!;
    expect(dd.items.map((i) => i.label)).toEqual(['Overview', 'Work today', 'Doctors', 'Found on Google', 'Doctor records', 'Add a doctor', 'Doctors on 1HMS', 'Site insights']);
    expect(dd.items.find((i) => i.key === 'dd-work')!.badge).toBe('ddwork');
    expect(NAV_GROUPS.find((g) => g.key === 'customers')!.items.map((i) => i.key)).toEqual(['hospitals', 'centres']);
    const partners = allItems(['unclaimed.view']).find((i) => i.key === 'dd-partners')!;
    expect(isItemActive(partners, '/doctors')).toBe(true);
    expect(isItemActive(partners, '/doctors/today')).toBe(false);
    expect(isItemActive(allItems(['unclaimed.view']).find((i) => i.key === 'dd-work')!, '/doctors/claims')).toBe(true);
    expect(isItemActive(allItems(['website.view']).find((i) => i.key === 'dd-google')!, '/doctors/google')).toBe(true);
    expect(isItemActive(partners, '/doctors/google')).toBe(false);
  });

  it('shows the numbers, the biggest drop, and opens Add a doctor from an empty square', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/doctor-dekho']}><Routes><Route path="*" element={<><OverviewPage /><Where /></>} /></Routes></MemoryRouter>);
    expect(get).toHaveBeenCalledWith('/unclaimed/overview', { params: { days: 30 } });
    const tiles = await screen.findByRole('region', { name: 'Numbers' });
    expect(within(tiles).getByText('87%')).toBeInTheDocument();
    expect(screen.getByText('9 no-shows')).toHaveClass('bad');
    expect(screen.getByText(/Biggest drop: opened a doctor not on 1hms → sent a request \(8% carry on\)/)).toBeInTheDocument();

    const grid = screen.getByRole('region', { name: 'Where patients find nobody' });
    const empty = within(grid).getByRole('button', { name: /Psych in Purnea: 0 listed \(0 on 1HMS\), 12 visits/ });
    expect(empty).toHaveClass('hot');
    await user.click(empty);
    expect(screen.getByTestId('where')).toHaveTextContent('/doctors/add?specialty=psychiatry&town=Purnea');

    await user.click(screen.getByRole('button', { name: '7 days' }));
    expect(get).toHaveBeenCalledWith('/unclaimed/overview', { params: { days: 7 } });
  });

  it('lists clinics ready for 1HMS with where they are', async () => {
    render(<MemoryRouter><OverviewPage /></MemoryRouter>);
    const ready = await screen.findByRole('region', { name: 'Clinics ready for 1HMS' });
    expect(within(ready).getByText('Demo booked')).toBeInTheDocument();
    expect(within(ready).getByRole('link', { name: 'Open the claim' })).toHaveAttribute('href', '/doctors/claims');
    expect(keptShare(overview.funnel, 0)).toBe('');
    expect(keptShare(overview.funnel, 4)).toBe('56%');
  });
});

describe('Add a doctor from an empty square', () => {
  it('picks the plainest specialty in the category and the town', async () => {
    const { draftFor } = await import('./drafts');
    const specs = [
      { id: 'a', name: 'Child Psychiatrist', category: 'Psychiatrist' },
      { id: 'b', name: 'Psychiatrist', category: 'Psychiatrist' },
      { id: 'c', name: 'Paediatric Cardiologist', category: 'Paediatrician' },
      { id: 'd', name: 'Cardiologist / Heart Specialist', category: 'Cardiologist (Heart)' },
    ];
    expect(draftFor('psychiatry', 'Purnea', specs).specialityId).toBe('b');
    expect(draftFor('cardiology', null, specs).specialityId).toBe('d');
    expect(draftFor('psychiatry', 'Purnea', specs).chambers[0].newClinic?.city).toBe('Purnea');
    expect(draftFor('dentistry', null, specs).specialityId).toBe('');
  });
});
