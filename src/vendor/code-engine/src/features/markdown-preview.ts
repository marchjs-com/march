// Markdown preview beside the text (Ctrl+K V): headings, paragraphs, emphasis, code, links,
// images, lists (nested, task lists), quotes, fenced code with the editor's own highlighting,
// tables and rules. Raw HTML is shown as text (a preview must not run anything). Every block
// knows its source line: the preview follows the editor's scrolling, and a click on a block
// puts the caret on its line. Re-rendered shortly after each change.
import { getLanguage } from '../lang/registry.ts';
import type { Editor } from '../editor.ts';
import { setHtml } from '../march-csp.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }) as Record<string, string>)[c] ?? c);
/** Only web and relative addresses (no javascript:). */
const safeUrl = (url: string) => (/^(https?:|mailto:|#|\.{0,2}\/|[\w.-]+(?:[/?#]|$))/i.test(url.trim()) && !/^\s*(javascript|data|vbscript):/i.test(url) ? url.trim() : '#');

/** Inline Markdown: code, images, links, bold, italic, strike, autolinks. */
export function inline(s: string): string {
  const codes: string[] = [];
  let t = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_m: string, _b: string, c: string) => { codes.push('<code>' + esc(c.trim()) + '</code>'); return '\u0000' + (codes.length - 1) + '\u0000'; });
  t = esc(t);
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_m: string, alt: string, url: string, title: string | undefined) => `<img src="${esc(safeUrl(url))}" alt="${alt}"${title ? ` title="${title}"` : ''} loading="lazy" referrerpolicy="no-referrer">`);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_m: string, text: string, url: string, title: string | undefined) => `<a href="${esc(safeUrl(url))}"${title ? ` title="${title}"` : ''} target="_blank" rel="noopener noreferrer">${text}</a>`);
  t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
  t = t.replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '<strong>$2</strong>');
  t = t.replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?!\*)/g, '$1<em>$2</em>').replace(/(^|[^_\w])_(?=\S)([^_]*?\S)_(?![_\w])/g, '$1<em>$2</em>');
  t = t.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  return t.replace(/\u0000(\d+)\u0000/g, (_m: string, i: string) => codes[Number(i)]);
}

/** Code highlighted with a bundled language, as HTML. */
function highlight(code: string, lang: string) {
  const L = lang ? getLanguage(lang) : null;
  if (!L || L.name === 'text') return esc(code);
  let state = L.initialState, html = '';
  for (const line of code.split('\n')) {
    const r = L.tokenize(line, state);
    let at = 0;
    for (const t of r.tokens) { html += esc(line.slice(at, t.from)) + `<span class="ce-tok-${t.c}">${esc(line.slice(t.from, t.to))}</span>`; at = t.to; }
    html += esc(line.slice(at)) + '\n';
    state = r.end;
  }
  return html.slice(0, -1);
}

