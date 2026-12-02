import type { Editor } from '../editor.ts';
/** 1 for positions inside strings/comments. */
export declare function codeMask(ed: Editor, i: number): Uint8Array;
/**
 * Offset of the bracket matching the one at `off`, or -1.
 */
export declare function matchAt(ed: Editor, off: number, maxLines?: number): number;
/** The bracket pair touching a caret (before it first), or null. */
export declare function bracketPair(ed: Editor, pos: number): [number, number] | null;
/** Innermost bracket pair enclosing pos: [open, close] or null. */
export declare function enclosingPair(ed: Editor, pos: number): [number, number] | null;
