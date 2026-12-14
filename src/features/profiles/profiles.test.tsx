import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';

vi.mock('./access', () => ({
  PROFILES_MOCK: true,
  PROFILES_VIEW: 'profiles.view',
  PROFILES_EDIT: 'profiles.edit',
  canViewProfiles: () => true,
}));

import ProfilesPage from './ProfilesPage';
import { hoursText } from './services/mockProfiles';

const open = () =>
  render(
    <MemoryRouter initialEntries={['/marketing/profile']}>
      <Routes><Route path="/marketing/profile" element={<ProfilesPage />} /></Routes>
    </MemoryRouter>,
  );

describe('Business profile', () => {
  it('reads hours as plain words, the same way as the API', () => {
    expect(hoursText([
      { day: 'MONDAY', open: '09:00', close: '18:00' }, { day: 'TUESDAY', open: '09:00', close: '18:00' },
      { day: 'SATURDAY', open: '10:30', close: '13:00' },
    ])).toBe('Monday and Tuesday: 9 am to 6 pm. Wednesday to Friday: closed. Saturday: 10:30 am to 1 pm. Sunday: closed.');
    expect(hoursText([])).toBeNull();
  });

  it('shows what is missing and what each channel would change, and updates it in one tap', async () => {
    const user = userEvent.setup();
    open();
    expect(await screen.findByRole('heading', { name: 'Business profile' })).toBeInTheDocument();
    expect(screen.getByText('Missing:')).toBeInTheDocument();

    const side = screen.getByRole('complementary', { name: 'Where it shows' });
    const wa = (await within(side).findByText('WhatsApp marketing number')).closest('article')!;
    expect(await within(wa).findByText('Old example about')).toBeInTheDocument();
    await user.click(within(wa).getByRole('button', { name: 'Update WhatsApp' }));
    expect(await within(wa).findByText('Up to date')).toBeInTheDocument();
  });

  it('saves the facts, then the texts and channels follow', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('heading', { name: 'Business profile' });
    const description = screen.getByLabelText(/^Description/);
    const missing = screen.getByText('Missing:').parentElement!;
    expect(within(missing).getByText('Description')).toBeInTheDocument();
    await user.type(description, 'Hospital software for clinics in Seemanchal (example).');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(within(screen.getByText('Missing:').parentElement!).queryByText('Description')).not.toBeInTheDocument());
    expect(screen.getByText(/Timings: Monday to Friday: 10 am to 6 pm\. Saturday: 10 am to 2 pm\. Sunday: closed\./)).toBeInTheDocument();

    // A preset fills the week in one tap.
    await user.click(screen.getByRole('button', { name: 'Mon–Sat, 9 to 6' }));
    expect(screen.getByText(/Reads as: Monday to Saturday: 9 am to 6 pm\. Sunday: closed\./)).toBeInTheDocument();
  });

  it('keeps a Google review link only when it is a Google link', async () => {
    const user = userEvent.setup();
    const refused = vi.spyOn(toast, 'error');
    open();
    await screen.findByRole('heading', { name: 'Business profile' });
    expect(within(screen.getByText('Missing:').parentElement!).getByText('Google review link')).toBeInTheDocument();
    const link = screen.getByLabelText(/^Google review link/);
    await user.type(link, 'https://example.com/review');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(refused).toHaveBeenCalledWith(expect.stringMatching(/must be a Google link/)));
    await user.clear(link);
    await user.type(link, 'https://g.page/r/example/review');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(within(screen.getByText('Missing:').parentElement!).queryByText('Google review link')).not.toBeInTheDocument());
  });

  it('links a channel to a brand, chooses a Google listing, and offers Instagram text to copy', async () => {
    const user = userEvent.setup();
    open();
    const side = await screen.findByRole('complementary', { name: 'Where it shows' });
    const google = (await within(side).findByText('Google Business Profile · NexEagle')).closest('article')!;
    await user.click(within(google).getByRole('button', { name: /Find my listings/ }));
    await user.click(await within(google).findByRole('button', { name: /Example NexEagle office/ }));
    expect(await within(side).findByText('Google Business Profile · Example NexEagle office')).toBeInTheDocument();

    await user.click(within(side).getAllByRole('button', { name: 'Show NexEagle here' })[1]);   // the Instagram account
    const ig = await waitFor(() => {
      const card = within(side).getAllByText('Instagram · @example').map(e => e.closest('article')).find(Boolean);
      expect(card).toBeTruthy();
      return card!;
    });
    expect(await within(ig).findByText(/Meta does not let apps change an Instagram profile/)).toBeInTheDocument();
    expect(within(ig).getByRole('button', { name: 'Copy the bio' })).toBeInTheDocument();
    expect(within(ig).queryByRole('button', { name: /Update/ })).not.toBeInTheDocument();
  });
});
