// CMS → Website → Careers and Applications (nexeagle.com, script 56). Shapes of CareersController's answers.

export type AskLevel = 'Required' | 'Optional' | 'Off';
export interface CareerAsks { resume: AskLevel; letter: AskLevel; links: AskLevel; education: AskLevel; notice: AskLevel }
export interface CareerQuestion { id: string; label: string; required: boolean }
export type JobType = 'FullTime' | 'PartTime' | 'Internship' | 'Contract';
export type WorkMode = 'OnSite' | 'Hybrid' | 'Remote';
export type JobStatus = 'Draft' | 'Open' | 'Closed';

export interface CareerJob {
  jobId: string; slug: string; title: string; team: string | null; jobType: JobType; jobTypeLabel: string;
  location: string | null; workMode: WorkMode; workModeLabel: string; experience: string | null; pay: string | null; startsText: string | null;
  summary: string; duties: string | null; requirements: string | null; niceToHave: string | null; skills: string | null;
  closesOn: string | null; status: JobStatus; asks: CareerAsks; questions: CareerQuestion[]; notifyEmails: string | null;
  sortOrder: number; publishedAt: string | null; closedAt: string | null; updatedByName: string; updatedAt: string;
  applications: number; newApplications: number; pastClosingDate: boolean; pageUrl: string;
}

export interface CareerJobs {
  jobs: CareerJob[]; openOnSite: number; drafts: number; applicationsThisMonth: number; waitingForFirstLook: number;
  generalApplications: number; filesConfigured: boolean;
}

export interface CareerJobSave {
  title: string; slug?: string | null; team?: string | null; jobType: JobType; location?: string | null; workMode: WorkMode;
  experience?: string | null; pay?: string | null; startsText?: string | null; summary: string; duties?: string | null;
  requirements?: string | null; niceToHave?: string | null; skills?: string | null; closesOn?: string | null;
  asks: CareerAsks; questions: CareerQuestion[]; notifyEmails?: string | null; sortOrder?: number;
}

export type Stage = 'New' | 'Shortlisted' | 'Interview' | 'Offer' | 'Hired' | 'NotAFit';

export interface CareerApplicationRow {
  applicationId: string; jobId: string | null; jobTitle: string; fullName: string; city: string | null;
  stage: Stage; stageLabel: string; receivedAt: string; seen: boolean;
}
export interface CareerFile { name: string; type: string; size: number }
export interface CareerApplication extends CareerApplicationRow {
  email: string; phone: string; college: string | null; graduationYear: number | null; links: string[]; noticePeriod: string | null;
  letter: string | null; letterFile: CareerFile | null; resume: CareerFile | null; answers: { label: string; value: string }[];
  notes: { noteId: string; body: string; byName: string; createdAt: string }[]; sourcePage: string | null;
  updatedByName: string | null; updatedAt: string | null; removeAfter: string | null;
}
export interface CareerApplications { rows: CareerApplicationRow[]; stages: Record<Stage, number>; stageLabels: Record<Stage, string> }

export const TYPES: { id: JobType; label: string }[] = [
  { id: 'Internship', label: 'Internship' }, { id: 'FullTime', label: 'Full-time' }, { id: 'PartTime', label: 'Part-time' }, { id: 'Contract', label: 'Contract' },
];
export const MODES: { id: WorkMode; label: string }[] = [{ id: 'Remote', label: 'Remote' }, { id: 'Hybrid', label: 'Hybrid' }, { id: 'OnSite', label: 'On site' }];
export const STAGES: Stage[] = ['New', 'Shortlisted', 'Interview', 'Offer', 'Hired', 'NotAFit'];
export const ASK_ROWS: { key: keyof CareerAsks; name: string; help: string }[] = [
  { key: 'resume', name: 'Résumé or CV', help: 'PDF or Word, up to 5 MB' },
  { key: 'letter', name: 'Motivation letter', help: 'Typed in the form, or a PDF or Word file' },
  { key: 'links', name: 'LinkedIn, GitHub or portfolio', help: 'Up to four links' },
  { key: 'education', name: 'College, course and graduation year', help: 'Useful for internships' },
  { key: 'notice', name: 'When they can start', help: 'Notice period or start date' },
];
