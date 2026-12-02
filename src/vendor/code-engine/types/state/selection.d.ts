/**
 * side: -1 shows a caret at a wrap point at the end of the previous row.
 * goalX: remembered x for vertical movement.
 */
export type Range = {
    anchor: number;
    head: number;
    side?: number;
    goalX?: number;
};
export type Selection = {
    ranges: Range[];
    main: number;
};
export declare const cursor: (p: number, extra?: Partial<Range>) => Range;
export declare const rFrom: (r: Range) => number;
export declare const rTo: (r: Range) => number;
export declare const isEmpty: (r: Range) => boolean;
/**
 * Clamps, sorts and merges ranges (overlapping, or touching an empty one).
 */
export declare function normalizeSelection(selection: {
    ranges: Range[];
    main?: number;
}, length: number): Selection;
