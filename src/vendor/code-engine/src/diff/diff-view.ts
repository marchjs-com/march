// Diff view: two texts compared line by line, with the changed words marked inside changed lines.
// - split: the old text (read-only) beside the new one (editable unless readOnly); scrolling one
//   scrolls the other to the matching place. The new side has change markers against the old text,
//   so a change can be reverted from its gutter.
// - inline: one read-only view with removed lines (red) above the lines that replaced them (green).
// Built from two ordinary editors and their decoration hook: nothing special in the editor itself.
import { Editor } from '../editor.ts';
import type { EditorOptions, VisibleRow } from '../editor.ts';
import { diffLines } from '../features/changes.ts';
import type { Hunk } from '../features/changes.ts';
import type { Rect } from '../view/dom-renderer.ts';
import { liveSheet } from '../march-csp.ts';

export type DiffMode = 'split' | 'inline';
export interface DiffOptions {
  original: string, modified: string, language?: string, mode?: DiffMode, readOnly?: boolean,
  editorOptions?: Partial<EditorOptions>, locale?: string,
}
/** Changed column ranges of the two versions of a line. */
export type WordChanges = { a: [number, number][], b: [number, number][] };

let cssInjected = false;

/** Words, spaces and single symbols. */
const tokens = (s: string) => s.match(/[\p{L}\p{N}_$]+|\s+|[^\p{L}\p{N}_$\s]/gu) ?? [];

