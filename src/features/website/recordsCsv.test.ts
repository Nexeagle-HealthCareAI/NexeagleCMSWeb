import { describe, expect, it } from 'vitest';
import { parseTable, rowsFromTable, toCsv } from './recordsCsv';
import type { DoctorRecordRow } from './types';

const row = (r: Partial<DoctorRecordRow>): DoctorRecordRow => ({
  id: 'rec:1', source: 'Call', sourceLabel: 'Confirmed on call', kind: 'Doctor', name: null, qualifications: null, speciality: null, clinic: null,
  address: null, town: null, pincode: null, phone: null, status: 'Confirmed', statusLabel: 'Confirmed on call', gaps: [], note: null, placeId: null,
  pageUrl: null, editable: true, updatedByName: null, updatedAt: null, ...r,
});

describe('Doctor records and spreadsheets', () => {
  it('writes a CSV Excel opens, quoting commas and leaving Google places out', () => {
    const csv = toCsv([
      row({ name: 'Dr Example (example)', qualifications: 'MBBS, MD', town: 'Purnia', phone: '90000 00001', gaps: ['Photo'] }),
      row({ id: 'g:1', source: 'Google', sourceLabel: 'Google, to call', name: 'From Google', town: 'Katihar' }),
      row({ name: '=HYPERLINK("x")' }),
    ]);
    expect(csv.startsWith('﻿Doctor,Degree,Speciality,Hospital / clinic,Address,Town,PIN,Contact,Type,Source,Status,Missing on the page,Note')).toBe(true);
    expect(csv).toContain('Dr Example (example),"MBBS, MD",,,,Purnia,,90000 00001,Doctor,Confirmed on call,Confirmed on call,Photo,');
    expect(csv).not.toContain('From Google');
    // A cell starting with = is written as text, so Excel never runs it as a formula.
    expect(csv).toContain('"\'=HYPERLINK(""x"")"');
  });

  it('reads rows pasted from Excel by their headings, in any order', () => {
    const pasted = 'Contact\tDoctor Name\tDegree\tHospital\tTown\tPIN\n90000 00002\tDr B (example)\tMBBS, DCH\tExample Clinic\tKishanganj\t855107\n\t\t\t\t\t\n';
    expect(rowsFromTable(parseTable(pasted))).toEqual([{
      kind: 'Doctor', name: 'Dr B (example)', qualifications: 'MBBS, DCH', speciality: null, clinic: 'Example Clinic', address: null,
      town: 'Kishanganj', pincode: '855107', phone: '90000 00002', note: null,
    }]);
  });

  it('reads a CSV with quoted cells, and rows without headings in the sheet order', () => {
    const csv = 'Dr C (example),"MBBS, MS","Gynaecology",Example Nursing Home,"Line Bazar, ""Road 2""",Purnia,854301,90000 00003\r\n';
    const [r] = rowsFromTable(parseTable(csv));
    expect(r.name).toBe('Dr C (example)');
    expect(r.qualifications).toBe('MBBS, MS');
    expect(r.address).toBe('Line Bazar, "Road 2"');
    expect(r.phone).toBe('90000 00003');
  });
});
