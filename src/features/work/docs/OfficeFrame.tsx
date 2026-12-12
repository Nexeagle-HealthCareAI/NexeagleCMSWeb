import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../services/workService';
import { docsService } from './docsService';
import { loadEditorApi, type OfficeDocEditor } from './officeEditor';

interface Props {
  documentId: string;
  /** A new version opens the editor again, on the new file. */
  versionNumber: number;
  edit?: boolean;
  /** The small preview inside the document page (no toolbar). */
  embedded?: boolean;
  /** The editor is not set up on this server, or cannot be reached: the caller shows its own preview. */
  onUnavailable: (message: string) => void;
  /** The person changed something. The new version is saved once everyone editing has closed the file. */
  onEdited?: () => void;
  className?: string;
}

let holderSeq = 0;

/**
 * A Word, Excel or PowerPoint file in the document editor (ONLYOFFICE). The API signs the editor's
 * settings, so what may be done here (view or edit, download, print) is decided there, not in the page.
 */
export default function OfficeFrame({ documentId, versionNumber, edit = false, embedded = false, onUnavailable, onEdited, className }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');
  // Kept in refs so a parent re-rendering does not tear the editor down and open it again.
  const unavailable = useRef(onUnavailable);
  const edited = useRef(onEdited);
  unavailable.current = onUnavailable;
  edited.current = onEdited;

  useEffect(() => {
    let alive = true;
    let editor: OfficeDocEditor | null = null;
    const box = host.current;
    setState('loading');
    setMessage('');

    (async () => {
      let open;
      try {
        open = await docsService.office(documentId, { edit, embedded });
      } catch (e) {
        if (!alive) return;
        const status = (e as { response?: { status?: number } })?.response?.status;
        if (status === 503) unavailable.current(errorMessage(e, 'The document editor is not set up on this server yet.'));
        else { setState('error'); setMessage(errorMessage(e, 'Could not open this file in the editor.')); }
        return;
      }
      let docsApi;
      try {
        docsApi = await loadEditorApi(open.documentServerUrl);
      } catch {
        if (alive) unavailable.current('The document editor could not be reached.');
        return;
      }
      if (!alive || !box) return;

      // The editor replaces the element it is given with its own frame, so it gets a fresh element
      // that React does not manage.
      box.innerHTML = '';
      const holder = document.createElement('div');
      holder.id = `dc-office-${++holderSeq}`;
      box.appendChild(holder);
      let reported = false;
      try {
        editor = new docsApi.DocEditor(holder.id, {
          ...open.config,
          width: '100%',
          height: '100%',
          events: {
            onAppReady: () => { if (alive) setState('ready'); },
            onDocumentStateChange: (event: { data?: boolean }) => {
              if (event?.data && !reported) { reported = true; edited.current?.(); }
            },
            onError: (event: { data?: { errorDescription?: string } }) => {
              if (!alive) return;
              setState('error');
              setMessage(event?.data?.errorDescription || 'The editor could not open this file.');
            },
          },
        });
      } catch {
        if (alive) unavailable.current('The document editor could not start.');
      }
    })();

    return () => {
      alive = false;
      try { editor?.destroyEditor(); } catch { /* already gone */ }
      if (box) box.innerHTML = '';
    };
  }, [documentId, versionNumber, edit, embedded]);

  return (
    <div className={`dc-office ${className || ''}`} aria-busy={state === 'loading'}>
      {state === 'loading' && <p className="wk-muted dc-office-note">Opening in the document editor…</p>}
      {state === 'error' && <p className="wk-error dc-office-note" role="alert">{message}</p>}
      <div ref={host} className="dc-office-host" />
    </div>
  );
}
