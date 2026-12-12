import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';

// Today (one list for all the work, outcomes by key, a real Undo), finding work, and Add a doctor (one box, duplicates caught).

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
vi.mock('../../services/api', () => ({ api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), put: (...a: unknown[]) => put(...a) } }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import TodayPage from './TodayPage';
import AddDoctorPage from './AddDoctorPage';
import { matchWork } from './find';
import { actionsFor, visible } from './today';
import type { TodayItem } from './unclaimedService';

const ok = (data: unknown) => ({ data: { success: true, data } });
const request: TodayItem = {
  key: 'request:r1', type: 'request', refId: 'r1', title: 'Rukhsana Kumari → Dr. S. Rahman', subtitle: 'Seemanchal Nursing Home · wants Wed 2 Dec, evening · DD-7K3Q',
  dueAt: '2020-01-01T00:00:00Z', late: true, score: 1500, why: 'promised to the patient 20 min ago', callWho: 'the clinic', callNumber: '06454-222333',
  status: 'new', facts: [{ k: 'Wants', v: 'Wed 2 Dec, evening' }], preferredDate: '2026-12-02', preferredSlot: 'evening',
};
const recheck: TodayItem = {
  key: 'recheck:d9', type: 'recheck', refId: 'd9', doctorId: 'd9', title: 'Dr. R. Verma, last checked 93 days ago', subtitle: 'Purnea',
  late: false, score: 320, why: 'past 90 days', callWho: 'the clinic', callNumber: '06454-241188', facts: [],
};
const claim: TodayItem = {
  key: 'claim:c1', type: 'claim', refId: 'c1', doctorId: 'd1', title: 'Dr. N. Alam: claimed by Dr. N. Alam', subtitle: 'Heart Care Centre',
  late: false, score: 700, why: 'the code was verified', facts: [],
};

beforeEach(() => {
  get.mockReset(); post.mockReset(); put.mockReset(); toast.success.mockReset(); toast.error.mockReset(); toast.dismiss.mockReset();
  post.mockResolvedValue(ok(null));
  get.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/today' ? ok([request, claim, recheck]) : url === '/unclaimed/specialties' ? ok([]) : ok(null)));
  useAuthStore.setState({ permissions: ['unclaimed.view', 'unclaimed.edit', 'unclaimed.publish', 'requests.handle'], user: { id: 'u1', email: 'asha@example.com', name: 'Asha', role: 'Support agent' } });
  try { localStorage.clear(); } catch { /* fine */ }
});

