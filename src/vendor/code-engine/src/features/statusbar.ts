// Status bar under the text: caret line and column (click: go to line), selection size, words and
// reading time, language, line ending (click: switch LF / CRLF) and indentation (click: spaces /
// tabs). Counting the words of a large file waits until typing pauses.
// Also: TODO / FIXME / HACK / NOTE in comments are marked, and listed in the bottom panel.
import { encodingLabel } from './encoding.ts';
import { textStats } from './texttools.ts';
import type { Editor } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import type { VisibleRow } from '../editor.ts';

/** How language names are shown. */
const LANG_NAMES: Record<string, string> = { javascript: 'JavaScript', json: 'JSON', css: 'CSS', html: 'HTML', sql: 'SQL', yaml: 'YAML', php: 'PHP', csv: 'CSV', csharp: 'C#', plain: 'Düz metin' };

const TODO_RE = /\b(TODO|FIXME|HACK|XXX|BUG|NOTE)\b[:\s]*(.*)$/;

export type TodoItem = { line: number; col: number; word: string; text: string };

export class StatusBar {
  ed: Editor;
  el: HTMLElement;
  stats: { words: number; minutes: number } | null = null;
  timer = 0;
  sig = '';
  /** words per line text */
  wordCache: Map<string, number> = new Map();
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.el = document.createElement('div');
    this.el.className = 'ce-status';
    this.el.setAttribute('role', 'status');
    ed.host.append(this.el);
    const offs = [
      ed.on('update', () => this.draw()),
      ed.on('change', () => { clearTimeout(this.timer); this.timer = window.setTimeout(() => { this.stats = null; this.draw(); }, ed.doc.length > 200000 ? 800 : 250); }),
    ];
    this.off = () => offs.forEach((f) => f());
    this.el.addEventListener('mousedown', (e) => e.preventDefault());
    // Keyboard: the parts are buttons (F6 reaches the status bar).
    this.el.addEventListener('keydown', (e) => {
      const act = (e.target as HTMLElement).closest('[data-act]')?.getAttribute('data-act');
      if (act && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.onClick(act); }
      else if (e.key === 'Escape') { e.preventDefault(); this.ed.focus(); }
    });
    this.el.addEventListener('click', (e) => this.onClick((e.target as HTMLElement).closest('[data-act]')?.getAttribute('data-act') ?? ''));
    ed.decorationSources.push((e, visible, rects) => this.decorateTodos(visible, rects));
  }
  dispose() { clearTimeout(this.timer); this.off(); this.el.remove(); }
  /** Draws again even when nothing it watches changed (encoding). */
  redraw() { this.sig = ''; this.draw(); }

  draw() {
    const ed = this.ed, o = ed.options, p = ed.phrases;
    ed.host.classList.toggle('ce-has-status', !!o.statusBar);
    this.el.hidden = !o.statusBar;
    if (!o.statusBar) return;
    const m = ed.mainRange, line = ed.doc.lineAt(m.head), col = m.head - ed.doc.lineStart(line);
    // Large file mode: no word count (it reads the whole text), a badge instead.
    if (ed.large?.on) this.stats = { words: 0, minutes: 0 };
    if (!this.stats) {
      // Words of the whole text: the exact Unicode word breaker for small texts (it is slow: seconds
      // for a megabyte), a run-of-letters count for larger ones (milliseconds, nearly the same).
      const n = ed.doc.length;
      let words: number;
      if (n < 60000) words = textStats(ed.getValue()).words;
      else {
        // Counted per line and kept by the line's text: after an edit only the changed lines count again.
        words = 0;
        if (this.wordCache.size > 100000) this.wordCache.clear();
        for (const l of ed.doc.allLines()) {
          let c = this.wordCache.get(l);
          if (c === undefined) { c = l.match(/[\p{L}\p{N}_]+/gu)?.length ?? 0; this.wordCache.set(l, c); }
          words += c;
        }
      }
      this.stats = { words, minutes: Math.max(words ? 1 : 0, Math.round(words / 200)) };
    }
    const sel = ed.sel.ranges.reduce((n, r) => n + Math.abs(r.head - r.anchor), 0);
    const fmt = (n: number) => n.toLocaleString(o.locale);
    const parts: string[][] = [
      ['goto', p.statusLineCol.replace('{line}', fmt(line + 1)).replace('{col}', fmt(col + 1))],
      ...(ed.sel.ranges.length > 1 ? [['', p.statusCarets.replace('{n}', fmt(ed.sel.ranges.length))]] : []),
      ...(sel ? [['', p.statusSelected.replace('{n}', fmt(sel))]] : []),
      ['spacer', ''],
      ed.large?.on ? ['large', p.largeBadge] : ['', p.statusWords.replace('{n}', fmt(this.stats.words)).replace('{min}', fmt(this.stats.minutes))],
      ['indent', o.insertSpaces ? p.statusSpaces.replace('{n}', String(o.tabSize)) : p.statusTabs.replace('{n}', String(o.tabSize))],
      ...(ed.csv?.active ? [['', ed.csv.statusText() ?? '']] : []),
      ...(ed.plugins?.status ?? []).map((s) => { let t = ''; try { t = s.text(ed); } catch { /* skip */ } return ['plugin:' + s.id, t]; }),
      ['enc', encodingLabel(ed.encoding)],
      ['eol', ed.eol === '\r\n' ? 'CRLF' : 'LF'],
      ['', LANG_NAMES[ed.lang.name] ?? ed.lang.name.charAt(0).toUpperCase() + ed.lang.name.slice(1)],
    ];
    const sig = parts.map((x) => x.join(':')).join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    this.el.replaceChildren(...parts.map(([act, text]) => {
      const s = document.createElement('span');
      if (act === 'spacer') { s.className = 'ce-status-spacer'; return s; }
      s.textContent = text;
      if (act) { s.dataset.act = act; s.className = 'ce-status-btn'; s.tabIndex = 0; s.setAttribute('role', 'button'); }
      return s;
    }));
  }
  onClick(act: string) {
    const ed = this.ed;
    if (act === 'goto') ed.execCommand('gotoLine');
    else if (act.startsWith('plugin:')) ed.plugins.status.find((s) => 'plugin:' + s.id === act)?.onClick?.(ed);
    else if (act === 'large') ed.large.toggle();
    else if (act === 'enc') ed.execCommand('changeEncoding');
    else if (act === 'eol') { ed.setOption('lineEnding', ed.eol === '\r\n' ? 'lf' : 'crlf'); this.sig = ''; this.draw(); }
    else if (act === 'indent') { ed.setOption('insertSpaces', !ed.options.insertSpaces); this.sig = ''; this.draw(); }
  }

  /* ------------------------------------------------------------ TODO / FIXME */

  /** Every TODO-like word in a comment: [{line, col, word, text}]. */
  todos(): TodoItem[] {
    const ed = this.ed, out: TodoItem[] = [];
    for (let i = 0; i < ed.doc.lineCount; i++) {
      const t = ed.doc.line(i);
      if (!/TODO|FIXME|HACK|XXX|BUG|NOTE/.test(t)) continue;
      for (const tok of ed.hl.tokens(i).tokens) {
        if (tok.c !== 'c') continue;
        const m = TODO_RE.exec(t.slice(tok.from, tok.to));
        if (m) { out.push({ line: i, col: tok.from + m.index, word: m[1], text: m[2].replace(/\*\/\s*$/, '').trim() }); break; }
      }
    }
    return out;
  }
  showTodos() {
    const ed = this.ed, list = this.todos();
    const items = list.map((x) => ({ label: `${x.word}: ${x.text || '—'}`, pos: ed.doc.lineStart(x.line) + x.col, icon: x.word === 'FIXME' || x.word === 'BUG' ? '⚠' : '☐' }));
    ed.bottom.show('todos', ed.phrases.todoTitle.replace('{n}', String(items.length)), items, ed.phrases.todoNone);
    return true;
  }
  /** The keyword itself is marked in visible comments. */
  decorateTodos(visible: VisibleRow[], rects: Rect[]) {
    if (!this.ed.options.todoHighlights) return;
    const ed = this.ed, seen = new Set<number>();
    for (const v of visible) {
      if (seen.has(v.line)) continue;
      seen.add(v.line);
      const t = ed.doc.line(v.line);
      if (!/TODO|FIXME|HACK|XXX|BUG|NOTE/.test(t)) continue;
      for (const tok of ed.hl.tokens(v.line).tokens) {
        if (tok.c !== 'c') continue;
        const m = TODO_RE.exec(t.slice(tok.from, tok.to));
        if (!m) continue;
        const from = v.ls + tok.from + m.index;
        for (const w of visible) if (w.line === v.line) ed.rowRects(w, from, from + m[1].length, 'ce-todo ce-todo-' + m[1].toLowerCase(), rects);
      }
    }
  }
}

