import type {
  ChatView, WaAgent, WaBroadcast, WaBroadcastPreview, WaBroadcastRequest, WaChat, WaContact, WaContactPage, WaContactQuery,
  WaImportCommon, WaImportResult, WaImportRow, WaMessage, WaMetaSpendDay, WaNote, WaNumber, WaProfile, WaRate, WaRecipient,
  WaSaveContact, WaSaveTemplate, WaSettings, WaSetup, WaSetupChecks, WaSetupSave, WaSpend, WaTemplate, WaThread,
  EnquiryView, SetKind, Stage, WaAutoLog, WaAutoRules, WaAutoRulesSave, WaEnquiries, WaEnquiry, WaEnquiryCounts,
} from '../types';
import { fill, requiredKeys, variablesIn } from '../waUtils';

// In-memory stand-in used when VITE_WA_MOCK=true. Example data only (made-up names and numbers); resets on reload.

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const id = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
const pause = () => new Promise(r => setTimeout(r, 120));
const display = (p: string) => (p.startsWith('91') && p.length === 12 ? `+91 ${p.slice(2, 7)} ${p.slice(7)}` : `+${p}`);
const normal = (raw: string): string | null => {
  let d = raw.replace(/\D/g, '');
  if (raw.trim().startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10 && '6789'.includes(d[0])) d = '91' + d;
  return d.length >= 8 && d.length <= 15 && d[0] !== '0' ? d : null;
};

/** "Dr Asha Rao" → "Dr Asha"; "Asha Rao" → "Asha" (as the API does). */
const firstName = (name?: string | null) => {
  const w = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  return ['dr', 'mr', 'mrs', 'ms'].includes(w[0].replace(/\.$/, '').toLowerCase()) && w.length > 1 ? `${w[0]} ${w[1]}` : w[0];
};

const ME: WaAgent = { userId: 'u-me', fullName: 'You (example)' };
const AGENTS: WaAgent[] = [ME, { userId: 'u-2', fullName: 'Example teammate' }];

const contact = (phone: string, name: string, source: string, optIn: WaContact['optIn'], extra: Partial<WaContact> = {}): WaContact => ({
  contactId: id(), phone, displayPhone: display(phone), name, profileName: name, source, optIn, tags: [], unreadCount: 0, chatStatus: 'Open',
  attributes: {}, createdAt: ago(60 * 24 * 10), optInSource: optIn === 'OptedIn' ? 'Example: signed up at a health camp' : null, ...extra,
});

const contacts: WaContact[] = [
  contact('919800000001', 'Example Hospital A', 'Lead', 'OptedIn', { tags: ['hospital', 'pune'], attributes: { city: 'Pune' }, lastInboundAt: ago(35), lastMessageAt: ago(35), lastMessagePreview: 'Can you share the pricing?', unreadCount: 2 }),
  contact('919800000002', 'Dr Example Doctor', 'Lead', 'OptedIn', { tags: ['doctor'], attributes: { speciality: 'Cardiology' }, lastInboundAt: ago(60 * 30), lastMessageAt: ago(60 * 30), lastMessagePreview: 'Thanks, will check.' }),
  contact('919800000003', 'Example Patient', 'DoctorDekho', 'OptedIn', { lastMessageAt: ago(60 * 50), lastMessagePreview: 'Template: camp_invite' }),
  contact('919800000004', 'Example Clinic', 'Import', 'Unknown', { tags: ['clinic'] }),
  contact('919800000005', 'Example Lab', 'Import', 'OptedOut', { optOutAt: ago(60 * 24 * 2), optOutReason: 'Replied STOP' }),
  contact('919800000006', '', 'Inbound', 'Unknown', { name: null, profileName: 'Example Caller', lastInboundAt: ago(6), lastMessageAt: ago(6), lastMessagePreview: 'Emergency, ambulance chahiye', unreadCount: 1 }),
  contact('919800000007', '', 'Inbound', 'Unknown', { name: null, profileName: 'Example Visitor', lastInboundAt: ago(12), lastMessageAt: ago(11), lastMessagePreview: 'We are open 9 to 6, Monday to Saturday (example).' }),
];
// Enquiry stages and who waits for a person (example).
Object.assign(contacts[0], { stage: 'Talking', stageAt: ago(60 * 3), needsPerson: true, needsPersonReason: 'Asked about price or money: pricing', needsPersonAt: ago(35) });
Object.assign(contacts[1], { stage: 'Talking', stageAt: ago(60 * 31) });
Object.assign(contacts[5], { stage: 'New', stageAt: ago(6), needsPerson: true, needsPersonUrgent: true, needsPersonReason: 'Emergency: wrote “ambulance”', needsPersonAt: ago(6) });
Object.assign(contacts[6], { stage: 'New', stageAt: ago(12) });
contacts.forEach(c => { c.windowClosesAt = c.lastInboundAt ? new Date(new Date(c.lastInboundAt).getTime() + 86_400_000).toISOString() : null; });

