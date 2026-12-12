import JSZip from 'jszip';
import { columnName } from './sheetReader';

// An Excel file edited in the CMS is saved by changing only the edited cells inside the original file.
// Everything else (formats, colours, column widths, other sheets, charts, merged cells) is the file
// as it was, byte for byte.

const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

/** What was typed, by sheet part and by "row:column" (from 0). */
export type SheetEdits = Record<string, Record<string, string>>;

const xml = (text: string): Document => new DOMParser().parseFromString(text, 'application/xml');
const serialize = (doc: Document) => new XMLSerializer().serializeToString(doc);

/** Plain numbers are stored as numbers, so sums and formulas keep working on them. */
const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;

function directChildren(el: Element, local: string): Element[] {
  return Array.from(el.children).filter(c => c.localName === local);
}

/** The row's number from its r attribute, or its place. */
function rowNumber(row: Element, fallback: number) {
  return Number(row.getAttribute('r')) || fallback;
}

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0].toUpperCase() ?? '';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Writes one cell's new content: a number, a formula, text, or nothing. Its style stays. */
function setCell(doc: Document, cell: Element, value: string) {
  for (const kid of Array.from(cell.children)) if (['v', 'f', 'is'].includes(kid.localName)) cell.removeChild(kid);
  cell.removeAttribute('t');
  const v = value.trim() === '' ? '' : value;
  if (v === '') return;
  if (v.startsWith('=') && v.length > 1) {
    const f = doc.createElementNS(NS_MAIN, 'f');
    f.textContent = v.slice(1);
    cell.appendChild(f);
    return;
  }
  if (NUMBER.test(v.trim())) {
    const n = doc.createElementNS(NS_MAIN, 'v');
    n.textContent = String(Number(v.trim()));
    cell.appendChild(n);
    return;
  }
  cell.setAttribute('t', 'inlineStr');
  const is = doc.createElementNS(NS_MAIN, 'is');
  const t = doc.createElementNS(NS_MAIN, 't');
  t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
  t.textContent = v;
  is.appendChild(t);
  cell.appendChild(is);
}

/** Applies one sheet's edits. Returns whether a formula was added, changed or removed. */
export function patchSheetXml(text: string, edits: Record<string, string>): { text: string; formulas: boolean } {
  const doc = xml(text);
  if (doc.getElementsByTagName('parsererror').length) throw new Error('The sheet could not be read.');
  const data = doc.getElementsByTagNameNS(NS_MAIN, 'sheetData')[0];
  if (!data) throw new Error('The sheet has no cells to change.');
  let formulas = false;

  // Rows by number, in order.
  const rows = new Map<number, Element>();
  directChildren(data, 'row').forEach((row, i) => rows.set(rowNumber(row, i + 1), row));

  const keys = Object.keys(edits).map(k => k.split(':').map(Number) as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [r, c] of keys) {
    const value = edits[`${r}:${c}`];
    const number = r + 1;
    const ref = `${columnName(c)}${number}`;

    let row = rows.get(number);
    if (!row) {
      if (value.trim() === '') continue;
      row = doc.createElementNS(NS_MAIN, 'row');
      row.setAttribute('r', String(number));
      const after = Array.from(rows.keys()).sort((a, b) => a - b).find(n => n > number);
      data.insertBefore(row, after ? rows.get(after)! : null);
      rows.set(number, row);
    }

    const cells = directChildren(row, 'c');
    let cell = cells.find(x => x.getAttribute('r')?.toUpperCase() === ref);
    if (!cell) {
      if (value.trim() === '') continue;
      cell = doc.createElementNS(NS_MAIN, 'c');
      cell.setAttribute('r', ref);
      // The row's own style, if it has one, so a new cell looks like its neighbours.
      if (row.getAttribute('customFormat') === '1' && row.getAttribute('s')) cell.setAttribute('s', row.getAttribute('s')!);
      const next = cells.find(x => columnIndex(x.getAttribute('r') ?? '') > c);
      row.insertBefore(cell, next ?? null);
      // A row that lists its span of columns must include the new one.
      const spans = row.getAttribute('spans');
      if (spans) {
        const [a, b] = spans.split(':').map(Number);
        if (a && b) row.setAttribute('spans', `${Math.min(a, c + 1)}:${Math.max(b, c + 1)}`);
      }
    }
    const fBefore = Array.from(cell.children).some(k => k.localName === 'f');
    if (fBefore && Array.from(cell.children).some(k => k.localName === 'f' && (k.getAttribute('t') === 'shared' || k.getAttribute('t') === 'array'))) {
      throw new Error(`Cell ${ref} shares its formula with other cells. Change it in Excel.`);
    }
    setCell(doc, cell, value);
    if (fBefore || value.trim().startsWith('=')) formulas = true;
  }
  return { text: serialize(doc), formulas };
}

/**
 * The workbook with the edits in it. When formulas changed, Excel is asked to recalculate on opening,
 * and its list of formula cells (calcChain, which it rebuilds itself) is dropped so it cannot point at
 * cells that no longer have one.
 */
export async function saveXlsx(original: ArrayBuffer, edits: SheetEdits): Promise<Blob> {
  const zip = await JSZip.loadAsync(original);
  let formulas = false;
  for (const [path, cells] of Object.entries(edits)) {
    if (!Object.keys(cells).length) continue;
    const file = zip.file(path);
    if (!file) throw new Error('A sheet that was edited is missing from the file.');
    const patched = patchSheetXml(await file.async('string'), cells);
    zip.file(path, patched.text);
    formulas = formulas || patched.formulas;
  }

  if (formulas) {
    const bookPath = 'xl/workbook.xml';
    const bookText = await zip.file(bookPath)?.async('string');
    if (bookText) {
      const book = xml(bookText);
      let calc = book.getElementsByTagNameNS(NS_MAIN, 'calcPr')[0];
      if (!calc) {
        calc = book.createElementNS(NS_MAIN, 'calcPr');
        // calcPr comes after sheets and definedNames; before anything else that follows them.
        const root = book.documentElement;
        const later = Array.from(root.children).find(k => ['oleSize', 'customWorkbookViews', 'pivotCaches', 'smartTagPr', 'smartTagTypes', 'webPublishing', 'fileRecoveryPr', 'webPublishObjects', 'extLst'].includes(k.localName));
        root.insertBefore(calc, later ?? null);
      }
      calc.setAttribute('fullCalcOnLoad', '1');
      zip.file(bookPath, serialize(book));
    }
    if (zip.file('xl/calcChain.xml')) {
      zip.remove('xl/calcChain.xml');
      const rels = await zip.file('xl/_rels/workbook.xml.rels')?.async('string');
      if (rels) zip.file('xl/_rels/workbook.xml.rels', rels.replace(/<Relationship\b[^>]*calcChain[^>]*\/>/g, ''));
      const types = await zip.file('[Content_Types].xml')?.async('string');
      if (types) zip.file('[Content_Types].xml', types.replace(/<Override\b[^>]*calcChain[^>]*\/>/g, ''));
    }
  }

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
