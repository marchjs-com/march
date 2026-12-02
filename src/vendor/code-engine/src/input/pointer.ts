// Pointer input: hit testing through the layout model. Click, drag (with
// auto-scroll), double/triple click, Alt+click (add caret), Shift+Alt+drag
// (box selection), drag-and-drop of selected text, gutter line selection and
// fold toggles, inline widget clicks, comment hover.
import { shortcutHint } from '../features/keyboard-help.ts';
import { cursor, rFrom, rTo, isEmpty } from '../state/selection.ts';
import { unitRange } from '../commands.ts';

import type { Editor } from '../editor.ts';
import type { Range as SelRange } from '../state/selection.ts';
import type { InlineWidget } from '../view/row.ts';

/** A pointer gesture in progress (selection drag, box selection, text drag, gutter drag). */
export interface Drag {
  x: number;
  y: number;
  timer: ReturnType<typeof setInterval> | 0;
  update: () => void;
  end?: (ev: MouseEvent) => void;
}
/** A selection drag that grows by characters, words or lines. */
export interface SelectDrag extends Drag {
  base: SelRange[];
  unit: 'char' | 'word' | 'line';
  anchorSpan: { from: number; to: number };
  raf: number;
}
/** What an inline widget carries in its data (the fields depend on its kind). */
interface WidgetData {
  [k: string]: unknown;
  kind: string;
  from: number;
  to: number;
  pos: number;
  line: number;
  action: string;
  color: string;
  log?: boolean;
  plugin?: unknown;
}
type WidgetEl = HTMLElement & { _widget?: InlineWidget };
type GutterEl = HTMLElement & { _line: number };

export class PointerHandler {
  ed: Editor;
  drag: Drag | null;
  bound: [EventTarget, string, EventListener][];
  hoverRaf: number;
  constructor(ed: Editor) {
    this.ed = ed;
    this.drag = null;
    this.bound = [];
    const on = <E extends Event>(t: EventTarget, n: string, f: (e: E) => void) => { const l = f as EventListener; t.addEventListener(n, l); this.bound.push([t, n, l]); };
    const { scroller, gutter } = ed.els;
    on(scroller, 'mousedown', (e: MouseEvent) => this.onMouseDown(e));
    on(gutter, 'mousedown', (e: MouseEvent) => this.onGutterDown(e));
    on(scroller, 'mousemove', (e: MouseEvent) => this.onHover(e));
    on(scroller, 'mouseleave', () => { if (ed.hoverPos !== null) { ed.hoverPos = null; ed.requestRender(); } });
    on(scroller, 'dragover', (e: DragEvent) => this.onDragOver(e));
    on(scroller, 'drop', (e: DragEvent) => this.onDrop(e));
    on(scroller, 'dragleave', () => { ed.dropPos = null; ed.requestRender(); });
    this.hoverRaf = 0;
  }

  onHover(e: MouseEvent) {
    if (this.drag || !this.ed.options.dimComments) return;
    const x = e.clientX, y = e.clientY;
    cancelAnimationFrame(this.hoverRaf);
    this.hoverRaf = requestAnimationFrame(() => {
      const ed = this.ed;
      const p = ed.posFromClient(x, y).pos;
      if (p !== ed.hoverPos) { ed.hoverPos = p; ed.render(); }
    });
  }

