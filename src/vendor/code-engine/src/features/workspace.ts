// Workspace: what lets an editor be closed and opened again where it was, and hold several
// documents.
// - View state: scroll, selection, folds (getViewState / setViewState).
// - Undo history as plain data, tied to the text it belongs to (getHistory / setHistory): reopening
//   a file can still undo what was typed before.
// - Saving: save() runs the save transforms (trim, final newline, format with the language server
//   when formatOnSave) and emits "save"; autosave emits it after a pause in typing, and with
//   autosaveKey keeps the text, view and history in this browser.
// - Models: several documents in one editor (createModel / setModel); each keeps its text,
//   language, history, view state, breakpoints and bookmarks while another is shown.
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { Entry } from '../state/history.ts';

export type ViewState = {
  scrollTop: number;
  scrollLeft: number;
  selection: { ranges: { anchor: number; head: number }[]; main: number };
  folds: { from: number; to: number; label: string; kind: string }[];
};
export type HistoryData = { hash: string; done: Entry[]; undone: Entry[] };
export type Model = {
  id: number; name: string; uri: string; language: string; value: string; saved: string; view: ViewState | null;
  history: HistoryData | null; breakpoints: number[]; bookmarks: number[];
};

/** A change announced by an editor (the fields used by linked editors). */
type LinkChange = { kind: string; lang?: string; text?: string; changes?: Change[]; steps?: Change[][] };

/** A short hash of a text (FNV-1a), to tell whether saved history belongs to it. */
export function textHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + ':' + s.length;
}

let modelId = 0;

export class Workspace {
  ed: Editor;
  models: Model[] = [];
  current: Model | null = null;
  timer = 0;
  off: () => void;
  switching = false;
  lastDirty: boolean | null = null;
  /** undo depth at which the shown text equals its saved state */
  cleanDepth = 0;
  constructor(ed: Editor) {
    this.ed = ed;
    this.off = ed.on('change', (c: { kind: string }) => {
      if (c.kind === 'setValue' || this.switching) return;
      if (this.current) {
        const d = this.isDirty(this.current);
        if (d !== this.lastDirty) { this.lastDirty = d; ed.emit('dirty', { model: this.current, dirty: d }); }
      }
      const delay = ed.options.autosave;
      if (delay > 0) { clearTimeout(this.timer); this.timer = window.setTimeout(() => this.autosave(), delay); }
    });
  }
  dispose() { clearTimeout(this.timer); this.off(); }

  /* ------------------------------------------------------------ view and history */

  getViewState(): ViewState {
    const ed = this.ed, s = ed.els.scroller;
    return { scrollTop: s.scrollTop, scrollLeft: s.scrollLeft, selection: { ranges: ed.sel.ranges.map((r) => ({ anchor: r.anchor, head: r.head })), main: ed.sel.main }, folds: ed.getFoldState() };
  }
  setViewState(v: ViewState | null | undefined) {
    if (!v) return;
    const ed = this.ed, n = ed.doc.length;
    if (v.folds?.length) ed.setFoldState(v.folds);
    const ranges = (v.selection?.ranges ?? []).filter((r) => r.anchor <= n && r.head <= n);
    if (ranges.length) ed.setSelection(ranges, Math.min(v.selection.main, ranges.length - 1), { scroll: false });
    ed.els.scroller.scrollTop = v.scrollTop ?? 0;
    ed.els.scroller.scrollLeft = v.scrollLeft ?? 0;
    ed.render();
  }
  /** The undo history as JSON-able data, with a hash of the text it belongs to. */
  getHistory(): HistoryData {
    const h = this.ed.history;
    const plain = (a: Entry[]) => a.map((e) => ({ steps: e.steps, selBefore: e.selBefore, selAfter: e.selAfter, kind: e.kind, time: 0 }));
    return JSON.parse(JSON.stringify({ hash: textHash(this.ed.getValue()), done: plain(h.done), undone: plain(h.undone) }));
  }
  /** Restores a history saved with getHistory, only if it belongs to the current text. */
  setHistory(data: HistoryData | null | undefined) {
    if (!data || data.hash !== textHash(this.ed.getValue())) return false;
    const h = this.ed.history;
    h.done = data.done ?? [];
    h.undone = data.undone ?? [];
    h.close();
    return true;
  }

  /* ------------------------------------------------------------ saving */

