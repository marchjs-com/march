// Three helpers for working on shared or generated text:
// - Read-only ranges: parts of the text that typing cannot change (a template's fixed parts, a
//   generated header). Programmatic edits (setValue, the app's own changes) still can.
// - Sticky notes: a note on a line ("📝 check this"), moving with the line; click to edit.
// - Clipboard history: the last copies and cuts, to paste again (Ctrl+Shift+V).
import { mapPos } from '../state/changes.ts';
import { LineMarks } from '../state/line-marks.ts';
import { quickPick, renameBox } from '../view/panels.ts';
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { InlineWidget } from '../view/row.ts';

/** Edits allowed into a read-only range: the app's own (not typing, pasting, deleting…). */
const PROGRAMMATIC = new Set(['api', 'setValue', 'remote', 'lsp-edit', 'format', 'value', 'value-preview', 'color']);

export class Guards {
  ed: Editor;
  readOnly: { from: number, to: number }[] = [];
  notes = new LineMarks<{ text: string }>();
  /** newest first */
  clips: string[] = [];
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => {
        if (this.readOnly.length) this.readOnly = this.readOnly.map((r) => ({ from: mapPos(r.from, ch, 1), to: mapPos(r.to, ch, -1) })).filter((r) => r.to > r.from);
        this.notes.map(ch);
      }),
      ed.on('change', (c: { kind?: string }) => { if (c.kind === 'setValue') { this.readOnly = []; this.notes.clear(); } }),
    ];
    this.off = () => offs.forEach((f) => f());
    // Copies and cuts are remembered (the clipboard keeps only the last).
    const remember = () => { const t = ed.selectedText() || ed.doc.line(ed.doc.lineAt(ed.mainRange.head)) + '\n'; this.remember(t); };
    ed.els.input.addEventListener('copy', remember);
    ed.els.input.addEventListener('cut', remember);
    ed.decorationSources.push((e, visible, rects) => {
      for (const r of this.readOnly) for (const v of visible) e.rowRects(v, r.from, r.to, 'ce-readonly', rects);
    });
  }
  dispose() { this.off(); }

  /* ------------------------------------------------------------ read-only ranges */

  setReadOnlyRanges(ranges: { from: number, to: number }[]) {
    const n = this.ed.doc.length;
    this.readOnly = ranges.map((r) => ({ from: Math.max(0, Math.min(r.from, r.to)), to: Math.min(n, Math.max(r.from, r.to)) })).filter((r) => r.to > r.from).sort((a, b) => a.from - b.from);
    this.ed.render();
  }
  /** The read-only range a user edit would change, or null. */
  blocking(changes: Change[], kind: string): { from: number, to: number } | null {
    if (!this.readOnly.length || PROGRAMMATIC.has(kind)) return null;
    for (const r of this.readOnly) for (const c of changes) {
      if (c.from < r.to && c.to > r.from) return r; // overlaps
      if (c.from === c.to && c.from > r.from && c.from < r.to) return r; // typed inside
    }
    return null;
  }

  /* ------------------------------------------------------------ notes */

  /** Notes as [{line, text}]. */
  getNotes() {
    const doc = this.ed.doc;
    return this.notes.items.map((m) => ({ line: doc.lineAt(Math.min(m.pos, doc.length)), text: m.value.text })).sort((a, b) => a.line - b.line);
  }
  setNotes(notes: { line: number, text: string }[]) {
    const doc = this.ed.doc;
    this.notes.set(notes.filter((n) => n.line >= 0 && n.line < doc.lineCount && n.text).map((n) => ({ pos: doc.lineStart(n.line), assoc: 1, value: { text: String(n.text) } })));
    this.ed.layout.lineCache.clear();
    this.ed.render();
  }
  /** Adds or edits the note of a line in a small box (empty text removes it). */
  async editNote(line: number) {
    const ed = this.ed, cur = this.notes.get(ed.doc, line)?.[0];
    const text = await renameBox(ed, ed.doc.lineEnd(line), cur?.value.text ?? '', { allowEmpty: !!cur, hint: cur ? ed.phrases.noteHintEdit : ed.phrases.noteHint, label: ed.phrases.cmd_addNote });
    if (text === null) return;
    if (!text && cur) ed.announce(ed.phrases.noteRemoved);
    const others = this.notes.items.filter((m) => m !== cur);
    this.notes.set(text.trim() ? others.concat({ pos: ed.doc.lineStart(line), assoc: 1, value: { text: text.trim() } }) : others);
    ed.layout.lineCache.clear();
    ed.render();
    ed.emit('notes', this.getNotes());
  }
  /** The note widget at a line's end. */
  noteWidget(line: number, lineText: string): InlineWidget | null {
    if (!this.notes.size || !this.ed.options.notes) return null;
    const n = this.notes.get(this.ed.doc, line)?.[0];
    if (!n) return null;
    const t = n.value.text, label = '📝 ' + (t.length > 28 ? t.slice(0, 27) + '…' : t);
    return { col: lineText.length, width: Math.ceil(this.ed.measurer.width(label, '') * 0.82) + 18, cls: 'ce-note', data: { kind: 'note', label, line }, title: t };
  }
  /** Removes the note of a line. */
  removeNote(line: number) {
    const ed = this.ed, cur = this.notes.get(ed.doc, line)?.[0];
    if (!cur) return false;
    this.notes.set(this.notes.items.filter((m) => m !== cur));
    ed.layout.lineCache.clear();
    ed.render();
    ed.emit('notes', this.getNotes());
    ed.announce(ed.phrases.noteRemoved);
    return true;
  }
  showNotes() {
    const ed = this.ed, list = this.getNotes();
    ed.bottom.show('notes', ed.phrases.notesTitle.replace('{n}', String(list.length)),
      list.map((n) => ({ label: n.text, pos: ed.doc.lineStart(n.line), icon: '📝' })), ed.phrases.notesNone);
    return true;
  }

  /* ------------------------------------------------------------ clipboard history */

  remember(text: string) {
    if (!text || !this.ed.options.clipboardHistory) return;
    this.clips = [text, ...this.clips.filter((c) => c !== text)].slice(0, 20);
  }
  async pasteFromHistory() {
    const ed = this.ed;
    if (!this.clips.length) { ed.toast(ed.phrases.clipboardEmpty); return false; }
    let chosen = -1;
    const items = this.clips.map((c, i) => {
      const first = c.split('\n')[0].trim(), lines = c.split('\n').length - (c.endsWith('\n') ? 1 : 0);
      return { label: (first.length > 70 ? first.slice(0, 70) + '…' : first) || '⏎', hint: lines > 1 ? ed.phrases.clipLines.replace('{n}', String(lines)) : String(c.length), filterText: c.slice(0, 200), run: () => { chosen = i; } };
    });
    await quickPick(ed, { placeholder: ed.phrases.clipboardPick, items });
    if (chosen < 0) return false;
    const text = this.clips[chosen];
    // Through the normal paste path: smart indentation, format on paste, warnings.
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    ed.els.input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    return true;
  }
}

export const GUARDS_CSS = `
.ce-readonly{position:absolute;background:repeating-linear-gradient(135deg,var(--ce-readonly,rgba(128,128,128,.18)) 0 5px,transparent 5px 10px)}
.ce-note{cursor:pointer}
.ce-note::after{content:attr(data-label);position:absolute;left:8px;right:0;top:2px;bottom:2px;display:flex;align-items:center;padding:0 7px;border-radius:6px;
 font-family:system-ui,sans-serif;font-size:.78em;white-space:nowrap;overflow:hidden;color:#713f12;background:var(--ce-note-bg,#fef3c7);box-shadow:0 1px 2px rgba(0,0,0,.12)}
.ce-note:hover::after{box-shadow:0 0 0 1px #d97706}
`;
