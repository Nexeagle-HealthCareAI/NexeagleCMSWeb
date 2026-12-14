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
import { resetMockDoctors } from './services/mockWebsite';

const open = () =>
  render(
    <MemoryRouter initialEntries={['/website/doctors']}>
      <Routes><Route path="/website/:tab" element={<WebsitePage />} /></Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  resetMockDoctors();
  Object.assign(can, { view: true, edit: true, publish: true });
});

describe('Manage Website → Doctors', () => {
  it('lists each doctor with what their page lacks and where their Google listing stands', async () => {
    open();
    const row = await screen.findByRole('listitem', { name: 'Dr A. Kumar (example)' });
    expect(within(row).getByText('No photo')).toBeInTheDocument();
    expect(within(row).getByRole('combobox')).toHaveValue('Unknown');
    const linked = screen.getByRole('listitem', { name: 'Dr R. Singh (example)' });
    expect(within(linked).getByText('Page complete')).toBeInTheDocument();
    expect(within(linked).getByText(/Badge on clinic\.example · 6 visits/)).toBeInTheDocument();
  });

  it('filters by view and search', async () => {
    open();
    await screen.findByRole('listitem', { name: 'Dr A. Kumar (example)' });
    await userEvent.click(screen.getByRole('button', { name: 'Linked' }));
    await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Dr A. Kumar (example)' })).not.toBeInTheDocument());
    expect(screen.getByRole('listitem', { name: 'Dr R. Singh (example)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    await userEvent.type(screen.getByLabelText('Find a doctor'), 'araria');
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
    expect(screen.getByRole('listitem', { name: 'Dr M. Alam (example)' })).toBeInTheDocument();
  });

  it('copies the message with the share link and marks the doctor as asked', async () => {
    const user = userEvent.setup();
    open();
    const row = await screen.findByRole('listitem', { name: 'Dr A. Kumar (example)' });
    await user.click(within(row).getByRole('button', { name: /Copy message/ }));
    const text = await navigator.clipboard.readText();
    expect(text).toContain('/doctors/dr-a-kumar-example--d1/share');
    expect(text).toContain('Photo, Fee');
    await user.click(within(row).getByRole('button', { name: /Mark as asked/ }));
    const kumar = () => screen.getByRole('listitem', { name: 'Dr A. Kumar (example)' });
    await waitFor(() => expect(within(kumar()).getByRole('combobox')).toHaveValue('Asked'));
    expect(within(kumar()).getByText(/Asked today/)).toBeInTheDocument();
  });

  it('lets a viewer read but not change', async () => {
    Object.assign(can, { edit: false });
    open();
    const row = await screen.findByRole('listitem', { name: 'Dr A. Kumar (example)' });
    expect(within(row).getByRole('combobox')).toBeDisabled();
    expect(within(row).queryByRole('button', { name: /Mark as asked/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Read now/ })).not.toBeInTheDocument();
  });

  it("checks a doctor's listings on other sites against Doctor Dekho", async () => {
    const user = userEvent.setup();
    open();
    const row = await screen.findByRole('listitem', { name: 'Dr A. Kumar (example)' });
    await user.click(within(row).getByRole('button', { name: /Listings \(0\/5 checked\)/ }));
    const panel = within(row).getByLabelText('Dr A. Kumar (example): listings on other sites');
    expect(within(panel).getByText(/Doctor Dekho shows: Example Clinic/)).toBeInTheDocument();
    const jd = within(panel).getAllByRole('listitem').find(li => li.textContent?.includes('JustDial'))!;
    await user.click(within(jd).getByRole('button', { name: 'Record' }));
    await user.type(within(jd).getByLabelText('Phone it shows'), '90000 00009');
    await user.click(within(jd).getByRole('button', { name: 'Save' }));
    const fresh = () => screen.getByRole('listitem', { name: 'Dr A. Kumar (example)' });
    expect(await within(fresh()).findByText(/Phone differs: JustDial shows 9000000009/)).toBeInTheDocument();
    expect(within(fresh()).getByRole('button', { name: /1\/5 checked, 1 to fix/ })).toBeInTheDocument();
  });
});
