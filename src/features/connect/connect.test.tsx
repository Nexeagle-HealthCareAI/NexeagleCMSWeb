import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const apiMock = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('../../services/api', () => ({ api: apiMock }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ConnectClaudePage from './ConnectClaudePage';
import ConnectedApps from './ConnectedApps';
import { deniedUrl, goTo, readConnectRequest, when } from './connectService';

const ok = (data: unknown) => ({ data: { success: true, data } });
const challenge = 'wI6p3SXwBBurSVewExgvh_SoV_j_xuooabHcHan3zjM';
const query = `?client_id=cl_1&redirect_uri=${encodeURIComponent('https://claude.ai/api/mcp/auth_callback')}&code_challenge=${challenge}&code_challenge_method=S256&state=st-9`;

const preview = {
  appName: 'Claude', redirectHost: 'claude.ai', userName: 'Aquib Hussain', allowed: true, boards: ['Content'],
  canDo: ['See the items on the boards you can open: Content', 'Add items and comments, and @mention people'],
  neverDo: ['Delete items, columns or comments', 'Copy out whole boards (your role does not allow exporting, so it sees your own items in a board list)'],
};

const page = (search = query) => render(<MemoryRouter initialEntries={[`/connect/claude${search}`]}><ConnectClaudePage /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  goTo.assign = vi.fn();
});

describe('Connect Claude', () => {
  it('shows what Claude can and can never do for this person, and Allow sends them back to Claude with the code', async () => {
    apiMock.get.mockResolvedValue(ok(preview));
    apiMock.post.mockResolvedValue(ok({ redirectTo: 'https://claude.ai/api/mcp/auth_callback?code=nxc_x&state=st-9' }));
    const user = userEvent.setup();
    page();
    expect(await screen.findByRole('heading', { name: 'Connect Claude to your Daily Work Board?' })).toBeInTheDocument();
    expect(screen.getByText(/Signed in as/)).toHaveTextContent('Aquib Hussain · goes back to claude.ai');
    const never = screen.getByRole('region', { name: 'Claude will never' });
    expect(within(never).getByText(/Delete items/)).toBeInTheDocument();
    expect(within(never).getByText(/Copy out whole boards/)).toBeInTheDocument();
    expect(apiMock.get).toHaveBeenCalledWith('/connect/claude/preview', { params: { clientId: 'cl_1', redirectUri: 'https://claude.ai/api/mcp/auth_callback' } });

    await user.click(screen.getByRole('button', { name: 'Allow' }));
    expect(apiMock.post).toHaveBeenCalledWith('/connect/claude/allow', {
      clientId: 'cl_1', redirectUri: 'https://claude.ai/api/mcp/auth_callback', codeChallenge: challenge, codeChallengeMethod: 'S256', state: 'st-9',
    });
    await waitFor(() => expect(goTo.assign).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?code=nxc_x&state=st-9'));
  });

  it('Cancel tells Claude the person said no', async () => {
    apiMock.get.mockResolvedValue(ok(preview));
    const user = userEvent.setup();
    page();
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    const sent = new URL((goTo.assign as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(sent.origin + sent.pathname).toBe('https://claude.ai/api/mcp/auth_callback');
    expect(sent.searchParams.get('error')).toBe('access_denied');
    expect(sent.searchParams.get('state')).toBe('st-9');
    expect(apiMock.post).not.toHaveBeenCalled();
  });

  it('offers no Allow when the role does not include Claude', async () => {
    apiMock.get.mockResolvedValue(ok({ ...preview, allowed: false }));
    page();
    expect(await screen.findByRole('alert')).toHaveTextContent('Your role does not include using the board from Claude');
    expect(screen.queryByRole('button', { name: 'Allow' })).not.toBeInTheDocument();
  });

  it('a link the API does not recognise goes nowhere, not even on Cancel', async () => {
    apiMock.get.mockRejectedValue({ response: { status: 400, data: { message: 'This link to connect Claude is not valid. Start again from Claude.' } } });
    page();
    expect(await screen.findByRole('alert')).toHaveTextContent('not valid');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Allow' })).not.toBeInTheDocument();
  });

  it('a half link is refused without asking the API', async () => {
    page('?client_id=cl_1');
    expect(screen.getByRole('alert')).toHaveTextContent('not complete');
    expect(apiMock.get).not.toHaveBeenCalled();
  });

  it('reads the request and builds the answers Claude expects', () => {
    const r = readConnectRequest(query)!;
    expect(r).toMatchObject({ clientId: 'cl_1', codeChallengeMethod: 'S256', state: 'st-9' });
    expect(deniedUrl({ ...r, redirectUri: 'http://localhost:3333/cb?x=1', state: null })).toBe('http://localhost:3333/cb?x=1&error=access_denied&error_description=The+person+chose+not+to+connect.');
    const now = new Date('2026-12-12T12:00:00');
    expect(when('2026-12-12T06:00:00', now)).toMatch(/^Today, /);
    expect(when('2026-12-11T06:00:00', now)).toMatch(/^Yesterday, /);
    expect(when('2026-12-01T06:00:00', now)).toMatch(/^1 Dec 2026, /);
  });
});

describe('Connected apps', () => {
  it('lists the connections with this week’s work through Claude, and disconnects one', async () => {
    apiMock.get.mockResolvedValueOnce(ok({
      connections: [{ connectionId: 'c1', userId: 'u1', userName: 'Aquib Hussain', appName: 'Claude', createdAt: '2026-12-10T10:42:00Z', lastUsedAt: '2026-12-12T05:50:00Z', endsAt: '2027-01-11T05:50:00Z' }],
      changesThisWeek: 14, commentsThisWeek: 6,
    })).mockResolvedValueOnce(ok({ connections: [], changesThisWeek: 14, commentsThisWeek: 6 }));
    apiMock.delete.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();
    render(<ConnectedApps />);
    expect(await screen.findByText(/this week 14 changes and 6 comments through Claude/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Disconnect the connection made/ }));
    expect(apiMock.delete).toHaveBeenCalledWith('/connect/apps/c1');
    expect(await screen.findByText(/Claude is not connected/)).toBeInTheDocument();
  });
});