/** Changed column ranges of two versions of a line (word level). */
export function wordDiff(a: string, b: string): WordChanges {
  const ta = tokens(a), tb = tokens(b);
  if (ta.length * tb.length > 250000) return { a: [[0, a.length]], b: [[0, b.length]] };
  const n = ta.length, m = tb.length, W = m + 1, L = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = ta[i] === tb[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  const ra: [number, number][] = [];
  const rb: [number, number][] = [];
  const add = (r: [number, number][], from: number, to: number) => {
    if (to <= from) return;
    const last = r[r.length - 1];
    if (last && last[1] === from) last[1] = to; else r.push([from, to]);
  };
  let i = 0, j = 0, ca = 0, cb = 0;
  while (i < n || j < m) {
    if (i < n && j < m && ta[i] === tb[j]) { ca += ta[i].length; cb += tb[j].length; i++; j++; }
    else if (j >= m || (i < n && L[(i + 1) * W + j] >= L[i * W + j + 1])) { add(ra, ca, ca + ta[i].length); ca += ta[i].length; i++; }
    else { add(rb, cb, cb + tb[j].length); cb += tb[j].length; j++; }
  }
  return { a: ra, b: rb };
}

export class DiffView {
  host: HTMLElement;
  o: DiffOptions & { mode: DiffMode, readOnly: boolean, language: string };
  bar: HTMLElement;
  panes: HTMLElement;
  hunks: Hunk[];
  editors: Editor[];
  original: string;
  modified: string;
  syncing: boolean;
  timer: number;
  left: Editor | undefined;
  right: Editor | null = null;
  inline: Editor | null = null;
  inlineWords: Map<number, [number, number][]> | undefined;
  inlineKinds: ('' | 'del' | 'add')[] | undefined;
  /** word changes per paired line "old:new" */
  words: Map<string, WordChanges> | undefined;

  constructor(host: HTMLElement, o: DiffOptions) {
    this.host = host;
    this.o = { mode: 'split', readOnly: false, language: 'javascript', ...o };
    if (!cssInjected && typeof document !== 'undefined') {
      cssInjected = true;
      liveSheet(DIFF_CSS);
    }
    host.classList.add('ce-diff');
    host.textContent = '';
    this.bar = document.createElement('div');
    this.bar.className = 'ce-diff-bar';
    this.panes = document.createElement('div');
    this.panes.className = 'ce-diff-panes';
    host.append(this.bar, this.panes);
    this.hunks = [];
    this.editors = [];
    this.original = this.o.original;
    this.modified = this.o.modified;
    this.syncing = false;
    this.timer = 0;
    this.build();
  }

  get mode() { return this.o.mode; }
  setMode(mode: DiffMode) {
    this.modified = this.right ? this.right.getValue() : this.modified;
    this.o.mode = mode;
    this.build();
  }
  /** The texts as they are now. */
  getValues() { return { original: this.original, modified: this.right ? this.right.getValue() : this.modified }; }
  setValues(original: string, modified: string) { this.original = original; this.modified = modified; this.build(); }

  build() {
    for (const e of this.editors) e.dispose();
    this.editors = [];
    this.panes.replaceChildren();
    this.panes.dataset.mode = this.o.mode;
    const base = { language: this.o.language, locale: this.o.locale ?? 'tr', minimap: false, stickyScroll: false, inlineValues: false, wrap: false, ...this.o.editorOptions };
    const pane = () => { const d = document.createElement('div'); d.className = 'ce-diff-pane'; this.panes.append(d); return d; };
    if (this.o.mode === 'split') {
      const left = new Editor(pane(), { ...base, value: this.original, readOnly: true, changeMarkers: false });
      const right = new Editor(pane(), { ...base, value: this.modified, readOnly: !!this.o.readOnly });
      this.left = left; this.right = right;
      this.right.setBaseline(this.original);
      this.inline = null;
      this.editors = [this.left, this.right];
      this.left.decorationSources.push((ed, visible, rects) => this.decorate('a', ed, visible, rects));
      this.right.decorationSources.push((ed, visible, rects) => this.decorate('b', ed, visible, rects));
      left.els.scroller.addEventListener('scroll', () => this.sync(left, right, 'a'));
      right.els.scroller.addEventListener('scroll', () => this.sync(right, left, 'b'));
      this.right.on('change', () => { clearTimeout(this.timer); this.timer = window.setTimeout(() => this.update(), 150); });
    } else {
      this.left = undefined;
      this.right = null;
      const { text, kinds, words } = this.combined();
      this.inlineWords = words;
      this.inline = new Editor(pane(), { ...base, value: text, readOnly: true, changeMarkers: false });
      this.inlineKinds = kinds;
      this.editors = [this.inline];
      this.inline.decorationSources.push((ed, visible, rects) => this.decorateInline(ed, visible, rects));
    }
    this.update();
  }

  /** The inline text: unchanged lines, then for each change its old lines followed by the new ones. */
  combined() {
    const a = this.original.split('\n'), b = this.modified.split('\n');
    const hunks = diffLines(a, b);
    const out: string[] = [];
    const kinds: ('' | 'del' | 'add')[] = [];
    /** changed words per inline line */
    const words = new Map<number, [number, number][]>();
    let ia = 0;
    for (const h of hunks) {
      for (; ia < h.oldFrom; ia++) { out.push(a[ia]); kinds.push(''); }
      const delAt = out.length;
      for (let k = h.oldFrom; k < h.oldTo; k++) { out.push(a[k]); kinds.push('del'); }
      const addAt = out.length;
      for (let k = h.from; k < h.to; k++) { out.push(b[k]); kinds.push('add'); }
      // Old and new lines paired in order get their changed words marked.
      for (let k = 0; k < Math.min(h.oldTo - h.oldFrom, h.to - h.from); k++) {
        const w = wordDiff(a[h.oldFrom + k], b[h.from + k]);
        words.set(delAt + k, w.a); words.set(addAt + k, w.b);
      }
      ia = h.oldTo;
    }
    for (; ia < a.length; ia++) { out.push(a[ia]); kinds.push(''); }
    return { text: out.join('\n'), kinds, words };
  }

  update() {
    if (this.right) this.modified = this.right.getValue();
    this.hunks = diffLines(this.original.split('\n'), this.modified.split('\n'));
    this.words = new Map();
    const a = this.original.split('\n'), b = this.modified.split('\n');
    for (const h of this.hunks) {
      if (h.kind !== 'mod') continue;
      const n = Math.min(h.oldTo - h.oldFrom, h.to - h.from);
      for (let k = 0; k < n; k++) this.words.set((h.oldFrom + k) + ':' + (h.from + k), wordDiff(a[h.oldFrom + k], b[h.from + k]));
    }
    this.drawBar();
    for (const e of this.editors) e.render();
  }

  drawBar() {
    const p: Record<string, string> = this.editors[0]?.phrases ?? {};
    const added = this.hunks.reduce((n, h) => n + (h.to - h.from), 0), removed = this.hunks.reduce((n, h) => n + (h.oldTo - h.oldFrom), 0);
    this.bar.replaceChildren();
    const info = document.createElement('span');
    info.className = 'ce-diff-info';
    info.replaceChildren();
    const plus = document.createElement('b'); plus.className = 'ce-diff-plus'; plus.textContent = '+' + added;
    const minus = document.createElement('b'); minus.className = 'ce-diff-minus'; minus.textContent = '−' + removed;
    info.append((p.diffChanges ?? '{n} changes').replace('{n}', String(this.hunks.length)) + '  ', plus, ' ', minus);
    const btn = (label: string, fn: () => void, on = false) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (on) b.className = 'ce-on';
      b.addEventListener('click', fn); return b;
    };
    this.bar.append(info,
      btn('↑', () => this.go(-1)), btn('↓', () => this.go(1)),
      btn(p.diffSplit ?? 'Side by side', () => this.setMode('split'), this.o.mode === 'split'),
      btn(p.diffInline ?? 'Inline', () => this.setMode('inline'), this.o.mode === 'inline'));
  }

  /** Next / previous change. */
  go(dir: number) {
    if (this.right) { this.right.changes.go(dir); return; }
    const ed = this.inline as Editor, kinds = this.inlineKinds as string[];
    const starts = kinds.map((k, i) => (k && (i === 0 || !kinds[i - 1]) ? i : -1)).filter((i) => i >= 0);
    if (!starts.length) return;
    const cur = ed.doc.lineAt(ed.mainRange.head);
    const line = dir > 0 ? starts.find((s) => s > cur) ?? starts[0] : [...starts].reverse().find((s) => s < cur) ?? starts[starts.length - 1];
    const pos = ed.doc.lineStart(line);
    ed.setSelection([{ anchor: pos, head: pos }], 0, { scroll: 'center' });
  }

  /** Line backgrounds and changed words on one side. */
  decorate(side: 'a' | 'b', ed: Editor, visible: VisibleRow[], rects: Rect[]) {
    const full = ed.els.scroller.scrollWidth + 40, lh = ed.layout.lineHeight;
    for (const h of this.hunks) {
      const from = side === 'a' ? h.oldFrom : h.from, to = side === 'a' ? h.oldTo : h.to;
      const cls = side === 'a' ? 'ce-diff-del' : 'ce-diff-add';
      if (from === to) {
        // Nothing on this side: a thin line where the other side's lines would be.
        const at = visible.find((v) => v.line === from && v.k === 0) ?? (from > 0 ? visible.find((v) => v.line === from - 1) : null);
        if (at) rects.push({ x: -6, y: at.line === from ? at.y - 1 : at.y + lh - 1, w: full, h: 2, cls: cls + '-gap' });
        continue;
      }
      for (const v of visible) {
        if (v.line < from || v.line >= to) continue;
        rects.push({ x: -6, y: v.y, w: full, h: lh, cls });
        if (h.kind !== 'mod') continue;
        const pair = side === 'a' ? v.line + ':' + (h.from + v.line - h.oldFrom) : (h.oldFrom + v.line - h.from) + ':' + v.line;
        const w = this.words?.get(pair);
        if (w) for (const [c0, c1] of w[side]) ed.rowRects(v, v.ls + c0, v.ls + c1, cls + '-word', rects);
      }
    }
  }
  decorateInline(ed: Editor, visible: VisibleRow[], rects: Rect[]) {
    const kinds = this.inlineKinds as string[], full = ed.els.scroller.scrollWidth + 40, lh = ed.layout.lineHeight;
    for (const v of visible) {
      const k = kinds[v.line];
      if (!k) continue;
      rects.push({ x: -6, y: v.y, w: full, h: lh, cls: 'ce-diff-' + k });
      for (const [c0, c1] of this.inlineWords?.get(v.line) ?? []) ed.rowRects(v, v.ls + c0, v.ls + c1, 'ce-diff-' + k + '-word', rects);
    }
  }

  /** The other side's line for a line on this side. */
  mapLine(line: number, side: 'a' | 'b') {
    let d = 0;
    for (const h of this.hunks) {
      const from = side === 'a' ? h.oldFrom : h.from, to = side === 'a' ? h.oldTo : h.to;
      const ofrom = side === 'a' ? h.from : h.oldFrom, oto = side === 'a' ? h.to : h.oldTo;
      if (line < from) break;
      if (line < to) return ofrom + Math.min(oto - ofrom, ((line - from) / (to - from)) * (oto - ofrom));
      d = oto - to;
    }
    return line + d;
  }
  /** Scrolls the other side to the same place. */
  sync(from: Editor, to: Editor, side: 'a' | 'b') {
    if (this.syncing) return;
    this.syncing = true;
    const lay = from.layout, lh = lay.lineHeight, top = from.els.scroller.scrollTop;
    const row = top / lh, line = lay.lineAtRow(Math.floor(row)), frac = row - lay.rowStart(line);
    const other = this.mapLine(line, side), ol = Math.floor(other);
    to.els.scroller.scrollTop = (to.layout.rowStart(Math.min(ol, to.doc.lineCount - 1)) + (other - ol) + frac) * lh;
    to.els.scroller.scrollLeft = from.els.scroller.scrollLeft;
    to.render();
    requestAnimationFrame(() => { this.syncing = false; });
    setTimeout(() => { this.syncing = false; }, 50);
  }
  dispose() { for (const e of this.editors) e.dispose(); this.host.textContent = ''; this.host.classList.remove('ce-diff'); }
}

