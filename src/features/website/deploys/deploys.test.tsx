import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DeployOverview } from './deployService';

const now = new Date().toISOString();
let overview: DeployOverview;
let canDeploy = true;
const promote = vi.fn(async () => ({ data: overview.prod.live!, message: 'Dev merged into main (1 commit).' }));
const rollback = vi.fn(async () => ({ data: overview.prod.live!, message: 'Rolling Prod back.' }));
const redeploy = vi.fn(async () => ({ data: overview.dev.live!, message: 'Started.' }));

vi.mock('./deployService', async () => {
  const real = await vi.importActual<typeof import('./deployService')>('./deployService');
  return {
    ...real,
    deployService: {
      overview: async () => ({ data: overview, canDeploy }),
      refresh: async () => ({ data: overview, canDeploy }),
      promote: () => promote(),
      rollback: () => rollback(),
      redeploy: () => redeploy(),
    },
  };
});

import DeploysTab from './DeploysTab';

describe('Manage Website → Deploys', () => {
  beforeEach(() => {
    canDeploy = true;
    promote.mockClear(); rollback.mockClear(); redeploy.mockClear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    overview = {
      site: 'nexeagle', repo: 'Nexeagle-HealthCareAI/NexEagleWebsite', repoUrl: 'https://github.com/Nexeagle-HealthCareAI/NexEagleWebsite',
      gitHubReady: true, autoRollback: true,
      dev: {
        env: 'dev', branch: 'dev', url: 'https://nexeagle-dev.nexeagle.com',
        live: { deployId: 'd1', env: 'dev', kind: 'push', status: 'success', sha: 'aaaa111', imageTag: 'dev-aaaa111', commitTitle: 'Drive page', checkStatus: 'ok', byName: 'GitHub', startedAt: now, finishedAt: now },
        head: { sha: 'aaaa111', title: 'Drive page' },
      },
      prod: {
        env: 'prod', branch: 'main', url: 'https://nexeagle.com',
        live: { deployId: 'p2', env: 'prod', kind: 'push', status: 'success', sha: 'bbbb222', imageTag: 'bbbb222', commitTitle: 'Old', checkStatus: 'failed', checkNote: '/ answered 502.', byName: 'GitHub', startedAt: now, finishedAt: now },
        rollbackTo: { deployId: 'p1', env: 'prod', kind: 'push', status: 'success', sha: 'cccc333', imageTag: 'cccc333', commitTitle: 'Older', byName: 'GitHub', startedAt: now },
        head: { sha: 'bbbb222', title: 'Old' },
      },
      toPromote: [{ sha: 'aaaa1110000', title: 'Drive page' }],
      recent: [{ deployId: 'a', env: 'prod', kind: 'auto-rollback', status: 'running', imageTag: 'cccc333', commitTitle: 'Older', note: 'Rolled back by itself.', byName: 'CMS (automatic)', startedAt: now }],
    };
  });

  it('shows Dev and Prod, the check, and what Promote takes', async () => {
    render(<DeploysTab site="nexeagle" />);
    const dev = await screen.findByRole('region', { name: /^Dev/ });
    expect(within(dev).getByText('dev-aaaa111')).toBeInTheDocument();
    expect(within(dev).getByText('Check passed')).toBeInTheDocument();
    const prod = screen.getByRole('region', { name: /^Prod/ });
    expect(within(prod).getByText('Check failed')).toBeInTheDocument();
    expect(within(prod).getByText(/answered 502/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Promote dev to Prod' })).toHaveTextContent('1 commit waiting for Prod');
    expect(screen.getByRole('region', { name: 'Recent deploys' })).toHaveTextContent('Automatic rollback');
  });

  it('promotes, rolls back and redeploys', async () => {
    render(<DeploysTab site="nexeagle" />);
    await userEvent.click(await screen.findByRole('button', { name: /Promote to Prod/ }));
    await waitFor(() => expect(promote).toHaveBeenCalled());
    const prod = screen.getByRole('region', { name: /^Prod/ });
    await userEvent.click(within(prod).getByRole('button', { name: 'Roll back to cccc333' }));
    await waitFor(() => expect(rollback).toHaveBeenCalled());
    await userEvent.click(within(screen.getByRole('region', { name: /^Dev/ })).getByRole('button', { name: /Redeploy/ }));
    await waitFor(() => expect(redeploy).toHaveBeenCalled());
  });

  it('has no buttons without website.deploy, and says when GitHub is not connected', async () => {
    canDeploy = false;
    overview = { ...overview, gitHubReady: false, problem: 'GitHub is not connected yet.' };
    render(<DeploysTab site="nexeagle" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Create the NexEagle CMS GitHub App/);
    expect(screen.queryByRole('button', { name: /Promote/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Roll back/ })).not.toBeInTheDocument();
  });
});
