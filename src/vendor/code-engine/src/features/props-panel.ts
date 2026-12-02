// Props panel (F1 › "Özellik paneli", or Ctrl+Alt+P): the JSX / HTML element under the caret as a
// form. Text attributes are text boxes, {numbers} number boxes, {true}/{false} and bare ones
// check boxes, other {expressions} code boxes; a change rewrites that attribute in the code, and
// editing the code (or moving to another element) refreshes the panel. propsFor(tag) adds the
// component's known props (with choices) that are not written yet.
import { sidePanel } from './plugins.ts';
import type { Editor } from '../editor.ts';

export type Attr = { name: string, from: number, to: number, kind: 'string' | 'expr' | 'bool', value: string, quote?: string };
/** unclosed: still being written (tagAt with open) */
export type Tag = { name: string, from: number, to: number, nameTo: number, attrs: Attr[], selfClosing: boolean, unclosed?: boolean };
export type PropInfo = { name: string, type?: 'string' | 'number' | 'boolean' | 'expr', values?: string[], doc?: string };

/**
 * The opening tag around (or right before) an offset, or null. Strings and {…} with nested braces
 * are skipped while looking for its end.
 */
export function tagAt(text: string, pos: number, open = false): Tag | null {
  // The nearest "<Name" before pos whose tag is still open at pos.
  // (lastIndexOf with a negative start looks at 0 again: the loop stops at 0 itself.)
  for (let start = text.lastIndexOf('<', pos); start >= 0 && pos - start < 4000; start = start > 0 ? text.lastIndexOf('<', start - 1) : -1) {
    const name = /^<([A-Za-z][\w.:-]*)/.exec(text.slice(start, start + 200));
    if (!name) continue;
    const tag = parseTag(text, start, name[1], open);
    if (tag && pos <= tag.to) return tag;
    if (tag && tag.to < pos) return null; // pos is after a closed tag: not inside one
  }
  return null;
}

/**
 * @param start offset of "<"
 * @param open a tag still being written (no ">" yet) ends where the text or the next tag starts
 */
function parseTag(text: string, start: number, name: string, open = false): Tag | null {
  let i = start + 1 + name.length;
  const attrs: Attr[] = [];
  const n = Math.min(text.length, start + 8000);
  const unclosed = (to = i): Tag => ({ name, from: start, to, nameTo: start + 1 + name.length, attrs, selfClosing: false, unclosed: true });
  while (i < n) {
    while (i < n && /\s/.test(text[i])) i++;
    if (text[i] === '>') return { name, from: start, to: i + 1, nameTo: start + 1 + name.length, attrs, selfClosing: false };
    if (text[i] === '/' && text[i + 1] === '>') return { name, from: start, to: i + 2, nameTo: start + 1 + name.length, attrs, selfClosing: true };
    if (text[i] === '{') { const e = skipBraces(text, i); if (e < 0) return null; i = e; continue; } // {...spread}
    const m = /^[A-Za-z_:@][\w:.-]*/.exec(text.slice(i, i + 100));
    if (!m) return open && (i >= n || text[i] === '<') ? unclosed() : null;
    const aFrom = i;
    i += m[0].length;
    let j = i;
    while (j < n && /[ \t]/.test(text[j])) j++;
    if (text[j] !== '=') { attrs.push({ name: m[0], from: aFrom, to: i, kind: 'bool', value: 'true' }); continue; }
    j++;
    while (j < n && /[ \t]/.test(text[j])) j++;
    const q = text[j];
    if (q === '"' || q === "'") {
      const e = text.indexOf(q, j + 1);
      if (e < 0) { if (!open) return null; attrs.push({ name: m[0], from: aFrom, to: n, kind: 'string', value: text.slice(j + 1, n), quote: q }); return unclosed(n); }
      attrs.push({ name: m[0], from: aFrom, to: e + 1, kind: 'string', value: text.slice(j + 1, e), quote: q });
      i = e + 1;
    } else if (q === '{') {
      const e = skipBraces(text, j);
      if (e < 0) return null;
      attrs.push({ name: m[0], from: aFrom, to: e, kind: 'expr', value: text.slice(j + 1, e - 1).trim() });
      i = e;
    } else {
      const v = /^[^\s>]+/.exec(text.slice(j))?.[0] ?? '';
      attrs.push({ name: m[0], from: aFrom, to: j + v.length, kind: 'string', value: v, quote: '"' });
      i = j + v.length;
    }
  }
  return open ? unclosed() : null;
}
/** End (after "}") of a {…} with nested braces and strings, or -1. @param i at "{" */
function skipBraces(t: string, i: number) {
  let d = 0;
  for (let k = i; k < Math.min(t.length, i + 4000); k++) {
    const c = t[k];
    if (c === '"' || c === "'" || c === '`') { const e = t.indexOf(c, k + 1); if (e < 0) return -1; k = e; continue; }
    if (c === '{') d++;
    else if (c === '}' && --d === 0) return k + 1;
  }
  return -1;
}

