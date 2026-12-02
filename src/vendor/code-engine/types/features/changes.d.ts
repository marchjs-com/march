import type { Editor } from '../editor.ts';
/** A changed block: new lines [from, to) replaced old lines [oldFrom, oldTo). */
export type Hunk = {
    from: number;
    to: number;
    oldFrom: number;
    oldTo: number;
    kind: 'add' | 'mod' | 'del';
};
/**
 * Line diff: common prefix and suffix are trimmed, the middle is aligned by longest common
 * subsequence; a middle too large for that (both sides > 2000 lines) becomes one block.
 * `a`: old lines, `b`: new lines.
 */
export declare function diffLines(a: string[], b: string[]): Hunk[];
export declare class ChangeMarkers {
    ed: Editor;
    base: string[];
    hunks: Hunk[];
    /** marker per line ('del': lines were removed above it) */
    byLine: Map<number, "del" | "add" | "mod">;
    timer: number;
    popup: HTMLDivElement;
    off: () => void;
    keepBase: boolean;
    shown: Hunk | null;
    constructor(ed: Editor);
    dispose(): void;
    /** Compares with another text from now on (e.g. the committed version). */
    setBaseline(text: string): void;
    update(): void;
    /** The hunk shown at a line. */
    hunkAt(line: number): Hunk | null;
    /** Puts the old lines back. */
    revert(h: Hunk): void;
    /** Next or previous change from the caret. */
    go(dir: number): boolean;
    /** The old lines of a change, under its first line, with Revert. */
    show(h: Hunk): void;
    hide(): void;
}
export declare const CHANGES_CSS = "\n.ce-ln.ce-chg-add::after,.ce-ln.ce-chg-mod::after{content:\"\";position:absolute;right:-6px;top:1px;bottom:1px;width:3px;border-radius:1px;cursor:pointer}\n.ce-ln.ce-chg-add::after{background:var(--ce-chg-add,#2ea043)}\n.ce-ln.ce-chg-mod::after{background:var(--ce-chg-mod,#3b82f6)}\n.ce-ln.ce-chg-del::after{content:\"\";position:absolute;right:-7px;top:-4px;border:4px solid transparent;border-left:5px solid var(--ce-chg-del,#e5484d);cursor:pointer}\n.ce-chgpop{position:absolute;z-index:22;max-height:50%;display:flex;flex-direction:column;overflow:hidden;border-radius:8px;\n background:var(--ce-panel-bg,#fff);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));box-shadow:0 8px 24px rgba(0,0,0,.16);font-family:system-ui,sans-serif;font-size:12px}\n.ce-chgpop[hidden]{display:none}\n.ce-anim-full .ce-chgpop{animation:ce-pop .16s var(--ce-ease)}\n.ce-chgpop-head{display:flex;align-items:center;gap:4px;padding:4px 6px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-chgpop-head span{flex:1;opacity:.8}\n.ce-chgpop-head button{font:inherit;border:0;background:transparent;color:inherit;border-radius:5px;padding:2px 7px;cursor:pointer}\n.ce-chgpop-head button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.08))}\n.ce-chgpop-head button.ce-primary{background:var(--ce-accent,#2563eb);color:#fff}\n.ce-chgpop-old{margin:0;padding:6px 10px;overflow:auto;font-family:var(--ce-font,monospace);font-size:var(--ce-font-size,14px);line-height:var(--ce-line-height,20px);\n background:var(--ce-chg-old-bg,rgba(229,72,77,.08));text-decoration:line-through;text-decoration-color:rgba(229,72,77,.5);white-space:pre}\n";
