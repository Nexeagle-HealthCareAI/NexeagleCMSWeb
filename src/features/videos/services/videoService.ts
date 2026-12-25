import { api } from '../../../services/api';
import type { VideoAsset, VideoCreate, VideoDetail, VideoList, VideoMetaSave, VideoTexts } from '../types';

// Marketing → Videos calls (CMS API: VideosController, /api/v1/marketing/videos). Answers are { success, data, message }.
const P = '/marketing/videos';
const enc = encodeURIComponent;

type Detail = { data: VideoDetail; message?: string };
const detail = (r: { data: { data: VideoDetail; message?: string } }): Detail => ({ data: r.data.data, message: r.data.message });

export const videoService = {
  list: async () => {
    const r = await api.get(P);
    return { data: r.data.data as VideoList, canEdit: Boolean(r.data.canEdit), canApprove: Boolean(r.data.canApprove) };
  },
  get: async (id: string) => {
    const r = await api.get(`${P}/${enc(id)}`);
    return { data: r.data.data as VideoDetail, canEdit: Boolean(r.data.canEdit), canApprove: Boolean(r.data.canApprove) };
  },
  create: async (c: VideoCreate) => (await api.post(P, c)).data.data as { videoId: string; partBytes: number; parts: number },
  /** One part of the recording, in order; answers the next part the API wants. */
  part: async (id: string, index: number, blob: Blob) =>
    (await api.put(`${P}/${enc(id)}/parts/${index}`, blob, { headers: { 'Content-Type': 'application/octet-stream' }, timeout: 300_000 })).data.next as number,
  uploaded: async (id: string) => detail(await api.post(`${P}/${enc(id)}/uploaded`)),
  saveMeta: async (id: string, s: VideoMetaSave) => detail(await api.put(`${P}/${enc(id)}`, s)),
  render: async (id: string) => detail(await api.post(`${P}/${enc(id)}/render`)),
  feedback: async (id: string, text: string, version?: number | null) => detail(await api.post(`${P}/${enc(id)}/feedback`, { text, version })),
  saveTexts: async (id: string, t: VideoTexts) => detail(await api.put(`${P}/${enc(id)}/texts`, t)),
  approve: async (id: string, version: number) => detail(await api.post(`${P}/${enc(id)}/approve`, { version })),
  retry: async (id: string) => detail(await api.post(`${P}/${enc(id)}/retry`)),
  /** A rendered version or its poster, as a blob for the player. */
  file: async (id: string, key: string) => (await api.get(`${P}/${enc(id)}/file`, { params: { key }, responseType: 'blob', timeout: 300_000 })).data as Blob,
  assets: async () => {
    const r = await api.get(`${P}/assets`);
    return { data: r.data.data as VideoAsset[], canEdit: Boolean(r.data.canEdit) };
  },
  addAsset: async (file: File, kind: 'logo' | 'music', brand?: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    if (brand) form.append('brand', brand);
    const r = await api.post(`${P}/assets`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300_000 });
    return { data: r.data.data as VideoAsset, message: r.data.message as string | undefined };
  },
};

export type VideoService = typeof videoService;

/** The API's message, or a plain fallback. */
export const videoError = (e: unknown): string => {
  const r = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return r || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
};

/**
 * Uploads a recording in parts, in order, trying each part up to three times. onProgress gets 0–1.
 * Returns the video's id; the caller then calls uploaded().
 */
export async function uploadParts(svc: Pick<VideoService, 'part'>, id: string, file: Blob, partBytes: number, onProgress: (f: number) => void, start = 0) {
  const parts = Math.ceil(file.size / partBytes);
  let next = start;
  while (next < parts) {
    const blob = file.slice(next * partBytes, Math.min(file.size, (next + 1) * partBytes));
    let tries = 0;
    for (;;) {
      try {
        next = await svc.part(id, next, blob);
        break;
      } catch (e) {
        tries += 1;
        if (tries >= 3) throw e;
        await new Promise(r => setTimeout(r, 1000 * tries));
      }
    }
    onProgress(next / parts);
  }
}
