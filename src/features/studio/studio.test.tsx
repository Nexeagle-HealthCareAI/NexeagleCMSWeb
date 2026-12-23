import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('./access', () => ({
  BRAND_MOCK: true,
  BRAND_VIEW: 'brand.view',
  BRAND_WRITE: 'brand.write',
  BRAND_APPROVE: 'brand.approve',
  BRAND_HEALTH: 'brand.health',
  canViewStudio: () => true,
}));

import StudioPage from './StudioPage';
import { checkAnswer, checkPiece, resetMockStudio, threadPosts } from './services/mockStudio';

const open = (at = '/marketing/studio') =>
  render(
    <MemoryRouter initialEntries={[at]}>
      <Routes><Route path="/marketing/studio" element={<StudioPage />} /></Routes>
    </MemoryRouter>,
  );

const LONG = 'Kidney stones are small hard deposits that form in the kidneys (example). Drinking enough water helps many people. ' +
  'See a doctor if the pain is severe, or there is fever or blood in the urine (example).';

describe('Brand Studio', () => {
  beforeEach(() => resetMockStudio());

  it('checks answers and posts the same way as the API', () => {
    expect(checkAnswer(LONG, true).must).toEqual([]);
    expect(checkAnswer(`${LONG} We guarantee results.`, true).must[0]).toMatch(/guarantee/);
    expect(checkAnswer(`${LONG} Take 500 mg.`, true).must[0]).toMatch(/500 mg/);
    expect(checkAnswer('Too short', false).must[0]).toMatch(/at least a few sentences/);
    expect(checkPiece('gbp', { body: 'Call 98765 43210 to book (example).', headlines: [], descriptions: [] }, true).must[0]).toMatch(/phone number/);
    expect(checkPiece('googleads', { body: '', headlines: ['A headline that is far too long for Google', 'Two', 'Three'], descriptions: ['One', 'Two'] }, false).must[0]).toMatch(/allows 30/);
  });

  it('lists questions by what is left to do, best first, and adds one in a line', async () => {
    const user = userEvent.setup();
    open();
    expect(await screen.findByRole('heading', { name: 'Brand Studio' })).toBeInTheDocument();
    const list = await screen.findByRole('list');
    const rows = within(list).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Kidney stone ka ilaj kya hai?');
    expect(rows[0]).toHaveTextContent('1,900 searches a month');
    expect(rows[0]).toHaveTextContent('Asked 6 times in 30 days');
    expect(screen.getByRole('tab', { name: /To review/ })).toHaveTextContent('1');

    await user.type(screen.getByLabelText('Add a question people ask'), 'is there a urologist in araria');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('heading', { name: 'Is there a urologist in araria?' })).toBeInTheDocument();
  });

  it('writes the answer, sends it for review, and a reviewer can approve or send it back', async () => {
    const user = userEvent.setup();
    open('/marketing/studio?q=q1');
    expect(await screen.findByRole('heading', { name: 'Kidney stone ka ilaj kya hai?' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Brief' })).toHaveTextContent('General information only');

    const answer = screen.getByLabelText(/^Answer \d/);
    await user.type(answer, `${LONG} Our treatment is a permanent cure.`);
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/Remove "permanent cure"/)).toBeInTheDocument();

    await user.clear(answer);
    await user.type(answer, LONG);
    await user.type(screen.getByLabelText('Sources'), 'Health Wiki: Kidney stones (example)');
    await user.click(screen.getByRole('button', { name: 'Send for review' }));
    const review = await screen.findByRole('group', { name: 'Review' });
    await user.click(within(review).getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText(/Approved .*Changing it sends it for review again/)).toBeInTheDocument();
  });

  it('starts each channel from the approved answer and sends Facebook to Compose and Google live', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    open('/marketing/studio?q=q2');
    const review = await screen.findByRole('group', { name: 'Review' });
    await user.click(within(review).getByRole('button', { name: 'Approve' }));
    await screen.findByText(/Changing it sends it for review again/);

    const fb = screen.getByRole('article', { name: 'Facebook' });
    await user.click(within(fb).getByRole('button', { name: 'Start from the answer' }));
    expect((within(fb).getByRole('textbox') as HTMLTextAreaElement).value).toContain('doctordekho.nexeagle.com/purnia/general-physician');
    await user.click(within(fb).getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Send to Compose' }));
    await waitFor(() => expect(screen.getByRole('article', { name: 'Facebook' })).toHaveTextContent('In Compose'));

    const gbp = screen.getByRole('article', { name: 'Google Business Profile' });
    await user.type(within(gbp).getByRole('textbox'), 'Fever with body pain after mosquito bites? Read when to see a doctor (example).');
    await user.click(within(gbp).getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Post to Google' }));
    await waitFor(() => expect(screen.getByRole('article', { name: 'Google Business Profile' })).toHaveTextContent(/Posted .* by You \(example\)/));
  });

  it('keeps hand-posted channels to copy, then a pasted link, and Google Ads to its limits', async () => {
    const user = userEvent.setup();
    open('/marketing/studio?q=q2');
    const review = await screen.findByRole('group', { name: 'Review' });
    await user.click(within(review).getByRole('button', { name: 'Approve' }));
    await screen.findByText(/Changing it sends it for review again/);

    const ads = screen.getByRole('article', { name: 'Google Ads' });
    await user.type(within(ads).getByLabelText(/Headline 1/), 'Dengue Doctors in Purnia Near You Today');
    expect(within(ads).getByText('39/30')).toHaveClass('over');

    const quora = screen.getByRole('article', { name: 'Quora' });
    await user.type(within(quora).getByRole('textbox'), 'Early dengue signs are a sudden high fever and body pain (example). See a doctor the same day.');
    await user.click(within(quora).getByRole('button', { name: 'Save' }));
    await user.type(await screen.findByLabelText('Link to the Quora post'), 'https://example.test/quora-answer');
    await user.click(within(screen.getByRole('article', { name: 'Quora' })).getByRole('button', { name: 'Posted' }));
    await waitFor(() => expect(screen.getByRole('article', { name: 'Quora' })).toHaveTextContent(/Posted .* by You \(example\)/));
  });

  it('keeps the four new channels to their limits', () => {
    const x = (body: string) => checkPiece('x', { body, headlines: [], descriptions: [] }, false);
    expect(x('A short post.').must).toEqual([]);
    expect(x('a'.repeat(300)).must[0]).toMatch(/Split it into a thread/);
    const seven = Array.from({ length: 7 }, (_, i) => `Post ${i + 1}.`).join('\n---\n');
    expect(threadPosts(seven)).toHaveLength(7);
    expect(x(seven).must[0]).toMatch(/at most 6 posts/);
    expect(checkPiece('wachannel', { body: 'https://nexeagle.com\nNamaste', headlines: [], descriptions: [] }, false).must[0]).toMatch(/first line/);
    expect(checkPiece('ytvideo', { title: 'T', body: 'D', headlines: [], descriptions: [], tags: Array.from({ length: 16 }, (_, i) => `t${i}`) }, false).must[0]).toMatch(/15 tags/);
    const reel = checkPiece('reel', { title: 'Hook', body: 'One\nTwo', headlines: [], descriptions: [], caption: '' }, false);
    expect(reel.must[0]).toMatch(/caption/);
    expect(reel.should[0]).toMatch(/3 to 5 beats/);
  });

  it('adds an idea for NexEagle with its pillar and week, and filters ideas from questions', async () => {
    const user = userEvent.setup();
    open('/marketing/studio?brand=nexeagle');
    expect(await screen.findByText('Is 1HMS really free for a year? What happens after?')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Idea' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('button', { name: 'Questions' }));
    expect(screen.queryByText('Is 1HMS really free for a year? What happens after?')).not.toBeInTheDocument();
    expect(screen.getByText('What is a hospital management system?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'All' }));

    await user.type(screen.getByLabelText('Add an idea for a post'), 'why we built one agent, not five products');
    await user.selectOptions(screen.getByLabelText('Pillar'), 'vita');
    await user.type(screen.getByLabelText('Week of'), '2027-01-07');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('heading', { name: 'Why we built one agent, not five products' })).toBeInTheDocument();
    const about = screen.getByRole('region', { name: 'About this idea' });
    expect(within(about).getByLabelText('Pillar')).toHaveValue('vita');
    expect(within(about).getByLabelText('Week of')).toHaveValue('2027-01-04');
  });

  it('writes an idea for X and a Reel from the answer and sends it to the Content Planner', async () => {
    const user = userEvent.setup();
    open('/marketing/studio?brand=nexeagle&q=q6');
    expect(await screen.findByRole('heading', { name: 'Is 1HMS really free for a year? What happens after?' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'X' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Instagram Reel script' })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Answer \d/), 'Yes. The first 1,000 doctors get 1HMS free for their first year. After the year you choose: a paid plan, the free profile only, or leave with your data. Nothing renews on its own.');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    const reel = await screen.findByRole('article', { name: 'Instagram Reel script' });
    await user.click(await within(reel).findByRole('button', { name: 'Start from the answer' }));
    expect((within(reel).getByLabelText(/^Beats/) as HTMLTextAreaElement).value.split('\n')).toHaveLength(4);
    expect((within(reel).getByLabelText(/^Caption/) as HTMLTextAreaElement).value).toContain('Link in bio.');
    await user.click(within(reel).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('article', { name: 'Instagram Reel script' })).toHaveTextContent('Draft'));

    await user.click(screen.getByRole('button', { name: 'Send to Content Planner' }));
    expect(await screen.findByRole('link', { name: 'open the piece' })).toHaveAttribute('href', expect.stringContaining('piece=content-q6'));
    expect(screen.getByRole('button', { name: 'Update in Content Planner' })).toBeInTheDocument();
  });
});
