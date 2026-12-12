import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { readXlsx } from './xlsxReader';
import { patchSheetXml, saveXlsx } from './xlsxWriter';
import { buildDocx, hexColour, imageInfo, type JNode } from './docxWriter';
import { Packer } from 'docx';
import { bytesOf, sampleXlsx } from './testFiles';

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

describe('saving an Excel file edited in the CMS', () => {
  it('changes only the edited cells and keeps their style', () => {
    const sheet = `<worksheet xmlns="${MAIN}"><sheetData><row r="2"><c r="B2" s="3"><v>1</v></c></row></sheetData></worksheet>`;
    const { text, formulas } = patchSheetXml(sheet, { '1:1': '2500', '1:0': 'Fees', '4:2': 'New row' });
    expect(formulas).toBe(false);
    expect(text).toContain('<c r="B2" s="3"><v>2500</v></c>');
    // A new cell goes before B2 in its row, and a new row in order, as Excel expects.
    expect(text.indexOf('r="A2"')).toBeLessThan(text.indexOf('r="B2"'));
    expect(text).toMatch(/<row r="5"><c r="C5" t="inlineStr"><is><t xml:space="preserve">New row<\/t><\/is><\/c><\/row>/);
  });

  it('refuses to change a formula shared with other cells', () => {
    const sheet = `<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><f t="shared" ref="A1:A3" si="0">B1*2</f><v>2</v></c></row></sheetData></worksheet>`;
    expect(() => patchSheetXml(sheet, { '0:0': '5' })).toThrow(/shares its formula/);
  });

  it('reads back what was typed, and asks Excel to recalculate when a formula changed', async () => {
    const original = await sampleXlsx();
    const before = await readXlsx(original.slice(0));
    expect(before[0].rows).toEqual([['Item', 'Cost'], ['Rent', '12000'], ['', '12000']]);
    expect(before[0].formulas).toEqual({ '2:1': '=SUM(B2:B2)' });

    const path = before[0].path!;
    const blob = await saveXlsx(original, { [path]: { '1:1': '15000', '2:1': '=SUM(B2:B3)', '3:0': 'Total checked' } });
    const saved = await bytesOf(blob);
    const after = await readXlsx(saved.slice(0));
    expect(after[0].rows[1]).toEqual(['Rent', '15000']);
    // No worked-out value until Excel opens it: the formula itself shows.
    expect(after[0].rows[2][1]).toBe('=SUM(B2:B3)');
    expect(after[0].rows[3][0]).toBe('Total checked');

    const zip = await JSZip.loadAsync(saved);
    expect(zip.file('xl/calcChain.xml')).toBeNull();
    expect(await zip.file('xl/workbook.xml')!.async('string')).toContain('fullCalcOnLoad="1"');
    expect(await zip.file('xl/_rels/workbook.xml.rels')!.async('string')).not.toContain('calcChain');
    expect(await zip.file('[Content_Types].xml')!.async('string')).not.toContain('calcChain');
    // The style on the edited cell is still there.
    expect(await zip.file('xl/worksheets/sheet1.xml')!.async('string')).toContain('<c r="B2" s="3"><v>15000</v></c>');
  });
});

// 1×1 transparent PNG.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('saving a Word file edited in the CMS', () => {
  it('reads picture sizes and colours the way Word wants them', () => {
    const bytes = Uint8Array.from(atob(PNG.split(',')[1]), ch => ch.charCodeAt(0));
    expect(imageInfo(bytes)).toEqual({ type: 'png', width: 1, height: 1 });
    expect(imageInfo(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(hexColour('#1570ef')).toBe('1570EF');
    expect(hexColour('rgb(21, 112, 239)')).toBe('1570EF');
    expect(hexColour('blue')).toBeUndefined();
  });

  it('writes headings, styled text, lists, tables and pictures into a real .docx', async () => {
    const content: JNode = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Clinic onboarding' }] },
        { type: 'paragraph', attrs: { textAlign: 'center' }, content: [
          { type: 'text', text: 'Ask for ' },
          { type: 'text', text: 'consent', marks: [{ type: 'bold' }, { type: 'textStyle', attrs: { color: '#D92D20' } }] },
          { type: 'text', text: ' first', marks: [{ type: 'link', attrs: { href: 'https://nexeagle.com' } }] },
        ] },
        { type: 'orderedList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Visit' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Photograph' }] },
            { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Board outside' }] }] }] }] },
        ] },
        { type: 'table', content: [
          { type: 'tableRow', content: [{ type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Who' }] }] }, { type: 'tableHeader', content: [{ type: 'paragraph' }] }] },
          { type: 'tableRow', content: [{ type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Field agent' }] }] }, { type: 'tableCell', content: [] }] },
        ] },
        { type: 'image', attrs: { src: PNG, alt: 'Board' } },
        { type: 'script', content: [{ type: 'text', text: 'kept as words' }] },
      ],
    };
    const buffer = await Packer.toBuffer(buildDocx(content));
    const zip = await JSZip.loadAsync(buffer);
    const body = await zip.file('word/document.xml')!.async('string');
    expect(body).toContain('Clinic onboarding');
    expect(body).toContain('w:val="Heading1"');
    expect(body).toContain('<w:jc w:val="center"/>');
    expect(body).toContain('<w:color w:val="D92D20"/>');
    expect(body).toContain('<w:tbl>');
    expect(body).toContain('Board outside');
    expect(body).toContain('kept as words');
    expect(Object.keys(zip.files).some(f => f.startsWith('word/media/'))).toBe(true);
    expect(await zip.file('word/_rels/document.xml.rels')!.async('string')).toContain('https://nexeagle.com');
    expect(await zip.file('word/numbering.xml')!.async('string')).toContain('decimal');
  });
});
