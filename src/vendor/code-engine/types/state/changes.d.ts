export type Change = {
    from: number;
    to: number;
    insert: string;
};
/**
 * Sorts changes, clips overlaps, drops no-ops.
 */
export declare function cleanChanges(changes: Change[]): Change[];
/**
 * Maps a position through ascending, non-overlapping changes.
 * assoc < 0 keeps a position at an insertion point before the inserted text.
 */
export declare function mapPos(pos: number, changes: Change[], assoc?: number): number;
/** True when a change touches the open range (from, to). */
export declare function touchesRange(changes: Change[], from: number, to: number): boolean;
