import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';

vi.mock('./access', () => ({
  WA_MOCK: true,
  canViewWhatsApp: () => true,
  waCan: () => ({ view: true, reply: true, contacts: true, broadcast: true, templates: true, approve: true, settings: true, connect: true, patients: true }),
}));

import WhatsAppPage from './WhatsAppPage';
import { checkTemplate, csvToContacts, requiredKeys, variablesIn, windowLeft } from './waUtils';
import { visibleGroups } from '../../components/nav/navConfig';
import type { WaSaveTemplate } from './types';

const open = (path = '/whatsapp') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/whatsapp" element={<WhatsAppPage />} />
        <Route path="/whatsapp/:tab" element={<WhatsAppPage />} />
      </Routes>
    </MemoryRouter>,
  );

const template = (p: Partial<WaSaveTemplate>): WaSaveTemplate => ({
  name: 'camp_invite', language: 'en', category: 'MARKETING', headerFormat: 'NONE', body: 'Hello {{1}}, see you on Sunday.', bodyExamples: { 1: 'Asha' }, buttons: [], ...p,
});

describe('WhatsApp rules on the screen', () => {
  it('finds the phone column, details and opt-in in a CSV', () => {
    const csv = csvToContacts('Mobile,Name,City,Opted In\n"98765 43210","Rao, Asha",Pune,yes\n,No phone,Delhi,no\n9876500000,Bilal,,no\n');
    expect(csv.phoneColumn).toBe('Mobile');
    expect(csv.rows).toHaveLength(2);
    expect(csv.rows[0]).toMatchObject({ phone: '98765 43210', name: 'Rao, Asha', attributes: { city: 'Pune' }, optedIn: true });
    expect(csv.rows[1].optedIn).toBe(false);
    expect(csv.problems[0]).toMatch(/Row 3: no phone/);
    expect(csvToContacts('name\nAsha\n').problems[0]).toMatch(/No phone column/);
  });

  it('checks templates the way Meta does', () => {
    expect(checkTemplate(template({}))).toBeNull();
    expect(checkTemplate(template({ name: 'Camp Invite' }))).toMatch(/lower case/);
    expect(checkTemplate(template({ bodyExamples: {} }))).toMatch(/example for \{\{1\}\}/);
    expect(checkTemplate(template({ body: '{{1}} is invited', bodyExamples: { 1: 'Asha' } }))).toMatch(/start or end/);
    expect(checkTemplate(template({ body: 'Hi {{2}} there', bodyExamples: { 2: 'x' } }))).toMatch(/in order/);
    expect(checkTemplate(template({ headerFormat: 'IMAGE' }))).toMatch(/sample/);
    expect(checkTemplate(template({ buttons: [{ type: 'URL', text: 'Open', url: 'nexeagle.com' }] }))).toMatch(/https/);
    expect(checkTemplate(template({ buttons: [{ type: 'QUICK_REPLY', text: 'A' }, { type: 'URL', text: 'B', url: 'https://x.in' }, { type: 'QUICK_REPLY', text: 'C' }] }))).toMatch(/together/);
  });

  it('knows which values a send needs and how long the reply window has left', () => {
    expect(variablesIn('Hi {{1}} and {{ 2 }} and {{1}}')).toEqual(['1', '2']);
    expect(requiredKeys({ headerVariables: ['1'], bodyVariables: ['1', '2'], urlButtonVariable: true, buttons: [{ type: 'COPY_CODE' }] })).toEqual(['h.1', '1', '2', 'url', 'code']);
    const now = new Date('2026-11-20T10:00:00Z');
    expect(windowLeft('2026-11-20T15:20:00Z', now)).toBe('5 h 20 min left');
    expect(windowLeft('2026-11-20T09:00:00Z', now)).toBeNull();
  });

  it('puts WhatsApp in the menu for people with whatsapp.view', () => {
    const items = visibleGroups(['whatsapp.view']).flatMap(g => g.items.map(i => i.to));
    expect(items).toContain('/whatsapp');
  });
});

