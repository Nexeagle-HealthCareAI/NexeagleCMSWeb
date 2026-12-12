import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, Packer, Paragraph,
  ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
  type IParagraphOptions, type ParagraphChild,
} from 'docx';

// A Word file edited in the CMS is written back as .docx from the page editor's content (TipTap JSON):
// headings, text styles, colours, lists, tables, pictures, quotes and boxes. What the page editor
// cannot hold (page size, margins, headers and footers, tracked changes) is not in the result; the
// person is told so before they edit.

export interface JNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: JNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
}

type Block = Paragraph | Table;

/** Widest a picture may be: the text width of an A4 page with Word's usual margins, in pixels. */
const MAX_IMAGE_PX = 600;

const ALIGN: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED,
};
const HEADING = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3];
const CALLOUT_FILL: Record<string, string> = { note: 'EFF8FF', tip: 'ECFDF3', warning: 'FFFAEB', important: 'FEF3F2' };

/** "#1570EF" or "rgb(21, 112, 239)" as Word's "1570EF"; anything else is left out. */
export function hexColour(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const v = value.trim();
  const hex = /^#?([0-9a-f]{6})$/i.exec(v);
  if (hex) return hex[1].toUpperCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v);
  if (short) return (short[1] + short[1] + short[2] + short[2] + short[3] + short[3]).toUpperCase();
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(v);
  if (rgb) return rgb.slice(1, 4).map(n => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('').toUpperCase();
  return undefined;
}

/** A picture's type and size, read from its first bytes (PNG, JPEG, GIF, BMP). */
export function imageInfo(bytes: Uint8Array): { type: 'png' | 'jpg' | 'gif' | 'bmp'; width: number; height: number } | null {
  const at = (i: number) => bytes[i] ?? 0;
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) {
    return { type: 'png', width: (at(16) << 24 | at(17) << 16 | at(18) << 8 | at(19)) >>> 0, height: (at(20) << 24 | at(21) << 16 | at(22) << 8 | at(23)) >>> 0 };
  }
  if (at(0) === 0x47 && at(1) === 0x49 && at(2) === 0x46) return { type: 'gif', width: at(6) | at(7) << 8, height: at(8) | at(9) << 8 };
  if (at(0) === 0x42 && at(1) === 0x4d) return { type: 'bmp', width: at(18) | at(19) << 8, height: Math.abs((at(22) | at(23) << 8 | at(24) << 16 | at(25) << 24) >> 0) };
  if (at(0) === 0xff && at(1) === 0xd8) {
    // Walk the JPEG markers to the frame header, which holds the size.
    let i = 2;
    while (i + 9 < bytes.length) {
      if (at(i) !== 0xff) { i++; continue; }
      const marker = at(i + 1);
      const length = at(i + 2) << 8 | at(i + 3);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { type: 'jpg', height: at(i + 5) << 8 | at(i + 6), width: at(i + 7) << 8 | at(i + 8) };
      }
      i += 2 + length;
    }
  }
  return null;
}

