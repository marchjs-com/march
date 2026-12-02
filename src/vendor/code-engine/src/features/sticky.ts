// Sticky scroll: the headers of the blocks the top visible line is in ("class A {", "render() {")
// stay pinned at the top of the text area while their block is on screen. Blocks are found by
// indentation (the same rule as the indent guides), with bounded scans: it runs on every scroll.
// A header is pushed up by the end of its block, and a click scrolls to it.
import { buildRow } from '../view/row.ts';
import type { Editor } from '../editor.ts';

const LIMIT = 3000;
const CLOSER_RE = /^\s*[}\])]/;

export class StickyScroll {
  ed: Editor;
  el: HTMLElement;
  sig = '';
  cacheVersion = '';
  headCache: Map<number, number[]> = new Map();
  endCache: Map<number, number> = new Map();
  /** header lines shown, outermost first */
  lines: number[] = [];
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.el = document.createElement('div');
    this.el.className = 'ce-sticky';
    this.el.hidden = true;
    this.el.setAttribute('aria-hidden', 'true'); // the same lines are in the text for screen readers
    ed.host.append(this.el);
    this.el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const row = (e.target as HTMLElement).closest<HTMLElement>('[data-line]');
      if (row) this.go(Number(row.dataset.line));
    });
    this.off = ed.on('update', () => this.update());
  }
  dispose() { this.off(); this.el.remove(); }

  /** Results of the scans below are kept until the text (or the folds) change. */
  cached() {
    const ed = this.ed, v = ed.doc.length + ':' + ed.history.done.length + ':' + ed.history.undone.length + ':' + ed.folds.list.length;
    if (v !== this.cacheVersion) { this.cacheVersion = v; this.headCache = new Map(); this.endCache = new Map(); }
    return { heads: this.headCache, ends: this.endCache };
  }
  /** Headers of the blocks that contain `line`, outermost first. */
  headers(line: number): number[] {
    const c = this.cached().heads;
    let r = c.get(line);
    if (!r) { r = this.scanHeaders(line); if (c.size > 5000) c.clear(); c.set(line, r); }
    return r;
  }
  scanHeaders(line: number): number[] {
    const ed = this.ed, out: number[] = [];
    let ind = ed.guideIndent(line);
    for (let i = line - 1; i >= 0 && ind > 0 && line - i < LIMIT; i--) {
      const t = ed.doc.line(i);
      if (!t.trim() || ed.layout.hidden[i]) continue;
      const w = ed.indentWidth(t);
      if (w >= ind) continue;
      ind = w;
      if (!CLOSER_RE.test(t)) out.push(i);
    }
    return out.reverse();
  }
  /** First line after the block of header h (indented no deeper than h). */
  blockEnd(h: number): number {
    const c = this.cached().ends;
    let r = c.get(h);
    if (r === undefined) { r = this.scanBlockEnd(h); c.set(h, r); }
    return r;
  }
  scanBlockEnd(h: number): number {
    const ed = this.ed, hi = ed.indentWidth(ed.doc.line(h));
    for (let i = h + 1; i < ed.doc.lineCount && i - h < LIMIT; i++) if (ed.doc.line(i).trim() && ed.indentWidth(ed.doc.line(i)) <= hi) return i;
    return ed.doc.lineCount;
  }

  update() {
    const ed = this.ed, o = ed.options, lay = ed.layout, lh = lay.lineHeight, s = ed.els.scroller;
    const max = o.stickyScroll ? Math.max(0, o.stickyScrollMaxLines | 0) : 0;
    const v = ed.view;
    if (!max || v.scrollTop < lh) { this.hide(); return; }
    const top = v.scrollTop - 4; // PAD_TOP
    // Headers of the top line; header i is pinned once its own row has scrolled under slot i.
    // The line just below the pinned rows may sit in a deeper block: extend once (never shrink,
    // so the rows do not flicker near a block end).
    const pinned = (all: number[]) => {
      const out: number[] = [];
      for (let i = 0; i < all.length && out.length < max; i++) {
        if (lay.rowStart(all[i]) * lh > top + i * lh) break;
        out.push(all[i]);
      }
      return out;
    };
    let heads = pinned(this.headers(lay.lineAtRow(Math.max(0, Math.floor(top / lh)))));
    const below = pinned(this.headers(lay.lineAtRow(Math.max(0, Math.floor((top + heads.length * lh) / lh)))));
    if (below.length > heads.length && heads.every((h, i) => below[i] === h)) heads = below;
    // Each header stays until the last line of its block reaches its slot, then is pushed up
    // (under the outer ones); a block already above its slot ends the list.
    const ys: number[] = [];
    for (let i = 0; i < heads.length; i++) {
      // The block's last line: its closing line ("}", "});") when it has one.
      const end = this.blockEnd(heads[i]);
      const last = end < ed.doc.lineCount && CLOSER_RE.test(ed.doc.line(end)) ? end : Math.max(heads[i], end - 1);
      const lastBottom = (lay.rowStart(last) + (lay.rows[last] ?? 1)) * lh - top;
      if (lastBottom <= i * lh) { heads.length = i; break; }
      ys.push(Math.min(i * lh, lastBottom - lh));
    }
    if (!heads.length) { this.hide(); return; }
    const gw = ed.gutterWidth(), sl = v.scrollLeft;
    const sig = heads.join(',') + '|' + ys.join(',') + '|' + sl + '|' + gw + '|' + lay.generation + '|' + heads.map((h) => lay.line(h).key).join('\u0001') + '|' + ed.doc.lineAt(ed.mainRange.head);
    this.el.style.top = v.top + 'px';
    this.el.style.width = gw + v.width + 'px';
    this.el.hidden = false;
    if (sig === this.sig) return;
    this.sig = sig;
    this.lines = heads;
    const frag = document.createDocumentFragment();
    const visibleH = Math.max(...ys.map((y) => y + lh));
    this.el.style.height = Math.max(0, visibleH) + 'px';
    const cur = ed.doc.lineAt(ed.mainRange.head);
    heads.forEach((h, i) => {
      const row = document.createElement('div');
      row.className = 'ce-sticky-row' + (i === heads.length - 1 ? ' ce-last' : '');
      row.dataset.line = String(h);
      row.style.top = ys[i] + 'px';
      row.style.zIndex = String(10 - i);
      const num = document.createElement('div');
      num.className = 'ce-sticky-num' + (h === cur ? ' ce-active' : '');
      num.style.width = gw + 'px';
      num.textContent = o.lineNumbers === 'off' ? '' : String(h + 1);
      const text = document.createElement('div');
      text.className = 'ce-sticky-text';
      const L = lay.line(h), r = buildRow(lay.rowRuns(L, 0));
      r.style.transform = `translateX(${6 - sl}px)`; // PAD_LEFT
      text.append(r);
      row.append(num, text);
      frag.append(row);
    });
    this.el.replaceChildren(frag);
  }
  hide() {
    if (this.el.hidden) return;
    this.el.hidden = true;
    this.sig = '';
    this.lines = [];
  }
  /** Scrolls so that the header is the first line, caret at its first character. */
  go(line: number) {
    const ed = this.ed, ls = ed.doc.lineStart(line), text = ed.doc.line(line);
    const col = text.length - text.trimStart().length;
    ed.setSelection([{ anchor: ls + col, head: ls + col }], 0, { scroll: false });
    const i = this.lines.indexOf(line);
    ed.els.scroller.scrollTop = ed.layout.rowStart(line) * ed.layout.lineHeight + 4 - Math.max(0, i) * ed.layout.lineHeight;
    ed.focus();
  }
}

export const STICKY_CSS = `
.ce-sticky{position:absolute;left:0;z-index:5;overflow:hidden;pointer-events:auto;cursor:pointer}
.ce-sticky[hidden]{display:none}
.ce-sticky-row{position:absolute;left:0;right:0;height:var(--ce-line-height,20px);display:flex;background:var(--ce-bg,#fff)}
.ce-sticky-row:hover{background:var(--ce-sticky-hover,var(--ce-curline,#f3f6fb))}
.ce-sticky-row.ce-last{box-shadow:0 3px 4px -2px var(--ce-sticky-shadow,rgba(0,0,0,.18))}
.ce-sticky-num{flex:none;box-sizing:border-box;padding-right:22px;text-align:right;background:var(--ce-gutter-bg,#f6f6f6);color:var(--ce-gutter-fg,#999);font-variant-numeric:tabular-nums;line-height:var(--ce-line-height,20px)}
.ce-sticky-num.ce-active{color:var(--ce-gutter-active,#333)}
.ce-sticky-text{position:relative;flex:1;overflow:hidden}
.ce-sticky-text .ce-row{top:0}
`;