describe('WhatsApp inbox', () => {
  it('shows chats and sends a reply inside the 24-hour window', async () => {
    const user = userEvent.setup();
    open();
    const list = await screen.findByRole('complementary', { name: 'Chats' });
    await user.click(await within(list).findByText('Example Hospital A'));
    expect(await screen.findByText('Can you share the pricing?', { selector: '.wa-b-text' })).toBeInTheDocument();
    expect(screen.getByText('Asked about the 50-bed plan last month.')).toBeInTheDocument();
    expect(screen.getByText(/Reply window open/)).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Reply' }), 'Sending it now');
    await user.click(screen.getByRole('button', { name: /^Send$/ }));
    expect(await screen.findByText('Sending it now', { selector: '.wa-b-text' })).toBeInTheDocument();
  });

  it('allows only a template once the window has closed', async () => {
    const user = userEvent.setup();
    open();
    const list = await screen.findByRole('complementary', { name: 'Chats' });
    await user.click(await within(list).findByText('Dr Example Doctor'));
    expect(await screen.findByText(/More than 24 hours since their last message/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Reply' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Send a template' }));
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Template' }), await screen.findByRole('option', { name: /camp_invite/ }));
    expect(screen.getByDisplayValue('Dr')).toBeInTheDocument();   // the first name starts filled in
    const send = screen.getByRole('button', { name: 'Send template' });
    expect(send).toBeDisabled();   // {{2}} still empty
    await user.type(screen.getByRole('textbox', { name: '{{2}}' }), 'Sunday');
    await user.click(send);
    expect(await screen.findByText(/Template · camp_invite/)).toBeInTheDocument();
  });

  it('keeps private notes for the team', async () => {
    const user = userEvent.setup();
    open();
    await user.click(await within(await screen.findByRole('complementary', { name: 'Chats' })).findByText('Dr Example Doctor'));
    await user.click(await screen.findByRole('button', { name: /Note/ }));
    await user.type(screen.getByRole('textbox', { name: 'Private note' }), 'Call him on Monday');
    await user.click(screen.getByRole('button', { name: /Add note/ }));
    expect(await screen.findByText('Call him on Monday')).toBeInTheDocument();
  });
});

describe('WhatsApp templates', () => {
  it('writes a template, previews it with the examples and sends it for approval', async () => {
    const user = userEvent.setup();
    open('/whatsapp/templates');
    expect(await screen.findByText(/Rejected: The format is not allowed/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /New template/ }));
    await user.type(screen.getByPlaceholderText('camp_invite_dec'), 'December Camp');
    expect(screen.getByDisplayValue('december_camp')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: /^Message/ }), 'Hello there, the camp is on ');
    await user.click(screen.getByRole('button', { name: /Add a variable/ }));
    await user.type(screen.getByRole('textbox', { name: /^Message/ }), ' at 10.');
    expect(screen.getByText(/Give an example for \{\{1\}\}/)).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Send for approval' });
    expect(submit).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Example for {{1}}' }), 'Sunday');
    expect(within(screen.getByLabelText('Preview')).getByText('Hello there, the camp is on Sunday at 10.')).toBeInTheDocument();
    await user.click(submit);
    expect(await screen.findByText('december_camp')).toBeInTheDocument();
  });
});

describe('WhatsApp broadcasts', () => {
  it('shows who gets it and the cost before sending', async () => {
    const user = userEvent.setup();
    open('/whatsapp/broadcasts');
    await user.click(await screen.findByRole('button', { name: /New broadcast/ }));
    await user.type(screen.getByPlaceholderText(/December health camp/), 'Hospital follow-up');
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Template' }), await screen.findByRole('option', { name: /camp_invite/ }));
    await user.type(screen.getByRole('textbox', { name: 'Text' }), 'Sunday');
    await user.click(screen.getByRole('checkbox', { name: /Hospital & doctor leads/ }));
    expect(screen.getByRole('button', { name: 'Send now' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Check audience and cost' }));
    const estimate = await screen.findByRole('status');
    expect(estimate).toHaveTextContent('2 of 2 will get it');
    expect(estimate).toHaveTextContent('₹1.73');
    await user.click(screen.getByRole('button', { name: 'Send now' }));
    expect(await screen.findByText('Hospital follow-up')).toBeInTheDocument();
  });
});

describe('WhatsApp contacts', () => {
  it('needs to know how people agreed before opting them in', async () => {
    const user = userEvent.setup();
    open('/whatsapp/contacts');
    await user.click(await screen.findByRole('button', { name: /Add contact/ }));
    const dialog = screen.getByRole('dialog', { name: 'Add contact' });
    await user.type(within(dialog).getByPlaceholderText(/98765 43210/), '9123456789');
    await user.click(within(dialog).getByRole('radio', { name: 'Opted in' }));
    const save = within(dialog).getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByRole('textbox', { name: 'How they agreed' }), 'Signed the camp form');
    await user.click(save);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('+91 91234 56789')).toBeInTheDocument();
  });
});

describe('WhatsApp setup', () => {
  it('connects the number step by step and shows what is left', async () => {
    const user = userEvent.setup();
    open('/whatsapp/setup');
    expect(await screen.findByRole('heading', { name: 'Not fully connected yet' })).toBeInTheDocument();
    expect(screen.getByText('No app is subscribed to this account yet.')).toBeInTheDocument();

    // Secrets are never shown back: the field is empty, and says one is saved.
    expect(screen.getByText(/Saved \(ends …x9Qa\)/)).toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: 'Phone number ID' }));
    await user.type(screen.getByRole('textbox', { name: 'Phone number ID' }), '+91 98765 43210');
    const refused = vi.spyOn(toast, 'error');
    await user.click(screen.getByRole('button', { name: 'Save keys' }));
    await waitFor(() => expect(refused).toHaveBeenCalledWith(expect.stringMatching(/not the phone number itself/)));
    refused.mockRestore();

    await user.click(await screen.findByRole('button', { name: 'Subscribe the app' }));
    const address = await screen.findByRole('textbox', { name: /Webhook address/ });
    expect(address).toHaveValue('https://cms-api.nexeagle.com/api/v1/whatsapp/webhook');
    await user.click(await screen.findByRole('button', { name: 'Connect webhook' }));
    expect(await screen.findByRole('heading', { name: 'Connected: sending and receiving work' })).toBeInTheDocument();
  });

  it('sets up the business profile from Setup and shows what is missing', async () => {
    const user = userEvent.setup();
    open('/whatsapp/setup');
    expect(await screen.findByText(/Missing: photo\. Fill it in below\./)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '5 · Business profile' })).toBeInTheDocument();
    const about = screen.getByRole('textbox', { name: /About/ });
    await user.clear(about);
    await user.type(about, 'Hospital software for India');
    await user.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: /About/ })).toHaveValue('Hospital software for India'));
  });

  it('refuses an address Meta cannot call', async () => {
    const user = userEvent.setup();
    open('/whatsapp/setup');
    const address = await screen.findByRole('textbox', { name: /Webhook address/ });
    await user.clear(address);
    await user.type(address, 'http://151.185.45.77:5002/api/v1/whatsapp/webhook');
    expect(await screen.findByText('Meta only calls https addresses.')).toBeInTheDocument();
  });
});

