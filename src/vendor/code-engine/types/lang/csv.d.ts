import type { Language } from './registry.ts';
/** The separator a line uses most (outside quotes). */
export declare function guessDelimiter(text: string): string;
/**
 * Cells of a line: [from, to) of each, quotes included. A quote left open continues on the next line.
 */
export declare function splitCells(text: string, delim: string, inQuote?: boolean): {
    cells: [number, number][];
    open: boolean;
};
export declare const csv: Language;
