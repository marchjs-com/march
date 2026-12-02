// The layout model: the one place that decides where every character is.
//
// Per logical line it computes grapheme clusters, their x positions, tab
// stops and soft-wrap rows (LineLayout). Lines with right-to-left text are
// measured from a hidden DOM row instead of being guessed. Vertical position
// comes from a row index; lines not yet measured carry an estimate that is
// replaced as soon as they are needed (visible, or measured when idle).
import { RTL_RE, NON_ASCII_RE, clusterBounds, boundaryIndex, lruSet, spliceArray, invisibleLabel } from '../text/unicode.ts';
import { wrapClusters, tabAdvance } from './wrap.ts';
import { RowIndex } from './rowindex.ts';
import type { Run, InlineWidget } from '../view/row.ts';
import type { Doc } from '../text/doc.ts';
import type { Highlighter } from '../lang/highlighter.ts';
import type { Token } from '../lang/registry.ts';
import type { Measurer } from './measure.ts';

/**
 * shift: a right-to-left document moves the row this far right (it ends at the right edge)
 * c0..c1: cluster indices; from..to: columns; cx: caret x per boundary (bidi rows only)
 */
export type Row = { c0: number, c1: number, from: number, to: number, width: number, cx: Float64Array | null, runs: Run[] | null, shift?: number };
/**
 * blocks: rows above or below the text (a code lens, an error message, an image); above / below: rows they take (fractions for blocks given in pixels).
 * scale: type size of the line against the normal one (x positions and widths are already multiplied; each row is scale rows high).
 * inv: labels of invisible / control characters drawn as boxes (invW: their widths).
 * b: cluster boundaries (columns); an inline widget is a zero-length cluster (b[k] === b[k+1], wid[k] set).
 */
export type LineLayout = {
  text: string, n: number, b: Int32Array, sty: string[], rtl: boolean, wid: (InlineWidget | null)[] | null,
  cl: Float64Array, cr: Float64Array, tabs: Float64Array | null, rows: Row[], width: number, key: string,
  inv?: (string | undefined)[] | null, invW?: number[] | null, blocks?: Block[] | null, above?: number, below?: number, scale?: number,
};
/** A block is `rows` rows high, or `height` pixels when given (the row index holds row units with fractions). */
export type Block = { key: string, side: 'above' | 'below', rows: number, height?: number, render: () => HTMLElement };
export type WidgetProvider = (text: string, tokens: Token[], line: number) => InlineWidget[] | null;

export type LayoutHost = {
  doc: Doc, hl: Highlighter, measurer: Measurer, widgets?: WidgetProvider | null,
  decorateTokens?: (line: number, tokens: Token[]) => Token[],
  tokenSig?: (line: number) => string, blocks?: (line: number, text: string) => Block[] | null,
  lineScale?: (line: number, text: string, tokens: Token[]) => number,
};

export class Layout {
  host: LayoutHost;
  tabSize = 4;
  wrapWidth = Infinity;
  lineHeight = 20;
  /** base direction of every line (a right-to-left document) */
  direction: 'ltr' | 'rtl' = 'ltr';
  /** width right-to-left rows are aligned to when wrapping is off (the visible text width) */
  alignWidth = 0;
  lineCache = new Map<string, LineLayout>();
  rows: number[] = [];
  widths: number[] = [];
  /** 1 = measured at the current width */
  exact: number[] = [];
  /** 1 = hidden by a fold */
  hidden: number[] = [];
  index = new RowIndex();
  structDirty = false;
  _maxWidth = 0;
  /** the widest line got narrower: counted again when asked */
  maxStale = false;
  generation = 0;
  bgCursor = 0;
  constructor(host: LayoutHost) {
    this.host = host;
  }
  get doc(): Doc { return this.host.doc; }
  get hl(): Highlighter { return this.host.hl; }
  get measurer(): Measurer { return this.host.measurer; }
  // Tab stops are spaces wide (the same as the cell in a monospaced font).
  get tabWidth(): number { return this.measurer.space('') * this.tabSize; }

