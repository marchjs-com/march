import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';
export declare class CsvColumns {
    ed: Editor;
    /** widest cell per column (characters) */
    widths: number[] | null;
    delim: string;
    /** cell lengths by line text */
    cellCache: Map<string, number[]>;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    get active(): boolean;
    lengths(text: string): number[];
    compute(): number[];
    /** Padding widgets of a line. */
    widgets(line: number, text: string): InlineWidget[];
    /** "Sütun 3 · price" for the status bar, or null. */
    statusText(): string | null;
}
export declare const CSV_CSS = "\n.ce-tok-v0{color:var(--ce-csv0,#2c5fd6)}\n.ce-tok-v1{color:var(--ce-csv1,#b35900)}\n.ce-tok-v2{color:var(--ce-csv2,#0a7d32)}\n.ce-tok-v3{color:var(--ce-csv3,#a626a4)}\n.ce-tok-v4{color:var(--ce-csv4,#0f7c8c)}\n.ce-tok-v5{color:var(--ce-csv5,#c0392b)}\n.ce-csvpad{pointer-events:none}\n";
