/** @param h 0..360 @param s 0..1 @param v 0..1 */
export declare function hsvToRgb(h: number, s: number, v: number): [number, number, number];
/** Returns h 0..360, s, v 0..1. */
export declare function rgbToHsv(r: number, g: number, b: number): [number, number, number];
export declare function colorPicker(o: {
    rgba: number[];
    swatches?: string[];
    parse: (s: string) => number[] | null;
    label: (k: string) => string;
    onChange: (rgba: number[]) => void;
}): HTMLElement;
export declare const COLORPICKER_CSS = "\n.ce-cp{display:flex;flex-direction:column;gap:8px;width:220px}\n.ce-cp-field{position:relative;height:130px;border-radius:8px;cursor:crosshair;outline:none;touch-action:none;\n background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,var(--hue,red))}\n.ce-cp-field:focus-visible,.ce-cp-strip:focus-visible{box-shadow:0 0 0 2px var(--ce-accent,#2563eb)}\n.ce-cp-dot{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35),0 1px 4px rgba(0,0,0,.4);pointer-events:none}\n.ce-cp-strip{position:relative;height:12px;border-radius:6px;cursor:pointer;outline:none;touch-action:none}\n.ce-cp-hue{background:linear-gradient(to right,red,#ff0,lime,cyan,blue,#f0f,red)}\n.ce-cp-alpha{background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px}\n.ce-cp-alpha-fill{position:absolute;inset:0;border-radius:6px;background:linear-gradient(to right,transparent,var(--c,#000))}\n.ce-cp-knob{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.3),0 1px 3px rgba(0,0,0,.35);pointer-events:none}\n.ce-cp-tools{display:flex;gap:6px;align-items:center}\n.ce-cp-hex{flex:1;min-width:0;font:12px Consolas,monospace;padding:4px 6px;border-radius:6px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:var(--ce-bg,#fff);color:inherit}\n.ce-cp-drop{border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:transparent;border-radius:6px;padding:2px 6px;cursor:pointer}\n.ce-cp-swatches{display:flex;flex-wrap:wrap;gap:4px}\n.ce-cp-swatch{width:18px;height:18px;padding:0;border-radius:4px;border:1px solid rgba(0,0,0,.15);cursor:pointer;\n background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/8px 8px}\n";