  onMouseDown(e: MouseEvent) {
    // A whole-row block (code lens, problem rows, picture) handles its own clicks.
    if ((e.target as HTMLElement).closest?.('.ce-block')) return;
    const ed = this.ed, s = ed.els.scroller, rect = s.getBoundingClientRect();
    ed.input.endMenuMode();
    if (e.clientX >= rect.left + s.clientWidth || e.clientY >= rect.top + s.clientHeight) return; // scrollbars
    if (e.button === 2) { e.preventDefault(); ed.input.openContextMenu(e); return; }
    if (e.button !== 0) return;
    // Inline widgets (colour swatch, fold placeholder).
    const w = (e.target as Element | null)?.closest?.('.ce-widget') as WidgetEl | null | undefined;
    if (w && w._widget) {
      e.preventDefault();
      ed.focus();
      this.onWidget(w._widget, w);
      return;
    }
    e.preventDefault();
    ed.focus();
    const p = ed.posFromClient(e.clientX, e.clientY);
    // Ctrl/Cmd+click on a link opens it.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
      const url = ed.values.linkAt(p.pos);
      if (url?.startsWith('path:')) { openPath(ed, url.slice(5)); return; }
      if (url) { window.open(url, '_blank', 'noopener,noreferrer'); ed.emit('linkOpen', { url }); return; }
    }
    const detail = ((Math.max(1, e.detail) - 1) % 3) + 1;
    // Drag-and-drop: press inside a selection, then move.
    if (detail === 1 && !e.shiftKey && !e.altKey && ed.options.dragAndDrop && !ed.options.readOnly) {
      const hit = ed.sel.ranges.find((r) => !isEmpty(r) && p.pos > rFrom(r) && p.pos < rTo(r));
      if (hit) { this.startTextDrag(e, p.pos); return; }
    }
    if (e.shiftKey && e.altKey && ed.options.boxSelection) { this.startBoxSelect(e); return; }
    const unit: 'char' | 'word' | 'line' = detail === 1 ? 'char' : detail === 2 ? 'word' : 'line';
    const base = e.altKey && ed.options.multiCursor ? ed.sel.ranges.slice() : [];
    let anchorSpan: { from: number; to: number };
    if (e.shiftKey && !e.altKey) { const m = ed.mainRange; anchorSpan = { from: m.anchor, to: m.anchor }; }
    else anchorSpan = unit === 'char' ? { from: p.pos, to: p.pos } : unitRange(ed, p.pos, unit);
    const d: SelectDrag = { base, unit, anchorSpan, x: e.clientX, y: e.clientY, raf: 0, timer: 0, update: () => this.updateDrag() };
    this.drag = d;
    this.updateDrag();
    this.track(d);
  }

  /** Follows the pointer until mouseup, auto-scrolling outside the viewport. */
  track(d: Drag) {
    const ed = this.ed, s = ed.els.scroller;
    const move = (ev: MouseEvent) => { d.x = ev.clientX; d.y = ev.clientY; d.update(); };
    const up = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      clearInterval(d.timer);
      this.drag = null;
      d.end?.(ev);
      ed.scrollToCaret();
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    // setInterval rather than rAF so auto-scroll also runs in throttled tabs.
    d.timer = setInterval(() => {
      if (this.drag !== d) return;
      const r = s.getBoundingClientRect();
      const dy = d.y < r.top ? d.y - r.top : d.y > r.top + s.clientHeight ? d.y - r.top - s.clientHeight : 0;
      const dx = d.x < r.left ? d.x - r.left : d.x > r.left + s.clientWidth ? d.x - r.left - s.clientWidth : 0;
      if (dy || dx) {
        if (dy) s.scrollTop += Math.sign(dy) * Math.min(120, Math.abs(dy) / 2 + 4);
        if (dx) s.scrollLeft += Math.sign(dx) * Math.min(120, Math.abs(dx) / 2 + 4);
        d.update();
      }
    }, 16);
  }

  updateDrag() {
    const ed = this.ed, d = this.drag as SelectDrag;
    const p = ed.posFromClient(d.x, d.y);
    const u = d.unit === 'char' ? { from: p.pos, to: p.pos } : unitRange(ed, p.pos, d.unit);
    const range = u.from < d.anchorSpan.from
      ? { anchor: d.anchorSpan.to, head: u.from }
      : { anchor: d.anchorSpan.from, head: u.to, side: d.unit === 'char' ? p.side : 1 };
    const ranges = [...d.base, range];
    ed.setSelection(ranges, ranges.length - 1, { scroll: false, kind: 'pointer' });
  }

  /** Shift+Alt+drag: one range per visual row between the two points. */
  startBoxSelect(e: MouseEvent) {
    const ed = this.ed, lay = ed.layout, lh = lay.lineHeight;
    const origin = () => ed.els.layer.getBoundingClientRect();
    const o = origin();
    const x0 = e.clientX - o.left, y0 = e.clientY - o.top;
    const d: Drag = (this.drag = {
      x: e.clientX, y: e.clientY, timer: 0,
      update: () => {
        const oo = origin();
        const x1 = d.x - oo.left, y1 = d.y - oo.top;
        const top = Math.min(y0, y1), bottom = Math.max(y0, y1);
        const ranges: SelRange[] = [];
        for (let y = Math.floor(top / lh) * lh + lh / 2; y <= bottom + lh / 2 && ranges.length < 5000; y += lh) {
          const a = lay.offsetAt(x0, y), b = lay.offsetAt(x1, y);
          if (ed.doc.lineAt(a.pos) !== ed.doc.lineAt(b.pos)) continue;
          ranges.push({ anchor: a.pos, head: b.pos });
        }
        if (ranges.length) ed.setSelection(ranges, ranges.length - 1, { scroll: false, kind: 'pointer' });
      },
    });
    d.update();
    this.track(d);
  }

  /** Moves (or with Ctrl copies) the selected text to where it is dropped. */
  startTextDrag(e: MouseEvent, pressPos: number) {
    const ed = this.ed;
    const sx = e.clientX, sy = e.clientY;
    const src = ed.sel.ranges.find((r) => !isEmpty(r) && pressPos > rFrom(r) && pressPos < rTo(r));
    const from = src ? rFrom(src) : pressPos, to = src ? rTo(src) : pressPos;
    const text = ed.doc.slice(from, to);
    let dragging = false;
    let ghost: HTMLElement | null = null;
    const finish = () => {
      ghost?.remove();
      ghost = null;
      ed.dropPos = null;
      ed.setDropPreview(null);
      ed.host.classList.remove('ce-dragging');
    };
    const d: Drag = (this.drag = {
      x: sx, y: sy, timer: 0,
      update: () => {
        if (!dragging && Math.hypot(d.x - sx, d.y - sy) < 4) return;
        if (!dragging) {
          dragging = true;
          ed.host.classList.add('ce-dragging');
          // The text being carried follows the pointer.
          ghost = document.createElement('div');
          ghost.className = 'ce-dragghost';
          const lines = text.split('\n');
          ghost.textContent = lines.slice(0, 6).map((l) => (l.length > 80 ? l.slice(0, 80) + '…' : l)).join('\n') + (lines.length > 6 ? `\n… +${lines.length - 6}` : '');
          document.body.append(ghost);
        }
        if (ghost) { ghost.style.left = d.x + 14 + 'px'; ghost.style.top = d.y + 12 + 'px'; }
        const copy = (window.event as MouseEvent | undefined)?.ctrlKey || (window.event as MouseEvent | undefined)?.metaKey;
        ghost?.classList.toggle('ce-copy', !!copy);
        // The gap is part of the layout, so hit testing already accounts for it
        // (over the gap itself it returns the gap's own position: no jitter).
        const drop = ed.posFromClient(d.x, d.y).pos;
        const inside = !copy && drop >= from && drop <= to;
        ed.dropPos = inside ? null : drop;
        ed.setDropPreview(inside ? null : { pos: drop, text });
      },
      end: (ev: MouseEvent) => {
        const drop = ed.dropPos;
        finish();
        if (!dragging) { ed.setSelection([cursor(pressPos)], 0, { scroll: false }); return; }
        if (!src || drop === null) { ed.render(); return; }
        const copy = ev.ctrlKey || ev.metaKey;
        if (!copy && drop >= from && drop <= to) { ed.render(); return; }
        const changes = [{ from: drop, to: drop, insert: text }];
        if (!copy) changes.push({ from, to, insert: '' });
        const start = copy || drop < from ? drop : drop - text.length;
        ed.dispatch({ changes, selection: { ranges: [{ anchor: start, head: start + text.length }] }, kind: 'drop' });
        ed.flash(start, start + text.length);
      },
    });
    this.track(d);
  }

  onDragOver(e: DragEvent) {
    if (!e.dataTransfer || this.ed.options.readOnly) return;
    e.preventDefault();
    this.ed.dropPos = this.ed.posFromClient(e.clientX, e.clientY).pos;
    this.ed.requestRender();
  }
  /** Text dropped from another application. */
  onDrop(e: DragEvent) {
    const ed = this.ed;
    const text = e.dataTransfer?.getData('text/plain');
    ed.dropPos = null;
    if (!text || ed.options.readOnly) { ed.render(); return; }
    e.preventDefault();
    const p = ed.posFromClient(e.clientX, e.clientY).pos;
    const t = text.replace(/\r\n?/g, '\n');
    ed.dispatch({ changes: [{ from: p, to: p, insert: t }], selection: { ranges: [{ anchor: p, head: p + t.length }] }, kind: 'drop' });
    ed.flash(p, p + t.length);
    ed.focus();
  }

  /** Line numbers: click selects a line, drag selects lines; the arrow toggles a fold. */
  onGutterDown(e: MouseEvent) {
    const ed = this.ed;
    e.preventDefault();
    ed.focus();
    const t = e.target as GutterEl | null;
    if (t?.classList?.contains('ce-fold')) { const was = !!ed.folds.foldAtLine(ed.doc, t._line); ed.toggleFold(t._line); shortcutHint(ed, was ? 'unfold' : 'fold'); return; }
    // Left marker column: a click sets or clears a breakpoint (a bookmark when breakpoints are off).
    // A plugin's gutter column.
    if (t?.classList?.contains('ce-gcell')) { const col = ed.plugins.gutter.find((g) => g.id === t.dataset.col); if (col?.onClick) { col.onClick(t._line, ed); return; } }
    if (t?.classList?.contains('ce-gmark')) { if (!ed.markers.toggleBreakpoint(t._line)) ed.markers.toggleBookmark(t._line); return; }
    if (e.button !== 0) return;
    const lineAt = (cy: number) => ed.doc.lineAt(ed.posFromClient(ed.els.layer.getBoundingClientRect().left, cy).pos);
    // The change marker strip (just left of the fold arrows): show the old lines.
    const gr = ed.els.gutter.getBoundingClientRect();
    if (ed.options.changeMarkers && e.clientX >= gr.right - 24 && e.clientX <= gr.right - 12) {
      const h = ed.changes.hunkAt(lineAt(e.clientY));
      if (h) { ed.changes.shown === h ? ed.changes.hide() : ed.changes.show(h); return; }
    }
    const span = unitRange(ed, ed.doc.lineStart(lineAt(e.clientY)), 'line');
    const d: Drag = (this.drag = {
      x: e.clientX, y: e.clientY, timer: 0,
      update: () => {
        const l = lineAt(d.y);
        const u = unitRange(ed, ed.doc.lineStart(l), 'line');
        const range = u.from < span.from ? { anchor: span.to, head: u.from } : { anchor: span.from, head: u.to };
        ed.setSelection([range], 0, { scroll: false, kind: 'pointer' });
      },
    });
    d.update();
    this.track(d);
  }

  onWidget(w: InlineWidget, el: HTMLElement) {
    const ed = this.ed;
    const data = w.data as WidgetData | undefined;
    if (data?.kind === 'fold') { ed.unfoldLine(ed.doc.lineAt(data.from)); return; }
    if (data?.kind === 'lens') { ed.lsp?.features?.references(data.pos); return; }
    if (data?.kind === 'truncated') { ed.openLongLine(data.line); return; }
    if (data?.kind === 'conflict') { ed.conflicts.resolve(data.line, data.action); return; }
    if (data?.kind === 'note') { ed.guards.editNote(data.line); return; }
    if (data && ed.notes2.click(data)) return;
    if (data?.plugin && ed.plugins.widgetClick(data)) return;
    if (data?.kind === 'bplabel') { ed.markers.editBreakpoint(data.line, data.log ? 'log' : 'condition'); return; }
    if (data?.kind === 'datauri') { ed.dataOpen.set(ed.dataOpen.items.concat({ pos: data.pos, assoc: 1, value: true })); ed.layout.lineCache.clear(); ed.render(); return; }
    if (data?.kind === 'value') { ed.values.openWidget(data, el); ed.emit('widgetClick', w); return; }
    if (data?.kind === 'color') {
      // Offsets in the current document: find the row that drew this swatch.
      const rowEl = el.parentElement;
      let line = -1;
      for (const e of ed.renderer.rows.values()) if (e.el === rowEl) line = e.meta.line;
      if (line < 0) return;
      const ls = ed.doc.lineStart(line);
      const from = ls + data.from, to = ls + data.to;
      const r = el.getBoundingClientRect();
      ed.emit('colorClick', { color: data.color, from, to, rect: r, replace: (c: string) => ed.replaceColor(from, to, c) });
      ed.setSelection([{ anchor: from, head: to }], 0, { scroll: false });
    }
    ed.emit('widgetClick', w);
  }

  dispose() {
    for (const [t, n, f] of this.bound) t.removeEventListener(n, f);
    if (this.drag) clearInterval(this.drag.timer);
  }
}

/**
 * Ctrl+click on a file path ("./util.js"): the app's openPath decides (a tab, a file tree…);
 * without one the path opens against fileUrl (or the page) in a new tab.
 */
function openPath(ed: Editor, path: string) {
  let url = path;
  try { url = new URL(path, ed.options.fileUrl || location.href).href; } catch { /* keep the path */ }
  ed.emit('linkOpen', { url, path });
  if (ed.options.openPath) ed.options.openPath(path, url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}
