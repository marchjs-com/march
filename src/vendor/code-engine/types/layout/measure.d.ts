import type { Run } from '../view/row.ts';
export type RowMeasure = {
    cl: Float64Array;
    cr: Float64Array;
    cx: Float64Array;
    width: number;
};
export declare class Measurer {
    host: HTMLElement;
    probe: HTMLSpanElement;
    cells: Map<string, number>;
    widths: Map<string, number>;
    fontKey: string;
    rowMeasures: number;
    /** the font is not monospaced (null: not known yet) */
    prop: boolean | null;
    /** ASCII advances per token class (proportional fonts) */
    asciiW: Map<string, Float64Array<ArrayBufferLike>>;
    /** @param host hidden element inside the editor (inherits its font) */
    constructor(host: HTMLElement);
    reset(): void;
    /** Is the font proportional? Measured once per font. */
    get proportional(): boolean;
    /** Advance of one ASCII character (the cell in a monospaced font). */
    ascii(code: number, cls: string): number;
    /** Advance of a space (tab stops, indentation). */
    space(cls: string): number;
    width(text: string, cls: string): number;
    /** Advance of one ASCII character in a token class. */
    cell(cls: string): number;
    /** Width of one grapheme cluster, cached by font, class and cluster. */
    cluster(s: string, cls: string): number;
    /**
     * Lays out a row in the hidden host and reads each cluster's rect and the
     * caret position before it (collapsed Range). Never guessed.
     */
    measureRow(runs: Run[], b: Int32Array, c0: number, c1: number): RowMeasure;
}
