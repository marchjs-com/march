import type { Change } from './changes.ts';
import type { Selection } from './selection.ts';
export type Step = {
    changes: Change[];
    inverse: Change[];
};
export type Entry = {
    steps: Step[];
    selBefore: Selection;
    selAfter: Selection;
    kind: string;
    time: number;
};
export declare class History {
    groupDelay: number;
    limit: number;
    done: Entry[];
    undone: Entry[];
    open: boolean;
    constructor(opts?: {
        groupDelay?: number;
        limit?: number;
    });
    clear(): void;
    /** Ends the current group (the next edit starts a new undo step). */
    close(): void;
    push(changes: Change[], inverse: Change[], selBefore: Selection, selAfter: Selection, kind: string, now?: number): void;
}
