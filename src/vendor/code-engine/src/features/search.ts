// Find / replace / go-to-line panel. Matching is a pure function (findMatches)
// so it can be tested and reused (e.g. multi-file search later).
import { cursor } from '../state/selection.ts';
import { mapPos } from '../state/changes.ts';
import { preserveCase } from './textops.ts';
import { findMatches } from './find.ts';
import type { Editor, VisibleRow } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { Rect } from '../view/dom-renderer.ts';

export { findMatches };

export type Query = { query: string, caseSensitive: boolean, wholeWord: boolean, regex: boolean };
type Span = { from: number, to: number };
type WorkerRes = { id: number, matches: Span[], error: string | null };

/** Replacement text for one match ($1, $& work with regex). */
export function expandReplacement(matched: string, q: Query, replacement: string) {
  if (!q.regex) return replacement;
  try {
    const re = new RegExp(q.query, 'u' + (q.caseSensitive ? '' : 'i'));
    return matched.replace(re, replacement);
  } catch { return replacement; }
}

export class SearchPanel {
  ed: Editor;
  /** finds in big documents (workerSearchSize) */
  worker: Worker | null = null;
  workerSeq = 0;
  /** document version the worker has */
  workerDoc = -1;
  docVersion = 0;
  open = false;
  mode: 'find' | 'replace' | 'goto' = 'find';
  q: Query = { query: '', caseSensitive: false, wholeWord: false, regex: false };
  matches: Span[] = [];
  current = -1;
  error: string | null = null;
  version = -1;
  el: HTMLElement | null = null;
  // Panel parts, created on first use by build(). Every method that touches them runs after build()
  // (each one starts from `if (!this.el) this.build()` or returns while `el` is null): definite assignment.
  find!: HTMLInputElement;
  repl!: HTMLInputElement;
  count!: HTMLElement;
  bCase!: HTMLButtonElement;
  bWord!: HTMLButtonElement;
  bRe!: HTMLButtonElement;
  bPrev!: HTMLButtonElement;
  bNext!: HTMLButtonElement;
  bClose!: HTMLButtonElement;
  bRepl!: HTMLButtonElement;
  bReplAll!: HTMLButtonElement;
  bSel!: HTMLButtonElement;
  bPres!: HTMLButtonElement;
  /** search only inside this range ("in selection") */
  scope: Span | null = null;
  preserveCase = false;
  openedWith: Span | null = null;
  /** previous queries (↑ / ↓ in the find field) */
  historyList: string[] = [];
  historyAt = -1;
  constructor(ed: Editor) {
    this.ed = ed;
    ed.on('change', () => { this.docVersion++; });
    ed.on('change', (c: { changes?: Change[] }) => { if (this.scope && c.changes?.length) this.scope = { from: mapPos(this.scope.from, c.changes, -1), to: mapPos(this.scope.to, c.changes, 1) }; });
    ed.on('change', () => { if (this.open && this.mode !== 'goto') this.refresh(false); });
  }

