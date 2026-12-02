import { DOMRenderer } from './dom-renderer.ts';
import type { DisplayList, ViewElements } from './dom-renderer.ts';
import type { Editor } from '../editor.ts';
export declare class CanvasRenderer extends DOMRenderer {
    canvas: HTMLCanvasElement;
    styles: Map<string, {
        font: string;
        color: string;
        opacity: number;
    }>;
    ed: Editor | null;
    constructor(els: ViewElements);
    /** Font and colour of a token class, read from the same CSS the DOM uses. */
    style(cls: string, reveal: boolean): {
        font: string;
        color: string;
        opacity: number;
    };
    drawRows(dl: DisplayList): void;
    dispose(): void;
}