describe('WhatsApp enquiries and auto-replies', () => {
  it('puts urgent chats first and lets the team mark them handled or converted in one tap', async () => {
    const user = userEvent.setup();
    open('/whatsapp/enquiries');
    const caller = (await screen.findByText('Example Caller')).closest('li')!;
    expect(within(caller).getByText(/Emergency: wrote “ambulance”/)).toBeInTheDocument();
    expect(within(caller).getByText('“Emergency, ambulance chahiye”')).toBeInTheDocument();
    expect(screen.getByText(/Auto-replies are/)).toBeInTheDocument();

    await user.click(within(caller).getByRole('button', { name: /Handled/ }));
    await waitFor(() => expect(screen.queryByText('Example Caller')).not.toBeInTheDocument());

    await user.click(screen.getByRole('tab', { name: /^New/ }));
    const visitor = (await screen.findByText('Example Visitor')).closest('li')!;
    await user.click(within(visitor).getByRole('button', { name: /Converted/ }));
    await waitFor(() => expect(screen.queryByText('Example Visitor')).not.toBeInTheDocument());
    await user.click(screen.getByRole('tab', { name: /^Converted/ }));
    expect(await screen.findByText('Example Visitor')).toBeInTheDocument();
  });

  it('shows automatic replies in the chat and offers the set texts as one-tap answers', async () => {
    const user = userEvent.setup();
    open();
    const list = await screen.findByRole('complementary', { name: 'Chats' });
    await user.click(await within(list).findByText('Example Visitor'));
    expect(await screen.findByText(/Auto-reply ·/)).toBeInTheDocument();
    const quick = await screen.findByLabelText('One-tap answers');
    expect(within(quick).queryByRole('button', { name: 'Address' })).not.toBeInTheDocument();   // not written yet
    await user.click(within(quick).getByRole('button', { name: 'Booking' }));
    expect(await screen.findByText('Book a demo here: https://example.com/demo (example).', { selector: '.wa-b-text' })).toBeInTheDocument();
  });

  it('switches the auto-replies with one tap and saves the texts the team writes', async () => {
    const user = userEvent.setup();
    const refused = vi.spyOn(toast, 'error');
    open('/whatsapp/auto');
    expect(await screen.findByRole('heading', { name: 'Auto-replies are on' })).toBeInTheDocument();
    expect(screen.getByText(/Always to a person:/)).toBeInTheDocument();

    const address = screen.getByPlaceholderText('Address, a landmark and a Google Maps link.');
    await user.type(address, 'Near {{{{1}}');   // types "Near {{1}}"
    await user.click(screen.getByRole('button', { name: 'Save texts' }));
    await waitFor(() => expect(refused).toHaveBeenCalledWith(expect.stringMatching(/placeholders/)));

    await user.clear(address);
    await user.type(address, 'Example Road, Purnia (example).');
    await user.click(screen.getByRole('button', { name: 'Save texts' }));
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Auto-replies' })).toBeEnabled());   // saved: nothing left to save
    expect(screen.getAllByText('Ready')).toHaveLength(5);

    await user.click(screen.getByRole('switch', { name: 'Auto-replies' }));
    expect(await screen.findByRole('heading', { name: 'Auto-replies are off' })).toBeInTheDocument();
  });
});
