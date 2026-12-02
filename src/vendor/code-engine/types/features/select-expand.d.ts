import type { Editor } from '../editor.ts';
export type Span = [number, number];
/** Every unit around [f, t] (unsorted; may contain duplicates). */
export declare function spansAround(ed: Editor, f: number, t: number): Span[];
/** The smallest unit strictly larger than [f, t], or null. */
export declare function expandSpan(ed: Editor, f: number, t: number): Span | null;
export declare function expandSelection(ed: Editor): boolean;
export declare function shrinkSelection(ed: Editor): boolean;
