import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import type { MenuItem } from './context-menu.ts';
export type GutterCell = {
    text?: string;
    cls?: string;
    title?: string;
} | null | undefined;
export type GutterColumn = {
    id: string;
    width: number;
    render: (line: number, text: string, ed: Editor) => GutterCell;
    onClick?: (line: number, ed: Editor) => void;
};
export type StatusItem = {
    id: string;
    text: (ed: Editor) => string;
    title?: string;
    onClick?: (ed: Editor) => void;
};
export type WidgetData = Record<string, unknown>;
export type Widget = {
    col: number;
    width: number;
    cls: string;
    data?: WidgetData;
    title?: string;
    to?: number;
};
export type Plugin = {
    name: string;
    commands?: Record<string, (ed: Editor) => unknown>;
    keys?: Record<string, string>;
    phrases?: Record<string, Record<string, string>>;
    gutter?: GutterColumn[];
    status?: StatusItem[];
    widgets?: (line: number, text: string, ed: Editor) => Widget[];
    onWidgetClick?: (data: WidgetData, ed: Editor) => boolean | void;
    decorations?: (ed: Editor, visible: VisibleRow[], rects: Rect[]) => void;
    menu?: (ed: Editor) => MenuItem[];
    css?: string;
    setup?: (ed: Editor) => (() => void) | void;
};
export declare class Plugins {
    ed: Editor;
    list: Plugin[];
    commands: Record<string, (ed: Editor) => unknown>;
    gutter: GutterColumn[];
    status: StatusItem[];
    constructor(ed: Editor);
    use(p: Plugin): () => void;
    refresh(): void;
    /** Width the plugins' gutter columns take. */
    gutterWidth(): number;
    /** Cells of a line for the renderer: left offsets inside the gutter. */
    gutterCells(line: number, left: number): {
        id: string;
        x: number;
        w: number;
        text: string;
        cls: string;
        title: string;
    }[] | undefined;
    widgets(line: number, text: string): Widget[];
    widgetClick(data: WidgetData | null | undefined): boolean;
    menuItems(): MenuItem[];
}
/** A panel on the right side of the editor (the text area gets narrower). One at a time per name. */
export declare function sidePanel(ed: Editor, o: {
    name: string;
    title: string;
    width?: number;
}): {
    el: HTMLElement;
    body: HTMLElement;
    close: () => void;
};
export declare const PLUGINS_CSS = "\n.ce-gcols{position:absolute;left:0;top:0;right:0;pointer-events:none}\n.ce-gcell{position:absolute;height:var(--ce-line-height,20px);display:flex;align-items:center;justify-content:center;font:11px system-ui,sans-serif;overflow:hidden;white-space:nowrap;pointer-events:auto}\n.ce-side{flex:0 0 300px;order:6;min-width:0;display:flex;flex-direction:column;box-sizing:border-box;border-left:1px solid var(--ce-panel-border,rgba(0,0,0,.1));\n background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);font:12.5px/1.45 system-ui,sans-serif;cursor:default;margin-bottom:var(--ce-status-h,0)}\n.ce-has-status .ce-side{margin-bottom:22px}\n.ce-with-side .ce-minimap{display:none}\n.ce-with-side.ce-has-minimap .ce-scroller{margin-right:0}\n.ce-side-head{display:flex;align-items:center;gap:6px;padding:7px 10px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-side-head b{flex:1;font-size:12px;text-transform:uppercase;letter-spacing:.05em;opacity:.75}\n.ce-side-head button{border:0;background:transparent;color:inherit;cursor:pointer;font-size:13px;opacity:.7}\n.ce-side-body{flex:1;min-height:0;overflow:auto;padding:8px 10px}\n.ce-side input[type=text],.ce-side textarea,.ce-side select{box-sizing:border-box;width:100%;font:12.5px var(--ce-font,monospace);padding:4px 7px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit}\n.ce-side button.ce-btn{font:inherit;font-size:12px;padding:3px 10px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}\n.ce-side button.ce-btn.ce-primary{background:var(--ce-accent,#2563eb);border-color:var(--ce-accent,#2563eb);color:#fff}\n.ce-side button.ce-toggle[aria-pressed=true]{background:var(--ce-accent-soft,rgba(37,99,235,.15));border-color:var(--ce-accent,#2563eb)}\n";
