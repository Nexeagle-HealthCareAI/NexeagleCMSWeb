import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';

// A doctor's page: taking a doctor off asks why (and shows the reason in words), and "Registration checked" says it needs the
// registration number and council before it can be tapped.

const get = vi.fn();
const post = vi.fn();
vi.mock('../../services/api', () => ({ api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

import UnclaimedDoctorPage from './UnclaimedDoctorPage';

const ok = (data: unknown) => ({ data: { success: true, data } });
const doctor = (over: Record<string, unknown> = {}) => ({
  specialityId: 'uro', source: 'field_visit', consentStatus: 'verbal_on_visit', status: 'published', publishProblems: [], requests30: 2, visits30: 14, leads30: 3,
  profile: { id: 'd1', slug: 'dr-s-rahman', name: 'Dr. S. Rahman', specialty: 'Urologist', lastVerifiedAt: '2026-12-01T00:00:00Z',
    chambers: [{ chamberId: 'c1', isPrimary: true, days: [{ day: 'Mon', from: '17:00', to: '20:00' }], walkInMode: 'both', fee: 400, clinic: { clinicId: 'k1', name: 'Seemanchal Nursing Home', city: 'Purnea' } }] },
  ...over,
});
let current = doctor();

beforeEach(() => {
  get.mockReset(); post.mockReset();
  current = doctor();
  get.mockImplementation((url: string) => Promise.resolve(url.endsWith('/doctors/d1') ? ok(current) : ok(url.endsWith('/summary') ? null : [])));
  post.mockResolvedValue(ok({}));
  useAuthStore.setState({ permissions: ['unclaimed.view', 'unclaimed.edit', 'unclaimed.publish'] });
});

const open = () => render(<MemoryRouter initialEntries={['/doctors/unclaimed/d1']}><Routes><Route path="/doctors/unclaimed/:id" element={<UnclaimedDoctorPage />} /></Routes></MemoryRouter>);

describe("A doctor's page", () => {
  it('asks why before taking a doctor off, and shows the reason in words', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: /Delist/ }));
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'The doctor asked' }));
    expect(post).toHaveBeenCalledWith('/unclaimed/doctors/d1/delist', { reason: 'doctor_asked' });

    current = doctor({ status: 'delisted', delistReason: 'wrong_data' });
    get.mockImplementation((url: string) => Promise.resolve(url.endsWith('/doctors/d1') ? ok(current) : ok([])));
    open();
    expect((await screen.findAllByText('Details are wrong')).length).toBeGreaterThan(0);
  });

  it('keeps Registration checked off until there is a number and council to check', async () => {
    open();
    expect(await screen.findByRole('button', { name: 'Registration checked' })).toBeDisabled();
    expect(screen.getByText(/first add the registration number and council/)).toBeInTheDocument();
  });
});
