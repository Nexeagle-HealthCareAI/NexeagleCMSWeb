import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

const office = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock('./docsService', () => ({ docsService: { office: office.open } }));

import OfficeFrame from './OfficeFrame';
import { editsInEditor, opensInEditor } from './officeEditor';

type Config = Record<string, unknown> & { events: { onAppReady: () => void; onDocumentStateChange: (e: { data?: boolean }) => void; onError: (e: unknown) => void } };

/** Stands in for ONLYOFFICE's api.js: records what the editor was given. */
function fakeEditor() {
  const made: { holder: string; config: Config }[] = [];
  const destroy = vi.fn();
  window.DocsAPI = {
    DocEditor: vi.fn(function (this: unknown, holder: string, config: Record<string, unknown>) {
      made.push({ holder, config: config as Config });
      return { destroyEditor: destroy };
    }) as unknown as NonNullable<Window['DocsAPI']>['DocEditor'],
  };
  return { made, destroy };
}

afterEach(() => { delete window.DocsAPI; office.open.mockReset(); });

describe('document editor', () => {
  it('knows which files it opens and which it can save back', () => {
    expect(opensInEditor('Pitch.PPTX')).toBe(true);
    expect(opensInEditor('old.ppt')).toBe(true);
    expect(opensInEditor('list.csv')).toBe(false);
    expect(opensInEditor('scan.pdf')).toBe(false);
    expect(editsInEditor('report.docx')).toBe(true);
    expect(editsInEditor('old.doc')).toBe(false);
  });

  it('opens the file with the signed settings from the API, and says when something was changed', async () => {
    const { made, destroy } = fakeEditor();
    office.open.mockResolvedValue({ documentServerUrl: 'http://editor.test', config: { token: 'signed', documentType: 'slide' }, canEdit: true, versionNumber: 3 });
    const edited = vi.fn();
    const view = render(<OfficeFrame documentId="d-1" versionNumber={3} edit onUnavailable={vi.fn()} onEdited={edited} />);

    await waitFor(() => expect(made).toHaveLength(1));
    expect(office.open).toHaveBeenCalledWith('d-1', { edit: true, embedded: false });
    expect(made[0].config.token).toBe('signed');
    expect(document.getElementById(made[0].holder)).not.toBeNull();
    expect(screen.getByText('Opening in the document editor…')).toBeInTheDocument();

    act(() => made[0].config.events.onAppReady());
    await waitFor(() => expect(screen.queryByText('Opening in the document editor…')).toBeNull());
    made[0].config.events.onDocumentStateChange({ data: true });
    made[0].config.events.onDocumentStateChange({ data: true });
    expect(edited).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(destroy).toHaveBeenCalled();
  });

  it('hands back to the CMS preview when the editor is not set up', async () => {
    office.open.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 503, data: { message: 'The document editor is not set up on this server yet.' } } }));
    const unavailable = vi.fn();
    render(<OfficeFrame documentId="d-1" versionNumber={1} onUnavailable={unavailable} />);
    await waitFor(() => expect(unavailable).toHaveBeenCalledWith('The document editor is not set up on this server yet.'));
  });

  it('shows why when the API refuses the file', async () => {
    office.open.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 403, data: { message: 'You cannot change documents.' } } }));
    const unavailable = vi.fn();
    render(<OfficeFrame documentId="d-1" versionNumber={1} edit onUnavailable={unavailable} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('You cannot change documents.');
    expect(unavailable).not.toHaveBeenCalled();
  });
});
