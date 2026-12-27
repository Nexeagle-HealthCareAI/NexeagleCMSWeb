import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { LeadBoard, LeadChannels, LeadDetail, LeadFunnel, LeadToday } from './leadsService';

// Marketing → Leads (MARKETING-34): the funnel, channels, board and the lead page.

const card = (id: string, name: string, stage: string, extra: Record<string, unknown> = {}) => ({
  leadId: id, name, kind: 'hospital', town: 'Purnia', channel: 'whatsapp.ad', channelLabel: 'WhatsApp · Meta ad', stage, daysInStage: 3, goneQuiet: false, ...extra,
});
const today: LeadToday = { waiting: [card('l1', 'City Care', 'Enquiry', { waitingSince: new Date(Date.now() - 40 * 60000).toISOString() })], demosSoon: [], demoCheck: [], goneQuiet: 2, paymentsWaiting: 0, total: 2 };
const funnel: LeadFunnel = {
  from: '2026-10-01', to: '2026-12-27', credit: 'first', biggestDrop: 'Demo booked', enquiries: 40, previousEnquiries: 32, demos: 10, live: 4, paying: 2, payingValue: 24000,
  medianEnquiryToDemoDays: 6, goneQuiet: 5,
  stages: [['Enquiry', 40, null], ['Talking', 30, 75], ['Demo booked', 10, 33], ['Demo done', 8, 80], ['Onboarding', 5, 63], ['Live', 4, 80], ['Paying', 2, 50]].map(([stage, reached, movedOnPct]) => ({ stage: stage as string, reached: reached as number, movedOnPct: movedOnPct as number | null })),
  lost: [{ stageLeft: 'Talking', lost: 9, topReason: 'Price' }],
  durations: [{ from: 'Enquiry', to: 'First reply from the team', medianDays: 0.2, leads: 30 }],
};
const channels: LeadChannels = {
  from: '2026-10-01', to: '2026-12-27', credit: 'first', groupBy: 'channel',
  rows: [{ key: 'whatsapp.ad', channel: 'whatsapp.ad', label: 'WhatsApp · Meta ad', enquiries: 20, talking: 15, demos: 6, live: 2, paying: 1, toDemoPct: 30, toPayingPct: 5 }],
  total: { key: 'all', channel: 'all', label: 'All channels', enquiries: 40, talking: 30, demos: 10, live: 4, paying: 2, toDemoPct: 25, toPayingPct: 5 },
  paid: [
    { key: 'meta-ctwa', label: 'Meta · click-to-WhatsApp ads', channels: ['whatsapp.ad'], spend: 6000, enquiries: 20, demos: 6, paying: 1, perDemo: 1000, perPaying: 6000 },
    { key: 'google-ads', label: 'Google Ads', channels: ['website.ads'], spend: null, note: "nexeagle.com's Google Ads account is not connected in Google → Setup.", enquiries: 0, demos: 0, paying: 0, perDemo: null, perPaying: null },
  ],
};
const board: LeadBoard = {
  columns: ['Enquiry', 'Talking', 'Demo booked', 'Demo done', 'Onboarding', 'Live', 'Paying'].map(stage => ({
    stage, count: stage === 'Enquiry' ? 1 : 0, cards: stage === 'Enquiry' ? [today.waiting[0]] : [],
  })),
  today,
};
const detail = (over: Partial<LeadDetail> = {}): LeadDetail => ({
  leadId: 'l1', name: 'City Care', contactName: 'Dr Alam', phone: '+919800000001', town: 'Purnia', kind: 'hospital', products: ['1HMS'], stage: 'Talking', daysInStage: 2,
  goneQuiet: false, timeline: [{ at: '2026-12-20T05:00:00Z', kind: 'in', channelLabel: 'WhatsApp · Meta ad', title: 'Message from them', detail: 'Need a demo' }], chats: ['whatsapp:c1'],
  firstTouch: { channel: 'whatsapp.ad', label: 'WhatsApp · Meta ad', detail: '1HMS CTWA', at: '2026-12-20T05:00:00Z' }, ...over,
});

