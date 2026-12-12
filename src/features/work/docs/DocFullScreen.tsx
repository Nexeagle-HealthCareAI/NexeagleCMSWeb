import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Minimize2, Pencil } from 'lucide-react';
import { DocIcon } from './DocIcon';
import { SheetEditor, WordEditor } from './FileEditors';
import { editsInCms } from './docsMeta';
import FilePreview from './FilePreview';
import type { DocDetail } from './types';

interface Props {
  doc: DocDetail;
  /** The reader may change documents (docs.edit). */
  canEdit: boolean;
  /** Editing a Word or Excel file, rather than looking at it. */
  editing: boolean;
  onEdit: () => void;
  /** A new version was saved from the editor. */
  onSaved: (fresh: DocDetail) => void;
  onClose: () => void;
  /** A page's editor, from the document page, so typing here saves the same way. */
  page?: ReactNode;
}

/**
 * One document filling the screen: a file at full size (slides, Word pages, a spreadsheet, a PDF or
 * picture), a page in the page editor, or a Word or Excel file being edited. Esc closes it, and asks
 * first when there are changes not yet saved.
 */
export default function DocFullScreen({ doc, canEdit, editing, onEdit, onSaved, onClose, page }: Props) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const mayEdit = canEdit && doc.kind === 'File' && editsInCms(doc.name);

  const leave = useCallback(() => {
    if (editing && dirty) { setAsking(true); return; }
    onClose();
  }, [editing, dirty, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leave]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => { document.body.style.overflow = overflow; };
  }, []);

  // The browser asks before leaving the page itself with changes not saved.
  useEffect(() => {
    if (!editing || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [editing, dirty]);

  const word = /\.docx$/i.test(doc.name);

  return (
    <div className={`dc-full ${editing || doc.kind === 'Page' ? 'is-editing' : ''}`} role="dialog" aria-modal="true" aria-label={`${doc.name}, full screen`}>
      <header className="dc-full-head">
        <DocIcon doc={doc} />
        <h2 className="dc-full-title">{doc.name}</h2>
        <span className="dc-full-chip">Version {doc.versionNumber}</span>
        <div className="dc-full-tools">
          {!editing && mayEdit && <button type="button" className="wk-btn" onClick={onEdit}><Pencil size={16} aria-hidden="true" /> Edit</button>}
          <button ref={closeButton} type="button" className="wk-btn" onClick={leave}>
            {editing ? <><Check size={16} aria-hidden="true" /> Done</> : <><Minimize2 size={16} aria-hidden="true" /> Exit full screen</>}
          </button>
        </div>
      </header>
      {asking && (
        <div className="dc-full-ask" role="alertdialog" aria-label="Changes not saved">
          <p>Your changes are not saved yet. Leave without saving them?</p>
          <button type="button" className="wk-btn" onClick={() => setAsking(false)}>Keep editing</button>
          <button type="button" className="wk-btn is-danger" onClick={() => { setAsking(false); onClose(); }}>Leave without saving</button>
        </div>
      )}
      <div className="dc-full-body">
        {editing && mayEdit ? (
          <div className="dc-full-edit">
            {word
              ? <WordEditor doc={doc} onSaved={onSaved} onDirty={setDirty} />
              : <SheetEditor doc={doc} onSaved={onSaved} onDirty={setDirty} />}
          </div>
        ) : doc.kind === 'Page' ? (
          <div className="dc-full-page">{page}</div>
        ) : (
          <div className="dc-full-file"><FilePreview doc={doc} /></div>
        )}
      </div>
    </div>
  );
}
