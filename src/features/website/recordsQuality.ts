import { api } from '../../services/api';

// Doctor records → Quality and call lists (MARKETING-11): CMS API /api/v1/website/doctor-records/…

export interface RecordFinding { kind: string; text: string; question: string }
export interface RecordQualityRow {
  id: string; name?: string | null; kind: string; clinic?: string | null; town?: string | null; pincode?: string | null; phone?: string | null;
  sourceLabel: string; editable: boolean; area?: string | null; findings: RecordFinding[]; lastCall?: string | null; lastCallAt?: string | null;
  notReached: number; updatedAt?: string | null;
}
export interface RecordArea {
  areaId: string; name: string; state: string; spellings: string[]; places: string[]; pinPrefixes: string[]; isRestOfState: boolean;
  callerUserId?: string | null; caller?: string | null; rows: number; withFindings: number; toCall: number;
}
export interface RecordQuality {
  areas: RecordArea[]; rows: number; withFindings: number; byKind: Record<string, number>; noArea: number;
  duplicates: { a: RecordQualityRow; b: RecordQualityRow; why: string }[];
  spellings: { area: string; town: string; written: string; rows: number; fixable: number }[];
  findings: RecordQualityRow[];
}
export interface RecordCallList { area: string; caller?: string | null; rows: RecordQualityRow[]; noPhone: number }
export type CallOutcome = 'confirmed' | 'not-reached' | 'wrong-number' | 'not-interested';
export interface RecordCallSave {
  outcome: CallOutcome; note?: string; town?: string; pincode?: string; phone?: string; qualifications?: string; speciality?: string; address?: string;
}
interface Reply<T> { data: T; message?: string }

export const KIND_LABELS: Record<string, string> = {
  duplicate: 'Likely the same as another row', spelling: 'Town spelt another way', 'pin-format': 'PIN code not six digits',
  'pin-area': "PIN code doesn't fit the town", 'no-phone': 'No phone', 'bad-phone': "Phone can't be right", 'shared-phone': 'Same phone as unrelated rows',
  'no-degree': 'No degree', 'no-speciality': 'No speciality', 'no-address': 'No address',
};

const R = '/website/doctor-records';
const reply = <T,>(r: { data: { data: T; message?: string } }): Reply<T> => ({ data: r.data.data, message: r.data.message });

export const recordsQuality = {
  quality: async (area?: string) => (await api.get(`${R}/quality`, { params: area ? { area } : {}, timeout: 60_000 })).data.data as RecordQuality,
  callList: async (area: string) => (await api.get(`${R}/call-list`, { params: { area }, timeout: 60_000 })).data.data as RecordCallList,
  logCall: async (row: string, save: RecordCallSave) => reply<RecordQualityRow>(await api.post(`${R}/calls`, save, { params: { row } })),
  pair: async (keyA: string, keyB: string, decision: 'different' | 'same', keep?: string) =>
    reply<boolean>(await api.post(`${R}/pairs`, { keyA, keyB, decision, keep })),
  fixSpelling: async (area: string, written: string) => reply<number>(await api.post(`${R}/spelling`, { area, written })),
  saveArea: async (id: string, save: { pinPrefixes?: string[]; places?: string[]; spellings?: string[]; callerUserId?: string; clearCaller?: boolean }) =>
    reply<RecordArea>(await api.put(`${R}/areas/${id}`, save)),
  toDocs: async () => reply<string[]>(await api.post(`${R}/call-lists/docs`, {}, { timeout: 120_000 })),
};
