import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
/** After ">" was typed: insert "</Name>" for an opening tag. */
export declare function autoCloseTag(ed: Editor): void;
export type ChangeEvent = {
    kind: string;
    changes: Change[];
};
export type TagPair = {
    open: [number, number];
    close: [number, number];
};
/** The tag-name ranges of the element whose start or end tag name contains pos. */
export declare function tagPairAt(ed: Editor, pos: number): TagPair | null;
/** Keeps the two tag names equal while one of them is edited. */
export declare class LinkedTags {
    ed: Editor;
    pair: TagPair | null;
    mirroring: boolean;
    constructor(ed: Editor);
    onSelection(): void;
    onChange(c: ChangeEvent): void;
}
