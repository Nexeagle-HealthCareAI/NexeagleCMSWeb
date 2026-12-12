import { useEffect, useRef, type ReactNode } from 'react';
import { Check, Minimize2, Pencil } from 'lucide-react';
import { DocIcon } from './DocIcon';
import FilePreview from './FilePreview';
import OfficeFrame from './OfficeFrame';
import { editsInEditor, opensInEditor } from './officeEditor';
import type { DocDetail } from './types';

interface Props {
  doc: DocDetail;
  /** The reader may change documents (docs.edit). */
  canEdit: boolean;
  /** Editing a Word, Excel or PowerPoint file, rather than looking at it. */
  editing: boolean;
  /** The document editor is not available on this server: files show in the CMS's own preview. */
  officeOff: boolean;
  onOfficeUnavailable: (message: string) => void;
  onEdit: () => void;
  onEdited: () => void;
  onClose: () => void;
  /** A page's editor, from the document page, so typing here saves the same way. */
  page?: ReactNode;
}

/**
 * One document filling the screen: slides, a Word file or a spreadsheet in the document editor (to
 * read, or to edit), a PDF or picture at full size, or a page in the page editor. Esc closes it.
 */
export default function DocFullScreen({ doc, canEdit, editing, officeOff, onOfficeUnavailable, onEdit, onEdited, onClose, page }: Props) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const inEditor = doc.kind === 'File' && opensInEditor(doc.name) && !officeOff;
  const mayEdit = canEdit && doc.kind === 'File' && editsInEditor(doc.name) && !officeOff;

  useEffect(() => {
    // Esc reaches here while focus is in the CMS; inside the editor's own frame, Exit does the same.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  return (
    <div className={`dc-full ${editing ? 'is-editing' : ''}`} role="dialog" aria-modal="true" aria-label={`${doc.name}, full screen`}>
      <header className="dc-full-head">
        <DocIcon doc={doc} />
        <h2 className="dc-full-title">{doc.name}</h2>
        <span className="dc-full-chip">Version {doc.versionNumber}</span>
        {editing && <span className="dc-full-note">Changes are kept as you type. They are saved as a new version when everyone editing has closed the file.</span>}
        <div className="dc-full-tools">
          {!editing && mayEdit && <button type="button" className="wk-btn" onClick={onEdit}><Pencil size={16} aria-hidden="true" /> Edit</button>}
          <button ref={closeButton} type="button" className={`wk-btn ${editing ? 'is-primary' : ''}`} onClick={onClose}>
            {editing ? <><Check size={16} aria-hidden="true" /> Done</> : <><Minimize2 size={16} aria-hidden="true" /> Exit full screen</>}
          </button>
        </div>
      </header>
      <div className="dc-full-body">
        {inEditor ? (
          <OfficeFrame key={editing ? 'edit' : 'view'} documentId={doc.documentId} versionNumber={doc.versionNumber}
            edit={editing} onUnavailable={onOfficeUnavailable} onEdited={onEdited} className="is-full" />
        ) : doc.kind === 'Page' ? (
          <div className="dc-full-page">{page}</div>
        ) : (
          <div className="dc-full-file"><FilePreview doc={doc} /></div>
        )}
      </div>
    </div>
  );
}
