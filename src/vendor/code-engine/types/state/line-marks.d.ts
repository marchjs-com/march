import type { Change } from './changes.ts';
import type { Doc } from '../text/doc.ts';
/** pos: document offset; assoc: which side of an insertion at pos it stays on (see mapPos). */
export type LineMark<T> = {
    pos: number;
    assoc: number;
    value: T;
};
export declare class LineMarks<T> {
    items: LineMark<T>[];
    /** marks per line, rebuilt on demand */
    byLine: Map<number, LineMark<T>[]> | null;
    doc: Doc | null;
    get size(): number;
    set(items: LineMark<T>[]): void;
    clear(): void;
    /** Positions in the document before the edit. */
    map(changes: Change[]): void;
    /** Marks on a line (pos is current). */
    get(doc: Doc, line: number): LineMark<T>[] | undefined;
    /** Per line, a signature of its marks (offset in line + value), to find lines that changed.
     */
    signatures(doc: Doc, str: (v: T) => string): Map<number, string>;
    /** Lines that carry a mark (for a targeted re-layout). */
    lines(doc: Doc): number[];
}
