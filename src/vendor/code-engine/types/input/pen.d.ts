import type { Editor } from '../editor.ts';
export declare class Pen {
    ed: Editor;
    /** time until which touches count as a palm (a pen was just used) */
    penUntil: number;
    erasing: {
        from: number;
    } | null;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    /** Palm rejection: a touch right after (or during) pen use. */
    get palm(): boolean;
    isEraser(e: PointerEvent): boolean;
    onDown(e: PointerEvent): void;
    onMove(e: PointerEvent): void;
    onUp(e: PointerEvent): void;
}
export declare const PEN_CSS = "\n.ce-erasing .ce-sel,.ce-erasing [class*=\"ce-selection\"]{background:rgba(229,72,77,.3)!important}\n.ce-erasing .ce-scroller{cursor:cell}\n";
