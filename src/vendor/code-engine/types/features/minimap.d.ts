import type { Editor } from '../editor.ts';
export declare const MINIMAP_WIDTH = 96;
export declare class Minimap {
    ed: Editor;
    el: HTMLDivElement;
    canvas: HTMLCanvasElement;
    slider: HTMLDivElement;
    /** token class → colour */
    colors: Map<string, string>;
    themeKey: string;
    sig: string;
    later: string;
    textCache: {
        cv: HTMLCanvasElement;
        from: number;
        to: number;
        key: string;
    } | null;
    timer: number;
    startRow: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    /** The minimap with its ruler, or the ruler alone. */
    /** The minimap itself: on, and the editor wide enough for it (a phone keeps the text, and the ruler). */
    get text(): boolean;
    get width(): number;
    get on(): boolean;
    /** Colour of a token class, read from the theme. */
    color(c: string): string;
    update(): void;
    draw(): void;
    /**
     * The text strip comes from an offscreen canvas covering three screens of rows around the
     * window; scrolling only copies from it, and it is drawn again when the text changes or the
     * window leaves it.
     */
    blitText(g: CanvasRenderingContext2D, W: number, H: number, dpr: number): void;
    /** Rows from startRow down, 1 px per character, runs of one token in one rectangle. */
    drawText(g: CanvasRenderingContext2D, W: number, H: number, startRow: number): void;
    drawRuler(g: CanvasRenderingContext2D, x0: number, H: number, total: number): void;
    onDown(e: MouseEvent): void;
}
export declare const MINIMAP_CSS = "\n.ce-has-minimap .ce-scroller{margin-right:var(--ce-minimap-w,96px)}\n.ce-minimap{position:absolute;right:0;width:var(--ce-minimap-w,96px);z-index:3;cursor:default;overflow:hidden;background:var(--ce-minimap-bg,transparent);box-shadow:inset 1px 0 0 var(--ce-minimap-border,rgba(128,128,128,.12))}\n.ce-minimap[hidden],.ce-minimap-slider[hidden]{display:none}\n.ce-minimap canvas{position:absolute;left:0;top:0}\n.ce-minimap-slider{position:absolute;left:0;background:var(--ce-minimap-slider,rgba(120,120,120,.14));transition:background .15s}\n.ce-minimap:hover .ce-minimap-slider{background:var(--ce-minimap-slider-hover,rgba(120,120,120,.24))}\n.ce-minimap.ce-dragging .ce-minimap-slider{background:var(--ce-minimap-slider-active,rgba(120,120,120,.34))}\n";
