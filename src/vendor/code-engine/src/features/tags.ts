// JSX / HTML tags: typing ">" after an opening tag inserts its closing tag;
// editing a tag name renames its partner (linked editing).
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';

const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const NAME = /[A-Za-z][\w.:-]*/y;

/** Is the "<" at this offset a tag (not a comparison)? */
function isTagAt(ed: Editor, off: number): boolean {
  const line = ed.doc.lineAt(off), col = off - ed.doc.lineStart(line);
  return ed.hl.tokens(line).tokens.some((t) => t.c === 't' && t.from === col);
}
const tagLanguage = (ed: Editor) => ['javascript', 'html'].includes(ed.lang.name);

/** After ">" was typed: insert "</Name>" for an opening tag. */
export function autoCloseTag(ed: Editor) {
  if (!ed.options.autoCloseTags || !tagLanguage(ed) || ed.sel.ranges.length !== 1) return;
  const pos = ed.mainRange.head, line = ed.doc.lineAt(pos), ls = ed.doc.lineStart(line);
  const before = ed.doc.line(line).slice(0, pos - ls - 1); // without the ">"
  const m = /<([A-Za-z][\w.:-]*)(?:\s(?:[^<>"'{}]|"[^"]*"|'[^']*'|\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})*)?$/.exec(before);
  if (!m || before.endsWith('/')) return;
  if (!isTagAt(ed, ls + m.index)) return;
  const name = m[1];
  if (ed.lang.name === 'html' && VOID.has(name.toLowerCase())) return;
  const close = `</${name}>`;
  if (ed.doc.slice(pos, pos + close.length) === close) return;
  ed.dispatch({ changes: [{ from: pos, to: pos, insert: close }], selection: { ranges: [{ anchor: pos, head: pos }] }, kind: 'input' });
}

export type ChangeEvent = { kind: string; changes: Change[] };
export type TagPair = { open: [number, number]; close: [number, number] };

/** The tag-name ranges of the element whose start or end tag name contains pos. */
export function tagPairAt(ed: Editor, pos: number): TagPair | null {
  if (!tagLanguage(ed)) return null;
  const doc = ed.doc, line = doc.lineAt(pos), ls = doc.lineStart(line), text = doc.line(line), col = pos - ls;
  // The tag name around the caret.
  let s = col;
  while (s > 0 && /[\w.:-]/.test(text[s - 1])) s--;
  const closing = text[s - 1] === '/' && text[s - 2] === '<';
  const lt = closing ? s - 2 : s - 1;
  if (text[lt] !== '<' || !isTagAt(ed, ls + lt)) return null;
  NAME.lastIndex = s;
  const nm = NAME.exec(text);
  if (!nm) return null;
  const name = nm[0], nameRange: [number, number] = [ls + s, ls + s + name.length];
  // Scan the document for the partner, counting nesting of the same name.
  const all = doc.text();
  const re = new RegExp(`<(/?)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\s/>])([^<>]*?)(/?)>`, 'g');
  const tags: { at: number; closing: boolean; self: boolean }[] = [];
  for (let m: RegExpExecArray | null; (m = re.exec(all)); ) tags.push({ at: m.index, closing: m[1] === '/', self: m[3] === '/' });
  const here = tags.findIndex((t) => t.at === ls + lt);
  if (here < 0 || tags[here].self) return null;
  let depth = 0;
  if (!closing) {
    for (let i = here + 1; i < tags.length; i++) {
      const t = tags[i];
      if (t.self) continue;
      if (!t.closing) depth++;
      else if (depth-- === 0) return { open: nameRange, close: [t.at + 2, t.at + 2 + name.length] };
    }
  } else {
    for (let i = here - 1; i >= 0; i--) {
      const t = tags[i];
      if (t.self) continue;
      if (t.closing) depth++;
      else if (depth-- === 0) return { open: [t.at + 1, t.at + 1 + name.length], close: nameRange };
    }
  }
  return null;
}

/** Keeps the two tag names equal while one of them is edited. */
export class LinkedTags {
  ed: Editor;
  pair: TagPair | null = null;
  mirroring = false;
  constructor(ed: Editor) {
    this.ed = ed;
    ed.on('selection', () => this.onSelection());
    ed.on('change', (c: ChangeEvent) => this.onChange(c));
  }
  onSelection() {
    if (this.mirroring) return;
    const ed = this.ed;
    if (!ed.options.linkedTagEditing || ed.sel.ranges.length !== 1) { this.pair = null; return; }
    const inPair = (p: number) => this.pair && ((p >= this.pair.open[0] && p <= this.pair.open[1]) || (p >= this.pair.close[0] && p <= this.pair.close[1]));
    if (this.pair && inPair(ed.mainRange.head)) return;
    this.pair = tagPairAt(ed, ed.mainRange.head);
  }
  onChange(c: ChangeEvent) {
    const p = this.pair, ed = this.ed;
    if (!p || this.mirroring || !c.changes?.length || !['input', 'delete', 'cut', 'paste'].includes(c.kind) || c.changes.length !== 1) { if (!this.mirroring) this.pair = null; return; }
    const ch = c.changes[0];
    const inOpen = ch.from >= p.open[0] && ch.to <= p.open[1];
    const inClose = ch.from >= p.close[0] && ch.to <= p.close[1];
    if (!inOpen && !inClose) { this.pair = null; return; }
    const d = ch.insert.length - (ch.to - ch.from);
    // The edited range in the new document, and the partner (shifted when it comes after).
    const edited: number[] = inOpen ? [p.open[0], p.open[1] + d] : [p.close[0], p.close[1] + d];
    let other: number[] = inOpen ? [...p.close] : [...p.open];
    if (other[0] > ch.from) other = [other[0] + d, other[1] + d];
    const name = ed.doc.slice(edited[0], edited[1]);
    if (!/^[A-Za-z][\w.:-]*$|^$/.test(name)) { this.pair = null; return; }
    this.mirroring = true;
    const keep = ed.sel;
    ed.dispatch({ changes: [{ from: other[0], to: other[1], insert: name }], kind: c.kind, scroll: false });
    // The caret stays where the user typed (shift it if the partner was before it).
    const shift = other[0] < edited[0] ? name.length - (other[1] - other[0]) : 0;
    ed.setSelection(keep.ranges.map((r) => ({ anchor: r.anchor + shift, head: r.head + shift })), keep.main, { scroll: false, kind: 'tag-mirror' });
    const nd = name.length - (other[1] - other[0]);
    this.pair = inOpen
      ? { open: [edited[0], edited[1]], close: [other[0], other[0] + name.length] }
      : { open: [other[0], other[0] + name.length], close: [edited[0] + nd, edited[1] + nd] };
    this.mirroring = false;
  }
}
