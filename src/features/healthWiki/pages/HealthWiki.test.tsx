import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../access', () => ({ HEALTH_WIKI_MOCK: true, canUseHealthWiki: () => true }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { mockHealthWiki, resetMockHealthWiki } from '../services/mockHealthWiki';
import HindiVersionPage from './HindiVersionPage';
import HealthWikiPage from './HealthWikiPage';
import ArticleEditorPage from './ArticleEditorPage';
import ContributorsPage from './ContributorsPage';
import TopicRequestsPage from './TopicRequestsPage';
import ReaderCommentsPage from './ReaderCommentsPage';
import TopicRequestDetailPage from './TopicRequestDetailPage';

beforeEach(() => resetMockHealthWiki());

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/health-wiki" element={<HealthWikiPage />} />
        <Route path="/health-wiki/contributors" element={<ContributorsPage />} />
        <Route path="/health-wiki/comments" element={<ReaderCommentsPage />} />
        <Route path="/health-wiki/topics" element={<TopicRequestsPage />} />
        <Route path="/health-wiki/topics/:id" element={<TopicRequestDetailPage />} />
        <Route path="/health-wiki/new" element={<ArticleEditorPage />} />
        <Route path="/health-wiki/:slug" element={<ArticleEditorPage />} />
        <Route path="/health-wiki/:slug/hindi" element={<HindiVersionPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('Articles list', () => {
  it('shows articles with their type and filters by tab and type', async () => {
    renderAt('/health-wiki');
    expect(await screen.findByText('Understanding Type 2 Diabetes')).toBeInTheDocument();
    expect(screen.getByText('How ABDM Is Changing Hospital Records')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /Drafts/ }));
    expect(screen.getByText('Thyroid Basics')).toBeInTheDocument();
    expect(screen.queryByText('Understanding Type 2 Diabetes')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /All/ }));
    await userEvent.selectOptions(screen.getByLabelText('Filter by type'), 'SECTOR_UPDATE');
    expect(screen.getByText('How ABDM Is Changing Hospital Records')).toBeInTheDocument();
    expect(screen.queryByText('Thyroid Basics')).not.toBeInTheDocument();
  });

  it('shows how much is waiting in the section tabs', async () => {
    renderAt('/health-wiki');
    expect(await screen.findByTitle('Waiting for verification or approval')).toHaveTextContent('2');
    expect(await screen.findByTitle('Waiting for a decision')).toHaveTextContent('3');
  });
});

