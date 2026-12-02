import type { Editor } from '../editor.ts';
/** Either a command name (label and shortcut come from it) or label + run. */
export type MenuItem = {
    label?: string;
    command?: string;
    run?: () => void;
    enabled?: boolean;
    key?: string;
    separator?: boolean;
};
export declare class ContextMenu {
    ed: Editor;
    el: HTMLDivElement;
    rows: {
        item: MenuItem;
        el: HTMLElement;
    }[];
    active: number;
    outside: (e: MouseEvent) => void;
    constructor(ed: Editor);
    dispose(): void;
    get open(): boolean;
    /** The entries for the current place. */
    items(): MenuItem[];
    /** Opens at a point (client coordinates) or at the caret. */
    show(x?: number, y?: number): void;
    select(i: number): void;
    /** `mouse`: chosen with the mouse: remind of the shortcut */
    run(i: number, mouse?: boolean): void;
    onKey(e: KeyboardEvent): void;
    close(focus?: boolean): void;
    copy(): void;
    cut(): void;
    /** Reads the clipboard (the browser may ask) and pastes through the normal paste path. */
    paste(): void;
}
export declare const MENU_CSS = "\n.ce-menu{position:absolute;z-index:40;min-width:220px;max-width:340px;padding:4px;border-radius:8px;outline:none;font-family:system-ui,sans-serif;font-size:13px;\n background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));box-shadow:0 10px 30px rgba(0,0,0,.18)}\n.ce-menu[hidden]{display:none}\n.ce-anim-full .ce-menu{animation:ce-fade .12s ease}\n.ce-menu-item{display:flex;align-items:center;gap:16px;padding:5px 10px;border-radius:5px;cursor:default;white-space:nowrap}\n.ce-menu-item span{flex:1;overflow:hidden;text-overflow:ellipsis}\n.ce-menu-item kbd{font:inherit;font-size:11px;opacity:.55}\n.ce-menu-item.ce-active{background:var(--ce-accent,#2563eb);color:#fff}\n.ce-menu-item.ce-active kbd{opacity:.85}\n.ce-menu-item[aria-disabled=true]{opacity:.4}\n.ce-menu-item[aria-disabled=true].ce-active{background:transparent;color:inherit}\n.ce-menu-sep{height:1px;margin:4px 6px;background:var(--ce-panel-border,rgba(0,0,0,.1))}\n";
