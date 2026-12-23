import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const can = vi.hoisted(() => ({ view: true, edit: true, publish: true }));
vi.mock('../access', () => ({ WEBSITE_MOCK: true, canViewWebsite: () => true, websiteCan: () => ({ ...can }) }));

const svc = vi.hoisted(() => ({
  jobs: vi.fn(), job: vi.fn(), create: vi.fn(), update: vi.fn(), setStatus: vi.fn(),
  applications: vi.fn(), application: vi.fn(), setStage: vi.fn(), addNote: vi.fn(), file: vi.fn(),
}));
vi.mock('./careersService', () => ({ careersService: svc, CAREERS_APPLICATIONS: 'careers.applications' }));

import WebsitePage from '../WebsitePage';
import { useAuthStore } from '../../../store/useAuthStore';

const job = {
  jobId: 'j1', slug: 'ai-engineer', title: 'AI Engineer', team: 'Engineering', jobType: 'FullTime', jobTypeLabel: 'Full-time', location: 'Kolkata',
  workMode: 'Hybrid', workModeLabel: 'Hybrid', experience: '2–4 years', pay: null, startsText: null, summary: 'Build Vita.', duties: null,
  requirements: 'Python', niceToHave: null, skills: 'Python, NLP', closesOn: null, status: 'Open',
  asks: { resume: 'Required', letter: 'Optional', links: 'Optional', education: 'Off', notice: 'Optional' }, questions: [], notifyEmails: null,
  sortOrder: 0, publishedAt: '2026-12-23T00:00:00Z', closedAt: null, updatedByName: 'Example', updatedAt: '2026-12-23T00:00:00Z',
  applications: 2, newApplications: 1, pastClosingDate: false, pageUrl: 'https://nexeagle.com/careers/ai-engineer',
};

const open = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/website/:tab" element={<WebsitePage />} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  localStorage.setItem('cms.website.site', 'nexeagle');
  Object.values(svc).forEach(f => f.mockReset());
  svc.jobs.mockResolvedValue({ jobs: [job], openOnSite: 1, drafts: 0, applicationsThisMonth: 2, waitingForFirstLook: 1, generalApplications: 0, filesConfigured: true, canSeeApplications: false });
});

describe('Careers on nexeagle.com', () => {
  it('lists the jobs the site shows and closes one', async () => {
    useAuthStore.setState({ permissions: ['website.view', 'website.edit', 'website.publish'] });
    svc.setStatus.mockResolvedValue({ data: { ...job, status: 'Closed' }, message: 'Taken off the site. Its applications stay here.' });
    open('/website/careers');
    const table = await screen.findByRole('table', { name: 'Jobs and internships' });
    const row = within(table).getByRole('row', { name: /AI Engineer/ });
    expect(row).toHaveTextContent('Full-time');
    expect(row).toHaveTextContent('1 new');
    expect(screen.queryByRole('link', { name: 'Applications' })).not.toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Close' }));
    expect(svc.setStatus).toHaveBeenCalledWith('j1', 'Closed');
    expect(await screen.findByText(/Taken off the site/)).toBeInTheDocument();
  });

  it('shows applications only with careers.applications', async () => {
    useAuthStore.setState({ permissions: ['website.view'] });
    open('/website/applications');
    expect(await screen.findByText(/need the careers.applications permission/)).toBeInTheDocument();
    expect(svc.applications).not.toHaveBeenCalled();
  });

  it('opens an application from the email link and moves its stage', async () => {
    useAuthStore.setState({ permissions: ['website.view', 'careers.applications'] });
    const row = { applicationId: 'a1', jobId: 'j1', jobTitle: 'AI Engineer', fullName: 'Example Applicant', city: 'Patna', stage: 'New', stageLabel: 'New', receivedAt: '2026-12-23T10:00:00Z', seen: false };
    const stages = { New: 1, Shortlisted: 0, Interview: 0, Offer: 0, Hired: 0, NotAFit: 0 };
    const stageLabels = { New: 'New', Shortlisted: 'Shortlisted', Interview: 'Interview', Offer: 'Offer', Hired: 'Hired', NotAFit: 'Not a fit' };
    svc.applications.mockResolvedValue({ rows: [row], stages, stageLabels });
    const detail = { ...row, seen: true, email: 'applicant@example.com', phone: '9000000000', college: null, graduationYear: null, links: [], noticePeriod: null,
      letter: 'Example letter.', letterFile: null, resume: { name: 'cv.pdf', type: 'application/pdf', size: 2048 }, answers: [], notes: [], sourcePage: null,
      updatedByName: null, updatedAt: null, removeAfter: null };
    svc.application.mockResolvedValue(detail);
    svc.setStage.mockResolvedValue({ data: { ...detail, stage: 'Shortlisted', stageLabel: 'Shortlisted' }, message: 'Moved to Shortlisted.' });
    open('/website/applications?id=a1');
    expect(await screen.findByRole('heading', { name: 'Example Applicant' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', 'https://wa.me/919000000000');
    expect(screen.getByText('cv.pdf')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Stage'), 'Shortlisted');
    expect(svc.setStage).toHaveBeenCalledWith('a1', 'Shortlisted');
  });
});
