import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Doctor records → Quality and call lists (MARKETING-11).

const row = (over: Record<string, unknown> = {}) => ({
  id: 'rec:1', name: 'Dr Rehan', kind: 'Doctor', town: 'Kisanganj', phone: '98765 43210', sourceLabel: 'Added by hand', editable: true, area: 'Kishanganj',
  findings: [{ kind: 'no-degree', text: 'No degree.', question: 'Which degrees does the doctor hold (MBBS, MD, MS…)?' },
    { kind: 'spelling', text: 'Town written "Kisanganj".', question: 'Confirm the town: is it Kishanganj?' }],
  notReached: 0, ...over,
});
const quality = {
  rows: 10, withFindings: 4, noArea: 1, byKind: { 'no-degree': 3, spelling: 1 },
  areas: [{ areaId: 'a1', name: 'Kishanganj', state: 'Bihar', spellings: [], places: ['Thakurganj'], pinPrefixes: ['8551'], isRestOfState: false,
    callerUserId: 'u1', caller: 'Md Aquib', rows: 5, withFindings: 2, toCall: 1 }],
  duplicates: [{ a: row(), b: row({ id: 'dd:x', name: 'Dr. Rehan', editable: false, sourceLabel: 'Doctor Dekho' }), why: 'Nearly the same name in the same area' }],
  spellings: [{ area: 'Kishanganj', town: 'Kishanganj', written: 'Kisanganj', rows: 2, fixable: 1 }],
  findings: [row()],
};
const svc = vi.hoisted(() => ({
  quality: vi.fn(async () => quality),
  callList: vi.fn(async () => ({ area: 'Kishanganj', caller: 'Md Aquib', rows: [row()], noPhone: 2 })),
  logCall: vi.fn(async () => ({ data: row(), message: 'Saved.' })),
  pair: vi.fn(async () => ({ data: true, message: 'Kept.' })),
  fixSpelling: vi.fn(async () => ({ data: 1, message: '1 row.' })),
  saveArea: vi.fn(async () => ({ data: quality.areas[0], message: 'Saved.' })),
  toDocs: vi.fn(async () => ({ data: ['Call list: Kishanganj'], message: 'Saved 1 call list.' })),
}));
vi.mock('./recordsQuality', async () => ({ ...(await vi.importActual<object>('./recordsQuality')), recordsQuality: svc }));
vi.mock('../admin/services/adminService', () => ({ adminService: { getAssignees: async () => [{ userId: 'u1', fullName: 'Md Aquib' }, { userId: 'u2', fullName: 'Alisha' }] } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import RecordsQuality from './RecordsQuality';

beforeEach(() => vi.clearAllMocks());

describe('Doctor records quality', () => {
  it('shows areas with their caller, and duplicates only offer to drop a row typed in here', async () => {
    render(<RecordsQuality canEdit />);
    const areas = await screen.findByRole('region', { name: 'Areas' });
    expect(within(areas).getByLabelText('Caller for Kishanganj')).toHaveValue('u1');
    const dups = screen.getByRole('region', { name: 'Likely duplicates' });
    expect(within(dups).getByRole('button', { name: 'Same: keep Dr. Rehan' })).toBeInTheDocument();
    expect(within(dups).queryByRole('button', { name: 'Same: keep Dr Rehan' })).toBeNull();   // the Doctor Dekho row can't be dropped here
    await userEvent.click(within(dups).getByRole('button', { name: 'Different people' }));
    await waitFor(() => expect(svc.pair).toHaveBeenCalledWith('rec:1', 'dd:x', 'different'));
    await userEvent.click(within(screen.getByRole('region', { name: 'Town spellings' })).getByRole('button', { name: 'Write 1 as Kishanganj' }));
    await waitFor(() => expect(svc.fixSpelling).toHaveBeenCalledWith('Kishanganj', 'Kisanganj'));
    await userEvent.selectOptions(within(areas).getByLabelText('Caller for Kishanganj'), 'u2');
    await waitFor(() => expect(svc.saveArea).toHaveBeenCalledWith('a1', { callerUserId: 'u2' }));
  });

  it("an area's call list logs what the clinic confirmed, only the asked-for details", async () => {
    render(<RecordsQuality canEdit />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kishanganj' }));
    const list = await screen.findByRole('region', { name: 'Call list for Kishanganj' });
    expect(within(list).getByText(/Which degrees/)).toBeInTheDocument();
    expect(within(list).getByText(/2 more with something to check but no phone/)).toBeInTheDocument();
    await userEvent.click(within(list).getByRole('button', { name: 'Log the call' }));
    expect(within(list).queryByLabelText(/Address/)).toBeNull();
    await userEvent.type(within(list).getByLabelText(/Degrees/), 'MBBS, MD');
    await userEvent.type(within(list).getByLabelText(/^Town/), 'Kishanganj');
    await userEvent.click(within(list).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(svc.logCall).toHaveBeenCalledWith('rec:1', { outcome: 'confirmed', qualifications: 'MBBS, MD', town: 'Kishanganj' }));
  });

  it('a call not reached sends no details, and lists can be saved to Docs', async () => {
    render(<RecordsQuality canEdit />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kishanganj' }));
    const list = await screen.findByRole('region', { name: 'Call list for Kishanganj' });
    await userEvent.click(within(list).getByRole('button', { name: 'Log the call' }));
    await userEvent.type(within(list).getByLabelText(/Degrees/), 'MBBS');
    await userEvent.selectOptions(within(list).getByLabelText('How it went'), 'not-reached');
    expect(within(list).queryByLabelText(/Degrees/)).toBeNull();
    await userEvent.click(within(list).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(svc.logCall).toHaveBeenCalledWith('rec:1', { outcome: 'not-reached', note: undefined }));
    await userEvent.click(screen.getByRole('button', { name: "Save this week's call lists to Docs" }));
    await waitFor(() => expect(svc.toDocs).toHaveBeenCalled());
  });

  it('shows no buttons to someone who can only look', async () => {
    render(<RecordsQuality canEdit={false} />);
    await screen.findByRole('region', { name: 'Areas' });
    expect(screen.queryByRole('button', { name: 'Different people' })).toBeNull();
    expect(screen.queryByRole('button', { name: "Save this week's call lists to Docs" })).toBeNull();
  });
});
