import type { Editor } from '../editor.ts';
/**
 * The whole comment containing pos: one line comment, or a block comment
 * across all of its lines.
 */
export declare function commentRangeAt(ed: Editor, pos: number): [number, number] | null;
