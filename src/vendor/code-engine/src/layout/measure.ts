// Font measurement. Monospace cell per token class (a theme may make some
// classes italic or bold), per-cluster widths for everything outside ASCII,
// and a hidden DOM row for lines with right-to-left text. A proportional font
// (where "i" and "W" differ) gets a width per ASCII character instead of one cell:
// with kerning and ligatures off, a row is the sum of its characters' advances.
import { buildRow } from '../view/row.ts';
import type { Run, RunSpan } from '../view/row.ts';

export type RowMeasure = { cl: Float64Array, cr: Float64Array, cx: Float64Array, width: number };

export class Measurer {
  host: HTMLElement;
  probe: HTMLSpanElement;
  cells = new Map<string, number>();
  widths = new Map<string, number>();
  fontKey = '';
  rowMeasures = 0;
  /** the font is not monospaced (null: not known yet) */
  prop: boolean | null = null;
  /** ASCII advances per token class (proportional fonts) */
  asciiW = new Map<string, Float64Array>();
  /** @param host hidden element inside the editor (inherits its font) */
  constructor(host: HTMLElement) {
    this.host = host;
    this.probe = document.createElement('span');
    host.appendChild(this.probe);
  }
  reset(): void {
    const cs = getComputedStyle(this.probe);
    this.fontKey = `${cs.fontFamily}|${cs.fontSize}|${cs.fontWeight}|${cs.fontStyle}`;
    this.cells.clear();
    this.widths.clear();
    this.asciiW.clear();
    this.prop = null;
  }
  /** Is the font proportional? Measured once per font. */
  get proportional(): boolean {
    if (this.prop === null) this.prop = Math.abs(this.width('i'.repeat(40), '') - this.width('W'.repeat(40), '')) > 1;
    return this.prop;
  }
  /** Advance of one ASCII character (the cell in a monospaced font). */
  ascii(code: number, cls: string): number {
    if (!this.proportional) return this.cell(cls);
    let t = this.asciiW.get(cls);
    if (!t) { t = new Float64Array(128).fill(-1); this.asciiW.set(cls, t); }
    let w = t[code];
    if (w < 0) { w = this.width(String.fromCharCode(code).repeat(32), cls) / 32; t[code] = w; }
    return w;
  }
  /** Advance of a space (tab stops, indentation). */
  space(cls: string): number { return this.ascii(32, cls); }
  width(text: string, cls: string): number {
    this.probe.className = cls ? 'ce-tok-' + cls : '';
    this.probe.textContent = text;
    return this.probe.getBoundingClientRect().width;
  }
  /** Advance of one ASCII character in a token class. */
  cell(cls: string): number {
    let w = this.cells.get(cls);
    if (w === undefined) { w = this.width('x'.repeat(256), cls) / 256; this.cells.set(cls, w); }
    return w;
  }
  /** Width of one grapheme cluster, cached by font, class and cluster. */
  cluster(s: string, cls: string): number {
    const key = this.fontKey + '|' + cls + '|' + s;
    let w = this.widths.get(key);
    if (w === undefined) { w = this.width(s, cls); this.widths.set(key, w); }
    return w;
  }
  /**
   * Lays out a row in the hidden host and reads each cluster's rect and the
   * caret position before it (collapsed Range). Never guessed.
   */
  measureRow(runs: Run[], b: Int32Array, c0: number, c1: number): RowMeasure {
    this.rowMeasures++;
    const el = buildRow(runs);
    this.host.appendChild(el);
    const box = el.getBoundingClientRect(), origin = box.left;
    const n = c1 - c0;
    const cl = new Float64Array(n), cr = new Float64Array(n), cx = new Float64Array(n + 1);
    const range = document.createRange();
    const spans = [...el.children] as RunSpan[];
    let si = 0;
    for (let k = c0; k < c1; k++) {
      const a = b[k], z = b[k + 1];
      while (spans[si]._k1 <= k) si++;
      const s = spans[si];
      let rect: DOMRect;
      if (s._tab) { rect = s.getBoundingClientRect(); cx[k - c0] = rect.left - origin; }
      else {
        const node = s.firstChild as Text;
        range.setStart(node, a - s._from);
        range.setEnd(node, z - s._from);
        rect = range.getBoundingClientRect();
        range.collapse(true);
        const c = range.getBoundingClientRect();
        cx[k - c0] = (c.left || c.right || c.top ? c.left : rect.left) - origin;
      }
      cl[k - c0] = rect.left - origin;
      cr[k - c0] = rect.right - origin;
    }
    if (n) {
      const s = spans[spans.length - 1];
      if (s._tab) cx[n] = s.getBoundingClientRect().right - origin;
      else {
        const node = s.firstChild as Text;
        range.setStart(node, node.length);
        range.collapse(true);
        cx[n] = range.getBoundingClientRect().left - origin;
      }
    }
    el.remove();
    return { cl, cr, cx, width: box.width };
  }
}
