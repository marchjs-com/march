import type { Editor } from '../editor.ts';
export type PickItem = {
    label: string;
    detail?: string;
    hint?: string;
    icon?: string;
    swatch?: string;
    run: () => void;
    filterText?: string;
};
export type ListItem = {
    label: string;
    detail?: string;
    icon?: string;
    cls?: string;
    pos: number;
};
/**
 * Quick pick: a filter box over a list. Returns a promise for the chosen item.
 */
export declare function quickPick(ed: Editor, o: {
    placeholder: string;
    items: PickItem[] | Promise<PickItem[]>;
    onActive?: (it: PickItem | null) => void;
}): Promise<PickItem | null>;
/** Bottom panel with a title and a clickable list (problems, references). */
export declare class BottomPanel {
    ed: Editor;
    el: HTMLDivElement;
    ro: ResizeObserver | null;
    head: HTMLDivElement;
    title: HTMLSpanElement;
    list: HTMLDivElement;
    items: ListItem[];
    active: number;
    kind: string;
    constructor(ed: Editor);
    show(kind: string, title: string, items: ListItem[], empty: string): void;
    select(i: number): void;
    go(i: number): void;
    hide(): void;
    /** Gives the text area the room above the panel. */
    fit(): void;
    get close(): HTMLElement | null;
}
/**
 * Inline rename box at a position. Resolves with the new name or null.
 */
