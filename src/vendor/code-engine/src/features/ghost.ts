// Ghost text (inline suggestions): a provider (an AI model, a snippet engine, history…) proposes
// the text that probably comes next; it is drawn faded right after the caret. Tab accepts it,
// Ctrl+→ accepts one word, Esc dismisses it, typing what it shows keeps it, anything else drops it.
//
// Provider: (ctx) => string | null | Promise<string | null>, ctx = {editor, pos, line, col, lineText,
// before, signal}. The first answer that is not empty wins. Multi-line text shows its first line
// and "⏎ +N"; accepting inserts all of it.

import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';

export type GhostContext = { editor: Editor, pos: number, line: number, col: number, lineText: string, before: string, signal: AbortSignal };
export type GhostProvider = (ctx: GhostContext) => string | null | undefined | Promise<string | null | undefined>;

export class GhostText {
  ed: Editor;
  current: { pos: number, text: string } | null = null;
  timer = 0;
  abort: AbortController | null = null;
  accepting = false;
  off: () => void;
  keys: (e: KeyboardEvent) => boolean;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [
      ed.on('typed', () => this.onTyped()),
      ed.on('selection', () => { if (this.current && !this.accepting && !this.typedInto()) this.clear(); }),
      ed.on('change', (c: { kind?: string }) => { if (this.current && c.kind !== 'input' && !this.accepting) this.clear(); }),
      ed.on('blur', () => this.clear()),
    ];
    this.off = () => offs.forEach((f) => f());
    this.keys = (e: KeyboardEvent) => this.onKey(e);
    ed.keyInterceptors.push(this.keys);
  }
  dispose() {
    this.cancel();
    this.off();
    const i = this.ed.keyInterceptors.indexOf(this.keys);
    if (i >= 0) this.ed.keyInterceptors.splice(i, 1);
  }

  /** True while the caret sits at the suggestion, or just after typing its first characters. */
  typedInto() {
    const cur = this.current, head = this.ed.mainRange.head;
    if (!cur) return false;
    return head === cur.pos || (head > cur.pos && cur.text.startsWith(this.ed.doc.slice(cur.pos, head)));
  }
  get providers() { return (this.ed.options.inlineSuggestProviders ?? []) as GhostProvider[]; }

  onTyped() {
    const ed = this.ed;
    // Typing the start of what is shown keeps it (shortened); anything else asks again.
    const cur = this.current, head = ed.mainRange.head;
    if (cur && head > cur.pos) {
      const typed = ed.doc.slice(cur.pos, head);
      if (cur.text.startsWith(typed) && typed.length < cur.text.length) { this.show(head, cur.text.slice(typed.length)); return; }
    }
    this.clear();
    if (!ed.options.inlineSuggest || !this.providers.length || ed.sel.ranges.length !== 1) return;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.request(), ed.options.inlineSuggestDelay ?? 300);
  }

  async request() {
    const ed = this.ed, m = ed.mainRange;
    if (m.anchor !== m.head) return;
    const line = ed.doc.lineAt(m.head), ls = ed.doc.lineStart(line), lineText = ed.doc.line(line), col = m.head - ls;
    // Only at the end of a line, or before closing brackets and quotes.
    if (!/^[\s)\]}"'`;,]*$/.test(lineText.slice(col))) return;
    this.cancel();
    const abort = (this.abort = new AbortController()), pos = m.head;
    const ctx = { editor: ed, pos, line, col, lineText, before: lineText.slice(0, col), signal: abort.signal };
    for (const p of this.providers) {
      let text: string | null | undefined;
      try { text = await p(ctx); } catch (e) { if (!abort.signal.aborted) console.error(e); }
      if (abort.signal.aborted || ed.mainRange.head !== pos) return;
      if (text) { this.show(pos, text); return; }
    }
  }

  show(pos: number, text: string) {
    this.current = { pos, text };
    this.relayout(pos);
    this.ed.announce(this.ed.phrases.ghostShown.replace('{text}', text.split('\n')[0]));
  }
  cancel() { clearTimeout(this.timer); this.abort?.abort(); this.abort = null; }
  clear() {
    this.cancel();
    if (!this.current) return;
    const pos = this.current.pos;
    this.current = null;
    this.relayout(pos);
  }
  relayout(pos: number) {
    const ed = this.ed, line = ed.doc.lineAt(Math.min(pos, ed.doc.length));
    ed.keepAnchor(() => ed.layout.ensureExact(line));
    ed.render();
  }

  /** The widget for a line, if the suggestion is on it. */
  widget(line: number): InlineWidget | null {
    const ed = this.ed, cur = this.current;
    if (!cur || ed.doc.lineAt(cur.pos) !== line) return null;
    const lines = cur.text.split('\n');
    const label = lines[0] + (lines.length > 1 ? '  ⏎ +' + (lines.length - 1) : '');
    return { col: cur.pos - ed.doc.lineStart(line), width: Math.ceil(ed.measurer.width(label, '')), cls: 'ce-ghost', data: { kind: 'ghost', label }, title: ed.phrases.ghostHint };
  }

  /** Accepts all of it, or one word. */
  accept(word = false) {
    const ed = this.ed, cur = this.current;
    if (!cur) return false;
    let text = cur.text;
    if (word) text = /^\s*[\p{L}\p{N}_$]+|^\s*[^\s\p{L}\p{N}_$]+/u.exec(text)?.[0] ?? text;
    const rest = cur.text.slice(text.length);
    this.accepting = true;
    try {
      ed.dispatch({ changes: [{ from: cur.pos, to: cur.pos, insert: text }], selection: { ranges: [{ anchor: cur.pos + text.length, head: cur.pos + text.length }], main: 0 }, kind: 'ghost-accept' });
    } finally { this.accepting = false; }
    if (rest) this.show(cur.pos + text.length, rest);
    else { this.current = null; this.relayout(cur.pos); }
    return true;
  }

  onKey(e: KeyboardEvent): boolean {
    if (!this.current) return false;
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) return this.accept();
    if (e.key === 'ArrowRight' && (e.ctrlKey || e.metaKey) && !e.shiftKey) return this.accept(true);
    if (e.key === 'Escape') { this.clear(); return true; }
    return false;
  }
}

/**
 * Demo provider without a model: when the line so far starts like an earlier line of the
 * document, it proposes the rest of that line (the nearest one above wins). Good for repetitive
 * code; a real AI provider has the same shape.
 */
export function historyProvider(ctx: GhostContext): string | null {
  const before = ctx.before.trimStart();
  if (before.length < 4) return null;
  for (let i = ctx.line - 1; i >= 0 && ctx.line - i < 2000; i--) {
    const t = ctx.editor.doc.line(i).trimStart();
    if (t.length > before.length && t.startsWith(before)) return t.slice(before.length);
  }
  return null;
}

export const GHOST_CSS = `
.ce-ghost::after{content:attr(data-label);position:absolute;left:0;top:0;white-space:pre;color:var(--ce-ghost,var(--ce-fg,#222));opacity:var(--ce-ghost-opacity,.42)}
.ce-ghost{cursor:text}
`;
