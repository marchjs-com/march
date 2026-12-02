// Keyboard, IME, clipboard and screen-reader input through one hidden
// textarea placed at the caret. The textarea holds the current line (or the
// selected lines) with the real selection inside it, so screen readers read
// what the caret is on; we never let the browser edit it.
import { quickPick } from '../view/panels.ts';
import { cursor, rFrom, rTo, isEmpty } from '../state/selection.ts';
import { insertText } from '../commands.ts';
import { autoCloseTag } from '../features/tags.ts';
import { reindentPaste, htmlToText } from '../features/textops.ts';
import { SUSPICIOUS_RE } from '../text/unicode.ts';
import { looksSecret } from '../features/texttools.ts';

import type { Editor } from '../editor.ts';

const MIRROR_LIMIT = 4000;

export class InputHandler {
  ed: Editor;
  composition: { ranges: { from: number; to: number }[] } | null;
  mirror: { value: string; start: number };
  /** what several carets copied last (one piece each) */
  lastCopy: { text: string; parts: string[] } | null;
  menuMode: boolean;
  bound: [EventTarget, string, EventListener][];
  constructor(ed: Editor) {
    this.ed = ed;
    this.composition = null;
    this.mirror = { value: '', start: 0 };
    this.lastCopy = null;
    this.menuMode = false;
    const input = ed.els.input;
    this.bound = [];
    const on = <E extends Event>(t: EventTarget, n: string, f: (e: E) => void) => { const l = f as EventListener; t.addEventListener(n, l); this.bound.push([t, n, l]); };
    on(input, 'keydown', (e: KeyboardEvent) => { this.endMenuMode(); this.onKeyDown(e); });
    on(input, 'beforeinput', (e: InputEvent) => this.onBeforeInput(e));
    on(input, 'input', () => this.onInput());
    on(input, 'compositionstart', () => this.onCompositionStart());
    on(input, 'compositionupdate', (e: CompositionEvent) => this.onCompositionUpdate(e.data || ''));
    on(input, 'compositionend', (e: CompositionEvent) => this.onCompositionEnd(e.data || ''));
    on(input, 'copy', (e: ClipboardEvent) => this.onCopy(e, false));
    on(input, 'cut', (e: ClipboardEvent) => this.onCopy(e, true));
    on(input, 'paste', (e: ClipboardEvent) => this.onPaste(e));
    on(input, 'select', () => this.onSelectAllCheck());
    on(document, 'selectionchange', () => { if (this.menuMode && document.activeElement === input) this.onSelectAllCheck(); });
    on(input, 'focus', () => { ed.focused = true; ed.host.classList.add('ce-focused'); this.sync(); ed.render(); ed.emit('focus'); });
    on(input, 'blur', () => { ed.focused = false; ed.host.classList.remove('ce-focused'); this.endMenuMode(); ed.render(); ed.emit('blur'); });
  }

  /* ---------- mirror for screen readers and native copy */

  /** Puts the caret's line (or the selected lines) into the textarea with the real selection. */
  sync() {
    if (this.composition || this.menuMode) return;
    const ed = this.ed, doc = ed.doc, m = ed.mainRange, input = ed.els.input;
    let a = doc.lineStart(doc.lineAt(rFrom(m))), z = doc.lineEnd(doc.lineAt(rTo(m)));
    if (z - a > MIRROR_LIMIT) { a = Math.max(a, rFrom(m) - MIRROR_LIMIT / 2); z = Math.min(z, Math.max(rTo(m), a) + MIRROR_LIMIT / 2); }
    const multi = ed.sel.ranges.length > 1 && ed.sel.ranges.some((r) => !isEmpty(r));
    const value = multi ? ed.selectedText().slice(0, MIRROR_LIMIT * 4) : doc.slice(a, z);
    this.mirror = { value, start: multi ? 0 : a };
    if (input.value !== value) input.value = value;
    if (document.activeElement === input) {
      const s = ed.els.scroller, top = s.scrollTop, left = s.scrollLeft;
      if (multi) input.setSelectionRange(0, value.length);
      else {
        const f = Math.max(0, rFrom(m) - a), t = Math.min(value.length, rTo(m) - a);
        input.setSelectionRange(f, t, m.head < m.anchor ? 'backward' : 'forward');
      }
      // Setting a selection may scroll to the textarea: put it back, but only if it moved (assigning
      // scrollTop stops a smooth scroll that is under way).
      if (s.scrollTop !== top) s.scrollTop = top;
      if (s.scrollLeft !== left) s.scrollLeft = left;
    }
  }

