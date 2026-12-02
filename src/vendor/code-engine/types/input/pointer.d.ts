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
    anchorSpan: {
        from: number;
        to: number;
    };
    raf: number;
}
export declare class PointerHandler {
    ed: Editor;
    drag: Drag | null;
    bound: [EventTarget, string, EventListener][];
    hoverRaf: number;
    constructor(ed: Editor);
    onHover(e: MouseEvent): void;
    onMouseDown(e: MouseEvent): void;
    /** Follows the pointer until mouseup, auto-scrolling outside the viewport. */
    track(d: Drag): void;
    updateDrag(): void;
    /** Shift+Alt+drag: one range per visual row between the two points. */
    startBoxSelect(e: MouseEvent): void;
    /** Moves (or with Ctrl copies) the selected text to where it is dropped. */
    startTextDrag(e: MouseEvent, pressPos: number): void;
    onDragOver(e: DragEvent): void;
    /** Text dropped from another application. */
    onDrop(e: DragEvent): void;
    /** Line numbers: click selects a line, drag selects lines; the arrow toggles a fold. */
    onGutterDown(e: MouseEvent): void;
    onWidget(w: InlineWidget, el: HTMLElement): void;
    dispose(): void;
}
