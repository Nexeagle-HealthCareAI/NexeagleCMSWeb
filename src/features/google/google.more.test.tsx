import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('./access', () => ({
  GOOGLE_MOCK: true,
  canViewGoogle: () => true,
  googleCan: () => ({ view: true, ads: true, connect: true, reviews: true }),
}));

import GooglePage from './GooglePage';
import { resetMockGoogleMore } from './services/mockGoogleMore';
import { useCountsStore } from '../../store/useCountsStore';

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/google" element={<GooglePage />} />
        <Route path="/google/:tab" element={<GooglePage />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => { localStorage.clear(); resetMockGoogleMore(); });

describe('Google reviews, indexing and Ads suggestions', () => {
  it('lists reviews waiting for a reply, urgent first, each with a reply ready in the reviewer\'s language', async () => {
    open('/google/reviews');
    const cards = await screen.findAllByRole('article');
    expect(cards[0]).toHaveTextContent('Imran (example)');
    expect(cards[0]).toHaveTextContent('Urgent');
    const priya = screen.getByRole('article', { name: 'Review by Priya (example)' });
    expect((within(priya).getByRole('textbox') as HTMLTextAreaElement).value).toContain('Dil se shukriya, Priya ji!');
    expect(within(priya).getByText(/Hinglish/)).toBeInTheDocument();
    await waitFor(() => expect(useCountsStore.getState().googleReviews).toBe(3));
  });

  it('a person posts a reply in one tap, and the review leaves the waiting list', async () => {
    const user = userEvent.setup();
    open('/google/reviews');
    const neha = await screen.findByRole('article', { name: 'Review by Neha (example)' });
    expect(neha).toHaveTextContent(/must not talk about their health/);
    await user.click(within(neha).getByRole('button', { name: 'Post on Google' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Review by Neha (example)' })).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Replied' }));
    const replied = await screen.findByRole('article', { name: 'Review by Neha (example)' });
    expect(replied).toHaveTextContent('Replied by You (example)');
    expect(screen.getByRole('article', { name: 'Review by अमित (example)' })).toHaveTextContent('Answered on its own');
  });

  it('switches praise auto-replies on and shows how replies read', async () => {
    const user = userEvent.setup();
    open('/google/reviews');
    const sw = await screen.findByRole('switch', { name: 'Answer praise on its own' });
    expect(sw).not.toBeChecked();
    await user.click(sw);
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Answer praise on its own' })).toBeChecked());
    await user.click(screen.getByRole('button', { name: 'How replies read, and settings' }));
    expect(screen.getByText(/बहुत धन्यवाद, अमित जी!/)).toBeInTheDocument();
    expect(screen.getAllByText('Ready for a person to post').length).toBeGreaterThan(0);
  });

  it('explains pages Google has not indexed and links to Search Console to ask for indexing', async () => {
    const user = userEvent.setup();
    open('/google/indexing');
    expect(await screen.findByText(/Google read it but chose not to show it yet/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Ask Google to index/ })[0]).toHaveAttribute('href', expect.stringContaining('search.google.com/search-console'));
    await user.type(screen.getByLabelText('Page to check'), 'https://doctordekho.example/araria');
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('In Google.')).toBeInTheDocument();
  });

  it('suggests negative keywords to copy, uncovered searches and budget hints, changing nothing', async () => {
    open('/google/ads');
    const s = await screen.findByRole('region', { name: 'Suggestions' });
    expect(within(s).getByText('"jobs"')).toBeInTheDocument();
    expect(within(s).getByText('[dentist near line bazar]')).toBeInTheDocument();
    expect(within(s).getByText('child specialist kishanganj')).toBeInTheDocument();
    expect(within(s).getByText(/daily budget of ₹500 runs out/)).toBeInTheDocument();
    expect(within(s).getByText(/nothing is changed from here/)).toBeInTheDocument();
    expect(within(s).getByRole('button', { name: /Copy all as negative keywords/ })).toBeInTheDocument();
  });
});
