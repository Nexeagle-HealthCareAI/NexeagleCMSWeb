import type { DoctorRecordRow, DoctorRecordSave } from './types';

// Doctor records to and from a spreadsheet. Download writes a CSV that Excel opens (UTF-8 with a byte-order mark, so Hindi
// names show correctly); import reads a CSV saved from Excel or rows copied from Excel and pasted (tab-separated).
// Google places are never written out: only their place ID is ours to keep.

export const SHEET_COLUMNS = [
  { key: 'name', label: 'Doctor' },
  { key: 'qualifications', label: 'Degree' },
  { key: 'speciality', label: 'Speciality' },
  { key: 'clinic', label: 'Hospital / clinic' },
  { key: 'address', label: 'Address' },
  { key: 'town', label: 'Town' },
  { key: 'pincode', label: 'PIN' },
  { key: 'phone', label: 'Contact' },
] as const;
export type SheetKey = (typeof SHEET_COLUMNS)[number]['key'];

const cell = (v: string | null | undefined) => {
  const s = (v ?? '').replace(/\r?\n/g, ' ');
  return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s;
};

/** The rows as CSV for Excel, Google places left out. */
export function toCsv(rows: DoctorRecordRow[]): string {
  const head = [...SHEET_COLUMNS.map(c => c.label), 'Type', 'Source', 'Status', 'Missing on the page', 'Note'];
  const lines = rows.filter(r => r.source !== 'Google').map(r => [
    ...SHEET_COLUMNS.map(c => r[c.key]), r.kind, r.sourceLabel, r.statusLabel, r.gaps.join(', '), r.note,
  ].map(cell).join(','));
  return '﻿' + [head.join(','), ...lines].join('\r\n') + '\r\n';
}

/** A CSV or a block pasted from Excel (tabs between cells) as rows of cells. Quoted cells may hold commas, quotes and line breaks. */
export function parseTable(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = firstLine.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') quoted = false; else cur += ch;
    } else if (ch === '"' && cur === '') quoted = true;
    else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += ch;
  }
  if (cur !== '' || row.length > 0) { row.push(cur); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(c => c !== ''));
}

// The headings people write for each column.
const ALIASES: Record<SheetKey | 'kind' | 'note', RegExp> = {
  name: /^(dr\.?\s*)?(doctor|name|doctor'?s? name|dr name|full name|hospital name)$/i,
  qualifications: /^(degree|degrees|qualification|qualifications|education)$/i,
  speciality: /^(speciality|specialty|specialities|department|specialisation|specialization)$/i,
  clinic: /^(hospital|clinic|hospital\s*\/\s*clinic|clinic\s*\/\s*hospital|hospital or clinic|nursing home|practice)$/i,
  address: /^(address|full address|location)$/i,
  town: /^(town|city|district|place)$/i,
  pincode: /^(pin|pincode|pin code|postcode|zip)$/i,
  phone: /^(contact|phone|mobile|phone number|mobile number|contact number|number|tel)$/i,
  kind: /^(type|kind)$/i,
  note: /^(note|notes|remarks|comment|comments)$/i,
};

/** Spreadsheet rows as records. A first row of headings is matched by name; without one, columns go in the sheet's order. */
export function rowsFromTable(table: string[][]): DoctorRecordSave[] {
  if (table.length === 0) return [];
  const head = table[0];
  const index: Partial<Record<keyof typeof ALIASES, number>> = {};
  head.forEach((h, i) => {
    for (const [key, re] of Object.entries(ALIASES) as [keyof typeof ALIASES, RegExp][]) if (index[key] === undefined && re.test(h.trim())) index[key] = i;
  });
  const hasHead = index.name !== undefined;
  if (!hasHead) SHEET_COLUMNS.forEach((c, i) => { index[c.key] = i; });
  const body = hasHead ? table.slice(1) : table;
  const at = (r: string[], k: keyof typeof ALIASES) => { const i = index[k]; const v = i === undefined ? '' : (r[i] ?? '').trim(); return v === '' ? null : v; };
  return body
    .map(r => ({
      kind: /^hospital/i.test(at(r, 'kind') ?? '') ? 'Hospital' as const : 'Doctor' as const,
      name: at(r, 'name') ?? '', qualifications: at(r, 'qualifications'), speciality: at(r, 'speciality'), clinic: at(r, 'clinic'),
      address: at(r, 'address'), town: at(r, 'town'), pincode: at(r, 'pincode'), phone: at(r, 'phone'), note: at(r, 'note'),
    }))
    .filter(r => r.name !== '');
}
