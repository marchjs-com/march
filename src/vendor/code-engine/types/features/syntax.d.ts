import { JsTree } from '../lang/js-tree.ts';
import type { Editor } from '../editor.ts';
import type { Node } from '../lang/js-tree.ts';
import type { SyntaxError } from '../lang/trees.ts';
import type { FoldRange } from './folding.ts';
export type OutlineItem = {
    type: string;
    name: string;
    from: number;
    to: number;
    depth: number;
};
export declare class Syntax {
    ed: Editor;
    parser: JsTree;
    /** tree of the current text */
    current: Node | null;
    /** syntax errors of the current text (languages with a parser in trees.js) */
    errors: SyntaxError[];
    /** nodes by the line they start on (folding asks per line) */
    byLine: Map<number, Node[]> | null;
    version: number;
    idle: number;
    lastMs: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    get active(): boolean;
    schedule(): void;
    /** The tree now (parsed here if it is out of date). */
    ensure(): Node | null;
    /** Nodes starting on a line, only if the tree is ready (folding must not parse). */
    startingAt(line: number): Node[];
    /**
     * A fold by structure that brackets do not give: a case clause, or a statement that goes on over
     * lines without an open bracket (a promise chain, a long condition).
     */
    foldAt(line: number): FoldRange | null;
    /** Spans of the nodes around [from, to), for smart selection. */
    spansAround(from: number, to: number): [number, number][];
    /** The outline as a pick list. */
    showOutline(): boolean;
}
