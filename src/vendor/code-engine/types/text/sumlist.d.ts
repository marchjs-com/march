export type Leaf = {
    v: number[];
    sum: number;
    cum: Float64Array | null;
};
export declare class SumList {
    leaves: Leaf[];
    n: number;
    /** item index where each leaf starts (+ n at the end) */
    first: Int32Array;
    /** sum before each leaf (+ total at the end) */
    base: Float64Array;
    /** sums are counted again from this leaf on (Infinity: all up to date) */
    dirty: number;
    /** last leaf found (loops walk lines in order) */
    hit: number;
    constructor(values?: ArrayLike<number>);
    get length(): number;
    build(values: ArrayLike<number>): void;
    /** Brings `first` and `base` up to date. */
    index(): void;
    /** Leaf holding item i (the last leaf for i = n). */
    locate(i: number): number;
    get(i: number): number;
    set(i: number, value: number): void;
    /** Sum of items [0, i). */
    prefix(i: number): number;
    total(): number;
    /**
     * The last item i with prefix(i) ≤ t, at most n - 1: the line holding offset t, or the line
     * holding visual row t (lines worth 0 rows are passed over).
     */
    find(t: number): number;
    /**
     * Replaces `removed` items at i with `values`.
     */
    splice(i: number, removed: number, values: ArrayLike<number>): void;
    /** All items, in order (tests, debugging). */
    toArray(): number[];
}
