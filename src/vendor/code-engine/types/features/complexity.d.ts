import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';
export declare class ComplexityHints {
    ed: Editor;
    /**
     * Per header line: the function's last line and its numbers. Kept through edits that do not
     * touch the function (see splice): with folded code a screen shows a hundred headers or more,
     * and counting them all again on every keystroke cost several milliseconds.
     */
    cache: Map<number, {
        end: number;
        r: {
            score: number;
            lines: number;
        };
    }>;
    constructor(ed: Editor);
    info(line: number): {
        score: number;
        lines: number;
    } | null;
    /**
     * Lines [line, line+removed) became `added` lines: functions below the edit move, functions
     * that end above it stay, the rest are counted again when drawn.
     */
    splice(line: number, removed: number, added: number): void;
    /** Widget for a function's first line, if it is complex or long. */
    widget(line: number, text: string): InlineWidget | null;
}
export declare const COMPLEXITY_CSS = "\n.ce-complexity::after{content:attr(data-label);position:absolute;left:8px;right:0;top:3px;bottom:3px;display:flex;align-items:center;padding:0 6px;border-radius:9px;\n font-family:system-ui,sans-serif;font-size:.74em;white-space:nowrap;color:var(--ce-complexity,#a16207);background:var(--ce-complexity-bg,rgba(234,179,8,.14))}\n.ce-complexity-high::after{color:var(--ce-complexity-high,#b91c1c);background:var(--ce-complexity-high-bg,rgba(229,72,77,.12))}\n";
