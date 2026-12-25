import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { VideoCreate, VideoDetail, VideoList } from './types';

const now = new Date().toISOString();
let list: VideoList;
let detail: VideoDetail;
let canApprove = true;

const approve = vi.fn(async (_id: string, version: number) => ({ data: { ...detail, status: 'approved' as const, approvedVersion: version, approvedByName: 'Approver' }, message: `Version ${version} approved.` }));
const create = vi.fn(async (c: VideoCreate) => ({ videoId: c.title ? 'v-new' : 'v-none', partBytes: 4, parts: 3 }));
const part = vi.fn(async (_id: string, index: number) => index + 1);
const uploaded = vi.fn(async () => ({ data: detail, message: 'Uploaded.' }));
const feedback = vi.fn(async (_id: string, text: string, version?: number | null) => ({ data: { ...detail, feedback: [{ by: 'Md Tasquil Noori', at: now, text, version, done: false }] }, message: 'Noted.' }));

vi.mock('./services/videoService', async () => {
  const real = await vi.importActual<typeof import('./services/videoService')>('./services/videoService');
  return {
    ...real,
    videoService: {
      list: async () => ({ data: list, canEdit: true, canApprove }),
      get: async () => ({ data: detail, canEdit: true, canApprove }),
      create: (c: never) => create(c),
      part: (id: string, i: number) => part(id, i),
      uploaded: () => uploaded(),
      approve: (id: string, n: number) => approve(id, n),
      feedback: (id: string, t: string, v?: number | null) => feedback(id, t, v),
      render: async () => ({ data: { ...detail, status: 'rendering' }, message: 'Sent.' }),
      saveTexts: async () => ({ data: detail, message: 'Texts saved.' }),
      retry: async () => ({ data: detail }),
      file: async () => new Blob(['x']),
      assets: async () => ({ data: [], canEdit: true }),
      addAsset: async () => ({ data: null, message: 'Saved.' }),
    },
  };
});
vi.mock('../drive/services/driveService', () => ({
  driveService: { posts: async () => [{ contentId: 'p1', title: '1HMS in a minute', day: '2027-01-12', platform: 'instagram' }] },
}));

import VideosPage from './VideosPage';
import { CHECKLIST, workerRunning } from './videoRules';
import { uploadParts } from './services/videoService';

const open = (at = '/marketing/videos') =>
  render(<MemoryRouter initialEntries={[at]}><Routes><Route path="/marketing/videos" element={<VideosPage />} /></Routes></MemoryRouter>);

