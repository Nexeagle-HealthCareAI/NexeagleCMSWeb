import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const can = vi.hoisted(() => ({ view: true, edit: true, publish: false }));
vi.mock('./access', () => ({
  WEBSITE_MOCK: true,
  canViewWebsite: () => true,
  websiteCan: () => ({ ...can }),
}));

import GoogleDoctorsPage from './GoogleDoctorsPage';
import { resetMockLeads } from './services/mockWebsite';

const open = () => render(<MemoryRouter initialEntries={['/doctors/google']}><GoogleDoctorsPage /></MemoryRouter>);

beforeEach(() => {
  resetMockLeads();
  Object.assign(can, { view: true, edit: true });
});

describe('Doctor Dekho → Found on Google', () => {
  it('lists places to call in a town, records a call, and finds more on Google', async () => {
    const user = userEvent.setup();
    open();
    const hospital = await screen.findByRole('listitem', { name: 'Example City Hospital (example)' });
    expect(within(hospital).getByText(/ask for the list of doctors/)).toBeInTheDocument();
    expect(within(hospital).getByRole('link', { name: /090000 00011/ })).toHaveAttribute('href', 'tel:09000000011');
    expect(within(hospital).getByRole('link', { name: /Add a doctor/ })).toHaveAttribute('href', '/doctors/add?town=Purnia');

    const form = within(hospital).getByLabelText(/What came of calling/);
    await user.selectOptions(within(form).getByRole('combobox', { name: 'What came of the call' }), 'Added');
    await user.type(within(form).getByRole('textbox', { name: 'Doctors added' }), '4');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Added to Doctor Dekho, 4 doctor\(s\) added/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Kishanganj/ }));
    expect(await screen.findByRole('listitem', { name: 'Example Dental Care (example)' })).toBeInTheDocument();
    expect(screen.getByText('No phone on Google')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Search Google in Kishanganj' }));
    expect(await screen.findByRole('listitem', { name: 'Example Child Clinic, Kishanganj (example)' })).toBeInTheDocument();
    expect(screen.getByText('Place details from Google Maps.')).toBeInTheDocument();
  });

  it('lets a viewer read the list but not record calls', async () => {
    can.edit = false;
    open();
    const hospital = await screen.findByRole('listitem', { name: 'Example City Hospital (example)' });
    expect(within(hospital).queryByLabelText(/What came of calling/)).toBeNull();
    await waitFor(() => expect(screen.queryByRole('button', { name: /Search Google/ })).toBeNull());
  });
});
