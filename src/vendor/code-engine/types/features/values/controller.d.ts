import './types.ts';
import './media.ts';
import './types-extra.ts';
import type { Editor } from '../../editor.ts';
import type { ValueMatch } from './registry.ts';
import type { InlineWidget } from '../../view/row.ts';
/** A value found at a document offset: the match and its document offset. */
export type ValueHit = {
    match: ValueMatch;
    from: number;
};
/** One undoable edit session of a value (live preview). */
export interface ValueSession {
    from: number;
    orig: string;
    cur: string;
    match: ValueMatch;
    value: unknown;
    listeners: ((value: unknown) => void)[];
}
export declare class ValueController {
    ed: Editor;
    matchCache: Map<string, ValueMatch[]>;
    cacheVt: unknown;
    cacheLang: unknown;
    cacheN: number;
    session: ValueSession | null;
    popup: {
        close: (ok: boolean) => void;
    } | null;
    /** hovered value */
    hover: ValueHit | null;
    handle: HTMLDivElement;
    hoverTimer: number;
    bound: [EventTarget, string, EventListener][];
    card: HTMLElement | null;
    cardFrom: number;
    cardTimer: number;
    dragging: boolean;
    pointerHit: ValueHit | null;
    caretHit: ValueHit | null;
    cardDelay: number;
    constructor(ed: Editor);
    get enabled(): boolean;
    /** Names of enabled value types (null = all). valueTypes may be a list or a {name: boolean} map. */
    enabledTypes(): string[] | null;
    matches(line: number): ValueMatch[];
    /** Inline previews for the layout. */
    widgets(line: number): InlineWidget[];
    /** Value under/around a document offset. */
    at(pos: number): ValueHit | null;
    begin(hit: ValueHit): ValueSession;
    /** Live preview: replaces the value without recording history. */
    preview(value: unknown): void;
    /** Ends the session: one recorded change from the original text, or a revert. */
    end(ok: boolean): void;
    /** Opens the editor of a value. */
    open(hit: ValueHit, anchor?: DOMRect): void;
    /** Client rect of a value in the document. */
    valueRect(hit: ValueHit): DOMRect;
    /** editValue command: the value at the caret. */
    openAtCaret(): boolean;
    /** Inline preview clicked. */
    openWidget(data: {
        from: number;
    }, el: HTMLElement): void;
    /** Can this value show a handle? */
    eligible(hit: {
        match: ValueMatch;
    } | null): boolean;
    /** Value under the pointer (only when it is really over the value's text). */
    pointerValue(x: number, y: number): ValueHit | null;
    onMove(e: MouseEvent): void;
    /** Pointer left the text area (but maybe onto the handle). */
    onLeave(e: MouseEvent): void;
    /** Caret moved: a value under the caret also shows the handle (keyboard users). */
    onSelection(): void;
    /** Shows the handle for the pointer's value, else the caret's, else hides it. */
    update(): void;
    /** Hover preview card (images, links). */
    showCard(hit: ValueHit): void;
    hideCardSoon(): void;
    hideCard(): void;
    /** URL to open with Ctrl+click at a document offset. */
    linkAt(pos: number): string | null;
    /** Places the handle right of the value on the same row (left of it when there is no room). */
    showHandle(hit: ValueHit): void;
    hideHandle(): void;
    /** Click opens the editor; horizontal drag scrubs the value. */
    onHandleDown(e: MouseEvent): void;
    dispose(): void;
}
