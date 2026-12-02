export type Node = {
    type: string;
    from: number;
    to: number;
    name?: string;
    children: Node[];
};
/**
 * @param base offset added to every position
 * @returns the root, type 'program'
 */
export declare function parseJs(text: string, base?: number): Node;
/** Every node, depth first. */
export declare function walk(node: Node, fn: (n: Node, depth: number) => void, depth?: number): void;
/** Nodes containing [from, to), outermost first. */
export declare function nodesAround(root: Node, from: number, to: number): Node[];
/** Functions, methods and classes with their depth (an outline). */
export declare function outline(root: Node): {
    type: string;
    name: string;
    from: number;
    to: number;
    depth: number;
}[];
/**
 * Incremental parsing for a document: the text is cut where a blank line is followed by a line
 * starting at column 0 and the brackets are balanced; unchanged pieces keep their subtrees.
 */
export declare class JsTree {
    /** piece text → its tree (offsets from 0) */
    pieces: Map<string, Node>;
    last: {
        text: string;
        tree: Node;
    } | null;
    reused: number;
    parsed: number;
    constructor();
    tree(text: string): Node;
}
