import { findMatches } from './find.ts';
import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
export { findMatches };
export type Query = {
    query: string;
    caseSensitive: boolean;
    wholeWord: boolean;
    regex: boolean;
};
type Span = {
    from: number;
    to: number;
};
/** Replacement text for one match ($1, $& work with regex). */
export declare function expandReplacement(matched: string, q: Query, replacement: string): string;
export declare class SearchPanel {
    ed: Editor;
    /** finds in big documents (workerSearchSize) */
    worker: Worker | null;
    workerSeq: number;
    /** document version the worker has */
    workerDoc: number;
    docVersion: number;
    open: boolean;
    mode: 'find' | 'replace' | 'goto';
    q: Query;
    matches: Span[];
    current: number;
    error: string | null;
    version: number;
    el: HTMLElement | null;
    find: HTMLInputElement;
    repl: HTMLInputElement;
    count: HTMLElement;
    bCase: HTMLButtonElement;
    bWord: HTMLButtonElement;
    bRe: HTMLButtonElement;
    bPrev: HTMLButtonElement;
    bNext: HTMLButtonElement;
    bClose: HTMLButtonElement;
    bRepl: HTMLButtonElement;
    bReplAll: HTMLButtonElement;
    bSel: HTMLButtonElement;
    bPres: HTMLButtonElement;
    /** search only inside this range ("in selection") */
    scope: Span | null;
    preserveCase: boolean;
    openedWith: Span | null;
    /** previous queries (↑ / ↓ in the find field) */
    historyList: string[];
    historyAt: number;
    constructor(ed: Editor);
    show(mode: 'find' | 'replace' | 'goto'): void;
    close(): void;
    build(): void;
    relabel(): void;
    toggle(k: 'caseSensitive' | 'wholeWord' | 'regex'): void;
    /** "In selection": the current selection (or its lines) becomes the search scope. */
    toggleScope(): void;
    /** Remembers a query for ↑ / ↓. */
    remember(): void;
    onKey(e: KeyboardEvent): void;
    /** @param jump move to the first match after the caret */
    refresh(jump: boolean): void;
    refreshInWorker(jump: boolean): void;
    apply(res: {
        matches: Span[];
        error: string | null;
        re: RegExp | null;
    }, jump: boolean): void;
    update(): void;
    select(i: number, flash?: boolean): void;
    next(dir: number): void;
    /** Replacement for one match: $1 groups, and the match's case when "preserve case" is on. */
    replacementFor(matched: string): string;
    replaceOne(): void;
    replaceAll(): void;
    gotoLine(): void;
    /** Match rectangles for the visible rows. */
    decorate(visible: VisibleRow[], out: Rect[]): void;
}