/** Source text of an attribute. */
export function attrSource(name: string, kind: 'string' | 'expr' | 'bool', value: string, quote = '"') {
  if (kind === 'bool') return value === 'false' ? `${name}={false}` : name;
  if (kind === 'expr') return `${name}={${value}}`;
  return `${name}=${quote}${value.replace(new RegExp(quote, 'g'), quote === '"' ? '&quot;' : '&#39;')}${quote}`;
}

export class PropsPanel {
  ed: Editor;
  panel: ReturnType<typeof sidePanel> | null = null;
  tag: Tag | null = null;
  sig = '';
  /** true while the panel itself writes (the change must not redraw the box being typed in) */
  writing = false;
  offs: (() => void)[];
  constructor(ed: Editor) {
    this.ed = ed;
    this.offs = [
      ed.on('selection', () => this.sync()),
      ed.on('change', () => this.sync()),
      ed.on('sidePanel', (e: { name: string, open: boolean }) => { if (e.name === 'props' && !e.open) this.panel = null; }),
    ];
  }
  dispose() { this.offs.forEach((f) => f()); this.panel?.close(); }
  toggle() {
    if (this.panel) { this.panel.close(); this.panel = null; return true; }
    if (!this.ed.options.propsPanel) return false;
    this.panel = sidePanel(this.ed, { name: 'props', title: this.ed.phrases.propsTitle, width: 290 });
    this.sig = '';
    this.sync(true);
    return true;
  }
  sync(force = false) {
    if (!this.panel) return;
    const ed = this.ed;
    // While typing in the panel the code changes under it: its own edits do not redraw it.
    if (!force && this.panel.el.contains(document.activeElement) && this.writing) return;
    this.tag = tagAt(ed.doc.text(), ed.mainRange.head);
    const sig = this.tag ? this.tag.name + '|' + this.tag.attrs.map((a) => a.name + '=' + a.kind + ':' + a.value).join('|') : '';
    if (sig === this.sig && !force) return;
    this.sig = sig;
    this.draw();
  }
  draw() {
    const ed = this.ed, p = ed.phrases, body = (this.panel as ReturnType<typeof sidePanel>).body, tag = this.tag;
    body.replaceChildren();
    if (!tag) { const e = document.createElement('p'); e.className = 'ce-props-empty'; e.textContent = p.propsNone; body.append(e); return; }
    const title = document.createElement('div');
    title.className = 'ce-props-tag';
    title.textContent = '<' + tag.name + (tag.selfClosing ? ' />' : '>');
    body.append(title);
    const known: PropInfo[] = ed.options.propsFor?.(tag.name) ?? [];
    const names = new Set(tag.attrs.map((a) => a.name));
    for (const a of tag.attrs) body.append(this.row(a.name, a, known.find((k) => k.name === a.name)));
    const rest = known.filter((k) => !names.has(k.name));
    if (rest.length) {
      const h = document.createElement('div');
      h.className = 'ce-props-sub';
      h.textContent = p.propsMore;
      body.append(h);
      for (const k of rest) body.append(this.row(k.name, null, k));
    }
    // A new attribute: "name" or "name=value".
    const add = document.createElement('input');
    add.type = 'text';
    add.placeholder = p.propsAdd;
    add.className = 'ce-props-add';
    add.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const m = /^([A-Za-z_:@][\w:.-]*)(?:\s*=\s*(.*))?$/.exec(add.value.trim());
      if (!m) return;
      const v = m[2] ?? '';
      const kind = v === '' ? 'bool' : /^\{[\s\S]*\}$/.test(v) ? 'expr' : 'string';
      this.set(m[1], kind, kind === 'expr' ? v.slice(1, -1) : v.replace(/^["']|["']$/g, ''));
      add.value = '';
    });
    body.append(add);
  }
  /** One attribute row. */
  row(name: string, a: Attr | null, info?: PropInfo) {
    const p = this.ed.phrases, row = document.createElement('label');
    row.className = 'ce-props-row' + (a ? '' : ' ce-props-unset');
    const lab = document.createElement('span');
    lab.textContent = name;
    if (info?.doc) lab.title = info.doc;
    row.append(lab);
    const type = info?.type ?? (a?.kind === 'bool' || (a?.kind === 'expr' && /^(true|false)$/.test(a.value)) ? 'boolean' : a?.kind === 'expr' && /^-?\d+(\.\d+)?$/.test(a.value) ? 'number' : a?.kind === 'expr' ? 'expr' : 'string');
    let input: HTMLInputElement | HTMLSelectElement;
    if (type === 'boolean') {
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!a && (a.kind === 'bool' || a.value === 'true');
      // Unchecked: the prop goes away (absent is false in JSX).
      input.addEventListener('change', () => ((input as HTMLInputElement).checked ? this.set(name, 'bool', 'true') : this.remove(name)));
    } else if (info?.values?.length) {
      input = document.createElement('select');
      for (const v of ['', ...info.values]) { const o = document.createElement('option'); o.value = v; o.textContent = v || '—'; input.append(o); }
      input.value = a?.value ?? '';
      input.addEventListener('change', () => (input.value ? this.set(name, 'string', input.value) : this.remove(name)));
    } else {
      input = document.createElement('input');
      input.type = type === 'number' ? 'number' : 'text';
      input.value = a?.value ?? '';
      if (type === 'expr') input.classList.add('ce-props-code');
      input.placeholder = type === 'expr' ? '{…}' : '';
      input.addEventListener('input', () => {
        const v = (input as HTMLInputElement).value;
        this.set(name, type === 'number' || type === 'expr' ? 'expr' : 'string', v, true);
      });
    }
    row.append(input);
    if (a) {
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'ce-props-x';
      x.textContent = '×';
      x.title = p.propsRemove;
      x.addEventListener('click', (e) => { e.preventDefault(); this.remove(name); });
      row.append(x);
    }
    return row;
  }
  /** Writes an attribute (replacing it, or adding it at the end of the tag). */
  set(name: string, kind: 'string' | 'expr' | 'bool', value: string, typing = false) {
    const ed = this.ed, tag = tagAt(ed.doc.text(), this.tag ? this.tag.from + 1 : ed.mainRange.head);
    if (!tag) return;
    const a = tag.attrs.find((x) => x.name === name);
    if (kind === 'expr' && value === '' && a) { this.remove(name); return; }
    const src = attrSource(name, kind, value, a?.quote);
    const end = tag.selfClosing ? tag.to - 2 : tag.to - 1;
    const pad = ed.doc.slice(end - 1, end) === ' ' ? '' : ' ';
    const change = a ? { from: a.from, to: a.to, insert: src } : { from: end, to: end, insert: pad + src + (tag.selfClosing ? ' ' : '') };
    if (a && ed.doc.slice(a.from, a.to) === src) return;
    this.writing = typing;
    ed.dispatch({ changes: [change], kind: typing ? 'input' : 'props' });
    this.writing = false;
    this.tag = tagAt(ed.doc.text(), tag.from + 1);
    if (!typing) { this.sig = ''; this.sync(true); }
  }
  remove(name: string) {
    const ed = this.ed, tag = tagAt(ed.doc.text(), this.tag ? this.tag.from + 1 : ed.mainRange.head);
    const a = tag?.attrs.find((x) => x.name === name);
    if (!tag || !a) return;
    let from = a.from;
    while (from > tag.nameTo && /[ \t]/.test(ed.doc.slice(from - 1, from))) from--;
    ed.dispatch({ changes: [{ from, to: a.to, insert: '' }], kind: 'props' });
    this.tag = tagAt(ed.doc.text(), tag.from + 1);
    this.sig = '';
    this.sync(true);
  }
}

export const PROPS_CSS = `
.ce-props-tag{font:600 13px var(--ce-font,monospace);color:var(--ce-tag,#c0392b);margin:2px 0 8px}
.ce-props-row{display:grid;grid-template-columns:96px 1fr 18px;gap:6px;align-items:center;padding:3px 0}
.ce-props-row span{font:12px var(--ce-font,monospace);color:var(--ce-attr,#986801);overflow:hidden;text-overflow:ellipsis}
.ce-props-row input[type=checkbox]{justify-self:start;width:auto}
.ce-props-unset span{opacity:.55}
.ce-props-code{color:var(--ce-func,#2c5fd6)}
.ce-props-x{border:0;background:transparent;color:inherit;opacity:.5;cursor:pointer;font-size:14px;padding:0}
.ce-props-x:hover{opacity:1}
.ce-props-sub{margin:10px 0 2px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;opacity:.55}
.ce-props-add{margin-top:10px}
.ce-props-empty{opacity:.6}
`;
