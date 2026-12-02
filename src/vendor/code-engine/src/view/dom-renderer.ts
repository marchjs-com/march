// DOM renderer. Draws a display list: text rows (keyed, rebuilt only when
// their content changes), gutter, decoration rectangles, flashes and carets.
// A renderer only has to implement draw(displayList) and dispose().
import { buildRow } from './row.ts';
import type { Run, RunSpan } from './row.ts';

export type Rect = { x: number, y: number, w: number, h: number, cls: string };
export type RowMeta = { line: number, k: number, ls: number };
/** x0: a row drawn from a later column (horizontal virtualization) starts this far right */
export type RowItem = { key: string, sig: string, y: number, runs: Run[], meta: RowMeta, dim?: boolean, x0?: number, scale?: number };
/** a whole-row block (layer coordinates) */
export type BlockItem = { key: string, y: number, h: number, render: () => HTMLElement };
/** mark: classes of the left marker column (breakpoint, bookmark, execution line); '' = empty but clickable, undefined = no column */
export type GutterItem = {
  y: number, text: string, active: boolean, fold: '' | 'open' | 'closed', line: number, diag?: number, chg?: string, mark?: string,
  cols?: { id: string, x: number, w: number, text: string, cls: string, title: string }[],
};
export type CaretItem = { x: number, y: number, h: number, primary: boolean, born: boolean };
export type FlashItem = { id: number, rects: Rect[] };
/** reveal: document ranges whose comments are shown at full strength (opacity only, no layout change). */
export type DisplayList = {
  height: number, width: number, layerWidth: number, layerLeft: number, layerTop: number,
  scrollTop: number, viewHeight: number, gutterOffset: number, gutterWidth: number, lineHeight: number,
  rows: RowItem[], gutter: GutterItem[], rects: Rect[], brackets: Rect[], flashes: FlashItem[], blocks?: BlockItem[],
  carets: CaretItem[], input: { x: number, y: number }, reveal: [number, number][],
};
export type ViewElements = {
  gutter: HTMLElement, gutterInner: HTMLElement, scroller: HTMLElement, sizer: HTMLElement, layer: HTMLElement,
  back: HTMLElement, text: HTMLElement, flashes: HTMLElement, front: HTMLElement, input: HTMLTextAreaElement,
};

/** An element that remembers what it draws (rectangle key, line number). */
type Tagged = HTMLElement & { _k?: string, _line?: number };

export class DOMRenderer {
  els: ViewElements;
  rows = new Map<string, { el: HTMLElement, sig: string, y: number, meta: RowMeta }>();
  flashEls = new Map<number, HTMLElement[]>();
  caretSig = '';
  /** container of whole-row blocks */
  blockBox: HTMLElement | null = null;
  blockEls: Map<string, HTMLElement> | undefined = undefined;
  /** plugin gutter columns */
  gcols: HTMLElement | null = null;
  bracketSig = '';
  kind = 'dom';
  constructor(els: ViewElements) {
    this.els = els;
  }

  pool(parent: HTMLElement, count: number, cls: string, tag = 'div'): HTMLElement[] {
    while (parent.children.length < count) { const d = document.createElement(tag); d.className = cls; parent.appendChild(d); }
    while (parent.children.length > count) (parent.lastChild as Element).remove();
    return [...parent.children] as HTMLElement[];
  }

  /**
   * Rectangles (selection, current line, guides…), matched to the elements of the last frame by
   * class and row, not by position in the list: a selection growing upwards puts its new row first,
   * and only that row must fade in (the selection's CSS animation plays when an element takes the
   * class), not the row at the far end that happened to get the new element.
   */
  drawRects(parent: HTMLElement, list: Rect[]): void {
    const old = [...parent.children] as Tagged[];
    const byKey = new Map<string, Tagged[]>();
    for (const e of old) { const k = e._k; if (k) { const a = byKey.get(k); if (a) a.push(e); else byKey.set(k, [e]); } }
    const got: (Tagged | undefined)[] = list.map((r) => byKey.get(r.cls + '|' + r.y)?.pop());
    const used = new Set(got);
    const free = old.filter((e) => !used.has(e));
    list.forEach((r, i) => {
      let e = got[i];
      if (!e) {
        // A new selection row needs an element that had another class: taking the class starts its
        // fade-in, like a new element. Other rectangles do not animate and take any spare element.
        const k = r.cls === 'ce-sel' ? free.findIndex((x) => x.className !== r.cls) : free.length - 1;
        e = k >= 0 ? free.splice(k, 1)[0] : document.createElement('div') as Tagged;
        if (!e.parentNode) parent.appendChild(e);
        e.className = r.cls;
      }
      e._k = r.cls + '|' + r.y;
      e.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
    });
    for (const e of free) e.remove();
  }

