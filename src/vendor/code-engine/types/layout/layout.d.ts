import { RowIndex } from './rowindex.ts';
import type { Run, InlineWidget } from '../view/row.ts';
import type { Doc } from '../text/doc.ts';
import type { Highlighter } from '../lang/highlighter.ts';
import type { Token } from '../lang/registry.ts';
import type { Measurer } from './measure.ts';
/**
 * shift: a right-to-left document moves the row this far right (it ends at the right edge)
 * c0..c1: cluster indices; from..to: columns; cx: caret x per boundary (bidi rows only)
 */
export type Row = {
    c0: number;
    c1: number;
    from: number;
    to: number;
    width: number;
    cx: Float64Array | null;
    runs: Run[] | null;
    shift?: number;
};
/**
 * blocks: rows above or below the text (a code lens, an error message, an image); above / below: rows they take (fractions for blocks given in pixels).
 * scale: type size of the line against the normal one (x positions and widths are already multiplied; each row is scale rows high).
 * inv: labels of invisible / control characters drawn as boxes (invW: their widths).
 * b: cluster boundaries (columns); an inline widget is a zero-length cluster (b[k] === b[k+1], wid[k] set).
 */
export type LineLayout = {
    text: string;
    n: number;
    b: Int32Array;
    sty: string[];
    rtl: boolean;
    wid: (InlineWidget | null)[] | null;
    cl: Float64Array;
    cr: Float64Array;
    tabs: Float64Array | null;
    rows: Row[];
    width: number;
    key: string;
    inv?: (string | undefined)[] | null;
    invW?: number[] | null;
    blocks?: Block[] | null;
    above?: number;
    below?: number;
    scale?: number;
};
/** A block is `rows` rows high, or `height` pixels when given (the row index holds row units with fractions). */
export type Block = {
    key: string;
    side: 'above' | 'below';
    rows: number;
    height?: number;
    render: () => HTMLElement;
};
export type WidgetProvider = (text: string, tokens: Token[], line: number) => InlineWidget[] | null;
export type LayoutHost = {
    doc: Doc;
    hl: Highlighter;
    measurer: Measurer;
    widgets?: WidgetProvider | null;
    decorateTokens?: (line: number, tokens: Token[]) => Token[];
    tokenSig?: (line: number) => string;
    blocks?: (line: number, text: string) => Block[] | null;
    lineScale?: (line: number, text: string, tokens: Token[]) => number;
};
export declare class Layout {
    host: LayoutHost;
    tabSize: number;
    wrapWidth: number;
    lineHeight: number;
    /** base direction of every line (a right-to-left document) */
    direction: 'ltr' | 'rtl';
    /** width right-to-left rows are aligned to when wrapping is off (the visible text width) */
    alignWidth: number;
    lineCache: Map<string, LineLayout>;
    rows: number[];
    widths: number[];
    /** 1 = measured at the current width */
    exact: number[];
    /** 1 = hidden by a fold */
    hidden: number[];
    index: RowIndex;
    structDirty: boolean;
    _maxWidth: number;
    /** the widest line got narrower: counted again when asked */
    maxStale: boolean;
    generation: number;
    bgCursor: number;
    constructor(host: LayoutHost);
    get doc(): Doc;
    get hl(): Highlighter;
    get measurer(): Measurer;
    get tabWidth(): number;
    configure(o: {
        tabSize?: number;
        wrapWidth?: number;
        lineHeight?: number;
        direction?: 'ltr' | 'rtl';
        alignWidth?: number;
    }): boolean;
    /** Forget all measurements; every line gets an estimate. */
    invalidateAll(): void;
    estimate(i: number): void;
    /** Widest line in pixels. */
    get maxWidth(): number;
    rebuildIndex(): void;
    setHidden(hidden: number[]): void;
    /** Hidden flags for lines a, a+1, …: only the lines that changed are updated in the row index. */
    setHiddenLines(a: number, flags: number[]): void;
    /** Layout of a line under the current tokenizer state (cached). keep: false does not cache (background measuring of far lines). */
    line(i: number, keep?: boolean): LineLayout;
    /** Measures line i and stores its exact row count. Returns true if the count changed. keep: cache the built line. */
    ensureExact(i: number, keep?: boolean): boolean;
    /**
     * Measures not-yet-measured lines until the time budget runs out.
     */
    measureSome(budgetMs: number): {
        changed: boolean;
        done: boolean;
    };
    /** Lines [line, line+removed) were replaced by `added` lines (doc already updated). */
    splice(line: number, removed: number, added: number): void;
    /** After an edit: measure the edited lines, rebuild the index if lines moved. */
    afterEdit(from: number, to: number): void;
    totalRows(): number;
    rowStart(line: number): number;
    lineAtRow(r: number): number;
    /** Nearest visible line at or before i. */
    visibleLine(i: number): number;
    /**
     * @param widgets sorted by col
     */
    build(text: string, tokens: Token[], widgets?: InlineWidget[] | null): LineLayout;
    /** Text runs: consecutive clusters with one class; each tab is its own run. */
    runs(L: LineLayout, c0: number, c1: number): Run[];
    rowRuns(L: LineLayout, r: number): Run[];
    /** Row of a column; at a wrap point side < 0 keeps the previous row.
     */
    rowIndexFor(L: LineLayout, col: number, side?: number): number;
    /** Caret x at boundary index k of row r. */
    caretX(L: LineLayout, r: number, k: number): number;
    /** Is cluster k right-to-left (bidi rows)? */
    clusterIsRtl(L: LineLayout, r: number, k: number): boolean;
    /**
     * Caret position of an offset in content coordinates.
     */
    coordsAt(off: number, side?: number): {
        x: number;
        y: number;
        h: number;
        line: number;
        row: number;
    };
    /** Top of text row r of a line, in row units (scaled rows are taller). */
    rowTop(line: number, L: LineLayout, r: number): number;
    /**
     * Offset under a point in content coordinates.
     */
    offsetAt(x: number, y: number): {
        pos: number;
        side: number;
    };
    /** Visual left/right step inside a bidi row; null when the row is LTR or the edge is reached.
     */
    visualStep(off: number, side: number, dir: number): {
        pos: number;
        side: number;
    } | null;
    /** Rect of the cluster starting at an offset. */
    clusterRect(off: number): {
        x: number;
        w: number;
        y: number;
        h: number;
    } | null;
}