const at = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('Today', () => {
  it('opens the most urgent item with its reason and fills in the patient’s choice', async () => {
    const user = userEvent.setup();
    const view = at(<TodayPage />);
    expect(get).toHaveBeenCalledWith('/unclaimed/today', { params: { mine: true } });
    const now = await screen.findByRole('region', { name: /Request: Rukhsana/ });
    expect(within(now).getByText(/Why it is first: promised to the patient 20 min ago/)).toBeInTheDocument();
    expect(within(now).getByRole('link', { name: /Call the clinic · 06454-222333/ })).toHaveAttribute('href', 'tel:06454222333');

    await user.keyboard('1');
    expect(within(now).getByLabelText('Day')).toHaveValue('2026-12-02');
    expect(within(now).getByLabelText('Time')).toHaveValue('17:30');
    await user.type(within(now).getByLabelText('Token or note for the patient'), 'Token 12{Enter}');

    // Saved after the undo window; the next item opens at once.
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveTextContent(/Confirmed/);
    expect(screen.getByRole('region', { name: /Claim: Dr. N. Alam/ })).toBeInTheDocument();
    view.unmount();
    expect(post).toHaveBeenCalledWith('/unclaimed/requests/r1/outcome', { status: 'confirmed', date: '2026-12-02', time: '17:30', tokenNote: 'Token 12' });
  });

  it('has the team call the patient first when the number was not verified, and can cancel a wrong number', async () => {
    const unverified = { ...request, callWho: 'the patient', callNumber: '9999900012', why: 'new request; number not verified, so call the patient first',
      facts: [{ k: 'Patient', v: 'Rukhsana Kumari · DD-7K3Q' }, { k: 'Wants', v: 'Wed 2 Dec, evening' }, { k: 'Mobile', v: '9999900012 (not verified)' }] };
    get.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/today' ? ok([unverified]) : ok(null)));
    const user = userEvent.setup();
    const view = at(<TodayPage />);
    const now = await screen.findByRole('region', { name: /Request: Rukhsana/ });
    expect(within(now).getByRole('link', { name: /Call the patient · 9999900012/ })).toHaveAttribute('href', 'tel:9999900012');
    expect(within(now).getByText(/Is this Rukhsana\? You asked to see Dr\. S\. Rahman/)).toBeInTheDocument();
    await user.keyboard('4');
    expect(await screen.findByRole('status')).toHaveTextContent(/Nothing was sent to that number/);
    view.unmount();
    expect(post).toHaveBeenCalledWith('/unclaimed/requests/r1/outcome', { status: 'cancelled', note: 'Wrong number, or the patient did not ask' });
  });

  it('shows no Wrong number for a request whose number was verified', async () => {
    at(<TodayPage />);
    const now = await screen.findByRole('region', { name: /Request: Rukhsana/ });
    expect(within(now).queryByRole('button', { name: /Wrong number/ })).not.toBeInTheDocument();
    expect(within(now).getByText(/A patient would like to see/)).toBeInTheDocument();
  });

  it('Undo really undoes, and rejecting a claim needs a reason', async () => {
    const user = userEvent.setup();
    const view = at(<TodayPage />);
    await screen.findByRole('region', { name: /Request: Rukhsana/ });
    await user.keyboard('3');
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('region', { name: /Request: Rukhsana/ })).toBeInTheDocument();

    await user.keyboard('j');
    const c = screen.getByRole('region', { name: /Claim: Dr. N. Alam/ });
    await user.click(within(c).getByRole('button', { name: /Not genuine/ }));
    expect(within(c).getByRole('button', { name: /Not genuine: save/ })).toBeDisabled();
    view.unmount();
    expect(post).not.toHaveBeenCalled();
  });

  it('a recheck that is all still right is stamped with one key', async () => {
    const user = userEvent.setup();
    const view = at(<TodayPage />);
    await user.click(await screen.findByRole('tab', { name: /Rechecks and flags · 1/ }));
    await user.keyboard('1');
    view.unmount();
    expect(post).toHaveBeenCalledWith('/unclaimed/doctors/d9/verified');
  });

  it('keeps the outcomes to three, and filters by kind', () => {
    for (const i of [request, claim, recheck]) expect(actionsFor(i)).toHaveLength(3);
    expect(actionsFor(claim)[2].noteRequired).toBe(true);
    expect(visible([request, claim, recheck], ['claim:c1'], 'all').map((i) => i.key)).toEqual(['request:r1', 'recheck:d9']);
  });
});

describe('Finding work by reference, name or mobile', () => {
  it('matches a reference, a name or the last digits of a mobile', () => {
    const requests = [{ id: 'r1', reference: 'DD-7K3Q', patient: 'Rukhsana Kumari', mobile: '9876500011', doctorName: 'Dr. S. Rahman' }] as never[];
    const calls = [{ id: 'h1', reference: 'HC-31', patient: 'P. Yadav', mobile: '9876500044', town: 'Kishanganj' }] as never[];
    expect(matchWork('dd-7k', requests, calls).map((h) => h.label)).toEqual(['DD-7K3Q · Rukhsana Kumari']);
    expect(matchWork('0044', requests, calls).map((h) => h.label)).toEqual(['HC-31 · P. Yadav']);
    expect(matchWork('x', requests, calls)).toEqual([]);
  });
});

