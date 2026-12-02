import { LineMarks } from '../state/line-marks.ts';
import type { Editor } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';
export type BlameInfo = {
    line: number;
    author: string;
    date: string | number | Date;
    message?: string;
    commit?: string;
};
export type ReviewComment = {
    author: string;
    text: string;
    time: number;
};
export type ReviewThread = {
    id: string;
    line: number;
    comments: ReviewComment[];
    resolved?: boolean;
};
/** "3 gün önce" in the editor's language. */
export declare function relativeTime(t: number, locale: string): string;
export declare class Annotations {
    ed: Editor;
    blame: LineMarks<BlameInfo>;
    debug: LineMarks<Record<string, unknown>>;
    threads: LineMarks<ReviewThread>;
    /** the open thread card */
    card: HTMLElement | null;
    blameLine: number;
    seq: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    setBlame(list: BlameInfo[] | null): void;
    setDebugValues(list: {
        line: number;
        values: Record<string, unknown>;
    }[] | null): void;
    setReviewThreads(list: ReviewThread[] | null): void;
    getReviewThreads(): ReviewThread[];
    refresh(): void;
    /** End-of-line widgets of a line. */
    widgets(line: number, lineText: string): InlineWidget[];
    /** A widget was clicked. */
    click(data: {
        kind: string;
        line: number;
    }): boolean;
    /** Starts a review thread on a line (or opens the existing one). */
    addComment(line: number): boolean;
    openThread(line: number, create?: boolean): void;
    closeCard(): void;
}
export declare const ANNOTATIONS_CSS = "\n.ce-blame::after,.ce-dbgval::after,.ce-review::after{content:attr(data-label);position:absolute;left:10px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 6px;\n white-space:pre;overflow:hidden;border-radius:4px;font:11.5px system-ui,sans-serif;cursor:pointer}\n.ce-blame::after{color:color-mix(in srgb,currentColor 45%,transparent);padding-left:12px}\n.ce-dbgval::after{color:#8a5a00;background:rgba(245,180,0,.16);font-family:var(--ce-font,monospace)}\n.ce-review::after{color:#5b3fd1;background:rgba(112,72,232,.12)}\n.ce-review-done::after{color:color-mix(in srgb,currentColor 45%,transparent);background:rgba(127,127,127,.1)}\n.ce-thread{position:absolute;z-index:30;width:min(440px,calc(100% - 40px));box-sizing:border-box;padding:10px;border-radius:10px;\n background:var(--ce-popup-bg,#fff);color:var(--ce-fg,#1f2328);border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));box-shadow:0 10px 30px rgba(0,0,0,.18);\n font:13px/1.45 system-ui,sans-serif;animation:ce-pop .16s var(--ce-ease,ease)}\n.ce-anim-none .ce-thread{animation:none}\n.ce-thread-list{max-height:220px;overflow:auto}\n.ce-thread-c{padding:6px 2px;border-bottom:1px solid rgba(127,127,127,.15)}\n.ce-thread-c b{margin-right:8px}\n.ce-thread-c span{font-size:11.5px;opacity:.6}\n.ce-thread-c p{margin:3px 0 0;white-space:pre-wrap}\n.ce-thread-done .ce-thread-list{opacity:.65}\n.ce-thread textarea{width:100%;box-sizing:border-box;margin-top:8px;resize:vertical;font:inherit;padding:6px 8px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit}\n.ce-thread-bar{display:flex;gap:6px;margin-top:6px}\n.ce-thread-bar button{font:inherit;font-size:12px;padding:3px 10px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}\n.ce-thread-bar button.ce-primary{background:#5b3fd1;border-color:#5b3fd1;color:#fff}\n.ce-thread-bar button:last-child{margin-left:auto}\n@keyframes ce-pop{from{opacity:0;transform:translateY(-4px)}}\n";
