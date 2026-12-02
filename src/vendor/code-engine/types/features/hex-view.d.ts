export declare class HexView {
    host: HTMLElement;
    bytes: Uint8Array;
    locale: string;
    p: Record<string, string>;
    rh: number;
    sel: {
        anchor: number;
        head: number;
    } | null;
    hover: number;
    head: HTMLElement;
    info: HTMLElement;
    go: HTMLInputElement;
    scroller: HTMLElement;
    sizer: HTMLElement;
    rows: HTMLElement;
    inspector: HTMLElement;
    raf: number;
    ro: ResizeObserver | null;
    constructor(host: HTMLElement, bytes: Uint8Array | ArrayBuffer, opts?: {
        locale?: string;
        rowHeight?: number;
    });
    schedule(): void;
    /** Byte under the mouse, -1 when none. */
    byteAt(e: MouseEvent): number;
    select(a: number, b: number): void;
    reveal(i: number): void;
    onKey(e: KeyboardEvent): void;
    range(): [number, number] | null;
    copy(): void;
    render(): void;
    /** Numbers in the selected bytes, from the first one. */
    inspect(): void;
    dispose(): void;
}
export declare const HEX_CSS = "\n.ce-hex{display:flex;flex-direction:column;min-height:0;font-family:var(--ce-font,Consolas,\"Cascadia Mono\",monospace);font-size:13px;background:var(--ce-bg,#fff);color:var(--ce-fg,#1f2328);outline:none}\n.ce-hex-head{display:flex;gap:10px;align-items:center;padding:6px 10px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1));font:12px system-ui,sans-serif;color:var(--ce-gutter-fg,#777)}\n.ce-hex-info{flex:1}\n.ce-hex-go{width:220px;font:inherit;padding:3px 6px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));border-radius:5px;background:transparent;color:inherit}\n.ce-hex-scroll{flex:1;min-height:0;overflow:auto;position:relative}\n.ce-hex-sizer{position:relative}\n.ce-hex-row{position:absolute;left:0;right:0;height:20px;line-height:20px;display:flex;gap:18px;padding:0 10px;white-space:pre}\n.ce-hex-off{color:var(--ce-gutter-fg,#999)}\n.ce-hex-hex{display:flex}\n.ce-hex-hex .ce-hex-b{width:2.6ch}\n.ce-hex-hex .ce-hex-b:nth-child(8){margin-right:1ch}\n.ce-hex-b,.ce-hex-c{cursor:pointer;border-radius:3px;text-align:center}\n.ce-hex-zero{color:color-mix(in srgb,currentColor 35%,transparent)}\n.ce-hex-txt{color:var(--ce-string,#0a7d32)}\n.ce-hex-hover{background:rgba(127,127,127,.2)}\n.ce-hex-sel{background:var(--ce-selection,rgba(37,99,235,.25));color:inherit}\n.ce-hex-insp{display:flex;flex-wrap:wrap;gap:4px 18px;padding:6px 10px;border-top:1px solid var(--ce-panel-border,rgba(0,0,0,.1));font:12px system-ui,sans-serif}\n.ce-hex-insp b{font-weight:600;margin-right:6px;color:var(--ce-gutter-fg,#777)}\n";
