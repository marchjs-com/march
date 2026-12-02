// Vim keys (keymapMode: 'vim'): normal, insert, visual and visual-line modes.
// Normal: counts (3j), motions h j k l w b e W B E 0 ^ $ gg G f t F T ; , % { }, operators d c y > <
// with a motion or doubled (dd cc yy >> <<), x X D C s S r ~ J p P u Ctrl+R, i a I A o O, v V,
// / ? n N * (search), . is not repeated. ":" opens a command line: :w (save event), :q, :wq, :{n},
// :s/a/b/g and :%s/a/b/g. Insert mode is the editor as usual until Esc.
// Emacs keys (keymapMode: 'emacs') are a small table at the end.
import { bracketPair } from '../features/brackets.ts';

import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
export type Motion = { to: number, linewise?: boolean, inclusive?: boolean, keepGoal?: boolean };

const WORD = /[\p{L}\p{N}_$]/u;
/** 0 blank, 1 word, 2 other. */
const cls = (c: string | undefined, big: boolean) => (c === undefined || c === '\n' || /\s/.test(c) ? 0 : big || WORD.test(c) ? 1 : 2);

export type VimMode = 'normal' | 'insert' | 'visual' | 'vline';

export class Vim {
  ed: Editor;
  mode: VimMode;
  count: string;
  /** pending keys: an operator, "g", "f"/"t"… waiting for more */
  pending: string;
  register: { text: string; linewise: boolean };
  goalCol: number;
  vAnchor: number;
  /** last f/t/F/T for ; and , */
  lastFind: { key: string; char: string } | null;
  /** the moving end of a visual selection */
  visualHead: number | undefined;
  countGiven: boolean;
  busy: boolean;
  cmdline: HTMLElement | null;
  status: HTMLElement;
  keys: (e: KeyboardEvent) => boolean;
  prevCaret: Editor['options']['caretStyle'];
  offSel: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.mode = 'normal';
    this.count = '';
    this.pending = '';
    this.register = { text: '', linewise: false };
    this.goalCol = -1;
    this.vAnchor = 0;
    this.lastFind = null;
    this.visualHead = undefined;
    this.countGiven = false;
    this.busy = false;
    this.cmdline = null;
    this.status = document.createElement('div');
    this.status.className = 'ce-vim-status';
    ed.host.append(this.status);
    this.keys = (e: KeyboardEvent) => this.onKey(e);
    ed.keyInterceptors.unshift(this.keys);
    this.prevCaret = ed.options.caretStyle;
    this.offSel = ed.on('selection', () => { if (this.mode === 'normal' && !this.busy) this.clampCaret(); });
    this.setMode('normal');
  }
  dispose() {
    const i = this.ed.keyInterceptors.indexOf(this.keys);
    if (i >= 0) this.ed.keyInterceptors.splice(i, 1);
    this.offSel();
    this.status.remove();
    this.cmdline?.remove();
    this.ed.host.classList.remove('ce-vim-normal', 'ce-vim-insert', 'ce-vim-visual');
    this.ed.setOption('caretStyle', this.prevCaret);
  }

  setMode(mode: VimMode) {
    const ed = this.ed;
    this.mode = mode;
    this.count = ''; this.pending = '';
    ed.host.classList.toggle('ce-vim-normal', mode === 'normal');
    ed.host.classList.toggle('ce-vim-insert', mode === 'insert');
    ed.host.classList.toggle('ce-vim-visual', mode === 'visual' || mode === 'vline');
    ed.setOption('caretStyle', mode === 'insert' ? this.prevCaret : 'block');
    if (mode === 'normal') { const h = ed.mainRange.head; this.place(h); }
    this.show();
  }
  show() {
    const p = this.ed.phrases;
    const label = { normal: '', insert: p.vimInsert, visual: p.vimVisual, vline: p.vimVisualLine }[this.mode];
    this.status.textContent = (label ? `-- ${label} --  ` : '') + this.count + this.pending;
    this.status.hidden = !this.status.textContent;
  }

  /* ------------------------------------------------------------ positions */

  get doc() { return this.ed.doc; }
  get head() { return (this.mode === 'visual' || this.mode === 'vline') && this.visualHead !== undefined ? this.visualHead : this.ed.mainRange.head; }
  lineOf(pos: number) { return this.doc.lineAt(pos); }
  /** Normal mode never rests on a line's end (unless the line is empty). */
  clamp(pos: number) {
    const l = this.lineOf(pos), ls = this.doc.lineStart(l), len = this.doc.line(l).length;
    return Math.min(pos, ls + Math.max(0, len - 1));
  }
  clampCaret() {
    const r = this.ed.mainRange;
    if (r.anchor !== r.head || this.ed.sel.ranges.length > 1) return;
    const c = this.clamp(r.head);
    if (c !== r.head) this.place(c);
  }
  place(pos: number) {
    this.busy = true;
    const p = this.mode === 'normal' ? this.clamp(pos) : pos;
    this.ed.setSelection([{ anchor: p, head: p }], 0, { kind: 'vim' });
    this.busy = false;
  }
  /** Character at a document offset ('\n' between lines). */
  ch(pos: number): string | undefined { const d = this.doc, l = d.lineAt(pos), c = pos - d.lineStart(l); return c < d.line(l).length ? d.line(l)[c] : pos < d.length ? '\n' : undefined; }
  firstNonBlank(line: number) { const t = this.doc.line(line); return this.doc.lineStart(line) + (t.length - t.trimStart().length); }

  /* ------------------------------------------------------------ motions */

  motion(key: string, n: number, pos: number): Motion | null {
    const d = this.doc, line = this.lineOf(pos), ls = d.lineStart(line), le = d.lineEnd(line);
    switch (key) {
      case 'h': case 'ArrowLeft': case 'Backspace': return { to: Math.max(ls, pos - n) };
      case 'l': case 'ArrowRight': case ' ': return { to: Math.min(le, pos + n) };
      case 'j': case 'ArrowDown': case 'k': case 'ArrowUp': {
        const dir = key === 'j' || key === 'ArrowDown' ? 1 : -1;
        const target = Math.max(0, Math.min(d.lineCount - 1, line + dir * n));
        if (this.goalCol < 0) this.goalCol = pos - ls;
        return { to: d.lineStart(target) + Math.min(this.goalCol, d.line(target).length), linewise: true, keepGoal: true };
      }
      case '0': case 'Home': return { to: ls };
      case '^': return { to: this.firstNonBlank(line) };
      case '$': case 'End': { const t = Math.min(d.lineCount - 1, line + n - 1); return { to: d.lineEnd(t), inclusive: true }; }
      case 'G': { const t = this.countGiven ? Math.min(d.lineCount, n) - 1 : d.lineCount - 1; return { to: this.firstNonBlank(t), linewise: true }; }
      case 'gg': { const t = this.countGiven ? Math.min(d.lineCount, n) - 1 : 0; return { to: this.firstNonBlank(t), linewise: true }; }
      case 'w': case 'W': { let p = pos; for (let i = 0; i < n; i++) p = this.wordStart(p, key === 'W'); return { to: p }; }
      case 'b': case 'B': { let p = pos; for (let i = 0; i < n; i++) p = this.wordBack(p, key === 'B'); return { to: p }; }
      case 'e': case 'E': { let p = pos; for (let i = 0; i < n; i++) p = this.wordEnd(p, key === 'E'); return { to: p, inclusive: true }; }
      case '%': {
        const t = d.line(line);
        for (let c = pos - ls; c < t.length; c++) if ('()[]{}'.includes(t[c])) { const pr = bracketPair(this.ed, ls + c + 1) ?? bracketPair(this.ed, ls + c); if (pr) { const other = pr[0] === ls + c ? pr[1] : pr[0]; return { to: other, inclusive: true }; } }
        return null;
      }
      case '}': case '{': {
        const dir = key === '}' ? 1 : -1;
        let l = line;
        for (let i = 0; i < n; i++) { l += dir; while (l > 0 && l < d.lineCount - 1 && d.line(l).trim()) l += dir; }
        l = Math.max(0, Math.min(d.lineCount - 1, l));
        return { to: d.lineStart(l) };
      }
      default: return null;
    }
  }
  wordStart(p: number, big: boolean) {
    const end = this.doc.length, c0 = cls(this.ch(p), big);
    if (c0) while (p < end && cls(this.ch(p), big) === c0) p++;
    while (p < end && cls(this.ch(p), big) === 0) { if (this.ch(p) === '\n' && this.ch(p + 1) === '\n') return p + 1; p++; }
    return p;
  }
  wordBack(p: number, big: boolean) {
    if (p > 0) p--;
    while (p > 0 && cls(this.ch(p), big) === 0) p--;
    const c = cls(this.ch(p), big);
    while (p > 0 && cls(this.ch(p - 1), big) === c && c) p--;
    return p;
  }
  wordEnd(p: number, big: boolean) {
    const end = this.doc.length;
    if (p < end) p++;
    while (p < end && cls(this.ch(p), big) === 0) p++;
    const c = cls(this.ch(p), big);
    while (p + 1 < end && cls(this.ch(p + 1), big) === c && c) p++;
    return p;
  }
  /** f t F T: a character on the line. */
  findMotion(key: string, char: string, n: number, pos: number): Motion | null {
    const d = this.doc, line = this.lineOf(pos), ls = d.lineStart(line), t = d.line(line);
    let c = pos - ls;
    for (let i = 0; i < n; i++) {
      const forward = key === 'f' || key === 't';
      const start = forward ? c + 1 + (key === 't' && i === 0 ? 1 : 0) : c - 1 - (key === 'T' && i === 0 ? 1 : 0);
      const found = forward ? t.indexOf(char, start) : t.lastIndexOf(char, start);
      if (found < 0) return null;
      c = found;
    }
    const to = key === 't' ? c - 1 : key === 'T' ? c + 1 : c;
    return { to: ls + to, inclusive: key === 'f' || key === 't' };
  }

  /* ------------------------------------------------------------ editing */

  edit(from: number, to: number, insert: string, caret?: number) {
    this.busy = true;
    const at = caret ?? from;
    this.ed.dispatch({ changes: [{ from, to, insert }], selection: { ranges: [{ anchor: at, head: at }], main: 0 }, kind: 'vim' });
    this.busy = false;
  }
  yank(text: string, linewise: boolean) {
    this.register = { text, linewise };
    navigator.clipboard?.writeText(text).catch(() => {});
  }
  /** Applies an operator to [from, to). */
  operate(op: string, from: number, to: number, linewise: boolean) {
    const d = this.doc;
    if (linewise) {
      const l0 = this.lineOf(from), l1 = this.lineOf(Math.max(from, to - (to > from && to === d.lineStart(this.lineOf(to)) ? 1 : 0)));
      from = d.lineStart(l0);
      to = l1 + 1 < d.lineCount ? d.lineStart(l1 + 1) : d.length;
      if (op === '>' || op === '<') {
        this.busy = true;
        this.ed.setSelection([{ anchor: from, head: d.lineEnd(l1) }], 0, { kind: 'vim' });
        this.ed.execCommand(op === '>' ? 'indentMore' : 'indentLess');
        this.busy = false;
        this.place(this.firstNonBlank(l0));
        return;
      }
      const text = d.slice(from, to);
      this.yank(text.endsWith('\n') ? text : text + '\n', true);
      if (op === 'y') { this.place(Math.min(from, this.head)); return; }
      if (op === 'c') {
        const indent = d.line(l0).slice(0, d.line(l0).length - d.line(l0).trimStart().length);
        const end = l1 + 1 < d.lineCount ? to - 1 : to;
        this.edit(from, end, indent, from + indent.length);
        this.setMode('insert');
        return;
      }
      // d: the lines go; at the end of the document the line break before them goes too.
      if (to === d.length && from > 0 && l1 + 1 >= d.lineCount) from--;
      this.edit(from, to, '');
      this.place(this.firstNonBlank(Math.min(l0, this.doc.lineCount - 1)));
      return;
    }
    if (to <= from) return;
    this.yank(d.slice(from, to), false);
    if (op === 'y') { this.place(from); return; }
    this.edit(from, to, '');
    if (op === 'c') this.setMode('insert');
    else this.place(from);
  }
  /** p / P. */
  paste(before: boolean, n: number) {
    const d = this.doc, r = this.register, pos = this.head;
    if (!r.text) return;
    const text = r.text.repeat(n);
    if (r.linewise) {
      const line = this.lineOf(pos);
      if (before) { const at = d.lineStart(line); this.edit(at, at, text); this.place(this.firstNonBlank(line)); }
      else if (line + 1 < d.lineCount) { const at = d.lineStart(line + 1); this.edit(at, at, text); this.place(this.firstNonBlank(line + 1)); }
      else { const at = d.length; this.edit(at, at, '\n' + text.replace(/\n$/, '')); this.place(this.firstNonBlank(line + 1)); }
      return;
    }
    const at = before || d.line(this.lineOf(pos)).length === 0 ? pos : pos + 1;
    this.edit(at, at, text, at + text.length - 1);
  }

  /* ------------------------------------------------------------ keys */

  onKey(e: KeyboardEvent): boolean {
    if (!this.ed.options.keymapMode || this.ed.options.keymapMode !== 'vim') return false;
    if (e.isComposing || ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return false;
    const key = e.key;
    const esc = key === 'Escape' || (e.ctrlKey && (key === '[' || key === 'c'));
    if (this.mode === 'insert') {
      if (!esc) return false;
      this.ed.completion?.close?.();
      const h = this.ed.mainRange.head, ls = this.doc.lineStart(this.lineOf(h));
      this.setMode('normal');
      if (h > ls) this.place(h - 1);
      return true;
    }
    if (esc) { if (this.mode !== 'normal') { const h = this.head; this.setMode('normal'); this.place(h); } else { this.count = ''; this.pending = ''; this.show(); } return true; }
    // Ctrl/Meta shortcuts other than Vim's own go to the editor (Ctrl+S, Ctrl+F…).
    if ((e.ctrlKey || e.metaKey) && !['r', 'd', 'u'].includes(key)) return false;
    if (e.ctrlKey && key === 'r') { this.repeat(() => this.ed.execCommand('redo')); this.clampCaret(); return true; }
    if (e.ctrlKey && (key === 'd' || key === 'u')) {
      const s = this.ed.els.scroller, half = Math.floor(s.clientHeight / this.ed.layout.lineHeight / 2);
      const m = this.motion(key === 'd' ? 'j' : 'k', half, this.head);
      if (m) this.moveTo(m);
      return true;
    }
    if (key.length > 1 && !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Backspace', 'Enter', 'Delete'].includes(key)) return false;
    this.handle(key === 'Enter' ? 'j' : key === 'Delete' ? 'x' : key);
    this.show();
    return true;
  }
  repeat(fn: () => void) { const n = Math.max(1, Number(this.count) || 1); this.count = ''; for (let i = 0; i < n; i++) fn(); }

  moveTo(m: Motion) {
    if (!m.keepGoal) this.goalCol = -1;
    if (this.mode === 'visual' || this.mode === 'vline') { this.visualHead = m.to; this.drawVisual(); return; }
    this.place(m.to);
  }
  drawVisual() {
    const d = this.doc, a = this.vAnchor, h = this.visualHead ?? a;
    this.busy = true;
    if (this.mode === 'vline') {
      const l0 = this.lineOf(Math.min(a, h)), l1 = this.lineOf(Math.max(a, h));
      const r = h >= a ? { anchor: d.lineStart(l0), head: d.lineEnd(l1) } : { anchor: d.lineEnd(l1), head: d.lineStart(l0) };
      this.ed.setSelection([r], 0, { kind: 'vim' });
    } else {
      // Inclusive: the character under the head is selected too.
      this.ed.setSelection([h >= a ? { anchor: a, head: Math.min(d.length, h + 1) } : { anchor: Math.min(d.length, a + 1), head: h }], 0, { kind: 'vim' });
    }
    this.busy = false;
  }
  /** The visual selection as [from, to). */
  visualRange() {
    const d = this.doc, a = this.vAnchor, h = this.visualHead ?? a;
    if (this.mode === 'vline') return { from: d.lineStart(this.lineOf(Math.min(a, h))), to: d.lineEnd(this.lineOf(Math.max(a, h))), linewise: true };
    return { from: Math.min(a, h), to: Math.min(d.length, Math.max(a, h) + 1), linewise: false };
  }

  handle(key: string) {
    const ed = this.ed, d = this.doc;
    // Counts: 1-9 start one, 0 continues it (alone, 0 is "line start").
    if (/^[1-9]$/.test(key) || (key === '0' && this.count && !/[fFtTr]$/.test(this.pending))) { if (!/[fFtTr]$/.test(this.pending)) { this.count += key; return; } }
    this.countGiven = !!this.count;
    const n = Math.max(1, Number(this.count) || 1);
    const pend = this.pending;
    // Waiting for a character (f t F T r).
    if (/[fFtT]$/.test(pend) || pend.endsWith('r')) {
      const op = pend.slice(0, -1), kind = pend.slice(-1);
      this.pending = ''; this.count = '';
      if (kind === 'r') { if (key.length === 1) this.replaceChars(key, n); return; }
      this.lastFind = { key: kind, char: key };
      const m = this.findMotion(kind, key, n, this.head);
      if (m) this.applyMotion(op, m);
      return;
    }
    if (pend === 'g' || pend.endsWith('g')) {
      const op = pend.slice(0, -1);
      this.pending = ''; this.count = '';
      if (key === 'g') { const m = this.motion('gg', n, this.head); if (m) this.applyMotion(op, m); }
      return;
    }
    const visual = this.mode === 'visual' || this.mode === 'vline';
    // Operators.
    if ('dcy<>'.includes(key) && key.length === 1) {
      if (visual) { const r = this.visualRange(); const h = r.from; this.setMode('normal'); this.place(h); this.operate(key, r.from, r.to, r.linewise); return; }
      if (pend === key) { // dd cc yy >> <<
        const line = this.lineOf(this.head), last = Math.min(d.lineCount - 1, line + n - 1);
        this.pending = ''; this.count = '';
        this.operate(key, d.lineStart(line), d.lineEnd(last), true);
        return;
      }
      if (!pend) { this.pending = key; return; }
    }
    if ('fFtT'.includes(key) && key.length === 1) { this.pending = pend + key; return; }
    if (key === 'g') { this.pending = pend + 'g'; return; }
    if (key === 'r' && !pend && !visual) { this.pending = 'r'; return; }
    if (key === ';' || key === ',') {
      if (!this.lastFind) return;
      const k = key === ';' ? this.lastFind.key : ({ f: 'F', F: 'f', t: 'T', T: 't' })[this.lastFind.key] ?? 'f';
      const m = this.findMotion(k, this.lastFind.char, n, this.head);
      this.count = '';
      if (m) this.applyMotion(pend, m);
      this.pending = '';
      return;
    }
    // Motions (with or without an operator).
    const m = this.motion(key, n, this.head);
    if (m) {
      this.count = '';
      // "cw" changes to the end of the word, like "ce".
      if (pend === 'c' && (key === 'w' || key === 'W') && cls(this.ch(this.head), key === 'W')) { const e = this.motion(key === 'w' ? 'e' : 'E', n, this.head); if (e) { this.pending = ''; this.applyMotion('c', e); return; } }
      this.pending = '';
      // An operator with w/W stops at the end of the line (dw on the last word keeps the line break).
      if (pend && (key === 'w' || key === 'W')) {
        const le = d.lineEnd(this.lineOf(this.head));
        if (m.to > le && this.head < le) m.to = le;
      }
      this.applyMotion(pend, m);
      return;
    }
    this.pending = '';
    const h = this.head, line = this.lineOf(h), ls = d.lineStart(line), le = d.lineEnd(line);
    if (visual) { this.visualKey(key, n); this.count = ''; return; }
    this.count = '';
    switch (key) {
      case 'i': this.setMode('insert'); break;
      case 'a': this.setMode('insert'); this.place(Math.min(le, h + (d.line(line).length ? 1 : 0))); break;
      case 'I': this.setMode('insert'); this.place(this.firstNonBlank(line)); break;
      case 'A': this.setMode('insert'); this.place(le); break;
      case 'o': case 'O': {
        const indent = d.line(line).slice(0, d.line(line).length - d.line(line).trimStart().length);
        if (key === 'o') this.edit(le, le, '\n' + indent, le + 1 + indent.length);
        else this.edit(ls, ls, indent + '\n', ls + indent.length);
        this.setMode('insert');
        break;
      }
      case 'x': if (le > ls) this.operate('d', h, Math.min(le, h + n), false); break;
      case 'X': if (h > ls) this.operate('d', Math.max(ls, h - n), h, false); break;
      case 'D': this.operate('d', h, le, false); this.clampCaret(); break;
      case 'C': this.operate('c', h, le, false); break;
      case 's': this.operate('c', h, Math.min(le, h + n), false); break;
      case 'S': this.operate('c', ls, d.lineEnd(Math.min(d.lineCount - 1, line + n - 1)), true); break;
      case '~': this.toggleCase(h, Math.min(le, h + n)); break;
      case 'J': for (let i = 0; i < Math.max(1, n - 1); i++) ed.execCommand('joinLines'); this.clampCaret(); break;
      case 'p': this.paste(false, n); break;
      case 'P': this.paste(true, n); break;
      case 'u': for (let i = 0; i < n; i++) ed.execCommand('undo'); this.clampCaret(); break;
      case 'v': case 'V': this.mode = key === 'v' ? 'visual' : 'vline'; this.setVisual(key === 'v' ? 'visual' : 'vline'); break;
      case '/': case '?': ed.execCommand('find'); break;
      case 'n': for (let i = 0; i < n; i++) ed.execCommand('findNext'); break;
      case 'N': for (let i = 0; i < n; i++) ed.execCommand('findPrev'); break;
      case '*': ed.execCommand('selectNextOccurrence'); break;
      case ':': this.openCmdline(); break;
      default: break;
    }
  }
  setVisual(mode: 'visual' | 'vline') {
    this.vAnchor = this.ed.mainRange.head;
    this.visualHead = this.vAnchor;
    this.setMode(mode);
    this.drawVisual();
  }
  /** Keys that act on the visual selection. */
  visualKey(key: string, _n: number) {
    const r = this.visualRange();
    switch (key) {
      case 'x': this.setMode('normal'); this.operate('d', r.from, r.to, r.linewise); break;
      case '~': this.setMode('normal'); this.toggleCase(r.from, r.to); break;
      case 'o': { const a = this.vAnchor; this.vAnchor = this.visualHead ?? a; this.visualHead = a; this.drawVisual(); break; }
      case 'v': case 'V': {
        const want = key === 'v' ? 'visual' : 'vline';
        if (this.mode === want) { const h = this.visualHead ?? this.vAnchor; this.setMode('normal'); this.place(h); }
        else { this.mode = want; this.setMode(want); this.drawVisual(); }
        break;
      }
      case 'p': { const reg = this.register, text = reg.linewise && !r.linewise ? reg.text.replace(/\n$/, '') : reg.text; this.setMode('normal'); this.edit(r.from, r.to, text); break; }
      case ':': this.openCmdline("'<,'>"); break;
      default: break;
    }
  }
  applyMotion(op: string, m: Motion) {
    if (!op) { this.moveTo(m); return; }
    const h = this.head, a = Math.min(h, m.to), b = Math.max(h, m.to);
    this.operate(op, a, m.inclusive ? Math.min(this.doc.length, b + 1) : b, !!m.linewise);
  }
  replaceChars(c: string, n: number) {
    const h = this.head, le = this.doc.lineEnd(this.lineOf(h));
    if (h + n > le) return;
    this.edit(h, h + n, c.repeat(n), h + n - 1);
  }
  toggleCase(from: number, to: number) {
    const t = this.doc.slice(from, to);
    const s = [...t].map((ch) => (ch === ch.toLocaleUpperCase('tr') ? ch.toLocaleLowerCase('tr') : ch.toLocaleUpperCase('tr'))).join('');
    this.edit(from, to, s, Math.min(to, this.doc.lineEnd(this.lineOf(from))));
  }

  /* ------------------------------------------------------------ command line */

  openCmdline(prefix = '') {
    const ed = this.ed;
    this.cmdline?.remove();
    const box = document.createElement('div');
    box.className = 'ce-vim-cmd';
    const input = document.createElement('input');
    input.value = prefix;
    input.spellcheck = false;
    box.append(':', input);
    ed.host.append(box);
    this.cmdline = box;
    const done = (run: boolean) => {
      const v = input.value.trim();
      box.remove(); this.cmdline = null;
      if (this.mode !== 'normal') this.setMode('normal');
      ed.focus();
      if (run && v) this.exCommand(v);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); done(true); }
      else if (e.key === 'Escape') { e.preventDefault(); done(false); }
      e.stopPropagation();
    });
    input.addEventListener('blur', () => { if (this.cmdline === box) done(false); });
    input.focus();
  }
  exCommand(cmd: string) {
    const ed = this.ed, d = this.doc;
    if (/^\d+$/.test(cmd)) { const l = Math.min(d.lineCount, Math.max(1, Number(cmd))) - 1; this.place(this.firstNonBlank(l)); ed.scrollToCaret(true); return; }
    if (cmd === 'w') { ed.save(); ed.toast(ed.phrases.vimSaved); return; }
    if (cmd === 'q' || cmd === 'q!') { ed.emit('quit'); return; }
    if (cmd === 'wq' || cmd === 'x') { ed.save().then(() => ed.emit('quit')); return; }
    const sub = /^(%|'<,'>)?s\/((?:\\\/|[^/])*)\/((?:\\\/|[^/])*)\/?([gi]*)$/.exec(cmd);
    if (sub) {
      const [, scope, pat, rep, flags] = sub;
      let re: RegExp;
      try { re = new RegExp(pat.replace(/\\\//g, '/'), flags.includes('i') ? 'g' + 'i' : 'g'); } catch { ed.toast(ed.phrases.badRegex, 'warn'); return; }
      const line = this.lineOf(this.head);
      const [l0, l1] = scope === '%' ? [0, d.lineCount - 1] : [line, line];
      const changes: Change[] = [];
      for (let l = l0; l <= l1; l++) {
        const t = d.line(l);
        const out = flags.includes('g') ? t.replace(re, rep.replace(/\\\//g, '/')) : t.replace(new RegExp(re.source, re.flags.replace('g', '')), rep.replace(/\\\//g, '/'));
        if (out !== t) changes.push({ from: d.lineStart(l), to: d.lineEnd(l), insert: out });
      }
      if (changes.length) ed.dispatch({ changes, kind: 'vim-substitute' });
      ed.announce(ed.phrases.vimSubstituted.replace('{n}', String(changes.length)));
      return;
    }
    ed.toast(ed.phrases.vimUnknown.replace('{cmd}', cmd), 'warn');
  }
}

/* ------------------------------------------------------------------ emacs */

/** Emacs keys: the common ones, mapped onto the editor's commands. */
const EMACS: Record<string, string> = {
  'C-f': 'cursorRight', 'C-b': 'cursorLeft', 'C-n': 'cursorDown', 'C-p': 'cursorUp', 'C-a': 'cursorLineStart', 'C-e': 'cursorLineEnd',
  'M-f': 'cursorWordRight', 'M-b': 'cursorWordLeft', 'C-v': 'cursorPageDown', 'M-v': 'cursorPageUp', 'M-<': 'cursorDocStart', 'M->': 'cursorDocEnd',
  'C-d': 'deleteRight', 'M-d': 'deleteWordRight', 'M-Backspace': 'deleteWordLeft', 'C-/': 'undo', 'C-_': 'undo', 'C-s': 'find', 'C-r': 'find',
  'C-x u': 'undo', 'C-x h': 'selectAll', 'M-x': 'commandPalette',
};

export class Emacs {
  ed: Editor;
  prefix: string;
  mark: number;
  kill: string;
  keys: (e: KeyboardEvent) => boolean;
  constructor(ed: Editor) {
    this.ed = ed;
    this.prefix = '';
    this.mark = -1;
    this.kill = '';
    this.keys = (e: KeyboardEvent) => this.onKey(e);
    ed.keyInterceptors.unshift(this.keys);
  }
  dispose() { const i = this.ed.keyInterceptors.indexOf(this.keys); if (i >= 0) this.ed.keyInterceptors.splice(i, 1); }
  onKey(e: KeyboardEvent): boolean {
    const ed = this.ed;
    if (ed.options.keymapMode !== 'emacs' || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return false;
    if (!e.ctrlKey && !e.altKey && !this.prefix) return false;
    const k = (e.ctrlKey ? 'C-' : '') + (e.altKey ? 'M-' : '') + (e.key.length === 1 ? e.key.toLowerCase() : e.key).replace(/^</, '<');
    const name = this.prefix ? this.prefix + ' ' + k : k;
    if (k === 'C-x' && !this.prefix) { this.prefix = 'C-x'; return true; }
    this.prefix = '';
    const m = ed.mainRange;
    switch (name) {
      case 'C- ': case 'C-Space': this.mark = m.head; ed.announce(ed.phrases.emacsMark); return true;
      case 'C-g': this.mark = -1; ed.setSelection([{ anchor: m.head, head: m.head }], 0); return true;
      case 'C-k': { // kill to the end of the line (the line break when already there)
        const le = ed.doc.lineEnd(ed.doc.lineAt(m.head)), to = m.head === le ? Math.min(ed.doc.length, le + 1) : le;
        this.kill = ed.doc.slice(m.head, to);
        navigator.clipboard?.writeText(this.kill).catch(() => {});
        ed.dispatch({ changes: [{ from: m.head, to, insert: '' }], kind: 'emacs-kill' });
        return true;
      }
      case 'C-w': case 'M-w': { // kill / copy the region from the mark
        if (this.mark < 0) return true;
        const a = Math.min(this.mark, m.head), b = Math.max(this.mark, m.head);
        this.kill = ed.doc.slice(a, b);
        navigator.clipboard?.writeText(this.kill).catch(() => {});
        if (name === 'C-w') ed.dispatch({ changes: [{ from: a, to: b, insert: '' }], selection: { ranges: [{ anchor: a, head: a }], main: 0 }, kind: 'emacs-kill' });
        this.mark = -1;
        return true;
      }
      case 'C-y': if (this.kill) ed.dispatch({ changes: [{ from: m.head, to: m.head, insert: this.kill }], selection: { ranges: [{ anchor: m.head + this.kill.length, head: m.head + this.kill.length }], main: 0 }, kind: 'emacs-yank' }); return true;
      case 'C-x C-s': ed.save(); ed.toast(ed.phrases.vimSaved); return true;
      case 'C-l': ed.scrollToCaret(true); return true;
      default: break;
    }
    const cmd = EMACS[name];
    if (!cmd) return false;
    // With a mark set, motions extend the region (like transient-mark-mode).
    ed.execCommand(cmd);
    if (this.mark >= 0 && cmd.startsWith('cursor')) { const h = ed.mainRange.head; ed.setSelection([{ anchor: this.mark, head: h }], 0); }
    return true;
  }
}

export const VIM_CSS = `
.ce-vim-status{position:absolute;right:14px;bottom:8px;z-index:6;padding:2px 8px;border-radius:6px;font-family:system-ui,sans-serif;font-size:12px;font-weight:600;
 background:var(--ce-panel-bg,#fff);color:var(--ce-accent,#2563eb);box-shadow:0 1px 4px rgba(0,0,0,.15);pointer-events:none}
.ce-vim-status[hidden]{display:none}
.ce-vim-cmd{position:absolute;left:0;right:0;bottom:0;z-index:30;display:flex;align-items:center;gap:2px;padding:4px 10px;font-family:var(--ce-font,monospace);
 background:var(--ce-panel-bg,#fff);border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.15))}
.ce-vim-cmd input{flex:1;font:inherit;border:0;outline:none;background:transparent;color:inherit}
`;
