import type { Editor, VisibleRow } from '../editor.ts';
import type { InlineWidget } from '../view/row.ts';
import type { Rect } from '../view/dom-renderer.ts';
/** Lines of one conflict: start (<<<<<<<), base (||||||| or -1), sep (=======), end (>>>>>>>). */
export type Conflict = {
    start: number;
    base: number;
    sep: number;
    end: number;
    ours: string;
    theirs: string;
};
export declare function findConflicts(lines: string[]): Conflict[];
export declare class Conflicts {
    ed: Editor;
    list: Conflict[];
    timer: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    update(draw?: boolean): void;
    /** The conflict whose marker line this is. */
    at(line: number): Conflict | null;
    /** The conflict around a line. */
    around(line: number): Conflict | null;
    /** Action buttons on the <<<<<<< line. */
    widgets(line: number, text: string): InlineWidget[];
    /** Background of each part. */
    decorate(visible: VisibleRow[], rects: Rect[]): void;
    /** Replaces the conflict with one side, both, or opens a diff. */
    resolve(line: number, action: string): boolean;
    go(dir: number): boolean;
}
export declare const CONFLICT_CSS = "\n.ce-conflict-ours{position:absolute;background:var(--ce-conflict-ours,rgba(37,99,235,.10))}\n.ce-conflict-ours-head{position:absolute;background:var(--ce-conflict-ours-head,rgba(37,99,235,.22))}\n.ce-conflict-theirs{position:absolute;background:var(--ce-conflict-theirs,rgba(46,160,67,.10))}\n.ce-conflict-theirs-head{position:absolute;background:var(--ce-conflict-theirs-head,rgba(46,160,67,.22))}\n.ce-conflict-sep{position:absolute;background:var(--ce-conflict-sep,rgba(128,128,128,.2))}\n.ce-conflict-base{position:absolute;background:var(--ce-conflict-base,rgba(128,128,128,.10))}\n.ce-conflict-btn{cursor:pointer}\n.ce-conflict-btn::after{content:attr(data-label);position:absolute;left:6px;right:0;top:2px;bottom:2px;display:flex;align-items:center;justify-content:center;\n border-radius:5px;font-family:system-ui,sans-serif;font-size:.78em;color:var(--ce-accent,#2563eb);background:var(--ce-panel-bg,rgba(255,255,255,.7));box-shadow:inset 0 0 0 1px rgba(37,99,235,.35)}\n.ce-conflict-btn:hover::after{background:var(--ce-accent,#2563eb);color:#fff}\n";
