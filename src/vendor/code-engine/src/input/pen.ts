// Pen and tablet: the eraser end (or the eraser button) rubs out the text it is dragged over;
// while a pen is near the screen, touches are ignored (the palm resting on a tablet does not
// move the caret or scroll); writing with the pen tip works like the mouse. Barrel button = right
// click is the browser's own.

import type { Editor } from '../editor.ts';

export class Pen {
  ed: Editor;
  /** time until which touches count as a palm (a pen was just used) */
  penUntil: number;
  erasing: { from: number } | null;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    this.penUntil = 0;
    this.erasing = null;
    const s = ed.els.scroller;
    const down = (e: PointerEvent) => this.onDown(e);
    const move = (e: PointerEvent) => this.onMove(e);
    const up = (e: PointerEvent) => this.onUp(e);
    s.addEventListener('pointerdown', down, true);
    s.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    this.off = () => { s.removeEventListener('pointerdown', down, true); s.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); };
  }
  dispose() { this.off(); }
  /** Palm rejection: a touch right after (or during) pen use. */
  get palm(): boolean { return this.ed.options.pen && performance.now() < this.penUntil; }
  isEraser(e: PointerEvent) { return e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32) !== 0); }
  onDown(e: PointerEvent) {
    if (e.pointerType !== 'pen' || !this.ed.options.pen) return;
    this.penUntil = performance.now() + 1500;
    if (!this.isEraser(e) || this.ed.options.readOnly) return;
    e.preventDefault();
    e.stopPropagation();
    const p = this.ed.posFromClient(e.clientX, e.clientY).pos;
    this.erasing = { from: p };
    this.ed.setSelection([{ anchor: p, head: p }], 0, { scroll: false });
    this.ed.host.classList.add('ce-erasing');
  }
  onMove(e: PointerEvent) {
    if (e.pointerType === 'pen') this.penUntil = performance.now() + 1500;
    if (!this.erasing) return;
    e.preventDefault();
    const p = this.ed.posFromClient(e.clientX, e.clientY).pos;
    this.ed.setSelection([{ anchor: this.erasing.from, head: p }], 0, { scroll: false });
  }
  onUp(e: PointerEvent) {
    if (!this.erasing) return;
    e.preventDefault();
    this.erasing = null;
    this.ed.host.classList.remove('ce-erasing');
    const r = this.ed.mainRange;
    if (r.anchor !== r.head) this.ed.execCommand('deleteLeft');
  }
}

export const PEN_CSS = `
.ce-erasing .ce-sel,.ce-erasing [class*="ce-selection"]{background:rgba(229,72,77,.3)!important}
.ce-erasing .ce-scroller{cursor:cell}
`;
