import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const can = vi.hoisted(() => ({ view: true, edit: true, publish: true }));
vi.mock('../access', () => ({ WEBSITE_MOCK: true, canViewWebsite: () => true, websiteCan: () => ({ ...can }) }));
const svc = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn(), discard: vi.fn(), publish: vi.fn() }));
vi.mock('./siteContentService', () => ({ siteContentService: svc }));

import WebsitePage from '../WebsitePage';

const numbers = { items: [{ value: '10,000+', label: 'patients served on 1HMS' }], liveSitesFromCustomers: true };
const section = (key: string, name: string, draft: unknown, changed = false) => ({
  key, name, where: 'Home', draft, published: draft, changed, fromSiteCode: true, draftByName: null, draftAt: changed ? '2026-12-23T10:00:00Z' : null, publishedByName: null, publishedAt: null,
});

beforeEach(() => {
  localStorage.setItem('cms.website.site', 'nexeagle');
  Object.values(svc).forEach(f => f.mockReset());
  svc.get.mockResolvedValue({ site: 'nexeagle', sections: [section('numbers', 'Numbers on the homepage', numbers), section('notice', 'Notice bar', { on: false, text: '', linkText: null, link: null })] });
});

describe('Site content', () => {
  it('saves a number as a draft and publishes it', async () => {
    const changed = { items: [{ value: '12,000+', label: 'patients served on 1HMS' }], liveSitesFromCustomers: true };
    svc.save.mockResolvedValue({ data: section('numbers', 'Numbers on the homepage', changed, true), message: 'Saved as a draft. nexeagle.com changes when it is published.' });
    svc.publish.mockResolvedValue({ data: { site: 'nexeagle', sections: [section('numbers', 'Numbers on the homepage', changed)] }, message: 'Published: Numbers on the homepage.' });
    render(<MemoryRouter initialEntries={['/website/content']}><Routes><Route path="/website/:tab" element={<WebsitePage />} /></Routes></MemoryRouter>);
    const figure = await screen.findByDisplayValue('10,000+');
    expect(screen.getByRole('button', { name: /Notice bar/ })).toHaveTextContent('Off');
    await userEvent.clear(figure);
    await userEvent.type(figure, '12,000+');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(svc.save).toHaveBeenCalledWith('numbers', changed);
    expect(await screen.findByText(/1 change/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Publish to nexeagle.com' }));
    expect(await screen.findByText(/Published: Numbers/)).toBeInTheDocument();
  });
});