/** Markdown to HTML; every block has data-line (its first source line). */
export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;
  const at = (n: number) => ` data-line="${n}"`;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    // Fenced code.
    const fence = /^\s*(```+|~~~+)\s*([\w+#.-]*)/.exec(line);
    if (fence) {
      const start = i, body: string[] = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith(fence[1]); i++) body.push(lines[i]);
      i++;
      out.push(`<pre${at(start)}><code${fence[2] ? ` data-lang="${esc(fence[2])}"` : ''}>${highlight(body.join('\n'), fence[2])}</code></pre>`);
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) { out.push(`<h${h[1].length}${at(i)}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push(`<hr${at(i)}>`); i++; continue; }
    // Setext headings ("Title" over "===").
    if (i + 1 < lines.length && /^\s{0,3}(=+|-+)\s*$/.test(lines[i + 1]) && !/^\s*([-*+]|\d+[.)])\s/.test(line)) {
      const n = lines[i + 1].trim()[0] === '=' ? 1 : 2;
      out.push(`<h${n}${at(i)}>${inline(line.trim())}</h${n}>`); i += 2; continue;
    }
    if (/^\s{0,3}>/.test(line)) {
      const start = i, body: string[] = [];
      for (; i < lines.length && lines[i].trim() && /^\s{0,3}>?/.test(lines[i]); i++) body.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
      // Inner blocks count their lines from the quote's first line.
      const inner = markdownToHtml(body.join('\n')).replace(/ data-line="(\d+)"/g, (_m: string, n: string) => at(start + Number(n)));
      out.push(`<blockquote${at(start)}>${inner}</blockquote>`);
      continue;
    }
    // Tables: a header row, a |---| row, then rows.
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      const cells = (r: string) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
      const align = cells(lines[i + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : ''));
      const th = cells(line).map((c, k) => `<th${align[k] ? ` style="text-align:${align[k]}"` : ''}>${inline(c)}</th>`).join('');
      const start = i, rows: string[] = [];
      for (i += 2; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) {
        rows.push(`<tr${at(i)}>` + cells(lines[i]).map((c, k) => `<td${align[k] ? ` style="text-align:${align[k]}"` : ''}>${inline(c)}</td>`).join('') + '</tr>');
      }
      out.push(`<table${at(start)}><thead><tr>${th}</tr></thead><tbody>${rows.join('')}</tbody></table>`);
      continue;
    }
    const li = /^(\s*)([-*+]|\d+[.)])\s+/.exec(line);
    if (li) { const r = list(lines, i); out.push(r.html); i = r.next; continue; }
    // Paragraph: until a blank line or another block.
    const start = i, body: string[] = [];
    for (; i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|~~~|\s{0,3}>|\s*([-*+]|\d+[.)])\s)/.test(lines[i]); i++) body.push(lines[i]);
    if (!body.length) { body.push(lines[i]); i++; }
    out.push(`<p${at(start)}>${body.map((l, k) => inline(l.trim()) + (k < body.length - 1 ? (/ {2}$|\\$/.test(l) ? '<br>' : ' ') : '')).join('')}</p>`);
  }
  return out.join('\n');

  /** A (nested) list from line i. */
  function list(ls: string[], i: number): { html: string, next: number } {
    const first = /^(\s*)([-*+]|\d+[.)])\s+/.exec(ls[i]);
    const indent = first ? first[1].length : 0, ordered = !!first && /\d/.test(first[2]);
    const items: { line: number, html: string, task: boolean, sub: string }[] = [];
    while (i < ls.length) {
      const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(ls[i]);
      if (!m || m[1].length < indent) break;
      if (m[1].length > indent) { const sub = list(ls, i); if (items.length) items[items.length - 1].sub += sub.html; i = sub.next; continue; }
      if (/\d/.test(m[2]) !== ordered) break;
      const task = /^\[([ xX])\]\s+(.*)$/.exec(m[3]);
      items.push({ line: i, html: task ? `<input type="checkbox" disabled${task[1] !== ' ' ? ' checked' : ''}> ${inline(task[2])}` : inline(m[3]), task: !!task, sub: '' });
      i++;
      // Continuation lines of the item.
      while (i < ls.length && ls[i].trim() && !/^\s*([-*+]|\d+[.)])\s+/.test(ls[i]) && /^\s+/.test(ls[i])) { items[items.length - 1].html += ' ' + inline(ls[i].trim()); i++; }
      while (i < ls.length && !ls[i].trim() && i + 1 < ls.length && /^\s*([-*+]|\d+[.)])\s+/.test(ls[i + 1])) i++;
    }
    const tag = ordered ? 'ol' : 'ul';
    const start = ordered && first ? Number(/\d+/.exec(first[2])?.[0] ?? 1) : 1;
    return { html: `<${tag}${start !== 1 ? ` start="${start}"` : ''}${at(items[0]?.line ?? i)}>` + items.map((it) => `<li${at(it.line)}${it.task ? ' class="task"' : ''}>${it.html}${it.sub}</li>`).join('') + `</${tag}>`, next: i };
  }
}

