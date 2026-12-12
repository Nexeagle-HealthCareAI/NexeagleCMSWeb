import { useCallback, useEffect, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage } from '../services/workService';
import { docsService } from './docsService';
import PageEditor from './PageEditor';
import { columnName, MAX_COLUMNS, MAX_ROWS, type Sheet } from './sheetReader';
import type { DocDetail } from './types';
import type { SheetEdits } from './xlsxWriter';

// Word and Excel files edited in the CMS. Both save the result as the document's next version, never
// over a version someone else saved while this one was open (the API answers 409).

interface EditorProps {
  doc: DocDetail;
  onSaved: (fresh: DocDetail) => void;
  /** Whether there are changes not yet saved, so leaving can ask first. */
  onDirty: (dirty: boolean) => void;
}

function SaveBar({ note, dirty, saving, onSave }: { note: string; dirty: boolean; saving: boolean; onSave: () => void }) {
  return (
    <div className="dc-edit-bar">
      <p className="dc-edit-note">{note}</p>
      <span className="dc-save" role="status">{saving ? 'Saving…' : dirty ? 'Not saved yet' : 'No changes'}</span>
      <button type="button" className="wk-btn is-primary" disabled={!dirty || saving} onClick={onSave}>
        <Save size={16} aria-hidden="true" /> Save as new version
      </button>
    </div>
  );
}

/** False once the editor has closed, so a save finishing late changes nothing on screen. */
function useMounted() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  return mounted;
}

async function saveVersion(doc: DocDetail, blob: Blob, onSaved: (fresh: DocDetail) => void): Promise<boolean> {
  try {
    const fresh = await docsService.saveFile(doc.documentId, blob, doc.versionNumber);
    toast.success(`Saved as version ${fresh.versionNumber}`);
    onSaved(fresh);
    return true;
  } catch (e) {
    toast.error(errorMessage(e, 'Could not save the file.'));
    return false;
  }
}

