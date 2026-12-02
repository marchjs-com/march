import { LineMarks } from '../state/line-marks.ts';
import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';
export type LineResult = {
    values: Record<string, {
        v: string;
        n: number;
    }>;
    logs: string[];
    error?: string;
};
/**
 * The code as the worker runs it: imports blanked, each one-line declaration followed (on the
 * same line, so line numbers stay) by a report of its value.
 */
export declare function instrument(code: string): string;
export declare class LiveValues {
    ed: Editor;
    marks: LineMarks<LineResult>;
    stale: boolean;
    worker: Worker | null;
    timer: number;
    autoTimer: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    stop(): void;
    clear(): void;
    refresh(): void;
    /** Runs the editor's text; resolves with the number of lines with a result. */
    run(): Promise<number>;
    /** End-of-line widgets of a line. */
    widgets(line: number, lineText: string): InlineWidget[];
}
export declare const LIVE_CSS = "\n.ce-lv::after{content:attr(data-label);position:absolute;left:10px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 6px;white-space:pre;overflow:hidden;\n border-radius:4px;font:11.5px var(--ce-font,monospace);color:#0b7a4b;background:rgba(16,163,105,.1);transition:opacity .2s}\n.ce-lv-log::after{color:#4b5563;background:rgba(107,114,128,.12)}\n.ce-lv-err::after{color:#cf222e;background:rgba(207,34,46,.1)}\n.ce-lv-stale .ce-lv::after{opacity:.45}\n";