const metaStatus = (over: Record<string, unknown> = {}) => ({
  whatsAppOn: false, formsOn: false, chatsOn: false, chatLeads: 2, chatDatasets: [{ account: 'NexEagle', channel: 'instagram', ownerId: 'ig1', datasetId: null }], waDatasetId: null, crmDatasetId: null, whatsAppConnected: true, formAccounts: ['NexEagle'], whatsAppLeads: 6, formLeads: 3,
  rows: [{ path: 'whatsapp', stage: 'Enquiry', eventName: 'LeadSubmitted', sent: 4, failed: 1, skipped: 2 }],
  errors: [{ leadId: 'l1', lead: 'City Care', path: 'whatsapp', stage: 'Enquiry', error: 'Invalid parameter', at: '2026-12-26T05:00:00Z' }],
  lastError: 'Invalid parameter', eventNames: {}, ...over,
});
const svc = vi.hoisted(() => ({
  today: vi.fn(async () => today),
  metaResults: vi.fn(async () => ({ data: metaStatus(), canEdit: true })),
  findChatDatasets: vi.fn(async () => ({ data: metaStatus({ chatDatasets: [{ account: 'NexEagle', channel: 'instagram', ownerId: 'ig1', datasetId: 'ds-ig1' }] }), message: '1 dataset found.' })),
  findWhatsAppDataset: vi.fn(async () => ({ data: metaStatus({ waDatasetId: '555000111' }), message: 'WhatsApp dataset 555000111 found.' })),
  saveMetaResults: vi.fn(async (b: Record<string, unknown>) => ({ data: metaStatus({ waDatasetId: '555000111', ...b }), message: 'Saved.' })),
  asked: vi.fn(async () => ({
    from: '2026-12-21', to: '2026-12-27', messages: 7, leads: 5,
    topics: [
      { topic: 'price', label: 'Price and plans', count: 4, leads: 3, previous: 1, lostAfter: 1, byArea: { whatsapp: 3, instagram: 1 },
        examples: [{ question: '1HMS ka price kitna hai per year?', channel: 'whatsapp.ad', channelLabel: 'WhatsApp · Meta ad', at: '2026-12-26T05:00:00Z', leadId: 'l1', stage: 'Talking' }] },
      { topic: 'abdm', label: 'ABDM, ABHA and Ayushman', count: 0, leads: 0, previous: 2, lostAfter: 0, byArea: {}, examples: [] },
    ],
  })),
  meta: vi.fn(async () => ({ data: { channels: [{ key: 'field.visit', label: 'Field · visit' }, { key: 'field.manual', label: 'Field · added by hand' }], kinds: ['hospital', 'doctor'], products: ['1HMS', '1Rad', 'Doctor Dekho', 'NexMarket'], lostReasons: [] }, canEdit: true })),
  funnel: vi.fn(async () => funnel),
  channels: vi.fn(async () => channels),
  board: vi.fn(async () => ({ data: board, canEdit: true })),
  get: vi.fn(async () => ({ data: detail(), canEdit: true })),
  move: vi.fn(async (_id: string, stage: string) => ({ data: detail({ stage, lostReason: stage === 'Lost' ? 'Price' : null }), message: `Moved to ${stage}.` })),
  demo: vi.fn(async () => ({ data: detail({ stage: 'Demo done', demoAt: null }), message: 'Demo done.' })),
  log: vi.fn(async () => ({ data: detail(), message: 'Call logged.' })),
  next: vi.fn(async () => ({ data: detail(), message: 'Saved.' })),
}));

