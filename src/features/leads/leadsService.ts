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
export interface LeadNext { nextStep?: string | null; nextStepAt?: string | null; demoAt?: string | null; clearDemo?: boolean; kind?: string | null; products?: string[] }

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
};

export const leadsError = (e: unknown): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