function dataUrlBytes(src: string): Uint8Array | null {
  const m = /^data:[^;,]+;base64,(.*)$/i.exec(src);
  if (!m) return null;
  try {
    const raw = atob(m[1]);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function imageRun(node: JNode): ImageRun | null {
  const bytes = dataUrlBytes(String(node.attrs?.src ?? ''));
  const info = bytes && imageInfo(bytes);
  if (!bytes || !info || !info.width || !info.height) return null;
  const wanted = Number(node.attrs?.width) || info.width;
  const width = Math.min(MAX_IMAGE_PX, wanted);
  const height = Math.round(info.height * (width / info.width));
  const alt = String(node.attrs?.alt ?? '');
  return new ImageRun({ type: info.type, data: bytes, transformation: { width, height }, altText: alt ? { name: alt, title: alt, description: alt } : undefined });
}

/** The runs of text, links and pictures inside one paragraph. */
function inline(nodes: JNode[] | undefined, extra: { code?: boolean } = {}): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  for (const n of nodes ?? []) {
    if (n.type === 'hardBreak') { out.push(new TextRun({ text: '', break: 1 })); continue; }
    if (n.type === 'image') { const img = imageRun(n); if (img) out.push(img); continue; }
    if (n.type !== 'text' || !n.text) continue;
    const marks = n.marks ?? [];
    const has = (t: string) => marks.some(m => m.type === t);
    const style = marks.find(m => m.type === 'textStyle')?.attrs;
    const highlight = marks.find(m => m.type === 'highlight')?.attrs;
    const link = marks.find(m => m.type === 'link')?.attrs?.href;
    const code = extra.code || has('code');
    const fill = has('highlight') ? (hexColour(highlight?.color) ?? 'FEF08A') : code ? 'F2F4F7' : undefined;
    const run = new TextRun({
      text: n.text,
      bold: has('bold') || undefined,
      italics: has('italic') || undefined,
      underline: has('underline') || link ? {} : undefined,
      strike: has('strike') || undefined,
      color: link ? '1570EF' : hexColour(style?.color),
      font: code ? 'Consolas' : undefined,
      shading: fill ? { type: ShadingType.CLEAR, color: 'auto', fill } : undefined,
    });
    // Only web and mail addresses become links; anything else stays plain text.
    out.push(typeof link === 'string' && /^(https?:|mailto:)/i.test(link) ? new ExternalHyperlink({ link, children: [run] }) : run);
  }
  return out;
}

class Writer {
  /** Each numbered list restarts at 1, so each gets its own numbering. */
  numbered: string[] = [];

  blocks(nodes: JNode[] | undefined, ctx: { level?: number; indent?: number; fill?: string } = {}): Block[] {
    const out: Block[] = [];
    for (const n of nodes ?? []) out.push(...this.block(n, ctx));
    return out;
  }

  private para(n: JNode, options: IParagraphOptions, ctx: { indent?: number; fill?: string }): Paragraph {
    return new Paragraph({
      alignment: ALIGN[String(n.attrs?.textAlign ?? '')],
      indent: ctx.indent ? { left: ctx.indent } : undefined,
      shading: ctx.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: ctx.fill } : undefined,
      ...options,
    });
  }

  private block(n: JNode, ctx: { level?: number; indent?: number; fill?: string }): Block[] {
    switch (n.type) {
      case 'paragraph':
        return [this.para(n, { children: inline(n.content) }, ctx)];
      case 'heading':
        return [this.para(n, { heading: HEADING[Math.min(3, Math.max(1, Number(n.attrs?.level) || 1))], children: inline(n.content) }, ctx)];
      case 'bulletList':
      case 'orderedList':
      case 'taskList':
        return this.list(n, ctx);
      case 'blockquote':
        return this.blocks(n.content, { ...ctx, indent: (ctx.indent ?? 0) + 567 }).map(b => b);
      case 'callout':
        return this.blocks(n.content, { ...ctx, fill: CALLOUT_FILL[String(n.attrs?.tone ?? 'note')] ?? CALLOUT_FILL.note });
      case 'codeBlock': {
        const lines = (n.content ?? []).map(c => c.text ?? '').join('').split('\n');
        return lines.map(line => this.para(n, { children: inline([{ type: 'text', text: line || ' ' }], { code: true }) }, { ...ctx, fill: 'F2F4F7' }));
      }
      case 'horizontalRule':
        return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'D0D5DD', space: 1 } } })];
      case 'image': {
        const img = imageRun(n);
        return img ? [new Paragraph({ children: [img] })] : [];
      }
      case 'table':
        return [this.table(n)];
      default: {
        // Anything unexpected keeps its words: text directly inside it becomes a paragraph.
        if (!n.content) return n.type === 'text' && n.text ? [this.para(n, { children: inline([n]) }, ctx)] : [];
        const isInline = (c: JNode) => c.type === 'text' || c.type === 'hardBreak';
        return n.content.every(isInline) ? [this.para(n, { children: inline(n.content) }, ctx)] : this.blocks(n.content, ctx);
      }
    }
  }

  private list(n: JNode, ctx: { level?: number; indent?: number; fill?: string }): Block[] {
    const level = ctx.level ?? 0;
    const ordered = n.type === 'orderedList';
    let reference = '';
    if (ordered) { reference = `numbered-${this.numbered.length + 1}`; this.numbered.push(reference); }
    const out: Block[] = [];
    for (const item of n.content ?? []) {
      const task = item.type === 'taskItem';
      let first = true;
      for (const child of item.content ?? []) {
        if (child.type === 'bulletList' || child.type === 'orderedList' || child.type === 'taskList') {
          out.push(...this.list(child, { ...ctx, level: Math.min(level + 1, 8) }));
          continue;
        }
        if (child.type !== 'paragraph' && child.type !== 'heading') { out.push(...this.block(child, ctx)); continue; }
        const runs = inline(child.content);
        if (task && first) runs.unshift(new TextRun({ text: item.attrs?.checked ? '☑ ' : '☐ ' }));
        const options: IParagraphOptions = first
          ? (ordered ? { numbering: { reference, level }, children: runs } : task ? { indent: { left: 360 * (level + 1) }, children: runs } : { bullet: { level }, children: runs })
          : { indent: { left: 720 * (level + 1) }, children: runs };
        out.push(this.para(child, options, ctx));
        first = false;
      }
    }
    return out;
  }

  private table(n: JNode): Table {
    const rows = (n.content ?? []).filter(r => r.type === 'tableRow').map(row => new TableRow({
      children: (row.content ?? []).map(cell => {
        const header = cell.type === 'tableHeader';
        const kids = this.blocks(cell.content);
        return new TableCell({
          columnSpan: Number(cell.attrs?.colspan) > 1 ? Number(cell.attrs?.colspan) : undefined,
          rowSpan: Number(cell.attrs?.rowspan) > 1 ? Number(cell.attrs?.rowspan) : undefined,
          shading: header ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F4F7' } : undefined,
          // A cell must hold at least one paragraph.
          children: kids.length ? kids : [new Paragraph({})],
        });
      }),
    }));
    return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.length ? rows : [new TableRow({ children: [new TableCell({ children: [new Paragraph({})] })] })] });
  }
}

/** The page editor's content (its JSON) as a Word document. */
export function buildDocx(content: JNode): Document {
  const writer = new Writer();
  const children = writer.blocks(content.content);
  return new Document({
    creator: 'NexEagle CMS',
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    numbering: {
      config: writer.numbered.map(reference => ({
        reference,
        levels: Array.from({ length: 9 }, (_, level) => ({
          level,
          format: [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][level % 3],
          text: `%${level + 1}.`,
          alignment: AlignmentType.START,
          style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
        })),
      })),
    },
    sections: [{ children: children.length ? children : [new Paragraph({})] }],
  });
}

export async function docxBlob(content: JNode): Promise<Blob> {
  return Packer.toBlob(buildDocx(content));
}