const msg = (contactId: string, direction: 'In' | 'Out', body: string, min: number, extra: Partial<WaMessage> = {}): WaMessage & { contactId: string } => ({
  contactId, messageId: id(), direction, type: 'text', body, hasMedia: false, status: direction === 'In' ? 'received' : 'read',
  statusAt: ago(min), cost: 0, createdAt: ago(min), sentBy: direction === 'Out' ? 'Example teammate' : null, ...extra,
});
const messages: (WaMessage & { contactId: string })[] = [
  msg(contacts[0].contactId, 'Out', 'Hello! Example Hospital A, NexEagle can help with your hospital software.', 60 * 3, { type: 'template', templateName: 'intro_offer', cost: 0.8631 }),
  msg(contacts[0].contactId, 'In', 'Interesting. What does it include?', 40),
  msg(contacts[0].contactId, 'In', 'Can you share the pricing?', 35),
  msg(contacts[1].contactId, 'Out', 'Hello Dr Example, here is the brochure you asked for.', 60 * 31),
  msg(contacts[1].contactId, 'In', 'Thanks, will check.', 60 * 30),
  msg(contacts[2].contactId, 'Out', 'Hello Example, our free health camp is on Sunday.', 60 * 50, { type: 'template', templateName: 'camp_invite', status: 'delivered', cost: 0.8631 }),
  msg(contacts[5].contactId, 'In', 'Emergency, ambulance chahiye', 6),
  msg(contacts[6].contactId, 'In', 'Hi, what are your timings?', 12),
  msg(contacts[6].contactId, 'Out', 'Welcome to NexEagle (example).\n\nWe are open 9 to 6, Monday to Saturday (example).', 11, { sentBy: 'Auto-reply', isAuto: true }),
];

let autoRules: WaAutoRules = {
  isOn: true, onSince: ago(60 * 24), welcomeText: 'Welcome to NexEagle (example).', hoursText: 'We are open 9 to 6, Monday to Saturday (example).',
  addressText: null, bookingText: 'Book a demo here: https://example.com/demo (example).', handoverText: 'Thank you. A member of the team will reply soon (example).',
  emergencyText: null, followUpText: null, driveText: null, followUpAfterHours: 4, maxPerDay: 3, updatedBy: 'Example teammate', updatedAt: ago(60 * 24),
  repliedToday: 1, handedOverToday: 2, followedUpToday: 0, ready: ['welcome', 'hours', 'booking'], canEdit: true,
};
const autoLog: WaAutoLog[] = [
  { logId: id(), contactId: contacts[6].contactId, who: 'Example Visitor', intent: 'hours', action: 'Replied', reason: 'Asked about timings', replyText: 'Welcome to NexEagle (example).\n\nWe are open 9 to 6, Monday to Saturday (example).', createdAt: ago(11) },
  { logId: id(), contactId: contacts[5].contactId, who: 'Example Caller', intent: 'emergency', action: 'HandedOver', reason: 'Emergency: wrote “ambulance”', createdAt: ago(6) },
  { logId: id(), contactId: contacts[0].contactId, who: 'Example Hospital A', intent: 'price', action: 'HandedOver', reason: 'Asked about price or money: pricing. A person on the team is already talking to them.', createdAt: ago(35) },
];
const notes: (WaNote & { contactId: string })[] = [
  { contactId: contacts[0].contactId, noteId: id(), author: 'Example teammate', userId: 'u-2', text: 'Asked about the 50-bed plan last month.', createdAt: ago(38) },
];

const templates: WaTemplate[] = [
  {
    templateId: id(), name: 'camp_invite', language: 'en', category: 'MARKETING', status: 'APPROVED', parameterFormat: 'POSITIONAL', headerFormat: 'TEXT',
    headerText: 'Free health camp', body: 'Hello {{1}}, our free health camp is on {{2}}. Reply YES to book a slot.', footer: 'Reply STOP to stop these messages',
    buttons: [{ type: 'QUICK_REPLY', text: 'Book a slot' }, { type: 'QUICK_REPLY', text: 'Stop promotions' }], headerVariables: [], bodyVariables: ['1', '2'],
    urlButtonVariable: false, hasSampleMedia: false, updatedAt: ago(60 * 24 * 3), qualityScore: 'GREEN',
  },
  {
    templateId: id(), name: 'intro_offer', language: 'en', category: 'MARKETING', status: 'APPROVED', parameterFormat: 'POSITIONAL', headerFormat: 'IMAGE',
    body: 'Hello! {{1}}, NexEagle can help with your hospital software.', buttons: [{ type: 'URL', text: 'See plans', url: 'https://example.com/plans' }],
    headerVariables: [], bodyVariables: ['1'], urlButtonVariable: false, hasSampleMedia: true, updatedAt: ago(60 * 24 * 9),
  },
  {
    templateId: id(), name: 'diwali_greeting', language: 'en', category: 'MARKETING', status: 'PENDING', parameterFormat: 'POSITIONAL', headerFormat: 'NONE',
    body: 'Happy Diwali, {{1}}!', buttons: [], headerVariables: [], bodyVariables: ['1'], urlButtonVariable: false, hasSampleMedia: false, updatedAt: ago(90),
  },
  {
    templateId: id(), name: 'big_discount', language: 'en', category: 'MARKETING', status: 'REJECTED', rejectedReason: 'INVALID_FORMAT', parameterFormat: 'POSITIONAL',
    headerFormat: 'NONE', body: '{{1}} 90% off!!!', buttons: [], headerVariables: [], bodyVariables: ['1'], urlButtonVariable: false, hasSampleMedia: false, updatedAt: ago(60 * 24),
  },
];