  /** Save transforms, then the "save" event with the text. Resolves to the text. */
  async save() {
    const ed = this.ed;
    if (ed.options.formatOnSave && ed.lsp?.features && ed.lsp.langName === ed.lang.name && ed.lsp.state === 'ready') {
      try { await ed.lsp.features.format(false); } catch { /* the save goes on */ }
    }
    const text = ed.prepareSave();
    // Opened from a source (editor.open): written back there first; a failure stops the save.
    if (ed.source?.save && !ed.source.readOnly) { await ed.source.save(text); ed.savedVersion = ed.history.done.length; ed.emit('source', { source: ed.source, state: 'saved' }); }
    if (this.current) { this.current.value = text; this.current.saved = text; this.cleanDepth = ed.history.done.length; this.lastDirty = false; ed.emit('dirty', { model: this.current, dirty: false }); }
    ed.emit('save', { text, model: this.current });
    ed.announce(ed.phrases.saved);
    return text;
  }
  autosave() {
    const ed = this.ed;
    ed.emit('autosave', { text: ed.getValue(), model: this.current });
    const key = ed.options.autosaveKey;
    if (key) {
      try { localStorage.setItem('ce-autosave:' + key, JSON.stringify({ text: ed.getValue(), view: this.getViewState(), history: this.getHistory(), language: ed.lang.name })); } catch { /* full or blocked */ }
    }
  }
  /** Brings back what autosaveKey kept (text, view, history); false when there is nothing. */
  restoreAutosave() {
    const ed = this.ed, key = ed.options.autosaveKey;
    if (!key) return false;
    let data: { text?: unknown; language?: string; history?: HistoryData; view?: ViewState } | null;
    try { data = JSON.parse(localStorage.getItem('ce-autosave:' + key) || 'null'); } catch { return false; }
    if (!data || typeof data.text !== 'string') return false;
    if (data.language) ed.setLanguage(data.language);
    ed.setValue(data.text);
    this.setHistory(data.history);
    this.setViewState(data.view);
    return true;
  }

  /* ------------------------------------------------------------ models */

  createModel(o: { value?: string; language?: string; uri?: string; name?: string } = {}): Model {
    const value = o.value ?? '';
    const m: Model = { id: ++modelId, name: o.name ?? o.uri?.split('/').pop() ?? this.ed.phrases.untitled.replace('{n}', String(modelId)), uri: o.uri ?? '', language: o.language ?? this.ed.lang.name,
      value, saved: value, view: null, history: null, breakpoints: [], bookmarks: [] };
    this.models.push(m);
    this.ed.emit('models', this.models);
    return m;
  }
  isDirty(m: Model): boolean {
    if (m !== this.current) return m.value !== m.saved;
    // The shown document: compare the undo depth with the saved point (cheap), then the length.
    const h = this.ed.history;
    if (h.done.length === this.cleanDepth && this.ed.doc.length === m.saved.length) return false;
    return h.done.length !== this.cleanDepth || this.ed.doc.length !== m.saved.length;
  }
  /** Shows another document; the one shown so far keeps everything it had. */
  setModel(m: Model) {
    const ed = this.ed;
    if (m === this.current) return;
    this.stash();
    this.switching = true;
    try {
      if (ed.lang.name !== m.language) ed.setLanguage(m.language);
      ed.setValue(m.value);
      this.current = m;
      this.setHistory(m.history);
      // Clean at the history point where the saved text was (unknown after a restore: compare once).
      this.cleanDepth = m.value === m.saved ? this.ed.history.done.length : -1;
      this.lastDirty = null;
      this.setViewState(m.view);
      if (m.breakpoints.length) ed.setBreakpoints(m.breakpoints);
      for (const l of m.bookmarks) ed.markers.toggleBookmark(l);
    } finally { this.switching = false; }
    ed.emit('modelChange', m);
    ed.focus();
  }
  /** Keeps the shown document's state in its model. */
  stash() {
    const ed = this.ed, m = this.current;
    if (!m) return;
    m.value = ed.getValue();
    m.language = ed.lang.name;
    m.view = this.getViewState();
    m.history = this.getHistory();
    m.breakpoints = ed.getBreakpoints();
    m.bookmarks = ed.markers.bookmarkLines();
  }
  /** Closes a document; the next one is shown. */
  closeModel(m: Model) {
    const i = this.models.indexOf(m);
    if (i < 0) return;
    this.models.splice(i, 1);
    if (m === this.current) {
      this.current = null;
      const next = this.models[Math.min(i, this.models.length - 1)];
      if (next) this.setModel(next); else this.ed.setValue('');
    }
    this.ed.emit('models', this.models);
  }
}

/**
 * Two editors on one document (split view). The first owns the document's undo history; the second
 * is another view of it: its edits are made in the first (and recorded there), and its undo / redo
 * are the first's, as in one editor with two windows. Each keeps its own scroll, selection and
 * folds. Returns a function that unlinks them.
 */
