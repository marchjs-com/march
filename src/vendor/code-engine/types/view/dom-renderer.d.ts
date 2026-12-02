import type { Run } from './row.ts';
export type Rect = {
    x: number;
    y: number;
    w: number;
    h: number;
    cls: string;
};
export type RowMeta = {
    line: number;
    k: number;
    ls: number;
};
/** x0: a row drawn from a later column (horizontal virtualization) starts this far right */
export type RowItem = {
    key: string;
    sig: string;
    y: number;
    runs: Run[];
    meta: RowMeta;
    dim?: boolean;
    x0?: number;
    scale?: number;
};
/** a whole-row block (layer coordinates) */
export type BlockItem = {
    key: string;
    y: number;
    h: number;
    render: () => HTMLElement;
};
/** mark: classes of the left marker column (breakpoint, bookmark, execution line); '' = empty but clickable, undefined = no column */
export type GutterItem = {
    y: number;
    text: string;
    active: boolean;
    fold: '' | 'open' | 'closed';
    line: number;
    diag?: number;
    chg?: string;
    mark?: string;
    cols?: {
        id: string;
        x: number;
        w: number;
        text: string;
        cls: string;
        title: string;
    }[];
};
export type CaretItem = {
    x: number;
    y: number;
    h: number;
    primary: boolean;
    born: boolean;
};
export type FlashItem = {
    id: number;
    rects: Rect[];
};
/** reveal: document ranges whose comments are shown at full strength (opacity only, no layout change). */
export type DisplayList = {
    height: number;
    width: number;
    layerWidth: number;
    layerLeft: number;
    layerTop: number;
    scrollTop: number;
    viewHeight: number;
    gutterOffset: number;
    gutterWidth: number;
    lineHeight: number;
    rows: RowItem[];
    gutter: GutterItem[];
    rects: Rect[];
    brackets: Rect[];
    flashes: FlashItem[];
    blocks?: BlockItem[];
    carets: CaretItem[];
    input: {
        x: number;
        y: number;
    };
    reveal: [number, number][];
};
export type ViewElements = {
    gutter: HTMLElement;
    gutterInner: HTMLElement;
    scroller: HTMLElement;
    sizer: HTMLElement;
    layer: HTMLElement;
    back: HTMLElement;
    text: HTMLElement;
    flashes: HTMLElement;
    front: HTMLElement;
    input: HTMLTextAreaElement;
};
export declare class DOMRenderer {
    els: ViewElements;
    rows: Map<string, {
        el: HTMLElement;
        sig: string;
        y: number;
        meta: RowMeta;
    }>;
    flashEls: Map<number, HTMLElement[]>;
    caretSig: string;
    /** container of whole-row blocks */
    blockBox: HTMLElement | null;
    blockEls: Map<string, HTMLElement> | undefined;
    /** plugin gutter columns */
    gcols: HTMLElement | null;
    bracketSig: string;
    kind: string;
    constructor(els: ViewElements);
    pool(parent: HTMLElement, count: number, cls: string, tag?: string): HTMLElement[];
    /**
     * Rectangles (selection, current line, guides…), matched to the elements of the last frame by
     * class and row, not by position in the list: a selection growing upwards puts its new row first,
     * and only that row must fade in (the selection's CSS animation plays when an element takes the
     * class), not the row at the far end that happened to get the new element.
     */
    drawRects(parent: HTMLElement, list: Rect[]): void;
    /** Whole-row blocks, kept while their key stays. */
    drawBlocks(items: BlockItem[]): void;
    drawRows(dl: DisplayList): void;
    draw(dl: DisplayList): void;
    /** The element drawing a row (for alignment checks). */
    rowElement(key: string): HTMLElement | null;
    dispose(): void;
}