  /* ---------- keyboard */

  onKeyDown(e: KeyboardEvent) {
    const ed = this.ed;
    if (this.composition || e.isComposing || e.keyCode === 229) return;
    for (const fn of ed.keyInterceptors) if (fn(e)) { e.preventDefault(); return; }
    const name = ed.keymap.resolve(e);
    if (name === '') { e.preventDefault(); return; } // first half of a chord
    if (!name) return;
    if (ed.execCommand(name)) e.preventDefault();
  }
  onBeforeInput(e: InputEvent) {
    const ed = this.ed, t = e.inputType;
    if (t === 'insertCompositionText') return; // composition events drive this
    if (t === 'insertFromPaste' || t === 'insertFromDrop' || t === 'deleteByCut') return; // clipboard events
    e.preventDefault();
    if (ed.options.readOnly) { if (t.startsWith('insert') || t.startsWith('delete')) ed.announce(ed.phrases.readOnly); return; }
    if (t === 'insertText' || t === 'insertReplacementText') {
      const text = (e.data ?? e.dataTransfer?.getData('text/plain') ?? '').replace(/\r\n?/g, '\n');
      if (text) this.typeText(text);
    } else if (t === 'insertLineBreak' || t === 'insertParagraph') ed.execCommand('newline');
    else if (t === 'deleteContentBackward') ed.execCommand('deleteLeft');
    else if (t === 'deleteContentForward') ed.execCommand('deleteRight');
    else if (t === 'deleteWordBackward') ed.execCommand('deleteWordLeft');
    else if (t === 'deleteWordForward') ed.execCommand('deleteWordRight');
    else if (t === 'historyUndo') ed.execCommand('undo');
    else if (t === 'historyRedo') ed.execCommand('redo');
  }
  onInput() {
    if (this.composition) return;
    const value = this.ed.els.input.value;
    if (value !== this.mirror.value) this.sync(); // the browser changed it behind our back; we own the text
  }