const broadcasts: WaBroadcast[] = [
  {
    broadcastId: id(), name: 'Example: November camp', templateId: templates[0].templateId, templateName: 'camp_invite', category: 'MARKETING', status: 'Done',
    scheduledAt: ago(60 * 52), startedAt: ago(60 * 52), finishedAt: ago(60 * 51), recipients: 120, pending: 0, sent: 118, delivered: 112, read: 80, failed: 2, replied: 14,
    estimatedCost: 103.57, actualCost: 96.67, currency: 'INR', createdBy: 'Example teammate', createdAt: ago(60 * 53),
  },
];
const recipients: Record<string, WaRecipient[]> = {
  [broadcasts[0].broadcastId]: [
    { contactId: contacts[2].contactId, displayPhone: contacts[2].displayPhone, name: contacts[2].name, status: 'Sent', sentAt: ago(60 * 52) },
    { contactId: id(), displayPhone: '+91 98000 00099', name: 'Example failed', status: 'Failed', error: 'This number is not on WhatsApp.' },
  ],
};

let settings: WaSettings = {
  monthlyBudget: 5000, currency: 'INR', sendPerSecond: 20,
  rates: [
    { country: 'IN', category: 'marketing', rate: 0.8631, currency: 'INR' },
    { country: 'IN', category: 'utility', rate: 0.115, currency: 'INR' },
    { country: 'IN', category: 'authentication', rate: 0.115, currency: 'INR' },
  ],
};
let profile: WaProfile = { about: 'Hospital software for India (example)', description: 'Example business description.', email: 'hello@example.com', websites: ['https://example.com'], vertical: 'HEALTH', address: 'Example address' };

let setup: WaSetup = {
  canEdit: true, phoneNumberId: '100000000000001', wabaId: '200000000000002', appId: '300000000000003', hasAccessToken: true, accessTokenHint: 'x9Qa',
  tokenSource: 'cms', hasAppSecret: true, verifyToken: '5f2c0d9e7b1a4c3d8e6f0a2b4c6d8e0f', hasVerifyToken: true, unreadable: false, canEncrypt: true,
  suggestedWebhookUrl: 'https://cms-api.nexeagle.com/api/v1/whatsapp/webhook', webhookUrl: null, webhookConnectedAt: null, lastWebhookAt: null,
  updatedAt: ago(60 * 3), updatedBy: 'Example teammate',
};
let subscribed = false;
const checks = (): WaSetupChecks => {
  const keys = !!(setup.phoneNumberId && setup.wabaId && setup.hasAccessToken && setup.hasAppSecret);
  const items: WaSetupChecks['items'] = [
    { key: 'keys-entered', label: 'Keys entered', state: keys ? 'ok' : 'todo', detail: keys ? null : 'Missing: some keys.' },
    { key: 'token', label: 'Token works', state: keys ? 'ok' : 'todo', detail: keys ? '+91 90000 00000 · Example Business' : null },
    { key: 'display-name', label: 'Display name approved by Meta', state: keys ? 'ok' : 'todo', detail: keys ? 'Example Business' : null },
    { key: 'number', label: 'Number is in the account', state: keys ? 'ok' : 'todo', detail: keys ? '2 number(s) in the account.' : null },
    { key: 'subscribed', label: "App receives the account's webhooks", state: subscribed ? 'ok' : 'todo', detail: subscribed ? 'Example app' : 'No app is subscribed to this account yet.' },
    { key: 'webhook', label: "Number's messages come to the CMS", state: setup.webhookConnectedAt ? 'ok' : 'todo', detail: setup.webhookUrl ?? 'They go to https://example-bot/webhook now.' },
    { key: 'arriving', label: 'Messages arriving', state: setup.webhookConnectedAt ? 'ok' : 'todo', detail: setup.webhookConnectedAt ? 'Last from Meta: just now.' : 'Nothing yet. Send any message from a phone to the number.' },
  ];
  if (keys) {
    const gaps = [!profile.pictureUrl && 'photo', !profile.about && 'about', !profile.description && 'description', !profile.email && 'email', !profile.websites.length && 'website'].filter(Boolean);
    items.push({ key: 'profile', label: 'Business profile filled in', state: gaps.length ? 'warn' : 'ok', detail: gaps.length ? `Missing: ${gaps.join(', ')}. Fill it in below.` : null });
  }
  return { items, ready: items.filter(i => i.key !== 'profile').every(i => i.state === 'ok') };
};

