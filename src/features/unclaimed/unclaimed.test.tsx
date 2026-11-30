import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';

// Unclaimed doctors in the CMS: the list and its counts, answering a request (the patient is told only what the clinic agreed), the
// follow-up lists, and Quick add's draft (a personal-looking mobile is never filled in for the person).

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
vi.mock('../../services/api', () => ({ api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), put: (...a: unknown[]) => put(...a) } }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import UnclaimedListPage from './UnclaimedListPage';
import RequestsPage from './RequestsPage';
import FollowUpsPage from './FollowUpsPage';
import { draftFrom } from './drafts';
import { daysText, dueText } from './unclaimedService';

const ok = (data: unknown) => ({ data: { success: true, data } });
const summary = {
  published: 12, drafts: 3, dueForRecheck: 2, flagged: 1, openRequests: 3, overdueRequests: 1, openHelpCalls: 2,
  followUps: { today: 6, waiting: 4, noShow: 3, feedback: 2, due: 5, sales: 2 }, requests30: 40, confirmed30: 31, visits30: 22, leads30: 90,
};
const request = {
  id: 'r1', reference: 'DD-7K3Q', patient: 'Rukhsana Kumari', mobile: '9876500011', doctorName: 'Dr. S. Rahman', clinicName: 'Seemanchal Nursing Home',
  clinicPhone: '06454-222333', preferredDate: '2026-12-02T00:00:00', preferredSlot: 'evening', status: 'new', route: 'call', dueAt: '2026-11-30T07:30:00Z',
  overdue: true, createdAt: '2026-11-30T05:30:00Z', language: 'hi', days: [{ day: 'Mon', from: '17:00', to: '20:00' }, { day: 'Wed', from: '17:00', to: '20:00' }],
};

const routes = (url: string) => {
  if (url === '/unclaimed/summary') return ok(summary);
  if (url === '/unclaimed/doctors') return ok({ items: [{ id: 'd1', name: 'Dr. S. Rahman', specialty: 'Urologist', city: 'Purnea', clinicName: 'Seemanchal Nursing Home', status: 'published', lastVerifiedAt: '2026-11-20T00:00:00Z', dueForRecheck: false, flagged: false, requests30: 9 }], total: 1 });
  if (url === '/unclaimed/requests') return ok([request]);
  if (url === '/unclaimed/requests/r1') return ok({ request, history: [{ at: '2026-11-30T05:30:00Z', actorType: 'patient', status: 'new' }], alternatives: [{ doctorId: 'p1', name: 'Dr. Partner', specialty: 'Urologist', hospitalName: 'City Hospital', city: 'Purnea' }] });
  if (url === '/unclaimed/follow-ups/counts') return ok(summary.followUps);
  if (url === '/unclaimed/follow-ups') return ok([{ id: 'r9', reference: 'DD-6H1K', patient: 'P. Yadav', mobile: '9876500033', doctorName: 'Dr. P. Sinha', clinicName: 'Skin & Hair Clinic', visit: 'Sat 29 Nov', status: 'no_show', what: 'No reply to "another time?"' }]);
  if (url === '/unclaimed/follow-ups/sales') return ok([]);
  return ok(null);
};

beforeEach(() => {
  get.mockReset(); post.mockReset(); put.mockReset(); toast.success.mockReset(); toast.error.mockReset();
  get.mockImplementation((url: string) => Promise.resolve(routes(url)));
  post.mockResolvedValue(ok({ status: 'confirmed' }));
  useAuthStore.setState({ permissions: ['unclaimed.view', 'unclaimed.edit', 'unclaimed.publish', 'requests.handle'], user: { id: 'u1', email: 'asha@example.com', name: 'Asha', role: 'Support agent' } });
});

const at = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('Unclaimed doctors (CMS)', () => {
  it('lists doctors with the counts and the Doctor Dekho tabs', async () => {
    at(<UnclaimedListPage />);
    expect(await screen.findByRole('link', { name: 'Dr. S. Rahman' })).toHaveAttribute('href', '/doctors/unclaimed/d1');
    expect(await screen.findByRole('button', { name: /Due for a recheck\s*2/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Quick add/ })).toHaveAttribute('href', '/doctors/unclaimed/quick-add');
    const tabs = screen.getByRole('navigation', { name: 'Doctor Dekho' });
    expect(await within(tabs).findByRole('link', { name: /Requests\s*3/ })).toBeInTheDocument();
  });

  it('confirms a request with what the clinic said', async () => {
    const user = userEvent.setup();
    at(<RequestsPage />);
    await user.click(await screen.findByText('Rukhsana Kumari'));
    const side = await screen.findByRole('complementary', { name: 'Request DD-7K3Q' });
    expect(within(side).getByText(/Mon, Wed 17:00–20:00/)).toBeInTheDocument();
    expect(within(side).getByText(/Dr. Partner/)).toBeInTheDocument();
    await user.click(within(side).getByRole('button', { name: 'Clinic confirmed' }));
    await user.type(within(side).getByLabelText('Time (if given)'), '17:30');
    await user.type(within(side).getByLabelText('Token or note for the patient'), 'Token 12');
    await user.click(within(side).getByRole('button', { name: 'Confirm and tell the patient' }));
    expect(post).toHaveBeenCalledWith('/unclaimed/requests/r1/outcome', expect.objectContaining({ status: 'confirmed', date: '2026-12-02', time: '17:30', tokenNote: 'Token 12' }));
  });

  it('shows the follow-ups a person should handle and closes one', async () => {
    const user = userEvent.setup();
    at(<FollowUpsPage />);
    expect(await screen.findByText('P. Yadav')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/unclaimed/follow-ups', { params: { view: 'noshow' } });
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(post).toHaveBeenCalledWith('/unclaimed/follow-ups/r9/handled', { note: null });
    await user.click(screen.getByRole('button', { name: /Clinics ready for sales/ }));
    expect(await screen.findByText(/No clinic has reached 5 visits/)).toBeInTheDocument();
  });

  it('Quick add never fills in a number that looks like a personal mobile', () => {
    const specialties = [{ id: 's1', name: 'Urology', patientFacingName: 'Urologist', category: 'Urologist (Kidney & Urinary)' }];
    const d = draftFrom({ doctorName: 'Dr. S. Rahman', specialty: 'urologist', clinicName: 'Seemanchal Nursing Home', city: 'Purnea', phone: '98765 43210', phoneKind: 'mobile', days: [{ day: 'Mon', from: '17:00', to: '20:00' }], unsure: [] }, specialties);
    expect(d.specialityId).toBe('s1');
    expect(d.chambers[0].newClinic?.receptionPhone).toBe('');
    expect(d.chambers[0].days).toHaveLength(1);
    const landline = draftFrom({ phone: '06454-222333', phoneKind: 'landline', days: [], unsure: [] }, specialties);
    expect(landline.chambers[0].newClinic?.receptionPhone).toBe('06454-222333');
  });

  it('writes days and the time left plainly', () => {
    expect(daysText([{ day: 'Mon', from: '10:00', to: '14:00' }, { day: 'Tue', from: '10:00', to: '14:00' }, { day: 'Sat', from: '17:00', to: '19:00' }])).toBe('Mon, Tue 10:00–14:00 · Sat 17:00–19:00');
    const now = Date.parse('2026-11-30T07:00:00Z');
    expect(dueText('2026-11-30T07:30:00Z', now)).toBe('in 30 min');
    expect(dueText('2026-11-30T05:45:00Z', now)).toBe('1 h 15 min late');
  });
});
