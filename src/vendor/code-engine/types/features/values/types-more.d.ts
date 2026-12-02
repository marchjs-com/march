import './media.ts';
import type { ImageValue } from './media.ts';
import type { Editor } from '../../editor.ts';
export type VarValue = {
    name: string;
};
export type ChordValue = {
    names: string[];
};
export type FormulaValue = {
    atoms: Map<string, number>;
};
export type PathNameValue = {
    path: string;
};
export type ConstValue = {
    sym: string;
};
/** An image match with its source text (for the inline thumbnail). */
export type ThumbValue = ImageValue & {
    src: string;
};
/** A colour of the document: its CSS text and where it stands (columns in the document). */
export type PaletteColor = {
    css: string;
    at: {
        from: number;
        to: number;
    }[];
};
/** Value of a custom property: its definition in the document (and where), else the page's. */
export declare function resolveVar(ed: Editor, name: string): {
    value: string;
    line: number;
} | null;
/** The editor whose document resolves var(): set by the value controller before matching. */
export declare function setVarEditor(ed: Editor): void;
/** Notes of a chord name ("Am7" → A C E G), or null. */
export declare function chordNotes(name: string): {
    root: number;
    notes: string[];
    semis: number[];
} | null;
export declare const ELEMENTS: Map<string, {
    z: number;
    name: string;
    mass: number;
}>;
/** Atoms of a formula ("Ca(OH)2" → Ca 1, O 2, H 2), or null when it is not one. */
export declare function parseFormula(f: string): Map<string, number> | null;
export declare const molarMass: (atoms: Map<string, number>) => number;
/** Every colour in the document with its places. */
export declare function documentColors(ed: Editor): PaletteColor[];
/** A palette of the document's colours; clicking one selects all its places (to change them at once). */
export declare function showPalette(ed: Editor): boolean;
/** Metres per pixel at a latitude and zoom (Web Mercator, 256-pixel tiles). */
export declare function metresPerPixel(lat: number, z: number): number;
/** The round distance (1, 2, 5 × 10ⁿ m) that fits a width, and its pixels. */
export declare function scaleBar(mpp: number, maxPx: number): {
    metres: number;
    px: number;
    label: string;
};
/** Tile and the point's pixel inside it. */
export declare function tileOf(lat: number, lng: number, z: number): {
    x: number;
    y: number;
    px: number;
    py: number;
};
export declare const MORE_CSS = "\n.ce-map{position:relative;width:240px;height:150px;overflow:hidden;border-radius:8px;margin-bottom:6px;background:#e5e7eb}\n.ce-map-tiles{position:absolute;inset:0}\n.ce-map-tile{position:absolute;width:256px;height:256px;max-width:none;user-select:none}\n.ce-map-pin{position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-14px 0 0 -7px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#e5484d;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.35)}\n.ce-map-scale{position:absolute;left:8px;bottom:8px;height:14px;border:2px solid #222;border-top:0;background:rgba(255,255,255,.75);font:10px/12px system-ui,sans-serif;color:#222;text-align:center;box-sizing:border-box}\n.ce-map-zbox{position:absolute;right:6px;top:6px;display:flex;flex-direction:column;gap:2px}\n.ce-map-z{width:22px;height:22px;padding:0;border:0;border-radius:5px;background:rgba(255,255,255,.9);color:#222;font:600 14px system-ui;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.3)}\n.ce-map-credit{position:absolute;right:4px;bottom:2px;font:9px system-ui,sans-serif;color:#333;background:rgba(255,255,255,.7);padding:0 3px;border-radius:3px}\n.ce-lprev{max-width:320px;margin-top:6px}\n.ce-lprev-img{display:block;width:100%;max-height:150px;object-fit:cover;border-radius:6px;margin-bottom:6px}\n.ce-lprev-title{font-weight:600;font-size:13px;line-height:1.3}\n.ce-lprev-desc{font-size:12px;opacity:.75;margin-top:2px;line-height:1.35}\n.ce-thumb::after{content:\"\";position:absolute;left:1px;right:3px;top:2px;bottom:2px;border-radius:3px;background:var(--ce-icon) center/cover no-repeat,repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/6px 6px;box-shadow:0 0 0 1px rgba(0,0,0,.15)}\n.ce-ccard{display:flex;flex-direction:column;gap:6px;min-width:230px}\n.ce-ccard-swatch{height:46px;border-radius:8px;background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/12px 12px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}\n.ce-ccard-formats{display:flex;flex-direction:column;gap:1px;font-size:12px}\n.ce-ccard-contrast{display:flex;flex-direction:column;gap:3px;font-size:12px}\n.ce-ccard-row{display:grid;grid-template-columns:28px 1fr auto auto auto;align-items:center;gap:6px}\n.ce-ccard-sample{display:inline-flex;align-items:center;justify-content:center;height:20px;border-radius:4px;font-weight:700;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}\n.ce-ccard-badge{font-size:10px;padding:0 5px;border-radius:999px;background:rgba(229,72,77,.15);color:#b91c1c}\n.ce-ccard-badge.ce-ok{background:rgba(46,160,67,.15);color:#15803d}\n.ce-chords{display:flex;flex-wrap:wrap;gap:6px;max-width:320px}\n.ce-chord{display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:5px 9px;border-radius:8px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:transparent;color:inherit;cursor:pointer;font:inherit}\n.ce-chord:hover{border-color:var(--ce-accent,#2563eb)}\n.ce-chord span{font-size:11px;opacity:.7}\n.ce-chem{display:flex;flex-direction:column;gap:4px;min-width:250px}\n.ce-chem-row{display:grid;grid-template-columns:30px 1fr auto;gap:6px;align-items:center;font-size:12px}\n.ce-chem-sym{display:inline-flex;justify-content:center;border-radius:4px;background:var(--ce-panel-hover,rgba(0,0,0,.06))}\n.ce-chem-n{opacity:.7}\n.ce-fin{display:flex;flex-direction:column;gap:6px;min-width:240px}\n.ce-fin-rows{display:flex;flex-direction:column;gap:2px;font-size:12.5px}\n.ce-palette{position:absolute;z-index:35;max-width:320px}\n.ce-palette-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:6px;margin-top:6px}\n.ce-palette-item{position:relative;height:34px;border-radius:7px;border:0;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);\n background:linear-gradient(var(--c),var(--c)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px}\n.ce-palette-item span{position:absolute;right:3px;bottom:1px;font:600 10px system-ui,sans-serif;color:#fff;text-shadow:0 0 2px #000}\n.ce-palette-item:hover{transform:scale(1.08)}\n";