export class MarkdownPreview {
  ed: Editor;
  el: HTMLDivElement;
  timer: number;
  lastTop: number;
  offs: (() => void)[];
  blocks: HTMLElement[] | undefined;
  constructor(ed: Editor) {
    this.ed = ed;
    this.el = document.createElement('div');
    this.el.className = 'ce-mdpreview';
    this.el.setAttribute('role', 'document');
    this.el.setAttribute('aria-label', ed.phrases.mdPreview);
    this.el.tabIndex = 0;
    ed.host.append(this.el);
    ed.host.classList.add('ce-with-preview');
    this.timer = 0;
    this.lastTop = -1;
    this.offs = [
      ed.on('change', () => { clearTimeout(this.timer); this.timer = window.setTimeout(() => this.draw(), 150); }),
      ed.on('update', () => this.follow()),
    ];
    // A click on a block: the caret goes to its line (links and checkboxes keep their own job).
    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('a, input')) return;
      const b = t.closest('[data-line]') as HTMLElement | null;
      if (!b) return;
      const line = Number(b.dataset.line), pos = ed.doc.lineStart(Math.min(line, ed.doc.lineCount - 1));
      ed.setSelection([{ anchor: pos, head: pos }], 0, { scroll: 'center', kind: 'reveal' });
      ed.focus();
    });
    this.draw();
  }
  draw() {
    setHtml(this.el, markdownToHtml(this.ed.doc.text()));
    this.blocks = [...this.el.querySelectorAll('[data-line]')].map((e) => e as HTMLElement);
    this.lastTop = -1;
    this.follow();
  }
  /** Scrolls the preview to the block of the editor's top line. */
  follow() {
    const ed = this.ed, top = ed.layout.lineAtRow(Math.floor(ed.view.scrollTop / ed.layout.lineHeight));
    if (top === this.lastTop || !this.blocks?.length) return;
    this.lastTop = top;
    let pick = this.blocks[0];
    for (const b of this.blocks) { if (Number(b.dataset.line) <= top) pick = b; else break; }
    this.el.scrollTo({ top: Math.max(0, pick.offsetTop - 8), behavior: ed.motionOn ? 'smooth' : 'auto' });
  }
  dispose() {
    clearTimeout(this.timer);
    this.offs.forEach((f) => f());
    this.el.remove();
    this.ed.host.classList.remove('ce-with-preview');
  }
}

export const MDPREVIEW_CSS = `
.ce-mdpreview{flex:0 0 46%;order:5;min-width:0;overflow:auto;box-sizing:border-box;padding:14px 22px 40px;border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.1));
 background:var(--ce-bg,#fff);color:var(--ce-fg,#1f2328);font:14.5px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:default}
.ce-with-preview .ce-minimap{display:none}
.ce-with-preview.ce-has-minimap .ce-scroller{margin-right:0}
.ce-mdpreview :where(h1,h2,h3,h4,h5,h6){line-height:1.25;margin:1.1em 0 .5em;font-weight:650}
.ce-mdpreview h1{font-size:1.8em;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1));padding-bottom:.25em}
.ce-mdpreview h2{font-size:1.4em;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.08));padding-bottom:.2em}
.ce-mdpreview :where(p,ul,ol,blockquote,pre,table){margin:0 0 .9em}
.ce-mdpreview code{font-family:var(--ce-font,Consolas,monospace);font-size:.88em;background:rgba(127,127,127,.14);padding:.1em .35em;border-radius:4px}
.ce-mdpreview pre{background:rgba(127,127,127,.1);padding:10px 12px;border-radius:8px;overflow:auto}
.ce-mdpreview pre code{background:none;padding:0;font-size:.86em;line-height:1.5}
.ce-mdpreview blockquote{margin-left:0;padding:0 1em;border-left:4px solid rgba(127,127,127,.35);color:color-mix(in srgb,currentColor 75%,transparent)}
.ce-mdpreview table{border-collapse:collapse}
.ce-mdpreview :where(th,td){border:1px solid rgba(127,127,127,.3);padding:4px 10px}
.ce-mdpreview th{background:rgba(127,127,127,.1)}
.ce-mdpreview img{max-width:100%}
.ce-mdpreview a{color:var(--ce-link,#2563eb)}
.ce-mdpreview li.task{list-style:none;margin-left:-1.3em}
.ce-mdpreview hr{border:0;border-top:1px solid rgba(127,127,127,.35);margin:1.4em 0}
.ce-mdpreview [data-line]{cursor:pointer}
`;
