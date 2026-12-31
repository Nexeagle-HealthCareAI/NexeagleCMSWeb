import { describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { Markdown } from '@tiptap/markdown';

// The same extensions as TiptapEditor. Writers add tables, picture captions and video links on Doctor Dekho; an editor who opens
// such an article here and saves it must not lose them.
const roundTrip = (markdown: string) => {
  const editor = new Editor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Image, TableKit.configure({ table: { resizable: false } }), Markdown],
    content: markdown,
    contentType: 'markdown',
  });
  const out = editor.getMarkdown();
  const html = editor.getHTML();
  editor.destroy();
  return { out, html };
};

describe('Health Wiki editor keeps what writers add on Doctor Dekho', () => {
  it('keeps a table as a table', () => {
    const { out, html } = roundTrip('| Week | Wait |\n| --- | --- |\n| 1 | 42 min |\n');
    expect(html).toContain('<table');
    expect(out).toMatch(/\|\s*Week\s*\|\s*Wait\s*\|/);
    expect(out).toMatch(/\|\s*1\s*\|\s*42 min\s*\|/);
  });

  it('keeps a picture caption and a numbered citation', () => {
    const { out } = roundTrip('![A ward](https://example.org/a.jpg "Ward 3, 2026")\n\nWaits fell [1].\n');
    expect(out).toContain('"Ward 3, 2026"');
    expect(out.replace(/\\/g, '')).toContain('[1]');
  });
});
