import { api } from '../../services/api';
import type { WhoIs } from './leadStages';

// The lead funnel for hospitals and doctors (CMS API: LeadFunnelController, /api/v1/leads, script 68).

export interface LeadTouchInfo { channel: string; label: string; detail?: string | null; at: string }
export interface LeadTimelineItem { at: string; kind: string; channel?: string | null; channelLabel?: string | null; title: string; detail?: string | null }
export interface LeadDetail {
  leadId: string; name: string; contactName?: string | null; phone?: string | null; email?: string | null; town?: string | null;
  kind?: string | null; products: string[]; beds?: number | null; stage: string; stageAt?: string | null; daysInStage: number;
  lostReason?: string | null; owner?: string | null; ownerId?: string | null; firstTouch?: LeadTouchInfo | null; lastTouch?: LeadTouchInfo | null;
  lastContactAt?: string | null; goneQuiet: boolean; hospitalId?: string | null; hospitalName?: string | null; doctorId?: string | null;
  doctorName?: string | null; radCentreId?: string | null; radCentreName?: string | null; demoAt?: string | null; nextStep?: string | null; nextStepAt?: string | null; timeline: LeadTimelineItem[]; chats: string[];
}
export interface LeadWhoResult { who: WhoIs; leadId?: string | null; leadCreated: boolean; leadStage?: string | null }
export interface LeadNext {
  nextStep?: string | null; nextStepAt?: string | null; demoAt?: string | null; clearDemo?: boolean; kind?: string | null; products?: string[];
  ownerId?: string | null; clearOwner?: boolean;
  /** Where the lead came from, set by hand (a channel key). */
  channel?: string;
}

// Marketing → Leads (MARKETING-34): funnel, channels, board and Today.
export interface LeadQuery { from?: string; to?: string; credit?: 'first' | 'last'; channel?: string; kind?: string; product?: string; town?: string; owner?: string; groupBy?: 'channel' | 'campaign' }
export interface LeadStageCount { stage: string; reached: number; movedOnPct: number | null }
export interface LeadFunnel {
  from: string; to: string; credit: string; stages: LeadStageCount[]; biggestDrop: string | null; enquiries: number; previousEnquiries: number;
  demos: number; live: number; paying: number; payingValue: number; medianEnquiryToDemoDays: number | null;
  lost: { stageLeft: string; lost: number; topReason: string | null }[];
  durations: { from: string; to: string; medianDays: number | null; leads: number }[];
  goneQuiet: number;
}
export interface LeadChannelRow {
  key: string; channel: string; label: string; detail?: string | null; enquiries: number; talking: number; demos: number; live: number; paying: number; toDemoPct: number; toPayingPct: number;
}
export interface LeadPaidRow {
  key: string; label: string; channels: string[]; spend: number | null; note?: string | null; enquiries: number; demos: number; paying: number; perDemo: number | null; perPaying: number | null;
}
export interface LeadChannels { from: string; to: string; credit: string; groupBy: string; rows: LeadChannelRow[]; total: LeadChannelRow; paid: LeadPaidRow[] }
export interface LeadCard {
  leadId: string; name: string; kind?: string | null; beds?: number | null; town?: string | null; channel?: string | null; channelLabel?: string | null;
  stage: string; daysInStage: number; demoAt?: string | null; nextStep?: string | null; nextStepAt?: string | null; ownerId?: string | null; owner?: string | null;
  goneQuiet: boolean; waitingSince?: string | null; lostReason?: string | null; lastContactAt?: string | null;
}
export interface LeadToday { waiting: LeadCard[]; demosSoon: LeadCard[]; demoCheck: LeadCard[]; goneQuiet: number; paymentsWaiting: number; total: number }
export interface LeadBoardQuery { search?: string; owner?: string; channel?: string; quiet?: boolean; needsReply?: boolean; showLost?: boolean; perStage?: number }
export interface LeadBoard { columns: { stage: string; count: number; cards: LeadCard[] }[]; today: LeadToday }
export type DemoOutcome = 'done' | 'moved' | 'no-show';
export interface MetaResultRow { path: string; stage: string; eventName: string; sent: number; failed: number; skipped: number }
export interface MetaResults {
  whatsAppOn: boolean; formsOn: boolean; chatsOn: boolean; chatLeads: number;
  chatDatasets: { account: string; channel: string; ownerId: string; datasetId?: string | null }[]; waDatasetId?: string | null; crmDatasetId?: string | null; whatsAppConnected: boolean; formAccounts: string[];
  lastSentAt?: string | null; lastError?: string | null; lastErrorAt?: string | null; whatsAppLeads: number; formLeads: number;
  rows: MetaResultRow[]; errors: { leadId: string; lead: string; path: string; stage: string; error: string; at: string }[];
  eventNames: Record<string, Record<string, string>>;
}
export interface LeadAskedQuery { from?: string; to?: string; channel?: string; kind?: string; product?: string; topic?: string }
export interface LeadAskedExample { question: string; channel: string; channelLabel: string; at: string; leadId: string; stage: string }
export interface LeadAskedTopic { topic: string; label: string; count: number; leads: number; previous: number; lostAfter: number; byArea: Record<string, number>; examples: LeadAskedExample[] }
export interface LeadAsked { from: string; to: string; messages: number; leads: number; topics: LeadAskedTopic[] }

