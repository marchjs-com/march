import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import { type LiveSheet } from '../march-csp.ts';
export type RemoteUser = {
    id: string;
    name: string;
    color?: string;
    ranges: {
        anchor: number;
        head: number;
    }[];
};
export declare class RemoteCursors {
    ed: Editor;
    users: Map<string, RemoteUser & {
        color: string;
        cls: string;
        moved: number;
    }>;
    box: HTMLDivElement;
    style: LiveSheet;
    els: Map<string, HTMLElement>;
    seq: number;
    timer: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    /** Replaces the remote users (an empty list clears them). */
    set(list: RemoteUser[]): void;
    decorate(visible: VisibleRow[], rects: Rect[]): void;
    draw(): void;
}
export declare const REMOTE_CSS = "\n.ce-remote{position:absolute;left:0;top:0;width:0;height:0;z-index:4;pointer-events:none}\n.ce-rcaret{position:absolute;left:0;top:0;width:2px;margin-left:-1px;background:var(--ce-rc);border-radius:1px;transition:transform .18s var(--ce-ease,ease)}\n.ce-anim-none .ce-rcaret{transition:none}\n.ce-rlabel{position:absolute;left:-1px;bottom:100%;padding:1px 6px;border-radius:5px 5px 5px 0;background:var(--ce-rc);color:#fff;font:600 10.5px/15px system-ui,sans-serif;\n white-space:nowrap;transition:opacity .3s;pointer-events:auto}\n.ce-rtop .ce-rlabel{bottom:auto;top:100%;border-radius:0 5px 5px 5px}\n.ce-rquiet .ce-rlabel{opacity:0}\n.ce-rquiet:hover .ce-rlabel,.ce-rquiet .ce-rlabel:hover{opacity:1}\n.ce-rextra{position:absolute;left:0;top:0;width:2px;height:100%;background:var(--ce-rc);opacity:.7}\n";