const chatOf = (c: WaContact): WaChat => {
  const chat: WaChat = {
    contactId: c.contactId, phone: c.phone, displayPhone: c.displayPhone, name: c.name, profileName: c.profileName, source: c.source, optIn: c.optIn,
    tags: c.tags, lastMessageAt: c.lastMessageAt, lastMessagePreview: c.lastMessagePreview, unreadCount: c.unreadCount, chatStatus: c.chatStatus,
    assignedUserId: c.assignedUserId, windowClosesAt: c.windowClosesAt, stage: c.stage ?? null, needsPerson: !!c.needsPerson,
    needsPersonReason: c.needsPerson ? c.needsPersonReason : null, needsPersonUrgent: !!c.needsPerson && !!c.needsPersonUrgent,
  };
  return { ...chat, assignedName: AGENTS.find(a => a.userId === c.assignedUserId)?.fullName ?? null };
};
const find = (contactId: string) => {
  const c = contacts.find(x => x.contactId === contactId);
  if (!c) throw new Error('This chat does not exist.');
  return c;
};
const open = (c: WaContact) => !!c.windowClosesAt && new Date(c.windowClosesAt) > new Date();
const spentThisMonth = () => messages.filter(m => m.direction === 'Out' && new Date(m.createdAt).getMonth() === new Date().getMonth()).reduce((s, m) => s + m.cost, 0) + 96.67;
const rate = (cat: string) => settings.rates.find(r => r.country === 'IN' && r.category === cat.toLowerCase())?.rate ?? 0;

const send = (c: WaContact, m: Partial<WaMessage>): WaMessage => {
  const row = msg(c.contactId, 'Out', m.body ?? '', 0, { status: 'sent', sentBy: ME.fullName, ...m });
  messages.push(row);
  c.lastMessageAt = row.createdAt;
  c.lastMessagePreview = (m.templateName ? `Template: ${m.templateName}` : m.body) ?? '';
  c.assignedUserId ??= ME.userId;
  c.needsPerson = false;
  c.needsPersonUrgent = false;
  if (c.stage === 'New') c.stage = 'Talking';
  return row;
};

const setTexts = (r: WaAutoRules): SetKind[] =>
  (['welcome', 'hours', 'address', 'booking', 'followup'] as SetKind[]).filter(k => !!({ welcome: r.welcomeText, hours: r.hoursText, address: r.addressText, booking: r.bookingText, followup: r.followUpText }[k] ?? '').trim());
const counts = (): WaEnquiryCounts => ({
  needsPerson: contacts.filter(c => c.needsPerson).length, urgent: contacts.filter(c => c.needsPerson && c.needsPersonUrgent).length,
  new: contacts.filter(c => c.stage === 'New').length, talking: contacts.filter(c => c.stage === 'Talking').length,
  converted: contacts.filter(c => c.stage === 'Converted').length,
});

const plan = (r: WaBroadcastRequest) => {
  const t = templates.find(x => x.templateId === r.templateId);
  if (!t) throw new Error('Choose a template.');
  if (t.status !== 'APPROVED') throw new Error('Only templates Meta has approved can be broadcast.');
  for (const k of requiredKeys(t)) if (!r.variables[k]) throw new Error(`Say how to fill ${k}.`);
  let matched = r.audience.contactIds.length ? contacts.filter(c => r.audience.contactIds.includes(c.contactId)) : contacts.slice();
  if (!r.audience.contactIds.length && r.audience.sources.length) matched = matched.filter(c => r.audience.sources.includes(c.source));
  if (!r.audience.contactIds.length && r.audience.tags.length) matched = matched.filter(c => c.tags.some(tag => r.audience.tags.includes(tag)));
  const sending = matched.filter(c => c.optIn === 'OptedIn');
  return { t, matched, sending, estimate: sending.length * rate(t.category) };
};