export const STATUS_CSS = `
.ce-status{position:absolute;left:0;right:0;bottom:0;z-index:21;height:22px;display:flex;align-items:center;gap:2px;padding:0 6px;box-sizing:border-box;
 font-family:system-ui,sans-serif;font-size:11.5px;color:var(--ce-gutter-fg,#777);background:var(--ce-gutter-bg,#f6f6f6);border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.08));white-space:nowrap;overflow:hidden}
.ce-status[hidden]{display:none}
.ce-status>span{padding:1px 6px;border-radius:4px}
.ce-status-btn{cursor:pointer}
.ce-status-btn:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08));color:var(--ce-fg,#222)}
.ce-status-spacer{flex:1}
.ce-has-status .ce-scroller,.ce-has-status .ce-gutter{margin-bottom:calc(var(--ce-bottom-h,0px) + 22px)}
.ce-has-status .ce-bottom{bottom:22px}
.ce-has-status .ce-vim-status{bottom:30px}
.ce-has-status .ce-vim-cmd{bottom:22px}
.ce-todo{position:absolute;border-radius:3px;background:var(--ce-todo,rgba(245,158,11,.28))}
.ce-todo-fixme,.ce-todo-bug{background:var(--ce-fixme,rgba(229,72,77,.25))}
.ce-todo-note{background:var(--ce-note,rgba(37,99,235,.18))}
`;
