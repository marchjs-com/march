import type { Editor } from '../../editor.ts';
import type { Change } from '../../state/changes.ts';
import type { CompletionItem as Item, CompletionSource as Source } from './sources.ts';
import type { TabStop } from './snippet.ts';
/** The editor's 'change' event. */
export type ChangeEvent = {
    changes: Change[];
    kind: string;
};
export type Ranked = {
    item: Item;
    score: number;
    positions: number[];
    source: string;
};
/** Adds a source for every editor (e.g. an LSP adapter, March's component list). */
export declare function registerCompletionSource(s: Source): void;
export declare class CompletionController {
    ed: Editor;
    open: boolean;
    items: Ranked[];
    selected: number;
    /** start of the word being completed */
    from: number;
    explicit: boolean;
    abort: AbortController | null;
    version: number;
    el: HTMLDivElement;
    list: HTMLDivElement;
    docEl: HTMLDivElement;
    snippet: {
        stops: TabStop[];
        at: number;
    } | null;
    lastResults?: Map<string, Item[]>;
    lastPrefix?: string;
    inserting?: boolean;
    moving?: boolean;
    constructor(ed: Editor);
    get sources(): Source[];
    /** Word characters before the caret (CSS also allows "-"). */
    prefix(): {
        text: string;
        from: number;
        line: number;
        col: number;
        lineText: string;
        pos: number;
    };
    /** 'string' or 'comment' when the caret is inside such a token. */
    inProse(): 'string' | 'comment' | null;
    onTyped(text: string): void;
    /** @param inString only sources that know string values */
    trigger(explicit: boolean, triggerCharacter?: string | null, inString?: boolean): boolean;
    /** Filters and ranks; opens, updates or closes the popup.
     * @param pending async sources still answering */
    rank(prefix: string, results: Map<string, Item[]>, pending?: number): void;
    show(empty: boolean): void;
    /** Below the start of the word, or above when there is no room. */
    place(): void;
    select(i: number): void;
    /** @param keepRequests hide only; let pending source requests finish */
    close(keepRequests?: boolean): void;
    /** Inserts the selected item at every caret that has the same word before it. */
    accept(): void;
    insertSnippet(body: string, from: number, to: number): void;
    /** Selects the placeholders of stop i (all of them: mirrors become carets). */
    goto(i: number): void;
    endSnippet(): void;
    onChange(c: ChangeEvent): void;
    onSelection(): void;
    /** Keys while the popup is open or a snippet is active. */
    onKey(e: KeyboardEvent): boolean;
    dispose(): void;
}
export declare const COMPLETE_CSS = "\n.ce-complete{position:absolute;z-index:25;display:flex;align-items:flex-start;gap:6px;max-width:min(640px,calc(100% - 8px))}\n.ce-complete[hidden]{display:none}\n.ce-complete-list{min-width:220px;max-width:380px;max-height:228px;overflow:auto;padding:4px;border-radius:10px;background:var(--ce-panel-bg,#fff);\n box-shadow:0 10px 30px rgba(0,0,0,.2),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));font:13px/1.2 var(--ce-font,Consolas,monospace)}\n.ce-anim-full .ce-complete-list,.ce-anim-subtle .ce-complete-list{animation:ce-vpop .12s var(--ce-ease)}\n.ce-complete-item{display:flex;align-items:center;gap:8px;padding:3px 8px;border-radius:6px;cursor:pointer;white-space:nowrap}\n.ce-complete-item[aria-selected=true]{background:var(--ce-accent-soft,rgba(37,99,235,.14))}\n.ce-complete-item b{color:var(--ce-accent,#2563eb);font-weight:700}\n.ce-ci{flex:none;width:20px;height:18px;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;font:600 10px system-ui,sans-serif;\n background:var(--ce-panel-hover,rgba(0,0,0,.06));color:var(--ce-gutter-fg,#777)}\n.ce-ci-keyword{color:var(--ce-keyword,#a626a4)} .ce-ci-snippet{color:var(--ce-tag,#c0392b)} .ce-ci-property{color:var(--ce-prop,#3b6cb4)}\n.ce-ci-function,.ce-ci-method{color:var(--ce-func,#2c5fd6)} .ce-ci-component,.ce-ci-class{color:var(--ce-type,#0f7c8c)}\n.ce-cl{flex:1;overflow:hidden;text-overflow:ellipsis}\n.ce-cd{color:var(--ce-gutter-fg,#999);font-size:11px;overflow:hidden;text-overflow:ellipsis;max-width:160px}\n.ce-complete-empty{padding:6px 10px;color:var(--ce-gutter-fg,#999);font:12px system-ui,sans-serif}\n.ce-complete-doc{max-width:260px;max-height:228px;overflow:auto;white-space:pre-wrap;padding:8px 10px;border-radius:10px;background:var(--ce-panel-bg,#fff);\n box-shadow:0 10px 30px rgba(0,0,0,.2),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));font:12px/1.4 var(--ce-font,Consolas,monospace);color:var(--ce-fg,#333)}\n.ce-complete-doc[hidden]{display:none}\n.ce-snip{box-shadow:inset 0 0 0 1px var(--ce-snip,rgba(37,99,235,.35));border-radius:3px}\n.ce-snip-on{background:var(--ce-snip-on,rgba(37,99,235,.10));box-shadow:inset 0 0 0 1px var(--ce-accent,#2563eb)}\n";
