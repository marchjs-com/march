import type { Editor } from '../editor.ts';
import type { Entry } from '../state/history.ts';
export type ViewState = {
    scrollTop: number;
    scrollLeft: number;
    selection: {
        ranges: {
            anchor: number;
            head: number;
        }[];
        main: number;
    };
    folds: {
        from: number;
        to: number;
        label: string;
        kind: string;
    }[];
};
export type HistoryData = {
    hash: string;
    done: Entry[];
    undone: Entry[];
};
export type Model = {
    id: number;
    name: string;
    uri: string;
    language: string;
    value: string;
    saved: string;
    view: ViewState | null;
    history: HistoryData | null;
    breakpoints: number[];
    bookmarks: number[];
};
/** A short hash of a text (FNV-1a), to tell whether saved history belongs to it. */
export declare function textHash(s: string): string;
export declare class Workspace {
    ed: Editor;
    models: Model[];
    current: Model | null;
    timer: number;
    off: () => void;
    switching: boolean;
    lastDirty: boolean | null;
    /** undo depth at which the shown text equals its saved state */
    cleanDepth: number;
    constructor(ed: Editor);
    dispose(): void;
    getViewState(): ViewState;
    setViewState(v: ViewState | null | undefined): void;
    /** The undo history as JSON-able data, with a hash of the text it belongs to. */
    getHistory(): HistoryData;
    /** Restores a history saved with getHistory, only if it belongs to the current text. */
    setHistory(data: HistoryData | null | undefined): boolean;
    /** Save transforms, then the "save" event with the text. Resolves to the text. */
    save(): Promise<string>;
    autosave(): void;
    /** Brings back what autosaveKey kept (text, view, history); false when there is nothing. */
    restoreAutosave(): boolean;
    createModel(o?: {
        value?: string;
        language?: string;
        uri?: string;
        name?: string;
    }): Model;
    isDirty(m: Model): boolean;
    /** Shows another document; the one shown so far keeps everything it had. */
    setModel(m: Model): void;
    /** Keeps the shown document's state in its model. */
    stash(): void;
    /** Closes a document; the next one is shown. */
    closeModel(m: Model): void;
}
/**
 * Two editors on one document (split view). The first owns the document's undo history; the second
 * is another view of it: its edits are made in the first (and recorded there), and its undo / redo
 * are the first's, as in one editor with two windows. Each keeps its own scroll, selection and
 * folds. Returns a function that unlinks them.
 */
export declare function linkEditors(owner: Editor, view: Editor): () => void;
/** A strip of tabs for the editor's models (put it above the editor). */
export declare class EditorTabs {
    el: HTMLElement;
    ed: Editor;
    offs: (() => void)[];
    constructor(el: HTMLElement, ed: Editor);
    dispose(): void;
    draw(): void;
}
export declare const WORKSPACE_CSS = "\n.ce-tabs{display:flex;gap:2px;overflow-x:auto;scrollbar-width:thin;font-family:system-ui,sans-serif;font-size:12.5px;background:var(--ce-gutter-bg,#f6f6f6);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-tab-item{display:flex;align-items:center;gap:6px;padding:6px 8px 6px 12px;cursor:pointer;white-space:nowrap;color:var(--ce-gutter-fg,#777);border-top:2px solid transparent}\n.ce-tab-item:hover{color:var(--ce-fg,#222)}\n.ce-tab-item.ce-current{background:var(--ce-bg,#fff);color:var(--ce-fg,#222);border-top-color:var(--ce-accent,#2563eb)}\n.ce-tab-close{width:16px;height:16px;display:flex;align-items:center;justify-content:center;border-radius:4px;opacity:.55}\n.ce-tab-close:hover{opacity:1;background:var(--ce-panel-hover,rgba(0,0,0,.08))}\n.ce-tab-close.ce-dirty{font-size:0}\n.ce-tab-close.ce-dirty::before{content:\"\";width:8px;height:8px;border-radius:50%;background:currentColor}\n.ce-tab-close.ce-dirty:hover{font-size:inherit}\n.ce-tab-close.ce-dirty:hover::before{display:none}\n";
