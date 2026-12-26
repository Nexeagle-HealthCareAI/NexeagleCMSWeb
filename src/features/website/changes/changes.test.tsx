import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PullDetail, PullsOverview } from './pullService';

const now = new Date().toISOString();
let overview: PullsOverview;
let canDeploy = true;
const merge = vi.fn(async () => ({ message: 'Merged #12 into dev.' }));
const close = vi.fn(async () => ({ message: 'Closed #13 without merging.' }));
const detail: PullDetail = {
  number: 12, title: 'Add FAQ to the 1HMS page', branch: 'cms/add-faq', base: 'dev', draft: false, checks: 'passed', mergeable: true,
  changedFiles: 1, additions: 3, deletions: 1, htmlUrl: 'https://github.com/x/y/pull/12', headSha: 'abc', createdAt: now, updatedAt: now,
  body: 'Questions from Search Console.\n---\nOpened from the NexEagle CMS', files: [{ path: 'app/solutions/1hms/page.tsx', status: 'modified', additions: 3, deletions: 1, patch: '@@ -1 +1 @@\n-old line\n+new line' }],
};

vi.mock('./pullService', async () => {
  const real = await vi.importActual<typeof import('./pullService')>('./pullService');
  return {
    ...real,
    pullService: {
      list: async () => ({ data: overview, canDeploy }),
      get: async () => detail,
      merge: () => merge(),
      close: () => close(),
    },
  };
});

import ChangesTab from './ChangesTab';

describe('Manage Website → Changes', () => {
  beforeEach(() => {
    canDeploy = true;
    merge.mockClear(); close.mockClear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    overview = {
      site: 'nexeagle', repo: 'Nexeagle-HealthCareAI/NexEagleWebsite', repoUrl: 'https://github.com/Nexeagle-HealthCareAI/NexEagleWebsite',
      devBranch: 'dev', devUrl: 'https://nexeagle-dev.nexeagle.com', gitHubReady: true, openedToday: 2, dailyLimit: 10,
      open: [
        { ...detail, openedBy: 'Md Tasquil Noori (via Claude)', checksUrl: 'https://github.com/x/y/actions/runs/1' },
        { number: 13, title: 'Broken layout', branch: 'cms/layout', base: 'dev', author: 'someone', draft: false, checks: 'failed', mergeable: true,
          changedFiles: 2, additions: 10, deletions: 4, htmlUrl: 'https://github.com/x/y/pull/13', headSha: 'def', createdAt: now, updatedAt: now,
          blocker: 'Its build failed in GitHub Actions: fix it before merging.' },
      ],
      recent: [{ number: 9, title: 'Old fix', state: 'merged', openedBy: 'A', finishedBy: 'B', createdAt: now, finishedAt: now }],
    };
  });

  it('shows each pull request with its build, who opened it and whether it can be merged', async () => {
    render(<ChangesTab site="nexeagle" />);
    const ready = await screen.findByRole('article', { name: /#12/ });
    expect(within(ready).getByText('Build passed')).toBeInTheDocument();
    expect(within(ready).getByText(/opened from the CMS by Md Tasquil Noori \(via Claude\)/)).toBeInTheDocument();
    expect(within(ready).getByText(/Ready to merge into dev/)).toBeInTheDocument();
    const broken = screen.getByRole('article', { name: /#13/ });
    expect(within(broken).getByText('Build failed')).toBeInTheDocument();
    expect(within(broken).getByText(/fix it before merging/)).toBeInTheDocument();
    expect(within(broken).getByRole('button', { name: /Merge/ })).toBeDisabled();
    expect(screen.getByText(/opened from the CMS today: 2 of 10/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Recently merged or closed' })).toHaveTextContent('Old fix');
  });

  it('merges, closes and shows the files', async () => {
    const user = userEvent.setup();
    render(<ChangesTab site="nexeagle" />);
    const ready = await screen.findByRole('article', { name: /#12/ });
    await user.click(within(ready).getByRole('button', { name: /Files and changes/ }));
    expect(await within(ready).findByText('app/solutions/1hms/page.tsx')).toBeInTheDocument();
    expect(within(ready).getByText('Questions from Search Console.')).toBeInTheDocument();
    await user.click(within(ready).getByRole('button', { name: /Merge/ }));
    await waitFor(() => expect(merge).toHaveBeenCalled());
    await user.click(within(screen.getByRole('article', { name: /#13/ })).getByRole('button', { name: /Close/ }));
    await waitFor(() => expect(close).toHaveBeenCalled());
  });

  it('hides the buttons without the deploy permission, and says when GitHub is not connected', async () => {
    canDeploy = false;
    const { unmount } = render(<ChangesTab site="nexeagle" />);
    const ready = await screen.findByRole('article', { name: /#12/ });
    expect(within(ready).queryByRole('button', { name: /Merge/ })).not.toBeInTheDocument();
    unmount();
    canDeploy = true;
    overview = { ...overview, gitHubReady: false, open: [], problem: 'GitHub is not connected yet.' };
    render(<ChangesTab site="nexeagle" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('GitHub is not connected yet.');
  });
});
