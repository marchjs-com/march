// Touch: a tap places the caret (and brings up the keyboard), a double tap selects a word, a long
// press selects the word and opens the editor's menu (cut / copy / paste…). The ends of a
// selection get round handles that can be dragged. Swiping scrolls natively (with its inertia);
// a swipe never moves the caret.

import type { Editor } from '../editor.ts';

const LONG_PRESS = 450, MOVE = 10, DOUBLE_TAP = 320;

export class Touch {
  ed: Editor;
  start: { x: number; y: number; t: number; moved: boolean; timer: number; long: boolean } | null;
  lastTap: { x: number; y: number; t: number };
  dragging: boolean;
  handlesOn: boolean;
  handles: HTMLElement[];
  offs: (() => void)[];
  /** the magnifier over a dragged handle */
  lens: HTMLElement | null;
  lensRaf: number;
  constructor(ed: Editor) {
    this.ed = ed;
    this.start = null;
    this.lastTap = { x: 0, y: 0, t: 0 };
    this.dragging = false;
    this.handlesOn = false;
    this.handles = [0, 1].map((i) => {
      const h = document.createElement('div');
      h.className = 'ce-handle ' + (i ? 'ce-handle-end' : 'ce-handle-start');
      h.hidden = true;
      h.addEventListener('touchstart', (e: TouchEvent) => this.dragHandle(e, i), { passive: false });
      ed.host.append(h);
      return h;
    });
    const s = ed.els.scroller;
    const on = <E extends Event>(t: EventTarget, n: string, f: (e: E) => void, o: AddEventListenerOptions = { passive: false }) => {
      const l = f as EventListener;
      t.addEventListener(n, l, o);
      return () => t.removeEventListener(n, l, o);
    };
    this.offs = [
      on(s, 'touchstart', (e: TouchEvent) => this.onStart(e)),
      on(s, 'touchmove', (e: TouchEvent) => this.onMove(e), { passive: true }),
      on(s, 'touchend', (e: TouchEvent) => this.onEnd(e)),
      on(s, 'touchcancel', () => this.cancel()),
      ed.on('update', () => this.placeHandles()),
      ed.on('change', () => { if (!this.dragging) this.hideHandles(); }),
    ];
    // On-screen keyboard: when it opens (the visual viewport shrinks), the caret stays in sight.
    const vv = window.visualViewport;
    if (vv) {
      const onVv = () => this.keepCaretVisible();
      vv.addEventListener('resize', onVv);
      this.offs.push(() => vv.removeEventListener('resize', onVv));
    }
    this.lens = null;
    this.lensRaf = 0;
  }
  dispose() { this.cancel(); for (const f of this.offs) f(); for (const h of this.handles) h.remove(); this.hideLens(); }

  /** Scrolls so the caret is above the on-screen keyboard. */
  keepCaretVisible() {
    const ed = this.ed, vv = window.visualViewport;
    if (!vv || !ed.focused || !this.on) return;
    const c = ed.layout.coordsAt(ed.mainRange.head), lr = ed.els.layer.getBoundingClientRect();
    const top = lr.top + c.y, bottom = top + c.h, visibleBottom = vv.offsetTop + vv.height - 12;
    if (bottom <= visibleBottom && top >= vv.offsetTop) return;
    const s = ed.els.scroller, sr = s.getBoundingClientRect();
    // First inside the editor: the caret's line into the part of the editor that is still visible.
    const limit = Math.min(sr.bottom, visibleBottom);
    if (bottom > limit) s.scrollTop += bottom - limit + c.h;
    // Then the page, when the editor itself is under the keyboard.
    const after = ed.els.layer.getBoundingClientRect().top + c.y + c.h;
    if (after > visibleBottom) window.scrollBy(0, after - visibleBottom + c.h);
  }

  /** A round magnifier above the finger while a handle is dragged; (x, y) is a client point. */
  magnify(x: number, y: number) {
    const ed = this.ed;
    if (!ed.options.touchMagnifier) return;
    cancelAnimationFrame(this.lensRaf);
    this.lensRaf = requestAnimationFrame(() => {
      const W = 128, H = 56, S = 1.6, hr = ed.host.getBoundingClientRect(), lr = ed.els.layer.getBoundingClientRect();
      if (!this.lens) {
        this.lens = document.createElement('div');
        this.lens.className = 'ce-magnifier';
        this.lens.setAttribute('aria-hidden', 'true');
        ed.host.append(this.lens);
      }
      const clone = ed.els.layer.cloneNode(true) as HTMLElement;
      clone.style.cssText += `;position:absolute;left:0;top:0;width:${lr.width}px;height:${lr.height}px;transform-origin:0 0;transform:translate(${W / 2 - (x - lr.left) * S}px,${H / 2 - (y - lr.top) * S}px) scale(${S})`;
      this.lens.replaceChildren(clone);
      this.lens.style.left = Math.max(0, Math.min(hr.width - W, x - hr.left - W / 2)) + 'px';
      const above = y - hr.top - H - 44;
      this.lens.style.top = (above >= 0 ? above : y - hr.top + 36) + 'px'; // no room above: under the finger
    });
  }
  hideLens() { cancelAnimationFrame(this.lensRaf); this.lens?.remove(); this.lens = null; }
  get on(): boolean { return this.ed.options.touch; }

