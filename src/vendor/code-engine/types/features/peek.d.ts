import type { Editor } from '../editor.ts';
export type PeekTarget = {
    text: string;
    language: string;
    from: number;
    to: number;
    title: string;
    uri?: string;
};
export declare class Peek {
    ed: Editor;
    el: HTMLDivElement;
    inner: Editor | null;
    target: PeekTarget | null;
    line: number;
    off: () => void;
    keys: (e: KeyboardEvent) => boolean;
    constructor(ed: Editor);
    dispose(): void;
    get open(): boolean;
    show(target: PeekTarget): void;
    /** Keeps the panel under its line while the editor scrolls (above it when there is no room). */
    place(): void;
    /** Goes to the peeked place (or the clicked one in it), in this file. */
    go(pos?: number): void;
    close(focus?: boolean): void;
}
export declare const PEEK_CSS = "\n.ce-peek{position:absolute;z-index:21;display:flex;flex-direction:column;overflow:hidden;border-radius:8px;\n background:var(--ce-bg,#fff);border:1px solid var(--ce-accent,#2563eb);box-shadow:0 10px 28px rgba(0,0,0,.18)}\n.ce-peek[hidden]{display:none}\n.ce-peek.ce-peek-away{opacity:0;pointer-events:none}\n.ce-anim-full .ce-peek{animation:ce-fade .16s ease} /* no transform: the inner editor measures while it opens */\n.ce-peek-head{display:flex;align-items:center;gap:4px;padding:3px 6px;font-family:system-ui,sans-serif;font-size:12px;\n background:var(--ce-panel-bg,#f6f8fb);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-peek-head span{flex:1;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ce-peek-head button{font:inherit;border:0;background:transparent;color:inherit;border-radius:5px;padding:2px 8px;cursor:pointer}\n.ce-peek-head button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08))}\n.ce-peek-head button.ce-primary{background:var(--ce-accent,#2563eb);color:#fff}\n.ce-peek-body{flex:1;min-height:0}\n";
