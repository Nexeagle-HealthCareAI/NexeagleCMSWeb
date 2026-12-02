import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

// The CMS's one search (Ctrl K) also finds Doctor Dekho: unclaimed doctors from the server, and open requests and help calls by
// reference, patient name or the last digits of a mobile. Staff without Doctor Dekho access see none of it.

const get = vi.fn();
vi.mock('../services/api', () => ({ api: { get: (...a: unknown[]) => get(...a), post: vi.fn(), put: vi.fn() } }));
vi.mock('../features/dashboard/services/hospitalService', () => ({ getHospitals: () => Promise.resolve({ data: [] }) }));
vi.mock('../features/radCenters/services/radHospitalsService', () => ({ getRadHospitals: () => Promise.resolve([]) }));

import CommandPalette from './CommandPalette';

const ok = (data: unknown) => ({ data: { success: true, data } });
const request = { id: 'r1', reference: 'DD-7K3Q', patient: 'S. Rahman', mobile: '9876500412', doctorName: 'Dr. N. Paswan', clinicName: 'City Clinic', preferredDate: '2026-12-03', preferredSlot: 'morning', status: 'new', dueAt: '2026-12-02T12:00:00Z', overdue: false };
const call = { id: 'h1', reference: 'HC-31', patient: 'Anita', mobile: '9123400777', town: 'Kishanganj', language: 'hi', callBy: '2026-12-02T12:00:00Z', status: 'open' };
const doctor = { id: 'd1', name: 'Dr. S. Rahman', specialty: 'Urologist', clinicName: 'Seemanchal Nursing Home', city: 'Purnea', status: 'published' };

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn(); // jsdom has none
  get.mockReset();
  get.mockImplementation((url: string) => Promise.resolve(ok(
    url.endsWith('/requests') ? [request] : url.endsWith('/help-calls') ? [call] : url.endsWith('/doctors') ? { items: [doctor], total: 1 } : [],
  )));
});

const open = (perms: string[]) => {
  useAuthStore.setState({ permissions: perms });
  render(<MemoryRouter><CommandPalette open onClose={() => undefined} /></MemoryRouter>);
};

describe('The CMS search finds Doctor Dekho', () => {
  it('finds a doctor and a request by name', async () => {
    open(['unclaimed.view']);
    await userEvent.type(screen.getByRole('combobox', { name: 'Search' }), 'rahman');
    expect(await screen.findByText('Dr. S. Rahman')).toBeInTheDocument();
    expect(screen.getByText('DD-7K3Q · S. Rahman')).toBeInTheDocument();
    expect(screen.getByText('Doctor Dekho')).toBeInTheDocument();
  });

  it('finds a help call by the last digits of a mobile', async () => {
    open(['unclaimed.view']);
    await userEvent.type(screen.getByRole('combobox', { name: 'Search' }), '0777');
    expect(await screen.findByText('HC-31 · Anita')).toBeInTheDocument();
  });

  it('shows nothing from Doctor Dekho without its permission', async () => {
    open([]);
    await userEvent.type(screen.getByRole('combobox', { name: 'Search' }), 'rahman');
    await new Promise((r) => setTimeout(r, 300));
    expect(screen.queryByText('Dr. S. Rahman')).toBeNull();
    expect(get.mock.calls.some(([u]) => String(u).includes('/unclaimed/'))).toBe(false);
  });
});