describe('Article editor', () => {
  it('builds a slug from the title and blocks submit without content and reviewer, and lets the content team submit with no author', async () => {
    renderAt('/health-wiki/new');
    const title = await screen.findByLabelText('Title');
    await userEvent.type(title, 'Healthy Heart Tips');
    expect(screen.getByLabelText('Slug')).toHaveValue('healthy-heart-tips');
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByText('Content cannot be empty.')).toBeInTheDocument();
    expect(screen.getByText('Pick a reviewer to submit.')).toBeInTheDocument();
    expect(screen.getByText(/Pick the author, or choose/)).toBeInTheDocument();
  });

  it('hides the reviewer and condition for a Sector update', async () => {
    renderAt('/health-wiki/new');
    await screen.findByLabelText('Title');
    expect(screen.getByText('Reviewer')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Article type'), 'SECTOR_UPDATE');
    expect(screen.queryByText('Reviewer')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Related condition')).not.toBeInTheDocument();
    expect(screen.getByText(/never the reviewer badge/)).toBeInTheDocument();
  });

  it('offers a kind only for a Sector update, and at most three topics', async () => {
    renderAt('/health-wiki/new');
    await screen.findByLabelText('Title');
    expect(screen.queryByLabelText('Kind of article')).not.toBeInTheDocument();
    const topics = screen.getByRole('group', { name: /Topics/ });
    // A medical article is offered health topics first.
    expect(within(topics).getAllByRole('button')[0]).toHaveTextContent('Heart health');

    await userEvent.selectOptions(screen.getByLabelText('Article type'), 'SECTOR_UPDATE');
    await userEvent.selectOptions(screen.getByLabelText('Kind of article'), 'RESEARCH');
    expect(within(topics).getAllByRole('button')[0]).toHaveTextContent('Digital health');
    for (const name of ['Digital health', 'AI in healthcare', 'Health policy']) await userEvent.click(within(topics).getByRole('button', { name }));
    expect(within(topics).getByRole('button', { name: 'Health insurance' })).toBeDisabled();
    await userEvent.click(within(topics).getByRole('button', { name: 'Digital health' }));
    expect(within(topics).getByRole('button', { name: 'Health insurance' })).toBeEnabled();
    expect(within(topics).getAllByRole('button', { pressed: true })).toHaveLength(2);
  });

  it('offers only verified doctors as reviewer', async () => {
    renderAt('/health-wiki/new');
    await screen.findByLabelText('Title');
    const reviewer = screen.getByText('Reviewer').closest('.hw-picker') as HTMLElement;
    await userEvent.click(within(reviewer).getByRole('button', { name: /Choose a person/ }));
    expect(screen.getByRole('option', { name: /Dr. Meera Nair/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Dr. Imran Qureshi/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Dr. Kavita Rao/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Rohan Mehta/ })).not.toBeInTheDocument();
  });

  it('locks a published article', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    await waitFor(() => expect(screen.getByLabelText('Title')).toBeDisabled());
    expect(screen.getByText(/Published and visible on Doctor Dekho/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  });

  it('renders saved markdown as formatted text in the editor', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    expect(await screen.findByRole('heading', { name: 'What is Type 2 Diabetes?' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(3);
  });

  it('shows the comment on a draft sent back', async () => {
    renderAt('/health-wiki/thyroid-basics');
    expect(await screen.findByText(/Please add when to see a doctor/)).toBeInTheDocument();
  });

  it('lets an editor approve a Sector update in review, which publishes it', async () => {
    renderAt('/health-wiki/abdm-and-hospital-records');
    const approve = await screen.findByRole('button', { name: 'Approve and publish' });
    await userEvent.click(approve);
    expect(await screen.findByText(/Published and visible on Doctor Dekho/)).toBeInTheDocument();
  });

  it('offers both controls on a live article: pull it back to review, or take it down', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    const pull = await screen.findByRole('button', { name: 'Pull back to review' });
    expect(screen.getByRole('button', { name: 'Take down' })).toBeInTheDocument();
    await userEvent.click(pull);
    expect(await screen.findByText(/Add a reason/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Reason for pulling it back/), 'Check the dose');
    await userEvent.click(pull);
    expect(await screen.findByText(/Pulled back to review by the team/)).toBeInTheDocument();
    expect(screen.queryByText(/Published and visible on Doctor Dekho/)).toBeNull();
  });

  it('takes a live article down to a draft', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    await userEvent.type(await screen.findByLabelText(/Reason for pulling it back/), 'Wrong advice');
    await userEvent.click(screen.getByRole('button', { name: 'Take down' }));
    await waitFor(() => expect(screen.queryByText(/Published and visible on Doctor Dekho/)).toBeNull());
    expect(await screen.findByRole('button', { name: 'Save draft' })).toBeEnabled();
  });

  it('lets the team put a pulled-back article back live, with a reason', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    await userEvent.type(await screen.findByLabelText(/Reason for pulling it back/), 'Check the dose');
    await userEvent.click(screen.getByRole('button', { name: 'Pull back to review' }));
    const up = await screen.findByRole('button', { name: 'Put back live' });
    await userEvent.click(up);
    expect(await screen.findByText(/Add a reason/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Reason for putting it back live/), 'Dose checked');
    await userEvent.click(up);
    expect(await screen.findByText(/Published and visible on Doctor Dekho/)).toBeInTheDocument();
  });

  it('lets the team bring back an article it took down', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    await userEvent.type(await screen.findByLabelText(/Reason for pulling it back/), 'Wrong advice');
    await userEvent.click(screen.getByRole('button', { name: 'Take down' }));
    const up = await screen.findByRole('button', { name: 'Put back live' });
    await userEvent.type(screen.getByLabelText(/Reason for putting it back live/), 'Fixed');
    await userEvent.click(up);
    expect(await screen.findByText(/Published and visible on Doctor Dekho/)).toBeInTheDocument();
  });

  it('tells the team who suggested the topic and that any verified doctor can review it', async () => {
    const svc = (await import('../services/mockHealthWiki')).mockHealthWiki;
    const first = (await svc.list()).find((x) => x.slug === 'thyroid-basics')!;
    Object.assign(first, { suggestedByName: 'Dr. Asha Menon' });
    renderAt('/health-wiki/thyroid-basics');
    expect(await screen.findByText(/suggested by/)).toBeInTheDocument();
    expect(screen.getByText(/any other verified doctor/)).toBeInTheDocument();
  });

  it('lets the team say it wrote the article itself, so no contributor author is needed', async () => {
    renderAt('/health-wiki/new');
    await userEvent.click(await screen.findByRole('radio', { name: 'NexEagle team wrote it' }));
    expect(screen.getByText(/no contributor author/)).toBeInTheDocument();
    expect(screen.queryByText('Author')).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: 'A contributor' }));
    expect(screen.getByText('Author')).toBeInTheDocument();
  });

  it('needs a reason to return an article to draft', async () => {
    renderAt('/health-wiki/high-blood-pressure');
    await userEvent.click(await screen.findByRole('button', { name: 'Return to draft' }));
    expect(await screen.findByText(/Add a reason/)).toBeInTheDocument();
  });

  it('offers to send the WhatsApp link only for an independent doctor', async () => {
    renderAt('/health-wiki/new');
    await screen.findByLabelText('Title');
    const reviewer = screen.getByText('Reviewer').closest('.hw-picker') as HTMLElement;
    await userEvent.click(within(reviewer).getByRole('button', { name: /Choose a person/ }));
    await userEvent.click(within(screen.getByRole('option', { name: /Dr. Imran Qureshi/ })).getByRole('button'));
    expect(await screen.findByText(/is an independent doctor/)).toBeInTheDocument();
    expect(screen.getByText(/Save the draft first/)).toBeInTheDocument();
  });
});