  onStart(e: TouchEvent) {
    // A palm on a tablet while the pen writes: not a touch.
    if (this.ed.pen?.palm) { e.preventDefault(); this.cancel(); return; }
    if (!this.on || e.touches.length !== 1) { this.cancel(); return; }
    const t = e.touches[0];
    this.cancel();
    const st = { x: t.clientX, y: t.clientY, t: performance.now(), moved: false, timer: 0, long: false };
    st.timer = window.setTimeout(() => this.longPress(st), LONG_PRESS);
    this.start = st;
  }
  onMove(e: TouchEvent) {
    const st = this.start, t = e.touches[0];
    if (!st || !t) return;
    if (Math.abs(t.clientX - st.x) > MOVE || Math.abs(t.clientY - st.y) > MOVE) { st.moved = true; clearTimeout(st.timer); }
  }
  onEnd(e: TouchEvent) {
    const st = this.start;
    this.start = null;
    if (!st) return;
    clearTimeout(st.timer);
    if (st.moved) return; // a swipe: it scrolled
    e.preventDefault(); // no emulated mouse events after a tap
    if (st.long) return; // handled by longPress
    const ed = this.ed, now = performance.now();
    const double = now - this.lastTap.t < DOUBLE_TAP && Math.abs(st.x - this.lastTap.x) < 24 && Math.abs(st.y - this.lastTap.y) < 24;
    this.lastTap = { x: st.x, y: st.y, t: now };
    const p = ed.posFromClient(st.x, st.y);
    ed.menu?.close(false);
    if (double) { this.selectWord(p.pos); return; }
    ed.setSelection([{ anchor: p.pos, head: p.pos }], 0, { kind: 'pointer' });
    this.hideHandles();
    ed.focus(); // brings up the on-screen keyboard
  }
  longPress(st: { x: number; y: number; long: boolean }) {
    if (this.start !== st) return;
    st.long = true;
    const p = this.ed.posFromClient(st.x, st.y);
    this.selectWord(p.pos);
    navigator.vibrate?.(8);
    this.ed.menu?.show(st.x, st.y + 24);
  }
  selectWord(pos: number) {
    const ed = this.ed, line = ed.doc.lineAt(pos), ls = ed.doc.lineStart(line), t = ed.doc.line(line);
    let a = pos - ls, b = a;
    const w = /[\p{L}\p{N}_$]/u;
    while (a > 0 && w.test(t[a - 1])) a--;
    while (b < t.length && w.test(t[b])) b++;
    if (a === b && b < t.length) b++;
    ed.setSelection([{ anchor: ls + a, head: ls + b }], 0, { kind: 'pointer' });
    ed.focus();
    this.showHandles();
  }
  cancel() { if (this.start) clearTimeout(this.start.timer); this.start = null; }

  /* ------------------------------------------------------------ handles */

  showHandles() { this.handlesOn = true; this.placeHandles(); }
  hideHandles() { this.handlesOn = false; for (const h of this.handles) h.hidden = true; }
  placeHandles() {
    if (!this.handlesOn) return;
    const ed = this.ed, r = ed.mainRange;
    if (r.anchor === r.head) { this.hideHandles(); return; }
    const lay = ed.layout, s = ed.els.scroller, lr = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    const ends = [Math.min(r.anchor, r.head), Math.max(r.anchor, r.head)];
    ends.forEach((pos, i) => {
      const c = lay.coordsAt(pos, i ? -1 : 1), h = this.handles[i];
      const x = lr.left - hr.left + c.x, y = lr.top - hr.top + c.y + c.h;
      const visible = y > s.offsetTop && y < s.offsetTop + s.clientHeight + c.h;
      h.hidden = !visible;
      h.style.transform = `translate(${x}px, ${y}px)`;
    });
  }
  /** Drags one end of the selection; the other stays. */
  dragHandle(e: TouchEvent, i: number) {
    e.preventDefault();
    e.stopPropagation();
    const ed = this.ed, r = ed.mainRange, fixed = i ? Math.min(r.anchor, r.head) : Math.max(r.anchor, r.head);
    this.dragging = true;
    ed.menu?.close(false);
    const move = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t) return;
      ev.preventDefault();
      // The finger sits below the handle's point: aim a little above it.
      const p = ed.posFromClient(t.clientX, t.clientY - ed.layout.lineHeight * 0.8);
      ed.setSelection([{ anchor: fixed, head: p.pos }], 0, { kind: 'pointer' });
      this.magnify(t.clientX, t.clientY - ed.layout.lineHeight * 0.8);
    };
    const end = () => {
      this.dragging = false;
      this.hideLens();
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', end);
      const m = ed.mainRange;
      if (m.anchor !== m.head) { const c = ed.layout.coordsAt(m.head, 1), lr = ed.els.layer.getBoundingClientRect(); ed.menu?.show(lr.left + c.x, lr.top + c.y + c.h + 28); }
    };
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
  }
}

export const TOUCH_CSS = `
.ce-handle{position:absolute;left:0;top:0;z-index:8;width:22px;height:22px;margin-left:-11px;touch-action:none}
.ce-handle[hidden]{display:none}
.ce-magnifier{position:absolute;z-index:40;width:128px;height:56px;overflow:hidden;border-radius:28px;pointer-events:none;background:var(--ce-bg,#fff);
 box-shadow:0 6px 18px rgba(0,0,0,.28),0 0 0 1px rgba(0,0,0,.08)}
.ce-handle::before{content:"";position:absolute;left:5px;top:4px;width:12px;height:12px;border-radius:0 50% 50% 50%;background:var(--ce-accent,#2563eb);box-shadow:0 1px 3px rgba(0,0,0,.3)}
.ce-handle-start::before{border-radius:50% 0 50% 50%}
`;
