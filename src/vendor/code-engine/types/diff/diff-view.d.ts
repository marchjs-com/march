import { Editor } from '../editor.ts';
import type { EditorOptions, VisibleRow } from '../editor.ts';
import type { Hunk } from '../features/changes.ts';
import type { Rect } from '../view/dom-renderer.ts';
export type DiffMode = 'split' | 'inline';
export interface DiffOptions {
    original: string;
    modified: string;
    language?: string;
    mode?: DiffMode;
    readOnly?: boolean;
    editorOptions?: Partial<EditorOptions>;
    locale?: string;
}
/** Changed column ranges of the two versions of a line. */
export type WordChanges = {
    a: [number, number][];
    b: [number, number][];
};
/** Changed column ranges of two versions of a line (word level). */
export declare function wordDiff(a: string, b: string): WordChanges;
export declare class DiffView {
    host: HTMLElement;
    o: DiffOptions & {
        mode: DiffMode;
        readOnly: boolean;
        language: string;
    };
    bar: HTMLElement;
    panes: HTMLElement;
    hunks: Hunk[];
    editors: Editor[];
    original: string;
    modified: string;
    syncing: boolean;
    timer: number;
    left: Editor | undefined;
    right: Editor | null;
    inline: Editor | null;
    inlineWords: Map<number, [number, number][]> | undefined;
    inlineKinds: ('' | 'del' | 'add')[] | undefined;
    /** word changes per paired line "old:new" */
    words: Map<string, WordChanges> | undefined;
    constructor(host: HTMLElement, o: DiffOptions);
    get mode(): "split" | "inline";
    setMode(mode: DiffMode): void;
    /** The texts as they are now. */
    getValues(): {
        original: string;
        modified: string;
    };
    setValues(original: string, modified: string): void;
    build(): void;
    /** The inline text: unchanged lines, then for each change its old lines followed by the new ones. */
    combined(): {
        text: string;
        kinds: ("" | "del" | "add")[];
        words: Map<number, [number, number][]>;
    };
    update(): void;
    drawBar(): void;
    /** Next / previous change. */
    go(dir: number): void;
    /** Line backgrounds and changed words on one side. */
    decorate(side: 'a' | 'b', ed: Editor, visible: VisibleRow[], rects: Rect[]): void;
    decorateInline(ed: Editor, visible: VisibleRow[], rects: Rect[]): void;
    /** The other side's line for a line on this side. */
    mapLine(line: number, side: 'a' | 'b'): number;
    /** Scrolls the other side to the same place. */
    sync(from: Editor, to: Editor, side: 'a' | 'b'): void;
    dispose(): void;
}
export declare const DIFF_CSS = "\n.ce-diff{display:flex;flex-direction:column;min-height:0}\n.ce-diff-bar{display:flex;align-items:center;gap:4px;padding:4px 8px;font-family:system-ui,sans-serif;font-size:12px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-diff-info{flex:1;opacity:.85}\n.ce-diff-plus{color:var(--ce-chg-add,#2ea043);font-weight:600}\n.ce-diff-minus{color:var(--ce-chg-del,#e5484d);font-weight:600}\n.ce-diff-bar button{font:inherit;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:transparent;color:inherit;border-radius:6px;padding:2px 9px;cursor:pointer}\n.ce-diff-bar button.ce-on{background:var(--ce-accent,#2563eb);border-color:transparent;color:#fff}\n.ce-diff-panes{flex:1;min-height:0;display:flex}\n.ce-diff-pane{flex:1;min-width:0;position:relative}\n.ce-diff-panes[data-mode=split] .ce-diff-pane+.ce-diff-pane{border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.12))}\n.ce-diff-pane.ce{height:100%}\n.ce-diff-del{position:absolute;background:var(--ce-diff-del,rgba(229,72,77,.12))}\n.ce-diff-add{position:absolute;background:var(--ce-diff-add,rgba(46,160,67,.14))}\n.ce-diff-del-word{position:absolute;background:var(--ce-diff-del-word,rgba(229,72,77,.32));border-radius:2px}\n.ce-diff-add-word{position:absolute;background:var(--ce-diff-add-word,rgba(46,160,67,.36));border-radius:2px}\n.ce-diff-del-gap{position:absolute;background:var(--ce-chg-del,#e5484d);opacity:.7}\n.ce-diff-add-gap{position:absolute;background:var(--ce-chg-add,#2ea043);opacity:.7}\n";
