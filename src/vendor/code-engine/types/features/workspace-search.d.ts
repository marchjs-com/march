import type { Editor } from '../editor.ts';
import type { Model } from './workspace.ts';
import type { Query } from './search.ts';
export type SearchQuery = {
    query: string;
    caseSensitive?: boolean;
    wholeWord?: boolean;
    regex?: boolean;
};
export type SearchHit = {
    from: number;
    to: number;
    line: number;
    lineText: string;
    col: number;
};
export type SearchGroup = {
    key: Model | null;
    matches: SearchHit[];
};
export type SearchAllResult = {
    groups: SearchGroup[];
    error: string | null;
    total: number;
};
/** Every match in some texts. */
export declare function searchAll(docs: {
    key: Model | null;
    text: string;
}[], q: SearchQuery, locale?: string): SearchAllResult;
/** Replaces matches in a text (ascending, non-overlapping). */
export declare function replaceIn(text: string, ms: {
    from: number;
    to: number;
}[], q: Query, rep: string): string;
/** Opens the panel. */
export declare function openWorkspaceSearch(ed: Editor): {
    el: HTMLElement;
    run: () => void;
};
export declare const WSEARCH_CSS = "\n.ce-side .ce-ws-bar{display:flex;gap:4px;margin:6px 0}\n.ce-side .ce-ws-bar .ce-primary{margin-left:auto}\n.ce-side input+input{margin-top:6px}\n.ce-ws-info{font-size:11.5px;opacity:.65;margin:2px 0 6px}\n.ce-ws-file{font-weight:600;margin:8px 0 2px;display:flex;justify-content:space-between}\n.ce-ws-file span{font-weight:400;opacity:.6}\n.ce-ws-hit{font:12px var(--ce-font,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:2px 4px;border-radius:4px;cursor:pointer}\n.ce-ws-hit:hover,.ce-ws-hit:focus{background:var(--ce-panel-hover,rgba(0,0,0,.06));outline:none}\n.ce-ws-hit i{font-style:normal;opacity:.5;margin-right:8px;display:inline-block;min-width:2.2em;text-align:right}\n.ce-ws-hit mark{background:var(--ce-match,rgba(250,160,40,.35));color:inherit;border-radius:2px}\n";
