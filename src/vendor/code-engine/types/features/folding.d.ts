import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { Doc } from '../text/doc.ts';
export type Fold = {
    from: number;
    to: number;
    label: string;
    kind: string;
};
/** Lines; hides start+1..end (closer: end is the closing line, shown in the label; soft: its end depends on the lines after it, as for groups and indentation). */
export type FoldRange = {
    start: number;
    end: number;
    label: string;
    kind: 'region' | 'block' | 'comment' | 'string' | 'imports' | 'manual';
    closer?: boolean;
    soft?: boolean;
};
export declare const REGION_START: RegExp;
export declare const REGION_END: RegExp;
/** Foldable range that starts at a line, or null. */
export declare function foldRangeAt(ed: Editor, line: number): FoldRange | null;
export declare class FoldState {
    list: Fold[];
    /** per line, with the highlighter state it was found in */
    rangeCache: Map<number, {
        r: FoldRange | null;
        st: string;
    }>;
    /**
     * Maps folds through changes; folds that were edited inside are dropped. Folds are moved in
     * place (no copies: "fold all" in a large file keeps tens of thousands, and this runs on every
     * keystroke). Returns, with offsets mapped into the new text, the folds whose lines need their
     * hidden state counted again: the dropped ones, and those an edit ended right at or started right
     * after (lines typed at the end of a folded header go into the fold; a line break at its end
     * starts a visible line after it). The lines of the other folds moved with the edit
     * already (Layout.splice).
     * `linesAfter(c)`: does change c leave the text of the line it starts on alone, only adding or
     * removing whole lines after it? Such a change at a fold's end (Enter on a folded header, its
     * undo, Backspace on the empty line after the block) keeps the fold.
     */
    map(changes: Change[], linesAfter?: (c: Change) => boolean): Fold[];
    hidden(doc: Doc): number[];
    /**
     * Hidden flags for lines [a, b] only (1 = inside a fold), from the folds that reach them.
     */
    hiddenIn(doc: Doc, a: number, b: number): number[];
    /** Folds part of a line (a long string or comment) to a summary. */
    addInline(from: number, to: number, label: string): boolean;
    /** Fold whose visible start line is `line`. */
    foldAtLine(doc: Doc, line: number): Fold | null;
    /**
     * Folds that start on a line, in order. The list is sorted by start: a binary search, not a scan
     * (every drawn line asks, and "fold all" in a large file makes tens of thousands of folds).
     */
    onLine(doc: Doc, line: number): Fold[];
    range(ed: Editor, line: number): FoldRange | null;
    /**
     * Lines [line, line+removed) became `added` lines (document already updated): keeps the cached
     * ranges the edit cannot have changed and shifts those below it.
     */
    splice(ed: Editor, line: number, removed: number, added: number): void;
    add(doc: Doc, r: FoldRange): boolean;
    remove(f: Fold): void;
    clear(): void;
}
/**
 * A long string or comment on a soft-wrapped line that can fold to a
 * one-row summary. Prefers the token under the caret.
 */
export declare function inlineFoldCandidate(ed: Editor, line: number, col?: number): {
    from: number;
    to: number;
    label: string;
} | null;