describe('Add a doctor', () => {
  it('reads pasted text and offers to add the clinic to a doctor already listed', async () => {
    const user = userEvent.setup();
    post.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/quick-read'
      ? ok({ doctorName: 'Dr. S. Rahman', specialty: 'Urology', clinicName: 'Seemanchal Nursing Home', city: 'Purnea', phone: '06454-222333', phoneKind: 'landline', days: [], unsure: [] })
      : ok(null)));
    get.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/doctors/duplicates'
      ? ok([{ doctorId: 'd1', name: 'Dr. S. Rahman', status: 'published', clinicName: 'City Care', city: 'Purnea', reason: 'name' }])
      : url === '/unclaimed/specialties' ? ok([]) : ok(null)));
    at(<AddDoctorPage />);
    await user.click(screen.getByRole('button', { name: /Paste text/ }));
    await user.type(screen.getByLabelText('Text to read'), 'Dr. S. Rahman, Seemanchal Nursing Home, Purnea');
    await user.click(screen.getByRole('button', { name: /Read the text/ }));
    const dup = await screen.findByRole('alert');
    expect(post.mock.calls[0][2].headers['Content-Type']).toBe('multipart/form-data');
    expect((post.mock.calls[0][1] as FormData).get('text')).toBe('Dr. S. Rahman, Seemanchal Nursing Home, Purnea');
    expect(dup).toHaveTextContent(/Already listed\? Dr. S. Rahman is on Doctor Dekho at City Care, Purnea/);
    expect(get).toHaveBeenCalledWith('/unclaimed/doctors/duplicates', { params: { name: 'Dr. S. Rahman', registrationNumber: undefined, city: 'Purnea', except: undefined } });
    expect(within(dup).getByRole('button', { name: /Add this clinic to Dr. S. Rahman’s profile/ })).toBeInTheDocument();
    await user.click(within(dup).getByRole('button', { name: /different doctor/ }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the specialty the AI read when the specialty list arrives after the answer', async () => {
    const user = userEvent.setup();
    let giveList: (v: unknown) => void = () => undefined;
    const list = new Promise((r) => { giveList = r; });
    post.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/quick-read'
      ? ok({ doctorName: 'Dr. S. Rahman', specialty: 'Psychiatry', days: [], unsure: [] })
      : ok(null)));
    get.mockImplementation((url: string) => (url === '/unclaimed/specialties'
      ? list.then(() => ok([{ id: 'psy', name: 'Psychiatry', patientFacingName: 'Psychiatrist', category: 'Psychiatrist' }]))
      : Promise.resolve(ok(url === '/unclaimed/doctors/duplicates' ? [] : null))));
    at(<AddDoctorPage />);
    await user.click(screen.getByRole('button', { name: /Paste text/ }));
    await user.type(screen.getByLabelText('Text to read'), 'Dr. S. Rahman, MD (Psychiatry)');
    await user.click(screen.getByRole('button', { name: /Read the text/ }));
    giveList(null);
    expect(await screen.findByRole('button', { name: 'Psych', pressed: true })).toBeInTheDocument();
  });

  it('opens straight on the form, with the AI bar on top and Excel behind a link', async () => {
    const user = userEvent.setup();
    at(<AddDoctorPage />);
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Photo of the board/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Text to read')).toBeNull();
    expect(screen.getByRole('button', { name: 'Agreed on a visit' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Many doctors\? Upload an Excel sheet/ }));
    expect(screen.getByRole('button', { name: /Download the template/ })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Back to the form' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument();
  });

  it('saves text that was read with "website" as where the details came from', async () => {
    const user = userEvent.setup();
    post.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/quick-read'
      ? ok({ doctorName: 'Dr. S. Rahman', specialty: 'Urology', clinicName: 'Seemanchal Nursing Home', city: 'Purnea', days: [{ day: 'Mon', from: '17:00', to: '20:00' }], unsure: [] })
      : url === '/unclaimed/doctors' ? ok({ doctorId: 'new1', status: 'draft' }) : ok(null)));
    get.mockImplementation((url: string) => Promise.resolve(url === '/unclaimed/doctors/duplicates' ? ok([]) : url === '/unclaimed/specialties' ? ok([]) : ok(null)));
    at(<AddDoctorPage />);
    await user.click(screen.getByRole('button', { name: /Paste text/ }));
    await user.type(screen.getByLabelText('Text to read'), 'Dr. S. Rahman, Seemanchal Nursing Home, Purnea');
    await user.click(screen.getByRole('button', { name: /Read the text/ }));
    expect(await screen.findByText('Read from the text')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Where the details came from' })).toHaveValue('clinic_website');
  });

  it('adds the clinic as typed to a doctor already listed', async () => {
    const user = userEvent.setup();
    const existing = {
      status: 'published', specialityId: 'derm', source: 'field_visit', consentStatus: 'verbal_on_visit',
      profile: { name: 'Dr. QA Redesign', chambers: [{ chamberId: 'ch1', isPrimary: true, days: [{ day: 'Tue', from: '17:00', to: '20:00' }], walkInMode: 'both', fee: 300,
        clinic: { clinicId: 'k1', name: 'QA Test Clinic', city: 'Purnea' } }] },
    };
    get.mockImplementation((url: string) => Promise.resolve(
      url === '/unclaimed/doctors/duplicates' ? ok([{ doctorId: 'd1', name: 'Dr. QA Redesign', status: 'published', clinicName: 'QA Test Clinic', city: 'Purnea', reason: 'name' }])
        : url === '/unclaimed/doctors/d1' ? ok(existing)
          : url === '/unclaimed/specialties' ? ok([{ id: 'derm', name: 'Dermatology', patientFacingName: 'Dermatologist', category: 'Dermatologist (Skin)' }]) : ok(null)));
    put.mockResolvedValue(ok({ doctorId: 'd1', status: 'published' }));
    at(<AddDoctorPage />);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Dr. QA Redesign');
    await user.click(await screen.findByRole('button', { name: 'Skin' }));
    await user.type(screen.getByRole('textbox', { name: 'Clinic name' }), 'QA Second Clinic');
    await user.clear(screen.getByRole('textbox', { name: 'Town' }));
    await user.type(screen.getByRole('textbox', { name: 'Town' }), 'Purnea');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await user.click(await screen.findByRole('button', { name: /Add this clinic to Dr. QA Redesign/ }));
    await vi.waitFor(() => expect(put).toHaveBeenCalled());
    const body = put.mock.calls[0][1] as { chambers: { clinicId?: string | null; newClinic?: { name: string; city: string } | null }[] };
    expect(body.chambers).toHaveLength(2);
    expect(body.chambers[1].newClinic).toMatchObject({ name: 'QA Second Clinic', city: 'Purnea' });
    // The "may already be listed" warning is taken down once the clinic is added.
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/may already be listed/), { id: 'ud-duplicate' });
    await vi.waitFor(() => expect(toast.dismiss).toHaveBeenCalledWith('ud-duplicate'));
  });

  it('checks an Excel sheet row by row before adding', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue(ok({ results: [{ row: 2, ok: true, problems: [] }, { row: 3, ok: false, problems: ['Days not understood.'] }], ready: 1, committed: false }));
    at(<AddDoctorPage />);
    const file = new File(['x'], 'purnea.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await user.upload(screen.getByLabelText('Photo or sheet'), file);
    expect(await screen.findByText('Days not understood.')).toBeInTheDocument();
    expect(post.mock.calls[0][0]).toBe('/unclaimed/import');
    // Sent as a multipart upload: the shared client defaults to JSON, which would drop the file.
    expect(post.mock.calls[0][2].headers['Content-Type']).toBe('multipart/form-data');
    expect(screen.getByRole('button', { name: 'Add the ready row as a draft' })).toBeEnabled();
  });

  it('tells the Doctors list underneath to load again once sheet rows are added', async () => {
    const user = userEvent.setup();
    post.mockResolvedValueOnce(ok({ results: [{ row: 2, ok: true, problems: [] }], ready: 1, committed: false }))
      .mockResolvedValueOnce(ok({ results: [{ row: 2, ok: true, problems: [] }], ready: 1, committed: true, created: 1 }));
    const changed = vi.fn();
    window.addEventListener('ud:doctors-changed', changed);
    at(<AddDoctorPage />);
    await user.upload(screen.getByLabelText('Photo or sheet'), new File(['x'], 'purnea.csv', { type: 'text/csv' }));
    await user.click(await screen.findByRole('button', { name: 'Add the ready row as a draft' }));
    expect(await screen.findByRole('button', { name: 'See them in Doctors' })).toBeInTheDocument();
    expect(changed).toHaveBeenCalledTimes(1);
    window.removeEventListener('ud:doctors-changed', changed);
  });
});