export const mockWa = {
  chats: async (q: { view?: ChatView; search?: string }) => {
    await pause();
    const s = q.search?.trim().toLowerCase();
    return contacts
      .filter(c => c.lastMessageAt)
      .filter(c => {
        switch (q.view ?? 'open') {
          case 'open': return c.chatStatus === 'Open';
          case 'closed': return c.chatStatus === 'Closed';
          case 'mine': return c.assignedUserId === ME.userId && c.chatStatus === 'Open';
          case 'unassigned': return !c.assignedUserId && c.chatStatus === 'Open';
          case 'unread': return c.unreadCount > 0;
          case 'person': return !!c.needsPerson;
          default: return true;
        }
      })
      .filter(c => !s || `${c.name} ${c.profileName} ${c.phone}`.toLowerCase().includes(s))
      .sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''))
      .map(chatOf);
  },
  thread: async (contactId: string): Promise<WaThread> => {
    await pause();
    const c = find(contactId);
    c.unreadCount = 0;
    return { contact: { ...c }, messages: messages.filter(m => m.contactId === contactId), notes: notes.filter(n => n.contactId === contactId), windowOpen: open(c) };
  },
  threadSince: async (contactId: string, after: string): Promise<WaThread> => {
    const c = find(contactId);
    return {
      contact: { ...c }, windowOpen: open(c),
      messages: messages.filter(m => m.contactId === contactId && (m.createdAt > after || (m.statusAt ?? '') > after)),
      notes: notes.filter(n => n.contactId === contactId && n.createdAt > after),
    };
  },
  sendText: async (contactId: string, text: string) => {
    await pause();
    const c = find(contactId);
    if (!open(c)) throw new Error('More than 24 hours since their last message: send an approved template instead.');
    return send(c, { body: text });
  },
  sendMedia: async (contactId: string, file: File, caption?: string) => {
    await pause();
    const c = find(contactId);
    if (!open(c)) throw new Error('More than 24 hours since their last message: send an approved template instead.');
    return send(c, { type: file.type.startsWith('image/') ? 'image' : 'document', body: caption ?? null, hasMedia: true, mediaMime: file.type, mediaName: file.name });
  },
  sendTemplate: async (contactId: string, p: { templateId: string; values: Record<string, string>; headerMediaUrl?: string }) => {
    await pause();
    const c = find(contactId);
    if (c.optIn === 'OptedOut') throw new Error('This person asked not to get messages.');
    const t = templates.find(x => x.templateId === p.templateId)!;
    return send(c, { type: 'template', templateName: t.name, body: fill(t.body, p.values), cost: rate(t.category) });
  },
  addNote: async (contactId: string, text: string) => {
    const n = { contactId, noteId: id(), author: ME.fullName, userId: ME.userId, text, createdAt: new Date().toISOString() };
    notes.push(n);
    return n;
  },
  assign: async (contactId: string, userId: string | null) => { const c = find(contactId); c.assignedUserId = userId; return chatOf(c); },
  setStatus: async (contactId: string, status: 'Open' | 'Closed') => { const c = find(contactId); c.chatStatus = status; return chatOf(c); },
  media: async () => new Blob(['Example file'], { type: 'text/plain' }),
  unread: async () => contacts.filter(c => c.unreadCount > 0).length,

  enquiries: async (view: EnquiryView, search?: string): Promise<WaEnquiries> => {
    await pause();
    const q = search?.trim().toLowerCase();
    const items: WaEnquiry[] = contacts
      .filter(c => c.stage)
      .filter(c => view === 'all' || (view === 'person' ? c.needsPerson : c.stage?.toLowerCase() === view))
      .filter(c => !q || `${c.name} ${c.profileName} ${c.phone}`.toLowerCase().includes(q))
      .sort((a, b) => view === 'person'
        ? Number(!!b.needsPersonUrgent) - Number(!!a.needsPersonUrgent) || ((a as WaEnquiry).needsPersonAt ?? '').localeCompare((b as WaEnquiry).needsPersonAt ?? '')
        : (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''))
      .map(c => ({
        ...chatOf(c), stageAt: (c as WaEnquiry).stageAt, needsPersonAt: (c as WaEnquiry).needsPersonAt, lastInboundAt: c.lastInboundAt,
        lastInboundText: [...messages].reverse().find(m => m.contactId === c.contactId && m.direction === 'In')?.body ?? null,
      }));
    return { counts: counts(), items, autoOn: autoRules.isOn };
  },
  enquiryCounts: async () => counts(),
  setStage: async (contactId: string, stage: Stage) => {
    const c = find(contactId);
    c.stage = stage;
    if (stage === 'Converted' || stage === 'Closed') { c.needsPerson = false; c.needsPersonUrgent = false; }
    return chatOf(c);
  },
  handled: async (contactId: string) => { const c = find(contactId); c.needsPerson = false; c.needsPersonUrgent = false; return chatOf(c); },
  sendSetAnswer: async (contactId: string, kind: SetKind) => {
    await pause();
    const c = find(contactId);
    const text = { welcome: autoRules.welcomeText, hours: autoRules.hoursText, address: autoRules.addressText, booking: autoRules.bookingText, followup: autoRules.followUpText }[kind];
    if (!text) throw new Error('No text is written for this yet: add it in WhatsApp → Auto-replies.');
    if (!open(c)) throw new Error('More than 24 hours since they last wrote: WhatsApp only allows a template now.');
    const needed = c.needsPerson;
    const row = send(c, { body: text });
    c.needsPerson = needed;   // a set answer does not settle a question that needed a person
    if (c.stage == null) c.stage = 'Talking';
    return row;
  },
  autoRules: async () => { await pause(); return { ...autoRules, ready: setTexts(autoRules) }; },
  saveAutoRules: async (p: WaAutoRulesSave) => {
    await pause();
    for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && /\{\{\s*\w*\s*\}\}/.test(v)) throw new Error(`The ${k.replace('Text', '')} text is sent as written: remove the {{ }} placeholders.`);
    const clean = (v?: string | null) => (v && v.trim() ? v.trim() : null);
    autoRules = {
      ...autoRules, isOn: p.isOn, onSince: p.isOn ? (autoRules.isOn ? autoRules.onSince : new Date().toISOString()) : null,
      welcomeText: clean(p.welcomeText), hoursText: clean(p.hoursText), addressText: clean(p.addressText), bookingText: clean(p.bookingText),
      handoverText: clean(p.handoverText), emergencyText: clean(p.emergencyText), followUpText: clean(p.followUpText), driveText: clean(p.driveText),
      followUpAfterHours: p.followUpAfterHours ?? autoRules.followUpAfterHours, maxPerDay: p.maxPerDay ?? autoRules.maxPerDay,
      updatedBy: ME.fullName, updatedAt: new Date().toISOString(),
    };
    autoRules.ready = setTexts(autoRules);
    return { ...autoRules };
  },
  autoLog: async (contactId?: string) => autoLog.filter(l => !contactId || l.contactId === contactId),
  agents: async () => AGENTS,

  contacts: async (q: WaContactQuery): Promise<WaContactPage> => {
    await pause();
    const s = q.search?.trim().toLowerCase();
    const list = contacts
      .filter(c => !s || `${c.name} ${c.phone}`.toLowerCase().includes(s))
      .filter(c => !q.optIn || c.optIn === q.optIn)
      .filter(c => !q.source || c.source === q.source)
      .filter(c => !q.tag || c.tags.includes(q.tag));
    const size = q.pageSize ?? 50;
    const page = q.page ?? 1;
    return { items: list.slice((page - 1) * size, page * size), total: list.length, allTags: [...new Set(contacts.flatMap(c => c.tags))].sort() };
  },
  contact: async (cid: string) => ({ ...find(cid) }),
  createContact: async (p: WaSaveContact) => {
    const phone = normal(p.phone);
    if (!phone) throw new Error('This is not a phone number.');
    if (contacts.some(c => c.phone === phone)) throw new Error('This number is already a contact.');
    if (p.optIn === 'OptedIn' && !p.optInSource?.trim()) throw new Error('Say how they agreed to WhatsApp messages.');
    const c = contact(phone, p.name ?? '', 'Manual', p.optIn ?? 'Unknown', { tags: p.tags ?? [], attributes: p.attributes ?? {}, optInSource: p.optInSource ?? null, createdAt: new Date().toISOString() });
    contacts.push(c);
    return c;
  },
  updateContact: async (cid: string, p: WaSaveContact) => {
    const c = find(cid);
    if (p.optIn === 'OptedIn' && c.optIn !== 'OptedIn' && !p.optInSource?.trim()) throw new Error('Say how they agreed to WhatsApp messages.');
    Object.assign(c, { name: p.name ?? c.name, tags: p.tags ?? c.tags, attributes: p.attributes ?? c.attributes });
    if (p.optIn && p.optIn !== c.optIn) {
      c.optIn = p.optIn;
      if (p.optIn === 'OptedIn') { c.optInSource = p.optInSource ?? null; c.optInBy = ME.fullName; c.optInAt = new Date().toISOString(); }
      if (p.optIn === 'OptedOut') { c.optOutAt = new Date().toISOString(); c.optOutReason = 'Changed in the CMS'; }
    }
    return { ...c };
  },
  importRows: async (rows: WaImportRow[], o: WaImportCommon): Promise<WaImportResult> => {
    await pause();
    if (o.allOptedIn && !o.optInSource?.trim()) throw new Error('Say how they agreed to WhatsApp messages.');
    const result: WaImportResult = { added: 0, updated: 0, skipped: 0, problems: [] };
    for (const r of rows) {
      const phone = normal(r.phone);
      if (!phone) { result.skipped++; result.problems.push(`${r.phone}: not a phone number.`); continue; }
      const agreed = r.optedIn ?? (o.allOptedIn ? true : undefined);
      const existing = contacts.find(c => c.phone === phone);
      if (existing) {
        existing.tags = [...new Set([...existing.tags, ...(r.tags ?? []), ...(o.tags ?? [])])];
        if (agreed && existing.optIn === 'Unknown') { existing.optIn = 'OptedIn'; existing.optInSource = o.optInSource ?? null; }
        result.updated++;
      } else {
        contacts.push(contact(phone, r.name ?? '', 'Import', agreed ? 'OptedIn' : 'Unknown', { tags: [...(r.tags ?? []), ...(o.tags ?? [])], attributes: r.attributes ?? {} }));
        result.added++;
      }
    }
    return result;
  },
  importLeads: async (): Promise<WaImportResult> => ({ added: 0, updated: 2, skipped: 0, problems: [] }),
  importDoctorDekho: async (): Promise<WaImportResult> => ({ added: 0, updated: 1, skipped: 0, problems: [] }),

  templates: async () => { await pause(); return templates.filter(t => t.status !== 'DELETED').map(t => ({ ...t })); },
  createTemplate: async (t: WaSaveTemplate, sample?: File | null) => {
    await pause();
    if (templates.some(x => x.name === t.name && x.language === t.language && x.status !== 'DELETED')) throw new Error('A template with this name and language already exists.');
    const urlButton = t.buttons.find(b => b.type === 'URL' && variablesIn(b.url).length > 0);
    const row: WaTemplate = {
      templateId: id(), name: t.name, language: t.language, category: t.category, status: 'PENDING', parameterFormat: 'POSITIONAL',
      headerFormat: t.headerFormat, headerText: t.headerText ?? null, body: t.body, footer: t.footer ?? null, buttons: t.buttons,
      headerVariables: t.headerFormat === 'TEXT' ? variablesIn(t.headerText) : [], bodyVariables: variablesIn(t.body),
      urlButtonVariable: !!urlButton, hasSampleMedia: !!sample, updatedAt: new Date().toISOString(),
    };
    templates.unshift(row);
    return row;
  },
  deleteTemplate: async (tid: string) => { const t = templates.find(x => x.templateId === tid); if (t) t.status = 'DELETED'; },

  broadcasts: async () => { await pause(); return broadcasts.map(b => ({ ...b })); },
  broadcast: async (bid: string) => ({ ...broadcasts.find(b => b.broadcastId === bid)! }),
  recipients: async (bid: string, status?: string) => (recipients[bid] ?? []).filter(r => !status || r.status === status),
  preview: async (r: WaBroadcastRequest): Promise<WaBroadcastPreview> => {
    await pause();
    const p = plan(r);
    const spent = spentThisMonth();
    return {
      matched: p.matched.length, willSend: p.sending.length, notOptedIn: p.matched.filter(c => c.optIn === 'Unknown').length,
      optedOut: p.matched.filter(c => c.optIn === 'OptedOut').length, estimatedCost: p.estimate, currency: 'INR', spentThisMonth: spent, committed: 0,
      monthlyBudget: settings.monthlyBudget, overBudget: !!settings.monthlyBudget && spent + p.estimate > settings.monthlyBudget,
      samples: p.sending.slice(0, 3).map(c => `${c.name}: ` + fill(p.t.body, Object.fromEntries(Object.entries(r.variables).map(([k, v]) => [k, v.from === 'name' ? firstName(c.name) : v.from === 'phone' ? c.displayPhone : v.from === 'attribute' ? c.attributes[v.attribute ?? ''] ?? v.text ?? '' : v.text ?? ''])))),
    };
  },
  createBroadcast: async (r: WaBroadcastRequest) => {
    await pause();
    const p = plan(r);
    if (!r.name.trim()) throw new Error('Give the broadcast a name (only your team sees it).');
    if (!p.sending.length) throw new Error('Nobody in this audience has agreed to WhatsApp messages. Record their opt-in in Contacts first.');
    const over = !!settings.monthlyBudget && spentThisMonth() + p.estimate > settings.monthlyBudget;
    const b: WaBroadcast = {
      broadcastId: id(), name: r.name, templateId: p.t.templateId, templateName: p.t.name, category: p.t.category, status: over ? 'AwaitingApproval' : 'Scheduled',
      scheduledAt: r.scheduledAt ?? new Date().toISOString(), recipients: p.sending.length, pending: p.sending.length, sent: 0, delivered: 0, read: 0, failed: 0, replied: 0,
      estimatedCost: p.estimate, actualCost: 0, currency: 'INR', createdBy: ME.fullName, createdAt: new Date().toISOString(),
    };
    broadcasts.unshift(b);
    recipients[b.broadcastId] = p.sending.map(c => ({ contactId: c.contactId, displayPhone: c.displayPhone, name: c.name, status: 'Pending' }));
    return b;
  },
  broadcastAction: async (bid: string, action: 'approve' | 'pause' | 'resume' | 'cancel') => {
    const b = broadcasts.find(x => x.broadcastId === bid)!;
    if (action === 'approve') { b.status = 'Scheduled'; b.approvedBy = ME.fullName; }
    if (action === 'pause') { b.status = 'Paused'; b.pausedReason = `Paused by ${ME.fullName}`; }
    if (action === 'resume') { b.status = b.startedAt ? 'Sending' : 'Scheduled'; b.pausedReason = null; }
    if (action === 'cancel') { b.status = 'Cancelled'; b.pending = 0; }
    return { ...b };
  },

  number: async (): Promise<WaNumber> => ({ connected: true, displayPhone: '+91 90000 00000', verifiedName: 'Example Business', nameStatus: 'APPROVED', quality: 'GREEN', messagingLimit: 'TIER_1K', throughput: 'STANDARD' }),
  profile: async () => ({ ...profile }),
  saveProfile: async (p: WaProfile) => { profile = { ...p }; return profile; },
  settings: async () => ({ ...settings, rates: settings.rates.map(r => ({ ...r })) }),
  saveSettings: async (p: { monthlyBudget?: number | null; sendPerSecond?: number; rates?: WaRate[] }) => {
    settings = { ...settings, monthlyBudget: p.monthlyBudget === undefined ? settings.monthlyBudget : p.monthlyBudget, sendPerSecond: p.sendPerSecond ?? settings.sendPerSecond, rates: p.rates ?? settings.rates };
    return { ...settings };
  },
  spend: async (from: string, to: string): Promise<WaSpend> => {
    await pause();
    const days = [];
    for (let t = new Date(from); t <= new Date(to); t.setDate(t.getDate() + 1)) {
      const seed = (t.getDate() * 37) % 11;
      const marketing = seed > 6 ? +(seed * 8.63).toFixed(2) : 0;
      const utility = seed % 3 === 0 ? +(seed * 0.46).toFixed(2) : 0;
      days.push({ date: t.toISOString().slice(0, 10), marketing, utility, authentication: 0, service: 0, total: +(marketing + utility).toFixed(2), charged: Math.round(marketing / 0.8631 + utility / 0.115), free: seed });
    }
    const total = days.reduce((s, x) => s + x.total, 0);
    return {
      from, to, currency: 'INR', total, spentThisMonth: spentThisMonth(), committed: 0, monthlyBudget: settings.monthlyBudget, days,
      byCategory: { marketing: days.reduce((s, x) => s + x.marketing, 0), utility: days.reduce((s, x) => s + x.utility, 0) },
      byBroadcast: broadcasts.filter(b => b.actualCost > 0).map(b => ({ broadcastId: b.broadcastId, name: b.name, cost: b.actualCost, delivered: b.delivered })),
    };
  },
  setup: async () => ({ ...setup }),
  saveSetup: async (p: WaSetupSave) => {
    await pause();
    if (p.phoneNumberId && !/^\d{5,25}$/.test(p.phoneNumberId)) throw new Error('The phone number ID is the long number Meta shows under the phone number (digits only), not the phone number itself.');
    setup = {
      ...setup, phoneNumberId: p.phoneNumberId || null, wabaId: p.wabaId || null, appId: p.appId || null,
      hasAccessToken: p.clearAccessToken ? false : setup.hasAccessToken || !!p.accessToken,
      accessTokenHint: p.clearAccessToken ? null : p.accessToken ? p.accessToken.slice(-4) : setup.accessTokenHint,
      tokenSource: 'cms', hasAppSecret: p.clearAppSecret ? false : setup.hasAppSecret || !!p.appSecret,
      updatedAt: new Date().toISOString(), updatedBy: ME.fullName,
    };
    return { ...setup };
  },
  newVerifyToken: async () => { setup = { ...setup, verifyToken: Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2) }; return { ...setup }; },
  setupChecks: async (): Promise<WaSetupChecks> => { await pause(); return checks(); },
  subscribeApp: async () => { subscribed = true; return checks(); },
  connectWebhook: async (url: string) => {
    await pause();
    if (!url.startsWith('https://')) throw new Error('Meta only calls https addresses.');
    setup = { ...setup, webhookUrl: url, webhookConnectedAt: new Date().toISOString() };
    return checks();
  },
  testMessage: async (phone: string) => ({ data: 'wamid.test', message: `Sent Meta's sample message to ${phone}.` }),
  metaSpend: async (from: string): Promise<WaMetaSpendDay[]> => [{ date: from, category: 'MARKETING', volume: 112, cost: 96.67 }],
};
