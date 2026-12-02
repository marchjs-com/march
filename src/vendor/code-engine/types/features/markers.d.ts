import { LineMarks } from '../state/line-marks.ts';
import type { Editor, VisibleRow } from '../editor.ts';
import type { Rect } from '../view/dom-renderer.ts';
import type { Widget } from './plugins.ts';
export type BreakpointInfo = {
    condition?: string;
    log?: string;
};
export type TestResult = {
    line: number;
    status: 'pass' | 'fail' | 'skip';
    message?: string;
    duration?: number;
};
export declare class LineMarkers {
    ed: Editor;
    breakpoints: LineMarks<BreakpointInfo>;
    tests: LineMarks<TestResult>;
    /** hits per line (0 = not run) */
    coverage: LineMarks<number>;
    bookmarks: LineMarks<{
        label?: string;
    }>;
    /** document offset of the line being executed */
    exec: number | null;
    changedLater: boolean;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    /** Lines merged by an edit keep one marker each. */
    dedupe(): void;
    has(m: LineMarks<unknown>, line: number): boolean;
    toggle(m: LineMarks<unknown>, line: number): void;
    toggleBreakpoint(line: number): boolean;
    toggleBookmark(line: number): boolean;
    /**
     * Asks for a breakpoint's condition (kind 'condition') or log message (kind 'log') on a line.
     * An emptied box removes it (the breakpoint stays, as a plain one).
     */
    editBreakpoint(line: number, kind: 'condition' | 'log'): Promise<boolean>;
    /** Breakpoints with their conditions and log messages, by line. */
    breakpointDetails(): (BreakpointInfo & {
        line: number;
    })[];
    /** End-of-line label of a conditional breakpoint or a logpoint, and of a test result. */
    widgets(line: number, lineText: string): Widget[];
    setTestResults(list: TestResult[] | null): void;
    /** Hits per line, e.g. from a coverage report; null clears. */
    setCoverage(list: {
        line: number;
        hits: number;
    }[] | null): void;
    /** Coverage strip beside the text of covered (green) and missed (red) lines. */
    decorateCoverage(visible: VisibleRow[], rects: Rect[]): void;
    /** Lines with a breakpoint (0-based, sorted). */
    breakpointLines(): number[];
    bookmarkLines(): number[];
    setBreakpoints(lines: number[]): void;
    /** Next / previous bookmark from the caret (wraps around). */
    goBookmark(dir: number): boolean;
    /** The line a debugger stopped on (null clears it). */
    setExecutionLine(line: number | null): void;
    get execLine(): number;
    /** Classes of the marker column for a line; undefined when the column is off. */
    classes(line: number): string | undefined;
}
export declare const MARKERS_CSS = "\n.ce-gmark{position:absolute;left:1px;width:14px;height:var(--ce-line-height,20px);cursor:pointer}\n.ce-gmark::before{content:\"\";position:absolute;left:3px;top:50%;width:9px;height:9px;margin-top:-4.5px;border-radius:50%;background:var(--ce-bp,#e5484d);opacity:0;transition:opacity .12s,transform .12s}\n.ce-gmark:hover::before{opacity:.35}\n.ce-gmark.ce-bp::before{opacity:1}\n.ce-anim-full .ce-gmark.ce-bp::before{animation:ce-bp-in .18s var(--ce-ease)}\n@keyframes ce-bp-in{from{transform:scale(.2)}}\n.ce-gmark.ce-bm::after{content:\"\";position:absolute;left:4px;top:2px;width:7px;height:11px;background:var(--ce-bm,#2563eb);clip-path:polygon(0 0,100% 0,100% 100%,50% 75%,0 100%)}\n.ce-gmark.ce-bp.ce-bm::after{left:7px;top:1px;width:6px;height:9px}\n.ce-gmark.ce-exec::after{content:\"\";position:absolute;left:1px;top:50%;margin-top:-6px;border:6px solid transparent;border-left:10px solid var(--ce-exec,#f5b400);border-right:0}\n.ce-execline{position:absolute;background:var(--ce-exec-bg,rgba(245,180,0,.18))}\n.ce-gmark.ce-bp-cond::before{border-radius:2px;transform:rotate(45deg) scale(.85)}\n.ce-gmark.ce-bp-log::before{border-radius:2px;transform:rotate(45deg) scale(.85);background:var(--ce-bplog,#d9822b)}\n.ce-bplabel::after,.ce-test::after{content:attr(data-label);position:absolute;left:8px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 6px;white-space:pre;overflow:hidden;\n border-radius:4px;font:11.5px system-ui,sans-serif;cursor:pointer}\n.ce-bplabel::after{color:var(--ce-bp,#e5484d);background:color-mix(in srgb,var(--ce-bp,#e5484d) 10%,transparent)}\n.ce-bplog::after{color:var(--ce-bplog,#b8650f);background:color-mix(in srgb,var(--ce-bplog,#d9822b) 12%,transparent)}\n.ce-test::after{cursor:default}\n.ce-test-pass::after{color:#1a7f37;background:rgba(26,127,55,.1)}\n.ce-test-fail::after{color:#cf222e;background:rgba(207,34,46,.1)}\n.ce-test-skip::after{color:#8a8a8a;background:rgba(128,128,128,.1)}\n.ce-cov{position:absolute;border-radius:1px}\n.ce-cov-hit{background:rgba(46,160,67,.55)}\n.ce-cov-miss{background:rgba(229,72,77,.6)}\n";