vi.mock('./leadsService', async () => {
  const real = await vi.importActual<typeof import('./leadsService')>('./leadsService');
  return { ...real, leadsService: { ...real.leadsService, ...svc } };
});
vi.mock('../admin/services/adminService', () => ({ adminService: { getAssignees: async () => [{ userId: 'u1', fullName: 'Tasquil' }] } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import LeadsPage from './LeadsPage';
import LeadPage from './LeadPage';

const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/marketing/leads" element={<LeadsPage />} />
      <Route path="/marketing/leads/lead/:id" element={<LeadPage />} />
      <Route path="/marketing/leads/:tab" element={<LeadsPage />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => vi.clearAllMocks());

describe('Leads page', () => {
  it('shows the funnel with the biggest drop, lost reasons and what needs someone today', async () => {
    at('/marketing/leads');
    expect(await screen.findByText('How far they got')).toBeInTheDocument();
    expect(screen.getByText('+25% on the period before')).toBeInTheDocument();
    expect(screen.getByText('33% moved on · biggest drop')).toBeInTheDocument();
    expect(screen.getByText('Price')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /1 waiting for a reply/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2 gone quiet/ })).toBeInTheDocument();
    expect(svc.funnel).toHaveBeenCalledWith(expect.objectContaining({ credit: 'first' }));
  });

  it('shows what each channel brought and what paid ones cost, and says when spend is unknown', async () => {
    at('/marketing/leads/channels');
    expect(await screen.findByText('What paid channels cost')).toBeInTheDocument();
    const meta = screen.getByText('Meta · click-to-WhatsApp ads').closest('tr')!;
    expect(within(meta).getAllByText('₹6,000')).toHaveLength(2);                // spend, and per paying customer
    expect(within(meta).getByText('₹1,000')).toBeInTheDocument();
    expect(screen.getByText(/Google Ads account is not connected/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'By campaign, ad or page' }));
    await waitFor(() => expect(svc.channels).toHaveBeenLastCalledWith(expect.objectContaining({ groupBy: 'campaign' })));
  });

  it('lists open leads by stage and filters to those waiting for a reply', async () => {
    at('/marketing/leads/board');
    const col = await screen.findByRole('region', { name: 'Enquiry, 1 leads' });
    expect(within(col).getByText('City Care')).toBeInTheDocument();
    expect(within(col).getByText(/Waiting 40 min/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Waiting for a reply'));
    await waitFor(() => expect(svc.board).toHaveBeenLastCalledWith(expect.objectContaining({ needsReply: true })));
  });
});

describe('Funnel fallback', () => {
  it('shows the last 12 months when nothing came in during the default 90 days', async () => {
    svc.funnel.mockResolvedValueOnce({ ...funnel, enquiries: 0 });
    at('/marketing/leads');
    expect(await screen.findByText(/so this shows the last 12 months/)).toBeInTheDocument();
    await waitFor(() => expect(svc.funnel).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText('Came in')).toHaveValue('365');
  });

  it('does not widen the period when a filter is set', async () => {
    svc.funnel.mockResolvedValueOnce({ ...funnel, enquiries: 0 });
    at('/marketing/leads?kind=doctor');
    expect(await screen.findByText(/No hospital or doctor leads came in/)).toBeInTheDocument();
    expect(svc.funnel).toHaveBeenCalledTimes(1);
  });
});

describe('Results back to ads', () => {
  it('finds the WhatsApp dataset before results can be switched on, and shows what was sent', async () => {
    at('/marketing/leads/channels');
    const box = await screen.findByRole('region', { name: 'Results back to ads' });
    const wa = within(box).getByLabelText('Send WhatsApp ad results');
    expect(wa).toBeDisabled();
    expect(within(box).getByText('LeadSubmitted')).toBeInTheDocument();
    expect(within(box).getAllByText(/Invalid parameter/).length).toBeGreaterThan(0);
    await userEvent.click(within(box).getByRole('button', { name: 'Find the WhatsApp dataset' }));
    await waitFor(() => expect(within(box).getByLabelText('Send WhatsApp ad results')).not.toBeDisabled());
    await userEvent.click(within(box).getByLabelText('Send WhatsApp ad results'));
    await waitFor(() => expect(svc.saveMetaResults).toHaveBeenCalledWith({ whatsAppOn: true }));
    expect(within(box).getByLabelText('Send lead-form results')).toBeDisabled();
    await userEvent.type(within(box).getByLabelText('CRM dataset id'), '77x78');
    await userEvent.click(within(box).getByRole('button', { name: 'Save dataset id' }));
    await waitFor(() => expect(svc.saveMetaResults).toHaveBeenCalledWith({ crmDatasetId: '7778' }));
  });

  it('finds the Instagram dataset before chat results can be switched on', async () => {
    at('/marketing/leads/channels');
    const box = await screen.findByRole('region', { name: 'Results back to ads' });
    expect(within(box).getByLabelText('Send chat ad results')).toBeDisabled();
    await userEvent.click(within(box).getByRole('button', { name: 'Find the Page and Instagram datasets' }));
    expect(await within(box).findByText('ds-ig1')).toBeInTheDocument();
    expect(within(box).getByLabelText('Send chat ad results')).not.toBeDisabled();
  });
});

describe('Asked', () => {
  it('shows topics against the week before, examples, and a link to answer in Brand Studio', async () => {
    at('/marketing/leads/asked');
    const price = await screen.findByRole('region', { name: 'Price and plans' });
    expect(within(price).getByText('+3 on the 7 days before')).toBeInTheDocument();
    expect(within(price).getByText('1 now lost')).toBeInTheDocument();
    expect(within(price).getByText('WhatsApp 3 · Instagram 1')).toBeInTheDocument();
    expect(within(price).getByText('1HMS ka price kitna hai per year?')).toBeInTheDocument();
    expect(within(price).getByRole('link', { name: 'Answer it once in Brand Studio' }))
      .toHaveAttribute('href', `/marketing/studio?brand=nexeagle&add=${encodeURIComponent('1HMS ka price kitna hai per year?')}`);
    expect(within(price).getByRole('button', { name: 'See all 4' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'ABDM, ABHA and Ayushman' })).getByText('-2 on the 7 days before')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Channel'), 'instagram');
    await waitFor(() => expect(svc.asked).toHaveBeenLastCalledWith(expect.objectContaining({ channel: 'instagram' })));
  });
});

describe('Lead page', () => {
  it('needs a reason to mark a lead lost', async () => {
    at('/marketing/leads/lead/l1');
    expect(await screen.findByRole('heading', { name: /City Care/ })).toBeInTheDocument();
    expect(screen.getByText('Message from them')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open the WhatsApp chat/ })).toHaveAttribute('href', '/whatsapp/inbox?chat=c1');
    await userEvent.click(screen.getByRole('button', { name: 'Lost' }));
    await userEvent.selectOptions(screen.getByLabelText('Why'), 'Price');
    await userEvent.click(screen.getByRole('button', { name: 'Move to Lost' }));
    await waitFor(() => expect(svc.move).toHaveBeenCalledWith('l1', 'Lost', 'Price', undefined));
  });

  it('asks why when a lead goes back a stage', async () => {
    svc.get.mockResolvedValueOnce({ data: detail({ stage: 'Demo done' }), canEdit: true });
    at('/marketing/leads/lead/l1');
    await userEvent.click(await screen.findByRole('button', { name: 'Talking' }));
    const go = screen.getByRole('button', { name: 'Move to Talking' });
    expect(go).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Why is it going back/), 'Owner changed');
    await userEvent.click(go);
    await waitFor(() => expect(svc.move).toHaveBeenCalledWith('l1', 'Talking', undefined, 'Owner changed'));
  });

  it('asks whether a past demo happened', async () => {
    svc.get.mockResolvedValueOnce({ data: detail({ stage: 'Demo booked', demoAt: new Date(Date.now() - 86400000).toISOString() }), canEdit: true });
    at('/marketing/leads/lead/l1');
    expect(await screen.findByText(/Did it happen\?/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, done' }));
    await waitFor(() => expect(svc.demo).toHaveBeenCalledWith('l1', 'done', undefined));
  });

  it('lets the team say where a lead came from', async () => {
    at('/marketing/leads/lead/l1');
    await userEvent.click(await screen.findByRole('button', { name: 'Change where they came from' }));
    const pick = await screen.findByLabelText('Came from');
    await waitFor(() => expect(pick).not.toBeDisabled());
    await userEvent.selectOptions(pick, 'field.visit');
    await waitFor(() => expect(svc.next).toHaveBeenCalledWith('l1', { channel: 'field.visit' }));
  });

  it('sets what kind of place it is and the products they want, NexMarket included', async () => {
    at('/marketing/leads/lead/l1');
    const box = await screen.findByRole('region', { name: 'What they want' });
    const nm = await within(box).findByRole('checkbox', { name: 'NexMarket' });
    const save = within(box).getByRole('button', { name: 'Save what they want' });
    expect(save).toBeDisabled();
    await userEvent.click(nm);
    await userEvent.click(save);
    await waitFor(() => expect(svc.next).toHaveBeenCalledWith('l1', { kind: 'hospital', products: ['1HMS', 'NexMarket'] }));
  });

  it('logs a call', async () => {
    at('/marketing/leads/lead/l1');
    await userEvent.type(await screen.findByLabelText('What happened'), 'Wants a demo on Monday');
    await userEvent.click(screen.getByRole('button', { name: 'Save call' }));
    await waitFor(() => expect(svc.log).toHaveBeenCalledWith('l1', 'call', 'Wants a demo on Monday'));
  });
});