const clean = <T extends object>(q: T) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== false)) as Partial<T>;

type Reply<T> = { data: T; message?: string };

export const leadsService = {
  get: async (id: string): Promise<{ data: LeadDetail; canEdit: boolean }> => {
    const r = await api.get(`/leads/${id}`);
    return { data: r.data.data, canEdit: Boolean(r.data.canEdit) };
  },
  move: async (id: string, stage: string, reason?: string, note?: string) =>
    (await api.post(`/leads/${id}/stage`, { stage, reason, note })).data as Reply<LeadDetail>,
  next: async (id: string, next: LeadNext) => (await api.put(`/leads/${id}/next`, next)).data as Reply<LeadDetail>,
  link: async (id: string, to: { hospitalId?: string; doctorId?: string; radCentreId?: string }) => (await api.post(`/leads/${id}/link`, to)).data as Reply<LeadDetail>,
  who: async (channel: 'whatsapp' | 'social', contactId: string, who: WhoIs) =>
    (await api.post('/leads/who', { channel, contactId, who })).data as Reply<LeadWhoResult>,
  meta: async () => {
    const r = await api.get('/leads/meta');
    return { data: r.data.data as { channels: { key: string; label: string }[]; kinds: string[]; products: string[]; lostReasons: string[] }, canEdit: Boolean(r.data.canEdit) };
  },
  funnel: async (q: LeadQuery) => (await api.get('/leads/funnel', { params: clean(q) })).data.data as LeadFunnel,
  channels: async (q: LeadQuery) => (await api.get('/leads/channels', { params: clean(q) })).data.data as LeadChannels,
  board: async (q: LeadBoardQuery): Promise<{ data: LeadBoard; canEdit: boolean }> => {
    const r = await api.get('/leads/board', { params: clean(q) });
    return { data: r.data.data, canEdit: Boolean(r.data.canEdit) };
  },
  asked: async (q: LeadAskedQuery) => (await api.get('/leads/asked', { params: clean(q) })).data.data as LeadAsked,
  metaResults: async (): Promise<{ data: MetaResults; canEdit: boolean }> => {
    const r = await api.get('/leads/meta-results');
    return { data: r.data.data, canEdit: Boolean(r.data.canEdit) };
  },
  saveMetaResults: async (b: { whatsAppOn?: boolean; formsOn?: boolean; chatsOn?: boolean; crmDatasetId?: string }) => (await api.put('/leads/meta-results', b)).data as Reply<MetaResults>,
  findChatDatasets: async () => (await api.post('/leads/meta-results/chat-datasets')).data as Reply<MetaResults>,
  findWhatsAppDataset: async () => (await api.post('/leads/meta-results/whatsapp-dataset')).data as Reply<MetaResults>,
  today: async () => (await api.get('/leads/today')).data.data as LeadToday,
  log: async (id: string, kind: 'call' | 'visit' | 'note', text: string) => (await api.post(`/leads/${id}/log`, { kind, text })).data as Reply<LeadDetail>,
  demo: async (id: string, outcome: DemoOutcome, demoAt?: string) => (await api.post(`/leads/${id}/demo`, { outcome, demoAt })).data as Reply<LeadDetail>,
};

export const leadsError = (e: unknown): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