export function linkEditors(owner: Editor, view: Editor): () => void {
  let applying = false;
  const apply = (to: Editor, c: LinkChange, record: boolean) => {
    if (applying) return;
    applying = true;
    try {
      if (c.kind === 'setValue') { if (to.lang.name !== c.lang) to.setLanguage(c.lang ?? ''); to.setValue(c.text ?? ''); }
      else if (c.changes?.length) to.dispatch({ changes: c.changes, kind: record ? c.kind : 'remote', record, scroll: false, force: true });
      // Undo / redo: the change sets it applied, one after the other.
      else if (c.steps?.length) for (const cs of c.steps) to.dispatch({ changes: cs, kind: 'remote', record: false, scroll: false, force: true });
    } finally { applying = false; }
  };
  const fromOwner = (c: LinkChange) => apply(view, c.kind === 'setValue' ? { kind: 'setValue', text: owner.getValue(), lang: owner.lang.name } : c, false);
  const fromView = (c: LinkChange) => apply(owner, c.kind === 'setValue' ? { kind: 'setValue', text: view.getValue(), lang: view.lang.name } : c, true);
  const offs = [owner.on('change', fromOwner), view.on('change', fromView)];
  // The view's own history stays empty; its undo and redo act on the owner.
  const ownStep = view.historyStep;
  view.history.clear();
  view.history.limit = 0;
  view.historyStep = (isUndo: boolean) => owner.historyStep(isUndo);
  if (view.getValue() !== owner.getValue()) apply(view, { kind: 'setValue', text: owner.getValue(), lang: owner.lang.name }, false);
  return () => {
    offs.forEach((f) => f());
    view.historyStep = ownStep;
    view.history.limit = 1000;
  };
}

/** A strip of tabs for the editor's models (put it above the editor). */
export class EditorTabs {
  el: HTMLElement;
  ed: Editor;
  offs: (() => void)[];
  constructor(el: HTMLElement, ed: Editor) {
    this.el = el;
    this.ed = ed;
    el.classList.add('ce-tabs');
    el.setAttribute('role', 'tablist');
    const draw = () => this.draw();
    this.offs = [ed.on('models', draw), ed.on('modelChange', draw), ed.on('dirty', draw), ed.on('save', draw)];
    el.addEventListener('mousedown', (e) => {
      const t = e.target as HTMLElement, tab = t.closest<HTMLElement>('[data-id]');
      if (!tab) return;
      const m = ed.workspace.models.find((x) => x.id === Number(tab.dataset.id));
      if (!m) return;
      e.preventDefault();
      if (t.classList.contains('ce-tab-close') || e.button === 1) ed.workspace.closeModel(m);
      else ed.workspace.setModel(m);
    });
    this.draw();
  }
  dispose() { this.offs.forEach((f) => f()); this.el.replaceChildren(); }
  draw() {
    const ws = this.ed.workspace;
    this.el.replaceChildren(...ws.models.map((m) => {
      const tab = document.createElement('div');
      tab.className = 'ce-tab-item' + (m === ws.current ? ' ce-current' : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(m === ws.current));
      tab.dataset.id = String(m.id);
      tab.title = m.uri || m.name;
      const name = document.createElement('span');
      name.textContent = m.name;
      const close = document.createElement('span');
      close.className = 'ce-tab-close' + (ws.isDirty(m) ? ' ce-dirty' : '');
      close.textContent = '×';
      close.title = this.ed.phrases.closeTab;
      tab.append(name, close);
      return tab;
    }));
  }
}

export const WORKSPACE_CSS = `
.ce-tabs{display:flex;gap:2px;overflow-x:auto;scrollbar-width:thin;font-family:system-ui,sans-serif;font-size:12.5px;background:var(--ce-gutter-bg,#f6f6f6);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-tab-item{display:flex;align-items:center;gap:6px;padding:6px 8px 6px 12px;cursor:pointer;white-space:nowrap;color:var(--ce-gutter-fg,#777);border-top:2px solid transparent}
.ce-tab-item:hover{color:var(--ce-fg,#222)}
.ce-tab-item.ce-current{background:var(--ce-bg,#fff);color:var(--ce-fg,#222);border-top-color:var(--ce-accent,#2563eb)}
.ce-tab-close{width:16px;height:16px;display:flex;align-items:center;justify-content:center;border-radius:4px;opacity:.55}
.ce-tab-close:hover{opacity:1;background:var(--ce-panel-hover,rgba(0,0,0,.08))}
.ce-tab-close.ce-dirty{font-size:0}
.ce-tab-close.ce-dirty::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
.ce-tab-close.ce-dirty:hover{font-size:inherit}
.ce-tab-close.ce-dirty:hover::before{display:none}
`;
