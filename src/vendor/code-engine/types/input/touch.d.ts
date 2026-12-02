import type { Editor } from '../editor.ts';
export declare class Touch {
    ed: Editor;
    start: {
        x: number;
        y: number;
        t: number;
        moved: boolean;
        timer: number;
        long: boolean;
    } | null;
    lastTap: {
        x: number;
        y: number;
        t: number;
    };
    dragging: boolean;
    handlesOn: boolean;
    handles: HTMLElement[];
    offs: (() => void)[];
    /** the magnifier over a dragged handle */
    lens: HTMLElement | null;
    lensRaf: number;
    constructor(ed: Editor);
    dispose(): void;
    /** Scrolls so the caret is above the on-screen keyboard. */
    keepCaretVisible(): void;
    /** A round magnifier above the finger while a handle is dragged; (x, y) is a client point. */
    magnify(x: number, y: number): void;
    hideLens(): void;
    get on(): boolean;
    onStart(e: TouchEvent): void;
    onMove(e: TouchEvent): void;
    onEnd(e: TouchEvent): void;
    longPress(st: {
        x: number;
        y: number;
        long: boolean;
    }): void;
    selectWord(pos: number): void;
    cancel(): void;
    showHandles(): void;
    hideHandles(): void;
    placeHandles(): void;
    /** Drags one end of the selection; the other stays. */
    dragHandle(e: TouchEvent, i: number): void;
}
export declare const TOUCH_CSS = "\n.ce-handle{position:absolute;left:0;top:0;z-index:8;width:22px;height:22px;margin-left:-11px;touch-action:none}\n.ce-handle[hidden]{display:none}\n.ce-magnifier{position:absolute;z-index:40;width:128px;height:56px;overflow:hidden;border-radius:28px;pointer-events:none;background:var(--ce-bg,#fff);\n box-shadow:0 6px 18px rgba(0,0,0,.28),0 0 0 1px rgba(0,0,0,.08)}\n.ce-handle::before{content:\"\";position:absolute;left:5px;top:4px;width:12px;height:12px;border-radius:0 50% 50% 50%;background:var(--ce-accent,#2563eb);box-shadow:0 1px 3px rgba(0,0,0,.3)}\n.ce-handle-start::before{border-radius:50% 0 50% 50%}\n";
