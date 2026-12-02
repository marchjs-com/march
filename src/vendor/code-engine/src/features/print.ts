// Printing (and "Save as PDF" in the print dialog): the selected lines or the whole text with the
// theme's syntax colours on white, line numbers, long lines wrapped, a title with the document's
// name and the date. Printed from a hidden frame, so the page itself is not disturbed.

import type { Editor } from '../editor.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }) as Record<string, string>)[c] ?? c);

/** Token colours for paper when the editor's theme is dark. */
const LIGHT: Record<string, string> = { c: '#6a737d', s: '#0a7d34', k: '#a626a4', n: '#b35900', t: '#22863a', a: '#6f42c1', f: '#005cc5', y: '#b08800', p: '#005cc5', r: '#d73a49' };
/** @param rgb "rgb(r, g, b)" */
function isDark(rgb: string) {
  const m = /(\d+)\D+(\d+)\D+(\d+)/.exec(rgb);
  return !!m && (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 128;
}

/** Print document for the editor's text. */
export function printHtml(ed: Editor, o: { title?: string, maxLines?: number } = {}) {
  const doc = ed.doc, m = ed.mainRange;
  let a = doc.lineAt(Math.min(m.anchor, m.head)), b = doc.lineAt(Math.max(m.anchor, m.head));
  if (a === b) { a = 0; b = doc.lineCount - 1; }
  b = Math.min(b, a + (o.maxLines ?? 50000) - 1);
  // The theme's colours when it is light; a light palette when the editor is dark (paper is white).
  let bgEl: Element | null = ed.host, bg = '';
  while (bgEl && (!(bg = getComputedStyle(bgEl).backgroundColor) || /rgba\([^)]*,\s*0\)|transparent/.test(bg))) bgEl = bgEl.parentElement;
  const dark = !!bgEl && isDark(bg);
  const probe = document.createElement('span');
  ed.els.measure.append(probe);
  const colors: Map<string, string> = new Map();
  const color = (c: string) => {
    let v = colors.get(c);
    if (v === undefined) {
      if (dark) v = LIGHT[c] ?? '#1a1a1a';
      else { probe.className = 'ce-tok-' + c; v = getComputedStyle(probe).color; }
      colors.set(c, v);
    }
    return v;
  };
  const tab = ' '.repeat(ed.options.tabSize), rows: string[] = [];
  for (let i = a; i <= b; i++) {
    const text = doc.line(i);
    let html = '', at = 0;
    for (const t of ed.hl.tokens(i).tokens) {
      if (t.from > at) html += esc(text.slice(at, t.from).replace(/\t/g, tab));
      html += `<span style="color:${color(t.c)}${t.c === 'c' ? ';font-style:italic' : ''}">${esc(text.slice(t.from, t.to).replace(/\t/g, tab))}</span>`;
      at = t.to;
    }
    html += esc(text.slice(at).replace(/\t/g, tab));
    rows.push(`<tr><td class="n">${i + 1}</td><td class="t">${html || ' '}</td></tr>`);
  }
  probe.remove();
  const family = getComputedStyle(ed.host).fontFamily.replace(/"/g, "'");
  const title = o.title ?? ed.workspace?.current?.name ?? document.title;
  const when = new Date().toLocaleString(ed.options.locale);
  return `<!doctype html><html lang="${esc(ed.options.locale)}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{margin:14mm 12mm}
body{margin:0;font:10pt/1.45 ${family};color:#1a1a1a;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{display:flex;justify-content:space-between;font:9pt system-ui,sans-serif;color:#666;border-bottom:1px solid #ddd;padding-bottom:4px;margin-bottom:8px}
table{border-collapse:collapse;width:100%}
td{vertical-align:top;padding:0}
td.n{width:1%;padding-right:10px;text-align:right;color:#aaa;user-select:none;white-space:nowrap}
td.t{white-space:pre-wrap;word-break:break-all}
tr{break-inside:avoid}
</style></head><body><header><span>${esc(title)}</span><span>${esc(when)} · ${a + 1}–${b + 1}</span></header><table>${rows.join('')}</table></body></html>`;
}

/** Opens the print dialog. */
export function printCode(ed: Editor) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  frame.srcdoc = printHtml(ed);
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) return;
    w.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 100));
    w.focus();
    w.print();
    setTimeout(() => frame.remove(), 60000); // browsers that never send afterprint
  };
  document.body.append(frame);
  ed.emit('print');
  return true;
}