  /** Whole-row blocks, kept while their key stays. */
  drawBlocks(items: BlockItem[]): void {
    if (!items.length && !this.blockEls?.size) return;
    if (!this.blockBox) { this.blockBox = document.createElement('div'); this.blockBox.className = 'ce-blocks'; this.els.layer.append(this.blockBox); }
    const els: Map<string, HTMLElement> = (this.blockEls ??= new Map());
    const seen = new Set<string>();
    for (const b of items) {
      let el = els.get(b.key);
      if (!el) { el = b.render(); el.classList.add('ce-block'); this.blockBox.append(el); els.set(b.key, el); }
      el.style.top = b.y + 'px';
      el.style.height = b.h + 'px';
      seen.add(b.key);
    }
    for (const [k, el] of els) if (!seen.has(k)) { el.remove(); els.delete(k); }
  }
  drawRows(dl: DisplayList): void {
    const text = this.els.text;
    const seen = new Set<string>();
    for (const row of dl.rows) {
      let e = this.rows.get(row.key);
      if (!e || e.sig !== row.sig) {
        e?.el.remove();
        e = { el: buildRow(row.runs), sig: row.sig, y: -1, meta: row.meta };
        if (row.x0) e.el.style.paddingLeft = row.x0 + 'px';
        // A line in a bigger or smaller type: the layout already multiplied its x positions.
        if (row.scale) { const st = e.el.style; st.fontSize = row.scale * 100 + '%'; st.height = st.lineHeight = `calc(var(--ce-line-height,20px) * ${row.scale})`; }
        text.appendChild(e.el);
        this.rows.set(row.key, e);
      }
      e.meta = row.meta;
      if (e.y !== row.y) { e.el.style.top = row.y + 'px'; e.y = row.y; }
      // Focus mode: rows outside the block being worked on are dimmed.
      if (e.el.classList.contains('ce-dimmed') !== !!row.dim) e.el.classList.toggle('ce-dimmed', !!row.dim);
      seen.add(row.key);
    }
    for (const [key, e] of this.rows) if (!seen.has(key)) { e.el.remove(); this.rows.delete(key); }
    // Comment reveal: a class on comment spans inside the ranges (CSS fades opacity).
    for (const e of this.rows.values()) {
      const ls = e.meta.ls;
      for (const child of e.el.children) {
        const s = child as RunSpan;
        if (!s.classList.contains('ce-tok-c')) continue;
        const a = ls + s._from, z = ls + s._to;
        const on = dl.reveal.some(([f, t]) => a < t && z > f);
        if (s.classList.contains('ce-reveal') !== on) s.classList.toggle('ce-reveal', on);
      }
    }
  }

