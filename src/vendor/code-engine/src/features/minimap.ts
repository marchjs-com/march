// Minimap and overview ruler on one canvas at the right edge of the editor.
// - Minimap: every visual row as a 2 px strip of token-coloured blocks (1 px per character).
//   A long document shows the window around the viewport; the window moves with the scroll.
//   The slider marks the viewport: drag it, or click anywhere to jump there.
// - Overview ruler: the whole document squeezed into the height of the editor, with marks for
//   errors and warnings, search matches, carets and changed lines (against the base text).
// Colours come from the theme (the token classes' computed colours), so themes need nothing new.

import type { Editor } from '../editor.ts';

const ROW = 2; // px per visual row
const RULER = 10; // px, overview ruler strip
export const MINIMAP_WIDTH = 96;

export class Minimap {
  ed: Editor;
  el: HTMLDivElement;
  canvas: HTMLCanvasElement;
  slider: HTMLDivElement;
  /** token class → colour */
  colors: Map<string, string> = new Map();
  themeKey: string;
  sig: string;
  later: string;
  textCache: { cv: HTMLCanvasElement, from: number, to: number, key: string } | null;
  timer: number;
  startRow: number;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.el = document.createElement('div');
    this.el.className = 'ce-minimap';
    this.el.setAttribute('aria-hidden', 'true');
    this.canvas = document.createElement('canvas');
    this.slider = document.createElement('div');
    this.slider.className = 'ce-minimap-slider';
    this.el.append(this.canvas, this.slider);
    ed.host.append(this.el);
    this.themeKey = '';
    this.sig = '';
    this.later = '';
    this.textCache = null;
    this.timer = 0;
    this.startRow = 0;
    const offs = [
      ed.on('update', () => this.update()),
    ];
    this.off = () => offs.forEach((f) => f());
    this.el.addEventListener('mousedown', (e) => this.onDown(e));
  }
  dispose() { clearTimeout(this.timer); this.off(); this.el.remove(); }

  /** The minimap with its ruler, or the ruler alone. */
  /** The minimap itself: on, and the editor wide enough for it (a phone keeps the text, and the ruler). */
  get text() { return this.ed.options.minimap && (this.ed.view.hostWidth || this.ed.host.clientWidth) >= 480; }
  get width() { return this.text ? MINIMAP_WIDTH : RULER + 2; }
  get on() { const o = this.ed.options; return this.text || o.overviewRuler; }

  /** Colour of a token class, read from the theme. */
  color(c: string) {
    let v = this.colors.get(c);
    if (v === undefined) {
      const s = document.createElement('span');
      s.className = c ? 'ce-tok-' + c : '';
      this.ed.els.measure.append(s);
      v = getComputedStyle(s).color;
      s.remove();
      this.colors.set(c, v);
    }
    return v;
  }

  update() {
    const ed = this.ed, o = ed.options;
    ed.host.classList.toggle('ce-has-minimap', !!this.on);
    const w = this.width + 'px';
    if (ed.host.style.getPropertyValue('--ce-minimap-w') !== w) ed.host.style.setProperty('--ce-minimap-w', w);
    this.el.hidden = !this.on;
    if (!this.on) return;
    const s = ed.els.scroller, lay = ed.layout, lh = lay.lineHeight;
    const v = ed.view, H = v.height, total = lay.totalRows();
    // Window of rows drawn: all of them if they fit, else a window that moves with the scroll.
    const fit = Math.floor(H / ROW);
    const maxScroll = Math.max(1, ed.contentHeight() - H);
    const frac = Math.min(1, v.scrollTop / maxScroll);
    this.startRow = total <= fit ? 0 : Math.round(frac * (total - fit));
    const firstRow = (v.scrollTop - 4) / lh, viewRows = H / lh;
    this.el.style.top = v.top + 'px';
    this.el.style.height = H + 'px';
    this.slider.hidden = !this.text;
    this.slider.style.top = (firstRow - this.startRow) * ROW + 'px';
    this.slider.style.height = Math.max(8, viewRows * ROW) + 'px';
    this.slider.style.right = (o.overviewRuler ? RULER : 0) + 'px';
    // Scrolling or resizing redraws at once; edits, carets, matches and diagnostics at most every
    // 120 ms, so typing does not pay for a redraw per key.
    const sig = [this.startRow, H, total, this.text, o.overviewRuler].join('|');
    const later = [ed.doc.length, ed.history.done.length, ed.history.undone.length, lay.generation,
      ed.sel.ranges.map((r) => r.head).join(','), ed.search.matches.length, ed.changes?.hunks.length ?? 0, ed.allDiagnostics().length].join('|');
    if (sig !== this.sig) { this.sig = sig; this.later = later; this.draw(); return; }
    if (later !== this.later) {
      this.later = later;
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.draw(), 120);
    }
  }

  draw() {
    const ed = this.ed, o = ed.options, lay = ed.layout, s = ed.els.scroller;
    const dpr = window.devicePixelRatio || 1, W = this.width, H = s.clientHeight;
    const cv = this.canvas;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    // Theme changes (light/dark, font size) are noticed here: colours are read again.
    const cs = getComputedStyle(ed.host), theme = cs.color + cs.backgroundColor + cs.fontSize;
    if (theme !== this.themeKey) { this.themeKey = theme; this.colors.clear(); }
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const total = lay.totalRows();
    if (this.text) this.blitText(g, W - (o.overviewRuler ? RULER : 0), H, dpr);
    if (o.overviewRuler) this.drawRuler(g, W - RULER, H, Math.max(1, total));
  }

  /**
   * The text strip comes from an offscreen canvas covering three screens of rows around the
   * window; scrolling only copies from it, and it is drawn again when the text changes or the
   * window leaves it.
   */
  blitText(g: CanvasRenderingContext2D, W: number, H: number, dpr: number) {
    const ed = this.ed, lay = ed.layout, fit = Math.ceil(H / ROW);
    const key = [this.themeKey, W, H, dpr, lay.wrapWidth, lay.generation, ed.doc.length, ed.history.done.length, ed.history.undone.length,
      ed.folds.list.length, ed.options.maxLineLength].join('|');
    let c = this.textCache;
    if (!c || c.key !== key || this.startRow < c.from || this.startRow + fit > c.to) {
      const from = Math.max(0, this.startRow - fit), to = this.startRow + 2 * fit;
      const cv = c?.cv ?? document.createElement('canvas');
      cv.width = Math.round(W * dpr); cv.height = Math.round((to - from) * ROW * dpr);
      const og = cv.getContext('2d') as CanvasRenderingContext2D;
      og.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.drawText(og, W, (to - from) * ROW, from);
      c = this.textCache = { cv, from, to, key };
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const sy = Math.round((this.startRow - c.from) * ROW * dpr), h = Math.min(Math.round(H * dpr), c.cv.height - sy);
    if (h > 0) g.drawImage(c.cv, 0, sy, c.cv.width, h, 0, 0, c.cv.width, h);
    g.restore();
  }

  /** Rows from startRow down, 1 px per character, runs of one token in one rectangle. */
  drawText(g: CanvasRenderingContext2D, W: number, H: number, startRow: number) {
    const ed = this.ed, lay = ed.layout, doc = ed.doc, tab = ed.options.tabSize;
    const cols = W - 4; // 1 px per column, 4 px left margin
    const wrapCols = lay.wrapWidth === Infinity ? Infinity : Math.max(8, Math.floor(lay.wrapWidth / ed.measurer.cell('')));
    const endRow = startRow + Math.ceil(H / ROW);
    g.globalAlpha = 0.75;
    for (let line = lay.lineAtRow(startRow); line < doc.lineCount; line++) {
      if (lay.hidden[line]) continue;
      const base = lay.rowStart(line);
      if (base > endRow) break;
      const text = doc.line(line);
      if (!text.trim()) continue;
      const toks = ed.hl.tokens(line).tokens, vis = ed.visibleLength(line); // a long line as far as it is drawn
      let col = 0, runX = -1, runY = 0, runW = 0;
      const flush = () => { if (runW) g.fillRect(4 + runX, runY, runW, ROW - 0.5); runW = 0; runX = -1; };
      for (const t of toks) {
        if (t.from >= vis) break;
        g.fillStyle = this.color(t.c);
        for (let i = t.from, end = Math.min(t.to, vis); i < end; i++) {
          const ch = text.charCodeAt(i);
          const w = ch === 9 ? tab - (col % tab) : 1;
          const blank = ch === 32 || ch === 9;
          const row = wrapCols === Infinity ? 0 : Math.floor(col / wrapCols);
          const x = wrapCols === Infinity ? col : col % wrapCols;
          const y = (base + row - startRow) * ROW;
          if (blank || x >= cols || y < 0 || y >= H) flush();
          else if (runW && y === runY && x === runX + runW) runW++;
          else { flush(); runX = x; runY = y; runW = 1; }
          col += w;
        }
        flush();
      }
    }
    g.globalAlpha = 1;
  }

  drawRuler(g: CanvasRenderingContext2D, x0: number, H: number, total: number) {
    const ed = this.ed, lay = ed.layout, doc = ed.doc;
    const yOf = (line: number) => Math.min(H - 2, (lay.rowStart(line) / total) * H);
    const cs = getComputedStyle(ed.host);
    g.fillStyle = cs.getPropertyValue('--ce-ruler-bg').trim() || 'rgba(128,128,128,.08)';
    g.fillRect(x0, 0, RULER, H);
    const mark = (line: number, color: string, x: number, w: number) => { g.fillStyle = color; g.fillRect(x0 + x, yOf(line), w, 2); };
    // Carets first (full width), so the marks of their own line stay visible on top.
    const caret = cs.getPropertyValue('--ce-ruler-caret').trim() || 'rgba(128,128,128,.55)';
    for (const r of ed.sel.ranges) mark(doc.lineAt(r.head), caret, 0, RULER);
    // Changes against the base text (see ChangeMarkers): added, modified, deleted.
    const chg: Record<string, string> = { add: cs.getPropertyValue('--ce-chg-add').trim() || '#2ea043', mod: cs.getPropertyValue('--ce-chg-mod').trim() || '#3b82f6', del: cs.getPropertyValue('--ce-chg-del').trim() || '#e5484d' };
    for (const [l, k] of ed.changes?.byLine ?? []) mark(l, chg[k], 0, 3);
    const find = cs.getPropertyValue('--ce-ruler-find').trim() || 'rgba(230,160,20,.85)';
    let last = -1;
    for (const m of ed.search.matches) { const l = doc.lineAt(m.from); if (l !== last) mark(l, find, 3, 4); last = l; }
    const sev = ['', cs.getPropertyValue('--ce-ruler-error').trim() || '#e5484d', cs.getPropertyValue('--ce-ruler-warning').trim() || '#e5a50a'];
    for (const d of ed.allDiagnostics()) if (d.severity <= 2) mark(doc.lineAt(d.from), sev[d.severity], 6, 4);
  }

  onDown(e: MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const ed = this.ed, s = ed.els.scroller, lay = ed.layout, lh = lay.lineHeight;
    const rect = this.el.getBoundingClientRect(), y = e.clientY - rect.top, x = e.clientX - rect.left;
    const H = s.clientHeight, total = lay.totalRows();
    // On the ruler strip: jump to that part of the document.
    if (ed.options.overviewRuler && (x > this.width - RULER || !this.text)) {
      s.scrollTop = (y / H) * total * lh - H / 2;
      ed.render();
      return;
    }
    const sl = this.slider.getBoundingClientRect();
    if (!(e.clientY >= sl.top && e.clientY <= sl.bottom)) {
      // Elsewhere on the minimap: centre that row, then keep dragging from there.
      const row = this.startRow + y / ROW;
      s.scrollTop = row * lh - H / 2;
      ed.render();
    }
    const startY = e.clientY, startTop = s.scrollTop;
    const fit = Math.min(total * ROW, H), sliderH = Math.max(8, (H / lh) * ROW);
    const ratio = Math.max(1, s.scrollHeight - H) / Math.max(1, fit - sliderH);
    this.el.classList.add('ce-dragging');
    const move = (ev: MouseEvent) => { s.scrollTop = startTop + (ev.clientY - startY) * ratio; ed.render(); };
    const up = () => { this.el.classList.remove('ce-dragging'); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  }
}

export const MINIMAP_CSS = `
.ce-has-minimap .ce-scroller{margin-right:var(--ce-minimap-w,${MINIMAP_WIDTH}px)}
.ce-minimap{position:absolute;right:0;width:var(--ce-minimap-w,${MINIMAP_WIDTH}px);z-index:3;cursor:default;overflow:hidden;background:var(--ce-minimap-bg,transparent);box-shadow:inset 1px 0 0 var(--ce-minimap-border,rgba(128,128,128,.12))}
.ce-minimap[hidden],.ce-minimap-slider[hidden]{display:none}
.ce-minimap canvas{position:absolute;left:0;top:0}
.ce-minimap-slider{position:absolute;left:0;background:var(--ce-minimap-slider,rgba(120,120,120,.14));transition:background .15s}
.ce-minimap:hover .ce-minimap-slider{background:var(--ce-minimap-slider-hover,rgba(120,120,120,.24))}
.ce-minimap.ce-dragging .ce-minimap-slider{background:var(--ce-minimap-slider-active,rgba(120,120,120,.34))}
`;
