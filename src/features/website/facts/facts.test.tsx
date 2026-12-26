import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FactSave, SiteFacts, SourceSave } from './factsService';
import { taskLink } from '../websiteUtils';

const now = new Date().toISOString();
let facts: SiteFacts;
let canEdit = true;
const saveSource = vi.fn<(s: SourceSave) => Promise<{ message: string }>>(async () => ({ message: 'Saved.' }));
const saveFact = vi.fn<(f: FactSave) => Promise<{ message: string }>>(async () => ({ message: 'Saved.' }));
const check = vi.fn(async () => ({ message: 'Read 3 page(s) and listing(s).' }));

vi.mock('./factsService', async () => {
  const real = await vi.importActual<typeof import('./factsService')>('./factsService');
  return {
    ...real,
    factsService: {
      get: async () => ({ data: facts, canEdit }),
      saveFact: (f: FactSave) => saveFact(f),
      saveSource: (s: SourceSave) => saveSource(s),
      check: () => check(),
    },
  };
});

import FactsTab from './FactsTab';

describe('Manage Website → Facts', () => {
  beforeEach(() => {
    canEdit = true;
    saveSource.mockClear(); saveFact.mockClear(); check.mockClear();
    facts = {
      site: 'nexeagle', clashes: 1, listedLive: 1, notListed: 1, lastCheckedAt: now,
      facts: [
        { factId: 'f1', key: 'phone', label: 'Phone', kind: 'phone', value: '+91 80749 06808', alsoAccept: [], isActive: true, updatedAt: now },
        { factId: 'f2', key: 'price-1hms', label: '1HMS price', kind: 'price', value: '12000', product: '1HMS', alsoAccept: [], isActive: true, updatedAt: now },
      ],
      pages: [{ sourceId: 'p1', kind: 'page', name: 'Home page', url: 'https://nexeagle.com/', status: 'live', checkedAt: now, clashes: 0,
        findings: [{ key: 'phone', label: 'Phone', state: 'found' }, { key: 'price-1hms', label: '1HMS price', state: 'found' }] }],
      directories: [
        { sourceId: 'd1', kind: 'directory', name: 'SoftwareSuggest', url: 'https://www.softwaresuggest.com/nexeagle', status: 'live', checkedAt: now, clashes: 1,
          findings: [{ key: 'price-1hms', label: '1HMS price', state: 'clash', seen: '1HMS shown at ₹15,000' }] },
        { sourceId: 'd2', kind: 'directory', name: 'G2', status: 'not-listed', clashes: 0, findings: [] },
      ],
    };
  });

  it('shows the facts and what each page and listing says', async () => {
    render(<FactsTab site="nexeagle" />);
    expect(await screen.findByRole('region', { name: 'Summary' })).toHaveTextContent('1places giving a different fact');
    const f = screen.getByRole('region', { name: 'Facts' });
    expect(within(f).getByText('1HMS ₹12,000 a year')).toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'SoftwareSuggest' })).getByText(/1HMS price: different \(1HMS shown at ₹15,000\)/)).toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'G2' })).getByText('No address yet.')).toBeInTheDocument();
  });

  it('records a listing and reads everything again', async () => {
    const user = userEvent.setup();
    render(<FactsTab site="nexeagle" />);
    const g2 = await screen.findByRole('listitem', { name: 'G2' });
    await user.selectOptions(within(g2).getByLabelText('G2 state'), 'submitted');
    await user.type(within(g2).getByLabelText('G2 note'), 'Sent 5 Jan');
    await user.click(within(g2).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saveSource).toHaveBeenCalledWith(expect.objectContaining({ name: 'G2', status: 'submitted', note: 'Sent 5 Jan' })));
    await user.click(screen.getByRole('button', { name: /Read everything now/ }));
    await waitFor(() => expect(check).toHaveBeenCalled());
  });

  it('edits a fact, and is read-only without edit; Today links clashes here', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<FactsTab site="nexeagle" />);
    await user.click(await screen.findByRole('button', { name: 'Edit Phone' }));
    const form = screen.getByRole('group', { name: 'Edit Phone' });
    await user.clear(within(form).getByLabelText('As it should read'));
    await user.type(within(form).getByLabelText('As it should read'), '+91 80749 06809');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saveFact).toHaveBeenCalledWith(expect.objectContaining({ key: 'phone', value: '+91 80749 06809' })));
    unmount();
    canEdit = false;
    render(<FactsTab site="nexeagle" />);
    await screen.findByRole('region', { name: 'Summary' });
    expect(screen.queryByRole('button', { name: /Read everything now/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('G2 state')).not.toBeInTheDocument();
    expect(taskLink({ kind: 'fact-clash', title: '', detail: '', impressions: 0, priority: 2, action: '' }).to).toBe('/website/facts');
  });
});
