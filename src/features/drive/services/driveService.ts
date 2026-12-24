import { api } from '../../../services/api';
import { contentPlannerService } from '../../contentPlanner/services/contentPlannerService';
import { addDays, indiaToday } from '../../contentPlanner/plannerRules';
import type { DriveLink, DriveLinkSave, DriveOverview, DriveSettings, DriveSettingsSave, PostOption } from '../types';

// 1,000-doctor drive calls (CMS API: DriveController, /api/v1/marketing/drive). Every answer is { success, data, message }.
const P = '/marketing/drive';

export const driveService = {
  overview: async () => {
    const r = await api.get(P);
    return { data: r.data.data as DriveOverview, canEdit: Boolean(r.data.canEdit) };
  },
  links: async () => (await api.get(`${P}/links`)).data.data as DriveLink[],
  createLink: async (save: DriveLinkSave) => {
    const r = await api.post(`${P}/links`, save);
    return { link: r.data.data as DriveLink, message: r.data.message as string | undefined };
  },
  settings: async () => {
    const r = await api.get(`${P}/settings`);
    return { data: r.data.data as DriveSettings, canEdit: Boolean(r.data.canEdit) };
  },
  saveSettings: async (save: DriveSettingsSave) => (await api.put(`${P}/settings`, save)).data.data as DriveSettings,
  /** Planner posts from last week to four weeks ahead, by platform, for the link form. */
  posts: async (): Promise<PostOption[]> => {
    const today = indiaToday();
    const weeks = await Promise.all([-7, 0, 7, 14, 21, 28].map(d => contentPlannerService.week(addDays(today, d)).then(w => w.week).catch(() => null)));
    const seen = new Set<string>();
    const out: PostOption[] = [];
    for (const w of weeks) {
      if (!w) continue;
      for (const row of w.rows) for (const cell of row.cells) for (const p of cell.pieces) {
        const key = `${p.contentId}|${row.platform}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ contentId: p.contentId, title: p.title, day: cell.day, platform: row.platform });
      }
    }
    return out.sort((a, b) => a.day.localeCompare(b.day));
  },
};

export type DriveService = typeof driveService;

/** The API's message, or a plain fallback. */
export const driveError = (e: unknown): string => {
  const r = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return r || (e instanceof Error ? e.message : 'Something went wrong. Try again.');
};