  /** Typing; tells listeners (completion) what was typed. */
  typeText(text: string) {
    this.typeTextInner(text);
    if (text === '>') autoCloseTag(this.ed);
    this.ed.emit('typed', text);
  }
  /** Typing with auto-close, type-over and wrap-selection. */
  typeTextInner(text: string) {
    const ed = this.ed, pairs = ed.options.autoCloseBrackets ? ed.lang.closePairs ?? {} : {} as Record<string, string>;
    const closers = new Set(Object.values(pairs));
    if (text.length === 1) {
      const doc = ed.doc;
      // Type over an auto-inserted closer.
      if (closers.has(text) && ed.sel.ranges.every((r) => isEmpty(r) && doc.charAt(r.head) === text)) {
        ed.setSelection(ed.sel.ranges.map((r) => cursor(r.head + 1)), ed.sel.main);
        ed.history.close();
        return;
      }
      const close = pairs[text];
      if (close) {
        const quote = close === text;
        // Wrap selections.
        if (ed.sel.ranges.every((r) => !isEmpty(r))) {
          ed.changeByRange((r) => ({
            changes: [{ from: rFrom(r), to: rFrom(r), insert: text }, { from: rTo(r), to: rTo(r), insert: close }],
            range: { anchor: rFrom(r) + 1, head: rTo(r) + 1 },
          }), 'input');
          return;
        }
        const ok = ed.sel.ranges.every((r) => {
          const after = doc.charAt(r.head), before = doc.charAt(r.head - 1);
          if (after && !/[\s)\]};:,.]/.test(after)) return false;
          if (quote && before && /[\p{L}\p{N}_$\\]/u.test(before)) return false;
          return true;
        });
        if (ok) {
          ed.changeByRange((r) => ({ changes: [{ from: rFrom(r), to: rTo(r), insert: text + close }], range: cursor(rFrom(r) + 1) }), 'input');
          return;
        }
      }
      // Typing a closer on an indent-only line outdents it (e.g. "}").
      if (ed.lang.outdentOn && closers.has(text) && ed.sel.ranges.length === 1 && isEmpty(ed.mainRange)) {
        const p = ed.mainRange.head, line = doc.lineAt(p), ls = doc.lineStart(line), before = doc.line(line).slice(0, p - ls);
        if (/^[ \t]+$/.test(before) && ed.lang.outdentOn.test(before + text)) {
          const unit = ed.options.insertSpaces ? ' '.repeat(ed.options.tabSize) : '\t';
          const cut = before.endsWith(unit) ? unit.length : before.endsWith('\t') ? 1 : Math.min(before.length, ed.options.tabSize);
          ed.dispatch({ changes: [{ from: p - cut, to: p, insert: text }], selection: { ranges: [cursor(p - cut + 1)] }, kind: 'input' });
          return;
        }
      }
    }
    insertText(ed, text, 'input');
  }

  /* ---------- IME: shown inline, applied to every caret, one undo step */

  onCompositionStart() {
    const ed = this.ed;
    if (ed.options.readOnly) return;
    if (ed.sel.ranges.some((r) => !isEmpty(r))) {
      ed.changeByRange((r) => ({ changes: [{ from: rFrom(r), to: rTo(r), insert: '' }], range: cursor(rFrom(r)) }), 'input');
    }
    this.composition = { ranges: ed.sel.ranges.map((r) => ({ from: r.head, to: r.head })) };
  }
  onCompositionUpdate(data: string) {
    const ed = this.ed;
    if (ed.options.readOnly) return;
    if (!this.composition) this.onCompositionStart();
    const comp = this.composition as { ranges: { from: number; to: number }[] };
    const changes = comp.ranges.map((r) => ({ from: r.from, to: r.to, insert: data }));
    let d = 0;
    comp.ranges = comp.ranges.map((r) => { const from = r.from + d; d += data.length - (r.to - r.from); return { from, to: from + data.length }; });
    ed.dispatch({ changes, selection: { ranges: comp.ranges.map((r) => cursor(r.to)), main: ed.sel.main }, kind: 'compose', record: false });
  }
  onCompositionEnd(data: string) {
    const ed = this.ed;
    const comp = this.composition;
    if (!comp) return;
    // Remove the temporary text, then insert the result as one recorded edit.
    const changes = comp.ranges.map((r) => ({ from: r.from, to: r.to, insert: '' }));
    let d = 0;
    const carets = comp.ranges.map((r) => { const p = r.from + d; d -= r.to - r.from; return cursor(p); });
    this.composition = null;
    ed.dispatch({ changes, selection: { ranges: carets, main: ed.sel.main }, kind: 'compose', record: false, scroll: false });
    ed.history.close();
    if (data) insertText(ed, data, 'input');
    else this.sync();
  }
  cancelComposition() { this.composition = null; }

  /* ---------- clipboard */

  onCopy(e: ClipboardEvent, cut: boolean) {
    const ed = this.ed;
    let text = ed.selectedText();
    let lineMode = false;
    const ranges = ed.sel.ranges;
    // Several carets: each copies its own piece (its line when it selects nothing), and a paste
    // with as many carets gives each its piece back.
    if (ranges.length > 1) {
      const all = ranges.every(isEmpty);
      const parts = ranges.map((r) => (isEmpty(r) ? (all ? ed.doc.line(ed.doc.lineAt(r.head)) : '') : ed.doc.slice(rFrom(r), rTo(r))));
      text = parts.join('\n') + (all ? '\n' : '');
      this.lastCopy = { text, parts };
      lineMode = all;
    } else this.lastCopy = null;
    if (!text) { // nothing selected: copy/cut the whole line (VS Code behaviour)
      const line = ed.doc.lineAt(ed.mainRange.head);
      text = ed.doc.line(line) + '\n';
      lineMode = true;
    }
    e.preventDefault();
    e.clipboardData?.setData('text/plain', text);
    if (cut && !ed.options.readOnly) {
      if (lineMode) ed.execCommand('deleteLine');
      else ed.changeByRange((r) => ({ changes: [{ from: rFrom(r), to: rTo(r), insert: '' }], range: cursor(rFrom(r)) }), 'cut');
    }
  }
  onPaste(e: ClipboardEvent) {
    const ed = this.ed;
    e.preventDefault();
    if (ed.options.readOnly) { ed.announce(ed.phrases.readOnly); return; }
    // Plain text; from HTML-only clipboards (rich paste) the text content.
    const html = e.clipboardData?.getData('text/html') || '';
    let text = (e.clipboardData?.getData('text/plain') || (html ? htmlToText(html) : '')).replace(/\r\n?/g, '\n');
    if (!text) return;
    // A very large paste (a log, a dump) can freeze the page for a while: ask first.
    const limit = ed.options.largePasteConfirm;
    if (limit > 0 && text.length > limit) {
      const size = text.length >= 1048576 ? (text.length / 1048576).toFixed(1) + ' MB' : Math.round(text.length / 1024) + ' KB';
      const t = text;
      quickPick(ed, { placeholder: ed.phrases.largePaste.replace('{size}', size), items: [
        { label: ed.phrases.largePasteYes, run: () => { this.pasteText(t); ed.focus(); } },
        { label: ed.phrases.largePasteNo, run: () => ed.focus() },
      ] });
      return;
    }
    this.pasteText(text);
  }
  /** Pastes plain text at every caret (warnings, smart indentation, one piece per caret). */
  pasteText(text: string) {
    const ed = this.ed;
    // Invisible or direction-changing characters in pasted text are a classic way to hide code.
    if (ed.options.pasteWarnings && SUSPICIOUS_RE.test(text)) ed.toast(ed.phrases.pasteInvisible, 'warn');
    // A key, token or password pasted into code is easy to commit by mistake: say so.
    else if (ed.options.pasteWarnings && text.length < 200000 && looksSecret(text)) ed.toast(ed.phrases.pasteSecret, 'warn');
    // Smart paste: a multi-line block keeps its shape at the caret line's indentation.
    if (ed.options.smartPaste && ed.sel.ranges.length === 1 && text.includes('\n')) {
      const m = ed.mainRange, line = ed.doc.lineAt(Math.min(m.anchor, m.head));
      const lineText = ed.doc.line(line), col = Math.min(m.anchor, m.head) - ed.doc.lineStart(line);
      if (!lineText.slice(0, col).trim()) text = reindentPaste(text, /^[ \t]*/.exec(lineText)?.[0].slice(0, col) ?? '');
    }
    let parts = text.split('\n');
    const start = Math.min(...ed.sel.ranges.map(rFrom));
    const own = this.lastCopy;
    if (ed.options.multiCursorPaste && own && own.text === text && own.parts.length === ed.sel.ranges.length) parts = own.parts;
    if (ed.sel.ranges.length > 1 && parts.length === ed.sel.ranges.length) {
      let i = 0;
      ed.changeByRange((r) => { const t = parts[i++]; return { changes: [{ from: rFrom(r), to: rTo(r), insert: t }], range: cursor(rFrom(r) + t.length) }; }, 'paste');
    } else insertText(ed, text, 'paste');
    if (ed.sel.ranges.length === 1) ed.flash(start, ed.mainRange.head);
  }

  /* ---------- context menu: the menu belongs to the textarea, so its
     "Select all" selects the document instead of the page */

  openContextMenu(e: MouseEvent) {
    const ed = this.ed;
    const p = ed.posFromClient(e.clientX, e.clientY);
    const inside = ed.sel.ranges.some((r) => !isEmpty(r) && p.pos >= rFrom(r) && p.pos <= rTo(r));
    if (!inside) ed.setSelection([cursor(p.pos, { side: p.side })], 0, { scroll: false });
    ed.focus();
    // The editor's own menu, unless it is off or Shift is held (then the browser's menu).
    if (ed.options.contextMenu && !e.shiftKey) { ed.menu.show(e.clientX, e.clientY); return; }
    const input = ed.els.input, r = ed.els.layer.getBoundingClientRect(), s = ed.els.scroller;
    const text = ed.selectedText().slice(0, 20000);
    const top = s.scrollTop, left = s.scrollLeft;
    this.menuMode = true;
    input.classList.add('ce-input-menu');
    input.style.transform = `translate(${e.clientX - r.left - 16}px, ${e.clientY - r.top - 16}px)`;
    input.value = '​' + text; // sentinel: only "select all" selects it
    input.setSelectionRange(1, 1 + text.length);
    s.scrollTop = top; s.scrollLeft = left;
  }
  endMenuMode() {
    if (!this.menuMode) return;
    this.menuMode = false;
    this.ed.els.input.classList.remove('ce-input-menu');
    this.sync();
    this.ed.render();
  }
  onSelectAllCheck() {
    const input = this.ed.els.input;
    if (this.menuMode && input.value.length > 0 && input.selectionStart === 0 && input.selectionEnd === input.value.length) {
      this.endMenuMode();
      this.ed.execCommand('selectAll');
    }
  }

  dispose() { for (const [t, n, f] of this.bound) t.removeEventListener(n, f); }
}
