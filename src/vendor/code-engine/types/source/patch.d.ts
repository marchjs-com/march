export type Op = {
    t: ' ' | '-' | '+';
    line: string;
};
/** oldLines: context and removed lines; newLines: context and added lines */
export type Hunk = {
    oldStart: number;
    ops: Op[];
    oldLines: string[];
    newLines: string[];
    header: string;
};
/** changed: lines of the result that a hunk wrote */
export type PatchResult = {
    text: string;
    applied: number;
    failed: {
        hunk: Hunk;
        reason: string;
    }[];
    changed: number[];
};
/** A line diff op with the line numbers (0-based) before it in a and in b. */
export type DiffOp = {
    t: ' ' | '-' | '+';
    line: string;
    a: number;
    b: number;
};
/** Hunks of a unified diff (one file; file headers and "\ No newline" lines are skipped). */
export declare function parsePatch(patch: string): Hunk[];
/**
 * Applies a unified diff to a text.
 * @param o maxOffset: how far (lines) a hunk is looked for from where it says
 */
export declare function applyPatch(text: string, patch: string, o?: {
    maxOffset?: number;
}): PatchResult;
/**
 * A unified diff from one text to another (3 lines of context), to write translation patches
 * from the editor: edit the translated view, save the difference.
 */
export declare function makePatch(a: string, b: string, o?: {
    name?: string;
    context?: number;
}): string;
