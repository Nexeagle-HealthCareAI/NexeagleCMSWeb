// Word (.docx) and PowerPoint (.pptx) files drawn in the browser, with nothing sent anywhere.
//
// The libraries draw into the page itself, so they draw into a hidden box here, and what they drew
// is moved, as plain HTML, into a frame that may not run scripts (FilePreview). Pictures arrive
// inside the HTML as data, and charts as drawings (SVG), so the frame needs nothing from outside.
// Both libraries are loaded only when such a file is first opened.

/** Text kept inside a frame's page. */
const page = (style: string, body: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${style}</style></head><body>${body}</body></html>`;

/** A box the libraries can draw into: in the page (they measure), but out of sight. */
function hiddenBox(width: number): HTMLDivElement {
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;visibility:hidden;pointer-events:none;`;
  document.body.appendChild(box);
  return box;
}

/** Event handlers and scripts never survive the move, whatever a file contained. */
function scrub(root: HTMLElement) {
  root.querySelectorAll('script, iframe, object, embed').forEach(el => el.remove());
  root.querySelectorAll('*').forEach(el => {
    for (const attr of Array.from(el.attributes)) {
      const value = attr.value.trim().toLowerCase();
      if (attr.name.toLowerCase().startsWith('on') || ((attr.name === 'href' || attr.name === 'src') && value.startsWith('javascript:'))) el.removeAttribute(attr.name);
    }
  });
}

/** The slides of a .pptx, one under another, each `width` pixels wide. */
export async function pptxPage(data: ArrayBuffer, width: number): Promise<string> {
  const { init } = await import('pptx-preview');
  const box = hiddenBox(width);
  try {
    const previewer = init(box, { width, mode: 'list' });
    await previewer.preview(data);
    scrub(box);
    // The library paints a black backdrop for a single slide; in a list the page's own grey reads better.
    const wrapper = box.querySelector<HTMLElement>('.pptx-preview-wrapper');
    if (wrapper) { wrapper.style.background = 'transparent'; wrapper.style.height = 'auto'; wrapper.style.overflow = 'visible'; }
    const html = box.innerHTML;
    try { previewer.destroy(); } catch { /* already gone */ }
    if (!box.querySelector('.pptx-preview-slide-wrapper, .pptx-preview-wrapper > *')) throw new Error('No slides were drawn.');
    return page(
      'html,body{margin:0;background:#E4E7EC}body{padding:16px 0}.pptx-preview-slide-wrapper{margin:0 auto 16px!important;box-shadow:0 1px 3px rgba(16,24,40,.18)}',
      html,
    );
  } finally {
    box.remove();
  }
}

/** A .docx as pages, close to how Word lays it out: fonts, tables, headers and footers, page breaks. */
export async function docxPage(data: ArrayBuffer): Promise<string> {
  const { renderAsync } = await import('docx-preview');
  const box = hiddenBox(900);
  const styles = document.createElement('div');
  box.appendChild(styles);
  const body = document.createElement('div');
  box.appendChild(body);
  try {
    await renderAsync(data, body, styles, {
      inWrapper: true,
      breakPages: true,
      ignoreLastRenderedPageBreak: true,
      renderHeaders: true,
      renderFooters: true,
      renderFootnotes: true,
      renderEndnotes: true,
      useBase64URL: true,
      experimental: false,
    });
    scrub(box);
    if (!body.querySelector('section')) throw new Error('No pages were drawn.');
    const css = Array.from(styles.querySelectorAll('style')).map(s => s.textContent || '').join('\n');
    return page(`html,body{margin:0;background:#E4E7EC}${css}.docx-wrapper{background:#E4E7EC!important;padding:24px 12px!important}.docx-wrapper>section.docx{margin-bottom:24px!important}`, body.innerHTML);
  } finally {
    box.remove();
  }
}