/** A Word file in the page editor: text, headings, lists, tables and pictures. */
export function WordEditor({ doc, onSaved, onDirty }: EditorProps) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const latest = useRef<string | null>(null);
  const mounted = useMounted();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const blob = await docsService.file(doc.documentId);
        const mammoth = await import('mammoth/mammoth.browser');
        // Word's Title and Subtitle styles become headings, so they stay headings when saved again.
        const result = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() }, {
          styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"],
        });
        if (alive) setHtml(result.value || '<p></p>');
      } catch (e) {
        if (alive) setError(errorMessage(e, 'This Word file could not be opened for editing.'));
      }
    })();
    return () => { alive = false; };
    // Opened once per document: after a save here the editor already shows what was saved, so the new
    // version is not loaded again (which would briefly show the old text or values).
  }, [doc.documentId]);

  const onChange = useCallback((content: string) => {
    latest.current = content;
    setDirty(true);
    onDirty(true);
  }, [onDirty]);

  const save = async () => {
    if (!latest.current) return;
    setSaving(true);
    try {
      const { docxBlob } = await import('./docxWriter');
      const blob = await docxBlob(JSON.parse(latest.current));
      if (await saveVersion(doc, blob, onSaved) && mounted.current) { setDirty(false); onDirty(false); }
    } catch (e) {
      toast.error(errorMessage(e, 'Could not make the Word file.'));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  if (error) return <p className="wk-error dc-edit-msg" role="alert">{error}</p>;
  if (html === null) return <p className="wk-muted dc-edit-msg">Opening {doc.name} for editing…</p>;
  return (
    <div className="dc-edit is-word">
      <SaveBar dirty={dirty} saving={saving} onSave={() => void save()}
        note="You are editing the text of this Word file. Headings, lists, tables and pictures are kept; page size, margins, headers, footers and tracked changes are not. Earlier versions stay in Versions." />
      <div className="dc-edit-page"><PageEditor initialContent={html} editable allowImages onChange={onChange} /></div>
    </div>
  );
}

/** An Excel file as a grid: numbers, text and formulas can be changed; everything else stays as it was. */
export function SheetEditor({ doc, onSaved, onDirty }: EditorProps) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [error, setError] = useState('');
  const [at, setAt] = useState(0);
  const [edits, setEdits] = useState<SheetEdits>({});
  const [active, setActive] = useState<{ r: number; c: number } | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const original = useRef<ArrayBuffer | null>(null);
  const mounted = useMounted();
  const dirty = Object.values(edits).some(e => Object.keys(e).length > 0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const blob = await docsService.file(doc.documentId);
        const data = await blob.arrayBuffer();
        const { readXlsx } = await import('./xlsxReader');
        const read = await readXlsx(data.slice(0));
        if (!alive) return;
        original.current = data;
        setSheets(read);
        setEdits({});
      } catch (e) {
        if (alive) setError(errorMessage(e, 'This spreadsheet could not be opened for editing.'));
      }
    })();
    return () => { alive = false; };
    // Opened once per document: after a save here the editor already shows what was saved, so the new
    // version is not loaded again (which would briefly show the old text or values).
  }, [doc.documentId]);

  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);

  if (error) return <p className="wk-error dc-edit-msg" role="alert">{error}</p>;
  if (!sheets) return <p className="wk-muted dc-edit-msg">Opening {doc.name} for editing…</p>;

  const sheet = sheets[Math.min(at, sheets.length - 1)];
  const path = sheet.path ?? '';
  // Room to add to the sheet: a few empty rows and columns past what is filled.
  const rowCount = Math.min(MAX_ROWS, sheet.rows.length + 20);
  const colCount = Math.min(MAX_COLUMNS, Math.max(sheet.columns, 1) + 5);
  const key = (r: number, c: number) => `${r}:${c}`;
  const shown = (r: number, c: number) => edits[path]?.[key(r, c)] ?? sheet.rows[r]?.[c] ?? '';
  /** What the cell holds before any edit: its formula if it has one, else what it shows. */
  const source = (r: number, c: number) => sheet.formulas?.[key(r, c)] ?? sheet.rows[r]?.[c] ?? '';

  const open = (r: number, c: number) => {
    if (!path || sheet.locked?.[key(r, c)]) return;
    setActive({ r, c });
    setDraft(edits[path]?.[key(r, c)] ?? source(r, c));
  };

  const commit = (move?: 'down' | 'right' | 'up' | 'left') => {
    if (!active) return;
    const { r, c } = active;
    const k = key(r, c);
    setEdits(prev => {
      const mine = { ...(prev[path] ?? {}) };
      if (draft === source(r, c)) delete mine[k];
      else mine[k] = draft;
      return { ...prev, [path]: mine };
    });
    setActive(null);
    if (move) {
      const next = move === 'down' ? [r + 1, c] : move === 'up' ? [r - 1, c] : move === 'right' ? [r, c + 1] : [r, c - 1];
      if (next[0] >= 0 && next[1] >= 0 && next[0] < rowCount && next[1] < colCount) open(next[0], next[1]);
    }
  };

  const save = async () => {
    if (!original.current) return;
    setSaving(true);
    try {
      const { saveXlsx } = await import('./xlsxWriter');
      const { readXlsx } = await import('./xlsxReader');
      const blob = await saveXlsx(original.current.slice(0), edits);
      // Read the new file before sending it, so the grid can switch to it the moment the save succeeds.
      const saved = await blob.arrayBuffer();
      const read = await readXlsx(saved.slice(0));
      if (await saveVersion(doc, blob, onSaved) && mounted.current) {
        original.current = saved;
        setSheets(read);
        setEdits({});
      }
    } catch (e) {
      toast.error(errorMessage(e, 'Could not make the Excel file.'));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  return (
    <div className="dc-edit is-sheet">
      <SaveBar dirty={dirty} saving={saving} onSave={() => void save()}
        note="Click a cell to change it; Enter or Tab moves on. Type = to start a formula. Only the cells you change are changed; formats, colours, charts and other sheets stay as they are." />
      {sheets.length > 1 && (
        <div className="dc-sheet-tabs" role="tablist" aria-label="Sheets">
          {sheets.map((s, i) => (
            <button key={`${s.name}-${i}`} type="button" role="tab" aria-selected={i === at} className={i === at ? 'is-on' : ''} onClick={() => { commit(); setAt(i); }}>
              {s.name}{s.hidden && <span className="wk-muted"> (hidden)</span>}
            </button>
          ))}
        </div>
      )}
      {!path ? (
        <p className="wk-muted dc-edit-msg">This sheet cannot be edited here.</p>
      ) : (
        <div className="dc-sheet-scroll is-edit" role="region" aria-label={`Sheet ${sheet.name}, editing`}>
          <table className="dc-sheet is-edit">
            <thead>
              <tr><th aria-label="Row" />{Array.from({ length: colCount }, (_, c) => <th key={c} scope="col">{columnName(c)}</th>)}</tr>
            </thead>
            <tbody>
              {Array.from({ length: rowCount }, (_, r) => (
                <tr key={r}>
                  <th scope="row">{r + 1}</th>
                  {Array.from({ length: colCount }, (_, c) => {
                    const k = key(r, c);
                    const locked = !!sheet.locked?.[k];
                    const changed = edits[path]?.[k] !== undefined;
                    if (active && active.r === r && active.c === c) {
                      return (
                        <td key={c} className="is-active">
                          <input autoFocus aria-label={`Cell ${columnName(c)}${r + 1}`} value={draft} onChange={e => setDraft(e.target.value)}
                            onBlur={() => commit()}
                            onKeyDown={e => {
                              if (e.key === 'Enter') { e.preventDefault(); commit(e.shiftKey ? 'up' : 'down'); }
                              else if (e.key === 'Tab') { e.preventDefault(); commit(e.shiftKey ? 'left' : 'right'); }
                              else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setActive(null); }
                            }} />
                        </td>
                      );
                    }
                    const v = shown(r, c);
                    return (
                      <td key={c} className={[changed ? 'is-changed' : '', locked ? 'is-locked' : '', /^[-+]?[\d.,₹$%]+$/.test(v) ? 'is-num' : ''].filter(Boolean).join(' ') || undefined}
                        title={locked ? 'This formula is shared with other cells. Change it in Excel.' : sheet.formulas?.[k]}
                        tabIndex={locked ? undefined : 0}
                        aria-label={`Cell ${columnName(c)}${r + 1}${v ? `: ${v}` : ''}`}
                        onClick={() => open(r, c)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); open(r, c); } }}>
                        {v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sheet.truncated && <p className="wk-muted dc-edit-msg">Only the first {MAX_ROWS.toLocaleString('en-IN')} rows and {MAX_COLUMNS} columns can be edited here. The rest of the sheet is kept as it is.</p>}
    </div>
  );
}
