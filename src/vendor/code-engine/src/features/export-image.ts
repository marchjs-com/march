// The selected lines (or the whole text, up to 400 lines) as a picture: an SVG with the theme's
// colours and font, line numbers and a rounded card; PNG is drawn from it (2× for sharp text).
// The PNG is also put on the clipboard when the browser allows it.

import type { Editor } from '../editor.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c] ?? c);

export function codeToSvg(ed: Editor): { svg: string, width: number, height: number } {
  const doc = ed.doc, m = ed.mainRange;
  let a = doc.lineAt(Math.min(m.anchor, m.head)), b = doc.lineAt(Math.max(m.anchor, m.head));
  if (a === b && m.anchor === m.head) { a = 0; b = doc.lineCount - 1; }
  b = Math.min(b, a + 399);
  while (b > a && !doc.line(b).trim()) b--;
  const cs = getComputedStyle(ed.host), probe = document.createElement('span');
  ed.els.measure.append(probe);
  const colors = new Map<string, string>();
  const color = (c: string) => {
    let v = colors.get(c);
    if (v === undefined) { probe.className = c ? 'ce-tok-' + c : ''; v = getComputedStyle(probe).color; colors.set(c, v); }
    return v;
  };
  const tab = ' '.repeat(ed.options.tabSize), fs = parseFloat(cs.fontSize) || 14, lh = ed.layout.lineHeight, cw = ed.measurer.cell('');
  const lines: string[] = [];
  let maxCols = 0;
  for (let i = a; i <= b; i++) {
    const text = doc.line(i), spans: string[] = [];
    let col = 0;
    const push = (s: string, c: string) => { if (!s) return; const t = s.replace(/\t/g, tab); spans.push(`<tspan fill="${color(c)}"${c === 'c' ? ' font-style="italic"' : ''}>${esc(t)}</tspan>`); col += t.length; };
    let at = 0;
    for (const t of ed.hl.tokens(i).tokens) { push(text.slice(at, t.from), ''); push(text.slice(t.from, t.to), t.c); at = t.to; }
    push(text.slice(at), '');
    maxCols = Math.max(maxCols, col);
    lines.push(spans.join(''));
  }
  probe.remove();
  const pad = 20, numW = String(b + 1).length * cw + 16, width = Math.ceil(pad * 2 + numW + maxCols * cw), height = Math.ceil(pad * 2 + lines.length * lh);
  const bg = cs.backgroundColor || '#fff', fg = cs.color, family = cs.fontFamily.replace(/"/g, "'");
  const rows = lines.map((l, k) => {
    const y = pad + k * lh + lh * 0.72;
    return `<text x="${pad + numW - 12}" y="${y}" text-anchor="end" fill="${fg}" fill-opacity="0.35">${a + k + 1}</text><text x="${pad + numW}" y="${y}" xml:space="preserve">${l}</text>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${family}" font-size="${fs}">`
    + `<rect width="100%" height="100%" rx="12" fill="${bg}"/>${rows}</svg>`;
  return { svg, width, height };
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportSvg(ed: Editor): boolean {
  const { svg } = codeToSvg(ed);
  download(new Blob([svg], { type: 'image/svg+xml' }), 'kod.svg');
  return true;
}
export function exportPng(ed: Editor): boolean {
  const { svg, width, height } = codeToSvg(ed), scale = 2;
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = width * scale; cv.height = height * scale;
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.scale(scale, scale);
    g.drawImage(img, 0, 0);
    cv.toBlob((blob) => {
      if (!blob) return;
      download(blob, 'kod.png');
      // Also on the clipboard, to paste into a chat or a document.
      const CI = (window as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
      if (CI && navigator.clipboard?.write) navigator.clipboard.write([new CI({ 'image/png': blob })]).then(() => ed.toast(ed.phrases.imageCopied), () => {});
    }, 'image/png');
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return true;
}
