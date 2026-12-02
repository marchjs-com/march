import { SumList } from './sumlist.ts';
export declare class Doc {
    /** the lines, in chunks; read them through line(i), lineRange() and allLines() */
    private chunks;
    /** first line of each chunk (+ lineCount at the end), counted again from `dirty` when needed */
    private first;
    private dirty;
    /** last chunk found (most reads go line by line) */
    private hit;
    private count;
    /** line lengths + 1, built on first use */
    _idx: SumList | null;
    constructor(text?: string);
    get lineCount(): number;
    /** Brings `first` up to date. */
    private index;
    /** Chunk holding line i (also left in `hit`). */
    private locate;
    line(i: number): string;
    /** Lines [from, to) as an array (like Array.prototype.slice). */
    lineRange(from?: number, to?: number): string[];
    /** Every line, as a new array: O(lines), for whole-document work (diffs, indentation detection). */
    allLines(): string[];
    idx(): SumList;
    get length(): number;
    lineStart(i: number): number;
    lineEnd(i: number): number;
    /** Line index containing an offset. */
    lineAt(off: number): number;
    pos(off: number): {
        line: number;
        col: number;
    };
    slice(from: number, to: number): string;
    /** Character at an offset ("" at the end). */
    charAt(off: number): string;
    text(): string;
    /**
     * Replaces a range; reports which lines were replaced by how many.
     */
    replace(from: number, to: number, insert: string): {
        line: number;
        removed: number;
        added: number;
    };
    /**
     * A replacement with a long insert: the lines it makes are packed chunks cut from one string
     * (the edited start and end lines joined to it), the untouched lines around stay as they were.
     * Returns null when the insert is short in lines (then the ordinary path is as good).
     */
    private replacePacked;
    /** Lines [line, line + removed) become `lines`: the chunks they are in are unpacked and cut again. */
    private spliceLines;
}
