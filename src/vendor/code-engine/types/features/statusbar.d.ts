import type { Editor } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import type { VisibleRow } from '../editor.ts';
export type TodoItem = {
    line: number;
    col: number;
    word: string;
    text: string;
};
export declare class StatusBar {
    ed: Editor;
    el: HTMLElement;
    stats: {
        words: number;
        minutes: number;
    } | null;
    timer: number;
    sig: string;
    /** words per line text */
    wordCache: Map<string, number>;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    /** Draws again even when nothing it watches changed (encoding). */
    redraw(): void;
    draw(): void;
    onClick(act: string): void;
    /** Every TODO-like word in a comment: [{line, col, word, text}]. */
    todos(): TodoItem[];
    showTodos(): boolean;
    /** The keyword itself is marked in visible comments. */
    decorateTodos(visible: VisibleRow[], rects: Rect[]): void;
}
export declare const STATUS_CSS = "\n.ce-status{position:absolute;left:0;right:0;bottom:0;z-index:21;height:22px;display:flex;align-items:center;gap:2px;padding:0 6px;box-sizing:border-box;\n font-family:system-ui,sans-serif;font-size:11.5px;color:var(--ce-gutter-fg,#777);background:var(--ce-gutter-bg,#f6f6f6);border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.08));white-space:nowrap;overflow:hidden}\n.ce-status[hidden]{display:none}\n.ce-status>span{padding:1px 6px;border-radius:4px}\n.ce-status-btn{cursor:pointer}\n.ce-status-btn:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08));color:var(--ce-fg,#222)}\n.ce-status-spacer{flex:1}\n.ce-has-status .ce-scroller,.ce-has-status .ce-gutter{margin-bottom:calc(var(--ce-bottom-h,0px) + 22px)}\n.ce-has-status .ce-bottom{bottom:22px}\n.ce-has-status .ce-vim-status{bottom:30px}\n.ce-has-status .ce-vim-cmd{bottom:22px}\n.ce-todo{position:absolute;border-radius:3px;background:var(--ce-todo,rgba(245,158,11,.28))}\n.ce-todo-fixme,.ce-todo-bug{background:var(--ce-fixme,rgba(229,72,77,.25))}\n.ce-todo-note{background:var(--ce-note,rgba(37,99,235,.18))}\n";
