export declare const RTL_RE: RegExp;
export declare const NON_ASCII_RE: RegExp;
export declare const SPACE_RE: RegExp;
export declare const WORD_CHAR_RE: RegExp;
/**
 * Language for word boundaries (double click, Ctrl+arrows, whole-word search). Thai, Japanese,
 * Chinese and Khmer have no spaces between words: the browser's dictionary finds them.
 * @param locale "" = the browser's
 */
export declare function setWordLocale(locale?: string): void;
/**
 * Map.set with insertion-order eviction.
 */
export declare function lruSet<K, V>(map: Map<K, V>, key: K, value: V, limit?: number): void;
/**
 * Array.splice that also works for very large inserts (spread has an argument limit).
 */
export declare function spliceArray<T>(arr: T[], start: number, removed: number, items: T[]): T[];
/**
 * Grapheme cluster boundaries of a line: starts with 0, ends with text.length.
 */
export declare function clusterBounds(text: string): Int32Array;
/** Largest k with b[k] <= col. */
export declare function boundaryIndex(b: ArrayLike<number>, col: number): number;
export type WordSegment = {
    index: number;
    segment: string;
    isWordLike?: boolean;
};
/** Word segments of a line (cached). */
export declare function wordSegments(text: string): WordSegment[];
/** Previous grapheme boundary in a line (col > 0). */
export declare function prevCluster(text: string, col: number): number;
/** Next grapheme boundary in a line (col < length). */
export declare function nextCluster(text: string, col: number): number;
/** Column of the word step from col in a line; null when the line edge is reached first. */
export declare function wordStepInLine(text: string, col: number, dir: number): number | null;
/** Word segment around a column. */
export declare function wordAround(text: string, col: number): {
    from: number;
    to: number;
    text: string;
} | null;
export declare const SUSPICIOUS_RE: RegExp;
/** Label for a cluster that should be drawn as a box, or null. */
export declare function invisibleLabel(s: string): string | null;
