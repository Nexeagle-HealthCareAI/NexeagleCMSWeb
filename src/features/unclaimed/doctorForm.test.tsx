import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

// The doctor form made for a phone: taps instead of typing, the bar that says what still stops publishing, one tap to save and
// publish, a stray Enter never publishing, and the draft kept on the device.

const get = vi.fn();
vi.mock('../../services/api', () => ({ api: { get: (...a: unknown[]) => get(...a), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

import DoctorForm from './DoctorForm';
import { emptyDoctor, quickSpecialties } from './drafts';
import { hoursKey, readiness } from './doctorReady';

const ok = (data: unknown) => ({ data: { success: true, data } });
const specialties = [
  { id: 'psy', name: 'Psychiatry', patientFacingName: 'Psychiatrist', category: 'Psychiatrist' },
  { id: 'cpsy', name: 'Child Psychiatry', patientFacingName: 'Child Psychiatrist', category: 'Psychiatrist' },
  { id: 'gp', name: 'General Medicine', patientFacingName: 'Physician', category: 'General Physician' },
  { id: 'uro', name: 'Urology', patientFacingName: 'Urologist', category: 'Urologist' },
];
const clinics = [{ clinicId: 'k1', name: 'Seemanchal Nursing Home', kind: 'clinic', city: 'Purnea' }];

beforeEach(() => {
  get.mockReset();
  get.mockImplementation((url: string) => Promise.resolve(ok(url.endsWith('/specialties') ? specialties : url.endsWith('/clinics') ? clinics : [])));
  localStorage.clear();
});

describe('Doctor form helpers', () => {
  it('lists the publish blockers the way the API does', () => {
    const d = emptyDoctor();
    expect(readiness(d).filter((i) => !i.ok).map((i) => i.key)).toEqual(['name', 'specialty', 'clinic', 'days', 'consent']);
    d.verified = false;
    expect(readiness(d, true).find((i) => i.key === 'checked')!.ok).toBe(true);
    expect(readiness(d, false).find((i) => i.key === 'checked')!.ok).toBe(false);
  });

  it('offers the plainest specialty for each quick chip', () => {
    const q = quickSpecialties(specialties);
    expect(q).toContainEqual({ id: 'psy', label: 'Psych' });
    expect(q).toContainEqual({ id: 'gp', label: 'Physician' });
    expect(q.find((x) => x.id === 'cpsy')).toBeUndefined();
  });

  it('knows which hours chip a chamber matches', () => {
    const c = emptyDoctor().chambers[0];
    expect(hoursKey(c)).toBeNull();
    expect(hoursKey({ ...c, days: [{ day: 'Mon', from: '17:00', to: '20:00' }] })).toBe('evening');
    expect(hoursKey({ ...c, days: [{ day: 'Mon', from: '11:30', to: '15:00' }] })).toBe('other');
  });
});

describe('Doctor form', () => {
  const renderForm = (onSubmit = vi.fn(), extra: Partial<Parameters<typeof DoctorForm>[0]> = {}) => {
    render(<MemoryRouter><DoctorForm initial={emptyDoctor()} saving={false} mode="add" canPublish keepAs="ud.test" onSubmit={onSubmit} {...extra} /></MemoryRouter>);
    return onSubmit;
  };

  it('is filled with taps, then saves and publishes in one go', async () => {
    const onSubmit = renderForm();
    expect(screen.getByRole('button', { name: '5 left to publish' })).toBeInTheDocument();

    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Dr. S. Rahman');
    await userEvent.click(await screen.findByRole('button', { name: 'Psych' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Seemanchal Nursing Home' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mon' }));
    await userEvent.click(screen.getByRole('button', { name: 'Wed' }));
    await userEvent.click(screen.getByRole('button', { name: 'Evening 5–8' }));
    await userEvent.click(screen.getByRole('button', { name: '₹400' }));
    await userEvent.click(screen.getByRole('button', { name: 'Agreed on a visit' }));

    await userEvent.click(screen.getByRole('button', { name: 'Save and publish' }));
    const [body, publish] = onSubmit.mock.calls[0];
    expect(publish).toBe(true);
    expect(body).toMatchObject({ fullName: 'Dr. S. Rahman', specialityId: 'psy', consentStatus: 'verbal_on_visit' });
    expect(body.chambers[0]).toMatchObject({ clinicId: 'k1', newClinic: null, fee: 400, days: [{ day: 'Mon', from: '17:00', to: '20:00' }, { day: 'Wed', from: '17:00', to: '20:00' }] });
  });

  it('never publishes on a stray Enter, and keeps the draft on the device', async () => {
    const onSubmit = renderForm();
    expect(screen.queryByText('Kept on this device')).toBeNull();
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Dr. Q{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 450));
    expect(JSON.parse(localStorage.getItem('ud.test')!).fullName).toBe('Dr. Q');
    expect(screen.getByText('Kept on this device')).toBeInTheDocument();
  });

  it('takes up to three optional numbers for the doctor and for a new clinic, and checks them', async () => {
    const onSubmit = renderForm();
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Dr. Q');
    await userEvent.click(await screen.findByRole('button', { name: 'Psych' }));
    expect(screen.queryByRole('button', { name: 'Another number' })).toBeNull();
    const doctorPhones = within(screen.getByRole('group', { name: "Doctor's phone numbers" }));
    await userEvent.type(doctorPhones.getByRole('textbox', { name: "Doctor's number 1" }), '98765 43210');
    await userEvent.click(doctorPhones.getByRole('button', { name: 'Another number' }));
    await userEvent.type(doctorPhones.getByRole('textbox', { name: "Doctor's number 2" }), '06454-222333');
    await userEvent.click(doctorPhones.getByRole('button', { name: 'Another number' }));
    await userEvent.type(doctorPhones.getByRole('textbox', { name: "Doctor's number 3" }), 'call me');
    expect(doctorPhones.queryByRole('button', { name: 'Another number' })).toBeNull();

    await userEvent.type(screen.getByRole('textbox', { name: 'Clinic name' }), 'QA Clinic');
    await userEvent.type(screen.getByRole('textbox', { name: 'Town' }), 'Purnea');
    const clinicPhones = within(screen.getByRole('group', { name: 'More clinic numbers' }));
    await userEvent.type(clinicPhones.getByRole('textbox', { name: 'Clinic number 1' }), '91234 56789');

    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByRole('alert')).toHaveTextContent(`Check the doctor's number "call me".`);
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.click(doctorPhones.getByRole('button', { name: "Remove doctor's number 3" }));
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    const [body] = onSubmit.mock.calls[0];
    expect(body.contactPhones).toEqual(['98765 43210', '06454-222333']);
    expect(body.chambers[0].newClinic.otherPhones).toEqual(['91234 56789']);
  });

  it("lets a listed clinic's team numbers be changed, and sends them only when changed", async () => {
    const onSubmit = renderForm(vi.fn(), { clinicPhones: { k1: ['91234 56789', '06454-333444'] } });
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Dr. Q');
    await userEvent.click(await screen.findByRole('button', { name: 'Psych' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Seemanchal Nursing Home' }));
    const phones = within(screen.getByRole('group', { name: 'More clinic numbers' }));
    expect(phones.getByRole('textbox', { name: 'Clinic number 1' })).toHaveValue('91234 56789');
    expect(phones.getByRole('textbox', { name: 'Clinic number 2' })).toHaveValue('06454-333444');

    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(onSubmit.mock.calls[0][0].chambers[0].clinicOtherPhones).toBeUndefined();

    await userEvent.click(phones.getByRole('button', { name: 'Remove clinic number 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(onSubmit.mock.calls[1][0].chambers[0].clinicOtherPhones).toEqual(['91234 56789']);
  });

  it('only saves a draft when something is missing, and points to it', async () => {
    const onSubmit = renderForm();
    await userEvent.click(screen.getByRole('button', { name: '5 left to publish' }));
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Dr. Q');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a specialty.');
  });

  it('counts the clinic\'s consent, as publishing needs it', () => {
    const d = emptyDoctor();
    expect(readiness(d).find((i) => i.key === 'consent')!.ok).toBe(false);
    expect(readiness({ ...d, consentStatus: 'verbal_on_visit' }).find((i) => i.key === 'consent')!.ok).toBe(true);
  });

  it('chooses the suggested specialty once the list has loaded', async () => {
    renderForm(vi.fn(), { suggestSpecialty: 'psychiatry' });
    expect(await screen.findByRole('button', { name: 'Psych', pressed: true })).toBeInTheDocument();
  });

  it('offers only Save to someone who cannot publish, or once published', async () => {
    renderForm(vi.fn(), { canPublish: false });
    expect(screen.getByRole('button', { name: 'Save as draft' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /left to publish|Save and publish/ })).toBeNull();
  });
});