export declare function renameBox(ed: Editor, pos: number, value: string, opts?: {
    allowEmpty?: boolean;
    hint?: string;
    label?: string;
}): Promise<string | null>;
export declare const PANELS_CSS = "\n.ce-qp-swatch{flex:none;width:14px;height:14px;border-radius:4px;margin-right:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}\n.ce-quickpick{position:absolute;z-index:40;top:8px;left:50%;transform:translateX(-50%);width:min(560px,calc(100% - 24px));border-radius:12px;\n background:var(--ce-panel-bg,#fff);box-shadow:0 14px 40px rgba(0,0,0,.25),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));padding:6px;\n font:13px/1.3 system-ui,-apple-system,\"Segoe UI\",sans-serif;color:var(--ce-fg,#222)}\n.ce-anim-full .ce-quickpick,.ce-anim-subtle .ce-quickpick{animation:ce-slide .16s var(--ce-ease)}\n.ce-quickpick input{width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));\n background:var(--ce-bg,#fff);color:inherit;outline:none}\n.ce-quickpick input:focus{border-color:var(--ce-accent,#2563eb)}\n.ce-qp-list{max-height:320px;overflow:auto;margin-top:4px}\n.ce-qp-item{display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:7px;cursor:pointer}\n.ce-qp-item[aria-selected=true]{background:var(--ce-accent-soft,rgba(37,99,235,.14))}\n.ce-qp-item b{color:var(--ce-accent,#2563eb)}\n.ce-qp-icon{width:18px;text-align:center;color:var(--ce-gutter-fg,#888)}\n.ce-qp-label{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.ce-qp-detail{color:var(--ce-gutter-fg,#999);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:45%}\n.ce-qp-item kbd{font:11px system-ui,sans-serif;color:var(--ce-gutter-fg,#888);border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));border-radius:4px;padding:0 4px}\n.ce-bottom{position:absolute;z-index:20;left:0;right:0;bottom:0;height:34%;min-height:90px;display:flex;flex-direction:column;\n background:var(--ce-panel-bg,#fff);border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.1));font:13px/1.35 system-ui,-apple-system,\"Segoe UI\",sans-serif;color:var(--ce-fg,#222)}\n.ce-bottom[hidden]{display:none}\n.ce-anim-full .ce-bottom{animation:ce-up .18s var(--ce-ease)}\n@keyframes ce-up{from{transform:translateY(20px);opacity:0}}\n.ce-bottom-head{display:flex;justify-content:space-between;align-items:center;padding:4px 10px;font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--ce-gutter-fg,#777)}\n.ce-bottom-head button{border:0;background:transparent;color:inherit;cursor:pointer;font-size:13px;border-radius:6px;padding:2px 6px}\n.ce-bottom-head button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06))}\n.ce-bottom-list{flex:1;overflow:auto;outline:none;padding:0 4px 4px}\n.ce-bottom-item{display:flex;gap:8px;align-items:baseline;padding:3px 8px;border-radius:6px;cursor:pointer}\n.ce-bottom-item[aria-selected=true]{background:var(--ce-accent-soft,rgba(37,99,235,.12))}\n.ce-bottom-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ce-bottom-detail{color:var(--ce-gutter-fg,#999);font:12px var(--ce-font,Consolas,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:50%}\n.ce-bottom-where{color:var(--ce-gutter-fg,#999);font:12px var(--ce-font,Consolas,monospace)}\n.ce-bottom-icon{width:14px;text-align:center}\n.ce-sev-1 .ce-bottom-icon{color:#e11d48} .ce-sev-2 .ce-bottom-icon{color:#d97706} .ce-sev-3 .ce-bottom-icon,.ce-sev-4 .ce-bottom-icon{color:#2563eb}\n.ce-bottom-empty{padding:8px 10px;color:var(--ce-gutter-fg,#999)}\n.ce-has-bottom .ce-scroller,.ce-has-bottom .ce-gutter{margin-bottom:var(--ce-bottom-h,0px)}\n.ce-rename{position:absolute;z-index:30;display:flex;align-items:center;gap:8px;padding:2px;border-radius:8px;background:var(--ce-panel-bg,#fff);\n box-shadow:0 8px 24px rgba(0,0,0,.22),0 0 0 2px var(--ce-accent,#2563eb)}\n.ce-rename input{font:var(--ce-font-size,14px) var(--ce-font,Consolas,monospace);border:0;outline:none;padding:2px 6px;min-width:160px;background:transparent;color:var(--ce-fg,#222)}\n.ce-rename span{font:11px system-ui,sans-serif;color:var(--ce-gutter-fg,#999);padding-right:8px}\n.ce-crumbs{position:absolute;z-index:4;left:0;right:0;top:0;height:24px;display:flex;align-items:center;gap:2px;padding:0 10px;overflow:hidden;white-space:nowrap;\n background:var(--ce-bg,#fff);border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.06));font:12px system-ui,-apple-system,\"Segoe UI\",sans-serif;color:var(--ce-gutter-fg,#777)}\n.ce-crumbs[hidden]{display:none}\n.ce-crumbs button{border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;padding:1px 4px;border-radius:5px}\n.ce-crumbs button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06));color:var(--ce-fg,#222)}\n.ce-crumbs button:last-child{color:var(--ce-fg,#222)}\n.ce-crumbs .ce-sep{opacity:.5}\n.ce-has-crumbs .ce-scroller,.ce-has-crumbs .ce-gutter{margin-top:24px}\n.ce-bulb{position:absolute;z-index:3;width:16px;height:16px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:12px;border-radius:4px}\n.ce-bulb:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08))}\n.ce-bulb[hidden]{display:none}\n.ce-anim-full .ce-bulb{animation:ce-pop .2s var(--ce-ease)}\n.ce-ln.ce-ln-1::before,.ce-ln.ce-ln-2::before{content:\"\";position:absolute;left:-8px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%}\n.ce-ln.ce-ln-1{color:#e11d48} .ce-ln.ce-ln-1::before{background:#e11d48}\n.ce-ln.ce-ln-2{color:#d97706} .ce-ln.ce-ln-2::before{background:#d97706}\n.ce-dochl{background:var(--ce-dochl,rgba(100,116,139,.18));border-radius:2px}\n.ce-dochl-w{background:var(--ce-dochl-w,rgba(234,88,12,.18));border-radius:2px}\n.ce-inlay::after{content:attr(data-label);position:absolute;left:2px;right:2px;top:3px;bottom:3px;display:flex;align-items:center;justify-content:center;\n border-radius:4px;background:var(--ce-inlay-bg,rgba(100,116,139,.12));color:var(--ce-inlay-fg,#64748b);font-size:.82em;white-space:pre;overflow:hidden}\n.ce-lens::after{content:attr(data-label);position:absolute;left:10px;right:0;top:0;bottom:0;display:flex;align-items:center;color:var(--ce-gutter-fg,#999);\n font:11px system-ui,sans-serif;white-space:pre;cursor:pointer}\n.ce-inline-value::after{content:attr(data-label);position:absolute;left:12px;right:0;top:0;bottom:0;display:flex;align-items:center;white-space:pre;\n font-style:italic;color:var(--ce-inline-value,#94a3b8);opacity:.85;font-size:.92em}\n.ce-lens:hover::after{color:var(--ce-accent,#2563eb);text-decoration:underline}\n";
