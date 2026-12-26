import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WhoIs } from './leadStages';
import { isWon, normalizeStage, stageClass } from './leadStages';

const who = vi.fn<(channel: 'whatsapp' | 'social', contactId: string, w: WhoIs) => Promise<{ data: { who: WhoIs; leadId: string | null; leadCreated: boolean }; message: string }>>(
  async (_c, _id, w) => ({ data: { who: w, leadId: w === 'hospital' ? 'lead-1' : null, leadCreated: w === 'hospital' }, message: w === 'hospital' ? 'Marked hospital or doctor: a lead "Shamim" was made in Enquiry.' : 'Marked patient.' }));

vi.mock('./leadsService', async () => {
  const real = await vi.importActual<typeof import('./leadsService')>('./leadsService');
  return { ...real, leadsService: { ...real.leadsService, who: (c: 'whatsapp' | 'social', id: string, w: WhoIs) => who(c, id, w) } };
});

import WhoIsBar from './WhoIsBar';

describe('Lead funnel stages', () => {
  it('reads old stage names as the new ones', () => {
    expect(normalizeStage('New')).toBe('Enquiry');
    expect(normalizeStage('Demo Scheduled')).toBe('Demo booked');
    expect(normalizeStage('Negotiation')).toBe('Demo done');
    expect(normalizeStage('Closed Won')).toBe('Onboarding');
    expect(normalizeStage('Closed Lost')).toBe('Lost');
    expect(isWon('Paying')).toBe(true);
    expect(isWon('Demo done')).toBe(false);
    expect(stageClass('Enquiry')).toBe('wa-st-wait');
    expect(stageClass('Live')).toBe('wa-st-ok');
    expect(stageClass('Lost')).toBe('wa-st-bad');
  });
});

describe('Who is this on a chat', () => {
  it('shows the guess, and marking hospital or doctor makes a lead', async () => {
    const changed = vi.fn();
    render(<WhoIsBar channel="whatsapp" contactId="c1" whoIsSuggested="hospital" canEdit onChanged={changed} />);
    expect(screen.getByText(/Looks like a hospital or doctor/)).toBeInTheDocument();
    const hospital = screen.getByRole('button', { name: 'Hospital or doctor' });
    expect(hospital).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(hospital);
    await waitFor(() => expect(hospital).toHaveAttribute('aria-pressed', 'true'));
    expect(who).toHaveBeenCalledWith('whatsapp', 'c1', 'hospital');
    expect(changed).toHaveBeenCalledWith('hospital', 'lead-1');
    expect(screen.getByText(/this chat is a lead in the funnel/)).toBeInTheDocument();
  });

  it('shows who set it, and cannot be changed without the right', () => {
    render(<WhoIsBar channel="social" contactId="c2" whoIs="patient" whoIsBy="Sana" canEdit={false} />);
    expect(screen.getByRole('button', { name: 'Patient' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Set by Sana/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Other' })).toBeDisabled();
  });
});