describe('Contributors', () => {
  it('lists people with status and filters by role and status', async () => {
    renderAt('/health-wiki/contributors');
    expect(await screen.findByText('Dr. Kavita Rao')).toBeInTheDocument();
    expect(screen.getByText('Rohan Mehta')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'PENDING');
    expect(screen.getByText('Dr. Kavita Rao')).toBeInTheDocument();
    expect(screen.getByText('Neha Iyer')).toBeInTheDocument();
    expect(screen.queryByText('Dr. Meera Nair')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Filter by role'), 'WRITER');
    expect(screen.queryByText('Dr. Kavita Rao')).not.toBeInTheDocument();
  });

  it('verifies a doctor after checking the registration', async () => {
    renderAt('/health-wiki/contributors');
    const row = (await screen.findByText('Dr. Kavita Rao')).closest('tr') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: 'Verify' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('52871')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Open the register' })).toHaveAttribute('href', expect.stringContaining('nmc.org.in'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as verified' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(within(row).getByText('Verified')).toBeInTheDocument();
  });

  it('needs a reason to reject, and approves a writer without a registration check', async () => {
    renderAt('/health-wiki/contributors');
    const row = (await screen.findByText('Neha Iyer')).closest('tr') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('link', { name: 'Open the register' })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(within(dialog).getByText(/Add a reason/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('If rejecting, say why'), 'Profile has no organisation');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(within(row).getByText('Rejected')).toBeInTheDocument());
  });

  it('invites a contributor and validates the mobile number', async () => {
    renderAt('/health-wiki/contributors');
    await screen.findByText('Dr. Kavita Rao');
    await userEvent.click(screen.getByRole('button', { name: /Invite contributor/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Full name'), 'Dr. Priya Menon');
    await userEvent.type(within(dialog).getByLabelText('WhatsApp number'), '12345');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send WhatsApp link' }));
    expect(within(dialog).getByText('Enter a 10-digit mobile number.')).toBeInTheDocument();
    await userEvent.clear(within(dialog).getByLabelText('WhatsApp number'));
    await userEvent.type(within(dialog).getByLabelText('WhatsApp number'), '9876512345');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send WhatsApp link' }));
    expect(await screen.findByText('Dr. Priya Menon')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Editor extras', () => {
  it('rejects a slug that clashes with a Health Wiki page', async () => {
    renderAt('/health-wiki/new');
    await userEvent.type(await screen.findByLabelText('Title'), 'Topics');
    expect(screen.getByLabelText('Slug')).toHaveValue('topics');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/used by the Health Wiki pages/)).toBeInTheDocument();
  });

  it('shows the history of a saved article', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    const history = await screen.findByRole('region', { name: 'History' });
    expect(await within(history).findByText('Approved and published')).toBeInTheDocument();
    expect(within(history).getByText('Created draft')).toBeInTheDocument();
  });

  it('says when an approved article is waiting for the date its author chose', async () => {
    renderAt('/health-wiki/winter-coughs-in-children');
    expect(await screen.findByText(/readers do not see it yet/)).toBeInTheDocument();
    expect(screen.getByText('Scheduled')).toBeInTheDocument();
    expect(screen.queryByText(/Published and visible on Doctor Dekho/)).not.toBeInTheDocument();
  });

  it('marks a waiting article as Scheduled in the list', async () => {
    renderAt('/health-wiki');
    const row = (await screen.findByText('Winter Coughs in Children')).closest('tr')!;
    expect(within(row).getByText('Scheduled')).toBeInTheDocument();
  });

  it('shows the co-authors and the working comments from Doctor Dekho, open ones counted', async () => {
    renderAt('/health-wiki/abdm-and-hospital-records');
    const panel = await screen.findByRole('region', { name: 'Co-authors and comments' });
    expect(within(panel).getByText('Rohan Das')).toBeInTheDocument();
    expect(within(panel).getByText('Invited, not answered yet')).toBeInTheDocument();
    expect(within(panel).getByText('Comments (1 open)')).toBeInTheDocument();
    expect(within(panel).getByText('Say that the patient must agree first.')).toBeInTheDocument();
  });

  it('shows no co-author panel when nobody else worked on the article', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    await screen.findByRole('region', { name: 'History' });
    expect(screen.queryByRole('region', { name: 'Co-authors and comments' })).not.toBeInTheDocument();
  });

  it('offers the governance fields: references and a disclosure', async () => {
    renderAt('/health-wiki/new');
    expect(await screen.findByLabelText(/References/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Disclosure/)).toBeInTheDocument();
  });

  it('asks before leaving when there are unsaved changes', async () => {
    renderAt('/health-wiki/new');
    await userEvent.type(await screen.findByLabelText('Title'), 'Half written');
    await userEvent.click(screen.getByRole('button', { name: /Health Wiki/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Leave without saving?')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('leaves straight away when nothing was changed', async () => {
    renderAt('/health-wiki/thyroid-basics');
    await screen.findByLabelText('Title');
    await userEvent.click(screen.getByRole('button', { name: /Health Wiki/ }));
    expect(await screen.findByText('Articles shown on Doctor Dekho after a doctor or an editor approves them.')).toBeInTheDocument();
  });
});

describe('Topic requests', () => {
  it('lists open requests first and filters by tab', async () => {
    renderAt('/health-wiki/topics');
    expect(await screen.findByText('Recognising a silent heart attack')).toBeInTheDocument();
    expect(screen.getByText('Teleconsultation rules for hospitals in 2026')).toBeInTheDocument();
    expect(screen.queryByText('Best apps for health')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /Declined/ }));
    expect(screen.getByText('Best apps for health')).toBeInTheDocument();
  });

  it('accepts a topic, which creates a draft for the contributor', async () => {
    renderAt('/health-wiki/topics/t1');
    await userEvent.click(await screen.findByRole('button', { name: 'Accept and create draft' }));
    expect(await screen.findByText(/Draft created and assigned to the contributor/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the draft' })).toHaveAttribute('href', '/health-wiki/recognising-a-silent-heart-attack');
    expect(screen.queryByRole('button', { name: 'Accept and create draft' })).not.toBeInTheDocument();
  });

  it('makes the team choose a writer when a doctor asked for one, and makes that doctor the reviewer', async () => {
    renderAt('/health-wiki/topics/t6');
    expect(await screen.findByText(/asked for someone else to write this and will review it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept and create draft' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Accept and choose a writer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accept and create draft' }));
    expect(await screen.findByText(/Choose a writer, or choose the NexEagle content team/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('The NexEagle content team writes it in the CMS'));
    await userEvent.click(screen.getByRole('button', { name: 'Accept and create draft' }));
    expect(await screen.findByText(/Draft created. The doctor reviews it once the writer submits it/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the draft' })).toHaveAttribute('href', '/health-wiki/sleep-and-blood-pressure');
  });

  it('needs a reason to decline and shows it afterwards', async () => {
    renderAt('/health-wiki/topics/t2');
    await userEvent.click(await screen.findByRole('button', { name: 'Decline' }));
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(await screen.findByText(/Add a reason so the contributor knows why/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Reason for declining'), 'Please add sources for the claims');
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(await screen.findByText(/Please add sources for the claims/)).toBeInTheDocument();
  });

  it('asks the contributor for more detail', async () => {
    renderAt('/health-wiki/topics/t1');
    await userEvent.click(await screen.findByRole('button', { name: 'Ask for more detail' }));
    await userEvent.type(screen.getByLabelText('What detail do you need?'), 'Which age group is this for?');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText(/Waiting for the contributor to add detail/)).toBeInTheDocument();
  });

  it('shows a decided request read-only', async () => {
    renderAt('/health-wiki/topics/t5');
    expect(await screen.findByText(/Too broad and promotional/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept and create draft' })).not.toBeInTheDocument();
  });
});

describe('Reader comments', () => {
  it('lists what is waiting, held first, and shows the count on the section tab', async () => {
    renderAt('/health-wiki/comments');
    const items = await screen.findAllByRole('listitem');
    expect(within(items[0]).getByText('This is a scam.')).toBeInTheDocument();
    expect(within(items[0]).getByText(/Held: not shown to readers yet/)).toBeInTheDocument();
    expect(screen.getByText('Reported by 2 readers')).toBeInTheDocument();
    expect(screen.queryByText('Very clear, thank you.')).not.toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole('link', { name: /Reader comments/ })).getByText('2')).toBeInTheDocument());
  });

  it('allows a held comment', async () => {
    renderAt('/health-wiki/comments');
    await userEvent.click(await screen.findByRole('button', { name: 'Allow' }));
    await waitFor(() => expect(screen.queryByText(/Held: not shown to readers yet/)).not.toBeInTheDocument());
  });

  it('takes a comment down only with a reason, keeps it on record, and can put it back', async () => {
    renderAt('/health-wiki/comments');
    const item = (await screen.findByText(/My neighbour Sunil/)).closest('li')!;
    await userEvent.click(within(item).getByRole('button', { name: 'Take down' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take down' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Say why');
    await userEvent.type(within(dialog).getByLabelText('Reason'), "Names another person's illness");
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take down' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(within(item).getByText('Taken down')).toBeInTheDocument();
    expect(within(item).getByText(/Names another person's illness/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Taken down' }));
    const down = (await screen.findByText(/My neighbour Sunil/)).closest('li')!;
    await userEvent.click(within(down).getByRole('button', { name: 'Put back' }));
    await waitFor(() => expect(within(down).queryByText('Taken down')).not.toBeInTheDocument());
  });

  it('takes down one reply and leaves the comment', async () => {
    renderAt('/health-wiki/comments');
    const item = (await screen.findByText(/My neighbour Sunil/)).closest('li')!;
    await userEvent.click(within(item).getByRole('button', { name: 'Take this reply down' }));
    const dialog = await screen.findByRole('dialog', { name: /the reply by Dr. Meera Nair/ });
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Sent by mistake');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take down' }));
    await waitFor(() => expect(within(item).getByRole('button', { name: 'Put this reply back' })).toBeInTheDocument());
    expect(within(item).getByRole('button', { name: 'Take down' })).toBeInTheDocument();
  });
});

describe('Hindi versions', () => {
  it('shows on a published article where its Hindi version stands, and leads to its page', async () => {
    renderAt('/health-wiki/diabetes-type-2');
    const card = (await screen.findByRole('heading', { name: 'Hindi version' })).closest('section')!;
    await waitFor(() => expect(within(card).getByText('Not started')).toBeInTheDocument());
    expect(within(card).getByRole('link', { name: 'Write the Hindi version' })).toHaveAttribute('href', '/health-wiki/diabetes-type-2/hindi');
  });

  it('does not offer a Hindi version before the article is published', async () => {
    renderAt('/health-wiki/thyroid-basics');
    await screen.findByDisplayValue('Thyroid Basics');
    expect(screen.queryByRole('heading', { name: 'Hindi version' })).not.toBeInTheDocument();
  });

  it("starts a medical article's Hindi from a draft and sends it to the article's doctor, never live from here", async () => {
    renderAt('/health-wiki/diabetes-type-2/hindi');
    await userEvent.click(await screen.findByRole('button', { name: 'Make a Hindi draft' }));
    expect(await screen.findByDisplayValue('Understanding Type 2 Diabetes (हिन्दी)')).toBeInTheDocument();
    expect(screen.getByText(/started as an automatic translation/)).toBeInTheDocument();
    expect(screen.getByText(/Dr. Meera Nair checks the Hindi before readers see it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish Hindi version' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Send to the doctor' }));
    expect(await screen.findByText("With the article's doctor")).toBeInTheDocument();
    expect(screen.getByText(/Waiting for Dr. Meera Nair/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Title in Hindi')).toBeDisabled();
  });

  it('asks before a new draft replaces Hindi text that is already there', async () => {
    await mockHealthWiki.saveHindi('diabetes-type-2', { title: 'मधुमेह', description: null, content: 'हाथ से लिखा पाठ।' });
    renderAt('/health-wiki/diabetes-type-2/hindi');
    await userEvent.click(await screen.findByRole('button', { name: 'Make a new draft' }));
    expect(screen.getByText('This replaces the Hindi text below.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep the text' }));
    expect(screen.getByDisplayValue('मधुमेह')).toBeInTheDocument();
  });

  it("publishes a sector update's Hindi, and takes it down only with a reason, keeping the text", async () => {
    await mockHealthWiki.approveArticle('abdm-and-hospital-records');
    await mockHealthWiki.saveHindi('abdm-and-hospital-records', { title: 'एबीडीएम', description: null, content: 'अस्पताल के रिकॉर्ड बदल रहे हैं।' });
    renderAt('/health-wiki/abdm-and-hospital-records/hindi');
    await userEvent.click(await screen.findByRole('button', { name: 'Publish Hindi version' }));
    expect(await screen.findByText('Live')).toBeInTheDocument();
    expect(screen.getByText(/Readers can switch this article to Hindi/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Take the Hindi version down' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take it down' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Say why');
    await userEvent.type(within(dialog).getByLabelText('Why is it being taken down?'), 'A dose is wrong in the Hindi');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take it down' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByText(/A dose is wrong in the Hindi/)).toBeInTheDocument();
    expect(screen.getByDisplayValue('एबीडीएम')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Take the Hindi version down' })).not.toBeInTheDocument();
  });
});