export const DIFF_CSS = `
.ce-diff{display:flex;flex-direction:column;min-height:0}
.ce-diff-bar{display:flex;align-items:center;gap:4px;padding:4px 8px;font-family:system-ui,sans-serif;font-size:12px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-diff-info{flex:1;opacity:.85}
.ce-diff-plus{color:var(--ce-chg-add,#2ea043);font-weight:600}
.ce-diff-minus{color:var(--ce-chg-del,#e5484d);font-weight:600}
.ce-diff-bar button{font:inherit;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:transparent;color:inherit;border-radius:6px;padding:2px 9px;cursor:pointer}
.ce-diff-bar button.ce-on{background:var(--ce-accent,#2563eb);border-color:transparent;color:#fff}
.ce-diff-panes{flex:1;min-height:0;display:flex}
.ce-diff-pane{flex:1;min-width:0;position:relative}
.ce-diff-panes[data-mode=split] .ce-diff-pane+.ce-diff-pane{border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.12))}
.ce-diff-pane.ce{height:100%}
.ce-diff-del{position:absolute;background:var(--ce-diff-del,rgba(229,72,77,.12))}
.ce-diff-add{position:absolute;background:var(--ce-diff-add,rgba(46,160,67,.14))}
.ce-diff-del-word{position:absolute;background:var(--ce-diff-del-word,rgba(229,72,77,.32));border-radius:2px}
.ce-diff-add-word{position:absolute;background:var(--ce-diff-add-word,rgba(46,160,67,.36));border-radius:2px}
.ce-diff-del-gap{position:absolute;background:var(--ce-chg-del,#e5484d);opacity:.7}
.ce-diff-add-gap{position:absolute;background:var(--ce-chg-add,#2ea043);opacity:.7}
`;
