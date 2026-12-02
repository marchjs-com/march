// Minimal, safe markdown for hover cards and signature docs: fenced code
// (coloured with the editor's own tokenizers), inline code, bold, italics,
// links shown as text, paragraphs and lists. Never parses HTML: every piece
// of text becomes a text node.
import { getLanguage } from '../lang/registry.ts';

const langFor = (lang: string) => getLanguage(({ ts: 'javascript', tsx: 'javascript', typescript: 'javascript', js: 'javascript', jsx: 'javascript', javascript: 'javascript', json: 'json', css: 'css' } as Record<string, string>)[lang] ?? lang);

/** A code block coloured with a tokenizer. */
function codeBlock(code: string, lang: string) {
  const pre = document.createElement('pre');
  pre.className = 'ce-md-code';
  const l = langFor(lang);
  let state = l.initialState;
  code.split('\n').forEach((line, i) => {
    if (i) pre.append('\n');
    const { tokens, end } = l.tokenize(line, state);
    state = end;
    let at = 0;
    for (const t of tokens) {
      if (t.from > at) pre.append(line.slice(at, t.from));
      const s = document.createElement('span');
      s.className = 'ce-tok-' + t.c;
      s.textContent = line.slice(t.from, t.to);
      pre.append(s);
      at = t.to;
    }
    if (at < line.length) pre.append(line.slice(at));
  });
  return pre;
}

/** Inline markup into a parent. */
function inline(parent: HTMLElement, text: string) {
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_|\[([^\]]+)\]\(([^)]+)\)/g;
  let at = 0;
  for (let m: RegExpExecArray | null; (m = re.exec(text)); ) {
    if (m.index > at) parent.append(text.slice(at, m.index));
    let el: HTMLElement;
    if (m[1] !== undefined) { el = document.createElement('code'); el.textContent = m[1]; }
    else if (m[2] !== undefined) { el = document.createElement('b'); el.textContent = m[2]; }
    else if (m[3] !== undefined || m[4] !== undefined) { el = document.createElement('i'); el.textContent = (m[3] ?? m[4]) as string; }
    else { el = document.createElement('span'); el.className = 'ce-md-link'; el.textContent = m[5]; el.title = m[6]; }
    parent.append(el);
    at = m.index + m[0].length;
  }
  if (at < text.length) parent.append(text.slice(at));
}

/** LSP MarkedString: a string or a fenced code piece. */
export type MarkedString = string | { language: string, value: string };
/** LSP MarkupContent. */
export interface MarkupContent { kind?: string, value: string }
/** LSP hover contents / documentation: MarkupContent, MarkedString or MarkedString[]. */
export type MarkdownContent = MarkupContent | MarkedString | MarkedString[];

export function renderMarkdown(content: MarkdownContent, defaultLang = 'ts'): HTMLElement {
  const root = document.createElement('div');
  root.className = 'ce-md';
  const parts: (MarkupContent | MarkedString)[] = Array.isArray(content) ? content : [content];
  for (const part of parts) {
    if (!part) continue;
    if (typeof part === 'object' && 'language' in part) { root.append(codeBlock(part.value, part.language)); continue; }
    const md = typeof part === 'string' ? part : part.kind === 'plaintext' ? part.value.replace(/[`*_[]/g, '\\$&') : part.value;
    const lines = md.split('\n');
    let para: HTMLElement | null = null, list: HTMLElement | null = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = /^```(\w*)/.exec(line);
      if (fence) {
        const body: string[] = [];
        for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i]);
        root.append(codeBlock(body.join('\n'), fence[1] || defaultLang));
        para = list = null;
        continue;
      }
      if (!line.trim() || /^---+$/.test(line.trim())) { para = list = null; if (/^---+$/.test(line.trim())) root.append(document.createElement('hr')); continue; }
      const li = /^\s*[-*]\s+(.*)$/.exec(line);
      if (li) {
        if (!list) { list = document.createElement('ul'); root.append(list); }
        const item = document.createElement('li');
        inline(item, li[1].replace(/\\([`*_[])/g, '$1'));
        list.append(item);
        para = null;
        continue;
      }
      if (!para) { para = document.createElement('p'); root.append(para); } else para.append(' ');
      inline(para, line.replace(/\\([`*_[])/g, '$1'));
    }
  }
  return root;
}

export const MARKDOWN_CSS = `
.ce-md{font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;max-width:440px}
.ce-md p{margin:4px 0}
.ce-md ul{margin:4px 0;padding-left:18px}
.ce-md hr{border:0;border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.1));margin:6px 0}
.ce-md code{font:12px var(--ce-font,Consolas,monospace);background:var(--ce-panel-hover,rgba(0,0,0,.06));padding:0 4px;border-radius:4px}
.ce-md-code{margin:2px 0 6px;padding:6px 8px;border-radius:8px;background:var(--ce-bg,#fafafa);white-space:pre-wrap;word-break:break-word;
 font:12.5px/1.45 var(--ce-font,Consolas,monospace);max-height:220px;overflow:auto}
.ce-md-link{color:var(--ce-accent,#2563eb);text-decoration:underline dotted}
`;