  show(mode: 'find' | 'replace' | 'goto') {
    const ed = this.ed;
    this.mode = mode;
    if (!this.el) this.build();
    const el = this.el as HTMLElement;
    el.hidden = false;
    this.open = true;
    el.dataset.mode = mode;
    const sel = ed.selectedText();
    // The selection when the panel opened: the scope for "in selection".
    const m = ed.mainRange;
    this.openedWith = { from: Math.min(m.anchor, m.head), to: Math.max(m.anchor, m.head) };
    if (mode !== 'goto' && sel.includes('\n')) this.scope = { ...this.openedWith };
    else if (mode !== 'goto' && sel && sel.length < 200) { this.q.query = sel; this.find.value = sel; }
    this.relabel();
    if (mode === 'goto') { this.find.value = ''; this.find.select(); this.find.focus(); this.update(); return; }
    this.find.focus();
    this.find.select();
    this.refresh(true);
  }
  close() {
    if (!this.el) return;
    this.el.hidden = true;
    this.open = false;
    this.matches = [];
    this.ed.render();
    this.ed.focus();
  }
  build() {
    const ed = this.ed;
    const el = document.createElement('div');
    el.className = 'ce-panel';
    el.setAttribute('role', 'search');
    const mk = (tag: string, cls: string, parent: HTMLElement) => { const e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; };
    this.find = mk('input', 'ce-find', el) as HTMLInputElement;
    this.find.type = 'text';
    this.count = mk('span', 'ce-count', el);
    this.count.setAttribute('aria-live', 'polite');
    const btn = (text: string, key: string, fn: () => void, parent: HTMLElement = el) => {
      const b = mk('button', '', parent) as HTMLButtonElement;
      b.type = 'button'; b.textContent = text; b.dataset.key = key;
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', fn);
      return b;
    };
    this.bCase = btn('Aa', 'caseSensitive', () => this.toggle('caseSensitive'));
    this.bWord = btn('ab', 'wholeWord', () => this.toggle('wholeWord'));
    this.bRe = btn('.*', 'regex', () => this.toggle('regex'));
    this.bSel = btn('⊐', 'inSelection', () => this.toggleScope());
    this.bPrev = btn('↑', 'prev', () => this.next(-1));
    this.bNext = btn('↓', 'next', () => this.next(1));
    this.bClose = btn('✕', 'close', () => this.close());
    const row2 = mk('div', 'ce-row2', el);
    this.repl = mk('input', 'ce-repl', row2) as HTMLInputElement;
    this.repl.type = 'text';
    this.bPres = btn('AB', 'preserveCase', () => { this.preserveCase = !this.preserveCase; this.relabel(); }, row2);
    this.bRepl = btn('', 'replace', () => this.replaceOne(), row2);
    this.bReplAll = btn('', 'replaceAll', () => this.replaceAll(), row2);
    this.find.addEventListener('input', () => { if (this.mode === 'goto') this.update(); else { this.q.query = this.find.value; this.refresh(true); } });
    this.find.addEventListener('keydown', (e) => this.onKey(e));
    this.repl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); if (e.ctrlKey || e.metaKey) this.replaceAll(); else this.replaceOne(); }
      else if (e.key === 'Escape') { e.preventDefault(); this.close(); }
    });
    ed.host.appendChild(el);
    this.el = el;
  }
  relabel() {
    if (!this.el) return;
    const p = this.ed.phrases;
    this.find.placeholder = this.mode === 'goto' ? p.gotoPlaceholder.replace('{n}', String(this.ed.doc.lineCount)) : p.find;
    this.find.setAttribute('aria-label', this.mode === 'goto' ? p.gotoLine : p.find);
    this.repl.placeholder = p.replaceWith;
    this.repl.setAttribute('aria-label', p.replaceWith);
    for (const [b, t] of [[this.bCase, p.caseSensitive], [this.bWord, p.wholeWord], [this.bRe, p.regex], [this.bPrev, p.prev], [this.bNext, p.next], [this.bClose, p.close]] as [HTMLButtonElement, string][]) {
      b.title = t; b.setAttribute('aria-label', t);
    }
    this.bRepl.textContent = p.replace;
    this.bReplAll.textContent = p.replaceAll;
    for (const [b, t] of [[this.bSel, p.inSelection], [this.bPres, p.preserveCase]] as [HTMLButtonElement, string][]) { b.title = t; b.setAttribute('aria-label', t); }
    this.bSel.setAttribute('aria-pressed', String(!!this.scope));
    this.bPres.setAttribute('aria-pressed', String(this.preserveCase));
    const goto = this.mode === 'goto';
    for (const b of [this.bCase, this.bWord, this.bRe, this.bSel, this.bPrev, this.bNext]) b.hidden = goto;
    (this.repl.parentElement as HTMLElement).hidden = this.mode !== 'replace';
    this.bCase.setAttribute('aria-pressed', String(this.q.caseSensitive));
    this.bWord.setAttribute('aria-pressed', String(this.q.wholeWord));
    this.bRe.setAttribute('aria-pressed', String(this.q.regex));
  }
  toggle(k: 'caseSensitive' | 'wholeWord' | 'regex') { this.q[k] = !this.q[k]; this.relabel(); this.refresh(true); }
  /** "In selection": the current selection (or its lines) becomes the search scope. */
  toggleScope() {
    const ed = this.ed, m = ed.mainRange;
    if (this.scope) this.scope = null;
    else {
      const o = this.openedWith && this.openedWith.to > this.openedWith.from ? this.openedWith : null;
      const from = o ? o.from : Math.min(m.anchor, m.head), to = o ? o.to : Math.max(m.anchor, m.head);
      this.scope = from === to ? { from: ed.doc.lineStart(ed.doc.lineAt(from)), to: ed.doc.lineEnd(ed.doc.lineAt(from)) } : { from, to };
    }
    this.relabel();
    this.refresh(false);
  }
  /** Remembers a query for ↑ / ↓. */
  remember() {
    const q = this.q.query;
    if (!q) return;
    this.historyList = [q, ...this.historyList.filter((x) => x !== q)].slice(0, 30);
    this.historyAt = -1;
  }
  onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); this.close(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (this.mode === 'goto') { this.gotoLine(); return; }
      this.next(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.key === 'F3') { e.preventDefault(); this.next(e.shiftKey ? -1 : 1); return; }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && this.mode !== 'goto' && this.historyList.length) {
      e.preventDefault();
      if (this.historyAt < 0 && this.q.query) this.remember();
      this.historyAt = Math.max(-1, Math.min(this.historyList.length - 1, this.historyAt + (e.key === 'ArrowUp' ? 1 : -1)));
      const q = this.historyAt < 0 ? '' : this.historyList[this.historyAt];
      this.find.value = q; this.q.query = q; this.refresh(true);
      return;
    }
    const mod = e.ctrlKey || e.metaKey;
    if (e.altKey && e.key.toLowerCase() === 'l') { e.preventDefault(); this.toggleScope(); }
    if (e.altKey && e.key.toLowerCase() === 'p') { e.preventDefault(); this.preserveCase = !this.preserveCase; this.relabel(); }
    if (mod && e.key.toLowerCase() === 'h') { e.preventDefault(); this.show('replace'); }
    if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); this.show('find'); }
    if (e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); this.toggle('caseSensitive'); }
    if (e.altKey && e.key.toLowerCase() === 'w') { e.preventDefault(); this.toggle('wholeWord'); }
    if (e.altKey && e.key.toLowerCase() === 'r') { e.preventDefault(); this.toggle('regex'); }
  }
  /** @param jump move to the first match after the caret */
  refresh(jump: boolean) {
    const ed = this.ed;
    // A big document is searched in a worker: the page keeps answering while it looks.
    if (ed.doc.length > ed.options.workerSearchSize && this.q.query && typeof Worker === 'function') { this.refreshInWorker(jump); return; }
    this.apply(findMatches(ed.doc.text(), this.q, { locale: ed.options.locale }), jump);
  }
  refreshInWorker(jump: boolean) {
    const ed = this.ed, id = ++this.workerSeq;
    try {
      this.worker ??= new Worker(new URL('./search-worker.ts', import.meta.url), { type: 'module' });
    } catch { this.apply(findMatches(ed.doc.text(), this.q, { locale: ed.options.locale }), jump); return; }
    const w = this.worker;
    const msg: { id: number, q: Query, locale: string, limit: number, text?: string } = { id, q: { ...this.q }, locale: ed.options.locale, limit: 20000 };
    if (this.workerDoc !== this.docVersion) { msg.text = ed.doc.text(); this.workerDoc = this.docVersion; }
    this.count.textContent = ed.phrases.searching;
    const version = this.docVersion;
    w.onmessage = (e: MessageEvent<WorkerRes>) => {
      if (e.data.id !== this.workerSeq) return; // a newer query was sent
      if (version !== this.docVersion) { this.refresh(jump); return; } // the text changed meanwhile
      this.apply({ matches: e.data.matches, error: e.data.error, re: null }, jump);
    };
    w.postMessage(msg);
  }
  apply(res: { matches: Span[], error: string | null, re: RegExp | null }, jump: boolean) {
    const ed = this.ed;
    const sc = this.scope;
    this.matches = sc ? res.matches.filter((m) => m.from >= sc.from && m.to <= sc.to) : res.matches;
    this.error = res.error;
    this.find.classList.toggle('ce-bad', !!res.error || (!!this.q.query && !res.matches.length));
    if (jump && this.matches.length) {
      const head = Math.min(ed.mainRange.anchor, ed.mainRange.head);
      let i = this.matches.findIndex((m) => m.from >= head);
      if (i < 0) i = 0;
      this.select(i, false);
    } else if (this.current >= this.matches.length) this.current = this.matches.length - 1;
    this.update();
    ed.render();
  }
  update() {
    const p = this.ed.phrases;
    if (this.mode === 'goto') { this.count.textContent = ''; return; }
    this.count.textContent = this.error ? p.badRegex : !this.q.query ? '' : this.matches.length
      ? p.count.replace('{i}', String(this.current + 1)).replace('{n}', String(this.matches.length)) : p.noResults;
  }
  select(i: number, flash = true) {
    const ed = this.ed, m = this.matches[i];
    if (!m) return;
    this.current = i;
    ed.setSelection([{ anchor: m.from, head: m.to }], 0, { scroll: 'center', kind: 'reveal' });
    if (flash) ed.flash(m.from, m.to);
    this.update();
  }
  next(dir: number) {
    if (!this.open) { this.show('find'); return; }
    if (!this.matches.length) return;
    this.remember();
    const ed = this.ed;
    let i: number;
    if (this.current >= 0 && this.matches[this.current] && ed.mainRange.anchor === this.matches[this.current].from) i = this.current + dir;
    else {
      const head = ed.mainRange.head;
      i = dir > 0 ? this.matches.findIndex((m) => m.from >= head) : this.matches.findLastIndex((m) => m.to <= Math.min(ed.mainRange.anchor, head));
    }
    i = (i + this.matches.length) % this.matches.length;
    this.select(i);
  }
  /** Replacement for one match: $1 groups, and the match's case when "preserve case" is on. */
  replacementFor(matched: string) {
    const r = expandReplacement(matched, this.q, this.repl.value);
    return this.preserveCase && r ? preserveCase(matched, r, this.ed.options.locale) : r;
  }
  replaceOne() {
    const ed = this.ed, m = this.matches[this.current];
    if (!m || ed.options.readOnly) return;
    const sel = ed.mainRange;
    if (Math.min(sel.anchor, sel.head) !== m.from || Math.max(sel.anchor, sel.head) !== m.to) { this.select(this.current); return; }
    const text = this.replacementFor(ed.doc.slice(m.from, m.to));
    ed.dispatch({ changes: [{ from: m.from, to: m.to, insert: text }], selection: { ranges: [cursor(m.from + text.length)] }, kind: 'replace' });
    ed.flash(m.from, m.from + text.length);
    const after = m.from + text.length;
    const i = this.matches.findIndex((x) => x.from >= after);
    if (i >= 0) this.select(i, false);
  }
  replaceAll() {
    const ed = this.ed;
    if (!this.matches.length || ed.options.readOnly) return;
    const changes = this.matches.map((m) => ({ from: m.from, to: m.to, insert: this.replacementFor(ed.doc.slice(m.from, m.to)) }));
    const n = changes.length;
    ed.dispatch({ changes, kind: 'replaceAll' });
    let d = 0;
    for (const c of changes) { ed.flash(c.from + d, c.from + d + c.insert.length); d += c.insert.length - (c.to - c.from); }
    ed.announce(ed.phrases.replaced.replace('{n}', String(n)));
    this.count.textContent = ed.phrases.replaced.replace('{n}', String(n));
  }
  gotoLine() {
    const ed = this.ed, m = /^\s*(\d+)\s*(?::\s*(\d+))?\s*$/.exec(this.find.value);
    if (!m) return;
    const line = Math.max(1, Math.min(ed.doc.lineCount, Number(m[1]))) - 1;
    const col = m[2] ? Math.max(0, Math.min(ed.doc.line(line).length, Number(m[2]) - 1)) : 0;
    const pos = ed.doc.lineStart(line) + col;
    this.close();
    ed.setSelection([cursor(pos)], 0, { scroll: 'center', kind: 'reveal' });
    ed.flashLine(line);
  }
  /** Match rectangles for the visible rows. */
  decorate(visible: VisibleRow[], out: Rect[]) {
    if (!this.open || !this.matches.length || !visible.length) return;
    const ed = this.ed;
    const lo = visible[0].ls, last = visible[visible.length - 1], hi = ed.doc.lineEnd(last.line);
    // Binary search the first match in view.
    let a = 0, b = this.matches.length;
    while (a < b) { const mid = (a + b) >> 1; if (this.matches[mid].to < lo) a = mid + 1; else b = mid; }
    for (let i = a; i < this.matches.length && this.matches[i].from <= hi; i++) {
      const m = this.matches[i];
      for (const v of visible) ed.rowRects(v, m.from, m.to, i === this.current ? 'ce-match-current' : 'ce-match', out);
    }
  }
}
