import { api } from '../../../services/api';
import type { CareerApplication, CareerApplications, CareerJob, CareerJobs, CareerJobSave, JobStatus, Stage } from './types';

// CMS API: CareersController, /api/v1/website/careers. Every answer is { success, data, message }.
const C = '/website/careers';
const d = <T,>(r: { data: { data: T } }) => r.data.data;
const m = <T,>(r: { data: { data: T; message?: string } }) => ({ data: r.data.data, message: r.data.message ?? '' });

export const careersService = {
  jobs: async () => {
    const r = await api.get(`${C}/jobs`);
    return { ...(r.data.data as CareerJobs), canSeeApplications: Boolean(r.data.canSeeApplications) };
  },
  job: async (id: string) => d<CareerJob>(await api.get(`${C}/jobs/${id}`)),
  create: async (s: CareerJobSave) => m<CareerJob>(await api.post(`${C}/jobs`, s)),
  update: async (id: string, s: CareerJobSave) => m<CareerJob>(await api.put(`${C}/jobs/${id}`, s)),
  setStatus: async (id: string, status: JobStatus) => m<CareerJob>(await api.post(`${C}/jobs/${id}/status`, { status })),
  applications: async (q: { jobId?: string; general?: boolean; stage?: Stage | ''; search?: string }) =>
    d<CareerApplications>(await api.get(`${C}/applications`, {
      params: { jobId: q.jobId || undefined, general: q.general || undefined, stage: q.stage || undefined, search: q.search || undefined },
    })),
  application: async (id: string) => d<CareerApplication>(await api.get(`${C}/applications/${id}`)),
  setStage: async (id: string, stage: Stage) => m<CareerApplication>(await api.put(`${C}/applications/${id}/stage`, { stage })),
  addNote: async (id: string, body: string) => m<CareerApplication>(await api.post(`${C}/applications/${id}/notes`, { body })),
  /** The résumé or letter as a blob, never a public link. */
  file: async (id: string, which: 'resume' | 'letter') =>
    (await api.get(`${C}/applications/${id}/files/${which}`, { responseType: 'blob', timeout: 60_000 })).data as Blob,
};

export const CAREERS_APPLICATIONS = 'careers.applications';
