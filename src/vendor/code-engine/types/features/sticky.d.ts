import type { Editor } from '../editor.ts';
export declare class StickyScroll {
    ed: Editor;
    el: HTMLElement;
    sig: string;
    cacheVersion: string;
    headCache: Map<number, number[]>;
    endCache: Map<number, number>;
    /** header lines shown, outermost first */
    lines: number[];
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    /** Results of the scans below are kept until the text (or the folds) change. */
    cached(): {
        heads: Map<number, number[]>;
        ends: Map<number, number>;
    };
    /** Headers of the blocks that contain `line`, outermost first. */
    headers(line: number): number[];
    scanHeaders(line: number): number[];
    /** First line after the block of header h (indented no deeper than h). */
    blockEnd(h: number): number;
    scanBlockEnd(h: number): number;
    update(): void;
    hide(): void;
    /** Scrolls so that the header is the first line, caret at its first character. */
    go(line: number): void;
}
export declare const STICKY_CSS = "\n.ce-sticky{position:absolute;left:0;z-index:5;overflow:hidden;pointer-events:auto;cursor:pointer}\n.ce-sticky[hidden]{display:none}\n.ce-sticky-row{position:absolute;left:0;right:0;height:var(--ce-line-height,20px);display:flex;background:var(--ce-bg,#fff)}\n.ce-sticky-row:hover{background:var(--ce-sticky-hover,var(--ce-curline,#f3f6fb))}\n.ce-sticky-row.ce-last{box-shadow:0 3px 4px -2px var(--ce-sticky-shadow,rgba(0,0,0,.18))}\n.ce-sticky-num{flex:none;box-sizing:border-box;padding-right:22px;text-align:right;background:var(--ce-gutter-bg,#f6f6f6);color:var(--ce-gutter-fg,#999);font-variant-numeric:tabular-nums;line-height:var(--ce-line-height,20px)}\n.ce-sticky-num.ce-active{color:var(--ce-gutter-active,#333)}\n.ce-sticky-text{position:relative;flex:1;overflow:hidden}\n.ce-sticky-text .ce-row{top:0}\n";
