import type { Change } from './changes.ts';
/** len = length of the text it applies to */
export type ChangeSet = {
    len: number;
    changes: Change[];
};
/** retain / delete / insert */
export type Op = {
    r: number;
} | {
    d: number;
} | {
    i: string;
};
export declare function toOps(cs: ChangeSet): Op[];
export declare function fromOps(ops: Op[]): ChangeSet;
/** Length of the text after the change set. */
export declare function lenAfter(cs: ChangeSet): number;
/** a then b (b in the text a leaves) as one change set. */
export declare function compose(a: ChangeSet, b: ChangeSet): ChangeSet;
/**
 * a and b made on the same text → [a', b'] with a then b' === b then a'. At the same point a's
 * insertion goes first (aFirst false: b's).
 */
export declare function transform(a: ChangeSet, b: ChangeSet, aFirst?: boolean): [ChangeSet, ChangeSet];
/** The change set that undoes cs on the text it was applied to. */
export declare function invert(cs: ChangeSet, text: string): ChangeSet;
/** Applies a change set to a string. */
export declare function applyChangeSet(text: string, cs: ChangeSet): string;
