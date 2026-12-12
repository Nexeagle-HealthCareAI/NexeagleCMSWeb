import { api } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';

// Claude on the Daily Work Board: the Connect page and My profile → Connected apps (ClaudeConnectController).

export interface ConnectPreview {
  appName: string;
  /** Where the browser goes back to after Allow, so the person can see it is Claude. */
  redirectHost: string;
  userName: string;
  /** False when the person's role does not include using the board from Claude. */
  allowed: boolean;
  boards: string[];
  canDo: string[];
  neverDo: string[];
}

export interface AppConnection {
  connectionId: string;
  userId: string;
  userName: string;
  appName: string;
  createdAt: string;
  lastUsedAt: string | null;
  endsAt: string;
}

export interface ConnectedApps {
  connections: AppConnection[];
  changesThisWeek: number;
  commentsThisWeek: number;
}

/** What Claude sent the person here with (OAuth authorize, passed on by the API). */
export interface ConnectRequest {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  state: string | null;
}

export const CLAUDE_PERMISSION = 'work.claude';

/** Sends the browser on; an object so tests can watch it. */
export const goTo = { assign: (url: string) => window.location.assign(url) };

export function readConnectRequest(search: string): ConnectRequest | null {
  const q = new URLSearchParams(search);
  const clientId = q.get('client_id');
  const redirectUri = q.get('redirect_uri');
  const codeChallenge = q.get('code_challenge');
  if (!clientId || !redirectUri || !codeChallenge) return null;
  return { clientId, redirectUri, codeChallenge, codeChallengeMethod: q.get('code_challenge_method') ?? 'S256', state: q.get('state') };
}

/** Where Cancel sends the browser: back to Claude, which then says the person said no. */
export function deniedUrl(r: ConnectRequest): string {
  const u = new URL(r.redirectUri);
  u.searchParams.set('error', 'access_denied');
  u.searchParams.set('error_description', 'The person chose not to connect.');
  if (r.state) u.searchParams.set('state', r.state);
  return u.toString();
}

const base = API_ENDPOINTS.CONNECT;

export const connectService = {
  preview: async (r: ConnectRequest) =>
    (await api.get(`${base}/claude/preview`, { params: { clientId: r.clientId, redirectUri: r.redirectUri } })).data.data as ConnectPreview,
  allow: async (r: ConnectRequest) =>
    (await api.post(`${base}/claude/allow`, {
      clientId: r.clientId, redirectUri: r.redirectUri, codeChallenge: r.codeChallenge, codeChallengeMethod: r.codeChallengeMethod, state: r.state,
    })).data.data.redirectTo as string,
  mine: async () => (await api.get(`${base}/apps`)).data.data as ConnectedApps,
  disconnect: async (connectionId: string) => { await api.delete(`${base}/apps/${encodeURIComponent(connectionId)}`); },
};

/** The API's message when there is one. */
export function connectProblem(err: unknown, fallback: string): string {
  const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  return typeof m === 'string' && m.trim() ? m : fallback;
}

/** "Today, 11:20 am", "Yesterday, 6:02 pm" or "10 Dec 2026, 4:12 pm", in the viewer's time. */
export function when(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86_400_000);
  if (diff === 0) return `Today, ${time}`;
  if (diff === 1) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`;
}
