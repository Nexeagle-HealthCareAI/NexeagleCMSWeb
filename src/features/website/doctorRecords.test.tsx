import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const can = vi.hoisted(() => ({ view: true, edit: true, publish: false }));
vi.mock('./access', () => ({
  WEBSITE_MOCK: true,
  canViewWebsite: () => true,
  websiteCan: () => ({ ...can }),
}));

import DoctorRecordsPage from './DoctorRecordsPage';
import { resetMockRecords } from './services/mockWebsite';

const open = () => render(<MemoryRouter initialEntries={['/doctors/records']}><DoctorRecordsPage /></MemoryRouter>);

beforeEach(() => {
  resetMockRecords();
  Object.assign(can, { view: true, edit: true });
});

describe('Doctor Dekho → Doctor records', () => {
  it('shows every source in one sheet, edits a typed-in cell and filters', async () => {
    const user = userEvent.setup();
    open();
    expect(await screen.findByRole('link', { name: /Dr Example One \(example\)/ })).toHaveAttribute('href', 'https://doctordekho.nexeagle.com/doctors/dr-example-one');
    expect(screen.getByText('Missing photo, about')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Show Google's details" })).toBeInTheDocument();

    // A row the team typed in is edited cell by cell.
    await user.click(screen.getByRole('button', { name: /Dr Example Three \(example\): qualifications/ }));
    const input = screen.getByRole('textbox', { name: 'qualifications' });
    await user.clear(input);
    await user.type(input, 'MBBS, MS (Obs & Gynae){Enter}');
    expect(await screen.findByRole('button', { name: /qualifications, MBBS, MS \(Obs & Gynae\)/ })).toBeInTheDocument();

    // Google's details are shown only when asked for.
    await user.click(screen.getByRole('button', { name: "Show Google's details" }));
    expect(await screen.findByText('Example Hospital, Katihar (example)')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Town' }), 'Kishanganj');
    expect(screen.queryByText(/Dr Example One/)).not.toBeInTheDocument();
    expect(screen.getByText(/Dr Example Two/)).toBeInTheDocument();
  });

  it('adds a row, imports rows pasted from Excel, and groups hospitals', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByText(/Dr Example Three/);

    await user.click(screen.getByRole('button', { name: /Add a row/ }));
    const form = screen.getByRole('form', { name: 'Add a doctor or hospital' });
    await user.type(within(form).getByRole('textbox', { name: 'Name' }), 'Dr Example Four (example)');
    await user.type(within(form).getByRole('textbox', { name: 'Town' }), 'Katihar');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: /Dr Example Four \(example\): name/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Import from Excel/ }));
    const box = screen.getByRole('textbox', { name: 'Or paste rows from Excel' });
    await user.click(box);
    await user.paste('Doctor\tTown\nDr Example Five (example)\tPurnia\nDr Example Six (example)\tPurnia');
    await user.click(screen.getByRole('button', { name: 'Import 2 row(s)' }));
    expect(await screen.findByRole('button', { name: /Dr Example Six \(example\): name/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hospitals and clinics' }));
    const hospital = screen.getByRole('rowheader', { name: 'Example Hospital (example)' }).closest('tr')!;
    expect(within(hospital).getByText('Purnia')).toBeInTheDocument();
  });

  it('hides archived rows until asked, and sorts names without the "Dr"', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByText(/Dr Example Three/);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status of Dr Example Three (example)' }), 'Archived');
    await waitForElementToBeRemoved(() => screen.queryByRole('button', { name: /Dr Example Three \(example\): name/ }));
    await user.click(screen.getByRole('button', { name: 'Show archived' }));
    expect(screen.getByRole('button', { name: /Dr Example Three \(example\): name/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Doctor$/ }));
    const names = screen.getAllByRole('rowheader').map(h => h.textContent ?? '').filter(Boolean);
    const at = (n: string) => names.findIndex(x => x.includes(n));
    expect(at('Dr Example One')).toBeGreaterThanOrEqual(0);
    expect(at('Dr Example One')).toBeLessThan(at('Dr Example Two'));
  });

  it('is read-only without website.edit', async () => {
    can.edit = false;
    open();
    expect(await screen.findByText('Dr Example Three (example)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add a row/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Import from Excel/ })).not.toBeInTheDocument();
  });
});