  configure(o: { tabSize?: number, wrapWidth?: number, lineHeight?: number, direction?: 'ltr' | 'rtl', alignWidth?: number }): boolean {
    let changed = false;
    if (o.direction !== undefined && o.direction !== this.direction) { this.direction = o.direction; changed = true; }
    if (o.alignWidth !== undefined && o.alignWidth !== this.alignWidth) { this.alignWidth = o.alignWidth; changed = this.direction === 'rtl' || changed; }
    if (o.tabSize !== undefined && o.tabSize !== this.tabSize) { this.tabSize = o.tabSize; changed = true; }
    if (o.wrapWidth !== undefined && o.wrapWidth !== this.wrapWidth) { this.wrapWidth = o.wrapWidth; changed = true; }
    if (o.lineHeight !== undefined && o.lineHeight !== this.lineHeight) { this.lineHeight = o.lineHeight; changed = true; }
    if (changed) this.invalidateAll();
    return changed;
  }

  /** Forget all measurements; every line gets an estimate. */
  invalidateAll(): void {
    this.lineCache.clear();
    this.generation++;
    const n = this.doc.lineCount;
    this.rows = new Array<number>(n);
    this.widths = new Array<number>(n);
    this.exact = new Array<number>(n).fill(0);
    if (this.hidden.length !== n) this.hidden = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) this.estimate(i);
    this.rebuildIndex();
    this.bgCursor = 0;
  }
  estimate(i: number): void {
    const text = this.doc.line(i), cell = this.measurer.cell('');
    let tabs = 0;
    for (let k = text.indexOf('\t'); k >= 0; k = text.indexOf('\t', k + 1)) tabs++;
    let w = (text.length + tabs * (this.tabSize - 1)) * cell;
    if (NON_ASCII_RE.test(text)) w *= 1.25;
    this.widths[i] = w;
    this.rows[i] = this.wrapWidth === Infinity ? 1 : Math.max(1, Math.ceil(w / this.wrapWidth));
  }
  /** Widest line in pixels. */
  get maxWidth(): number {
    if (this.maxStale) {
      const w = this.widths;
      let m = 0;
      for (let i = 0; i < w.length; i++) if (w[i] > m) m = w[i];
      this._maxWidth = m;
      this.maxStale = false;
    }
    return this._maxWidth;
  }
  rebuildIndex(): void {
    const n = this.rows.length, eff = new Float64Array(n); // row units; scaled lines and pixel blocks make fractions
    let max = 0;
    for (let i = 0; i < n; i++) {
      eff[i] = this.hidden[i] ? 0 : this.rows[i];
      if (this.widths[i] > max) max = this.widths[i];
    }
    this.index.build(eff);
    this._maxWidth = max;
    this.maxStale = false;
    this.structDirty = false;
  }
  setHidden(hidden: number[]): void { this.hidden = hidden; this.rebuildIndex(); }
  /** Hidden flags for lines a, a+1, …: only the lines that changed are updated in the row index. */
  setHiddenLines(a: number, flags: number[]): void {
    for (let k = 0; k < flags.length; k++) {
      const i = a + k;
      if (this.hidden[i] === flags[k]) continue;
      this.hidden[i] = flags[k];
      this.index.set(i, flags[k] ? 0 : this.rows[i]);
    }
  }

  /** Layout of a line under the current tokenizer state (cached). keep: false does not cache (background measuring of far lines). */
  line(i: number, keep = true): LineLayout {
    const text = this.doc.line(i);
    // Semantic tokens (a language server's) may recolour names; their signature joins the key.
    const base = this.hl.tokens(i).tokens;
    const tokens = this.host.decorateTokens ? this.host.decorateTokens(i, base) : base;
    const widgets = this.host.widgets ? this.host.widgets(text, base, i) : null;
    const wsig = widgets && widgets.length ? '\u0002' + widgets.map((w) => `${w.col}:${w.width}:${w.cls}:${w.data?.color ?? ''}:${w.data?.label ?? ''}`).join(',') : '';
    const tsig = tokens !== base && this.host.tokenSig ? '\u0003' + this.host.tokenSig(i) : '';
    const blocks = this.host.blocks ? this.host.blocks(i, text) : null;
    const bsig = blocks && blocks.length ? '\u0005' + blocks.map((b) => b.side + ':' + (b.height ? b.height + 'px' : b.rows) + ':' + b.key).join(',') : '';
    // A line drawn in a bigger or smaller type (a Markdown heading): laid out at the normal size,
    // then every x and width is multiplied, and the row is drawn at that size.
    const s = this.host.lineScale?.(i, text, base) ?? 1;
    const key = this.hl.stateBefore(i) + '\u0000' + text + wsig + tsig + bsig + (s !== 1 ? '\u0006' + s : '');
    let L = this.lineCache.get(key);
    if (L) {
      // Refresh on use, so the lines on screen are the last to be evicted.
      if (keep) { this.lineCache.delete(key); this.lineCache.set(key, L); }
      return L;
    }
    if (s !== 1) {
      const W = this.wrapWidth, A = this.alignWidth;
      this.wrapWidth = W / s; this.alignWidth = A / s;
      try { L = this.build(text, tokens, widgets); } finally { this.wrapWidth = W; this.alignWidth = A; }
      scaleLine(L, s);
    } else L = this.build(text, tokens, widgets);
    L.key = key;
    if (blocks && blocks.length) {
      // Blocks are whole rows or any height in pixels: kept in row units, fractions allowed.
      const lh = this.lineHeight, rowsOf = (b: Block) => (b.height ? b.height / lh : b.rows);
      L.blocks = blocks;
      L.above = blocks.reduce((n, b) => n + (b.side === 'above' ? rowsOf(b) : 0), 0);
      L.below = blocks.reduce((n, b) => n + (b.side === 'below' ? rowsOf(b) : 0), 0);
    }
    if (keep) lruSet(this.lineCache, key, L, 5000);
    return L;
  }
  /** Measures line i and stores its exact row count. Returns true if the count changed. keep: cache the built line. */
  ensureExact(i: number, keep = true): boolean {
    const L = this.line(i, keep);
    const rows = L.rows.length * (L.scale ?? 1) + (L.above ?? 0) + (L.below ?? 0);
    this.exact[i] = 1;
    let changed = false;
    if (this.rows[i] !== rows) {
      this.rows[i] = rows;
      if (!this.structDirty) this.index.set(i, this.hidden[i] ? 0 : rows);
      changed = true;
    }
    if (this.widths[i] !== L.width) {
      const old = this.widths[i];
      this.widths[i] = L.width;
      if (L.width > this._maxWidth) this._maxWidth = L.width;
      // Recounting every line here cost 10 ms per keystroke in a 500 000-line file: later, once.
      else if (old >= this._maxWidth) this.maxStale = true;
    }
    return changed;
  }
  /**
   * Measures not-yet-measured lines until the time budget runs out.
   */
  measureSome(budgetMs: number): { changed: boolean, done: boolean } {
    const end = performance.now() + budgetMs, n = this.doc.lineCount;
    let changed = false;
    while (this.bgCursor < n) {
      const i = this.bgCursor++;
      if (this.exact[i]) continue;
      if (this.ensureExact(i, false)) changed = true;
      if (performance.now() > end) break;
    }
    return { changed, done: this.bgCursor >= n };
  }

  /** Lines [line, line+removed) were replaced by `added` lines (doc already updated). */
  splice(line: number, removed: number, added: number): void {
    const fill = (v: number) => new Array<number>(added).fill(v);
    // The widest line went away: counted again when asked.
    for (let i = line; i < line + removed; i++) if (this.widths[i] >= this._maxWidth) { this.maxStale = true; break; }
    this.rows = spliceArray(this.rows, line, removed, fill(1));
    this.widths = spliceArray(this.widths, line, removed, fill(0));
    this.exact = spliceArray(this.exact, line, removed, fill(0));
    this.hidden = spliceArray(this.hidden, line, removed, fill(0));
    for (let i = line; i < line + added; i++) { this.estimate(i); if (this.widths[i] > this._maxWidth && !this.maxStale) this._maxWidth = this.widths[i]; }
    // Lines in, lines out: the row index takes the splice in one chunk (no rebuild).
    if (this.structDirty) return;
    this.index.splice(line, removed, this.rows.slice(line, line + added));
    if (line < this.bgCursor) this.bgCursor = line;
  }
  /** After an edit: measure the edited lines, rebuild the index if lines moved. */
  afterEdit(from: number, to: number): void {
    if (this.structDirty) this.rebuildIndex();
    const last = Math.min(to, from + 200, this.doc.lineCount - 1);
    for (let i = from; i <= last; i++) this.ensureExact(i);
  }

  totalRows(): number { return this.index.total(); }
  rowStart(line: number): number { return this.index.prefix(line); }
  lineAtRow(r: number): number {
    let line = this.index.find(Math.max(0, r));
    while (line > 0 && this.hidden[line]) line--;
    return line;
  }
  /** Nearest visible line at or before i. */
  visibleLine(i: number): number { while (i > 0 && this.hidden[i]) i--; return i; }

  /**
   * @param widgets sorted by col
   */
  build(text: string, tokens: Token[], widgets: InlineWidget[] | null = null): LineLayout {
    const m = this.measurer;
    const tb = clusterBounds(text);
    // Inline widgets become zero-length clusters with a width of their own.
    let b = tb;
    let wid: (InlineWidget | null)[] | null = null;
    if (widgets && widgets.length) {
      const arr: number[] = [];
      wid = [];
      let w = 0, k = 0;
      while (k < tb.length) {
        const pos = tb[k];
        if (w < widgets.length && widgets[w].col <= pos) {
          const W = widgets[w++];
          arr.push(pos); wid.push(W); // the widget's cluster starts here
          // A widget with "to" covers text (an inline fold): its cluster ends at "to".
          if (W.to !== undefined && W.to > pos) while (k < tb.length && tb[k] < W.to) k++;
          continue;
        }
        arr.push(pos); wid.push(null);
        k++;
      }
      b = Int32Array.from(arr);
    }
    const n = b.length - 1;
    const sty: string[] = new Array<string>(n).fill('');
    for (let k = 0, t = 0; k < n; k++) {
      if (wid && wid[k]) continue;
      const p = b[k];
      while (t < tokens.length && tokens[t].to <= p) t++;
      if (t < tokens.length && tokens[t].from <= p) sty[k] = tokens[t].c;
    }
    // A right-to-left document lays out every line as a bidi row (measured in the DOM, base direction rtl).
    const docRtl = this.direction === 'rtl', rtl = docRtl || RTL_RE.test(text);
    const L: LineLayout = { text, n, b, sty, rtl, wid, cl: new Float64Array(n), cr: new Float64Array(n), tabs: null, rows: [], width: 0, key: '' };
    const isTab = (k: number) => !(wid && wid[k]) && text.charCodeAt(b[k]) === 9;
    const breakable = (k: number): boolean => { if (wid && wid[k]) return false; const c = text.charCodeAt(b[k]); return c === 32 || c === 9; };
    const W = this.wrapWidth, tabW = this.tabWidth;

    let fixed = new Float64Array(n);
    // Invisible and control characters become labelled boxes (Trojan-source style text stays visible).
    if ((this.host as { options?: { showInvisibles?: boolean } }).options?.showInvisibles !== false && /[ -- ­᠎​-‏‪-‮⁠-⁤⁦-⁩﻿]/.test(text)) {
      for (let k = 0; k < n; k++) {
        if (wid && wid[k]) continue;
        const lab = invisibleLabel(text.slice(b[k], b[k + 1]));
        if (!lab) continue;
        (L.inv ??= [])[k] = lab;
        (L.invW ??= [])[k] = Math.ceil(m.width(lab, 'inv')) + 6;
      }
    }
    if (!rtl) {
      for (let k = 0; k < n; k++) {
        if (isTab(k)) continue;
        const wk = wid && wid[k];
        if (wk) { fixed[k] = wk.width; continue; }
        if (L.inv?.[k]) { fixed[k] = (L.invW as number[])[k]; continue; }
        const code = text.charCodeAt(b[k]);
        fixed[k] = b[k + 1] - b[k] === 1 && code < 128 ? m.ascii(code, sty[k]) : m.cluster(text.slice(b[k], b[k + 1]), sty[k]);
      }
    } else {
      // RTL: never guess. Tabs start at one tab width (fixed below to real
      // stops); everything else is read from a hidden DOM row.
      for (let k = 0; k < n; k++) if (isTab(k)) (L.tabs ??= new Float64Array(n))[k] = tabW;
      if (W !== Infinity && n) {
        const mm = m.measureRow(this.runs(L, 0, n), b, 0, n);
        for (let k = 0; k < n; k++) fixed[k] = mm.cr[k] - mm.cl[k];
      }
    }
    const widthAt = rtl
      ? (k: number) => (isTab(k) ? tabW : fixed[k])
      : (k: number, x: number) => (isTab(k) ? tabAdvance(x, tabW) : fixed[k]);
    const breaks = W === Infinity || n === 0 ? [] : wrapClusters(n, widthAt, breakable, W);
    const starts = [0, ...breaks];
    for (let r = 0; r < starts.length; r++) {
      const c0 = starts[r], c1 = r + 1 < starts.length ? starts[r + 1] : n;
      const row: Row = { c0, c1, from: b[c0], to: b[c1], width: 0, cx: null, runs: null };
      if (!rtl) {
        let x = 0;
        for (let k = c0; k < c1; k++) {
          const w = isTab(k) ? tabAdvance(x, tabW) : fixed[k];
          if (isTab(k)) (L.tabs ??= new Float64Array(n))[k] = w;
          L.cl[k] = x; x += w; L.cr[k] = x;
        }
        row.width = x;
      } else {
        let mm = m.measureRow(this.runs(L, c0, c1), b, c0, c1);
        // Real tab stops in bidi rows: size each tab from where it was drawn.
        for (let iter = 0; iter < 3 && L.tabs; iter++) {
          let moved = false;
          for (let k = c0; k < c1; k++) {
            if (!isTab(k)) continue;
            const want = tabAdvance(mm.cl[k - c0], tabW);
            if (Math.abs(want - L.tabs[k]) > 0.5) { L.tabs[k] = want; moved = true; }
          }
          if (!moved) break;
          mm = m.measureRow(this.runs(L, c0, c1), b, c0, c1);
        }
        L.cl.set(mm.cl, c0); L.cr.set(mm.cr, c0);
        row.cx = mm.cx; row.width = mm.width;
      }
      L.rows.push(row);
      L.width = Math.max(L.width, row.width);
    }
    // Right-to-left document: each row ends at the right edge; its positions move right by the gap.
    if (docRtl) {
      const A = W !== Infinity ? W : this.alignWidth;
      for (const row of L.rows) {
        const shift = Math.max(0, A - row.width);
        if (!shift) continue;
        for (let k = row.c0; k < row.c1; k++) { L.cl[k] += shift; L.cr[k] += shift; }
        if (row.cx) row.cx = row.cx.map((x) => x + shift);
        row.shift = shift;
      }
    }
    return L;
  }

  /** Text runs: consecutive clusters with one class; each tab is its own run. */
  runs(L: LineLayout, c0: number, c1: number): Run[] {
    const out: Run[] = [];
    const { b, sty, text, wid } = L;
    const special = (k: number) => (wid && wid[k]) || text.charCodeAt(b[k]) === 9 || L.inv?.[k];
    let k = c0;
    while (k < c1) {
      const s = sty[k];
      const w = wid && wid[k];
      if (w) {
        out.push({ from: b[k], to: b[k + 1], text: '', c: '', tab: 0, widget: w, k0: k, k1: k + 1 });
        k++; continue;
      }
      if (L.inv?.[k]) {
        out.push({ from: b[k], to: b[k + 1], text: text.slice(b[k], b[k + 1]), c: 'inv', tab: (L.invW as number[])[k], label: L.inv[k], k0: k, k1: k + 1 });
        k++; continue;
      }
      if (text.charCodeAt(b[k]) === 9) {
        out.push({ from: b[k], to: b[k + 1], text: '\t', c: s, tab: L.tabs ? L.tabs[k] : this.tabWidth, k0: k, k1: k + 1 });
        k++; continue;
      }
      let e = k + 1;
      while (e < c1 && sty[e] === s && !special(e)) e++;
      out.push({ from: b[k], to: b[e], text: text.slice(b[k], b[e]), c: s, tab: 0, k0: k, k1: e });
      k = e;
    }
    return out;
  }
  rowRuns(L: LineLayout, r: number): Run[] {
    const row = L.rows[r];
    return (row.runs ??= this.runs(L, row.c0, row.c1));
  }

  /** Row of a column; at a wrap point side < 0 keeps the previous row.
   */
  rowIndexFor(L: LineLayout, col: number, side = 1): number {
    const rows = L.rows;
    let r = 0;
    while (r < rows.length - 1 && col >= rows[r].to) r++;
    if (side < 0 && r > 0 && col === rows[r].from) r--;
    return r;
  }
  /** Caret x at boundary index k of row r. */
  caretX(L: LineLayout, r: number, k: number): number {
    const row = L.rows[r];
    if (row.cx) return row.cx[k - row.c0];
    if (k < row.c1) return L.cl[k];
    return row.c1 > row.c0 ? L.cr[row.c1 - 1] : 0;
  }
  /** Is cluster k right-to-left (bidi rows)? */
  clusterIsRtl(L: LineLayout, r: number, k: number): boolean {
    const s = L.text.slice(L.b[k], L.b[k + 1]);
    if (RTL_RE.test(s)) return true;
    if (/[\p{L}\p{N}]/u.test(s)) return false;
    const row = L.rows[r];
    if (!row.cx) return false;
    const before = row.cx[k - row.c0];
    return Math.abs(before - L.cr[k]) < Math.abs(before - L.cl[k]);
  }

  /**
   * Caret position of an offset in content coordinates.
   */
  coordsAt(off: number, side = 1): { x: number, y: number, h: number, line: number, row: number } {
    const doc = this.doc, lh = this.lineHeight;
    off = Math.max(0, Math.min(off, doc.length));
    let line = doc.lineAt(off), col = off - doc.lineStart(line);
    if (this.hidden[line]) { line = this.visibleLine(line); col = doc.line(line).length; side = 1; }
    this.ensureExact(line);
    const L = this.line(line), r = this.rowIndexFor(L, col, side), row = L.rows[r];
    const k = Math.max(row.c0, Math.min(boundaryIndex(L.b, col), row.c1));
    return { x: this.caretX(L, r, k), y: this.rowTop(line, L, r) * lh, h: lh * (L.scale ?? 1), line, row: r };
  }
  /** Top of text row r of a line, in row units (scaled rows are taller). */
  rowTop(line: number, L: LineLayout, r: number): number { return this.rowStart(line) + (L.above ?? 0) + r * (L.scale ?? 1); }

  /**
   * Offset under a point in content coordinates.
   */
  offsetAt(x: number, y: number): { pos: number, side: number } {
    const lh = this.lineHeight;
    const vr = y / lh; // in row units, with fractions (rows of other heights)
    if (vr < 0) return { pos: 0, side: 1 };
    if (vr >= this.totalRows()) return { pos: this.doc.length, side: 1 };
    let line = this.lineAtRow(vr);
    for (let i = 0; i < 3 && this.ensureExact(line); i++) line = this.lineAtRow(vr); // estimates were off
    const L = this.line(line);
    // Rows of blocks above or below the text: a click there means the line's start or end.
    const rel = (vr - this.rowStart(line) - (L.above ?? 0)) / (L.scale ?? 1);
    if (rel < 0) return { pos: this.doc.lineStart(line), side: 1 };
    if (rel >= L.rows.length) return { pos: this.doc.lineEnd(line), side: 1 };
    const r = Math.floor(rel);
    const row = L.rows[r], ls = this.doc.lineStart(line);
    const sideOf = (k: number) => (k === row.c1 && r < L.rows.length - 1 ? -1 : 1);
    if (row.cx) {
      // Bidi row: the glyph under x, then its logical start or end by the
      // half that was hit and its direction.
      for (let k = row.c0; k < row.c1; k++) {
        if (x < L.cl[k] || x >= L.cr[k]) continue;
        const rightHalf = x >= (L.cl[k] + L.cr[k]) / 2;
        const k2 = this.clusterIsRtl(L, r, k) !== rightHalf ? k + 1 : k;
        return { pos: ls + L.b[k2], side: sideOf(k2) };
      }
    }
    let best = row.c0, bestD = Infinity;
    for (let k = row.c0; k <= row.c1; k++) {
      const d = Math.abs(this.caretX(L, r, k) - x);
      if (d < bestD) { bestD = d; best = k; }
    }
    return { pos: ls + L.b[best], side: sideOf(best) };
  }

  /** Visual left/right step inside a bidi row; null when the row is LTR or the edge is reached.
   */
  visualStep(off: number, side: number, dir: number): { pos: number, side: number } | null {
    const doc = this.doc, line = doc.lineAt(off), col = off - doc.lineStart(line);
    const L = this.line(line);
    if (!L.rtl) return null;
    const r = this.rowIndexFor(L, col, side), row = L.rows[r];
    const cur = this.caretX(L, r, Math.max(row.c0, Math.min(boundaryIndex(L.b, col), row.c1)));
    let best = -1, bestX = dir > 0 ? Infinity : -Infinity;
    for (let k = row.c0; k <= row.c1; k++) {
      const x = this.caretX(L, r, k);
      if (dir > 0 ? x > cur + 0.5 && x < bestX : x < cur - 0.5 && x > bestX) { bestX = x; best = k; }
    }
    if (best < 0) return null;
    return { pos: doc.lineStart(line) + L.b[best], side: best === row.c1 && r < L.rows.length - 1 ? -1 : 1 };
  }

  /** Rect of the cluster starting at an offset. */
  clusterRect(off: number): { x: number, w: number, y: number, h: number } | null {
    const line = this.doc.lineAt(off), col = off - this.doc.lineStart(line);
    if (this.hidden[line]) return null;
    const L = this.line(line);
    if (col >= L.text.length) return null;
    const r = this.rowIndexFor(L, col, 1), k = boundaryIndex(L.b, col);
    return { x: L.cl[k], w: L.cr[k] - L.cl[k], y: this.rowTop(line, L, r) * this.lineHeight, h: this.lineHeight * (L.scale ?? 1) };
  }
}

/** Multiplies every x and width of a line laid out at the normal size. */
function scaleLine(L: LineLayout, s: number): void {
  L.scale = s;
  for (let k = 0; k < L.n; k++) { L.cl[k] *= s; L.cr[k] *= s; }
  if (L.tabs) for (let k = 0; k < L.n; k++) L.tabs[k] *= s;
  if (L.invW) L.invW = L.invW.map((w) => w * s);
  // Widgets are drawn as wide as the line says: copies, the provider's objects stay as they are.
  if (L.wid) L.wid = L.wid.map((w) => (w ? { ...w, width: w.width * s } : null));
  L.width *= s;
  for (const row of L.rows) {
    row.width *= s;
    if (row.cx) row.cx = row.cx.map((x) => x * s);
    if (row.shift) row.shift *= s;
    row.runs = null; // runs carry tab widths and widgets: made again from the scaled line
  }
}