describe('Videos', () => {
  beforeEach(() => {
    if (!URL.createObjectURL) Object.assign(URL, { createObjectURL: () => 'blob:example', revokeObjectURL: () => undefined });
    canApprove = true;
    approve.mockClear(); create.mockClear(); part.mockClear(); feedback.mockClear();
    list = {
      videos: [{ videoId: 'v1', title: 'What is 1HMS', brand: 'nexeagle', lang: 'hinglish', status: 'review', seconds: 64, versions: 1, contentId: 'p1', pieceTitle: '1HMS in a minute', createdAt: now, updatedAt: now }],
      workerSeenAt: null, storageReady: true, partBytes: 4, maxBytes: 1_000_000,
    };
    detail = {
      videoId: 'v1', title: 'What is 1HMS', brand: 'nexeagle', lang: 'hinglish', status: 'review', sourceName: 'clip.mp4', sourceBytes: 10, seconds: 64, width: 1080, height: 1920,
      contentId: 'p1', pieceTitle: '1HMS in a minute',
      sentences: [{ from: 1.2, to: 3.4, text: '1HMS ek hospital software hai.' }],
      plan: { keep: [{ from: 0, to: 1 }, { from: 4.3, to: 7.7 }], captions: { on: true, style: 'bold', position: 'bottom', maxWords: 4, lines: [], fix: {} }, hook: { text: '1HMS kya hai?', seconds: 3 }, logo: true, shapes: ['9x16', '16x9'], fit: {}, focusX: 0.5, focusY: 0.4, cleanVoice: true },
      planVersion: 1, planSeconds: 4.4,
      versions: [
        { n: 1, planVersion: 1, shape: '9x16', key: 'social/media/videos/a-v1-9x16.mp4', posterKey: 'social/media/videos/a-v1-9x16.jpg', seconds: 4.4, bytes: 2_000_000, width: 1080, height: 1920, at: now },
        { n: 1, planVersion: 1, shape: '16x9', key: 'social/media/videos/a-v1-16x9.mp4', seconds: 4.4, bytes: 3_000_000, width: 1920, height: 1080, at: now },
      ],
      feedback: [], texts: { youtubeTitle: 'What is 1HMS?', tags: ['1HMS'] }, must: [], should: [], createdByName: 'Md Tasquil Noori', createdAt: now, updatedAt: now,
    };
  });

  it('lists recordings and says when the video worker is not running', async () => {
    open();
    expect(await screen.findByRole('heading', { name: 'Videos' })).toBeInTheDocument();
    expect(await screen.findByText(/video worker is not running/)).toBeInTheDocument();
    const recordings = screen.getByRole('region', { name: 'Recordings' });
    expect(within(recordings).getByText('What is 1HMS')).toBeInTheDocument();
    expect(within(recordings).getByText('To review')).toBeInTheDocument();
    expect(within(recordings).getByText('For: 1HMS in a minute')).toBeInTheDocument();
    expect(screen.getByText(CHECKLIST[4])).toBeInTheDocument();
    expect(workerRunning(new Date(Date.now() - 60_000).toISOString())).toBe(true);
    expect(workerRunning(new Date(Date.now() - 10 * 60_000).toISOString())).toBe(false);
  });

  it('uploads a recording in parts', async () => {
    open();
    const card = await screen.findByRole('region', { name: 'Upload a recording' });
    await userEvent.type(within(card).getByLabelText('Title'), 'Clinic tour');
    await userEvent.upload(within(card).getByLabelText('Recording'), new File(['0123456789'], 'clip.mp4', { type: 'video/mp4' }));
    await userEvent.click(within(card).getByRole('button', { name: /Upload/ }));
    await waitFor(() => expect(uploaded).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Clinic tour', fileName: 'clip.mp4', bytes: 10, brand: 'nexeagle', lang: 'hi' }));
    expect(part.mock.calls.map(c => c[1])).toEqual([0, 1, 2]);
  });

  it('tries a failed part again, then gives up after three tries', async () => {
    let fails = 1;
    const svc = { part: vi.fn(async (_id: string, i: number) => { if (fails-- > 0) throw new Error('dropped'); return i + 1; }) };
    const progress: number[] = [];
    await uploadParts(svc, 'v', new Blob(['abcdef']), 3, f => progress.push(f));
    expect(svc.part).toHaveBeenCalledTimes(3);
    expect(progress).toEqual([0.5, 1]);
    const broken = { part: vi.fn(async () => { throw new Error('down'); }) };
    await expect(uploadParts(broken, 'v', new Blob(['abc']), 3, () => undefined)).rejects.toThrow('down');
    expect(broken.part).toHaveBeenCalledTimes(3);
  }, 15_000);

  it('shows the transcript, plan and versions, and a person approves one', async () => {
    open('/marketing/videos?id=v1');
    expect(await screen.findByRole('heading', { name: /What is 1HMS/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'What was said' })).toHaveTextContent('1HMS ek hospital software hai.');
    const plan = screen.getByRole('region', { name: 'Cut plan' });
    expect(plan).toHaveTextContent('2 parts');
    expect(plan).toHaveTextContent('1HMS kya hai?');
    const versions = screen.getByRole('region', { name: 'Versions' });
    expect(within(versions).getByRole('button', { name: 'Play version 1 9x16' })).toBeInTheDocument();
    await userEvent.click(within(versions).getByRole('button', { name: /Approve version 1/ }));
    await waitFor(() => expect(approve).toHaveBeenCalledWith('v1', 1));
    expect(await within(versions).findByText('Approved by Approver')).toBeInTheDocument();
  });

  it('blocks approval while a check must be fixed, and takes change requests', async () => {
    detail = { ...detail, must: ['Take out "guaranteed": no promises.'] };
    open('/marketing/videos?id=v1');
    expect(await screen.findByText(/Take out "guaranteed"/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Approve version 1/ })).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/What to change/), 'Shorter title');
    await userEvent.click(screen.getByRole('button', { name: 'Ask for a change' }));
    await waitFor(() => expect(feedback).toHaveBeenCalledWith('v1', 'Shorter title', 1));
  });

  it('has no approve button without the approver role', async () => {
    canApprove = false;
    open('/marketing/videos?id=v1');
    expect(await screen.findByRole('region', { name: 'Versions' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Approve version/ })).not.toBeInTheDocument();
  });
});