  draw(dl: DisplayList): void {
    const { sizer, layer, back, front, gutterInner, input, gutter } = this.els;
    sizer.style.height = dl.height + 'px';
    sizer.style.width = dl.width + 'px';
    layer.style.cssText = `left:${dl.layerLeft}px;top:${dl.layerTop}px;width:${dl.layerWidth}px`;
    gutter.style.width = dl.gutterWidth + 'px';
    this.drawRows(dl);
    this.drawBlocks(dl.blocks ?? []);

    gutterInner.style.transform = `translateY(${dl.gutterOffset}px)`;
    const n = dl.gutter.length;
    const nums = this.pool(gutterInner, n * 3, '');
    dl.gutter.forEach((g, i) => {
      const num = nums[i * 3], fold = nums[i * 3 + 1], mark = nums[i * 3 + 2];
      // Left marker column: breakpoints, bookmarks, the line being executed.
      if (g.mark === undefined) mark.style.cssText = 'display:none';
      else { mark.className = 'ce-gmark' + (g.mark ? ' ' + g.mark : ''); mark.style.cssText = `top:${g.y}px`; (mark as Tagged)._line = g.line; }
      if (num.textContent !== g.text) num.textContent = g.text;
      num.className = 'ce-ln' + (g.active ? ' ce-active' : '') + (g.diag ? ' ce-ln-' + g.diag : '') + (g.chg ? ' ce-chg-' + g.chg : '');
      num.style.top = g.y + 'px';
      fold.className = g.fold ? 'ce-fold' + (g.fold === 'closed' ? ' ce-closed' : '') : '';
      fold.style.cssText = g.fold ? `top:${g.y}px` : 'display:none';
      (fold as Tagged)._line = g.line;
    });
    // Plugin gutter columns, in their own layer (the pool above keeps three elements per line).
    const cells = dl.gutter.flatMap((g) => (g.cols ?? []).map((c) => ({ ...c, y: g.y, line: g.line })));
    if (cells.length || this.gcols) {
      if (!this.gcols) { this.gcols = document.createElement('div'); this.gcols.className = 'ce-gcols'; gutter.append(this.gcols); }
      this.gcols.style.transform = gutterInner.style.transform;
      const els = this.pool(this.gcols, cells.length, 'ce-gcell');
      cells.forEach((c, i) => {
        const e = els[i];
        e.className = 'ce-gcell' + (c.cls ? ' ' + c.cls : '');
        e.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px`;
        if (e.textContent !== c.text) e.textContent = c.text;
        if (c.title) e.title = c.title; else e.removeAttribute('title');
        e.dataset.col = c.id;
        (e as Tagged)._line = c.line;
      });
    }

    this.drawRects(back, dl.rects);

    // Brackets: recreated when the pair changes, so the pulse animation replays.
    const bsig = dl.brackets.map((r) => r.x + ',' + r.y).join(';');
    if (bsig !== this.bracketSig) {
      this.bracketSig = bsig;
      for (const old of [...this.els.flashes.querySelectorAll('.ce-bracket')]) old.remove();
      for (const r of dl.brackets) {
        const e = document.createElement('div');
        e.className = 'ce-bracket';
        e.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
        this.els.flashes.appendChild(e);
      }
    }

    // Flashes: one element set per flash id, removed when the flash ends.
    const live = new Set(dl.flashes.map((f) => f.id));
    for (const [id, els] of this.flashEls) if (!live.has(id)) { els.forEach((e) => e.remove()); this.flashEls.delete(id); }
    for (const f of dl.flashes) {
      if (this.flashEls.has(f.id)) continue;
      const els = f.rects.map((r) => {
        const e = document.createElement('div');
        e.className = r.cls;
        e.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
        this.els.flashes.appendChild(e);
        return e;
      });
      this.flashEls.set(f.id, els);
    }

    const carets = this.pool(front, dl.carets.length, 'ce-caret');
    dl.carets.forEach((c, i) => {
      const e = carets[i];
      e.className = 'ce-caret' + (c.primary ? '' : ' ce-secondary') + (c.born ? ' ce-born' : '');
      const pos = `translate(${c.x - 1}px, ${c.y}px)`;
      e.style.transform = pos;
      e.style.setProperty('--ce-caret-pos', pos);
      e.style.height = c.h + 'px';
    });
    const sig = dl.carets.map((c) => c.x + ',' + c.y).join(';');
    if (sig !== this.caretSig) { // restart the blink so a moving caret is always visible
      this.caretSig = sig;
      front.classList.remove('ce-blinking');
      void front.offsetWidth;
      front.classList.add('ce-blinking');
    }
    input.style.transform = `translate(${dl.input.x}px, ${dl.input.y}px)`;
  }

  /** The element drawing a row (for alignment checks). */
  rowElement(key: string): HTMLElement | null { return this.rows.get(key)?.el ?? null; }

  dispose(): void {
    for (const e of this.rows.values()) e.el.remove();
    this.rows.clear();
    for (const els of this.flashEls.values()) els.forEach((e) => e.remove());
    this.flashEls.clear();
  }
}
