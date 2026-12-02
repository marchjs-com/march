export type UiKit = ReturnType<typeof makeUi>;
/** Small DOM helpers shared by every value editor. */
export declare function makeUi(): {
    el: (tag: string, cls?: string, children?: (Node | string)[]) => HTMLElement;
    row: (label: string, control: Node) => HTMLElement;
    slider(o: {
        min: number;
        max: number;
        step: number;
        value: number;
        label?: string;
        onInput: (v: number) => void;
    }): HTMLInputElement;
    number(o: {
        value: number | string;
        step?: number;
        label?: string;
        onInput: (v: string) => void;
    }): HTMLInputElement;
    /** Segmented buttons. */
    segmented(o: {
        options: {
            value: string;
            label: string;
        }[];
        value: string;
        label?: string;
        onChange: (v: string) => void;
    }): HTMLElement & {
        set: (v: string) => void;
    };
    select(o: {
        options: {
            value: string;
            label: string;
        }[];
        value: string;
        label?: string;
        onChange: (v: string) => void;
    }): HTMLSelectElement;
    /** Clickable equivalents ("1.5708rad"). */
    chips(items: {
        text: string;
        title?: string;
        onPick: () => void;
    }[]): HTMLElement;
    svg(name: string, attrs: Record<string, string>, children?: Node[]): SVGElement;
};
/** Opens a popup next to a client rect. Returns a handle to close it. */
export declare function openPopup(host: HTMLElement, anchor: DOMRect, o: {
    title: string;
    body: HTMLElement;
    hint: string;
    onCommit: () => void;
    onCancel: () => void;
}): {
    el: HTMLElement;
    close: (ok: boolean) => void;
};
export declare const POPUP_CSS = "\n.ce-vpop{position:absolute;z-index:30;min-width:240px;max-width:340px;padding:10px 12px 8px;border-radius:12px;\n background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);box-shadow:0 12px 36px rgba(0,0,0,.22),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));\n font:13px/1.3 system-ui,-apple-system,\"Segoe UI\",sans-serif;user-select:none;-webkit-user-select:none;outline:none;display:flex;flex-direction:column;gap:8px}\n.ce-anim-full .ce-vpop,.ce-anim-subtle .ce-vpop{animation:ce-vpop .16s var(--ce-ease)}\n@keyframes ce-vpop{from{opacity:0;transform:translateY(-6px) scale(.94)}}\n.ce-vpop,.ce-complete-list{transform-origin:top left}\n.ce-vhead{display:flex;justify-content:space-between;align-items:center}\n.ce-vtitle{font-weight:600;font-size:12px;letter-spacing:.02em;color:var(--ce-gutter-fg,#888);text-transform:uppercase}\n.ce-vhint{font-size:11px;color:var(--ce-gutter-fg,#999)}\n.ce-vrow{display:flex;align-items:center;gap:8px}\n.ce-vlabel{min-width:64px;color:var(--ce-gutter-fg,#777);font-size:12px}\n.ce-vslider{flex:1;accent-color:var(--ce-accent,#2563eb)}\n.ce-vnum,.ce-vselect{font:13px Consolas,monospace;padding:4px 6px;border-radius:6px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:var(--ce-bg,#fff);color:inherit;min-width:0;width:110px}\n.ce-vnum:focus,.ce-vselect:focus{outline:none;border-color:var(--ce-accent,#2563eb)}\n.ce-vseg{display:inline-flex;border-radius:8px;background:var(--ce-panel-hover,rgba(0,0,0,.05));padding:2px;gap:2px;flex-wrap:wrap}\n.ce-vseg button{font:12px system-ui,sans-serif;border:0;background:transparent;color:inherit;padding:3px 8px;border-radius:6px;cursor:pointer}\n.ce-vseg button[aria-checked=true]{background:var(--ce-bg,#fff);box-shadow:0 1px 3px rgba(0,0,0,.15);color:var(--ce-accent,#2563eb)}\n.ce-vchips{display:flex;flex-wrap:wrap;gap:4px}\n.ce-vchip{font:12px Consolas,monospace;border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));background:transparent;color:inherit;border-radius:999px;padding:2px 8px;cursor:pointer}\n.ce-vchip:hover{border-color:var(--ce-accent,#2563eb);color:var(--ce-accent,#2563eb)}\n.ce-vbig{font:600 20px Consolas,monospace;text-align:center;padding:2px 0}\n.ce-vsvg{display:block;margin:0 auto;touch-action:none;cursor:crosshair}\n.ce-vpreview{height:28px;border-radius:8px;position:relative;overflow:hidden;background:var(--ce-panel-hover,rgba(0,0,0,.05))}\n.ce-vball{position:absolute;top:6px;left:6px;width:16px;height:16px;border-radius:50%;background:var(--ce-accent,#2563eb)}\n.ce-vswatch{height:36px;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);\n background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px}\n.ce-vhandle{position:absolute;z-index:6;height:16px;min-width:22px;padding:0 5px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:3px;\n font:600 10px system-ui,sans-serif;color:#fff;background:var(--ce-accent,#2563eb);box-shadow:0 2px 8px rgba(0,0,0,.25);cursor:ew-resize;\n user-select:none;-webkit-user-select:none;opacity:.92;transform-origin:left bottom}\n.ce-vhandle[hidden]{display:none}\n.ce-anim-full .ce-vhandle{animation:ce-vpop .14s var(--ce-ease)}\n.ce-vhandle:hover{opacity:1}\n.ce-vhandle.ce-click{cursor:pointer}\n.ce-vtarget{border-bottom:1px dashed var(--ce-accent,#2563eb);opacity:.8}\n.ce-hovercard{pointer-events:auto;max-width:320px}\n.ce-vimgwrap{display:flex;flex-direction:column;gap:6px}\n.ce-vimg{display:block;max-width:296px;max-height:220px;object-fit:contain;border-radius:8px;margin:0 auto;\n background:repeating-conic-gradient(rgba(128,128,128,.18) 0 25%,transparent 0 50%) 0 0/12px 12px}\n.ce-vpath{font:12px Consolas,monospace;color:var(--ce-gutter-fg,#777);word-break:break-all}\n.ce-vwarn{font-size:12px;color:var(--ce-bad,#dc2626)}\n.ce-vfav{width:16px;height:16px;vertical-align:-2px;margin-right:6px}\n.ce-vicon{cursor:pointer}\n.ce-vicon::after{content:\"\";position:absolute;left:1px;right:3px;top:50%;height:12px;margin-top:-6px;background:var(--ce-icon) center/contain no-repeat;transition:transform .15s var(--ce-ease)}\n.ce-vicon:hover::after{transform:scale(1.3)}\n";
