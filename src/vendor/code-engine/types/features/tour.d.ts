import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
export type TourStep = {
    line: number;
    endLine?: number;
    title?: string;
    text: string;
};
/** Steps from "// tour: text" comments: each covers the lines below it up to the next blank line. */
export declare function tourFromComments(lines: string[]): TourStep[];
export declare class CodeTour {
    ed: Editor;
    steps: TourStep[];
    at: number;
    card: HTMLElement | null;
    keys: (e: KeyboardEvent) => boolean;
    offs: (() => void)[];
    constructor(ed: Editor);
    dispose(): void;
    /** `steps` default: the "// tour:" comments */
    start(steps?: TourStep[]): boolean;
    stop(): void;
    /** The lines of the current step (the rest is dimmed), or null. */
    range(): [number, number] | null;
    go(i: number): void;
    /** Card under the highlighted lines (above them when there is no room). */
    place(): void;
    decorate(visible: VisibleRow[], rects: Rect[]): void;
}
export declare const TOUR_CSS = "\n.ce-tourline{position:absolute;background:rgba(37,99,235,.08);box-shadow:inset 3px 0 0 #2563eb}\n.ce-tour{position:absolute;z-index:30;width:min(420px,calc(100% - 32px));box-sizing:border-box;padding:10px 12px;border-radius:12px;background:var(--ce-popup-bg,#fff);\n color:var(--ce-fg,#1f2328);border:1px solid rgba(37,99,235,.35);box-shadow:0 12px 32px rgba(0,0,0,.2);font:13px/1.5 system-ui,sans-serif;transition:top .25s var(--ce-ease,ease)}\n.ce-anim-none .ce-tour{transition:none}\n.ce-tour-head{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#2563eb;font-weight:600}\n.ce-tour-dots{display:flex;gap:4px}\n.ce-tour-dots i{width:7px;height:7px;border-radius:50%;background:rgba(37,99,235,.25);cursor:pointer}\n.ce-tour-dots i.on{background:#2563eb}\n.ce-tour b{display:block;margin-top:4px;font-size:14px}\n.ce-tour p{margin:4px 0 8px;white-space:pre-wrap}\n.ce-tour-bar{display:flex;gap:6px}\n.ce-tour-bar button{font:inherit;font-size:12px;padding:3px 10px;border-radius:7px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}\n.ce-tour-bar button:disabled{opacity:.4;cursor:default}\n.ce-tour-bar .ce-tour-end{margin-right:auto}\n.ce-tour-bar .ce-primary{background:#2563eb;border-color:#2563eb;color:#fff}\n";
