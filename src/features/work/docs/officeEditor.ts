// The document editor (ONLYOFFICE Docs) runs on its own server. Its script, api.js, is loaded from
// there the first time a Word, Excel or PowerPoint file is opened; the page's security policy allows
// that one address (index.html, vite.config.ts).

export interface OfficeDocEditor {
  destroyEditor: () => void;
}

interface OfficeApi {
  DocEditor: new (holderId: string, config: Record<string, unknown>) => OfficeDocEditor;
}

declare global {
  interface Window {
    DocsAPI?: OfficeApi;
  }
}

/** Files the editor opens. CSV keeps the CMS's own table, which shows it faithfully. */
const OPENS = ['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'];
/** Files it can save back in the same format. The older .doc, .xls and .ppt are view only. */
const EDITS = ['.docx', '.xlsx', '.pptx'];

const endingOf = (name: string) => {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot).toLowerCase();
};

export const opensInEditor = (name: string) => OPENS.includes(endingOf(name));
export const editsInEditor = (name: string) => EDITS.includes(endingOf(name));

const LOAD_TIMEOUT_MS = 20_000;
const loading = new Map<string, Promise<OfficeApi>>();

/** Loads api.js from the editor's server once per page. Fails when the server cannot be reached. */
export function loadEditorApi(serverUrl: string): Promise<OfficeApi> {
  if (window.DocsAPI) return Promise.resolve(window.DocsAPI);
  const src = `${serverUrl.replace(/\/+$/, '')}/web-apps/apps/api/documents/api.js`;
  const known = loading.get(src);
  if (known) return known;

  const promise = new Promise<OfficeApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    const timer = window.setTimeout(() => done(new Error('timeout')), LOAD_TIMEOUT_MS);
    function done(error?: Error) {
      window.clearTimeout(timer);
      if (!error && window.DocsAPI) { resolve(window.DocsAPI); return; }
      // Let the next attempt try again rather than keep a failure for the rest of the session.
      loading.delete(src);
      script.remove();
      reject(error || new Error('The editor script loaded but did not start.'));
    }
    script.onload = () => done();
    script.onerror = () => done(new Error('unreachable'));
    document.head.appendChild(script);
  });
  loading.set(src, promise);
  return promise;
}
